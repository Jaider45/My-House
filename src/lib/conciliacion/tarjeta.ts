/**
 * Cuánto hay que pagar de una tarjeta de crédito (decisión 58). Puro.
 *
 * El banco cobra lo que se debía **al día de corte**; lo que se compra después va al extracto siguiente. Por eso
 * «usado» (toda la deuda) no es lo que hay que pagar este mes:
 * - deuda al corte = deuda de hoy − compras después del corte + pagos después del corte;
 * - por pagar = deuda al corte − lo ya pagado desde el corte (nunca negativo).
 * Compras a cuotas (decisión 59): cada extracto cobra monto/cuotas; lo que falta por facturar de esas compras no
 * entra en «por pagar». No conoce intereses ni el pago mínimo: es el pago total del extracto (capital).
 */

/** Fecha con el día dado en ese mes; si el mes es más corto, su último día (corte el 31 → 30 de noviembre). */
function conDia(anio: number, mes: number, dia: number): string {
  const a = anio + Math.floor((mes - 1) / 12);
  const m = ((((mes - 1) % 12) + 12) % 12) + 1;
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${a}-${String(m).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/** El último corte que ya pasó (hoy incluido). */
export function ultimoCorte(diaCorte: number, hoy: string): string {
  const a = Number(hoy.slice(0, 4));
  const m = Number(hoy.slice(5, 7));
  const este = conDia(a, m, diaCorte);
  return este <= hoy ? este : conDia(a, m - 1, diaCorte);
}

/** Primer corte en o después de `fecha`: el extracto que trae la compra. */
export function corteDe(diaCorte: number, fecha: string): string {
  const a = Number(fecha.slice(0, 4));
  const m = Number(fecha.slice(5, 7));
  const este = conDia(a, m, diaCorte);
  return este >= fecha ? este : conDia(a, m + 1, diaCorte);
}

const meses = (desde: string, hasta: string) => (Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4))) * 12 + Number(hasta.slice(5, 7)) - Number(desde.slice(5, 7));

/** Compra a cuotas en la tarjeta (confirmada, `cuotas` > 1). */
export type Diferida = { fecha: string; monto: number; cuotas: number };

/** Cuántas cuotas de la compra ya cobraron los extractos hasta el corte dado (0 si la compra es posterior). */
export function cuotasFacturadas(d: Diferida, diaCorte: number, corte: string): number {
  if (d.fecha > corte) return 0;
  return Math.min(d.cuotas, meses(corteDe(diaCorte, d.fecha), corte) + 1);
}

/** Capital de la compra que aún no ha cobrado ningún extracto. La última cuota absorbe el redondeo. */
export function porFacturar(d: Diferida, diaCorte: number, corte: string): number {
  const k = cuotasFacturadas(d, diaCorte, corte);
  return k >= d.cuotas ? 0 : d.monto - Math.floor((d.monto * k) / d.cuotas);
}

/** Fecha límite de pago del extracto que cerró en `corte`: el primer día de pago después del corte. */
export function limiteDePago(diaPago: number, corte: string): string {
  const a = Number(corte.slice(0, 4));
  const m = Number(corte.slice(5, 7));
  const este = conDia(a, m, diaPago);
  return este > corte ? este : conDia(a, m + 1, diaPago);
}

/** Efecto de un movimiento confirmado sobre la tarjeta: positivo = la paga (abono, devolución), negativo = la usa. */
export type MovTarjeta = { fecha: string; efecto: number };

export type EstadoTarjeta = {
  corte: string;
  limite: string | null;
  /** Lo que se debía al corte (lo que cobra el extracto). */
  facturado: number;
  /** Pagos y abonos desde el corte. */
  pagado: number;
  /** Lo que falta pagar del extracto: 0 = al día. */
  porPagar: number;
  /** Compras desde el corte: van al extracto siguiente. */
  nuevas: number;
  /** Capital de compras a cuotas que todavía no cobra ningún extracto (parte de la deuda, no de «por pagar»). */
  diferido: number;
  vencido: boolean;
};

/**
 * `saldo`: saldo de la tarjeta hoy (negativo = deuda, como `account_balances`). `movimientos`: los confirmados de
 * la tarjeta después del corte (los anteriores no hacen falta). `diferidas`: compras a cuotas de la tarjeta (de
 * cualquier fecha; las ya pagadas del todo no cambian nada).
 */
export function estadoTarjeta(
  t: { saldo: number; dia_corte: number | null; dia_pago: number | null },
  movimientos: MovTarjeta[],
  hoy: string,
  diferidas: Diferida[] = [],
): EstadoTarjeta | null {
  if (!t.dia_corte) return null;
  const corte = ultimoCorte(t.dia_corte, hoy);
  let pagado = 0;
  let nuevas = 0;
  for (const m of movimientos) {
    if (m.fecha <= corte) continue;
    if (m.efecto > 0) pagado += m.efecto;
    else nuevas -= m.efecto;
  }
  const diaCorte = t.dia_corte;
  // Las compras después del corte ya están completas en `nuevas`.
  const diferido = diferidas.reduce((s, d) => s + (d.fecha <= corte ? porFacturar(d, diaCorte, corte) : 0), 0);
  const facturado = Math.max(0, -(t.saldo - pagado + nuevas) - diferido);
  const porPagar = Math.max(0, facturado - pagado);
  const limite = t.dia_pago ? limiteDePago(t.dia_pago, corte) : null;
  return { corte, limite, facturado, pagado, porPagar, nuevas, diferido, vencido: !!limite && hoy > limite && porPagar > 0 };
}
