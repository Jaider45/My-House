import "server-only";
import type { obtenerContexto } from "@/lib/sesion";
import { mensajeError } from "@/lib/acciones";
import { opcionesCategoria, type Categoria } from "@/lib/categorias";
import { CONFIANZA_MINIMA, reglasGlobalesDelHogar, type ReglaComercio } from "@/lib/comprobantes";
import { categorizarMovimientos, iaDelHogar, type UsoIa } from "@/lib/ia";
import { registrarUsos } from "@/lib/ia/uso";
import { registrarError } from "@/lib/registro-tecnico";
import { agruparParaIa, categoriaPorNombre, claveAgrupar, crearSugeridor, reglasPorAprender, type Pendiente, type Sugerencia } from ".";

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

/** Comercios distintos por pedido al modelo: cabe holgado en la salida y responde en segundos. */
export const MAX_GRUPOS_IA = 150;

/** Reglas, historial y categorías del hogar, en una sola ida a la base. */
async function cargarFuentes(ctx: Ctx) {
  const [{ data: categorias }, { data: reglas }, { data: globales }, { data: historial }, { data: umbral }] = await Promise.all([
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
  ]);
  const cats = ((categorias ?? []) as Categoria[]).filter((c) => !c.archivada);
  const activas = cats.map((c) => ({ id: c.id, nombre: c.nombre }));
  return {
    categorias: cats,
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
      { gasto: opciones.gasto.map((c) => c.etiqueta), ingreso: opciones.ingreso.map((c) => c.etiqueta), ejemplos },
      (u) => usos.push(u),
    ).finally(() => registrarUsos(ctx, usos, Date.now() - inicio));

    const porClave = new Map<string, Sugerencia>();
    for (const item of respuesta.items) {
      const g = grupos[item.indice];
      if (!g || item.confianza < datos.umbral) continue;
      const lista = opciones[g.tipo].map((c) => ({ ...c, nombre: nombres.get(c.id) ?? c.etiqueta }));
      const id = categoriaPorNombre(item.categoria, lista);
      if (id) porClave.set(claveAgrupar(g), { category_id: id, fuente: "ia", confianza: Math.min(100, Math.max(0, item.confianza)) });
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
