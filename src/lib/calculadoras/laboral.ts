/**
 * Cálculos laborales de Colombia para las herramientas del sitio (myhousecol.co). Puros y sin imports: los usan las
 * páginas (ejemplos con cifras reales) y las calculadoras de cliente. Orientativos: el contrato o el contador mandan.
 *
 * Cifras 2027: salario mínimo $1.927.746 (Decreto 1985 de 2026) y auxilio de transporte $294.254 (Decreto 1986 de
 * 2026). Jornada máxima de 42 horas semanales desde el 15 de julio de 2026 (Ley 2101 de 2021): 210 horas al mes.
 * Recargos según la Ley 2466 de 2025: nocturno desde las 7 p. m., dominical y festivo del 90 % hasta el 30 de junio de
 * 2027 y del 100 % desde el 1 de julio de 2027. Al cambiar de año, actualizar estas constantes y las pruebas.
 */

export const ANIO = 2027;
export const SMMLV = 1_927_746;
export const AUXILIO_TRANSPORTE = 294_254;
export const SMMLV_ANTERIOR = 1_750_905;
export const AUXILIO_ANTERIOR = 249_095;
export const JORNADA_SEMANAL = 42;
export const HORAS_MES = 210;
/** UVT 2027 del proyecto de resolución de la DIAN (noviembre de 2026); cambiarla cuando salga la definitiva. */
export const UVT = 55_673;
export const UVT_ES_PROYECTO = true;

export const redondear = (n: number) => Math.round(Number.isFinite(n) ? n : 0);

export const pesos = (n: number) => `$${redondear(n).toLocaleString("es-CO")}`;

/** El auxilio de transporte se paga a quien gana hasta 2 salarios mínimos. */
export const tieneAuxilio = (salario: number) => salario > 0 && salario <= 2 * SMMLV;

/** Base de cesantías y prima: salario más auxilio de transporte cuando aplica. */
export const basePrestaciones = (salario: number, auxilio = tieneAuxilio(salario)) => salario + (auxilio ? AUXILIO_TRANSPORTE : 0);

const partes = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
};

const ultimoDiaDelMes = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * Días entre dos fechas con el año comercial de 360 días (meses de 30), contando ambos extremos, como en nómina:
 * del 1 de enero al 31 de diciembre son 360 y febrero completo son 30. Devuelve 0 si las fechas no sirven.
 */
export function dias360(inicio: string, fin: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fin)) return 0;
  const a = partes(inicio);
  const b = partes(fin);
  const d1 = Math.min(a.d, 30);
  const d2 = b.d === ultimoDiaDelMes(b.y, b.m) ? 30 : Math.min(b.d, 30);
  const dias = (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1) + 1;
  return Number.isFinite(dias) ? Math.max(0, dias) : 0;
}

const mayor = (a: string, b: string) => (a > b ? a : b);

/** Cesantías: un mes de salario (con auxilio) por año trabajado, proporcional a los días. */
export const cesantias = (base: number, dias: number) => redondear((base * dias) / 360);

/** Intereses de cesantías: 12 % anual sobre las cesantías, proporcional a los días (Ley 52 de 1975). */
export const interesesCesantias = (valorCesantias: number, dias: number) => redondear((valorCesantias * dias * 0.12) / 360);

/** Prima de servicios: 15 días de salario (con auxilio) por semestre, proporcional a los días (art. 306 CST). */
export const prima = (base: number, diasSemestre: number) => redondear((base * Math.min(diasSemestre, 180)) / 360);

/** Vacaciones: 15 días hábiles por año trabajado (art. 186 CST). */
export const diasVacaciones = (diasTrabajados: number) => (diasTrabajados * 15) / 360;

/** Valor de unos días de vacaciones con el salario ordinario, sin auxilio de transporte. */
export const valorVacaciones = (salario: number, dias: number) => redondear((salario / 30) * dias);

export type FinContrato = "renuncia" | "despido" | "fin-plazo";
export type TipoContrato = "indefinido" | "fijo" | "obra";

/**
 * Indemnización por despido sin justa causa (art. 64 CST). Indefinido: con salario menor a 10 mínimos, 30 días por el
 * primer año (aunque no se complete) y 20 por cada año siguiente, proporcional; con 10 o más, 20 y 15. Fijo: los
 * salarios que faltan hasta el fin del plazo. Obra o labor: el tiempo que falta para terminarla, mínimo 15 días.
 */
export function indemnizacion(o: { salario: number; tipo: TipoContrato; ingreso: string; retiro: string; finPactado?: string }) {
  const diario = o.salario / 30;
  if (o.tipo === "indefinido") {
    const dias = dias360(o.ingreso, o.retiro);
    const alto = o.salario >= 10 * SMMLV;
    const [primero, siguientes] = alto ? [20, 15] : [30, 20];
    const extra = Math.max(0, dias - 360);
    const diasPagar = primero + (extra / 360) * siguientes;
    return { dias: Math.round(diasPagar * 100) / 100, valor: redondear(diario * diasPagar) };
  }
  const faltan = o.finPactado && o.finPactado > o.retiro ? Math.max(0, dias360(o.retiro, o.finPactado) - 1) : 0;
  const diasPagar = o.tipo === "obra" ? Math.max(15, faltan) : faltan;
  return { dias: diasPagar, valor: redondear(diario * diasPagar) };
}

/** Inicio del semestre de la prima (1 de enero o 1 de julio) que contiene la fecha. */
export const inicioSemestre = (iso: string) => `${iso.slice(0, 4)}-${Number(iso.slice(5, 7)) <= 6 ? "01" : "07"}-01`;

export type OpcionesLiquidacion = {
  salario: number;
  auxilio: boolean;
  ingreso: string;
  retiro: string;
  /** Días de vacaciones ya disfrutados o pagados en todo el contrato. */
  vacacionesTomadas: number;
  fin: FinContrato;
  tipo: TipoContrato;
  finPactado?: string;
};

/**
 * Liquidación al terminar el contrato: cesantías e intereses del año en curso (se supone que las de años anteriores
 * ya se consignaron al fondo), prima del semestre en curso, vacaciones pendientes y, si hubo despido sin justa causa,
 * la indemnización. No incluye salarios pendientes ni horas extra.
 */
export function liquidacion(o: OpcionesLiquidacion) {
  const base = basePrestaciones(o.salario, o.auxilio);
  const inicioAnio = `${o.retiro.slice(0, 4)}-01-01`;
  const diasAnio = dias360(mayor(o.ingreso, inicioAnio), o.retiro);
  const diasSemestre = dias360(mayor(o.ingreso, inicioSemestre(o.retiro)), o.retiro);
  const diasTotal = dias360(o.ingreso, o.retiro);
  const ces = cesantias(base, diasAnio);
  const intereses = interesesCesantias(ces, diasAnio);
  const pri = prima(base, diasSemestre);
  const vacPendientes = Math.max(0, diasVacaciones(diasTotal) - Math.max(0, o.vacacionesTomadas));
  const vac = valorVacaciones(o.salario, vacPendientes);
  const ind = o.fin === "despido" ? indemnizacion(o) : { dias: 0, valor: 0 };
  return {
    diasTotal,
    diasAnio,
    diasSemestre,
    cesantias: ces,
    intereses,
    prima: pri,
    diasVacaciones: Math.round(vacPendientes * 100) / 100,
    vacaciones: vac,
    indemnizacion: ind.valor,
    diasIndemnizacion: ind.dias,
    total: ces + intereses + pri + vac + ind.valor,
  };
}

/** Recargo dominical y festivo según la fecha (Ley 2466 de 2025). */
export const recargoDominical = (fecha: "antes-julio" | "desde-julio") => (fecha === "desde-julio" ? 1 : 0.9);

export type HorasExtra = {
  extraDiurna: number;
  extraNocturna: number;
  nocturna: number;
  dominicalDiurna: number;
  dominicalNocturna: number;
  extraDominicalDiurna: number;
  extraDominicalNocturna: number;
};

/** Cuánto se paga por cada hora de cada tipo, como múltiplo de la hora ordinaria. */
export function factores(dominical: number): Record<keyof HorasExtra, number> {
  return {
    extraDiurna: 1.25,
    extraNocturna: 1.75,
    nocturna: 0.35,
    dominicalDiurna: dominical,
    dominicalNocturna: dominical + 0.35,
    extraDominicalDiurna: 1.25 + dominical,
    extraDominicalNocturna: 1.75 + dominical,
  };
}

/**
 * Valor de horas extra y recargos. Las extra se pagan completas (hora + recargo); el nocturno y el dominical de horas
 * que ya están dentro de la jornada pagan solo el recargo, porque la hora ya está en el salario.
 */
export function horasExtra(salario: number, horas: HorasExtra, dominical = 0.9) {
  const hora = salario / HORAS_MES;
  const f = factores(dominical);
  const detalle = (Object.keys(f) as (keyof HorasExtra)[]).map((k) => ({ clave: k, horas: horas[k] || 0, valorHora: redondear(hora * f[k]), valor: redondear(hora * f[k] * (horas[k] || 0)) }));
  return { hora: redondear(hora), detalle, total: detalle.reduce((s, d) => s + d.valor, 0) };
}

/** Aporte al Fondo de Solidaridad Pensional según el ingreso en salarios mínimos (Ley 797 de 2003). */
export function solidaridad(ingreso: number) {
  const s = ingreso / SMMLV;
  if (s < 4) return 0;
  if (s < 16) return 0.01;
  if (s <= 17) return 0.012;
  if (s <= 18) return 0.014;
  if (s <= 19) return 0.016;
  if (s <= 20) return 0.018;
  return 0.02;
}

/** Salario neto de un empleado: 4 % salud, 4 % pensión y solidaridad pensional; suma el auxilio si aplica. */
export function salarioNeto(salario: number, auxilio = tieneAuxilio(salario)) {
  const salud = redondear(salario * 0.04);
  const pension = redondear(salario * 0.04);
  const fsp = redondear(salario * solidaridad(salario));
  const aux = auxilio ? AUXILIO_TRANSPORTE : 0;
  return { salud, pension, fsp, auxilio: aux, descuentos: salud + pension + fsp, neto: salario + aux - salud - pension - fsp };
}

/** Riesgo ARL del independiente: nivel I a V (Decreto 1295 de 1994). */
export const TARIFAS_ARL = [0.00522, 0.01044, 0.02436, 0.0435, 0.0696] as const;

/**
 * Seguridad social de un independiente: el ingreso base (IBC) es el 40 % de lo que gana al mes, mínimo 1 salario
 * mínimo y máximo 25. Paga 12,5 % de salud, 16 % de pensión, la solidaridad pensional y, si aplica, la ARL.
 */
export function seguridadIndependiente(ingresoMensual: number, nivelArl: 0 | 1 | 2 | 3 | 4 | 5 = 0) {
  const ibc = redondear(Math.min(25 * SMMLV, Math.max(SMMLV, ingresoMensual * 0.4)));
  const salud = redondear(ibc * 0.125);
  const pension = redondear(ibc * 0.16);
  const fsp = redondear(ibc * solidaridad(ibc));
  const arl = nivelArl ? redondear(ibc * TARIFAS_ARL[nivelArl - 1]) : 0;
  return { ibc, salud, pension, fsp, arl, total: salud + pension + fsp + arl, minimo: ingresoMensual * 0.4 < SMMLV };
}
