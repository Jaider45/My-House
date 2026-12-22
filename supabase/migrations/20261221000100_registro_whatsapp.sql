-- Registrar por WhatsApp (decisión 56). El canal (Evolution, Meta u otro) lo maneja un intermediario (n8n) que llama
-- /api/mensajes; aquí solo vive lo que la base debe hacer cumplir:
--   1. Vincular un número = demostrar que es tuyo: la app da un código de un solo uso y la persona lo manda DESDE ese
--      WhatsApp. Escribir un número en Configuración no basta (antes de esto `contactos.telefono` no se verificaba).
--   2. Un número verificado pertenece a una sola persona.
--   3. Cada mensaje entrante se procesa una vez (los intermediarios reintentan).
--   4. Recordatorio diario opcional a la hora que la persona elija, solo si ese día no registró nada.

alter table public.contactos
  add column telefono_verificado timestamptz,
  add column recordatorio_hora smallint check (recordatorio_hora between 0 and 23);

create unique index contactos_telefono_verificado_unico on public.contactos (telefono) where telefono_verificado is not null;

-- Cambiar el número a mano (guardar_contacto) quita la verificación: el número nuevo hay que demostrarlo otra vez.
create function private.contacto_reverificar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.telefono is distinct from old.telefono and new.telefono_verificado is not distinct from old.telefono_verificado then
    new.telefono_verificado := null;
    new.recordatorio_hora := null;
  end if;
  return new;
end $$;
create trigger contactos_reverificar before update on public.contactos for each row execute function private.contacto_reverificar();

-- Códigos para vincular: en la base solo su sha256; 15 minutos; uno vigente por persona.
create table public.codigos_whatsapp (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  hash     text not null,
  expira   timestamptz not null
);
alter table public.codigos_whatsapp enable row level security;
revoke all on public.codigos_whatsapp from anon, authenticated;

-- Códigos equivocados por número: 5 por hora como máximo (adivinar el código de otra persona vincularía tu número a
-- su hogar). Se purgan al pasar el día.
create table public.intentos_whatsapp (
  telefono text not null,
  momento  timestamptz not null default now()
);
create index intentos_whatsapp_telefono on public.intentos_whatsapp (telefono, momento);
alter table public.intentos_whatsapp enable row level security;
revoke all on public.intentos_whatsapp from anon, authenticated;

-- Mensajes ya procesados (idempotencia). Se purgan a los 30 días.
create table public.mensajes_entrantes (
  canal      text not null,
  id_externo text not null,
  recibido   timestamptz not null default now(),
  primary key (canal, id_externo)
);
alter table public.mensajes_entrantes enable row level security;
revoke all on public.mensajes_entrantes from anon, authenticated;

/** La persona pide un código para vincular su WhatsApp. Devuelve el código (6 caracteres sin 0/O/1/I). */
create function public.crear_codigo_whatsapp() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  yo uuid := (select auth.uid());
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  codigo text := '';
begin
  if yo is null then
    raise exception 'Ingresa de nuevo.';
  end if;
  for i in 1..6 loop
    codigo := codigo || substr(letras, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % length(letras)), 1);
  end loop;
  insert into public.codigos_whatsapp (user_id, hash, expira)
  values (yo, encode(extensions.digest(codigo, 'sha256'), 'hex'), now() + interval '15 minutes')
  on conflict (user_id) do update set hash = excluded.hash, expira = excluded.expira;
  return codigo;
end $$;
revoke execute on function public.crear_codigo_whatsapp() from public, anon;
grant execute on function public.crear_codigo_whatsapp() to authenticated;

/**
 * Solo el servidor (service_role), con el mensaje «vincular CODIGO» que llegó DESDE p_telefono. Si el código es
 * vigente, ese número queda verificado para su dueño (y deja de estarlo para cualquier otra persona).
 * Devuelve el user_id, o null si el código no sirve.
 */
create function public.vincular_whatsapp(p_telefono text, p_codigo text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  dueno uuid;
begin
  if p_telefono !~ '^\+[1-9][0-9]{7,14}$' then
    return null;
  end if;
  delete from public.intentos_whatsapp where momento < now() - interval '1 day';
  if (select count(*) from public.intentos_whatsapp where telefono = p_telefono and momento > now() - interval '1 hour') >= 5 then
    return null;
  end if;
  select c.user_id into dueno from public.codigos_whatsapp c
   where c.hash = encode(extensions.digest(upper(trim(p_codigo)), 'sha256'), 'hex') and c.expira > now();
  if dueno is null then
    insert into public.intentos_whatsapp (telefono) values (p_telefono);
    return null;
  end if;
  delete from public.codigos_whatsapp where user_id = dueno;
  update public.contactos set telefono_verificado = null, recordatorio_hora = null
   where telefono = p_telefono and user_id <> dueno and telefono_verificado is not null;
  insert into public.contactos (user_id, telefono, whatsapp, whatsapp_desde, telefono_verificado)
  values (dueno, p_telefono, true, now(), now())
  on conflict (user_id) do update
    set telefono = excluded.telefono, whatsapp = true,
        whatsapp_desde = coalesce(public.contactos.whatsapp_desde, now()), telefono_verificado = now(), updated_at = now();
  return dueno;
end $$;

/** Solo el servidor: dueño de un número verificado (y su correo, para abrirle una sesión). */
create function public.usuario_por_telefono(p_telefono text) returns table (user_id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select c.user_id, u.email::text
    from public.contactos c join auth.users u on u.id = c.user_id
   where c.telefono = p_telefono and c.telefono_verificado is not null
$$;

/** Solo el servidor: true si el mensaje es nuevo (y lo apunta), false si ya se procesó. */
create function public.mensaje_entrante_nuevo(p_canal text, p_id text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  nuevo boolean;
begin
  delete from public.mensajes_entrantes where recibido < now() - interval '30 days';
  insert into public.mensajes_entrantes (canal, id_externo) values (p_canal, left(p_id, 200)) on conflict do nothing;
  get diagnostics nuevo = row_count;
  return nuevo;
end $$;

/** Solo el servidor: cambia la hora del recordatorio desde el chat («recordar 20», «baja»). */
create function public.whatsapp_recordatorio(p_telefono text, p_hora smallint) returns void
language sql volatile security definer set search_path = '' as $$
  update public.contactos set recordatorio_hora = p_hora, updated_at = now()
   where telefono = p_telefono and telefono_verificado is not null
$$;

/**
 * Solo el servidor (cron de recordatorios): números verificados con recordatorio a esta hora (Bogotá) cuyo dueño
 * no ha registrado nada hoy en su hogar activo. Lo programado por pagos fijos no cuenta como registro.
 */
create function public.recordatorios_whatsapp(p_hora smallint) returns table (telefono text, nombre text)
language sql stable security definer set search_path = '' as $$
  select c.telefono, coalesce(m.nombre, '')
    from public.contactos c
    left join public.members m on m.user_id = c.user_id and m.household_id = private.hogar_activo_de(c.user_id)
   where c.telefono_verificado is not null and c.whatsapp and c.recordatorio_hora = p_hora
     and not exists (
       select 1 from public.transactions t
        where t.created_by = c.user_id and t.origen <> 'recurrente'
          and t.created_at >= (date_trunc('day', now() at time zone 'America/Bogota') at time zone 'America/Bogota')
     )
$$;

/** La persona elige la hora del recordatorio diario (null = sin recordatorio). Solo con el número verificado. */
create function public.guardar_recordatorio_whatsapp(p_hora smallint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Ingresa de nuevo.';
  end if;
  if p_hora is not null and (p_hora < 0 or p_hora > 23) then
    raise exception 'Elige una hora válida.';
  end if;
  update public.contactos set recordatorio_hora = p_hora, updated_at = now()
   where user_id = (select auth.uid()) and telefono_verificado is not null;
  if not found then
    raise exception 'Primero vincula tu WhatsApp.';
  end if;
end $$;
revoke execute on function public.guardar_recordatorio_whatsapp(smallint) from public, anon;
grant execute on function public.guardar_recordatorio_whatsapp(smallint) to authenticated;

/** La persona desvincula su WhatsApp: deja de poder registrar por ahí y no recibe recordatorios. */
create function public.desvincular_whatsapp() returns void
language sql volatile security definer set search_path = '' as $$
  update public.contactos set telefono_verificado = null, recordatorio_hora = null, updated_at = now()
   where user_id = (select auth.uid())
$$;
revoke execute on function public.desvincular_whatsapp() from public, anon;
grant execute on function public.desvincular_whatsapp() to authenticated;

-- Funciones solo para el servidor.
revoke execute on function public.vincular_whatsapp(text, text) from public, anon, authenticated;
revoke execute on function public.usuario_por_telefono(text) from public, anon, authenticated;
revoke execute on function public.mensaje_entrante_nuevo(text, text) from public, anon, authenticated;
revoke execute on function public.whatsapp_recordatorio(text, smallint) from public, anon, authenticated;
revoke execute on function public.recordatorios_whatsapp(smallint) from public, anon, authenticated;
grant execute on function public.vincular_whatsapp(text, text) to service_role;
grant execute on function public.usuario_por_telefono(text) to service_role;
grant execute on function public.mensaje_entrante_nuevo(text, text) to service_role;
grant execute on function public.whatsapp_recordatorio(text, smallint) to service_role;
grant execute on function public.recordatorios_whatsapp(smallint) to service_role;

-- Revisión de seguridad: las funciones y tablas nuevas que solo usa el servidor.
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
                       'recuperacion_2fa_solicitar', 'recuperacion_2fa_confirmar', 'recuperacion_2fa_cancelar',
                       'archivos_pendientes_viejos', 'archivos_olvidar',
                       'vincular_whatsapp', 'usuario_por_telefono', 'mensaje_entrante_nuevo', 'whatsapp_recordatorio',
                       'recordatorios_whatsapp')
  union all
  select 'tabla_sensible_accesible', t || ' (' || r || ')'
    from unnest(array['auditoria', 'integraciones', 'staff_invitaciones', 'eventos_pasarela', 'cupones', 'cupones_usos',
                      'hogar_notas', 'avisos_enviados', 'eventos', 'correos_enviados', 'campanas', 'hogar_activo',
                      'registro_tecnico', 'respuestas_guardadas', 'categorias_base', 'documento_revisiones',
                      'intentos_ingreso', 'avisos_equipo_enviados', 'ofertas', 'ofertas_cerradas', 'enlaces_clics', 'aliados',
                      'plantillas_whatsapp', 'academia_vistas', 'academia_calificaciones', 'academia_recomendaciones',
                      'academia_talleres', 'academia_inscripciones', 'segmentos', 'salud_registros',
                      'roles_staff', 'mensajes_whatsapp', 'inversion_canal',
                      'codigos_respaldo', 'recuperaciones_2fa', 'intentos_respaldo',
                      'codigos_whatsapp', 'mensajes_entrantes', 'intentos_whatsapp']) t
   cross join unnest(array['anon', 'authenticated']) r
   where has_table_privilege(r, 'public.' || t, 'select') or has_table_privilege(r, 'public.' || t, 'insert')
      or has_table_privilege(r, 'public.' || t, 'update') or has_table_privilege(r, 'public.' || t, 'delete')
  union all
  select 'bucket_publico', b.id from storage.buckets b where b.public
$$;
