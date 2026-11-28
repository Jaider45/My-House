import { normalizarDescripcion } from "@/lib/importacion";
import { patronDe, reglaPara, type ReglaComercio } from "@/lib/comprobantes";

/**
 * Categorización automática (importador y botón «Categorizar»). Puro: las fuentes se cargan en `servidor.ts`.
 *
 * Orden de las fuentes, de la más a la menos confiable:
 * 1. regla: lo que la familia enseñó (merchant_rules, se aprende al corregir una categoría).
 * 2. historial: la categoría más usada para ese mismo comercio, o para su patrón, en lo ya categorizado.
 * 3. global: reglas de la plataforma (consola → Catálogos).
 * 4. ia: el modelo, solo para lo que ninguna regla resolvió (y solo si su confianza pasa el umbral).
 * Una categoría solo se propone si su clase coincide con el tipo (gasto ↔ categoría de gasto).
 */

export type Fuente = "regla" | "historial" | "global" | "ia";
/** Categoría que aún no existe y la IA propone crear (decisión 53). */
export type Nueva = { clase: TipoMov; padre: string; nombre: string | null };
/**
 * `category_id`: la id de una categoría del hogar o, si `nueva`, el valor `nueva:<clase>|<padre>|<hija>` (ver
 * `codificarNueva`): así viaja por los mismos selectores y el servidor la crea al aplicar.
 * `etiqueta`: código de la etiqueta DIAN que la IA reconoció para ese movimiento (si no, la de la categoría).
 */
export type Sugerencia = { category_id: string; fuente: Fuente; confianza?: number; nueva?: Nueva; etiqueta?: string | null };
export type TipoMov = "gasto" | "ingreso";
export type Pendiente = { descripcion: string; tipo: TipoMov };

export const ETIQUETA_FUENTE: Record<Fuente, string> = {
  regla: "Tu regla",
  historial: "Como antes",
  global: "Regla general",
  ia: "IA",
};

export type Fuentes = {
  /** Categorías activas: id → clase. */
  clases: Map<string, TipoMov>;
  reglas: ReglaComercio[];
  globales: ReglaComercio[];
  /** Movimientos ya categorizados (los más recientes primero). */
  historial: { comercio: string; category_id: string; tipo: string }[];
};

/** Categoría más votada; en empate gana la que apareció primero (la más reciente). */
function masVotada(votos: string[]): string | undefined {
  const cuenta = new Map<string, number>();
  for (const v of votos) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  let mejor: string | undefined;
  let max = 0;
  for (const [v, n] of cuenta) if (n > max) [mejor, max] = [v, n];
  return mejor;
}

/** Arma el sugeridor una vez (índices del historial) y lo aplica a cada movimiento. */
export function crearSugeridor(f: Fuentes): (m: Pendiente) => Sugerencia | null {
  const valida = (id: string | undefined, tipo: TipoMov) => (id && f.clases.get(id) === tipo ? id : undefined);

  const porComercio = new Map<string, string[]>();
  const porPatron = new Map<string, string[]>();
  for (const h of f.historial) {
    if (h.tipo !== "gasto" && h.tipo !== "ingreso") continue;
    const agregar = (mapa: Map<string, string[]>, k: string) => {
      if (!k) return;
      const lista = mapa.get(k) ?? [];
      lista.push(h.category_id);
      mapa.set(k, lista);
    };
    agregar(porComercio, `${h.tipo}|${normalizarDescripcion(h.comercio)}`);
    agregar(porPatron, `${h.tipo}|${patronDe(h.comercio)}`);
  }
  const indice = (mapa: Map<string, string[]>) => new Map([...mapa].map(([k, v]) => [k, masVotada(v)]));
  const exactos = indice(porComercio);
  const patrones = indice(porPatron);

  // Una regla solo aplica a movimientos del tipo de su categoría.
  const reglasDe = (reglas: ReglaComercio[], tipo: TipoMov) => reglas.filter((r) => f.clases.get(r.category_id) === tipo);
  const reglas = { gasto: reglasDe(f.reglas, "gasto"), ingreso: reglasDe(f.reglas, "ingreso") };
  const globales = { gasto: reglasDe(f.globales, "gasto"), ingreso: reglasDe(f.globales, "ingreso") };

  return ({ descripcion, tipo }) => {
    if (!descripcion.trim()) return null;
    const regla = reglaPara(descripcion, reglas[tipo]);
    if (regla) return { category_id: regla.category_id, fuente: "regla" };
    const patron = patronDe(descripcion);
    const historial =
      valida(exactos.get(`${tipo}|${normalizarDescripcion(descripcion)}`), tipo) ?? (patron ? valida(patrones.get(`${tipo}|${patron}`), tipo) : undefined);
    if (historial) return { category_id: historial, fuente: "historial" };
    const global = reglaPara(descripcion, globales[tipo]);
    if (global) return { category_id: global.category_id, fuente: "global" };
    return null;
  };
}

/** Clave para pedirle a la IA una sola vez cada comercio repetido («NETFLIX.COM» de 3 meses = 1 consulta). */
export const claveAgrupar = (m: Pendiente) => `${m.tipo}|${patronDe(m.descripcion) || normalizarDescripcion(m.descripcion)}`;

/** Movimientos sin sugerencia, agrupados por comercio: lo que se le pregunta al modelo (máximo `max`). */
export function agruparParaIa(pendientes: Pendiente[], max: number): Pendiente[] {
  const vistos = new Map<string, Pendiente>();
  for (const p of pendientes) {
    if (!p.descripcion.trim()) continue;
    const k = claveAgrupar(p);
    if (!vistos.has(k)) vistos.set(k, { descripcion: p.descripcion.trim().slice(0, 120), tipo: p.tipo });
    if (vistos.size >= max) break;
  }
  return [...vistos.values()];
}

/**
 * Reglas que se aprenden de lo que la familia dejó categorizado: por patrón, la categoría más elegida. No se
 * escribe la regla si ya existe igual (activa y con la misma categoría). Si existía con otra categoría, se
 * reemplaza: la última corrección manda.
 */
export function reglasPorAprender(
  elegidos: { descripcion: string; category_id: string }[],
  existentes: ReglaComercio[],
): { patron: string; category_id: string }[] {
  const votos = new Map<string, string[]>();
  for (const e of elegidos) {
    const patron = patronDe(e.descripcion);
    if (patron.length < 2) continue;
    votos.set(patron, [...(votos.get(patron) ?? []), e.category_id]);
  }
  const actuales = new Map(existentes.map((r) => [r.patron, r]));
  return [...votos].flatMap(([patron, ids]) => {
    const category_id = masVotada(ids)!;
    const actual = actuales.get(patron);
    return actual && actual.activa && actual.category_id === category_id ? [] : [{ patron, category_id }];
  });
}

/** Busca la categoría que el modelo nombró: por etiqueta completa («Hogar › Mercado») o por nombre, del tipo pedido. */
export function categoriaPorNombre(nombre: string | null, opciones: { id: string; etiqueta: string; nombre: string }[]): string | null {
  if (!nombre) return null;
  const k = normalizarDescripcion(nombre);
  return (opciones.find((o) => normalizarDescripcion(o.etiqueta) === k) ?? opciones.find((o) => normalizarDescripcion(o.nombre) === k))?.id ?? null;
}

// ───────────────────────────── categorías nuevas (decisión 53) ─────────────────────────────

const PREFIJO_NUEVA = "nueva:";
const limpiarNombre = (t: string) => t.replace(/[|]/g, "/").replace(/\s+/g, " ").trim().slice(0, 60);

/** Valor que representa una categoría por crear en un selector o en una acción. */
export function codificarNueva(n: Nueva): string {
  return `${PREFIJO_NUEVA}${n.clase}|${limpiarNombre(n.padre)}|${n.nombre ? limpiarNombre(n.nombre) : ""}`;
}

/** Lo contrario de `codificarNueva`; null si el valor es la id de una categoría que ya existe. */
export function leerNueva(valor: string | null | undefined): Nueva | null {
  if (!valor?.startsWith(PREFIJO_NUEVA)) return null;
  const [clase, padre, nombre] = valor.slice(PREFIJO_NUEVA.length).split("|");
  if ((clase !== "gasto" && clase !== "ingreso") || !padre?.trim()) return null;
  return { clase, padre: limpiarNombre(padre), nombre: nombre?.trim() ? limpiarNombre(nombre) : null };
}

/** «Mascotas › Veterinario», para mostrarla en la lista. */
export const etiquetaNueva = (n: Nueva) => (n.nombre ? `${n.padre} › ${n.nombre}` : n.padre);

/** Lee lo que escribió el modelo («Mascotas › Veterinario», «Mascotas > Veterinario» o solo «Mascotas»). */
export function nuevaDesdeTexto(texto: string | null | undefined, clase: TipoMov): Nueva | null {
  const partes = (texto ?? "").split(/\s*(?:›|>|»|\/)\s*/).map((x) => limpiarNombre(x)).filter(Boolean);
  if (!partes.length) return null;
  return { clase, padre: partes[0], nombre: partes.length > 1 ? partes.slice(1).join(" ") : null };
}

/**
 * Opciones del selector de categoría de una fila: la nueva propuesta arriba (o la que ya quedó elegida, si se copió
 * desde otra fila del mismo comercio) y luego las del hogar.
 */
export function opcionesConNueva(
  existentes: { id: string; etiqueta: string }[],
  sugerencia: Sugerencia | null | undefined,
  actual?: string | null,
): { id: string; etiqueta: string; nueva: boolean }[] {
  const lista = existentes.map((o) => ({ ...o, nueva: false }));
  const nuevas = new Map<string, Nueva>();
  if (sugerencia?.nueva) nuevas.set(sugerencia.category_id, sugerencia.nueva);
  const elegida = leerNueva(actual);
  if (elegida && actual) nuevas.set(actual, elegida);
  return [...[...nuevas].map(([id, n]) => ({ id, etiqueta: `✚ Nueva: ${etiquetaNueva(n)}`, nueva: true })), ...lista];
}
