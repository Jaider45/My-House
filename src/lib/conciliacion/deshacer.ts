/**
 * Deshacer una importación sin borrar lo que puso otro extracto (decisión 59). Puro.
 *
 * Un lote toca movimientos de dos formas:
 * - los **crea** (`import_batch_id`): borrar el lote los borra en cascada;
 * - los **une** sin crearlos (captura, pago fijo, el otro lado de una transferencia propia): `import_uniones` guarda
 *   los valores previos de las columnas que cambió.
 * Al deshacer el lote L:
 * 1. Lo que L unió vuelve a sus valores previos (solo las columnas que cambió L).
 * 2. Lo que L creó y otro lote M unió después no se borra: pasa a ser de M y pierde solo el lado de L. Si M lo había
 *    vuelto transferencia, vuelve a ser el gasto o ingreso suelto que M leyó en su extracto.
 * 3. Lo demás que creó L se borra con el lote.
 */

export type MovLote = {
  id: string;
  tipo: "gasto" | "ingreso" | "transferencia";
  account_id: string;
  cuenta_destino_id: string | null;
  import_hash: string | null;
  import_hash_destino: string | null;
  import_batch_id: string | null;
  comercio: string | null;
  descripcion_banco: string | null;
};

export type Union = { lote_id: string; transaction_id: string; previo: Record<string, unknown> };

export type Cambio = { id: string; cambios: Record<string, unknown> };

/** Columnas que una importación puede cambiar en un movimiento que no creó (las únicas que se devuelven). */
export const COLUMNAS_UNION = [
  "tipo",
  "account_id",
  "cuenta_destino_id",
  "import_hash",
  "import_hash_destino",
  "estado",
  "monto",
  "fecha",
  "category_id",
  "debt_id",
  "tax_tag_id",
  "comercio",
  "descripcion_banco",
] as const;

/** Lo que tenía el movimiento en las columnas que se van a cambiar: lo que se guarda en `import_uniones.previo`. */
export function previoDe(actual: Record<string, unknown>, cambios: Record<string, unknown>): Record<string, unknown> {
  const previo: Record<string, unknown> = {};
  for (const k of Object.keys(cambios)) {
    if (!(COLUMNAS_UNION as readonly string[]).includes(k)) continue;
    if (actual[k] !== cambios[k]) previo[k] = actual[k] ?? null;
  }
  return previo;
}

export function planDeshacer(
  lote: string,
  creados: MovLote[],
  /** Uniones de L (lo que L tocó sin crear) y de otros lotes sobre lo que creó L. */
  uniones: Union[],
): { cambios: Cambio[]; unionesBorrar: { lote_id: string; transaction_id: string }[] } {
  const cambios: Cambio[] = [];
  const unionesBorrar: { lote_id: string; transaction_id: string }[] = [];
  const creadosIds = new Set(creados.map((m) => m.id));

  // 1. Lo que unió L: valores previos. (Si L también lo creó, no hace falta: se borra o lo resuelve el paso 2.)
  for (const u of uniones) {
    if (u.lote_id !== lote || creadosIds.has(u.transaction_id)) continue;
    cambios.push({ id: u.transaction_id, cambios: { ...u.previo } });
  }

  // 2. Lo que creó L y otro lote unió después.
  for (const m of creados) {
    const otra = uniones.find((u) => u.transaction_id === m.id && u.lote_id !== lote);
    if (!otra) continue;
    const p = otra.previo;
    let c: Record<string, unknown>;
    if ("tipo" in p) {
      // M volvió transferencia el movimiento suelto que creó L. Queda el lado que M leyó.
      if ("account_id" in p) {
        // M es la cuenta de origen (el dinero salió de la cuenta de M): era un gasto en M.
        c = { tipo: "gasto", cuenta_destino_id: null, import_hash_destino: null };
      } else {
        // M es la cuenta de destino: era un ingreso en M.
        c = {
          tipo: "ingreso",
          account_id: m.cuenta_destino_id,
          cuenta_destino_id: null,
          import_hash: m.import_hash_destino,
          import_hash_destino: null,
          descripcion_banco: null,
        };
      }
      c.category_id = null;
      // Sale de M: el texto del banco de M. Entra a M: no se sabe de quién (queda en Por revisar).
      c.comercio = "account_id" in p ? (m.descripcion_banco ?? m.comercio) : "Sin detalle";
    } else if ("import_hash_destino" in p) {
      // M concilió el lado que entra: se va el de L, el que sale (la transferencia queda sin extracto de origen).
      c = { import_hash: null };
    } else {
      // M concilió el lado que sale: se va el de L, el que entra.
      c = { import_hash_destino: null };
    }
    cambios.push({ id: m.id, cambios: { ...c, import_batch_id: otra.lote_id } });
    unionesBorrar.push({ lote_id: otra.lote_id, transaction_id: m.id });
  }
  return { cambios, unionesBorrar };
}
