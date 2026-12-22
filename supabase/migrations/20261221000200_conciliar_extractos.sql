-- Conciliar extractos (decisión 57): una fila del extracto que ya estaba registrada (captura, a mano, WhatsApp, pago
-- fijo) se une al movimiento existente en vez de crear otro. El movimiento conserva el nombre que puso la familia
-- («Juan Pérez») y guarda aquí lo que dijo el banco («TRANSFERENCIA NEQUI»), para buscarlo y para saber que ya se
-- concilió.
alter table public.transactions
  add column descripcion_banco text check (char_length(descripcion_banco) <= 200);

comment on column public.transactions.descripcion_banco is
  'Texto del extracto con que se concilió o importó el movimiento. El nombre visible sigue en comercio.';
