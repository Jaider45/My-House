-- Categorización automática con IA (importador y botón «Categorizar» de Movimientos → Por revisar).
-- Es texto corto (descripciones de extracto), no una lectura de comprobante: cuenta para el tope técnico por
-- hora/día y para el tope de gasto en US$ de la plataforma, pero NO consume las lecturas del plan.

alter table public.ia_usos drop constraint if exists ia_usos_tipo_check;
alter table public.ia_usos add constraint ia_usos_tipo_check check (tipo in ('comprobante', 'extracto', 'categorizacion'));

create or replace function private.comprobantes_mes(h uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.ia_usos
   where household_id = h and creado_en >= private.inicio_mes_bogota() and tipo in ('comprobante', 'extracto')
$$;
