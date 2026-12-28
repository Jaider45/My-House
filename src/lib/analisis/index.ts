import { patronDe } from "@/lib/comprobantes";
import { normalizarDescripcion } from "@/lib/importacion";

/**
 * Análisis de gastos (decisión 54). Puro: la página carga los movimientos y esto arma lo que se grafica.
 * Cuenta solo gastos confirmados y deja fuera las categorías marcadas «no es costo de vida» (ahorro, inversión):
 * mover plata a un ahorro no es gastarla.
 *
 * Gasto hormiga: compra pequeña (hasta `tope`) en algo variable y no esencial —o sin categoría— de un comercio que se
 * repite `veces` o más por mes en promedio. Lo que suma al año sale del promedio mensual × 12.
 */

export type MovGasto = { fecha: string; monto: number; comercio: string | null; category_id: string | null };
export type CatAnalisis = { id: string; nombre: string; padre_id: string | null; tipo: "fijo" | "variable"; es_esencial: boolean; excluir_de_costo_vida: boolean };
export type ConfigHormiga = { tope: number; veces: number };

export type FilaCategoria = { id: string | null; nombre: string; total: number; pct: number; anterior: number; hijas: { id: string | null; nombre: string; total: number }[] };
export type Hormiga = { nombre: string; veces: number; total: number; promedio: number; anual: number };
export type Comercio = { nombre: string; veces: number; total: number };

export type Analisis = {
  total: number;
  totalAnterior: number;
  /** % de cambio contra el periodo anterior (null si el anterior es 0). */
  variacion: number | null;
  porCategoria: FilaCategoria[];
  hormiga: { total: number; compras: number; anual: number; comercios: Hormiga[] };
  comercios: Comercio[];
};

const SIN = "Sin categoría";

/** Comercio para agrupar: el patrón («EXITO», «NETFLIX») o la descripción normalizada. */
export const comercioDe = (texto: string | null) => {
  const t = (texto ?? "").trim();
  if (!t) return "";
  return patronDe(t) || normalizarDescripcion(t);
};

/**
 * Nombre visible de un comercio agrupado: la primera forma en que apareció, sin lo que agrega el banco («COMPRA EN»,
 * «PAGO PSE», «TRANSFERENCIA A») ni números de referencia al final.
 */
export const bonito = (t: string) =>
  t
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(compra|pago|transf\w*|debito|d[eé]bito|retiro|abono)(\s+(en|pse|a|de|automatico|automático))*\s+/i, "")
    .replace(/(\s+#?\d+)+$/, "")
    .slice(0, 60) || t.trim().slice(0, 60);

export function analizarGastos(e: {
  /** Gastos del periodo. */
  movimientos: MovGasto[];
  /** Gastos del periodo anterior (mismo largo), para comparar. */
  anteriores: MovGasto[];
  categorias: CatAnalisis[];
  /** Meses que cubre el periodo (para el promedio mensual de las hormigas). */
  meses: number;
  hormiga: ConfigHormiga;
}): Analisis {
  const cats = new Map(e.categorias.map((c) => [c.id, c]));
  const excluida = (id: string | null) => Boolean(id && cats.get(id)?.excluir_de_costo_vida);
  const raizDe = (id: string | null) => {
    const c = id ? cats.get(id) : undefined;
    if (!c) return null;
    return c.padre_id && cats.has(c.padre_id) ? cats.get(c.padre_id)! : c;
  };
  const movs = e.movimientos.filter((m) => m.monto > 0 && !excluida(m.category_id));
  const previos = e.anteriores.filter((m) => m.monto > 0 && !excluida(m.category_id));
  const total = movs.reduce((s, m) => s + m.monto, 0);
  const totalAnterior = previos.reduce((s, m) => s + m.monto, 0);

  // ── Por categoría principal, con sus subcategorías ──
  const filas = new Map<string, FilaCategoria>();
  const fila = (raiz: CatAnalisis | null) => {
    const k = raiz?.id ?? SIN;
    const f = filas.get(k) ?? { id: raiz?.id ?? null, nombre: raiz?.nombre ?? SIN, total: 0, pct: 0, anterior: 0, hijas: [] };
    filas.set(k, f);
    return f;
  };
  for (const m of movs) {
    const raiz = raizDe(m.category_id);
    const f = fila(raiz);
    f.total += m.monto;
    const propia = m.category_id ? cats.get(m.category_id) : undefined;
    const hija = propia && raiz && propia.id !== raiz.id ? propia : null;
    const nombreHija = hija?.nombre ?? (raiz ? `${raiz.nombre} (general)` : SIN);
    const h = f.hijas.find((x) => x.id === (hija?.id ?? null)) ?? (f.hijas.push({ id: hija?.id ?? null, nombre: nombreHija, total: 0 }), f.hijas[f.hijas.length - 1]);
    h.total += m.monto;
  }
  for (const m of previos) {
    const raiz = raizDe(m.category_id);
    const f = filas.get(raiz?.id ?? SIN);
    if (f) f.anterior += m.monto; // solo se compara lo que aparece en este periodo
  }
  const porCategoria = [...filas.values()]
    .map((f) => ({ ...f, pct: total ? Math.round((f.total / total) * 1000) / 10 : 0, hijas: f.hijas.sort((a, b) => b.total - a.total) }))
    .sort((a, b) => b.total - a.total);

  // ── Comercios ──
  const porComercio = new Map<string, { nombre: string; veces: number; total: number; hormigaVeces: number; hormigaTotal: number }>();
  for (const m of movs) {
    const k = comercioDe(m.comercio);
    if (!k) continue;
    const c = porComercio.get(k) ?? { nombre: bonito(m.comercio!), veces: 0, total: 0, hormigaVeces: 0, hormigaTotal: 0 };
    c.veces += 1;
    c.total += m.monto;
    const cat = m.category_id ? cats.get(m.category_id) : undefined;
    const pequena = m.monto <= e.hormiga.tope && (!cat || (cat.tipo === "variable" && !cat.es_esencial));
    if (pequena) {
      c.hormigaVeces += 1;
      c.hormigaTotal += m.monto;
    }
    porComercio.set(k, c);
  }
  const comercios = [...porComercio.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)
    .map(({ nombre, veces, total: t }) => ({ nombre, veces, total: t }));

  // ── Hormigas: compras pequeñas que se repiten ──
  const meses = Math.max(1, e.meses);
  const hormigas = [...porComercio.values()]
    .filter((c) => c.hormigaVeces / meses >= e.hormiga.veces)
    .map((c) => {
      const mensual = c.hormigaTotal / meses;
      return { nombre: c.nombre, veces: c.hormigaVeces, total: c.hormigaTotal, promedio: Math.round(c.hormigaTotal / c.hormigaVeces), anual: Math.round(mensual * 12) };
    })
    .sort((a, b) => b.total - a.total);
  const totalHormiga = hormigas.reduce((s, h) => s + h.total, 0);

  return {
    total,
    totalAnterior,
    variacion: totalAnterior ? Math.round(((total - totalAnterior) / totalAnterior) * 100) : null,
    porCategoria,
    hormiga: {
      total: totalHormiga,
      compras: hormigas.reduce((s, h) => s + h.veces, 0),
      anual: Math.round((totalHormiga / meses) * 12),
      comercios: hormigas,
    },
    comercios,
  };
}

/** Total de gasto por mes (YYYY-MM), en orden, con 0 en los meses sin gastos. */
export function gastoPorMes(movimientos: MovGasto[], categorias: CatAnalisis[], meses: string[]): { mes: string; total: number }[] {
  const excluidas = new Set(categorias.filter((c) => c.excluir_de_costo_vida).map((c) => c.id));
  const totales = new Map(meses.map((m) => [m, 0]));
  for (const m of movimientos) {
    if (m.monto <= 0 || (m.category_id && excluidas.has(m.category_id))) continue;
    const mes = m.fecha.slice(0, 7);
    if (totales.has(mes)) totales.set(mes, totales.get(mes)! + m.monto);
  }
  return meses.map((mes) => ({ mes, total: totales.get(mes)! }));
}

export type Periodo = "mes" | "trimestre" | "anio";
export const PERIODOS: { valor: Periodo; texto: string; corto: string; meses: number }[] = [
  { valor: "mes", texto: "Este mes", corto: "Este mes", meses: 1 },
  { valor: "trimestre", texto: "Últimos 3 meses", corto: "3 meses", meses: 3 },
  { valor: "anio", texto: "Últimos 12 meses", corto: "12 meses", meses: 12 },
];
