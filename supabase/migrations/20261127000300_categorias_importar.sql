-- Categorías: importar en bloque y etiqueta DIAN sugerida (decisiones 52 y 53).
--
-- `categories.tax_tag_id`: la etiqueta DIAN que hereda un movimiento de esa categoría si no trae otra (por ejemplo
-- Salud › Medicina prepagada → «Medicina prepagada»). La pone la persona, la importación o la categorización.

alter table public.categories add column tax_tag_id uuid references public.tax_tags on delete set null;

/** «  Médico   General » → «medico general»: así se comparan nombres al importar y al categorizar. */
create function private.clave_nombre(t text) returns text
language sql immutable set search_path = '' as $$
  select lower(translate(regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g'), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'))
$$;

/** Etiqueta DIAN del país del hogar por código («medicina_prepagada») o por nombre («Medicina prepagada»). */
create function private.etiqueta_dian(p_hogar uuid, p_texto text) returns uuid
language sql stable security definer set search_path = '' as $$
  select g.id
    from public.tax_tags g join public.households h on h.pais = g.pais
   where h.id = p_hogar and nullif(btrim(p_texto), '') is not null
     and (g.codigo = lower(btrim(p_texto)) or private.clave_nombre(g.nombre) = private.clave_nombre(p_texto))
   limit 1
$$;

/**
 * Crea en bloque las categorías que faltan (padres primero, luego hijas). Lo que ya existe —mismo nombre sin tildes ni
 * mayúsculas— se reutiliza y no se modifica, salvo que no tenga etiqueta DIAN y la fila traiga una. Todo o nada.
 * `security invoker`: RLS decide (admin y editor). Ítems: {padre, nombre|null, clase, tipo, esencial, etiqueta|null}.
 * Devuelve {padres, hijas, existentes, etiquetas_desconocidas[], ids{"clase|padre|hija": id}}.
 */
create function public.importar_categorias(p_hogar uuid, p_items jsonb) returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  it record;
  raiz uuid;
  hija uuid;
  etiqueta uuid;
  padres int := 0;
  hijas int := 0;
  existentes int := 0;
  desconocidas text[] := '{}';
  ids jsonb := '{}';
begin
  if not private.tiene_rol(p_hogar, '{admin,editor}') then
    raise exception 'Tu rol es de solo lectura.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'No hay categorías para importar.';
  end if;
  if jsonb_array_length(p_items) > 500 then
    raise exception 'Importa hasta 500 categorías de una vez.';
  end if;

  for it in
    select btrim(i.padre) as padre, nullif(btrim(coalesce(i.nombre, '')), '') as nombre, i.clase, coalesce(i.tipo, 'variable') as tipo,
           coalesce(i.esencial, false) as esencial, nullif(btrim(coalesce(i.etiqueta, '')), '') as etiqueta
      from jsonb_to_recordset(p_items) as i(padre text, nombre text, clase text, tipo text, esencial boolean, etiqueta text)
  loop
    if coalesce(it.padre, '') = '' or char_length(it.padre) > 60 or char_length(coalesce(it.nombre, '')) > 60 then
      raise exception 'Cada categoría necesita un nombre de hasta 60 letras.';
    end if;
    if it.clase not in ('gasto', 'ingreso') or it.tipo not in ('fijo', 'variable') then
      raise exception 'La clase es gasto o ingreso, y el tipo fijo o variable (fila «%»).', it.padre;
    end if;
    etiqueta := private.etiqueta_dian(p_hogar, it.etiqueta);
    if it.etiqueta is not null and etiqueta is null and not (it.etiqueta = any (desconocidas)) then
      desconocidas := desconocidas || it.etiqueta;
    end if;

    -- Padre: el existente con el mismo nombre (en la misma clase) o uno nuevo.
    select c.id into raiz from public.categories c
     where c.household_id = p_hogar and c.padre_id is null and c.clase = it.clase::public.categoria_clase
       and private.clave_nombre(c.nombre) = private.clave_nombre(it.padre)
     order by c.archivada, c.created_at limit 1;
    if raiz is null then
      insert into public.categories (household_id, nombre, clase, tipo, es_esencial, tax_tag_id)
      values (p_hogar, it.padre, it.clase::public.categoria_clase, it.tipo::public.categoria_tipo, it.esencial, case when it.nombre is null then etiqueta end)
      returning id into raiz;
      padres := padres + 1;
    elsif it.nombre is null then
      existentes := existentes + 1;
      update public.categories set tax_tag_id = etiqueta where id = raiz and tax_tag_id is null and etiqueta is not null;
    end if;
    ids := ids || jsonb_build_object(it.clase || '|' || private.clave_nombre(it.padre) || '|', raiz);

    continue when it.nombre is null;
    select c.id into hija from public.categories c
     where c.household_id = p_hogar and c.padre_id = raiz and private.clave_nombre(c.nombre) = private.clave_nombre(it.nombre)
     order by c.archivada, c.created_at limit 1;
    if hija is null then
      insert into public.categories (household_id, padre_id, nombre, clase, tipo, es_esencial, tax_tag_id)
      values (p_hogar, raiz, it.nombre, it.clase::public.categoria_clase, it.tipo::public.categoria_tipo, it.esencial, etiqueta)
      returning id into hija;
      hijas := hijas + 1;
    else
      existentes := existentes + 1;
      update public.categories set tax_tag_id = etiqueta where id = hija and tax_tag_id is null and etiqueta is not null;
    end if;
    ids := ids || jsonb_build_object(it.clase || '|' || private.clave_nombre(it.padre) || '|' || private.clave_nombre(it.nombre), hija);
  end loop;

  return jsonb_build_object('padres', padres, 'hijas', hijas, 'existentes', existentes, 'etiquetas_desconocidas', to_jsonb(desconocidas), 'ids', ids);
end $$;

revoke execute on function private.clave_nombre(text), private.etiqueta_dian(uuid, text) from public, anon;
grant execute on function private.clave_nombre(text), private.etiqueta_dian(uuid, text) to authenticated;
revoke execute on function public.importar_categorias(uuid, jsonb) from public, anon;
grant execute on function public.importar_categorias(uuid, jsonb) to authenticated;

-- Las categorías base ya traían `etiqueta_dian` (código de tax_tags) pero no pasaba al hogar: ahora sí, al crear el
-- hogar y, una vez, en los hogares existentes cuya categoría con ese nombre aún no tiene etiqueta.
create or replace function private.sembrar_categorias(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_pais char(2) := coalesce((select pais from public.households where id = p_household), 'CO');
begin
  if not exists (select 1 from public.categorias_base where pais = v_pais and activa) then
    v_pais := 'CO';
  end if;
  insert into public.categories (household_id, nombre, clase, tipo, es_esencial, excluir_de_costo_vida, tax_tag_id)
  select p_household, b.nombre, b.clase, b.tipo, b.es_esencial, b.excluir_de_costo_vida,
         (select g.id from public.tax_tags g where g.pais = v_pais and g.codigo = b.etiqueta_dian)
    from public.categorias_base b
   where b.pais = v_pais and b.activa and b.padre_id is null;
  insert into public.categories (household_id, padre_id, nombre, clase, tipo, es_esencial, excluir_de_costo_vida, tax_tag_id)
  select p_household, c.id, b.nombre, b.clase, b.tipo, b.es_esencial, b.excluir_de_costo_vida,
         (select g.id from public.tax_tags g where g.pais = v_pais and g.codigo = b.etiqueta_dian)
    from public.categorias_base b
    join public.categorias_base p on p.id = b.padre_id and p.activa
    join public.categories c on c.household_id = p_household and c.padre_id is null and c.nombre = p.nombre
   where b.pais = v_pais and b.activa;
end $$;

update public.categories c
   set tax_tag_id = g.id
  from public.categorias_base b, public.households h, public.tax_tags g
 where h.id = c.household_id and b.pais = h.pais and b.padre_id is null and c.padre_id is null
   and b.nombre = c.nombre and b.clase = c.clase and b.etiqueta_dian is not null
   and g.pais = h.pais and g.codigo = b.etiqueta_dian and c.tax_tag_id is null;

-- Etiqueta DIAN automática (decisión 53): un movimiento sin etiqueta toma la de su categoría al crearse o al cambiar
-- de categoría. Vale para todo lo que registra: a mano, importación, comprobantes, pagos fijos y «Categorizar». Si la
-- persona o la IA ya pusieron una, se respeta; si después la quita a mano (misma categoría), no se vuelve a poner.
create function private.etiqueta_de_categoria() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tax_tag_id is null and new.category_id is not null
     and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id) then
    select c.tax_tag_id into new.tax_tag_id
      from public.categories c
     where c.id = new.category_id and c.household_id = new.household_id;
  end if;
  return new;
end $$;
revoke execute on function private.etiqueta_de_categoria() from public, anon, authenticated;

create trigger transactions_etiqueta_categoria
  before insert or update of category_id on public.transactions
  for each row execute function private.etiqueta_de_categoria();
