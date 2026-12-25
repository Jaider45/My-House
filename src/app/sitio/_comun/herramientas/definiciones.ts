import {
  cdt, cuatroPorMil, fondoEmergencia, gastoHormiga, interesCompuesto, regla503020, resumenCredito, vivienda, type Estabilidad,
} from "@/lib/calculadoras/finanzas";
import {
  ANIO, AUXILIO_TRANSPORTE, HORAS_MES, SMMLV, UVT, basePrestaciones, cesantias, dias360, diasVacaciones, factores, horasExtra, indemnizacion,
  interesesCesantias, liquidacion, pesos, prima, recargoDominical, salarioNeto, seguridadIndependiente, tieneAuxilio, valorVacaciones,
  type FinContrato, type HorasExtra, type TipoContrato,
} from "@/lib/calculadoras/laboral";

/**
 * Calculadoras de las herramientas del sitio, descritas como datos: campos y una función que arma el resultado. Las
 * pinta `Calculadora` (cliente). Liviano: solo importa los cálculos puros de `src/lib/calculadoras`.
 */

export type Valor = number | string | boolean;
export type Valores = Record<string, Valor>;

export type Campo = {
  clave: string;
  etiqueta: string;
  tipo: "pesos" | "numero" | "porcentaje" | "fecha" | "opciones" | "si-no";
  inicial: Valor | ((v: Valores) => Valor);
  ayuda?: string;
  opciones?: { valor: string; texto: string }[];
  sufijo?: string;
  min?: number;
  max?: number;
  si?: (v: Valores) => boolean;
};

export type Tono = "ok" | "alerta" | "error";
export type Resultado = {
  destacado: { etiqueta: string; valor: string };
  filas: { etiqueta: string; valor: string; fuerte?: boolean }[];
  aviso?: { tono: Tono; texto: string };
  nota?: string;
  tabla?: { titulo: string; columnas: string[]; filas: string[][] };
};

export type Definicion = { campos: Campo[]; calcular: (v: Valores) => Resultado };

const n = (v: Valor | undefined) => (typeof v === "number" ? v : Number(v) || 0);
const s = (v: Valor | undefined) => String(v ?? "");
const b = (v: Valor | undefined) => v === true;
const pct = (x: number, dec = 1) => `${(x * 100).toLocaleString("es-CO", { maximumFractionDigits: dec })} %`;
const dias = (x: number) => `${x.toLocaleString("es-CO", { maximumFractionDigits: 2 })} ${x === 1 ? "día" : "días"}`;

const SALARIO: Campo = { clave: "salario", etiqueta: "Salario mensual", tipo: "pesos", inicial: SMMLV, ayuda: `El mínimo de ${ANIO} es ${pesos(SMMLV)}.` };
const AUXILIO: Campo = {
  clave: "auxilio",
  etiqueta: "¿Recibe auxilio de transporte?",
  tipo: "si-no",
  inicial: (v) => tieneAuxilio(n(v.salario)),
  ayuda: `Lo recibe quien gana hasta 2 mínimos (${pesos(2 * SMMLV)}): ${pesos(AUXILIO_TRANSPORTE)} al mes.`,
};
const desde = (clave: string, etiqueta: string, inicial: string): Campo => ({ clave, etiqueta, tipo: "fecha", inicial });

const avisoAuxilio = (v: Valores): Resultado["aviso"] =>
  b(v.auxilio) && !tieneAuxilio(n(v.salario)) ? { tono: "alerta", texto: `Con un salario de más de 2 mínimos no hay auxilio de transporte; lo sumamos porque marcaste que sí.` } : undefined;

const cesantiasDef: Definicion = {
  campos: [SALARIO, AUXILIO, desde("inicio", "Desde", `${ANIO - 1}-01-01`), desde("fin", "Hasta", `${ANIO - 1}-12-31`)],
  calcular: (v) => {
    const base = basePrestaciones(n(v.salario), b(v.auxilio));
    const d = dias360(s(v.inicio), s(v.fin));
    const c = cesantias(base, d);
    const i = interesesCesantias(c, d);
    return {
      destacado: { etiqueta: "Cesantías", valor: pesos(c) },
      filas: [
        { etiqueta: "Días trabajados (año de 360)", valor: dias(d) },
        { etiqueta: "Base (salario + auxilio)", valor: pesos(base) },
        { etiqueta: "Cesantías", valor: pesos(c), fuerte: true },
        { etiqueta: "Intereses de cesantías (12 % anual)", valor: pesos(i), fuerte: true },
      ],
      aviso: avisoAuxilio(v) ?? (d > 360 ? { tono: "alerta", texto: "Las cesantías se liquidan por año: si el periodo pasa del 31 de diciembre, calcula cada año por separado." } : undefined),
      nota: "Las cesantías de cada año se consignan al fondo a más tardar el 14 de febrero; los intereses te los paga el empleador directamente antes del 31 de enero.",
    };
  },
};

const interesesDef: Definicion = {
  campos: cesantiasDef.campos,
  calcular: (v) => {
    const r = cesantiasDef.calcular(v);
    const base = basePrestaciones(n(v.salario), b(v.auxilio));
    const d = dias360(s(v.inicio), s(v.fin));
    const i = interesesCesantias(cesantias(base, d), d);
    return { ...r, destacado: { etiqueta: "Intereses de cesantías", valor: pesos(i) }, nota: `Los intereses te los paga el empleador a ti, en la nómina o aparte, a más tardar el 31 de enero de ${ANIO}. Si no los paga a tiempo, debe pagarlos dobles como sanción.` };
  },
};

const SEMESTRES = [
  { valor: `${ANIO}-1`, texto: `Junio de ${ANIO}` },
  { valor: `${ANIO - 1}-2`, texto: `Diciembre de ${ANIO - 1}` },
  { valor: `${ANIO}-2`, texto: `Diciembre de ${ANIO}` },
];

const primaDef: Definicion = {
  campos: [
    SALARIO,
    AUXILIO,
    { clave: "semestre", etiqueta: "¿Qué prima?", tipo: "opciones", inicial: `${ANIO}-1`, opciones: SEMESTRES },
    { clave: "dias", etiqueta: "Días trabajados en el semestre", tipo: "numero", inicial: 180, min: 0, max: 180, sufijo: "días", ayuda: "Semestre completo = 180 días (meses de 30)." },
  ],
  calcular: (v) => {
    const base = basePrestaciones(n(v.salario), b(v.auxilio));
    const d = Math.min(180, Math.max(0, n(v.dias)));
    const p = prima(base, d);
    const [anio, sem] = s(v.semestre).split("-");
    return {
      destacado: { etiqueta: "Prima de servicios", valor: pesos(p) },
      filas: [
        { etiqueta: "Base (salario + auxilio)", valor: pesos(base) },
        { etiqueta: "Días del semestre", valor: dias(d) },
        { etiqueta: "Prima", valor: pesos(p), fuerte: true },
      ],
      aviso: avisoAuxilio(v),
      nota: `Se paga a más tardar el ${sem === "1" ? `30 de junio de ${anio}` : `20 de diciembre de ${anio}`}. No tiene descuentos de salud ni pensión.`,
    };
  },
};

const vacacionesDef: Definicion = {
  campos: [
    { ...SALARIO, ayuda: "Salario ordinario, sin auxilio de transporte." },
    desde("inicio", "Fecha de ingreso", `${ANIO - 2}-02-01`),
    desde("fin", "Hasta", `${ANIO - 1}-12-31`),
    { clave: "tomados", etiqueta: "Días de vacaciones ya disfrutados en ese tiempo", tipo: "numero", inicial: 15, min: 0, sufijo: "días" },
  ],
  calcular: (v) => {
    const d = dias360(s(v.inicio), s(v.fin));
    const ganados = diasVacaciones(d);
    const pendientes = Math.max(0, ganados - n(v.tomados));
    const valor = valorVacaciones(n(v.salario), pendientes);
    return {
      destacado: { etiqueta: "Días hábiles pendientes", valor: dias(Math.round(pendientes * 100) / 100) },
      filas: [
        { etiqueta: "Tiempo trabajado (año de 360)", valor: dias(d) },
        { etiqueta: "Días ganados (15 por año)", valor: dias(Math.round(ganados * 100) / 100) },
        { etiqueta: "Días disfrutados", valor: dias(n(v.tomados)) },
        { etiqueta: "Valor de los días pendientes", valor: pesos(valor), fuerte: true },
      ],
      nota: "Al salir a vacaciones te pagan el salario de esos días como siempre. Si terminas el contrato con días pendientes, te los pagan en dinero en la liquidación.",
    };
  },
};

const CONTRATOS = [
  { valor: "indefinido", texto: "Indefinido" },
  { valor: "fijo", texto: "A término fijo" },
  { valor: "obra", texto: "Obra o labor" },
];

const liquidacionDef: Definicion = {
  campos: [
    SALARIO,
    AUXILIO,
    desde("ingreso", "Fecha de ingreso", `${ANIO - 2}-03-01`),
    desde("retiro", "Último día de trabajo", `${ANIO}-03-31`),
    { clave: "tomados", etiqueta: "Días de vacaciones disfrutados en todo el contrato", tipo: "numero", inicial: 15, min: 0, sufijo: "días" },
    {
      clave: "fin",
      etiqueta: "¿Cómo terminó?",
      tipo: "opciones",
      inicial: "renuncia",
      opciones: [
        { valor: "renuncia", texto: "Renuncié" },
        { valor: "despido", texto: "Despido sin justa causa" },
        { valor: "fin-plazo", texto: "Se acabó el plazo" },
      ],
    },
    { clave: "tipo", etiqueta: "Tipo de contrato", tipo: "opciones", inicial: "indefinido", opciones: CONTRATOS, si: (v) => v.fin === "despido" },
    { clave: "finPactado", etiqueta: "¿Cuándo terminaba el contrato?", tipo: "fecha", inicial: `${ANIO}-12-31`, si: (v) => v.fin === "despido" && v.tipo !== "indefinido" },
  ],
  calcular: (v) => {
    const l = liquidacion({
      salario: n(v.salario),
      auxilio: b(v.auxilio),
      ingreso: s(v.ingreso),
      retiro: s(v.retiro),
      vacacionesTomadas: n(v.tomados),
      fin: s(v.fin) as FinContrato,
      tipo: s(v.tipo) as TipoContrato,
      finPactado: s(v.finPactado),
    });
    const filas: Resultado["filas"] = [
      { etiqueta: `Cesantías (${dias(l.diasAnio)} de este año)`, valor: pesos(l.cesantias) },
      { etiqueta: "Intereses de cesantías", valor: pesos(l.intereses) },
      { etiqueta: `Prima (${dias(l.diasSemestre)} del semestre)`, valor: pesos(l.prima) },
      { etiqueta: `Vacaciones pendientes (${dias(l.diasVacaciones)})`, valor: pesos(l.vacaciones) },
    ];
    if (v.fin === "despido") filas.push({ etiqueta: `Indemnización (${dias(l.diasIndemnizacion)} de salario)`, valor: pesos(l.indemnizacion) });
    filas.push({ etiqueta: "Total", valor: pesos(l.total), fuerte: true });
    return {
      destacado: { etiqueta: "Liquidación aproximada", valor: pesos(l.total) },
      filas,
      aviso: l.diasTotal === 0 ? { tono: "error", texto: "Revisa las fechas: el último día debe ser después del ingreso." } : avisoAuxilio(v),
      nota: "Suma las cesantías del año en curso (las de años anteriores ya debían estar en tu fondo). Faltan los días de salario del último mes que no te hayan pagado y las horas extra. El empleador debe pagar al terminar el contrato; si se demora sin razón, puede deber un día de salario por cada día de retraso.",
    };
  },
};

const indemnizacionDef: Definicion = {
  campos: [
    SALARIO,
    { clave: "tipo", etiqueta: "Tipo de contrato", tipo: "opciones", inicial: "indefinido", opciones: CONTRATOS },
    desde("ingreso", "Fecha de ingreso", `${ANIO - 4}-01-15`),
    desde("retiro", "Fecha del despido", `${ANIO}-01-15`),
    { clave: "finPactado", etiqueta: "¿Cuándo terminaba el contrato o la obra?", tipo: "fecha", inicial: `${ANIO}-06-30`, si: (v) => v.tipo !== "indefinido" },
  ],
  calcular: (v) => {
    const tipo = s(v.tipo) as TipoContrato;
    const i = indemnizacion({ salario: n(v.salario), tipo, ingreso: s(v.ingreso), retiro: s(v.retiro), finPactado: s(v.finPactado) });
    const anios = dias360(s(v.ingreso), s(v.retiro)) / 360;
    const regla =
      tipo === "indefinido"
        ? n(v.salario) >= 10 * SMMLV
          ? "Salario de 10 mínimos o más: 20 días por el primer año y 15 por cada año siguiente."
          : "Salario de menos de 10 mínimos: 30 días por el primer año y 20 por cada año siguiente, proporcional."
        : tipo === "fijo"
          ? "Contrato a término fijo: los salarios que faltaban hasta el final del plazo."
          : "Obra o labor: el tiempo que faltaba para terminar la obra, nunca menos de 15 días.";
    return {
      destacado: { etiqueta: "Indemnización", valor: pesos(i.valor) },
      filas: [
        ...(tipo === "indefinido" ? [{ etiqueta: "Tiempo trabajado", valor: `${anios.toLocaleString("es-CO", { maximumFractionDigits: 2 })} años` }] : []),
        { etiqueta: "Días de salario a pagar", valor: dias(i.dias) },
        { etiqueta: "Salario diario", valor: pesos(n(v.salario) / 30) },
        { etiqueta: "Indemnización", valor: pesos(i.valor), fuerte: true },
      ],
      aviso: { tono: "ok", texto: regla },
      nota: "Solo aplica si el despido fue sin justa causa. Se suma a la liquidación (cesantías, prima y vacaciones), que se paga igual en cualquier caso.",
    };
  },
};

const TIPOS_HORA: { clave: keyof HorasExtra; texto: string }[] = [
  { clave: "extraDiurna", texto: "Extra diurna" },
  { clave: "extraNocturna", texto: "Extra nocturna" },
  { clave: "nocturna", texto: "Recargo nocturno (dentro de la jornada)" },
  { clave: "dominicalDiurna", texto: "Dominical o festivo diurna" },
  { clave: "dominicalNocturna", texto: "Dominical o festivo nocturna" },
  { clave: "extraDominicalDiurna", texto: "Extra dominical o festiva diurna" },
  { clave: "extraDominicalNocturna", texto: "Extra dominical o festiva nocturna" },
];

const horasDef: Definicion = {
  campos: [
    SALARIO,
    {
      clave: "periodo",
      etiqueta: "¿Cuándo trabajaste esas horas?",
      tipo: "opciones",
      inicial: "antes-julio",
      opciones: [
        { valor: "antes-julio", texto: `Hasta junio de ${ANIO} (dominical 90 %)` },
        { valor: "desde-julio", texto: `Desde julio de ${ANIO} (dominical 100 %)` },
      ],
    },
    ...TIPOS_HORA.map((t): Campo => ({ clave: t.clave, etiqueta: t.texto, tipo: "numero", inicial: t.clave === "extraDiurna" ? 4 : 0, min: 0, sufijo: "horas" })),
  ],
  calcular: (v) => {
    const dom = recargoDominical(s(v.periodo) as "antes-julio" | "desde-julio");
    const horas = Object.fromEntries(TIPOS_HORA.map((t) => [t.clave, Math.max(0, n(v[t.clave]))])) as HorasExtra;
    const h = horasExtra(n(v.salario), horas, dom);
    const f = factores(dom);
    return {
      destacado: { etiqueta: "Total a pagar por horas extra y recargos", valor: pesos(h.total) },
      filas: [
        { etiqueta: `Hora ordinaria (salario ÷ ${HORAS_MES})`, valor: pesos(h.hora) },
        ...h.detalle.filter((d) => d.horas > 0).map((d) => ({ etiqueta: `${TIPOS_HORA.find((t) => t.clave === d.clave)!.texto}: ${d.horas} × ${pesos(d.valorHora)}`, valor: pesos(d.valor) })),
        { etiqueta: "Total", valor: pesos(h.total), fuerte: true },
      ],
      tabla: {
        titulo: "Cuánto vale cada hora",
        columnas: ["Tipo", "Se paga", "Valor por hora"],
        filas: TIPOS_HORA.map((t) => [t.texto, t.clave === "nocturna" || t.clave === "dominicalDiurna" || t.clave === "dominicalNocturna" ? `recargo de ${pct(f[t.clave], 0)}` : `${pct(f[t.clave], 0)} de la hora`, pesos((n(v.salario) / HORAS_MES) * f[t.clave])]),
      },
      nota: `Hora nocturna: de 7:00 p. m. a 6:00 a. m. Jornada máxima de 42 horas a la semana, así que la hora ordinaria es el salario dividido entre ${HORAS_MES}. Máximo 2 horas extra al día y 12 a la semana.`,
    };
  },
};

const netoDef: Definicion = {
  campos: [SALARIO, AUXILIO],
  calcular: (v) => {
    const r = salarioNeto(n(v.salario), b(v.auxilio));
    return {
      destacado: { etiqueta: "Te llega al mes", valor: pesos(r.neto) },
      filas: [
        { etiqueta: "Salario", valor: pesos(n(v.salario)) },
        ...(r.auxilio ? [{ etiqueta: "+ Auxilio de transporte", valor: pesos(r.auxilio) }] : []),
        { etiqueta: "− Salud (4 %)", valor: pesos(r.salud) },
        { etiqueta: "− Pensión (4 %)", valor: pesos(r.pension) },
        ...(r.fsp ? [{ etiqueta: "− Fondo de solidaridad pensional", valor: pesos(r.fsp) }] : []),
        { etiqueta: "Neto", valor: pesos(r.neto), fuerte: true },
        { etiqueta: "Por quincena", valor: pesos(r.neto / 2) },
      ],
      aviso: avisoAuxilio(v) ?? (n(v.salario) > 4_500_000 ? { tono: "alerta", texto: "Con este salario puede haber además retención en la fuente; depende de tus deducciones (dependientes, intereses de vivienda, medicina prepagada, aportes voluntarios)." } : undefined),
      nota: "No incluye libranzas, embargos, aportes voluntarios ni otros descuentos que hayas autorizado.",
    };
  },
};

const minimoDef: Definicion = {
  campos: [
    { clave: "dias", etiqueta: "Días trabajados en el mes", tipo: "numero", inicial: 30, min: 0, max: 30, sufijo: "días" },
    { clave: "auxilio", etiqueta: "¿Recibe auxilio de transporte?", tipo: "si-no", inicial: true },
  ],
  calcular: (v) => {
    const d = Math.min(30, Math.max(0, n(v.dias)));
    const salario = Math.round((SMMLV * d) / 30);
    const aux = b(v.auxilio) ? Math.round((AUXILIO_TRANSPORTE * d) / 30) : 0;
    const salud = Math.round(salario * 0.04);
    const pension = Math.round(salario * 0.04);
    return {
      destacado: { etiqueta: "Te llega", valor: pesos(salario + aux - salud - pension) },
      filas: [
        { etiqueta: `Salario por ${dias(d)}`, valor: pesos(salario) },
        { etiqueta: "+ Auxilio de transporte", valor: pesos(aux) },
        { etiqueta: "− Salud (4 %)", valor: pesos(salud) },
        { etiqueta: "− Pensión (4 %)", valor: pesos(pension) },
        { etiqueta: "Neto", valor: pesos(salario + aux - salud - pension), fuerte: true },
      ],
      nota: `Día de salario mínimo: ${pesos(SMMLV / 30)}. Hora ordinaria: ${pesos(SMMLV / HORAS_MES)}.`,
    };
  },
};

const independienteDef: Definicion = {
  campos: [
    { clave: "ingreso", etiqueta: "Lo que facturas o ganas al mes", tipo: "pesos", inicial: 5_000_000 },
    {
      clave: "arl",
      etiqueta: "ARL",
      tipo: "opciones",
      inicial: "1",
      opciones: [
        { valor: "0", texto: "No pago ARL" },
        { valor: "1", texto: "Riesgo I (oficina)" },
        { valor: "2", texto: "Riesgo II" },
        { valor: "3", texto: "Riesgo III" },
        { valor: "4", texto: "Riesgo IV" },
        { valor: "5", texto: "Riesgo V" },
      ],
      ayuda: "Es obligatoria si tienes contrato de prestación de servicios de más de un mes.",
    },
  ],
  calcular: (v) => {
    const r = seguridadIndependiente(n(v.ingreso), n(v.arl) as 0 | 1 | 2 | 3 | 4 | 5);
    return {
      destacado: { etiqueta: "Pagas al mes en la planilla", valor: pesos(r.total) },
      filas: [
        { etiqueta: "Ingreso base de cotización (40 %)", valor: pesos(r.ibc) },
        { etiqueta: "Salud (12,5 %)", valor: pesos(r.salud) },
        { etiqueta: "Pensión (16 %)", valor: pesos(r.pension) },
        ...(r.fsp ? [{ etiqueta: "Fondo de solidaridad pensional", valor: pesos(r.fsp) }] : []),
        ...(r.arl ? [{ etiqueta: "ARL", valor: pesos(r.arl) }] : []),
        { etiqueta: "Total", valor: pesos(r.total), fuerte: true },
        { etiqueta: "Porcentaje de lo que ganas", valor: n(v.ingreso) > 0 ? pct(r.total / n(v.ingreso)) : "—" },
      ],
      aviso: r.minimo ? { tono: "alerta", texto: `El 40 % de tu ingreso queda por debajo del mínimo, así que cotizas sobre un salario mínimo (${pesos(SMMLV)}), que es la base más baja permitida.` } : undefined,
      nota: "Se paga por la PILA, mes vencido. Las cajas de compensación son voluntarias para independientes. Si tienes costos grandes (por ejemplo, si vendes productos), la base puede calcularse distinto: pregúntale a tu contador.",
    };
  },
};

const creditoDef: Definicion = {
  campos: [
    { clave: "monto", etiqueta: "¿Cuánto vas a pedir?", tipo: "pesos", inicial: 10_000_000 },
    { clave: "meses", etiqueta: "Plazo", tipo: "numero", inicial: 36, min: 1, max: 360, sufijo: "meses" },
    { clave: "tasa", etiqueta: "Tasa efectiva anual (E.A.)", tipo: "porcentaje", inicial: 24, min: 0, max: 80, sufijo: "% E.A.", ayuda: "Búscala en la simulación del banco; si te dan una tasa mensual, pásala a E.A." },
  ],
  calcular: (v) => {
    const meses = Math.max(1, Math.round(n(v.meses)));
    const r = resumenCredito(n(v.monto), n(v.tasa) / 100, meses);
    const muestra = r.tabla.length <= 14 ? r.tabla : [...r.tabla.slice(0, 12), ...r.tabla.slice(-1)];
    return {
      destacado: { etiqueta: "Cuota mensual", valor: pesos(r.cuota) },
      filas: [
        { etiqueta: "Tasa mensual", valor: pct(r.tasaMensual, 3) },
        { etiqueta: "Total que pagas", valor: pesos(r.total) },
        { etiqueta: "De eso, intereses", valor: pesos(r.intereses), fuerte: true },
        { etiqueta: "Intereses frente a lo prestado", valor: n(v.monto) > 0 ? pct(r.intereses / n(v.monto), 0) : "—" },
      ],
      tabla: {
        titulo: r.tabla.length > 14 ? "Tabla de amortización (primeros 12 meses y el último)" : "Tabla de amortización",
        columnas: ["Mes", "Cuota", "Intereses", "Abono a capital", "Saldo"],
        filas: muestra.map((f) => [String(f.mes), pesos(f.cuota), pesos(f.interes), pesos(f.capital), pesos(f.saldo)]),
      },
      nota: "Cuota fija sin seguros ni cuota de manejo: el banco suele sumar el seguro de vida deudor. Compara siempre la tasa E.A., no la cuota.",
    };
  },
};

const cdtDef: Definicion = {
  campos: [
    { clave: "monto", etiqueta: "¿Cuánto vas a invertir?", tipo: "pesos", inicial: 10_000_000 },
    {
      clave: "dias",
      etiqueta: "Plazo",
      tipo: "opciones",
      inicial: "360",
      opciones: ["90", "180", "360", "540", "720"].map((d) => ({ valor: d, texto: `${d} días` })),
    },
    { clave: "tasa", etiqueta: "Tasa efectiva anual (E.A.)", tipo: "porcentaje", inicial: 9.5, min: 0, max: 30, sufijo: "% E.A." },
  ],
  calcular: (v) => {
    const d = n(v.dias);
    const r = cdt(n(v.monto), n(v.tasa) / 100, d);
    return {
      destacado: { etiqueta: "Ganas, después de retención", valor: pesos(r.neto) },
      filas: [
        { etiqueta: "Rendimiento bruto", valor: pesos(r.bruto) },
        { etiqueta: "− Retención en la fuente (4 %)", valor: pesos(r.retencion) },
        { etiqueta: "Rendimiento neto", valor: pesos(r.neto), fuerte: true },
        { etiqueta: "Recibes al vencimiento", valor: pesos(r.final), fuerte: true },
        { etiqueta: "Equivale a por mes", valor: pesos(r.neto / (d / 30)) },
      ],
      nota: "La retención no es un costo perdido: la puedes descontar en tu declaración de renta. Los CDT están protegidos por el seguro de depósitos de Fogafín hasta $50 millones por persona y entidad.",
    };
  },
};

const compuestoDef: Definicion = {
  campos: [
    { clave: "inicial", etiqueta: "Lo que tienes hoy", tipo: "pesos", inicial: 1_000_000 },
    { clave: "aporte", etiqueta: "Lo que agregas cada mes", tipo: "pesos", inicial: 300_000 },
    { clave: "tasa", etiqueta: "Rentabilidad efectiva anual", tipo: "porcentaje", inicial: 9, min: 0, max: 40, sufijo: "% E.A." },
    { clave: "anios", etiqueta: "Tiempo", tipo: "numero", inicial: 10, min: 1, max: 50, sufijo: "años" },
  ],
  calcular: (v) => {
    const r = interesCompuesto(n(v.inicial), n(v.aporte), n(v.tasa) / 100, Math.max(1, Math.round(n(v.anios))));
    return {
      destacado: { etiqueta: "Tendrías al final", valor: pesos(r.final) },
      filas: [
        { etiqueta: "Lo que pusiste", valor: pesos(r.aportado) },
        { etiqueta: "Lo que ganaste en intereses", valor: pesos(r.intereses), fuerte: true },
        { etiqueta: "Intereses sobre lo que pusiste", valor: r.aportado > 0 ? pct(r.intereses / r.aportado, 0) : "—" },
      ],
      tabla: { titulo: "Año por año", columnas: ["Año", "Has puesto", "Saldo"], filas: r.porAnio.map((f) => [String(f.anio), pesos(f.aportado), pesos(f.saldo)]) },
      nota: "Supone la misma tasa todos los años y que nunca retiras. No descuenta la retención ni la inflación: con una inflación cercana al 5 %, lo que ganas de verdad es la tasa menos la inflación.",
    };
  },
};

const gmfDef: Definicion = {
  campos: [
    { clave: "monto", etiqueta: "¿Cuánto sacas, transfieres o pagas al mes desde tus cuentas?", tipo: "pesos", inicial: 4_000_000 },
    { clave: "exenta", etiqueta: "¿Tienes una cuenta marcada como exenta?", tipo: "si-no", inicial: false },
  ],
  calcular: (v) => {
    const r = cuatroPorMil(n(v.monto), b(v.exenta), UVT);
    return {
      destacado: { etiqueta: "Pagas de 4×1000 al mes", valor: pesos(r.mes) },
      filas: [
        { etiqueta: "Movimientos gravados", valor: pesos(r.gravado) },
        { etiqueta: "4×1000 del mes", valor: pesos(r.mes), fuerte: true },
        { etiqueta: "En un año", valor: pesos(r.anio) },
        { etiqueta: `Exención de 350 UVT al mes`, valor: pesos(r.tope) },
      ],
      aviso: b(v.exenta)
        ? r.mes === 0
          ? { tono: "ok", texto: "Todo lo que mueves cabe en la exención: no pagas 4×1000 en esa cuenta." }
          : { tono: "alerta", texto: "Pasas de la exención del mes: pagas 4×1000 solo sobre lo que sobra." }
        : { tono: "alerta", texto: `Si marcas una cuenta como exenta, te ahorrarías ${pesos(r.ahorroPosible)} al mes (${pesos(r.ahorroPosible * 12)} al año).` },
      nota: `La exención es una sola cuenta por persona, sumando todas sus entidades. Calculada con la UVT ${ANIO} del proyecto de la DIAN (${pesos(UVT)}).`,
    };
  },
};

const viviendaDef: Definicion = {
  campos: [
    { clave: "valor", etiqueta: "Valor de la vivienda", tipo: "pesos", inicial: 250_000_000 },
    { clave: "inicial", etiqueta: "Cuota inicial que tienes", tipo: "pesos", inicial: 75_000_000 },
    { clave: "vis", etiqueta: "¿Es vivienda de interés social (VIS)?", tipo: "si-no", inicial: false },
    { clave: "tasa", etiqueta: "Tasa efectiva anual", tipo: "porcentaje", inicial: 12.5, min: 0, max: 30, sufijo: "% E.A." },
    { clave: "anios", etiqueta: "Plazo", tipo: "opciones", inicial: "20", opciones: ["10", "15", "20", "25", "30"].map((a) => ({ valor: a, texto: `${a} años` })) },
    { clave: "ingreso", etiqueta: "Ingreso mensual del hogar", tipo: "pesos", inicial: 7_000_000, ayuda: "Puedes sumar el de tu pareja si piden el crédito juntos." },
  ],
  calcular: (v) => {
    const r = vivienda({ valor: n(v.valor), inicial: n(v.inicial), eaAnual: n(v.tasa) / 100, anios: n(v.anios), ingreso: n(v.ingreso), vis: b(v.vis) });
    const aviso: Resultado["aviso"] =
      r.faltaInicial > 0
        ? { tono: "error", texto: `Te faltan ${pesos(r.faltaInicial)} de cuota inicial: el banco financia hasta el ${b(v.vis) ? 80 : 70} % y la inicial mínima es ${pesos(r.inicialMinima)}.` }
        : r.porcentajeIngreso > 0.3
          ? { tono: "error", texto: `La cuota es el ${pct(r.porcentajeIngreso, 0)} del ingreso y no puede pasar del 30 %. Con tu ingreso, el préstamo máximo sería de unos ${pesos(r.prestamoMaxIngreso)}; para esta cuota necesitarían ingresos de ${pesos(r.ingresoNecesario)}.` }
          : r.porcentajeIngreso > 0.25
            ? { tono: "alerta", texto: `La cuota es el ${pct(r.porcentajeIngreso, 0)} del ingreso: cabe, pero queda poco margen para imprevistos.` }
            : { tono: "ok", texto: `La cuota es el ${pct(r.porcentajeIngreso, 0)} del ingreso: está dentro del 30 % que permiten los bancos.` };
    return {
      destacado: { etiqueta: "Cuota mensual aproximada", valor: pesos(r.cuota) },
      filas: [
        { etiqueta: "Préstamo", valor: pesos(r.prestamo) },
        { etiqueta: "Cuota inicial mínima", valor: pesos(r.inicialMinima) },
        { etiqueta: "Cuota frente al ingreso", valor: pct(r.porcentajeIngreso, 0), fuerte: true },
        { etiqueta: "Préstamo máximo con tu ingreso", valor: pesos(r.prestamoMaxIngreso) },
        { etiqueta: "Total pagado en el plazo", valor: pesos(r.total) },
      ],
      aviso,
      nota: "Crédito en pesos con cuota fija, sin seguros de vida e incendio (suelen sumar entre el 5 % y el 10 % de la cuota). En UVR la primera cuota es más baja pero sube con la inflación.",
    };
  },
};

const presupuestoDef: Definicion = {
  campos: [
    { clave: "ingreso", etiqueta: "Ingreso neto del hogar al mes", tipo: "pesos", inicial: 4_000_000, ayuda: "Lo que de verdad llega a las cuentas, ya con descuentos." },
    { clave: "necesidades", etiqueta: "Lo que hoy gastas en lo necesario (opcional)", tipo: "pesos", inicial: 0, ayuda: "Arriendo o cuota, servicios, mercado, transporte, salud, colegio, deudas mínimas." },
  ],
  calcular: (v) => {
    const r = regla503020(n(v.ingreso));
    const nec = n(v.necesidades);
    const p = n(v.ingreso) > 0 ? nec / n(v.ingreso) : 0;
    return {
      destacado: { etiqueta: "Para ahorrar o pagar deudas", valor: pesos(r.ahorro) },
      filas: [
        { etiqueta: "50 % necesidades", valor: pesos(r.necesidades), fuerte: true },
        { etiqueta: "30 % gustos", valor: pesos(r.gustos), fuerte: true },
        { etiqueta: "20 % ahorro o deudas", valor: pesos(r.ahorro), fuerte: true },
        ...(nec > 0 ? [{ etiqueta: "Lo necesario hoy pesa", valor: pct(p, 0) }] : []),
      ],
      aviso:
        nec <= 0
          ? undefined
          : p <= 0.5
            ? { tono: "ok", texto: "Lo necesario cabe en la mitad del ingreso: puedes aplicar la regla tal cual." }
            : p <= 0.7
              ? { tono: "alerta", texto: `Lo necesario se lleva el ${pct(p, 0)}. Prueba una versión 60/20/20 o 70/20/10 mientras bajas algún gasto fijo, y protege primero el ahorro.` }
              : { tono: "error", texto: `Lo necesario se lleva el ${pct(p, 0)} del ingreso. Antes que repartir, toca revisar los gastos fijos más grandes (vivienda, deudas, planes) o buscar un ingreso extra.` },
    };
  },
};

const fondoDef: Definicion = {
  campos: [
    { clave: "gastos", etiqueta: "Gastos esenciales del mes", tipo: "pesos", inicial: 2_500_000, ayuda: "Lo que no puedes dejar de pagar: vivienda, servicios, mercado, transporte, salud, deudas." },
    {
      clave: "estabilidad",
      etiqueta: "¿Cómo son los ingresos de la casa?",
      tipo: "opciones",
      inicial: "estable",
      opciones: [
        { valor: "estable", texto: "Dos sueldos o contrato estable" },
        { valor: "variable", texto: "Independiente o variables" },
        { valor: "unico", texto: "Un solo ingreso y personas a cargo" },
      ],
    },
    { clave: "ahorrado", etiqueta: "Lo que ya tienes guardado", tipo: "pesos", inicial: 0 },
    { clave: "aporte", etiqueta: "Lo que puedes apartar al mes", tipo: "pesos", inicial: 300_000 },
  ],
  calcular: (v) => {
    const r = fondoEmergencia(n(v.gastos), s(v.estabilidad) as Estabilidad, n(v.ahorrado), n(v.aporte));
    const tiempo = r.mesesParaLlegar === null ? "—" : r.mesesParaLlegar === 0 ? "Ya llegaste" : `${r.mesesParaLlegar} meses`;
    return {
      destacado: { etiqueta: `Tu fondo (${r.meses} meses de gastos)`, valor: pesos(r.meta) },
      filas: [
        { etiqueta: "Ya tienes", valor: pesos(n(v.ahorrado)) },
        { etiqueta: "Te falta", valor: pesos(r.falta), fuerte: true },
        { etiqueta: "Tiempo al ritmo de tu aporte", valor: tiempo, fuerte: true },
        { etiqueta: "Hoy cubres", valor: `${r.cubre.toLocaleString("es-CO", { maximumFractionDigits: 1 })} meses` },
      ],
      aviso:
        r.falta === 0
          ? { tono: "ok", texto: "Tu fondo está completo. Lo que ahorres de aquí en adelante puede ir a otras metas." }
          : r.mesesParaLlegar === null
            ? { tono: "alerta", texto: "Escribe cuánto puedes apartar al mes para saber cuánto te tomaría." }
            : r.cubre < 1
              ? { tono: "alerta", texto: `Primera meta: un mes de gastos (${pesos(n(v.gastos))}). Con eso ya no dependes de la tarjeta para un imprevisto pequeño.` }
              : undefined,
    };
  },
};

const HORMIGAS: { clave: string; texto: string; inicial: number; mes?: boolean }[] = [
  { clave: "cafe", texto: "Tinto, café o jugo de la calle (a la semana)", inicial: 15_000 },
  { clave: "mecato", texto: "Mecato, gaseosas y dulces (a la semana)", inicial: 20_000 },
  { clave: "domicilios", texto: "Domicilios y comida rápida (a la semana)", inicial: 35_000 },
  { clave: "transporte", texto: "Taxis o apps de transporte por pereza (a la semana)", inicial: 15_000 },
  { clave: "tienda", texto: "«Ya que estoy aquí» en la tienda o el súper (a la semana)", inicial: 10_000 },
  { clave: "suscripciones", texto: "Suscripciones y apps que casi no usas (al mes)", inicial: 30_000, mes: true },
  { clave: "otros", texto: "Otros: chance, cigarrillos, comisiones, recargas (al mes)", inicial: 0, mes: true },
];

const hormigaDef: Definicion = {
  campos: HORMIGAS.map((h) => ({ clave: h.clave, etiqueta: h.texto, tipo: "pesos", inicial: h.inicial })),
  calcular: (v) => {
    const semanal = HORMIGAS.filter((h) => !h.mes).reduce((t, h) => t + n(v[h.clave]), 0);
    const mensual = HORMIGAS.filter((h) => h.mes).reduce((t, h) => t + n(v[h.clave]), 0);
    const r = gastoHormiga(semanal, mensual);
    return {
      destacado: { etiqueta: "Tus gastos hormiga al año", valor: pesos(r.anio) },
      filas: [
        { etiqueta: "Al mes", valor: pesos(r.mes), fuerte: true },
        { etiqueta: "Al año", valor: pesos(r.anio), fuerte: true },
        { etiqueta: "Si la mitad la ahorraras 5 años al 9 % E.A.", valor: pesos(gastoHormiga(semanal / 2, mensual / 2).cincoAnios) },
      ],
      nota: "No se trata de no darte ningún gusto: elige los dos o tres que más disfrutas y recorta el resto.",
    };
  },
};

export const DEFINICIONES = {
  cesantias: cesantiasDef,
  intereses: interesesDef,
  prima: primaDef,
  vacaciones: vacacionesDef,
  liquidacion: liquidacionDef,
  indemnizacion: indemnizacionDef,
  horas: horasDef,
  neto: netoDef,
  minimo: minimoDef,
  independiente: independienteDef,
  credito: creditoDef,
  cdt: cdtDef,
  compuesto: compuestoDef,
  gmf: gmfDef,
  vivienda: viviendaDef,
  presupuesto: presupuestoDef,
  fondo: fondoDef,
  hormiga: hormigaDef,
} satisfies Record<string, Definicion>;

export type IdCalculadora = keyof typeof DEFINICIONES;
