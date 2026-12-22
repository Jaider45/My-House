-- Transferencias entre cuentas propias (decisión 58): pagar la tarjeta desde el banco, pasar del banco al Nequi.
-- Un mismo movimiento aparece en dos extractos (sale del banco, entra al Nequi o a la tarjeta): cada lado guarda su
-- huella, para que reimportar cualquiera de los dos lo reconozca. `import_hash` es la del lado que sale
-- (account_id); `import_hash_destino`, la del lado que entra (cuenta_destino_id).
alter table public.transactions
  add column import_hash_destino text,
  add constraint transactions_destino_huella unique (cuenta_destino_id, import_hash_destino);

comment on column public.transactions.import_hash_destino is
  'Huella del extracto de la cuenta destino de una transferencia (el lado que entra). La del lado que sale va en import_hash.';
