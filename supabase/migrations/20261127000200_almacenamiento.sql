-- Archivos directo al bucket (decisión 51). El navegador sube comprobantes y extractos con una URL firmada: los bytes
-- nunca pasan por el servidor de la app. En producción el bucket es Cloudflare R2 (integración «r2» de la consola);
-- en local y como respaldo, el bucket «soportes» de Supabase Storage.
--
-- Como R2 no tiene RLS, la base lleva el registro de cada objeto (`archivos`): quién puede subir (rol del hogar),
-- qué tipos, cuánto pesa y el cupo del plan se deciden en `archivo_reservar` ANTES de entregar la URL firmada.

-- ───────────────────────────── integración Cloudflare R2 ─────────────────────────────

alter table public.integraciones drop constraint integraciones_proveedor_check;
alter table public.integraciones add constraint integraciones_proveedor_check
  check (proveedor in ('resend', 'wompi', 'whatsapp', 'anthropic', 'openai', 'n8n', 'r2'));

-- Se recupera además el secreto del webhook de Resend, que la versión de la migración integracion_n8n había dejado
-- fuera de la lista (la consola no podía guardarlo).
create or replace function private.campos_integracion(p text) returns jsonb
language sql immutable set search_path = '' as $$
  select case p
    when 'resend'    then '{"config": ["remitente"], "secretos": ["api_key", "webhook_secret"]}'
    when 'wompi'     then '{"config": ["llave_publica"], "secretos": ["integridad", "eventos", "privada"]}'
    when 'whatsapp'  then '{"config": ["phone_number_id", "waba_id", "verify_token"], "secretos": ["token", "app_secret"]}'
    when 'anthropic' then '{"config": ["modelo"], "secretos": ["api_key"]}'
    when 'openai'    then '{"config": ["modelo"], "secretos": ["api_key"]}'
    when 'n8n'       then '{"config": ["url"], "secretos": ["api_key"]}'
    when 'r2'        then '{"config": ["cuenta_id", "bucket", "endpoint"], "secretos": ["access_key_id", "secret_access_key"]}'
  end::jsonb
$$;

-- ───────────────────────────── registro de archivos ─────────────────────────────

create table public.archivos (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  ruta         text not null unique,
  origen       text not null check (origen in ('comprobante', 'extracto', 'adjunto')),
  mime         text not null,
  bytes        bigint not null check (bytes > 0),
  nombre       text check (char_length(nombre) <= 200),
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'subido')),
  subido_por   uuid default auth.uid() references auth.users on delete set null,
  creado       timestamptz not null default now(),
  check (split_part(ruta, '/', 1) = household_id::text)
);
create index archivos_hogar on public.archivos (household_id, estado);
comment on table public.archivos is 'Cada objeto del bucket (R2 o Supabase): tamaño para el cupo del plan. Se escribe solo con funciones.';

alter table public.archivos enable row level security;
create policy archivos_lectura on public.archivos for select to authenticated
  using (household_id in (select private.mis_hogares()));
revoke insert, update, delete, truncate on public.archivos from anon, authenticated;

/** Tipos permitidos por origen (null = origen desconocido). */
create function private.mimes_archivo(p_origen text) returns text[]
language sql immutable set search_path = '' as $$
  select case p_origen
    when 'comprobante' then array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
    when 'extracto'    then array['application/pdf']
    when 'adjunto'     then array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
  end
$$;

/** MB ocupados: lo registrado en `archivos` más lo de Supabase Storage de antes que no está registrado. */
create or replace function private.almacenamiento_mb(h uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select round((
      coalesce((select sum(a.bytes) from public.archivos a where a.household_id = h and a.estado = 'subido'), 0)
    + coalesce((select sum((o.metadata ->> 'size')::bigint) from storage.objects o
                 where o.bucket_id = 'soportes' and o.name like h::text || '/%'
                   and not exists (select 1 from public.archivos a where a.ruta = o.name)), 0)
  ) / 1048576.0, 1)
$$;

/**
 * Paso 1 de una subida (la persona, antes de pedir la URL firmada): revisa rol, tipo, tamaño (25 MB como techo; la
 * app aplica además el de Ajustes de la plataforma) y el cupo del plan, y aparta la ruta. Devuelve la ruta.
 */
create function public.archivo_reservar(p_hogar uuid, p_origen text, p_mime text, p_bytes bigint, p_nombre text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  tope numeric;
  usado numeric;
  carpeta text;
  extension text;
  ruta text;
begin
  if auth.uid() is null or not private.tiene_rol(p_hogar, '{admin,editor}') then
    raise exception 'Tu rol es de solo lectura.';
  end if;
  if private.mimes_archivo(p_origen) is null or not (p_mime = any (private.mimes_archivo(p_origen))) then
    raise exception 'Ese tipo de archivo no se puede subir aquí.';
  end if;
  if p_bytes is null or p_bytes <= 0 or p_bytes > 25 * 1048576 then
    raise exception 'El archivo pesa más de 25 MB.';
  end if;
  if (select count(*) from public.archivos where household_id = p_hogar and estado = 'pendiente' and creado > now() - interval '1 hour') >= 100 then
    raise exception 'Subiste muchos archivos seguidos. Espera unos minutos.';
  end if;
  tope := private.limite_num(p_hogar, 'almacenamiento_mb');
  if tope is not null then
    usado := private.almacenamiento_mb(p_hogar);
    if usado + p_bytes / 1048576.0 > tope then
      raise exception 'Llegaste al almacenamiento de tu plan (% MB). Mejora tu plan o borra soportes que ya no necesites.', tope;
    end if;
  end if;
  carpeta := case p_origen when 'comprobante' then 'comprobantes' when 'extracto' then 'extractos' else 'adjuntos' end;
  extension := case p_mime when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png'
                           when 'image/webp' then 'webp' when 'image/gif' then 'gif' when 'image/heic' then 'heic' end;
  ruta := p_hogar::text || '/' || carpeta || '/' || gen_random_uuid()::text || '.' || extension;
  insert into public.archivos (household_id, ruta, origen, mime, bytes, nombre)
  values (p_hogar, ruta, p_origen, p_mime, p_bytes, left(nullif(btrim(coalesce(p_nombre, '')), ''), 200));
  return ruta;
end $$;

/**
 * Paso 3 (el servidor, tras comprobar con HEAD que el objeto existe): lo da por subido con su tamaño real. Devuelve
 * el origen y el tipo apartados, para que la app no confíe en lo que diga el navegador.
 */
create function public.archivo_confirmar(p_ruta text, p_bytes bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  a public.archivos;
begin
  select * into a from public.archivos where ruta = p_ruta;
  if a.id is null or not private.tiene_rol(a.household_id, '{admin,editor}') then
    raise exception 'No encontramos ese archivo.';
  end if;
  update public.archivos set estado = 'subido', bytes = greatest(coalesce(p_bytes, a.bytes), 1) where id = a.id;
  return jsonb_build_object('origen', a.origen, 'mime', a.mime, 'nombre', a.nombre, 'household_id', a.household_id);
end $$;

-- Limpieza (cron, service_role): reservas que nunca se confirmaron. La app borra el objeto si alcanzó a subirse.
create function public.archivos_pendientes_viejos(p_limite int default 500) returns setof text
language sql stable security definer set search_path = '' as $$
  select ruta from public.archivos where estado = 'pendiente' and creado < now() - interval '1 day' order by creado limit p_limite
$$;

create function public.archivos_olvidar(p_rutas text[]) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
begin
  delete from public.archivos where ruta = any (p_rutas);
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function private.mimes_archivo(text) from public, anon, authenticated;
revoke execute on function public.archivo_reservar(uuid, text, text, bigint, text), public.archivo_confirmar(text, bigint) from public, anon;
grant execute on function public.archivo_reservar(uuid, text, text, bigint, text), public.archivo_confirmar(text, bigint) to authenticated;
revoke execute on function public.archivos_pendientes_viejos(int), public.archivos_olvidar(text[]) from public, anon, authenticated;
grant execute on function public.archivos_pendientes_viejos(int), public.archivos_olvidar(text[]) to service_role;

-- ───────────────────────────── extractos y bucket de Supabase ─────────────────────────────

-- El PDF de un extracto importado queda como soporte del lote (se borra al deshacer la importación).
alter table public.import_batches add column archivo_ruta text references public.archivos (ruta) on delete set null;

-- Supabase Storage (local y respaldo) acepta lo mismo que R2: 25 MB y GIF, como el asistente de comprobantes.
update storage.buckets
   set file_size_limit = 26214400,
       allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/webp', 'image/gif', 'text/csv']
 where id = 'soportes';

-- ───────────────────────────── revisión de seguridad: funciones de servidor nuevas ─────────────────────────────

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
                       'archivos_pendientes_viejos', 'archivos_olvidar')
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
