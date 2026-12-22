/**
 * Cuánto hay que pagar de una tarjeta de crédito (decisión 58). Puro.
 *
 * El banco cobra lo que se debía **al día de corte**; lo que se compra después va al extracto siguiente. Por eso
 * «usado» (toda la deuda) no es lo que hay que pagar este mes:
 * - deuda al corte = deuda de hoy − compras después del corte + pagos después del corte;
 * - por pagar = deuda al corte − lo ya pagado desde el corte (nunca negativo).
 * No conoce el pago mínimo ni las cuotas diferidas: el extracto del banco manda. Es el pago total para no pagar
 * intereses.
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
  vencido: boolean;
};

/**
 * `saldo`: saldo de la tarjeta hoy (negativo = deuda, como `account_balances`). `movimientos`: los confirmados de
 * la tarjeta después del corte (los anteriores no hacen falta).
 */
export function estadoTarjeta(t: { saldo: number; dia_corte: number | null; dia_pago: number | null }, movimientos: MovTarjeta[], hoy: string): EstadoTarjeta | null {
  if (!t.dia_corte) return null;
  const corte = ultimoCorte(t.dia_corte, hoy);
  let pagado = 0;
  let nuevas = 0;
  for (const m of movimientos) {
    if (m.fecha <= corte) continue;
    if (m.efecto > 0) pagado += m.efecto;
    else nuevas -= m.efecto;
  }
  const facturado = Math.max(0, -(t.saldo - pagado + nuevas));
  const porPagar = Math.max(0, facturado - pagado);
  const limite = t.dia_pago ? limiteDePago(t.dia_pago, corte) : null;
  return { corte, limite, facturado, pagado, porPagar, nuevas, vencido: !!limite && hoy > limite && porPagar > 0 };
}
