-- Recuperar la cuenta cuando se pierde la app autenticadora (verificación en dos pasos, TOTP).
--
-- 1. Códigos de respaldo: 10 de un solo uso que se entregan al activar la 2FA (o al pedir nuevos en Seguridad).
--    En /mfa, con la contraseña ya puesta (sesión AAL1), uno de ellos quita la 2FA al instante y cierra las demás
--    sesiones; la persona la vuelve a activar. Se guardan solo como sha256.
-- 2. Por correo, para quien perdió también los códigos: código de 6 dígitos al correo + contraseña (si la cuenta
--    tiene) → la 2FA se quita 24 h después. En ese tiempo llega un correo con un enlace para cancelar, y si la persona
--    entra con su autenticador la recuperación se cancela sola (la pidió alguien con su contraseña y su correo).
--
-- El equipo de My House (platform_staff) no puede recuperarse solo: su 2FA protege la consola. A esa persona la
-- restablece otro superadmin (consola_restablecer_2fa) o `node scripts/restablecer-2fa.mjs` con la llave de servidor.

-- ───────────────────────────── tablas (sin políticas: solo las funciones) ─────────────────────────────

create table public.codigos_respaldo (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  hash    text not null,
  usado   timestamptz,
  creado  timestamptz not null default now()
);
create index codigos_respaldo_user on public.codigos_respaldo (user_id);
comment on table public.codigos_respaldo is 'Códigos de respaldo de la 2FA (sha256). Se leen y escriben solo con funciones.';

create table public.recuperaciones_2fa (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  codigo_hash   text not null,
  codigo_vence  timestamptz not null,
  intentos      int not null default 0,
  estado        text not null default 'codigo' check (estado in ('codigo', 'esperando', 'cancelada', 'aplicada', 'vencida')),
  listo_desde   timestamptz,
  cancelar_hash text,
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now()
);
create index recuperaciones_2fa_user on public.recuperaciones_2fa (user_id, creado desc);
create unique index recuperaciones_2fa_activa on public.recuperaciones_2fa (user_id) where estado in ('codigo', 'esperando');
create unique index recuperaciones_2fa_cancelar on public.recuperaciones_2fa (cancelar_hash) where cancelar_hash is not null;
comment on table public.recuperaciones_2fa is 'Recuperaciones de la 2FA por correo (espera de 24 h). Solo funciones.';

-- Códigos de respaldo equivocados: tope de 5 por hora y persona.
create table public.intentos_respaldo (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  creado  timestamptz not null default now()
);
create index intentos_respaldo_user on public.intentos_respaldo (user_id, creado desc);

alter table public.codigos_respaldo enable row level security;
alter table public.recuperaciones_2fa enable row level security;
alter table public.intentos_respaldo enable row level security;
revoke all on public.codigos_respaldo, public.recuperaciones_2fa, public.intentos_respaldo from anon, authenticated;

-- ───────────────────────────── ayudas ─────────────────────────────

create function private.sha256(t text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(t, 'sha256'), 'hex')
$$;

/** «abcde-12345», «ABCDE 12345» → «ABCDE12345». */
create function private.normalizar_codigo(t text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(t, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

create function private.es_staff(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_staff where user_id = u)
$$;

create function private.tiene_2fa(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.mfa_factors where user_id = u and status = 'verified')
$$;

/**
 * Quita la 2FA de una persona: factores, códigos de respaldo y sesiones (menos `conservar`, la sesión desde la que
 * se recuperó). Las recuperaciones en curso quedan aplicadas. La usan las funciones de abajo y la consola.
 */
create function private.quitar_2fa(u uuid, conservar uuid default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from auth.mfa_factors where user_id = u;
  delete from public.codigos_respaldo where user_id = u;
  delete from auth.sessions where user_id = u and (conservar is null or id <> conservar);
  update public.recuperaciones_2fa set estado = 'aplicada', actualizado = now()
   where user_id = u and estado in ('codigo', 'esperando');
end $$;

/** Id de la sesión del JWT (null si no viene). */
create function private.sesion_actual() returns uuid
language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

-- ───────────────────────────── códigos de respaldo ─────────────────────────────

/**
 * Genera 10 códigos nuevos (borra los anteriores) y los devuelve en claro: es la única vez que se ven. Exige haber
 * verificado la 2FA en esta sesión (AAL2), para que alguien con solo la contraseña no pueda sacar códigos.
 */
create function public.generar_codigos_respaldo() returns setof text
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- sin 0/O ni 1/I: se confunden al copiarlos
  b bytea;
  codigo text;
begin
  if u is null then
    raise exception 'Inicia sesión.' using errcode = '42501';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' or not private.tiene_2fa(u) then
    raise exception 'Activa la verificación en dos pasos y entra con tu código para generar códigos de respaldo.';
  end if;
  delete from public.codigos_respaldo where user_id = u;
  for i in 1..10 loop
    b := extensions.gen_random_bytes(10);
    codigo := '';
    for j in 0..9 loop
      codigo := codigo || substr(alfabeto, (get_byte(b, j) % 32) + 1, 1);  -- 256 % 32 = 0: sin sesgo
    end loop;
    insert into public.codigos_respaldo (user_id, hash) values (u, private.sha256(codigo));
    return next substr(codigo, 1, 5) || '-' || substr(codigo, 6, 5);
  end loop;
end $$;

/** Cuántos códigos sin usar le quedan a la persona (Seguridad). */
create function public.codigos_respaldo_disponibles() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.codigos_respaldo where user_id = auth.uid() and usado is null
$$;

/**
 * En /mfa (sesión AAL1: ya puso la contraseña o el código del correo). Con un código válido quita la 2FA y cierra
 * las demás sesiones; devuelve false si el código no sirve (una pausa de 1 s frena los intentos a ciegas, y van 5
 * por hora como máximo).
 */
create function public.usar_codigo_respaldo(p_codigo text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  fila bigint;
begin
  if u is null then
    raise exception 'Inicia sesión.' using errcode = '42501';
  end if;
  if private.es_staff(u) then
    raise exception 'Las cuentas del equipo de My House se restablecen con otro superadmin.';
  end if;
  if (select count(*) from public.intentos_respaldo where user_id = u and creado > now() - interval '1 hour') >= 5 then
    raise exception 'Demasiados códigos equivocados. Espera una hora o recupera tu cuenta por correo.';
  end if;
  select id into fila from public.codigos_respaldo
   where user_id = u and usado is null and hash = private.sha256(private.normalizar_codigo(p_codigo))
   limit 1;
  if fila is null then
    insert into public.intentos_respaldo (user_id) values (u);
    perform pg_sleep(1);
    return false;
  end if;
  perform private.quitar_2fa(u, private.sesion_actual());
  delete from public.intentos_respaldo where user_id = u;
  return true;
end $$;

-- ───────────────────────────── recuperación por correo ─────────────────────────────

/**
 * Paso 1 (servidor, service_role): crea la recuperación y devuelve el código de 6 dígitos para enviarlo por correo.
 * Nunca se expone a la persona por la API: si no, quien tenga la sesión no necesitaría el correo.
 */
create function public.recuperacion_2fa_solicitar(p_user uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  codigo text;
begin
  if private.es_staff(p_user) then
    raise exception 'Las cuentas del equipo de My House se restablecen con otro superadmin.';
  end if;
  if not private.tiene_2fa(p_user) then
    raise exception 'Tu cuenta no tiene verificación en dos pasos.';
  end if;
  if exists (select 1 from public.recuperaciones_2fa where user_id = p_user and estado = 'esperando') then
    raise exception 'Ya tienes una recuperación en curso. Revisa tu correo.';
  end if;
  if (select count(*) from public.recuperaciones_2fa where user_id = p_user and creado > now() - interval '1 hour') >= 3 then
    raise exception 'Pediste varios códigos seguidos. Espera una hora e inténtalo de nuevo.';
  end if;
  update public.recuperaciones_2fa set estado = 'vencida', actualizado = now() where user_id = p_user and estado = 'codigo';
  codigo := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  insert into public.recuperaciones_2fa (user_id, codigo_hash, codigo_vence)
  values (p_user, private.sha256(codigo), now() + interval '30 minutes');
  return codigo;
end $$;

/**
 * Paso 2 (servidor, service_role): código del correo + contraseña (si la cuenta tiene; con Google no). Si todo
 * cuadra, la 2FA se podrá quitar en 24 h y devuelve el token del enlace «No fui yo: cancelar».
 * Responde jsonb {ok, error?, token?, listo_desde?}: un error con `raise` desharía el conteo de intentos.
 */
create function public.recuperacion_2fa_confirmar(p_user uuid, p_codigo text, p_clave text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.recuperaciones_2fa;
  clave text;
  token text;
begin
  select * into r from public.recuperaciones_2fa where user_id = p_user and estado = 'codigo';
  if r.id is null or r.codigo_vence < now() then
    update public.recuperaciones_2fa set estado = 'vencida', actualizado = now() where id = r.id;
    return jsonb_build_object('ok', false, 'error', 'El código venció. Pide uno nuevo.');
  end if;
  if r.intentos >= 5 then
    update public.recuperaciones_2fa set estado = 'vencida', actualizado = now() where id = r.id;
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Pide un código nuevo.');
  end if;
  if r.codigo_hash <> private.sha256(regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g')) then
    update public.recuperaciones_2fa set intentos = intentos + 1, actualizado = now() where id = r.id;
    perform pg_sleep(1);
    return jsonb_build_object('ok', false, 'error', 'Ese código no coincide con el que te enviamos.');
  end if;
  select u.encrypted_password into clave from auth.users u where u.id = p_user;
  if coalesce(clave, '') <> '' and clave <> extensions.crypt(coalesce(p_clave, ''), clave) then
    update public.recuperaciones_2fa set intentos = intentos + 1, actualizado = now() where id = r.id;
    perform pg_sleep(1);
    return jsonb_build_object('ok', false, 'error', 'La contraseña no es correcta.');
  end if;
  token := encode(extensions.gen_random_bytes(24), 'hex');
  update public.recuperaciones_2fa
     set estado = 'esperando', listo_desde = now() + interval '24 hours', cancelar_hash = private.sha256(token), actualizado = now()
   where id = r.id
  returning * into r;
  return jsonb_build_object('ok', true, 'token', token, 'listo_desde', r.listo_desde);
end $$;

/** ¿Tiene una recuperación en curso? Para /mfa. Sin códigos ni tokens. */
create function public.mi_recuperacion_2fa() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estado', r.estado, 'listo_desde', r.listo_desde, 'listo_ya', coalesce(r.listo_desde <= now(), false), 'tiene_clave', coalesce(u.encrypted_password, '') <> '')
    from auth.users u
    left join public.recuperaciones_2fa r on r.user_id = u.id and r.estado in ('codigo', 'esperando')
   where u.id = auth.uid()
$$;

/** Paso 3 (la persona, en /mfa): pasadas las 24 h quita la 2FA y cierra las demás sesiones. */
create function public.aplicar_recuperacion_2fa() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
begin
  if u is null then
    raise exception 'Inicia sesión.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.recuperaciones_2fa where user_id = u and estado = 'esperando' and listo_desde <= now()) then
    return false;
  end if;
  perform private.quitar_2fa(u, private.sesion_actual());
  return true;
end $$;

/**
 * La persona entró con su autenticador (AAL2): si había una recuperación en curso, no la pidió ella. Se cancela y
 * devuelve true para avisarle.
 */
create function public.cancelar_mi_recuperacion_2fa() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
begin
  if auth.uid() is null or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    return false;
  end if;
  update public.recuperaciones_2fa set estado = 'cancelada', actualizado = now()
   where user_id = auth.uid() and estado in ('codigo', 'esperando');
  get diagnostics n = row_count;
  return n > 0;
end $$;

/** Enlace «No fui yo» del correo (servidor, service_role): cancela con el token. Devuelve si había algo en curso. */
create function public.recuperacion_2fa_cancelar(p_token text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
begin
  if coalesce(length(p_token), 0) < 32 then
    return false;
  end if;
  update public.recuperaciones_2fa set estado = 'cancelada', actualizado = now()
   where cancelar_hash = private.sha256(p_token) and estado = 'esperando';
  get diagnostics n = row_count;
  return n > 0;
end $$;

/** Al desactivar la 2FA desde Seguridad: los códigos de respaldo dejan de servir. */
create function public.borrar_mis_codigos_respaldo() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.codigos_respaldo where user_id = auth.uid()
$$;

-- ───────────────────────────── permisos ─────────────────────────────

revoke execute on function private.sha256(text), private.normalizar_codigo(text), private.es_staff(uuid),
  private.tiene_2fa(uuid), private.quitar_2fa(uuid, uuid), private.sesion_actual() from public, anon, authenticated;

revoke execute on function public.generar_codigos_respaldo(), public.codigos_respaldo_disponibles(),
  public.usar_codigo_respaldo(text), public.mi_recuperacion_2fa(), public.aplicar_recuperacion_2fa(),
  public.cancelar_mi_recuperacion_2fa(), public.borrar_mis_codigos_respaldo() from public, anon;
grant execute on function public.generar_codigos_respaldo(), public.codigos_respaldo_disponibles(),
  public.usar_codigo_respaldo(text), public.mi_recuperacion_2fa(), public.aplicar_recuperacion_2fa(),
  public.cancelar_mi_recuperacion_2fa(), public.borrar_mis_codigos_respaldo() to authenticated;

-- Solo el servidor: generan o validan el código del correo y el token de cancelar.
revoke execute on function public.recuperacion_2fa_solicitar(uuid), public.recuperacion_2fa_confirmar(uuid, text, text),
  public.recuperacion_2fa_cancelar(text) from public, anon, authenticated;
grant execute on function public.recuperacion_2fa_solicitar(uuid), public.recuperacion_2fa_confirmar(uuid, text, text),
  public.recuperacion_2fa_cancelar(text) to service_role;

-- ───────────────────────────── consola: restablecer también borra códigos y recuperaciones ─────────────────────────────

create or replace function public.consola_restablecer_2fa(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  s public.platform_staff := private.exigir_staff('usuarios');
  nombre text;
begin
  if p_user = s.user_id then
    raise exception 'No puedes restablecer tu propia verificación desde aquí.';
  end if;
  select f.nombre into nombre from auth.users u cross join lateral private.fila_usuario(u) f where u.id = p_user;
  if nombre is null then
    raise exception 'No encontramos esa cuenta.';
  end if;
  perform private.quitar_2fa(p_user);
  perform private.auditar(s.user_id, s.nombre, 'restablecio_2fa', 'usuario', p_user::text, nombre);
end $$;

-- ───────────────────────────── revisión de seguridad: funciones y tablas nuevas ─────────────────────────────

create or replace function public.revision_seguridad() returns table (tipo text, objeto text)
language sql stable security definer set search_path = '' as $$
  select 'tabla_sin_rls', c.relname::text
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
  union all
  select 'vista_sin_security_invoker', c.relname::text
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'
     and not coalesce('security_invoker=true' = any (c.reloptions) or 'security_invoker=on' = any (c.reloptions), false)
  union all
  select 'funcion_publica_para_anon', p.proname::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
     and p.proname not in ('ver_invitacion', 'consola_ver_invitacion', 'revision_legal_ver', 'revision_legal_responder')
  union all
  select 'definer_sin_search_path', n.nspname || '.' || p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)
  union all
  select 'funcion_de_servidor_expuesta', p.proname::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
     and p.proname in ('registrar_pago_wompi', 'procesar_vencimientos', 'integracion_leer', 'integracion_evento',
                       'correos_de_usuarios', 'revision_seguridad', 'custom_access_token_hook', 'campana_hogares',
                       'campana_reclamar', 'campana_avance', 'purgar_retencion', 'guardar_metodo_pago',
                       'cobro_transaccion', 'cobros_para_debitar', 'correos_del_equipo', 'tickets_sin_respuesta',
                       'ingreso_bloqueado', 'registrar_ingreso', 'legal_avisos_pendientes', 'correos_titulares',
                       'plantilla_estado_meta', 'salud_registrar',
                       'telefonos_whatsapp', 'telefonos_del_equipo', 'mensaje_whatsapp_estado',
                       'recuperacion_2fa_solicitar', 'recuperacion_2fa_confirmar', 'recuperacion_2fa_cancelar')
  union all
  select 'tabla_sensible_accesible', t || ' (' || r || ')'
    from unnest(array['auditoria', 'integraciones', 'staff_invitaciones', 'eventos_pasarela', 'cupones', 'cupones_usos',
                      'hogar_notas', 'avisos_enviados', 'eventos', 'correos_enviados', 'campanas', 'hogar_activo',
                      'registro_tecnico', 'respuestas_guardadas', 'categorias_base', 'documento_revisiones',
                      'intentos_ingreso', 'avisos_equipo_enviados', 'ofertas', 'ofertas_cerradas', 'enlaces_clics', 'aliados',
                      'plantillas_whatsapp', 'academia_vistas', 'academia_calificaciones', 'academia_recomendaciones',
                      'academia_talleres', 'academia_inscripciones', 'segmentos', 'salud_registros',
                      'roles_staff', 'mensajes_whatsapp', 'inversion_canal',
                      'codigos_respaldo', 'recuperaciones_2fa', 'intentos_respaldo']) t
   cross join unnest(array['anon', 'authenticated']) r
   where has_table_privilege(r, 'public.' || t, 'select') or has_table_privilege(r, 'public.' || t, 'insert')
      or has_table_privilege(r, 'public.' || t, 'update') or has_table_privilege(r, 'public.' || t, 'delete')
  union all
  select 'bucket_publico', b.id from storage.buckets b where b.public
$$;
