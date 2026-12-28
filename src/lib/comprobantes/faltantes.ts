/**
 * Qué dato le falta a un comprobante leído y cómo preguntarlo. Lo decide la app, no el modelo: el modelo lee una vez y
 * devuelve el JSON; si un campo llega vacío, el chat lo pregunta sin volver a llamar a la IA. Puro: lo usan el servidor
 * (para decidir si registra) y el chat (para preguntar paso a paso).
 */
export type Faltante = "monto" | "fecha" | "comercio" | "categoria";

/** Lo que el modelo escribe cuando no sabe el comercio («No especificado», «Pago»…): cuenta como vacío. */
const SIN_COMERCIO = /^(no especificad[oa]|desconocid[oa]|sin (nombre|comercio|especificar|dato)|no (aplica|disponible|legible)|n\/?a|ninguno|comercio|comprobante|(pago|compra|gasto)( (por identificar|sin identificar|no identificad[oa]|desconocid[oa]|varios))?|pago|compra|gasto|ingreso|transferencia|abono|consignaci[oó]n|varios|otros?|-+|\?+)$/i;

export const comercioVacio = (comercio: string | null | undefined) => !comercio?.trim() || SIN_COMERCIO.test(comercio.trim());

export function preguntaDe(campo: Faltante, tipo: "gasto" | "ingreso" = "gasto"): string {
  switch (campo) {
    case "monto":
      return "¿Cuánto fue el total?";
    case "fecha":
      return "¿De qué fecha es?";
    case "comercio":
      return tipo === "ingreso" ? "¿Quién te hizo este pago?" : "¿En qué lugar realizaste la compra?";
    case "categoria":
      return tipo === "ingreso" ? "¿Cuál es la categoría de este ingreso?" : "¿Cuál es la categoría de este gasto?";
  }
}

/** Los datos que faltan, en el orden en que se preguntan (la categoría al final: con ella se registra). */
export function faltantes(d: { monto: number | null | undefined; fecha: string | null | undefined; comercio: string | null | undefined; categoria: string | null | undefined }): Faltante[] {
  return [!d.monto && "monto", !d.fecha && "fecha", comercioVacio(d.comercio) && "comercio", !d.categoria && "categoria"].filter((x): x is Faltante => !!x);
}
