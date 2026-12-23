-- Deshacer una importación sin borrar lo que puso otro extracto, y compras a cuotas en tarjetas (decisión 59).

-- 1. Qué cambió cada importación en un movimiento que no creó: unirlo con una captura, confirmar un pago fijo o
--    volver transferencia el otro lado de un traslado entre cuentas propias. `previo` guarda los valores que tenían
--    las columnas que la importación cambió; deshacer el lote los devuelve, sin tocar las que cambió otro extracto.
create table public.import_uniones (
  lote_id         uuid not null,
  transaction_id  uuid not null,
  household_id    uuid not null references public.households (id) on delete cascade,
  previo          jsonb not null,
  created_at      timestamptz not null default now(),
  primary key (lote_id, transaction_id),
  foreign key (lote_id, household_id)        references public.import_batches (id, household_id) on delete cascade,
  foreign key (transaction_id, household_id) references public.transactions (id, household_id) on delete cascade
);
create index import_uniones_movimiento_idx on public.import_uniones (transaction_id);
create index import_uniones_hogar_idx on public.import_uniones (household_id);

comment on table public.import_uniones is
  'Movimientos que una importación cambió sin crearlos, con los valores previos de lo que cambió (para deshacerla).';

alter table public.import_uniones enable row level security;
create policy import_uniones_select on public.import_uniones for select to authenticated
  using (household_id in (select private.mis_hogares()));
create policy import_uniones_insert on public.import_uniones for insert to authenticated
  with check (private.tiene_rol(household_id, '{admin,editor}'));
create policy import_uniones_update on public.import_uniones for update to authenticated
  using (private.tiene_rol(household_id, '{admin,editor}'))
  with check (private.tiene_rol(household_id, '{admin,editor}'));
create policy import_uniones_delete on public.import_uniones for delete to authenticated
  using (private.tiene_rol(household_id, '{admin,editor}'));

-- 2. Compras a cuotas (diferidos) en una tarjeta de crédito. El gasto cuenta completo el día de la compra
--    (decisión 9); las cuotas solo cambian cuánto cobra cada extracto.
alter table public.transactions
  add column cuotas smallint not null default 1 check (cuotas between 1 and 48);

comment on column public.transactions.cuotas is
  'Número de cuotas de una compra con tarjeta de crédito (1 = una sola). Cada extracto cobra monto/cuotas.';
