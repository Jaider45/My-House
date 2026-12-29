-- Conector de My House para Claude (MCP, decisión 61): registro de cambios y token sin poderes del equipo.

-- 1) Registro de lo que se cambió desde Claude: lo ve el hogar en Ajustes → Conectar con Claude y sirve de límite
--    de uso (cambios por hora). Lo escribe la persona con su propia sesión: RLS igual que el resto del hogar.
create table public.conector_registro (
  id           bigint generated always as identity primary key,
  household_id uuid not null references public.households on delete cascade,
  user_id      uuid not null default auth.uid(),
  herramienta  text not null check (char_length(herramienta) between 1 and 60),
  resumen      text not null check (char_length(resumen) between 1 and 300),
  created_at   timestamptz not null default now()
);
create index conector_registro_hogar_idx on public.conector_registro (household_id, created_at desc);
alter table public.conector_registro enable row level security;
create policy conector_registro_select on public.conector_registro for select to authenticated
  using (household_id in (select private.mis_hogares()));
create policy conector_registro_insert on public.conector_registro for insert to authenticated
  with check (private.tiene_rol(household_id, '{admin,editor}') and user_id = (select auth.uid()));
-- Inmutable: sin políticas de update ni delete.
revoke update, delete, truncate on public.conector_registro from authenticated, anon;

-- 2) Tokens emitidos por el servidor OAuth (los que usa Claude): mismo hogar y rol de la persona, pero nunca los
--    permisos del equipo de My House (`staff`). Así un conector no puede entrar a la consola ni a datos de otros.
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ctx jsonb;
  staff jsonb;
  uid uuid := (event ->> 'user_id')::uuid;
  claims jsonb := event -> 'claims';
  es_conector boolean := (event -> 'claims' ? 'client_id') or coalesce(event ->> 'authentication_method', '') like 'oauth_provider%';
begin
  claims := jsonb_set(claims, '{mfa_activa}', to_jsonb(exists (
    select 1 from auth.mfa_factors f where f.user_id = uid and f.status = 'verified')));

  select jsonb_build_object(
           'miembro_id', m.id, 'miembro_nombre', m.nombre, 'rol', m.rol,
           'hogar_id', h.id, 'hogar_nombre', h.nombre, 'pais', h.pais, 'moneda', h.moneda,
           'cuota_imprevistos_pct', coalesce((h.config ->> 'cuota_imprevistos_pct')::int, 10),
           'suspendido', h.estado = 'suspendido')
    into ctx
    from public.members m
    join public.households h on h.id = m.household_id
   where m.user_id = uid and m.household_id = private.hogar_activo_de(uid);
  claims := case when ctx is null then claims - 'hogar' else jsonb_set(claims, '{hogar}', ctx) end;
  -- Ajustes de la plataforma → «Pedir 2FA a todos los administradores de hogar».
  claims := case when ctx ->> 'rol' = 'admin'
                      and coalesce((select (valor ->> 'exigir_2fa_admins')::boolean from public.plataforma_config where clave = 'limites_app'), false)
                 then jsonb_set(claims, '{exigir_2fa}', 'true') else claims - 'exigir_2fa' end;

  if not es_conector then
    select jsonb_build_object('rol', p.rol, 'nombre', p.nombre) into staff
      from public.platform_staff p where p.user_id = uid and p.activo;
  end if;
  claims := case when staff is null then claims - 'staff' else jsonb_set(claims, '{staff}', staff) end;

  return jsonb_set(event, '{claims}', claims);
end $$;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
