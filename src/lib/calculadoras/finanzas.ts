/**
 * Cálculos de dinero del hogar para las herramientas del sitio: créditos, CDT, interés compuesto, 4×1000, vivienda,
 * presupuesto 50/30/20, fondo de emergencia, gastos hormiga y deudas. Puros y sin imports.
 */

const r = (n: number) => Math.round(Number.isFinite(n) ? n : 0);

/** Tasa efectiva anual (0,24 = 24 % E.A.) a tasa efectiva mensual. */
export const mensualDeAnual = (ea: number) => Math.pow(1 + ea, 1 / 12) - 1;

/** Cuota fija mensual (sistema francés, el de casi todos los créditos de consumo y vivienda en pesos). */
export function cuotaFija(monto: number, eaAnual: number, meses: number) {
  if (monto <= 0 || meses <= 0) return 0;
  const i = mensualDeAnual(eaAnual);
  if (i === 0) return r(monto / meses);
  return r((monto * i) / (1 - Math.pow(1 + i, -meses)));
}

export type FilaAmortizacion = { mes: number; cuota: number; interes: number; capital: number; saldo: number };

/** Tabla de amortización con cuota fija; la última cuota absorbe el redondeo para que el saldo quede en cero. */
export function amortizacion(monto: number, eaAnual: number, meses: number): FilaAmortizacion[] {
  const i = mensualDeAnual(eaAnual);
  const c = cuotaFija(monto, eaAnual, meses);
  const filas: FilaAmortizacion[] = [];
  let saldo = monto;
  for (let mes = 1; mes <= meses && saldo > 0; mes++) {
    const interes = r(saldo * i);
    const capital = mes === meses ? saldo : Math.min(saldo, c - interes);
    saldo -= capital;
    filas.push({ mes, cuota: capital + interes, interes, capital, saldo });
  }
  return filas;
}

export function resumenCredito(monto: number, eaAnual: number, meses: number) {
  const tabla = amortizacion(monto, eaAnual, meses);
  const total = tabla.reduce((s, f) => s + f.cuota, 0);
  return { cuota: cuotaFija(monto, eaAnual, meses), tasaMensual: mensualDeAnual(eaAnual), total, intereses: total - monto, tabla };
}

/** Retención en la fuente sobre rendimientos financieros de un CDT (4 %). */
export const RETENCION_CDT = 0.04;

/** Rendimiento de un CDT con tasa E.A. y plazo en días (año de 365). */
export function cdt(monto: number, eaAnual: number, dias: number) {
  const bruto = r(monto * (Math.pow(1 + eaAnual, dias / 365) - 1));
  const retencion = r(bruto * RETENCION_CDT);
  return { bruto, retencion, neto: bruto - retencion, final: monto + bruto - retencion };
}

/** Ahorro con interés compuesto: saldo inicial más un aporte al final de cada mes, a una tasa E.A. */
export function interesCompuesto(inicial: number, aporteMensual: number, eaAnual: number, anios: number) {
  const i = mensualDeAnual(eaAnual);
  const meses = Math.round(anios * 12);
  let saldo = inicial;
  const porAnio: { anio: number; aportado: number; saldo: number }[] = [];
  for (let m = 1; m <= meses; m++) {
    saldo = saldo * (1 + i) + aporteMensual;
    if (m % 12 === 0 || m === meses) porAnio.push({ anio: Math.ceil(m / 12), aportado: inicial + aporteMensual * m, saldo: r(saldo) });
  }
  const aportado = inicial + aporteMensual * meses;
  return { final: r(saldo), aportado, intereses: r(saldo) - aportado, porAnio };
}

/** Gravamen a los movimientos financieros: 4 por mil. Exentos 350 UVT al mes en una cuenta marcada (Ley 2277 de 2022). */
export const GMF = 0.004;
export const UVT_EXENTAS_GMF = 350;

export function cuatroPorMil(montoMes: number, exenta: boolean, uvt: number) {
  const tope = UVT_EXENTAS_GMF * uvt;
  const gravado = Math.max(0, exenta ? montoMes - tope : montoMes);
  const mes = r(gravado * GMF);
  return { tope, gravado, mes, anio: mes * 12, ahorroPosible: r(Math.min(montoMes, tope) * GMF) };
}

/**
 * Crédito de vivienda en pesos: los bancos financian hasta el 70 % del valor (80 % si es VIS) y la primera cuota no
 * puede pasar del 30 % del ingreso del hogar (Ley 546 de 1999).
 */
export function vivienda(o: { valor: number; inicial: number; eaAnual: number; anios: number; ingreso: number; vis: boolean }) {
  const maxPorcentaje = o.vis ? 0.8 : 0.7;
  const prestamo = Math.max(0, o.valor - o.inicial);
  const meses = o.anios * 12;
  const cuota = cuotaFija(prestamo, o.eaAnual, meses);
  const i = mensualDeAnual(o.eaAnual);
  const cuotaMax = o.ingreso * 0.3;
  const prestamoMaxIngreso = i === 0 ? cuotaMax * meses : r((cuotaMax * (1 - Math.pow(1 + i, -meses))) / i);
  return {
    prestamo,
    cuota,
    porcentajeIngreso: o.ingreso > 0 ? cuota / o.ingreso : 0,
    inicialMinima: r(o.valor * (1 - maxPorcentaje)),
    faltaInicial: Math.max(0, r(o.valor * (1 - maxPorcentaje)) - o.inicial),
    prestamoMaxIngreso,
    ingresoNecesario: r(cuota / 0.3),
    total: cuota * meses,
  };
}

/** Regla 50/30/20: necesidades, gustos y ahorro o deudas. */
export const regla503020 = (ingreso: number) => ({ necesidades: r(ingreso * 0.5), gustos: r(ingreso * 0.3), ahorro: ingreso - r(ingreso * 0.5) - r(ingreso * 0.3) });

export type Estabilidad = "estable" | "variable" | "unico";
export const MESES_FONDO: Record<Estabilidad, number> = { estable: 3, variable: 6, unico: 6 };

/** Fondo de emergencia: gastos esenciales por los meses recomendados, y cuánto falta al ritmo del aporte. */
export function fondoEmergencia(gastosEsenciales: number, estabilidad: Estabilidad, ahorrado: number, aporteMensual: number) {
  const meses = MESES_FONDO[estabilidad];
  const meta = gastosEsenciales * meses;
  const falta = Math.max(0, meta - ahorrado);
  return { meses, meta, falta, mesesParaLlegar: falta === 0 ? 0 : aporteMensual > 0 ? Math.ceil(falta / aporteMensual) : null, cubre: gastosEsenciales > 0 ? ahorrado / gastosEsenciales : 0 };
}

/** Gasto hormiga: lo de cada semana y cada mes, llevado a un año y a lo que sería ahorrado con rendimiento. */
export function gastoHormiga(semanal: number, mensual: number, eaAnual = 0.09) {
  const mes = r((semanal * 52) / 12 + mensual);
  return { mes, anio: mes * 12, cincoAnios: interesCompuesto(0, mes, eaAnual, 5).final };
}

export type Deuda = { nombre: string; saldo: number; ea: number; minimo: number };
export type Estrategia = "bola" | "avalancha";

/**
 * Plan para salir de deudas: cada mes se pagan los mínimos y lo extra va a una deuda. Bola de nieve: la de menor
 * saldo primero; avalancha: la de mayor tasa. Al terminar una, su mínimo se suma a la siguiente. Devuelve null si
 * los pagos no alcanzan a cubrir los intereses (la deuda nunca baja).
 */
export function planDeudas(deudas: Deuda[], extra: number, estrategia: Estrategia, maxMeses = 600) {
  const ds = deudas.filter((d) => d.saldo > 0).map((d) => ({ ...d, i: mensualDeAnual(d.ea), fin: 0 }));
  if (!ds.length) return { meses: 0, intereses: 0, orden: [] as { nombre: string; mes: number }[] };
  const orden = [...ds].sort((a, b) => (estrategia === "bola" ? a.saldo - b.saldo : b.ea - a.ea || a.saldo - b.saldo));
  const presupuesto = ds.reduce((s, d) => s + d.minimo, 0) + extra;
  let intereses = 0;
  let mes = 0;
  let antes = ds.reduce((s, d) => s + d.saldo, 0);
  while (ds.some((d) => d.saldo > 0)) {
    mes++;
    if (mes > maxMeses) return null;
    for (const d of ds) {
      if (d.saldo <= 0) continue;
      const int = r(d.saldo * d.i);
      d.saldo += int;
      intereses += int;
    }
    let disponible = presupuesto;
    for (const d of ds) {
      if (d.saldo <= 0) continue;
      const pago = Math.min(d.minimo, d.saldo, disponible);
      d.saldo -= pago;
      disponible -= pago;
    }
    for (const d of orden) {
      if (disponible <= 0) break;
      if (d.saldo <= 0) continue;
      const pago = Math.min(d.saldo, disponible);
      d.saldo -= pago;
      disponible -= pago;
    }
    for (const d of ds) if (d.saldo <= 0 && !d.fin) d.fin = mes;
    const ahora = ds.reduce((s, d) => s + Math.max(0, d.saldo), 0);
    if (ahora > 0 && ahora >= antes) return null;
    antes = ahora;
  }
  return { meses: mes, intereses, orden: [...ds].sort((a, b) => a.fin - b.fin).map((d) => ({ nombre: d.nombre, mes: d.fin })) };
}
