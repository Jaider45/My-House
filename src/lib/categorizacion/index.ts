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
export type Sugerencia = { category_id: string; fuente: Fuente; confianza?: number };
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
