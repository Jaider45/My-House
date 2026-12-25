import {
  ANIO, AUXILIO_ANTERIOR, AUXILIO_TRANSPORTE, HORAS_MES, SMMLV, SMMLV_ANTERIOR, basePrestaciones, cesantias, factores, horasExtra, indemnizacion,
  interesesCesantias, liquidacion, pesos, prima, salarioNeto, seguridadIndependiente, valorVacaciones,
} from "@/lib/calculadoras/laboral";
import type { Contenido } from "../tipos";
import { ACTUALIZADO, F } from "./fuentes";

/** Contenido de las herramientas laborales: liquidación, prestaciones, horas extra, salario y seguridad social. */

const BASE = basePrestaciones(SMMLV);
const CES = cesantias(BASE, 360);
const INT = interesesCesantias(CES, 360);
const PRIMA = prima(BASE, 180);
const VAC = valorVacaciones(SMMLV, 15);
const NETO = salarioNeto(SMMLV);
const DOS = 2 * SMMLV;
const sube = (a: number, b: number) => `${(((b - a) / a) * 100).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;

const ejemploLiq = liquidacion({ salario: 2_500_000, auxilio: false, ingreso: `${ANIO - 2}-02-01`, retiro: `${ANIO}-04-30`, vacacionesTomadas: 15, fin: "renuncia", tipo: "indefinido" });
const ejemploInd = indemnizacion({ salario: 2_500_000, tipo: "indefinido", ingreso: `${ANIO - 3}-03-01`, retiro: `${ANIO}-02-28` });
const h2m = horasExtra(SMMLV, { extraDiurna: 1, extraNocturna: 1, nocturna: 1, dominicalDiurna: 1, dominicalNocturna: 1, extraDominicalDiurna: 1, extraDominicalNocturna: 1 }, 0.9);
const valorHora = (k: string) => pesos(h2m.detalle.find((d) => d.clave === k)!.valorHora);
const f90 = factores(0.9);
const f100 = factores(1);
const pctF = (x: number) => `${Math.round(x * 100)} %`;

const CTA_LABORAL = {
  antetitulo: "Para la casa",
  h2: "Cuando llega la prima o la liquidación, que no se pierda",
  texto: "En My House registras la plata extra, la repartes entre deudas, ahorro y gastos de la casa, y ves cuánto cuesta de verdad sostener tu hogar cada mes. Gratis y sin conectar tu banco.",
};

export const LABORAL = {
  liquidacion: {
    ruta: "/calculadora-de-liquidacion",
    nombre: "Calculadora de liquidación",
    resumen: "Cesantías, intereses, prima, vacaciones e indemnización al terminar el contrato.",
    titulo: `Calculadora de liquidación laboral ${ANIO} en Colombia`,
    descripcion: `Calcula gratis tu liquidación ${ANIO}: cesantías, intereses, prima, vacaciones pendientes e indemnización por despido, con el salario mínimo y el auxilio de ${ANIO}.`,
    chip: `Actualizada con el mínimo de ${ANIO}`,
    h1: ["Calculadora de ", "liquidación laboral", ` ${ANIO}`],
    entrada: "Escribe tu salario y las fechas, y mira cuánto te deben pagar al terminar el contrato: cesantías, intereses, prima, vacaciones pendientes y, si te despidieron sin justa causa, la indemnización.",
    verbo: "Calcular mi liquidación",
    herramienta: "liquidacion",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "Qué incluye",
        h2: "Los cinco conceptos de una liquidación",
        entrada: "Todos se calculan con el año comercial de 360 días: cada mes cuenta como 30, sin importar si tiene 28 o 31.",
        lista: [
          ["Cesantías", "Un mes de salario por cada año trabajado, proporcional a los días. Si ganas hasta 2 mínimos, se suma el auxilio de transporte a la base."],
          ["Intereses de cesantías", "El 12 % anual sobre las cesantías, proporcional al tiempo del año que trabajaste."],
          ["Prima de servicios", "15 días de salario por semestre. En la liquidación se paga lo que va del semestre en curso."],
          ["Vacaciones", "15 días hábiles por año. Los que no disfrutaste te los pagan en dinero con tu salario ordinario, sin auxilio."],
          ["Indemnización", "Solo si te despidieron sin justa causa. Depende del tipo de contrato y del tiempo trabajado."],
        ],
      },
      {
        antetitulo: "Ejemplo",
        h2: `Renuncia con salario de ${pesos(2_500_000)}`,
        parrafos: [
          `Una persona entró el 1 de febrero de ${ANIO - 2}, renunció el 30 de abril de ${ANIO} y en ese tiempo tomó 15 días de vacaciones. Como gana más de 2 mínimos (${pesos(DOS)}), no tiene auxilio de transporte.`,
          `Este año trabajó ${ejemploLiq.diasAnio} días: le corresponden ${pesos(ejemploLiq.cesantias)} de cesantías, ${pesos(ejemploLiq.intereses)} de intereses y ${pesos(ejemploLiq.prima)} de prima. Le quedan ${ejemploLiq.diasVacaciones.toLocaleString("es-CO")} días de vacaciones, que suman ${pesos(ejemploLiq.vacaciones)}.`,
          `Total aproximado: ${pesos(ejemploLiq.total)}, más los días del último mes que no le hayan pagado. Las cesantías de ${ANIO - 2} y ${ANIO - 1} no entran: ya debían estar en su fondo.`,
        ],
      },
      {
        antetitulo: "Plazos",
        h2: "¿Cuándo te deben pagar la liquidación?",
        parrafos: [
          "El día en que termina el contrato. La ley no da días de gracia: si el empleador se demora sin una razón válida, puede deberte un día de salario por cada día de retraso (artículo 65 del Código Sustantivo del Trabajo), con reglas especiales si ganas más de un mínimo y pasan dos años.",
          "Pide siempre el documento de liquidación con cada concepto por separado y revisa las fechas y el salario base. Si no estás de acuerdo, puedes firmar dejando constancia de lo que reclamas, o acudir a una inspección del trabajo del Ministerio del Trabajo, que es gratis.",
          "Las cesantías de años anteriores las retiras directamente en tu fondo con la carta de terminación del contrato.",
        ],
      },
    ],
    cta: CTA_LABORAL,
    tituloPreguntas: "Lo que más se pregunta",
    preguntas: [
      { p: "¿Si renuncio me pagan liquidación?", r: "Sí. Cesantías, intereses, prima proporcional y vacaciones pendientes se pagan siempre, renuncies o te despidan. Lo único que no recibes al renunciar es la indemnización." },
      { p: "¿Cómo se calcula la liquidación?", r: "Cada concepto por separado con el año de 360 días: cesantías = salario base × días ÷ 360; intereses = cesantías × días × 12 % ÷ 360; prima = salario base × días del semestre ÷ 360; vacaciones = salario ÷ 30 × días pendientes. La base de cesantías y prima incluye el auxilio de transporte si ganas hasta 2 mínimos." },
      { p: "¿La liquidación tiene descuentos?", r: "Las prestaciones (cesantías, intereses, prima y vacaciones compensadas) no tienen descuentos de salud ni pensión. Sí pueden descontarte lo que debas a la empresa si lo autorizaste por escrito, y la retención en la fuente si aplica a tus ingresos." },
      { p: "¿Qué pasa si trabajé menos de un año?", r: "Te pagan todo en proporción a los días. Con 3 meses de trabajo, por ejemplo, recibes la cuarta parte de un mes de salario en cesantías." },
      { p: "¿La calculadora sirve para el servicio doméstico?", r: "Sí. Las trabajadoras y los trabajadores del servicio doméstico tienen las mismas prestaciones, incluida la prima desde 2016. Si trabaja por días, usa el salario proporcional que gana al mes." },
      { p: "¿Y si tengo salario integral?", r: "El salario integral ya incluye las prestaciones, así que no hay cesantías, intereses ni prima. Solo se liquidan las vacaciones pendientes y, si aplica, la indemnización." },
    ],
    relacionadas: ["/calculadora-de-indemnizacion", "/calculadora-de-cesantias", "/calculadora-de-vacaciones", "/calculadora-de-prima", "/fondo-de-emergencia", "/calculadora-salario-neto"],
    fuentes: [F.cst, F.ley1788, F.decretos2027, F.mintrabajo],
    actualizado: ACTUALIZADO,
  },

  cesantias: {
    ruta: "/calculadora-de-cesantias",
    nombre: "Calculadora de cesantías",
    resumen: "Cuánto te consignan al fondo por el año trabajado, con los intereses.",
    titulo: `Calculadora de cesantías ${ANIO} e intereses`,
    descripcion: `Calcula tus cesantías y sus intereses: con un mínimo, un año completo da ${pesos(CES)} de cesantías y ${pesos(INT)} de intereses. Plazos de pago y cómo se calculan.`,
    chip: "Con los intereses incluidos",
    h1: ["Calculadora de ", "cesantías", ` ${ANIO}`],
    entrada: `Mira cuánto te deben consignar de cesantías por el tiempo trabajado y cuánto te pagan de intereses. Con el salario mínimo y un año completo, son ${pesos(CES)} de cesantías y ${pesos(INT)} de intereses.`,
    verbo: "Calcular mis cesantías",
    herramienta: "cesantias",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "La fórmula",
        h2: "Cómo se calculan las cesantías",
        formula: "Cesantías = (salario + auxilio de transporte) × días trabajados ÷ 360",
        parrafos: [
          `Equivalen a un mes de salario por cada año. El auxilio de transporte se suma a la base si ganas hasta 2 salarios mínimos (${pesos(DOS)} en ${ANIO}). Si tu salario cambió en los últimos tres meses, se usa el promedio del año.`,
          "Los días se cuentan con meses de 30: un año completo son 360 días, y si entraste el 1 de julio llevas 180 días al 31 de diciembre.",
        ],
      },
      {
        antetitulo: "Fechas clave",
        h2: "Cuándo te pagan cesantías e intereses",
        pasos: [
          ["31 de diciembre", "Se corta el año. El empleador liquida las cesantías de lo trabajado en el año."],
          [`31 de enero de ${ANIO}`, "Te pagan los intereses de cesantías directamente a ti. Si no los pagan a tiempo, deben pagarlos dobles."],
          [`14 de febrero de ${ANIO}`, "Último día para consignar las cesantías en tu fondo (Porvenir, Protección, Colfondos, Skandia o el Fondo Nacional del Ahorro). Por cada día de retraso, el empleador debe un día de salario."],
          ["Al terminar el contrato", "Las del año en curso te las paga el empleador en la liquidación; las de años anteriores las retiras del fondo."],
        ],
      },
      {
        antetitulo: "Para qué sirven",
        h2: "¿Puedo sacar las cesantías?",
        parrafos: [
          "Mientras tengas el trabajo, solo para vivienda (comprar, construir, mejorar o pagar el crédito hipotecario o el leasing) y para educación tuya, de tu pareja o de tus hijos. Al terminar el contrato las puedes retirar libremente.",
          "Una buena idea si no las necesitas: dejarlas en el fondo como parte de tu colchón para imprevistos, o abonarlas a la deuda más cara si es para vivienda. Gastarlas en el mercado de enero es la forma más rápida de perder ese ahorro.",
        ],
      },
    ],
    cta: CTA_LABORAL,
    tituloPreguntas: "Dudas sobre las cesantías",
    preguntas: [
      { p: `¿Cuánto son las cesantías de un salario mínimo en ${ANIO}?`, r: `Por un año completo, ${pesos(CES)} (el mínimo de ${pesos(SMMLV)} más el auxilio de transporte de ${pesos(AUXILIO_TRANSPORTE)}). Los intereses serían ${pesos(INT)}.` },
      { p: "¿Las cesantías incluyen el auxilio de transporte?", r: `Sí, para quienes ganan hasta 2 salarios mínimos. Para cesantías y prima, el auxilio se suma al salario aunque no sea salario para otras cosas.` },
      { p: "¿Qué diferencia hay entre cesantías e intereses de cesantías?", r: "Las cesantías son un mes de salario por año y van al fondo. Los intereses son el 12 % anual sobre esas cesantías y te los paga el empleador directamente, a más tardar el 31 de enero." },
      { p: "¿Qué hago si no me consignaron las cesantías?", r: "Pídelas por escrito a la empresa. Si no responde, acude a una inspección del trabajo del Ministerio del Trabajo. La sanción por no consignarlas es de un día de salario por cada día de retraso." },
      { p: "¿Tengo cesantías si soy independiente?", r: "No las paga nadie por ti, pero puedes abrir una cuenta de cesantías voluntarias en un fondo o en el Fondo Nacional del Ahorro y ahorrar ahí para vivienda o educación." },
    ],
    relacionadas: ["/intereses-de-cesantias", "/calculadora-de-liquidacion", "/calculadora-de-prima", "/simulador-credito-de-vivienda", "/salario-minimo-2027", "/fondo-de-emergencia"],
    fuentes: [F.cst, F.decretos2027, F.mintrabajo],
    actualizado: ACTUALIZADO,
  },

  intereses: {
    ruta: "/intereses-de-cesantias",
    nombre: "Intereses de cesantías",
    resumen: "El 12 % anual que te pagan en enero: cuánto es y cuándo llega.",
    titulo: `Intereses de cesantías ${ANIO}: calculadora y fecha de pago`,
    descripcion: `Calcula tus intereses de cesantías: el 12 % anual sobre tus cesantías, pagado a más tardar el 31 de enero de ${ANIO}. Con un mínimo son ${pesos(INT)} por el año.`,
    chip: `Se pagan antes del 31 de enero de ${ANIO}`,
    h1: ["Intereses de cesantías: ", "cuánto te pagan", ` en enero de ${ANIO}`],
    entrada: `Te los paga el empleador a ti, no al fondo, y equivalen al 12 % anual de tus cesantías. Con el salario mínimo y el año completo trabajado, son ${pesos(INT)}.`,
    verbo: "Calcular mis intereses",
    herramienta: "intereses",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "La fórmula",
        h2: "Cómo se calculan los intereses de cesantías",
        formula: "Intereses = cesantías × días trabajados × 12 % ÷ 360",
        parrafos: [
          "Si trabajaste todo el año, son exactamente el 12 % de tus cesantías. Si trabajaste menos, el porcentaje baja en proporción: con 180 días es el 6 % de las cesantías de esos 180 días.",
          `Ejemplo con un mínimo de ${ANIO - 1} (${pesos(SMMLV_ANTERIOR)} más auxilio de ${pesos(AUXILIO_ANTERIOR)}): cesantías de ${pesos(SMMLV_ANTERIOR + AUXILIO_ANTERIOR)} por el año y intereses de ${pesos(interesesCesantias(SMMLV_ANTERIOR + AUXILIO_ANTERIOR, 360))}, que se pagan en enero de ${ANIO}.`,
        ],
      },
      {
        antetitulo: "Pago",
        h2: "Fecha, forma y sanción",
        lista: [
          ["Cuándo", `A más tardar el 31 de enero de ${ANIO} por lo trabajado en ${ANIO - 1}. Muchas empresas los pagan con la nómina de enero.`],
          ["A quién", "A ti, en tu cuenta de nómina. Las cesantías van al fondo; los intereses no."],
          ["Si no te pagan", "La ley obliga a pagar el doble como sanción (Ley 52 de 1975). Reclámalos por escrito y, si no responden, en una inspección del trabajo."],
          ["Si te retiraste", "Se pagan en la liquidación, proporcionales a los días del año que trabajaste."],
        ],
      },
      {
        antetitulo: "Idea para enero",
        h2: "¿Qué hacer con los intereses de cesantías?",
        parrafos: [
          "Llegan justo cuando aprietan los gastos de enero: matrículas, útiles, uniformes, el SOAT y el predial. Antes de gastarlos, mira qué pagos del año ya sabes que vienen y aparta esta plata para el más grande.",
          "Si no tienes un fondo para imprevistos, este es un buen comienzo. Y si tienes una tarjeta de crédito con saldo, abonarlos a capital te ahorra más intereses de los que cualquier ahorro te daría.",
        ],
      },
    ],
    cta: CTA_LABORAL,
    tituloPreguntas: "Preguntas sobre los intereses",
    preguntas: [
      { p: "¿Cuándo pagan los intereses de cesantías?", r: `A más tardar el 31 de enero de cada año, por el año anterior. En ${ANIO}, el plazo es el 31 de enero de ${ANIO}.` },
      { p: "¿Los intereses de cesantías van al fondo?", r: "No. Las cesantías se consignan en el fondo antes del 14 de febrero, pero los intereses te los paga el empleador directamente." },
      { p: "¿Cuánto son los intereses de cesantías de un mínimo?", r: `Por un año completo de ${ANIO}, ${pesos(INT)}. Por el año ${ANIO - 1} (pagados en enero de ${ANIO}), ${pesos(interesesCesantias(SMMLV_ANTERIOR + AUXILIO_ANTERIOR, 360))}.` },
      { p: "¿Los intereses tienen descuentos de salud y pensión?", r: "No. Son una prestación social, no salario, así que no se descuenta salud ni pensión." },
      { p: "¿El fondo también me paga intereses?", r: "Sí, aparte: el fondo le da rentabilidad a lo que tienes ahorrado allí. Esos rendimientos se quedan en tu cuenta de cesantías y no reemplazan los intereses que paga el empleador." },
    ],
    relacionadas: ["/calculadora-de-cesantias", "/calculadora-de-liquidacion", "/como-salir-de-deudas", "/fondo-de-emergencia", "/plantillas-de-ahorro", "/calculadora-de-prima"],
    fuentes: [F.cst, F.decretos2027, F.mintrabajo],
    actualizado: ACTUALIZADO,
  },

  prima: {
    ruta: "/calculadora-de-prima",
    nombre: "Calculadora de prima",
    resumen: "La prima de junio y diciembre según tu salario y los días trabajados.",
    titulo: `Calculadora de prima de servicios ${ANIO}`,
    descripcion: `Calcula tu prima de junio y diciembre de ${ANIO}: con un mínimo y el semestre completo son ${pesos(PRIMA)}. Fechas de pago, fórmula y quién tiene derecho.`,
    chip: "Junio y diciembre",
    h1: ["Calculadora de ", "prima de servicios", ` ${ANIO}`],
    entrada: `La prima son 15 días de salario por cada semestre trabajado. Con el salario mínimo de ${ANIO} y el semestre completo, son ${pesos(PRIMA)}. Escribe tu salario y los días y mira la tuya.`,
    verbo: "Calcular mi prima",
    herramienta: "prima",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "La fórmula",
        h2: "Cómo se calcula la prima",
        formula: "Prima = (salario + auxilio de transporte) × días trabajados en el semestre ÷ 360",
        parrafos: [
          `Un semestre completo son 180 días (meses de 30), así que la prima máxima es medio salario. El auxilio de transporte entra en la base si ganas hasta 2 mínimos (${pesos(DOS)}).`,
          `Si entraste en marzo, por ejemplo, del 1 de marzo al 30 de junio llevas 120 días: con un mínimo te tocan ${pesos(prima(BASE, 120))}.`,
        ],
      },
      {
        antetitulo: "Fechas de pago",
        h2: "¿Cuándo pagan la prima?",
        pasos: [
          [`30 de junio de ${ANIO}`, "Prima del primer semestre (enero a junio)."],
          [`20 de diciembre de ${ANIO}`, "Prima del segundo semestre (julio a diciembre)."],
          ["Al terminar el contrato", "Lo proporcional del semestre en curso, en la liquidación."],
        ],
      },
      {
        antetitulo: "Quién tiene derecho",
        h2: "¿A quién le pagan prima?",
        lista: [
          ["Sí tienen prima", "Todos los empleados con contrato laboral, a término fijo o indefinido, de tiempo completo o parcial, y el servicio doméstico (desde la Ley 1788 de 2016)."],
          ["No tienen prima", "Quienes tienen salario integral (ya la incluye) y los contratistas por prestación de servicios, porque no tienen contrato laboral."],
          ["Sin descuentos", "La prima no paga salud ni pensión. Solo puede tener retención en la fuente si tus ingresos son altos."],
        ],
      },
    ],
    cta: { ...CTA_LABORAL, h2: "Que la prima rinda más que una quincena" },
    tituloPreguntas: "Preguntas sobre la prima",
    preguntas: [
      { p: `¿Cuánto es la prima de un salario mínimo en ${ANIO}?`, r: `${pesos(PRIMA)} por semestre completo: medio mínimo (${pesos(SMMLV / 2)}) más medio auxilio de transporte (${pesos(AUXILIO_TRANSPORTE / 2)}).` },
      { p: "¿La prima de diciembre se paga con el salario nuevo?", r: "No. La prima de diciembre se calcula con el salario del segundo semestre del año que termina. El aumento de enero se nota en la prima de junio." },
      { p: "¿Si me incapacitaron, me descuentan días de prima?", r: "No. Las incapacidades y las vacaciones cuentan como tiempo trabajado. Sí se descuentan las licencias no remuneradas y las suspensiones." },
      { p: "¿Pueden pagarme la prima en cuotas?", r: "Por ley se paga la mitad en junio y la otra en diciembre. El empleador puede adelantarla, pero no pagarla después de las fechas." },
      { p: "¿Qué hago con la prima?", r: "Una regla sencilla: primero lo que ya debes (la tarjeta), después el fondo para imprevistos y solo con lo que sobre, los gustos. Si tienes una meta, la prima puede llenar de una vez las casillas grandes de tu plantilla de ahorro." },
    ],
    relacionadas: ["/calculadora-de-cesantias", "/calculadora-de-liquidacion", "/plantillas-de-ahorro", "/como-salir-de-deudas", "/salario-minimo-2027", "/regla-50-30-20"],
    fuentes: [F.cst, F.ley1788, F.decretos2027],
    actualizado: ACTUALIZADO,
  },

  vacaciones: {
    ruta: "/calculadora-de-vacaciones",
    nombre: "Calculadora de vacaciones",
    resumen: "Cuántos días de vacaciones llevas y cuánto valen en plata.",
    titulo: `Calculadora de vacaciones ${ANIO}: días y valor`,
    descripcion: "Calcula cuántos días hábiles de vacaciones has ganado y cuánto valen en dinero. 15 días por año trabajado; cómo se pagan, se acumulan y se compensan.",
    chip: "15 días hábiles por año",
    h1: ["Calculadora de ", "vacaciones", ": días y valor"],
    entrada: "Cada año trabajado te da 15 días hábiles de descanso pagado. Escribe tu fecha de ingreso y los días que ya tomaste, y mira cuántos te quedan y cuánto valen.",
    verbo: "Calcular mis vacaciones",
    herramienta: "vacaciones",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "La fórmula",
        h2: "Cómo se calculan las vacaciones",
        formula: "Días ganados = días trabajados × 15 ÷ 360   ·   Valor = salario ÷ 30 × días",
        parrafos: [
          `Son días hábiles: no cuentan domingos ni festivos (y los sábados tampoco si en tu trabajo no se labora). Por eso 15 días hábiles suelen ser casi tres semanas de descanso.`,
          `Se pagan con tu salario ordinario, sin auxilio de transporte. Con un mínimo, 15 días valen ${pesos(VAC)}.`,
        ],
      },
      {
        antetitulo: "Reglas",
        h2: "Lo que dice la ley",
        lista: [
          ["Cuándo tomarlas", "El empleador las da dentro del año siguiente a cumplir el año de trabajo, y debe avisarte con 15 días de anticipación."],
          ["Acumularlas", "Puedes acumular hasta dos años si lo acuerdas por escrito; en algunos casos (técnicos, especialistas o trabajos lejos de tu familia) hasta cuatro."],
          ["Pagarlas en dinero", "Con el contrato vigente, solo la mitad y si lo pides por escrito. Al terminar el contrato, todas las pendientes se pagan en dinero."],
          ["Interrupción", "Si te incapacitan durante las vacaciones, los días de incapacidad no cuentan como vacaciones y se reponen."],
        ],
      },
    ],
    cta: { ...CTA_LABORAL, h2: "Unas vacaciones en familia se pagan mejor con meta" },
    tituloPreguntas: "Dudas sobre las vacaciones",
    preguntas: [
      { p: "¿Cuántos días de vacaciones me dan al año?", r: "15 días hábiles consecutivos por cada año trabajado. Si llevas menos de un año, ganas la parte proporcional, pero normalmente las tomas al cumplir el año o te las pagan al salir." },
      { p: "¿Las vacaciones incluyen el auxilio de transporte?", r: "No. Mientras estás de vacaciones no te desplazas al trabajo, así que se pagan solo con el salario." },
      { p: "¿Me pueden obligar a tomar vacaciones?", r: "El empleador elige la fecha, pero debe avisarte con 15 días de anticipación y no puede darlas antes de que cumplas el año, salvo que tú aceptes vacaciones anticipadas." },
      { p: "¿Las vacaciones pagadas en dinero tienen descuentos?", r: "Las vacaciones que disfrutas pagan salud y pensión como el salario. Las compensadas en dinero al terminar el contrato no pagan salud ni pensión." },
      { p: "¿Pierdo las vacaciones si no las tomo?", r: "No se pierden, pero el derecho a reclamarlas prescribe tres años después de que se hicieron exigibles. No las dejes acumular de más." },
    ],
    relacionadas: ["/calculadora-de-liquidacion", "/calculadora-de-prima", "/plantillas-de-ahorro", "/calculadora-de-cesantias", "/calculadora-salario-neto", "/regla-50-30-20"],
    fuentes: [F.cst, F.decretos2027],
    actualizado: ACTUALIZADO,
  },

  indemnizacion: {
    ruta: "/calculadora-de-indemnizacion",
    nombre: "Calculadora de indemnización",
    resumen: "Cuánto te deben pagar si te despidieron sin justa causa.",
    titulo: "Calculadora de indemnización por despido sin justa causa",
    descripcion: "Calcula la indemnización por despido sin justa causa en Colombia según tu contrato: indefinido, a término fijo u obra o labor (artículo 64 del CST).",
    chip: "Artículo 64 del Código Sustantivo del Trabajo",
    h1: ["Indemnización por ", "despido sin justa causa"],
    entrada: "Si te despidieron sin una justa causa, además de la liquidación te deben una indemnización. Cuánto depende del tipo de contrato, de tu salario y del tiempo que trabajaste.",
    verbo: "Calcular mi indemnización",
    herramienta: "indemnizacion",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "Cómo se calcula",
        h2: "La indemnización según el contrato",
        tabla: {
          columnas: ["Contrato", "Salario", "Indemnización"],
          filas: [
            ["Indefinido", "Menos de 10 mínimos", "30 días por el primer año + 20 días por cada año siguiente (proporcional)"],
            ["Indefinido", "10 mínimos o más", "20 días por el primer año + 15 días por cada año siguiente (proporcional)"],
            ["Término fijo", "Cualquiera", "Los salarios que faltan hasta el final del plazo pactado"],
            ["Obra o labor", "Cualquiera", "El tiempo que falta para terminar la obra, mínimo 15 días"],
          ],
        },
        pie: `10 salarios mínimos en ${ANIO} = ${pesos(10 * SMMLV)}. Quienes tenían 10 años o más en la empresa el 27 de diciembre de 2002 conservan una tabla anterior más favorable.`,
      },
      {
        antetitulo: "Ejemplo",
        h2: "Contrato indefinido de casi 4 años",
        parrafos: [
          `Una persona con salario de ${pesos(2_500_000)} entró el 1 de marzo de ${ANIO - 3} y la despidieron sin justa causa el 28 de febrero de ${ANIO}: trabajó 4 años exactos.`,
          `Le corresponden 30 días por el primer año y 20 por cada uno de los otros tres: ${ejemploInd.dias.toLocaleString("es-CO")} días de salario, es decir ${pesos(ejemploInd.valor)}. Eso se suma a su liquidación.`,
        ],
      },
      {
        antetitulo: "Ojo",
        h2: "Qué es y qué no es despido sin justa causa",
        parrafos: [
          "Las justas causas están en el artículo 62 del Código Sustantivo del Trabajo: faltas graves, engaño, violencia, bajo rendimiento comprobado, entre otras. Si la empresa invoca una, debe decirla por escrito en el momento del despido.",
          "Que se acabe un contrato a término fijo en su fecha, con preaviso de 30 días, no es despido: no hay indemnización. Tampoco la hay si renuncias.",
          "Si estás embarazada, en licencia, con incapacidad o con una condición de salud que te proteja (estabilidad reforzada), el despido puede requerir permiso del Ministerio del Trabajo. En esos casos busca asesoría antes de firmar.",
        ],
      },
    ],
    cta: CTA_LABORAL,
    tituloPreguntas: "Sobre la indemnización",
    preguntas: [
      { p: "¿Cuánto me pagan si me despiden sin justa causa con menos de un año?", r: "En un contrato indefinido con salario de menos de 10 mínimos, 30 días de salario completos, aunque hayas trabajado solo unos meses." },
      { p: "¿La indemnización tiene descuentos?", r: "No paga salud ni pensión. Si ganas más de 10 salarios mínimos, la empresa debe practicarte retención en la fuente del 20 % sobre la indemnización." },
      { p: "¿Cuándo deben pagar la indemnización?", r: "Junto con la liquidación, al terminar el contrato." },
      { p: "¿Qué hago si no me quieren pagar la indemnización?", r: "Pídela por escrito. Si no hay acuerdo, puedes ir a una conciliación gratis en una inspección del trabajo o presentar una demanda laboral; tienes tres años para reclamar." },
      { p: "¿Puedo negociar una cifra mayor?", r: "Sí. Muchas empresas ofrecen una «bonificación por retiro» o un acuerdo de terminación por mutuo acuerdo. Compárala con lo que te tocaría por ley antes de firmar." },
    ],
    relacionadas: ["/calculadora-de-liquidacion", "/calculadora-de-cesantias", "/fondo-de-emergencia", "/calculadora-de-vacaciones", "/seguridad-social-independientes", "/como-salir-de-deudas"],
    fuentes: [F.cst, F.decretos2027, F.mintrabajo],
    actualizado: ACTUALIZADO,
  },

  horas: {
    ruta: "/calculadora-horas-extras",
    nombre: "Calculadora de horas extras",
    resumen: "Horas extra, recargo nocturno y dominical con la reforma laboral.",
    titulo: `Calculadora de horas extras y recargos ${ANIO}`,
    descripcion: `Calcula horas extra, recargo nocturno desde las 7 p. m. y dominical del 90 % o 100 % en ${ANIO}, con la jornada de 42 horas. Valor de cada hora con el mínimo.`,
    chip: "Con la reforma laboral (Ley 2466 de 2025)",
    h1: ["Calculadora de ", "horas extras", " y recargos"],
    entrada: `Desde julio de ${ANIO - 1} la jornada es de 42 horas a la semana, la noche empieza a las 7 p. m. y el dominical sube al 100 % en julio de ${ANIO}. Escribe tus horas y mira cuánto te deben pagar.`,
    verbo: "Calcular mis horas",
    herramienta: "horas",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: `Valores ${ANIO} con el mínimo`,
        h2: "Cuánto vale cada hora",
        entrada: `Hora ordinaria = salario ÷ ${HORAS_MES} (42 horas semanales). Con el mínimo de ${ANIO}, ${pesos(h2m.hora)}.`,
        tabla: {
          columnas: ["Tipo de hora", "Hasta junio", "Desde julio", `Con el mínimo (hasta junio)`],
          filas: [
            ["Extra diurna", "125 %", "125 %", valorHora("extraDiurna")],
            ["Extra nocturna", "175 %", "175 %", valorHora("extraNocturna")],
            ["Recargo nocturno (dentro de la jornada)", "+35 %", "+35 %", valorHora("nocturna")],
            ["Dominical o festiva diurna", `+${pctF(f90.dominicalDiurna)}`, `+${pctF(f100.dominicalDiurna)}`, valorHora("dominicalDiurna")],
            ["Dominical o festiva nocturna", `+${pctF(f90.dominicalNocturna)}`, `+${pctF(f100.dominicalNocturna)}`, valorHora("dominicalNocturna")],
            ["Extra dominical diurna", pctF(f90.extraDominicalDiurna), pctF(f100.extraDominicalDiurna), valorHora("extraDominicalDiurna")],
            ["Extra dominical nocturna", pctF(f90.extraDominicalNocturna), pctF(f100.extraDominicalNocturna), valorHora("extraDominicalNocturna")],
          ],
        },
        pie: "«+» es solo el recargo, porque la hora ya está pagada en el salario. Las extra se pagan completas: la hora más el recargo.",
      },
      {
        antetitulo: "Qué cambió",
        h2: "La reforma laboral, en tres fechas",
        pasos: [
          ["25 de diciembre de 2025", "El trabajo nocturno empieza a las 7:00 p. m. (antes, a las 9:00 p. m.) y va hasta las 6:00 a. m."],
          [`15 de julio de ${ANIO - 1}`, `La jornada máxima baja a 42 horas semanales. La hora ordinaria se calcula dividiendo el salario entre ${HORAS_MES}.`],
          [`1 de julio de ${ANIO}`, "El recargo dominical y festivo llega al 100 % (era 80 % hasta junio de 2026 y 90 % desde julio de 2026)."],
        ],
      },
      {
        antetitulo: "Límites",
        h2: "Lo que no puede pasar",
        parrafos: [
          "Máximo 2 horas extra al día y 12 a la semana. Si te piden más, o no te las pagan, puedes acudir a una inspección del trabajo del Ministerio del Trabajo.",
          "Si trabajas un domingo de forma habitual, tienes derecho a un día de descanso compensatorio remunerado en la semana. Los trabajadores de dirección, confianza y manejo no tienen pago de horas extra.",
        ],
      },
    ],
    cta: { ...CTA_LABORAL, h2: "Las horas extra cuentan más cuando sabes a dónde van" },
    tituloPreguntas: "Preguntas sobre horas extra",
    preguntas: [
      { p: `¿Cuánto vale una hora extra diurna con el mínimo en ${ANIO}?`, r: `${valorHora("extraDiurna")}: la hora ordinaria (${pesos(h2m.hora)}) más el 25 %.` },
      { p: "¿Desde qué hora es recargo nocturno?", r: "Desde las 7:00 p. m. hasta las 6:00 a. m., desde el 25 de diciembre de 2025 (Ley 2466 de 2025)." },
      { p: `¿Cuánto es el recargo dominical en ${ANIO}?`, r: `90 % hasta el 30 de junio de ${ANIO} y 100 % desde el 1 de julio de ${ANIO}.` },
      { p: "¿Por qué se divide el salario entre 210?", r: "Porque la jornada es de 42 horas semanales. El mes laboral se toma como 5 veces la jornada semanal (42 × 5 = 210 horas); con 48 horas eran 240." },
      { p: "¿Las horas extra cuentan para la prima y las cesantías?", r: "Sí. Son salario, así que suben la base de la prima, las cesantías y los aportes a salud y pensión." },
    ],
    relacionadas: ["/calculadora-salario-neto", "/salario-minimo-2027", "/calculadora-de-prima", "/calculadora-de-liquidacion", "/calculadora-de-cesantias", "/gastos-hormiga"],
    fuentes: [F.ley2466, F.ley2101, F.cst, F.decretos2027],
    actualizado: ACTUALIZADO,
  },

  minimo: {
    ruta: "/salario-minimo-2027",
    nombre: `Salario mínimo ${ANIO}`,
    resumen: `${pesos(SMMLV)} más auxilio de transporte: neto, día, hora y prestaciones.`,
    titulo: `Salario mínimo ${ANIO} en Colombia: ${pesos(SMMLV)}`,
    descripcion: `El salario mínimo ${ANIO} es de ${pesos(SMMLV)} y el auxilio de transporte, ${pesos(AUXILIO_TRANSPORTE)}. Cuánto te llega neto, valor del día y de la hora, prima y cesantías.`,
    imagen: "salario-minimo",
    chip: "Decretos 1985 y 1986 de 2026",
    h1: ["Salario mínimo ", String(ANIO), `: ${pesos(SMMLV)}`],
    entrada: `Desde el 1 de enero de ${ANIO} el mínimo sube ${sube(SMMLV_ANTERIOR, SMMLV)} y el auxilio de transporte ${sube(AUXILIO_ANTERIOR, AUXILIO_TRANSPORTE)}. Con los dos, quien gana el mínimo recibe ${pesos(SMMLV + AUXILIO_TRANSPORTE)} antes de descuentos y ${pesos(NETO.neto)} en la mano.`,
    verbo: "Calcular por días",
    herramienta: "minimo",
    bloques: [
      {
        id: "cifras",
        antetitulo: "Las cifras",
        h2: `Salario mínimo ${ANIO}, en una tabla`,
        tabla: {
          columnas: ["Concepto", String(ANIO), String(ANIO - 1)],
          filas: [
            ["Salario mínimo mensual", pesos(SMMLV), pesos(SMMLV_ANTERIOR)],
            ["Auxilio de transporte", pesos(AUXILIO_TRANSPORTE), pesos(AUXILIO_ANTERIOR)],
            ["Total con auxilio", pesos(SMMLV + AUXILIO_TRANSPORTE), pesos(SMMLV_ANTERIOR + AUXILIO_ANTERIOR)],
            ["Neto (menos 4 % salud y 4 % pensión)", pesos(NETO.neto), pesos(SMMLV_ANTERIOR + AUXILIO_ANTERIOR - 2 * Math.round(SMMLV_ANTERIOR * 0.04))],
            ["Día de trabajo", pesos(SMMLV / 30), pesos(SMMLV_ANTERIOR / 30)],
            ["Hora ordinaria (42 h semanales)", pesos(SMMLV / HORAS_MES), pesos(SMMLV_ANTERIOR / HORAS_MES)],
            ["2 salarios mínimos (tope del auxilio)", pesos(DOS), pesos(2 * SMMLV_ANTERIOR)],
          ],
        },
        pie: "La hora de 2026 se muestra con 42 horas semanales, la jornada vigente desde el 15 de julio de 2026.",
      },
      {
        antetitulo: "Al año",
        h2: "Lo que suma un año con el mínimo",
        lista: [
          ["Prima", `${pesos(PRIMA)} en junio y otro tanto en diciembre: ${pesos(2 * PRIMA)} al año.`],
          ["Cesantías", `${pesos(CES)} por el año, consignados al fondo en febrero de ${ANIO + 1}.`],
          ["Intereses de cesantías", `${pesos(INT)}, pagados en enero de ${ANIO + 1}.`],
          ["Vacaciones", `15 días hábiles pagados, que valen ${pesos(VAC)}.`],
        ],
      },
      {
        antetitulo: "Qué más cambia",
        h2: "Lo que se mueve con el mínimo",
        parrafos: [
          "Muchas cifras están atadas al salario mínimo: la cotización mínima de los independientes, las cuotas de algunos créditos y subsidios, el tope de la vivienda de interés social y el valor de varias tarifas y sanciones.",
          "Para la casa, lo práctico es revisar en enero tres cosas: si tu salario subió y cuánto te llega neto, si te toca o te deja de tocar el auxilio de transporte, y cuánto subieron los pagos fijos (arriendo, administración, colegio) para ajustar el presupuesto antes de que se descuadre.",
        ],
      },
    ],
    cta: { antetitulo: "Para la casa", h2: "Ajusta el presupuesto de la casa al nuevo año", texto: "En My House pones tus ingresos y pagos fijos de " + ANIO + " y ves en un minuto cuánto cuesta sostener el hogar, cuánto queda y si el aumento alcanza. Gratis y sin conectar tu banco." },
    tituloPreguntas: `Preguntas sobre el mínimo ${ANIO}`,
    preguntas: [
      { p: `¿Cuánto es el salario mínimo ${ANIO} en Colombia?`, r: `${pesos(SMMLV)} mensuales, más ${pesos(AUXILIO_TRANSPORTE)} de auxilio de transporte para quienes ganan hasta 2 mínimos. Rige desde el 1 de enero de ${ANIO} (Decretos 1985 y 1986 de 2026).` },
      { p: `¿Cuánto subió el salario mínimo para ${ANIO}?`, r: `${sube(SMMLV_ANTERIOR, SMMLV)}: pasó de ${pesos(SMMLV_ANTERIOR)} a ${pesos(SMMLV)}. El auxilio de transporte subió ${sube(AUXILIO_ANTERIOR, AUXILIO_TRANSPORTE)}, de ${pesos(AUXILIO_ANTERIOR)} a ${pesos(AUXILIO_TRANSPORTE)}.` },
      { p: `¿Cuánto me llega si gano el mínimo en ${ANIO}?`, r: `${pesos(NETO.neto)} al mes: el salario más el auxilio, menos ${pesos(NETO.salud)} de salud y ${pesos(NETO.pension)} de pensión. Por quincena, ${pesos(NETO.neto / 2)}.` },
      { p: `¿Cuánto vale el día de salario mínimo en ${ANIO}?`, r: `${pesos(SMMLV / 30)} sin auxilio. Con auxilio de transporte, ${pesos((SMMLV + AUXILIO_TRANSPORTE) / 30)} por día.` },
      { p: "¿Quién tiene derecho al auxilio de transporte?", r: `Los empleados que ganan hasta 2 salarios mínimos (${pesos(DOS)} en ${ANIO}). No se paga en vacaciones ni incapacidades, y si trabajas desde casa se cambia por un auxilio de conectividad del mismo valor.` },
    ],
    relacionadas: ["/calculadora-salario-neto", "/calculadora-de-prima", "/calculadora-horas-extras", "/calculadora-de-cesantias", "/regla-50-30-20", "/seguridad-social-independientes"],
    fuentes: [F.decretos2027, F.mintrabajo, F.ley2101],
    actualizado: ACTUALIZADO,
  },

  neto: {
    ruta: "/calculadora-salario-neto",
    nombre: "Calculadora de salario neto",
    resumen: "Cuánto te llega después de salud, pensión y solidaridad pensional.",
    titulo: `Calculadora de salario neto ${ANIO} en Colombia`,
    descripcion: `Calcula cuánto te llega de sueldo en ${ANIO}: salario menos 4 % de salud, 4 % de pensión y fondo de solidaridad, más auxilio de transporte. Por mes y por quincena.`,
    chip: "Por mes y por quincena",
    h1: ["¿Cuánto me llega ", "de sueldo", "?"],
    entrada: `Escribe tu salario y mira lo que de verdad entra a tu cuenta, ya con los descuentos de salud, pensión y solidaridad pensional. Con un mínimo, son ${pesos(NETO.neto)} al mes.`,
    verbo: "Calcular mi neto",
    herramienta: "neto",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "Descuentos de ley",
        h2: "Lo que te descuentan del salario",
        tabla: {
          columnas: ["Descuento", "Quién", "Cuánto"],
          filas: [
            ["Salud", "Todos", "4 % del salario"],
            ["Pensión", "Todos", "4 % del salario"],
            ["Fondo de solidaridad pensional", "Desde 4 mínimos", "1 % (de 4 a 16 mínimos), sube hasta 2 % desde 20 mínimos"],
            ["Retención en la fuente", "Ingresos altos", "Depende del ingreso y las deducciones"],
          ],
        },
        pie: `4 salarios mínimos en ${ANIO} = ${pesos(4 * SMMLV)}. El empleador además paga su parte (pensión 12 %, ARL, caja de compensación y, en algunos casos, salud 8,5 %), pero eso no sale de tu sueldo.`,
      },
      {
        antetitulo: "Ejemplos",
        h2: `Neto con salarios comunes en ${ANIO}`,
        tabla: {
          columnas: ["Salario", "Auxilio", "Descuentos", "Neto al mes"],
          filas: [SMMLV, 2_500_000, 3_500_000, 5_000_000, 8_000_000].map((s) => {
            const r = salarioNeto(s);
            return [pesos(s), r.auxilio ? pesos(r.auxilio) : "—", pesos(r.descuentos), pesos(r.neto)];
          }),
        },
        pie: "Sin retención en la fuente, libranzas ni otros descuentos que hayas autorizado.",
      },
      {
        antetitulo: "Para el presupuesto",
        h2: "Haz las cuentas con el neto, no con el salario",
        parrafos: [
          "El error más común al armar el presupuesto de la casa es partir del salario del contrato. Lo que se puede gastar es lo que llega a la cuenta, y si cobras por quincena, cada quincena tiene que cubrir sus propios pagos.",
          "Un truco útil: anota qué pagos fijos salen en la primera quincena (arriendo, servicios) y cuáles en la segunda (colegio, créditos), y reparte el mercado entre las dos. Así no te quedas corto el día 28.",
        ],
      },
    ],
    cta: { antetitulo: "Para la casa", h2: "Con el neto claro, el resto del mes también", texto: "My House parte de lo que de verdad entra a la casa y te muestra cuánto cuesta sostenerla, qué pagos vienen y cuánto queda para ahorrar. Gratis y sin conectar tu banco." },
    tituloPreguntas: "Preguntas sobre el salario neto",
    preguntas: [
      { p: "¿Cuánto descuentan de salud y pensión?", r: "4 % para salud y 4 % para pensión, sobre el salario (sin auxilio de transporte). Desde 4 mínimos se suma el 1 % del fondo de solidaridad pensional." },
      { p: "¿Al auxilio de transporte le descuentan salud y pensión?", r: "No. El auxilio se suma completo al neto." },
      { p: "¿Cuándo me descuentan retención en la fuente?", r: "Cuando tu ingreso mensual, después de restar aportes y deducciones (dependientes, intereses de vivienda, medicina prepagada, aportes voluntarios), supera 95 UVT. Con salarios cercanos a 5 millones o más, pregúntale a nómina cuánto te retienen." },
      { p: "¿Cómo se paga el salario por quincena?", r: "Normalmente, la mitad del neto en cada quincena. Algunas empresas aplican todos los descuentos en una de las dos, así que las quincenas pueden no ser iguales." },
      { p: "¿Los aportes voluntarios a pensión bajan la retención?", r: "Sí, dentro de los límites de la ley. Además de ahorrar, reducen la base sobre la que te retienen." },
    ],
    relacionadas: ["/salario-minimo-2027", "/regla-50-30-20", "/calculadora-horas-extras", "/seguridad-social-independientes", "/gastos-hormiga", "/calculadora-de-prima"],
    fuentes: [F.ley100, F.ley797, F.decretos2027],
    actualizado: ACTUALIZADO,
  },

  independiente: {
    ruta: "/seguridad-social-independientes",
    nombre: "Seguridad social de independientes",
    resumen: "Salud, pensión y ARL sobre el 40 % de lo que ganas.",
    titulo: `Seguridad social para independientes ${ANIO}: calculadora`,
    descripcion: `Calcula cuánto pagas de salud, pensión y ARL como independiente en ${ANIO}: base del 40 % de tus ingresos, mínimo ${pesos(SMMLV)}. Ejemplos y cómo pagar la PILA.`,
    chip: "Contratistas y trabajadores por cuenta propia",
    h1: ["Seguridad social para ", "independientes", ` ${ANIO}`],
    entrada: "Si trabajas por prestación de servicios o por tu cuenta, tú mismo pagas salud y pensión cada mes. Escribe lo que ganas y mira cuánto es y cuánto pesa en tu ingreso.",
    verbo: "Calcular mis aportes",
    herramienta: "independiente",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "Paso a paso",
        h2: "Cómo se calculan los aportes",
        pasos: [
          ["Saca el 40 % de lo que ganas al mes", `Ese es tu ingreso base de cotización (IBC). Nunca puede ser menor a un mínimo (${pesos(SMMLV)}) ni mayor a 25 mínimos.`],
          ["Salud: 12,5 % del IBC", "Lo pagas completo tú; no hay empleador que ponga una parte."],
          ["Pensión: 16 % del IBC", "Más el 1 % del fondo de solidaridad si el IBC llega a 4 mínimos."],
          ["ARL según el riesgo", "Obligatoria con contrato de prestación de servicios de más de un mes. Nivel I (oficina): 0,522 % del IBC."],
        ],
      },
      {
        antetitulo: "Ejemplos",
        h2: `Cuánto paga un independiente en ${ANIO}`,
        tabla: {
          columnas: ["Ingreso al mes", "IBC", "Salud + pensión + ARL I", "Porcentaje del ingreso"],
          filas: [3_000_000, 5_000_000, 8_000_000, 12_000_000].map((i) => {
            const r = seguridadIndependiente(i, 1);
            return [pesos(i), pesos(r.ibc), pesos(r.total), `${((r.total / i) * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`];
          }),
        },
        pie: "Con ingresos bajos el porcentaje es mayor porque la base no puede bajar del mínimo.",
      },
      {
        antetitulo: "Para no atrasarte",
        h2: "Aparta los aportes apenas te pagan",
        parrafos: [
          "Los aportes se pagan mes vencido por la planilla PILA (en operadores como SOI, Mi Planilla o Aportes en Línea), en una fecha que depende de los últimos dígitos de tu cédula. Si te atrasas, pagas intereses de mora y puedes perder la atención en salud.",
          "Como los ingresos de un independiente cambian, lo más sano es separar el porcentaje de cada pago que recibes (por ejemplo, el 12 %) en una cuenta aparte. Así, cuando llega la fecha, la plata ya está.",
        ],
      },
    ],
    cta: { antetitulo: "Para la casa", h2: "Ingresos que cambian, gastos que no", texto: "Con My House registras cada pago que recibes, separas lo de la planilla y ves si el mes alcanza para los gastos fijos de la casa. Gratis y sin conectar tu banco." },
    tituloPreguntas: "Preguntas de independientes",
    preguntas: [
      { p: "¿Cuánto paga un independiente de seguridad social?", r: "El 28,5 % del 40 % de lo que gana (12,5 % salud + 16 % pensión), más la ARL si aplica. En la práctica, cerca del 11,6 % de su ingreso, o más si gana poco." },
      { p: "¿Qué pasa si gano menos de un salario mínimo?", r: `Igual cotizas sobre un mínimo (${pesos(SMMLV)}), que es la base más baja. Si tus ingresos son muy bajos, revisa con tu EPS si puedes pasar al régimen subsidiado de salud.` },
      { p: "¿Puedo restar costos antes de calcular el 40 %?", r: "Los independientes por cuenta propia (que venden productos o tienen costos grandes) pueden calcular la base de otra forma, restando costos. Los contratistas de prestación de servicios personales usan el 40 % del contrato." },
      { p: "¿La caja de compensación es obligatoria?", r: "No para independientes. Puedes afiliarte de forma voluntaria aportando el 2 % o el 0,6 %." },
      { p: "¿El contratante me puede exigir la planilla?", r: "Sí. Para pagarte, la entidad o empresa que te contrata debe verificar que pagaste los aportes del mes." },
    ],
    relacionadas: ["/calculadora-salario-neto", "/fondo-de-emergencia", "/regla-50-30-20", "/salario-minimo-2027", "/calculadora-interes-compuesto", "/calculadora-4x1000"],
    fuentes: [F.ley100, F.ley797, F.decretos2027],
    actualizado: ACTUALIZADO,
  },
} satisfies Record<string, Contenido>;
