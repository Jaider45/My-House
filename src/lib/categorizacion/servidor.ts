import "server-only";
import type { obtenerContexto } from "@/lib/sesion";
import { mensajeError } from "@/lib/acciones";
import { opcionesCategoria, type Categoria } from "@/lib/categorias";
import { CONFIANZA_MINIMA, reglasGlobalesDelHogar, type ReglaComercio } from "@/lib/comprobantes";
import { categorizarMovimientos, iaDelHogar, type UsoIa } from "@/lib/ia";
import { registrarUsos } from "@/lib/ia/uso";
import { registrarError } from "@/lib/registro-tecnico";
import { claveNombre } from "@/lib/categorias/importar";
import {
  agruparParaIa,
  categoriaPorNombre,
  claveAgrupar,
  codificarNueva,
  crearSugeridor,
  leerNueva,
  nuevaDesdeTexto,
  reglasPorAprender,
  type Nueva,
  type Pendiente,
  type Sugerencia,
} from ".";

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

/** Comercios distintos por pedido al modelo: cabe holgado en la salida y responde en segundos. */
export const MAX_GRUPOS_IA = 150;

/** Reglas, historial y categorías del hogar, en una sola ida a la base. */
async function cargarFuentes(ctx: Ctx) {
  const [{ data: categorias }, { data: reglas }, { data: globales }, { data: historial }, { data: umbral }, { data: etiquetas }] = await Promise.all([
    ctx.supabase.from("categories").select("id, nombre, padre_id, clase, tipo, es_esencial, excluir_de_costo_vida, archivada"),
    ctx.supabase.from("merchant_rules").select("patron, category_id, ambito, activa"),
    ctx.supabase.from("reglas_comercio_globales").select("patron, categoria, ambito").eq("pais", ctx.hogar.pais),
    ctx.supabase
      .from("transactions")
      .select("comercio, category_id, tipo")
      .not("comercio", "is", null)
      .not("category_id", "is", null)
      .neq("origen", "recurrente")
      .order("fecha", { ascending: false })
      .limit(3000),
    ctx.supabase.from("plataforma_config").select("valor").eq("clave", "ia_umbral").maybeSingle(),
    ctx.supabase.from("tax_tags").select("codigo, nombre").eq("pais", ctx.hogar.pais).order("nombre"),
  ]);
  const cats = ((categorias ?? []) as Categoria[]).filter((c) => !c.archivada);
  const activas = cats.map((c) => ({ id: c.id, nombre: c.nombre }));
  return {
    categorias: cats,
    etiquetas: etiquetas ?? [],
    reglas: (reglas ?? []) as ReglaComercio[],
    umbral: typeof umbral?.valor === "number" ? umbral.valor : CONFIANZA_MINIMA,
    fuentes: {
      clases: new Map(cats.map((c) => [c.id, c.clase])),
      reglas: (reglas ?? []) as ReglaComercio[],
      globales: reglasGlobalesDelHogar(globales ?? [], activas),
      historial: (historial ?? []).map((h) => ({ comercio: h.comercio!, category_id: h.category_id!, tipo: h.tipo })),
    },
  };
}

export type ResultadoSugerir = { sugerencias: (Sugerencia | null)[]; ia: "usada" | "sin_pendientes" | "no_configurada" | "omitida"; aviso?: string };

/**
 * Sugiere categoría para cada movimiento: primero reglas e historial (gratis, al instante) y, si `conIa`, le pregunta
 * al modelo por los comercios que quedaron sin sugerencia. Un error de la IA no rompe nada: se devuelve como aviso.
 */
export async function sugerirCategorias(ctx: Ctx, pendientes: Pendiente[], o: { conIa: boolean }): Promise<ResultadoSugerir> {
  const datos = await cargarFuentes(ctx);
  const sugerir = crearSugeridor(datos.fuentes);
  const sugerencias = pendientes.map(sugerir);

  const sinSugerencia = pendientes.filter((_, i) => !sugerencias[i]);
  const grupos = agruparParaIa(sinSugerencia, MAX_GRUPOS_IA);
  if (!o.conIa) return { sugerencias, ia: "omitida" };
  if (!grupos.length) return { sugerencias, ia: "sin_pendientes" };

  const [ia, cupo] = await Promise.all([iaDelHogar(ctx), ctx.supabase.rpc("reservar_uso_ia", { p_hogar: ctx.hogar.id, p_tipo: "categorizacion" })]);
  if (!ia) return { sugerencias, ia: "no_configurada" };
  if (cupo.error) return { sugerencias, ia: "omitida", aviso: mensajeError(cupo.error) };

  const opciones = {
    gasto: opcionesCategoria(datos.categorias, "gasto"),
    ingreso: opcionesCategoria(datos.categorias, "ingreso"),
  };
  const nombres = new Map(datos.categorias.map((c) => [c.id, c.nombre]));
  const etiquetas = new Map([...opciones.gasto, ...opciones.ingreso].map((c) => [c.id, c.etiqueta]));
  const ejemplos = datos.reglas
    .filter((r) => r.activa && etiquetas.has(r.category_id))
    .slice(0, 60)
    .map((r) => `${r.patron} → ${etiquetas.get(r.category_id)}`);

  const usos: UsoIa[] = [];
  const inicio = Date.now();
  try {
    const respuesta = await categorizarMovimientos(
      ia,
      grupos,
      {
        gasto: opciones.gasto.map((c) => c.etiqueta),
        ingreso: opciones.ingreso.map((c) => c.etiqueta),
        ejemplos,
        etiquetasDian: datos.etiquetas.map((e) => `${e.codigo}: ${e.nombre}`),
      },
      (u) => usos.push(u),
    ).finally(() => registrarUsos(ctx, usos, Date.now() - inicio));

    const codigos = new Set(datos.etiquetas.map((e) => e.codigo));
    const porClave = new Map<string, Sugerencia>();
    for (const item of respuesta.items) {
      const g = grupos[item.indice];
      if (!g || item.confianza < datos.umbral) continue;
      const lista = opciones[g.tipo].map((c) => ({ ...c, nombre: nombres.get(c.id) ?? c.etiqueta }));
      const confianza = Math.min(100, Math.max(0, item.confianza));
      const etiqueta = item.etiqueta_dian && codigos.has(item.etiqueta_dian) ? item.etiqueta_dian : null;
      const id = categoriaPorNombre(item.categoria, lista);
      if (id) {
        porClave.set(claveAgrupar(g), { category_id: id, fuente: "ia", confianza, etiqueta });
        continue;
      }
      // Ninguna encaja: la IA propone crear una (la persona la confirma al aplicar). Si ya existe con ese nombre, esa.
      const nueva = nuevaDesdeTexto(item.nueva_categoria, g.tipo);
      if (!nueva) continue;
      const existente = existenteDe(nueva, datos.categorias);
      porClave.set(
        claveAgrupar(g),
        existente ? { category_id: existente, fuente: "ia", confianza, etiqueta } : { category_id: codificarNueva(nueva), nueva, fuente: "ia", confianza, etiqueta },
      );
    }
    return {
      sugerencias: sugerencias.map((s, i) => s ?? porClave.get(claveAgrupar(pendientes[i])) ?? null),
      ia: "usada",
      aviso: grupos.length < agruparParaIa(sinSugerencia, Infinity).length ? `La IA revisó los primeros ${MAX_GRUPOS_IA} comercios; vuelve a intentarlo para el resto.` : undefined,
    };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : "No pude categorizar con IA.";
    await registrarError(ctx, "importacion", `Categorizar: ${mensaje}`, { grupos: grupos.length, proveedor: ia.proveedor, modelo: ia.modelo });
    return { sugerencias, ia: "omitida", aviso: mensaje };
  }
}

/**
 * Aprende de lo que la familia dejó categorizado (al importar o al aplicar «Categorizar»): crea o corrige la regla
 * del comercio para que la próxima vez salga sola. Nunca rompe la acción que lo pide.
 */
export async function aprenderCategorias(ctx: Ctx, elegidos: { descripcion: string; category_id: string }[]): Promise<number> {
  if (!elegidos.length) return 0;
  const { data: reglas } = await ctx.supabase.from("merchant_rules").select("patron, category_id, ambito, activa");
  const nuevas = reglasPorAprender(elegidos, (reglas ?? []) as ReglaComercio[]);
  if (!nuevas.length) return 0;
  const { error } = await ctx.supabase
    .from("merchant_rules")
    .upsert(
      nuevas.map((r) => ({ household_id: ctx.hogar.id, patron: r.patron, category_id: r.category_id, activa: true })),
      { onConflict: "household_id,patron" },
    );
  if (error) {
    console.warn(`[categorizacion] no se aprendieron reglas: ${error.message}`);
    return 0;
  }
  return nuevas.length;
}

/** ¿Ya existe esa categoría (o su padre, si no trae hija) con ese nombre, sin tildes ni mayúsculas? */
function existenteDe(n: Nueva, categorias: Categoria[]): string | null {
  const raiz = categorias.find((c) => !c.padre_id && c.clase === n.clase && claveNombre(c.nombre) === claveNombre(n.padre));
  if (!raiz) return null;
  if (!n.nombre) return raiz.id;
  return categorias.find((c) => c.padre_id === raiz.id && claveNombre(c.nombre) === claveNombre(n.nombre!))?.id ?? null;
}

/**
 * Al aplicar (importador o «Categorizar»): crea las categorías nuevas que la persona confirmó (`nueva:…`) con
 * `importar_categorias` —todo o nada, sin duplicar— y devuelve la id real de cada valor. Las ids normales pasan igual.
 */
export async function resolverCategorias(ctx: Ctx, valores: (string | null)[]): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const nuevas = new Map<string, Nueva>();
  for (const v of valores) {
    if (!v) continue;
    const n = leerNueva(v);
    if (n) nuevas.set(v, n);
    else ids.set(v, v);
  }
  if (!nuevas.size) return ids;
  const { data, error } = await ctx.supabase.rpc("importar_categorias", {
    p_hogar: ctx.hogar.id,
    p_items: [...nuevas.values()].map((n) => ({ padre: n.padre, nombre: n.nombre, clase: n.clase, tipo: "variable", esencial: false, etiqueta: null })),
  });
  if (error) throw new Error(mensajeError(error));
  const creadas = (data as { ids: Record<string, string> }).ids;
  for (const [valor, n] of nuevas) {
    const id = creadas[`${n.clase}|${claveNombre(n.padre)}|${n.nombre ? claveNombre(n.nombre) : ""}`];
    if (!id) throw new Error(`No pude crear la categoría «${n.padre}».`);
    ids.set(valor, id);
  }
  return ids;
}

/** Ids de las etiquetas DIAN por código («gmf» → uuid), para guardar las que propuso la IA. */
export async function etiquetasPorCodigo(ctx: Ctx, codigos: (string | null | undefined)[]): Promise<Map<string, string>> {
  const lista = [...new Set(codigos.filter((c): c is string => Boolean(c)))];
  if (!lista.length) return new Map();
  const { data } = await ctx.supabase.from("tax_tags").select("id, codigo").eq("pais", ctx.hogar.pais).in("codigo", lista);
  return new Map((data ?? []).map((e) => [e.codigo, e.id]));
}
