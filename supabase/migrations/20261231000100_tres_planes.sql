-- Tres planes para el hogar (Gratis, Hogar y Familia) y el contador como invitado del hogar, no como cliente.
--
-- * Plan nuevo «hogar» entre Gratis y Familia. Familia sube de precio: trae la renta y el contador invitado.
-- * El plan Contador se despublica, no se borra: quien ya lo tenga lo sigue viendo (política planes_del_hogar)
--   y se puede retomar desde la consola.
-- * Límite nuevo `contador_invitado`: invitar a alguien con el rol contador (o pasarle ese rol) solo en los planes
--   que lo incluyen. El contador sigue sin contar como persona con acceso (migración contadores).
-- * Las suscripciones ya pagadas guardan su propio monto (suscripciones.monto_periodo): el precio nuevo rige
--   para pagos nuevos.
-- Los límites se mezclan con `||` para no borrar claves que la consola haya agregado.

insert into public.planes (codigo, nombre, descripcion, para, precio_mensual, precio_anual, limites, orden) values
  ('hogar', 'Hogar', 'La casa al día, con metas y WhatsApp', 'hogar', 29900, 299000,
   '{"personas": 3, "comprobantes_mes": 40, "almacenamiento_mb": 1024, "metas": true, "renta_reporte": false, "whatsapp": true, "contador_invitado": false}', 2)
on conflict (codigo) do nothing;

update public.planes
   set limites = limites || '{"contador_invitado": false}', updated_at = now()
 where codigo = 'gratis';

update public.planes
   set precio_mensual = 49900, precio_anual = 499000, orden = 3,
       descripcion = 'Todo para la casa, la renta y tu contador',
       limites = limites || '{"personas": 6, "comprobantes_mes": null, "almacenamiento_mb": 5120, "metas": true, "renta_reporte": true, "whatsapp": true, "contador_invitado": true}',
       updated_at = now()
 where codigo = 'familia';

update public.planes set publicado = false, orden = 4, updated_at = now() where codigo = 'contador';

-- Contador invitado según el plan. Los scripts con service_role no se frenan (como los demás límites).
create function private.limite_contador() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or new.rol <> 'contador' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.rol = 'contador' then
    return new;
  end if;
  if not private.limite_bool(new.household_id, 'contador_invitado') then
    raise exception 'Invitar a tu contador es del plan Familia. Mejora tu plan para darle acceso.';
  end if;
  return new;
end $$;
create trigger invitations_limite_contador before insert on public.invitations
  for each row execute function private.limite_contador();
create trigger members_limite_contador before update of rol on public.members
  for each row execute function private.limite_contador();

-- Consola → Hogares: conteo del plan nuevo.
create or replace function public.consola_hogares_conteos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.exigir_staff('ver_hogares');
  return (
    select jsonb_build_object(
      'todos', count(*),
      'familia', count(*) filter (where plan = 'familia'),
      'hogar', count(*) filter (where plan = 'hogar'),
      'contador', count(*) filter (where plan = 'contador'),
      'gratis', count(*) filter (where plan = 'gratis' and not coalesce(prueba_hasta > now(), false)),
      'prueba', count(*) filter (where plan = 'gratis' and coalesce(prueba_hasta > now(), false)),
      'pago_fallido', (select count(*) from public.suscripciones where estado = 'vencida'),
      'suspendidos', count(*) filter (where estado = 'suspendido'))
    from public.households);
end $$;

-- Las metas ya no son solo de Familia: el mensaje nombra el plan que falta sin suponerlo.
create or replace function private.limite_metas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo = 'meta' and (select auth.uid()) is not null
     and not private.limite_bool(new.household_id, 'metas') then
    raise exception 'Las metas de ahorro son de los planes Hogar y Familia. Mejora tu plan para crearlas.';
  end if;
  return new;
end $$;
