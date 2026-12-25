import { cdt, cuatroPorMil, cuotaFija, fondoEmergencia, gastoHormiga, interesCompuesto, planDeudas, regla503020, resumenCredito, vivienda } from "@/lib/calculadoras/finanzas";
import { ANIO, UVT, pesos } from "@/lib/calculadoras/laboral";
import type { Contenido } from "../tipos";
import { ACTUALIZADO, F } from "./fuentes";

/** Contenido de las herramientas de dinero del hogar: créditos, ahorro, impuestos del día a día y presupuesto. */

const pct = (x: number, d = 0) => `${(x * 100).toLocaleString("es-CO", { maximumFractionDigits: d })} %`;
const credito = resumenCredito(10_000_000, 0.24, 36);
const credito60 = resumenCredito(10_000_000, 0.24, 60);
const cdt360 = cdt(10_000_000, 0.095, 360);
const ic = interesCompuesto(0, 300_000, 0.09, 20);
const ic10 = interesCompuesto(0, 300_000, 0.09, 10);
const gmf = cuatroPorMil(4_000_000, false, UVT);
const viv = vivienda({ valor: 250_000_000, inicial: 75_000_000, eaAnual: 0.125, anios: 20, ingreso: 7_000_000, vis: false });
const r50 = regla503020(4_000_000);
const fondo = fondoEmergencia(2_500_000, "estable", 0, 300_000);
const hormiga = gastoHormiga(60_000, 30_000);
const DEUDAS = [
  { nombre: "Tarjeta de crédito", saldo: 4_500_000, ea: 0.3, minimo: 250_000 },
  { nombre: "Libre inversión", saldo: 8_000_000, ea: 0.22, minimo: 320_000 },
  { nombre: "Préstamo familiar", saldo: 1_200_000, ea: 0, minimo: 100_000 },
];
const bola = planDeudas(DEUDAS, 200_000, "bola")!;
const ava = planDeudas(DEUDAS, 200_000, "avalancha")!;
const soloMinimos = planDeudas(DEUDAS, 0, "avalancha");

const CTA = {
  antetitulo: "Para la casa",
  h2: "Las cuentas de la casa, en un solo lugar",
  texto: "My House junta los gastos, los pagos fijos, las deudas y las metas de tu hogar, y te dice cuánto cuesta sostenerlo cada mes y cuánto queda para ahorrar. Gratis y sin conectar tu banco.",
};

export const FINANZAS = {
  credito: {
    ruta: "/simulador-de-credito",
    nombre: "Simulador de crédito",
    resumen: "Cuota mensual, intereses totales y tabla de amortización.",
    titulo: "Simulador de crédito: cuota mensual e intereses",
    descripcion: "Simula tu crédito de libre inversión, de consumo o de libranza: cuota mensual, total de intereses y tabla de amortización con la tasa efectiva anual.",
    chip: "Libre inversión, consumo o libranza",
    h1: ["Simulador de crédito: ", "cuánto pagas", " de verdad"],
    entrada: `Antes de firmar, mira la cuota, cuánto terminas pagando en intereses y cómo baja la deuda mes a mes. Un préstamo de ${pesos(10_000_000)} al 24 % E.A. a 36 meses cuesta ${pesos(credito.intereses)} en intereses.`,
    verbo: "Simular mi crédito",
    herramienta: "credito",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "La cuota",
        h2: "Cómo se calcula la cuota de un crédito",
        formula: "Cuota = monto × i ÷ (1 − (1 + i)^−n)   ·   i = (1 + E.A.)^(1/12) − 1",
        parrafos: [
          "Casi todos los créditos de consumo en Colombia usan cuota fija: pagas lo mismo cada mes, pero al principio la mayor parte son intereses y al final casi todo es abono a capital.",
          "La tasa que importa es la efectiva anual (E.A.). La tasa mensual se saca de ella con la fórmula de arriba; no es la E.A. dividida entre 12.",
        ],
      },
      {
        antetitulo: "Plazo",
        h2: "Más plazo, cuota más baja… y mucho más interés",
        tabla: {
          columnas: [`${pesos(10_000_000)} al 24 % E.A.`, "Cuota", "Intereses totales"],
          filas: [12, 24, 36, 48, 60].map((m) => {
            const r = resumenCredito(10_000_000, 0.24, m);
            return [`${m} meses`, pesos(r.cuota), pesos(r.intereses)];
          }),
        },
        pie: `Pasar de 36 a 60 meses baja la cuota en ${pesos(credito.cuota - credito60.cuota)}, pero suma ${pesos(credito60.intereses - credito.intereses)} de intereses.`,
      },
      {
        antetitulo: "Antes de firmar",
        h2: "Cinco cosas que revisar",
        lista: [
          ["La tasa E.A., no la cuota", "Dos créditos con la misma cuota pueden tener tasas muy distintas si el plazo cambia."],
          ["Los seguros y cargos", "El seguro de vida deudor y otros cobros suben la cuota real. Pide el costo total del crédito."],
          ["La tasa de usura", "Ningún crédito puede pasar la tasa de usura que certifica la Superintendencia Financiera cada mes."],
          ["Abonos a capital", "Por la Ley 1555 de 2012 puedes prepagar sin multa (en créditos de hasta 880 mínimos) y elegir si baja la cuota o el plazo."],
          ["Que la cuota quepa", "Si todas tus cuotas de deuda pasan del 30 % de lo que entra al mes, cualquier imprevisto te descuadra."],
        ],
      },
    ],
    cta: { ...CTA, h2: "Lleva la deuda y mira cuánto falta" },
    tituloPreguntas: "Preguntas sobre créditos",
    preguntas: [
      { p: `¿Cuánto es la cuota de un crédito de 10 millones?`, r: `Al 24 % E.A.: ${pesos(cuotaFija(10_000_000, 0.24, 24))} a 24 meses, ${pesos(credito.cuota)} a 36 meses y ${pesos(credito60.cuota)} a 60 meses, sin seguros.` },
      { p: "¿Cómo paso una tasa mensual a efectiva anual?", r: "E.A. = (1 + tasa mensual)^12 − 1. Un 2 % mensual equivale a un 26,8 % E.A., no a un 24 %." },
      { p: "¿Qué es mejor, bajar la cuota o el plazo al abonar?", r: "Bajar el plazo ahorra más intereses. Bajar la cuota da aire al presupuesto. Si la cuota ya cabe bien, reduce el plazo." },
      { p: "¿El simulador incluye seguros?", r: "No. Suma aparte el seguro de vida deudor y cualquier cuota de manejo que te cobre la entidad." },
      { p: "¿Qué es la tabla de amortización?", r: "El detalle de cada cuota: cuánto es interés, cuánto abona a la deuda y cuánto queda debiendo. Sirve para ver cuánto te ahorras si abonas a capital." },
    ],
    relacionadas: ["/como-salir-de-deudas", "/simulador-credito-de-vivienda", "/regla-50-30-20", "/simulador-cdt", "/calculadora-interes-compuesto", "/fondo-de-emergencia"],
    fuentes: [F.ley1555, F.superfinanciera],
    actualizado: ACTUALIZADO,
    aviso: "Es una simulación con cuota fija; la entidad tiene la última palabra sobre la tasa, los seguros y la aprobación.",
  },

  cdt: {
    ruta: "/simulador-cdt",
    nombre: "Simulador de CDT",
    resumen: "Cuánto ganas en un CDT después de la retención en la fuente.",
    titulo: "Simulador de CDT: cuánto ganas y retención",
    descripcion: "Calcula cuánto te rinde un CDT según el monto, el plazo y la tasa E.A., con la retención en la fuente del 4 % descontada. Ejemplos y qué revisar antes de abrirlo.",
    chip: "Con la retención del 4 % descontada",
    h1: ["Simulador de CDT: ", "cuánto te rinde", " tu plata"],
    entrada: `Escribe cuánto vas a invertir, el plazo y la tasa que te ofrecen, y mira lo que recibes al vencimiento. ${pesos(10_000_000)} a 360 días al 9,5 % E.A. te dejan unos ${pesos(cdt360.neto)} netos.`,
    verbo: "Simular mi CDT",
    herramienta: "cdt",
    bloques: [
      {
        id: "como-se-calcula",
        antetitulo: "La fórmula",
        h2: "Cómo se calcula el rendimiento de un CDT",
        formula: "Rendimiento = monto × ((1 + E.A.)^(días ÷ 365) − 1)   ·   Neto = rendimiento − 4 %",
        parrafos: [
          "El banco te dice la tasa efectiva anual; lo que ganas depende de cuántos días dejas la plata. Al final, la entidad descuenta el 4 % de los intereses como retención en la fuente y te entrega el resto con tu capital.",
          "Algunas entidades pagan los intereses cada mes o cada trimestre en lugar de al final. Con la misma tasa E.A. ganas lo mismo, solo que lo recibes por partes.",
        ],
      },
      {
        antetitulo: "Antes de abrirlo",
        h2: "Lo que conviene saber",
        lista: [
          ["No se puede sacar antes", "Un CDT no se retira antes del vencimiento. Mete solo la plata que no vas a necesitar en ese plazo; para imprevistos sirve más una cuenta de ahorros con rendimiento."],
          ["Compara tasas", "Las tasas cambian cada semana y entre entidades. Bancos digitales y cooperativas vigiladas suelen pagar más que los grandes."],
          ["Seguro de depósitos", "Fogafín protege hasta $50 millones por persona y por entidad si el banco quiebra. Las cooperativas tienen su propio seguro (Fogacoop)."],
          ["La retención no se pierde", "Si declaras renta, la retención del CDT se resta del impuesto. Si no estás obligado, es un cobro definitivo."],
          ["Renovación automática", "Si no avisas, muchos CDT se renuevan a la tasa del día, que puede ser más baja. Pon una alarma para el vencimiento."],
        ],
      },
    ],
    cta: { ...CTA, h2: "Ponle meta a esa plata" },
    tituloPreguntas: "Preguntas sobre CDT",
    preguntas: [
      { p: "¿Cuánto me da un CDT de 10 millones?", r: `Al 9,5 % E.A. a 360 días, unos ${pesos(cdt360.bruto)} de intereses, de los que te retienen ${pesos(cdt360.retencion)}: recibes ${pesos(cdt360.final)}.` },
      { p: "¿Cuánto es la retención en la fuente de un CDT?", r: "El 4 % de los intereses (no del capital). Si declaras renta, la puedes descontar del impuesto." },
      { p: "¿El CDT paga 4×1000?", r: "El rendimiento del CDT no paga 4×1000. Lo que puede pagarlo es mover la plata desde y hacia tu cuenta si no está exenta; pregúntale a tu banco cómo lo cobra al abrir y al vencer." },
      { p: "¿Qué plazo me conviene?", r: "El que coincida con cuándo vas a usar la plata. Si es para la matrícula de julio, un CDT a 180 días abierto en enero; si es un ahorro sin fecha, compara la tasa de 360 y 540 días." },
      { p: "¿Es mejor un CDT o una cuenta de ahorro de alto rendimiento?", r: "El CDT suele pagar un poco más pero te amarra la plata. La cuenta te deja sacarla cuando quieras. Para el fondo de emergencia, la cuenta; para una meta con fecha, el CDT." },
    ],
    relacionadas: ["/calculadora-interes-compuesto", "/fondo-de-emergencia", "/calculadora-4x1000", "/plantillas-de-ahorro", "/simulador-de-credito", "/regla-50-30-20"],
    fuentes: [F.fogafin, F.superfinanciera, F.dian],
    actualizado: ACTUALIZADO,
    aviso: "Es una simulación; la tasa, el plazo y la forma de pago de intereses los define cada entidad.",
  },

  compuesto: {
    ruta: "/calculadora-interes-compuesto",
    nombre: "Calculadora de interés compuesto",
    resumen: "Cuánto crece tu ahorro con aportes mensuales en el tiempo.",
    titulo: "Calculadora de interés compuesto con aportes mensuales",
    descripcion: "Calcula cuánto crece tu ahorro con interés compuesto: saldo inicial, aporte cada mes y tasa E.A. Mira año por año cuánto pusiste y cuánto ganaste.",
    chip: "Con aportes cada mes",
    h1: ["Calculadora de ", "interés compuesto"],
    entrada: `Ahorrar ${pesos(300_000)} al mes durante 20 años al 9 % E.A. suma ${pesos(ic.final)}: tú pones ${pesos(ic.aportado)} y los intereses ponen el resto. Juega con las cifras y mira el efecto del tiempo.`,
    verbo: "Calcular mi ahorro",
    herramienta: "compuesto",
    bloques: [
      {
        id: "como-funciona",
        antetitulo: "Cómo funciona",
        h2: "Intereses que ganan intereses",
        parrafos: [
          "Con interés simple solo ganas sobre lo que pusiste. Con interés compuesto, los intereses de cada mes se suman al saldo y el mes siguiente también ganan intereses. Al principio casi no se nota; con los años, es la parte más grande.",
          `Con los mismos ${pesos(300_000)} al mes al 9 % E.A., en 10 años tienes ${pesos(ic10.final)} y en 20 años ${pesos(ic.final)}: el doble de tiempo da más del doble de plata.`,
        ],
      },
      {
        antetitulo: "Qué tasa usar",
        h2: "Una tasa realista para tus cuentas",
        lista: [
          ["Cuenta de ahorro de alto rendimiento", "Entre 6 % y 10 % E.A. en los últimos años, según la entidad."],
          ["CDT", "Parecido o un poco más, con la plata amarrada al plazo."],
          ["Fondos de inversión y pensiones voluntarias", "Pueden rendir más a largo plazo, pero suben y bajan. No tienen tasa fija."],
          ["Resta la inflación", "Si la inflación es del 5 % y ganas el 9 %, tu plata crece de verdad cerca del 4 % al año."],
        ],
      },
    ],
    cta: { ...CTA, h2: "Empieza la meta hoy, el tiempo hace el resto" },
    tituloPreguntas: "Preguntas sobre interés compuesto",
    preguntas: [
      { p: "¿Cuál es la fórmula del interés compuesto?", r: "Valor final = capital × (1 + tasa)^periodos. Con aportes mensuales se suma cada aporte con los meses que le quedan por crecer; la calculadora lo hace mes a mes." },
      { p: "¿Cuánto tengo si ahorro 100.000 pesos al mes?", r: `Al 9 % E.A.: unos ${pesos(interesCompuesto(0, 100_000, 0.09, 5).final)} en 5 años, ${pesos(interesCompuesto(0, 100_000, 0.09, 10).final)} en 10 y ${pesos(interesCompuesto(0, 100_000, 0.09, 20).final)} en 20.` },
      { p: "¿Qué es mejor, más tasa o más tiempo?", r: "El tiempo pesa más de lo que parece. Empezar cinco años antes suele valer más que conseguir un punto más de tasa." },
      { p: "¿La calculadora descuenta impuestos?", r: "No. Los rendimientos pueden tener retención en la fuente y, si declaras renta, cuentan como ingreso." },
    ],
    relacionadas: ["/simulador-cdt", "/plantillas-de-ahorro", "/fondo-de-emergencia", "/gastos-hormiga", "/regla-50-30-20", "/simulador-credito-de-vivienda"],
    fuentes: [F.superfinanciera],
    actualizado: ACTUALIZADO,
    aviso: "Es una proyección con tasa fija; ninguna inversión con rendimiento variable garantiza esas cifras.",
  },

  gmf: {
    ruta: "/calculadora-4x1000",
    nombre: "Calculadora del 4×1000",
    resumen: "Cuánto pagas de 4×1000 y cuánto te ahorra la cuenta exenta.",
    titulo: `Calculadora del 4×1000 ${ANIO} y cuenta exenta`,
    descripcion: `Calcula cuánto pagas de 4×1000 al mes y al año, y cuánto te ahorras con la cuenta exenta: ${pesos(350 * UVT)} al mes (350 UVT) en ${ANIO}.`,
    imagen: "4x1000",
    chip: "Gravamen a los movimientos financieros",
    h1: ["Calculadora del ", "4×1000"],
    entrada: `Cada vez que sacas, transfieres o pagas desde una cuenta, el banco cobra 4 pesos por cada 1.000. Si mueves ${pesos(4_000_000)} al mes sin cuenta exenta, son ${pesos(gmf.mes)} al mes y ${pesos(gmf.anio)} al año.`,
    verbo: "Calcular mi 4×1000",
    herramienta: "gmf",
    bloques: [
      {
        id: "como-funciona",
        antetitulo: "Cómo funciona",
        h2: "Qué paga 4×1000 y qué no",
        lista: [
          ["Sí paga", "Retiros en cajero, transferencias, pagos con débito o PSE, cheques y pagos de tarjeta de crédito desde una cuenta."],
          ["No paga", "Consignaciones (lo que te entra), traslados entre tus propias cuentas del mismo banco y lo que mueves dentro de la exención."],
          ["La exención", `350 UVT al mes en una cuenta de ahorros marcada: ${pesos(350 * UVT)} en ${ANIO}. Se marca una sola cuenta por persona, sumando todas las entidades.`],
          ["Depósitos de bajo monto", "Billeteras como Nequi o Daviplata en su modalidad de bajo monto también tienen exención, con sus propios topes."],
        ],
      },
      {
        antetitulo: "Paso a paso",
        h2: "Cómo marcar la cuenta exenta",
        pasos: [
          ["Elige la cuenta", "La de ahorros por donde más plata se mueve: normalmente la de nómina."],
          ["Pídelo al banco", "En la app, la página o la oficina, pide «marcar la cuenta como exenta de GMF». Es gratis."],
          ["Revisa que no haya otra", "Si tienes otra cuenta marcada en otro banco, primero desmárcala: solo puede haber una."],
        ],
      },
    ],
    cta: { ...CTA, h2: "Los costos pequeños también son gastos de la casa" },
    tituloPreguntas: "Preguntas sobre el 4×1000",
    preguntas: [
      { p: "¿Cuánto es el 4×1000 de un millón?", r: `${pesos(4_000)}. Por cada $1.000 que mueves se cobran $4: el 0,4 %.` },
      { p: `¿Cuánto puedo mover sin pagar 4×1000 en ${ANIO}?`, r: `350 UVT al mes en la cuenta exenta. Con la UVT del proyecto de la DIAN para ${ANIO} (${pesos(UVT)}), son ${pesos(350 * UVT)} al mes.` },
      { p: "¿Puedo tener dos cuentas exentas?", r: "Hoy, no: una sola cuenta de ahorros por persona. La Ley 2277 de 2022 prevé que la exención se aplique sumando todas tus cuentas cuando las entidades tengan el sistema listo; mientras tanto, rige la cuenta marcada." },
      { p: "¿El 4×1000 se puede descontar en la renta?", r: "Sí: el 50 % de lo que pagaste en el año, con el certificado del banco." },
    ],
    relacionadas: ["/simulador-cdt", "/gastos-hormiga", "/calculadora-salario-neto", "/seguridad-social-independientes", "/regla-50-30-20", "/declarar-renta"],
    fuentes: [F.ley2277, F.dian, F.uvt],
    actualizado: ACTUALIZADO,
    aviso: `Calculado con la UVT ${ANIO} del proyecto de resolución de la DIAN (${pesos(UVT)}); se actualiza cuando salga la definitiva.`,
  },

  vivienda: {
    ruta: "/simulador-credito-de-vivienda",
    nombre: "Simulador de crédito de vivienda",
    resumen: "Cuota, cuota inicial y si el crédito cabe en el ingreso del hogar.",
    titulo: "Simulador de crédito de vivienda: cuota y cuota inicial",
    descripcion: "Simula tu crédito hipotecario: cuota mensual, cuota inicial mínima (30 % o 20 % VIS) y si cabe en el 30 % del ingreso del hogar que exigen los bancos.",
    chip: "Hipotecario o leasing en pesos",
    h1: ["¿Me alcanza para ", "comprar casa", "?"],
    entrada: `Escribe el valor de la vivienda, la cuota inicial que tienes y el ingreso del hogar. El simulador te dice la cuota y si los bancos te la aprobarían: la primera cuota no puede pasar del 30 % del ingreso.`,
    verbo: "Simular mi crédito",
    herramienta: "vivienda",
    bloques: [
      {
        id: "reglas",
        antetitulo: "Las reglas",
        h2: "Lo que mira el banco",
        lista: [
          ["Cuota inicial", "El banco presta hasta el 70 % del valor de la vivienda, o el 80 % si es vivienda de interés social (VIS). Lo demás lo pones tú."],
          ["Cuota frente al ingreso", "La primera cuota no puede pasar del 30 % del ingreso del hogar (Ley 546 de 1999). Pueden sumar ingresos dos personas."],
          ["Plazo", "Entre 5 y 30 años. A más plazo, cuota más baja y muchos más intereses."],
          ["Historial", "Que pagues a tiempo tus otras deudas y que no tengas cuotas que se coman el ingreso."],
        ],
      },
      {
        antetitulo: "Ejemplo",
        h2: `Una vivienda de ${pesos(250_000_000)}`,
        parrafos: [
          `Con ${pesos(75_000_000)} de cuota inicial (30 %), el préstamo es de ${pesos(viv.prestamo)}. Al 12,5 % E.A. a 20 años, la cuota es de unos ${pesos(viv.cuota)} sin seguros.`,
          `Con un ingreso de ${pesos(7_000_000)}, esa cuota es el ${pct(viv.porcentajeIngreso)} del ingreso. Para que entre en el 30 %, el hogar necesita ganar al menos ${pesos(viv.ingresoNecesario)}.`,
          "Además de la cuota inicial, ahorra para los gastos de escrituración, notaría, registro y avalúo, que suelen sumar entre el 2 % y el 4 % del valor.",
        ],
      },
      {
        antetitulo: "Ayudas",
        h2: "Cómo juntar la cuota inicial",
        parrafos: [
          "Las cesantías se pueden usar para la cuota inicial o para abonar al crédito. Si compras vivienda nueva VIS, pregunta en tu caja de compensación y en el Ministerio de Vivienda por los subsidios vigentes, que cambian con cada gobierno.",
          "Un ahorro programado o un CDT a la fecha de entrega del proyecto evita que la plata se gaste mientras esperas. Y una plantilla de ahorro pegada en la nevera ayuda a que todos en la casa sepan cuánto falta.",
        ],
      },
    ],
    cta: { ...CTA, h2: "La meta de la casa propia, con números claros" },
    tituloPreguntas: "Preguntas sobre crédito de vivienda",
    preguntas: [
      { p: "¿Cuánto debo ganar para un crédito de vivienda?", r: `Lo suficiente para que la cuota no pase del 30 % del ingreso. Una cuota de ${pesos(viv.cuota)} necesita un ingreso de ${pesos(viv.ingresoNecesario)} al mes.` },
      { p: "¿Cuánto es la cuota inicial de una vivienda?", r: "Mínimo el 30 % del valor, o el 20 % si es VIS, porque el banco financia hasta el 70 % o el 80 %." },
      { p: "¿Qué es mejor, crédito en pesos o en UVR?", r: "En pesos la cuota es fija y sabes cuánto pagas siempre. En UVR la cuota empieza más baja pero sube con la inflación, y el saldo puede crecer los primeros años. Si tu ingreso es estable y te alcanza, pesos da más tranquilidad." },
      { p: "¿Qué diferencia hay entre crédito hipotecario y leasing habitacional?", r: "En el hipotecario la casa es tuya desde el inicio y queda hipotecada. En el leasing es del banco hasta que pagas la última cuota (opción de compra). El leasing a veces financia más y tiene ventajas en la renta." },
      { p: "¿El simulador incluye seguros?", r: "No. Los seguros de vida e incendio y terremoto suelen sumar entre el 5 % y el 10 % a la cuota." },
    ],
    relacionadas: ["/simulador-de-credito", "/calculadora-de-cesantias", "/plantillas-de-ahorro", "/simulador-cdt", "/regla-50-30-20", "/fondo-de-emergencia"],
    fuentes: [F.ley546, F.superfinanciera],
    actualizado: ACTUALIZADO,
    aviso: "Es una simulación con cuota fija en pesos; la aprobación, la tasa y los seguros los define cada entidad.",
  },

  presupuesto: {
    ruta: "/regla-50-30-20",
    nombre: "Regla 50/30/20",
    resumen: "Reparte el ingreso entre lo necesario, los gustos y el ahorro.",
    titulo: "Regla 50/30/20: calculadora de presupuesto familiar",
    descripcion: "Reparte el ingreso de tu hogar con la regla 50/30/20: 50 % necesidades, 30 % gustos y 20 % ahorro o deudas. Calculadora y qué hacer si no te alcanza.",
    chip: "Presupuesto familiar en un minuto",
    h1: ["Regla ", "50/30/20", " para el presupuesto de la casa"],
    entrada: `La forma más sencilla de repartir el ingreso: la mitad para lo necesario, un 30 % para los gustos y un 20 % para ahorrar o pagar deudas. Con ${pesos(4_000_000)} al mes, son ${pesos(r50.necesidades)}, ${pesos(r50.gustos)} y ${pesos(r50.ahorro)}.`,
    verbo: "Repartir mi ingreso",
    herramienta: "presupuesto",
    bloques: [
      {
        id: "que-va-en-cada-parte",
        antetitulo: "Las tres partes",
        h2: "Qué va en cada parte",
        lista: [
          ["50 % necesidades", "Arriendo o cuota de vivienda, administración, servicios, mercado básico, transporte, salud, colegio y los pagos mínimos de las deudas."],
          ["30 % gustos", "Salidas a comer, domicilios, ropa que no es necesaria, planes, suscripciones, viajes y regalos."],
          ["20 % ahorro o deudas", "El fondo para imprevistos, las metas (vacaciones, cuota inicial, educación) y lo que abonas de más a las deudas."],
        ],
      },
      {
        antetitulo: "En Colombia",
        h2: "¿Y si lo necesario se lleva más de la mitad?",
        parrafos: [
          "Es lo más común: con arriendo, servicios y mercado, muchas familias pasan del 60 % o el 70 % solo en necesidades. La regla no es una ley; es un punto de partida.",
          "Si es tu caso, prueba una versión 60/20/20 o 70/20/10 y protege primero el ahorro, aunque sea pequeño. Después busca el gasto fijo más grande que se pueda mover: un plan de celular más barato, cambiar de seguro, renegociar una deuda o compartir un gasto.",
          "Lo que más ayuda es saber cuánto se va de verdad en cada parte. Por eso conviene anotar los gastos al menos un mes completo antes de repartir.",
        ],
      },
      {
        antetitulo: "Paso a paso",
        h2: "Cómo aplicarla en casa",
        pasos: [
          ["Parte del neto", "Suma lo que de verdad entra al mes al hogar, ya con descuentos de salud, pensión y retención."],
          ["Aparta el 20 % el día de pago", "Pásalo a otra cuenta antes de gastar. Lo que se ahorra «si sobra» casi nunca sobra."],
          ["Paga lo necesario", "Arriendo, servicios, mercado y deudas primero."],
          ["Lo que queda es para los gustos", "Sin culpa: está presupuestado. Cuando se acaba, se acaba hasta el próximo pago."],
        ],
      },
    ],
    cta: { ...CTA, h2: "El 50/30/20 de tu casa, calculado solo" },
    tituloPreguntas: "Preguntas sobre la regla 50/30/20",
    preguntas: [
      { p: "¿Quién inventó la regla 50/30/20?", r: "La popularizó la senadora estadounidense Elizabeth Warren en su libro All Your Worth (2005), escrito con su hija Amelia Warren Tyagi." },
      { p: "¿La regla 50/30/20 se aplica al salario bruto o al neto?", r: "Al neto: lo que llega a la cuenta después de descuentos. Si eres independiente, después de apartar salud, pensión e impuestos." },
      { p: "¿Las deudas van en el 50 % o en el 20 %?", r: "El pago mínimo obligatorio va en necesidades. Lo que abonas de más para salir antes va en el 20 %." },
      { p: "¿Qué hago si tengo ingresos variables?", r: "Haz el presupuesto con el mes más bajo de los últimos seis. Lo que entre de más en los meses buenos, mándalo completo al ahorro." },
    ],
    relacionadas: ["/gastos-hormiga", "/fondo-de-emergencia", "/calculadora-salario-neto", "/como-salir-de-deudas", "/plantillas-de-ahorro", "/lista-de-mercado"],
    fuentes: [],
    actualizado: ACTUALIZADO,
    aviso: "Es una guía general para organizar el dinero del hogar, no una asesoría financiera.",
  },

  fondo: {
    ruta: "/fondo-de-emergencia",
    nombre: "Fondo de emergencia",
    resumen: "Cuánto necesitas para imprevistos y en cuánto tiempo llegas.",
    titulo: "Fondo de emergencia: calcula cuánto necesitas",
    descripcion: "Calcula tu fondo de emergencia: de 3 a 6 meses de gastos esenciales según tus ingresos. Cuánto te falta, en cuánto tiempo llegas y dónde guardarlo.",
    chip: "De 3 a 6 meses de gastos",
    h1: ["¿Cuánto debe tener tu ", "fondo de emergencia", "?"],
    entrada: `Es la plata que te salva cuando se acaba el trabajo, se daña la nevera o hay que pagar una urgencia, sin endeudarte. Con gastos esenciales de ${pesos(2_500_000)} y un empleo estable, la meta es ${pesos(fondo.meta)}.`,
    verbo: "Calcular mi fondo",
    herramienta: "fondo",
    bloques: [
      {
        id: "cuanto",
        antetitulo: "Cuánto",
        h2: "¿3 o 6 meses de gastos?",
        tabla: {
          columnas: ["Situación del hogar", "Meses recomendados"],
          filas: [
            ["Dos ingresos o contrato laboral estable", "3 meses"],
            ["Independiente, comisiones o ingresos variables", "6 meses"],
            ["Un solo ingreso con personas a cargo", "6 meses"],
          ],
        },
        pie: "Cuenta solo los gastos esenciales: los que pagarías aunque te quedaras sin trabajo.",
      },
      {
        antetitulo: "Cómo juntarlo",
        h2: "Paso a paso, sin que duela tanto",
        pasos: [
          ["Primera meta: un mes", "Un mes de gastos ya te saca de usar la tarjeta para cualquier imprevisto pequeño."],
          ["Automatízalo", "Programa una transferencia el día que te pagan, aunque sea pequeña."],
          ["Usa la plata extra", "Prima, intereses de cesantías, devoluciones o bonos pueden adelantarte meses."],
          ["Repón lo que uses", "Si sacas, vuelve a llenarlo antes de retomar otras metas."],
        ],
      },
      {
        antetitulo: "Dónde guardarlo",
        h2: "Disponible, separado y con algo de rendimiento",
        parrafos: [
          "En una cuenta de ahorros o bolsillo aparte, que puedas sacar en un día y que no uses para pagar con tarjeta. Una cuenta de alto rendimiento es ideal: no pierde tanto con la inflación y no te amarra la plata.",
          "No en un CDT completo (no lo puedes sacar antes), ni en acciones o criptomonedas (pueden valer menos justo cuando lo necesitas), ni en efectivo en la casa.",
        ],
      },
    ],
    cta: { ...CTA, h2: "Tu fondo, como una meta que se llena sola" },
    tituloPreguntas: "Preguntas sobre el fondo de emergencia",
    preguntas: [
      { p: "¿Qué es un fondo de emergencia?", r: "Un ahorro solo para imprevistos: quedarte sin trabajo, una enfermedad, un daño en la casa o el carro. No es para vacaciones ni compras planeadas." },
      { p: "¿Pago deudas o hago el fondo primero?", r: "Primero un mes de gastos de fondo; después ataca las deudas más caras (tarjeta de crédito), y cuando salgas de ellas, completa los 3 a 6 meses." },
      { p: "¿Las cesantías sirven como fondo de emergencia?", r: "Ayudan, porque si pierdes el trabajo las puedes retirar. Pero mientras tengas empleo solo se sacan para vivienda o educación, así que no reemplazan el fondo." },
      { p: "¿Cuánto debo ahorrar al mes para el fondo?", r: `Lo que puedas sostener: con ${pesos(300_000)} al mes, un fondo de ${pesos(fondo.meta)} se completa en ${fondo.mesesParaLlegar} meses. Si es mucho tiempo, sube el aporte con la plata extra del año.` },
    ],
    relacionadas: ["/regla-50-30-20", "/plantillas-de-ahorro", "/simulador-cdt", "/como-salir-de-deudas", "/gastos-hormiga", "/calculadora-interes-compuesto"],
    fuentes: [F.fogafin],
    actualizado: ACTUALIZADO,
    aviso: "Es una guía general para organizar el dinero del hogar, no una asesoría financiera.",
  },

  hormiga: {
    ruta: "/gastos-hormiga",
    nombre: "Gastos hormiga",
    resumen: "Cuánto se te va al año en tintos, domicilios y compras pequeñas.",
    titulo: "Gastos hormiga: calcula cuánto se te va al año",
    descripcion: "Calcula tus gastos hormiga: tintos, mecato, domicilios, taxis y suscripciones. Mira cuánto suman al mes y al año, y cómo recortarlos sin dejar de darte gustos.",
    chip: "Lo pequeño que suma mucho",
    h1: ["Gastos hormiga: ", "lo que no ves", " en tu bolsillo"],
    entrada: `Un tinto, un mecato, un domicilio, un taxi por pereza… ninguno parece importante, pero ${pesos(60_000)} a la semana y ${pesos(30_000)} de suscripciones suman ${pesos(hormiga.anio)} al año. Haz tu cuenta.`,
    verbo: "Calcular mis hormigas",
    herramienta: "hormiga",
    bloques: [
      {
        id: "que-son",
        antetitulo: "Qué son",
        h2: "Gastos pequeños, frecuentes y casi invisibles",
        parrafos: [
          "Un gasto hormiga es una compra de poco valor que se repite muchas veces y que no planeaste: el tinto de la mañana, el paquete de galletas en la tienda, el domicilio del domingo, la comisión del cajero de otro banco, la app que pagas y no usas.",
          "El problema no es el gasto en sí, sino que no lo ves: como cada uno es pequeño, no aparece en el presupuesto, y a fin de mes la plata «se fue» sin saber en qué.",
        ],
      },
      {
        antetitulo: "Cómo recortarlos",
        h2: "Seis ideas que funcionan",
        lista: [
          ["Anota todo una semana", "Hasta el último tinto. Es la forma más rápida de ver dónde están las hormigas."],
          ["Elige tus favoritos", "Quédate con los dos o tres gustos que más disfrutas y recorta el resto."],
          ["Lleva el tinto o la lonchera", "Un termo de café hecho en la casa cuesta una fracción del de la calle."],
          ["Revisa las suscripciones", "Cancela las que no usaste el último mes; puedes volver cuando quieras."],
          ["Usa el cajero de tu banco", "Las comisiones de otras redes y el 4×1000 también son hormigas."],
          ["Ponle presupuesto", "Un monto fijo para gustos pequeños a la semana. Cuando se acaba, se acaba."],
        ],
      },
    ],
    cta: { ...CTA, h2: "My House te muestra tus hormigas", texto: "Cuando registras tus gastos en My House, la app encuentra sola las compras pequeñas que se repiten y te dice cuánto suman al año. Gratis y sin conectar tu banco." },
    tituloPreguntas: "Preguntas sobre gastos hormiga",
    preguntas: [
      { p: "¿Qué es un gasto hormiga?", r: "Una compra pequeña y frecuente que no está en el presupuesto: tintos, mecato, domicilios, taxis, suscripciones, comisiones. Sola no pesa; sumada en el año, mucho." },
      { p: "¿Cuánto se gasta en gastos hormiga en Colombia?", r: "Depende de cada hogar. Haz la prueba con la calculadora: con apenas un tinto, un mecato y un domicilio a la semana, la cuenta suele pasar del millón de pesos al año." },
      { p: "¿Cómo identifico mis gastos hormiga?", r: "Anota todos tus gastos durante una semana o revisa los movimientos de tu cuenta del último mes y marca lo menor a $25.000 que se repite. My House lo hace solo con lo que registras." },
      { p: "¿Tengo que eliminar todos los gastos hormiga?", r: "No. Darse gustos está bien si están planeados. La idea es elegirlos, no que se coman el ahorro sin que lo notes." },
    ],
    relacionadas: ["/regla-50-30-20", "/plantillas-de-ahorro", "/calculadora-interes-compuesto", "/fondo-de-emergencia", "/lista-de-mercado", "/calculadora-4x1000"],
    fuentes: [],
    actualizado: ACTUALIZADO,
    aviso: "La proyección a 5 años supone una tasa fija del 9 % E.A., solo como referencia.",
  },

  deudas: {
    ruta: "/como-salir-de-deudas",
    nombre: "Cómo salir de deudas",
    resumen: "Plan de pago con bola de nieve o avalancha: cuándo terminas.",
    titulo: "Cómo salir de deudas: plan bola de nieve o avalancha",
    descripcion: "Arma tu plan para salir de deudas: escribe tus créditos y tarjetas, y compara el método bola de nieve con el avalancha. Cuándo terminas y cuánto pagas en intereses.",
    chip: "Bola de nieve o avalancha",
    h1: ["Cómo salir de deudas: ", "tu plan", ", mes a mes"],
    entrada: `Escribe tus deudas y lo que puedes pagar de más cada mes. El plan te dice en qué orden pagarlas y cuándo quedas libre. En el ejemplo, ${pesos(200_000)} extra al mes ponen todo en cero en ${ava.meses} meses.`,
    verbo: "Armar mi plan",
    herramienta: "deudas",
    bloques: [
      {
        id: "metodos",
        antetitulo: "Dos métodos",
        h2: "Bola de nieve o avalancha",
        lista: [
          ["Bola de nieve", "Pagas los mínimos de todas y lo extra va a la deuda más pequeña. Cuando la terminas, su cuota se suma a la siguiente. Ves resultados rápido y eso da ánimo para seguir."],
          ["Avalancha", "Lo extra va a la deuda con la tasa más alta. Matemáticamente es la que menos intereses paga, pero la primera victoria puede tardar más."],
          ["¿Cuál elegir?", "La que vayas a sostener. Si necesitas motivación, bola de nieve; si eres constante y quieres ahorrar al máximo, avalancha. Las dos funcionan si no adquieres deudas nuevas."],
        ],
      },
      {
        antetitulo: "Ejemplo",
        h2: "Tres deudas, dos caminos",
        tabla: {
          columnas: ["Plan", "Tiempo", "Intereses"],
          filas: [
            ["Solo los mínimos", soloMinimos ? `${soloMinimos.meses} meses` : "No termina", soloMinimos ? pesos(soloMinimos.intereses) : "—"],
            [`Bola de nieve + ${pesos(200_000)}`, `${bola.meses} meses`, pesos(bola.intereses)],
            [`Avalancha + ${pesos(200_000)}`, `${ava.meses} meses`, pesos(ava.intereses)],
          ],
        },
        pie: `Tarjeta de ${pesos(4_500_000)} al 30 % E.A., libre inversión de ${pesos(8_000_000)} al 22 % y préstamo familiar de ${pesos(1_200_000)} sin intereses.`,
      },
      {
        antetitulo: "Para que funcione",
        h2: "Lo que más ayuda",
        pasos: [
          ["Deja de sumar deuda", "Guarda la tarjeta mientras sales. Sin esto, ningún método funciona."],
          ["Un pequeño fondo primero", "Un mes de gastos ahorrado evita que el próximo imprevisto vuelva a la tarjeta."],
          ["Negocia la tasa", "Pide a tu banco una compra de cartera o un refinanciamiento a menor tasa. Muchas entidades lo ofrecen si estás al día."],
          ["Usa la plata extra", "Prima, intereses de cesantías y devoluciones, directo a la deuda del turno."],
          ["Si ya no puedes pagar", "Habla con la entidad antes de entrar en mora. Si tienes varias deudas vencidas, existe la insolvencia de persona natural no comerciante en centros de conciliación."],
        ],
      },
    ],
    cta: { ...CTA, h2: "Lleva cada deuda y mira cuánto falta", texto: "En My House registras tus deudas y cada abono, y ves cuánto llevas pagado, cuánto falta y qué pagos vienen este mes junto con los gastos de la casa. Gratis y sin conectar tu banco." },
    tituloPreguntas: "Preguntas sobre deudas",
    preguntas: [
      { p: "¿Qué deuda pago primero?", r: "Por intereses, la de tasa más alta (casi siempre la tarjeta de crédito). Por motivación, la más pequeña. Lo importante es pagar siempre los mínimos de todas." },
      { p: "¿Conviene una compra de cartera?", r: "Sí, si la nueva tasa es claramente más baja, no alargas mucho el plazo y no vuelves a usar la tarjeta que pagaste." },
      { p: "¿Qué pasa si solo pago el mínimo de la tarjeta?", r: "La deuda baja muy despacio porque casi todo el mínimo se va en intereses. Además, si sigues comprando, puede no bajar nunca." },
      { p: "¿Cuánto de mi ingreso puede ir a deudas?", r: "Una referencia sana es que todas las cuotas no pasen del 30 % de lo que entra al mes. Por encima de 40 %, cualquier imprevisto te descuadra." },
      { p: "¿Me sacan de Datacrédito si pago?", r: "Al pagar, el reporte negativo se mantiene un tiempo (el doble de lo que duró la mora, máximo 4 años) y luego desaparece. Pagar siempre mejora tu historial desde ese momento." },
    ],
    relacionadas: ["/simulador-de-credito", "/fondo-de-emergencia", "/regla-50-30-20", "/gastos-hormiga", "/intereses-de-cesantias", "/calculadora-de-prima"],
    fuentes: [F.superfinanciera, F.ley1555],
    actualizado: ACTUALIZADO,
    aviso: "Es una simulación con tasas fijas y sin cargos adicionales; no reemplaza una asesoría con tu entidad.",
  },

  mercado: {
    ruta: "/lista-de-mercado",
    nombre: "Lista de mercado",
    resumen: "Lista para imprimir con cantidades y precios para no pasarte.",
    titulo: "Lista de mercado para imprimir gratis (PDF)",
    descripcion: "Arma tu lista de mercado en un minuto: marca lo que necesitas, escribe cantidades y precios, e imprímela o guárdala en PDF. Con ideas para gastar menos en el súper.",
    chip: "Gratis · Para imprimir o en el celular",
    h1: ["Lista de mercado ", "para imprimir", ""],
    entrada: "Marca lo que necesitas de cada sección, escribe la cantidad y, si quieres, el precio para saber cuánto llevar. Imprímela o guárdala en PDF; al imprimir solo salen los productos marcados.",
    verbo: "Armar mi lista",
    herramienta: "mercado",
    bloques: [
      {
        id: "consejos",
        antetitulo: "Gastar menos",
        h2: "Siete trucos para que el mercado alcance",
        lista: [
          ["Revisa la nevera y la alacena antes", "La mitad de lo que se bota se compró repetido."],
          ["Planea el menú de la semana", "Con el menú, la lista sale sola y no compras «por si acaso»."],
          ["Lleva la lista y un tope", "Escribe los precios aproximados y lleva solo esa plata en efectivo o en una cuenta aparte."],
          ["Compra en la plaza lo fresco", "Frutas y verduras suelen salir más baratas en la plaza de mercado o en fruver que en el súper."],
          ["Mira el precio por kilo", "Las presentaciones grandes no siempre son más baratas; el precio por unidad está en la etiqueta."],
          ["Marcas propias", "Para granos, aseo y básicos, las marcas del almacén suelen ser iguales y más baratas."],
          ["No vayas con hambre", "Ni con los niños cansados: es cuando caen los antojos."],
        ],
      },
      {
        antetitulo: "Cada cuánto",
        h2: "¿Mercado semanal, quincenal o mensual?",
        parrafos: [
          "El mensual en un almacén grande sirve para granos, aseo y lo que no se daña. Lo fresco (frutas, verduras, carnes, pan) rinde más comprado cada semana, porque se bota menos.",
          "Si cobras por quincena, dividir el mercado en dos ayuda a que cada quincena cubra sus gastos y no llegues corto al final del mes.",
        ],
      },
    ],
    cta: { ...CTA, h2: "¿Cuánto se va de verdad en mercado?", texto: "En My House registras el mercado con una foto de la factura y ves cada mes cuánto gasta tu casa en comida, frente a lo que habías planeado. Gratis y sin conectar tu banco." },
    tituloPreguntas: "Preguntas sobre la lista de mercado",
    preguntas: [
      { p: "¿Qué debe tener una lista de mercado básica?", r: "Granos (arroz, fríjol, lenteja), harinas y pasta, aceite, panela o azúcar, huevos, proteína (pollo, carne o atún), frutas, verduras, lácteos y lo de aseo de la casa y personal. La lista ya trae los más comunes por sección." },
      { p: "¿Cómo hago un presupuesto para el mercado?", r: "Suma lo que gastaste en mercado los últimos dos o tres meses y saca el promedio. Ese es tu punto de partida; escribe los precios en la lista y ajusta hasta que quepa." },
      { p: "¿Puedo usar la lista en el celular?", r: "Sí. Guárdala en PDF o usa esta página directamente en el súper: lo que marcas se queda en la pantalla mientras no la cierres." },
      { p: "¿Se guarda lo que marco?", r: "No. Todo pasa en tu navegador y se borra al cerrar la página. Si la quieres conservar, guárdala en PDF." },
    ],
    relacionadas: ["/gastos-hormiga", "/regla-50-30-20", "/plantillas-de-ahorro", "/fondo-de-emergencia", "/calculadora-salario-neto", "/como-salir-de-deudas"],
    fuentes: [],
    actualizado: ACTUALIZADO,
    aviso: "Lista de referencia; agrega o quita lo que tu familia necesite.",
  },
} satisfies Record<string, Contenido>;
