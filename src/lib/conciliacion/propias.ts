import { normalizarDescripcion } from "@/lib/importacion";

/**
 * Plata que se mueve entre cuentas de la misma familia (decisión 58): pagar la tarjeta desde el banco, pasar del
 * banco al Nequi propio. No es gasto ni ingreso: es una transferencia. Puro, sin base.
 */

export type CuentaPropia = {
  id: string;
  tipo: "banco" | "efectivo" | "tarjeta" | "billetera";
  nombre: string;
  entidad?: string | null;
  ultimos4?: string | null;
};

const texto = (t: string | null | undefined) => ` ${normalizarDescripcion(t ?? "")} `;
const tiene = (t: string, ...ps: string[]) => ps.some((p) => t.includes(` ${p} `));

/** Marcas y abreviaturas de tarjeta de crédito en los extractos colombianos. */
const MARCAS = ["tarjeta", "tarj", "tc", "t c", "visa", "master", "mastercard", "amex", "american express", "diners", "credito", "cred"];
/** Devoluciones y reversos: entran a la tarjeta pero no son un pago. */
const REVERSOS = ["devolucion", "reverso", "reversion", "anulacion", "ajuste", "cashback", "reembolso"];

/**
 * ¿La descripción es el pago de una tarjeta? Desde el banco: «PAGO TARJETA CREDITO VISA», «PAGO TC 4567»,
 * «ABONO TARJ CRED». Desde la tarjeta (`enTarjeta`): cualquier pago o abono que entra («PAGO RECIBIDO GRACIAS»,
 * «PAGO PSE»), menos devoluciones.
 */
export function esPagoTarjeta(descripcion: string | null, enTarjeta = false): boolean {
  const t = texto(descripcion);
  if (tiene(t, ...REVERSOS)) return false;
  const pago = tiene(t, "pago", "pagos", "pague", "pagamos", "pagar", "abono", "abonos", "abone", "pse", "gracias");
  if (enTarjeta) return pago;
  // «COMPRA CON TARJETA DEBITO» o «pagué con la tarjeta en Éxito» son compras hechas con la tarjeta, no su pago.
  if (tiene(t, "debito", "compra", "compras", "pos") || / con (la |mi )?(tarjeta|tarj|tc|visa|master|mastercard|amex|credito) /.test(t)) return false;
  return pago && tiene(t, ...MARCAS);
}

/** Palabras que identifican la cuenta en un texto del banco: entidad, nombre y últimos 4 dígitos. */
function senas(c: CuentaPropia): string[] {
  const genericas = new Set(["cuenta", "ahorros", "corriente", "tarjeta", "credito", "banco", "mi", "de", "la", "el", "visa", "master", "mastercard"]);
  const ps = `${c.entidad ?? ""} ${c.nombre}`
    .split(/\s+/)
    .map((p) => normalizarDescripcion(p))
    .filter((p) => p.length >= 4 && !genericas.has(p));
  return c.ultimos4 ? [...ps, c.ultimos4] : ps;
}

/** Las cuentas propias (menos `excluir`) que el texto nombra: «PAGO TC 4567» → la terminada en 4567. */
export function cuentasMencionadas(descripcion: string | null, cuentas: CuentaPropia[], excluir?: string): CuentaPropia[] {
  const t = texto(descripcion);
  const digitos = t.replace(/\D+/g, " ");
  const porDigitos = cuentas.filter((c) => c.id !== excluir && c.ultimos4 && digitos.includes(c.ultimos4));
  if (porDigitos.length) return porDigitos;
  return cuentas.filter((c) => c.id !== excluir && senas(c).some((p) => !/^\d+$/.test(p) && tiene(t, p)));
}

/**
 * La tarjeta que se está pagando: la que el texto nombra (últimos 4, entidad o nombre) o, si la familia tiene una
 * sola tarjeta, esa. `segura` = no había que adivinar entre varias.
 */
export function tarjetaDelPago(descripcion: string | null, cuentas: CuentaPropia[]): { cuenta: CuentaPropia; segura: boolean } | null {
  const tarjetas = cuentas.filter((c) => c.tipo === "tarjeta");
  if (!tarjetas.length) return null;
  const nombradas = cuentasMencionadas(descripcion, tarjetas);
  if (nombradas.length === 1) return { cuenta: nombradas[0], segura: true };
  if (tarjetas.length === 1) return { cuenta: tarjetas[0], segura: true };
  return { cuenta: (nombradas[0] ?? tarjetas[0])!, segura: false };
}

/** Palabras de relleno en transferencias propias («RECIBISTE DE», «RECARGA DESDE», «ENVIO A CUENTA»). */
const RELLENO_PROPIA = new Set(
  (
    "pago pagos abono abonos transferencia transferencias transf trans traslado envio enviaste enviado recibiste recibi recibido " +
    "recarga recargaste desde hacia cuenta cuentas ahorros corriente propia propias entre gracias deposito consignacion " +
    "nequi daviplata transfiya breb bre llave llaves dale movii bancolombia davivienda bbva bogota occidente popular " +
    "caja social itau scotiabank colpatria villas falabella lulo rappipay banco bancos tarjeta credito pse ach"
  ).split(" "),
);

/**
 * ¿El texto puede ser un movimiento entre cuentas propias? Sí si no nombra a nadie más: solo canales, bancos,
 * relleno o los nombres de las cuentas y de la familia («TRANSFERENCIA NEQUI», «RECIBISTE DE BANCOLOMBIA»).
 * «PAGO NEQUI JUAN PEREZ» no: nombra a alguien de fuera.
 */
export function pareceEntrePropias(descripcion: string | null, cuentas: CuentaPropia[], nombres: string[] = []): boolean {
  const propias = new Set([...cuentas.flatMap(senas), ...nombres.flatMap((n) => normalizarDescripcion(n).split(" "))]);
  return normalizarDescripcion(descripcion ?? "")
    .split(" ")
    .filter((p) => p.length >= 3 && !/^\d+$/.test(p))
    .every((p) => RELLENO_PROPIA.has(p) || propias.has(p) || MARCAS.includes(p));
}

/** Nombre corto para el movimiento: «Pago Visa Bancolombia» o «A Nequi». */
export function nombreTransferencia(destino: CuentaPropia): string {
  return destino.tipo === "tarjeta" ? `Pago ${destino.nombre}`.slice(0, 120) : `A ${destino.nombre}`.slice(0, 120);
}

/** Transferencia programada (el pago fijo de la tarjeta) candidata a confirmarse con un pago real. */
export type TransferenciaPendiente = { id: string; fecha: string; monto: number; account_id: string; cuenta_destino_id: string | null; comercio: string | null };

/**
 * El pago fijo de la tarjeta pendiente que este pago confirma: la misma tarjeta (destino), ±12 días y cualquier
 * monto —el de la tarjeta cambia cada mes con el extracto—. Si hay varios, el más cercano en fecha; a igual
 * fecha, el que sale de la misma cuenta.
 */
export function buscarTransferenciaPendiente(
  p: { fecha: string; account_id: string; cuenta_destino_id: string },
  pendientes: TransferenciaPendiente[],
): TransferenciaPendiente | null {
  const dia = (f: string) => Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10))) / 86_400_000;
  let mejor: { t: TransferenciaPendiente; puntaje: number } | null = null;
  for (const t of pendientes) {
    if (t.cuenta_destino_id !== p.cuenta_destino_id) continue;
    const d = Math.abs(dia(t.fecha) - dia(p.fecha));
    if (d > 12) continue;
    const puntaje = d + (t.account_id === p.account_id ? 0 : 0.5);
    if (!mejor || puntaje < mejor.puntaje) mejor = { t, puntaje };
  }
  return mejor?.t ?? null;
}

/**
 * «Pagué la tarjeta Visa 1.200.000» o el comprobante PSE del pago (asistente, WhatsApp): es plata del banco a la
 * tarjeta, no un gasto (decisiones 9 y 58). Devuelve las dos cuentas, o null si no es el pago de una tarjeta propia.
 */
export function pagoDeTarjeta(
  d: { tipo: "gasto" | "ingreso"; comercio: string | null; account_id: string | null },
  cuentas: CuentaPropia[],
  cuentaPorDefecto: string | null,
): { origen: string; tarjeta: CuentaPropia } | null {
  if (d.tipo !== "gasto" || !esPagoTarjeta(d.comercio)) return null;
  const leida = cuentas.find((c) => c.id === d.account_id);
  // Si la cuenta leída es la tarjeta («pagué la Visa»), esa es la que se paga y el dinero sale de la de siempre.
  const tarjeta = leida?.tipo === "tarjeta" ? leida : tarjetaDelPago(d.comercio, cuentas)?.cuenta;
  const origen = leida && leida.tipo !== "tarjeta" ? leida.id : cuentaPorDefecto;
  return tarjeta && origen && origen !== tarjeta.id ? { origen, tarjeta } : null;
}
