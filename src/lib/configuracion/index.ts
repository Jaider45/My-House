import { normalizarDescripcion } from "@/lib/importacion";
import { patronDe, reglaPara, type ReglaComercio } from "@/lib/comprobantes";

/**
 * Configuración del hogar compartida entre la app y el conector de Claude (decisión 61). Puro: lo que toca la base
 * está en `servidor.ts`.
 */

/** Un patrón de regla útil identifica a quién se pagó: «nequi» o «pago pse» mandarían todo a una categoría. */
export function problemaDelPatron(patron: string): string | null {
  const limpio = normalizarDescripcion(patron);
  if (limpio.length < 2) return "Escribe al menos 2 letras del comercio.";
  if (limpio.length > 80) return "El patrón es muy largo: usa 1 o 2 palabras del comercio.";
  if (!patronDe(limpio)) {
    return `«${patron.trim()}» no dice a quién se pagó (es un canal o una palabra del banco). Usa el nombre del comercio, por ejemplo «exito» o «netflix».`;
  }
  return null;
}

export type MovimientoParaProbar = { comercio: string; category_id: string | null; tipo: string };

export type PruebaRegla = {
  /** Movimientos ya registrados cuyo comercio contiene el patrón. */
  coinciden: number;
  /** De esos, cuántos tienen hoy otra categoría (o ninguna). La regla no los cambia: aplica a lo que llegue. */
  conOtraCategoria: number;
  /** Comercios distintos que coinciden, los más repetidos primero (máx. 8). */
  ejemplos: { comercio: string; veces: number }[];
  /** Otra regla activa que ganaría por ser más específica (patrón más largo), si la hay. */
  laGanaria: string | null;
};

/** Qué pasaría con una regla: a qué comercios aplica, cuántos tienen hoy otra categoría y si otra regla gana. */
export function probarPatron(patron: string, categoria: string | null, movimientos: MovimientoParaProbar[], reglas: ReglaComercio[]): PruebaRegla {
  const nueva: ReglaComercio = { patron, category_id: categoria ?? "", ambito: null, activa: true };
  const veces = new Map<string, number>();
  let coinciden = 0;
  let conOtraCategoria = 0;
  for (const m of movimientos) {
    if (!m.comercio || !reglaPara(m.comercio, [nueva])) continue;
    coinciden++;
    if (categoria && m.category_id !== categoria) conOtraCategoria++;
    veces.set(m.comercio, (veces.get(m.comercio) ?? 0) + 1);
  }
  const otras = reglas.filter((r) => r.activa && normalizarDescripcion(r.patron) !== normalizarDescripcion(patron));
  let laGanaria: string | null = null;
  for (const comercio of veces.keys()) {
    const ganadora = reglaPara(comercio, [...otras, nueva]);
    if (ganadora && ganadora !== nueva) {
      laGanaria = ganadora.patron;
      break;
    }
  }
  return {
    coinciden,
    conOtraCategoria,
    ejemplos: [...veces].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([comercio, n]) => ({ comercio, veces: n })),
    laGanaria,
  };
}

/** Cambios por hora que acepta el conector por hogar (cada herramienta que escribe cuenta uno). */
export const CAMBIOS_POR_HORA = 120;
/** Elementos por llamada en las herramientas de lote (categorías, reglas, presupuesto). */
export const MAX_LOTE = 100;
