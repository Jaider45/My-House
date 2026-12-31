import { formatearCOP as cop, formatearMiles } from "@/lib/dinero";
import { urlSitio } from "@/lib/dominios";
import { CalculadoraRenta } from "../_comun/calculadora";
import { PanelRenta } from "../_comun/maquetas";
import {
  Antetitulo, Check, DatosEstructurados, Encabezado, ENTRADA, H1, H2, H3, metadatosLanding, PARRAFO, Pie, Preguntas, REGISTRO,
  Seccion, Tarjeta, Telefono, Ventana, boton, datosPreguntas,
} from "../_comun/piezas";
import { obtenerPrecios } from "../_comun/precios";

/**
 * Landing «¿Me toca declarar renta?» (diseño «LandingRenta», decisión 60), en myhousecol.co/declarar-renta.
 * Topes en UVT como en `tax_params` (migración catalogo_tributario); los pesos se calculan, nunca se escriben fijos.
 */

const UVT = { 2025: 49_799, 2026: 52_374 } as const;
/** Año gravable que muestran los topes y año en que se declara (agosto a octubre del siguiente). */
const ANIO = 2026;
const DECLARA = ANIO + 1;
const TOPES_UVT = [
  { clave: "patrimonio_bruto", nombre: "Patrimonio bruto al 31 de diciembre", uvt: 4500 },
  { clave: "ingresos_brutos", nombre: "Ingresos brutos del año", uvt: 1400 },
  { clave: "consumos_tarjeta", nombre: "Consumos con tarjeta de crédito", uvt: 1400 },
  { clave: "compras_consumos", nombre: "Compras y consumos totales", uvt: 1400 },
  { clave: "consignaciones", nombre: "Consignaciones, depósitos e inversiones", uvt: 1400 },
];
const pesos = (uvt: number, anio: keyof typeof UVT) => uvt * UVT[anio];

const TITULO = `¿Debo declarar renta en ${DECLARA}? Topes y calculadora · My House`;
const DESCRIPCION = `Calcula gratis si te toca declarar renta en ${DECLARA}: los 5 topes del año gravable ${ANIO} en pesos, con la UVT de ${cop(UVT[ANIO])}, persona por persona.`;

export const metadata = metadatosLanding("/declarar-renta", TITULO, DESCRIPCION, "renta");

const PREGUNTAS = [
  { p: "¿Qué topes obligan a declarar renta en Colombia?", r: `Basta superar uno: patrimonio bruto de 4.500 UVT al 31 de diciembre, o ingresos brutos, consumos con tarjeta de crédito, compras y consumos totales, o consignaciones de 1.400 UVT en el año. Con la UVT de ${ANIO} (${cop(UVT[ANIO])}) son ${cop(pesos(4500, ANIO))} y ${cop(pesos(1400, ANIO))}.` },
  { p: `¿Cuánto debo ganar para declarar renta en ${DECLARA}?`, r: `Si tus ingresos brutos de ${ANIO} suman ${cop(pesos(1400, ANIO))} o más (1.400 UVT), unos ${cop(Math.round(pesos(1400, ANIO) / 12))} al mes, estás obligado. Pero no es el único tope: también cuentan el patrimonio, la tarjeta de crédito, las compras y las consignaciones.` },
  { p: `¿Cuándo se declara la renta de ${ANIO}?`, r: `Entre agosto y octubre de ${DECLARA}, según los dos últimos dígitos de tu cédula. La DIAN publica las fechas exactas en el calendario tributario; My House te recuerda la tuya 60, 30 y 7 días antes.` },
  { p: "¿My House presenta la declaración por mí?", r: "No. Te dice si estás obligado, ordena los totales por etiqueta tributaria y guarda los soportes, para que tú o tu contador la presenten." },
  { p: "¿Sirve si declaramos los dos?", r: "Sí. En Colombia la declaración es individual, así que la app mide ingresos, consumos y patrimonio por persona." },
  { p: "¿Qué pasa si cambian las normas o la UVT?", r: "Los topes se guardan en UVT por año. Cuando la DIAN publica la UVT nueva, se actualiza un solo valor y los cálculos se rehacen solos." },
  { p: `¿Puedo reconstruir ${ANIO} si empiezo ahora?`, r: "Sí. Importa los extractos del año en CSV o PDF: el asistente categoriza los movimientos y pone la etiqueta tributaria de cada categoría." },
];

export default async function LandingRenta() {
  const precios = await obtenerPrecios();
  const calculadora = [
    { clave: "ing", nombre: "Ingresos brutos del año", tope: pesos(1400, ANIO), max: 150_000_000, inicial: 64_000_000 },
    { clave: "tc", nombre: "Consumos con tarjeta de crédito", tope: pesos(1400, ANIO), max: 150_000_000, inicial: 31_000_000 },
    { clave: "pat", nombre: "Patrimonio bruto al 31 de diciembre", tope: pesos(4500, ANIO), max: 400_000_000, inicial: 140_000_000 },
  ];

  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <DatosEstructurados datos={datosPreguntas(PREGUNTAS)} />

      <main>
        {/* 1 · Hero */}
        <section className="overflow-hidden bg-monte text-arena">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <Encabezado
              oscuro
              enlaces={[
                { href: "#calculadora", texto: "¿Me toca declarar?" },
                { href: "#contador", texto: "Para contadores" },
              ]}
              cta={{ href: REGISTRO, texto: "Vigilar mis topes" }}
            />
            <div className="grid items-center gap-10 pt-6 pb-14 md:grid-cols-2 md:gap-14 md:pt-14 md:pb-24">
              <div className="flex flex-col gap-6">
                <span className="inline-flex h-8 items-center self-start rounded-full border border-[#2c5a4d] bg-[#1b4a3e] px-3.5 text-sm font-semibold">Declaración de renta {DECLARA} · personas naturales</span>
                <h1 className={H1}>
                  Llega a agosto de {DECLARA} con la renta <span className="text-teja">lista</span>, no con la carpeta vacía.
                </h1>
                <p className={`${ENTRADA} text-sobre-monte`}>Cada gasto que registras en My House lleva su etiqueta tributaria. Al final del año, los totales, los topes y los soportes ya están ordenados para tu contador.</p>
                <div className="flex flex-wrap gap-3">
                  <a href="#calculadora" className={boton("teja")}>
                    Ver si me toca declarar
                  </a>
                  <a href={REGISTRO} className={boton("fantasma-claro")}>
                    Crear mi hogar
                  </a>
                </div>
                <div className="flex flex-wrap gap-7 pt-2">
                  <div>
                    <div className="text-[32px] leading-none font-bold">5</div>
                    <span className="text-sm text-sobre-monte">topes vigilados cada mes</span>
                  </div>
                  <div>
                    <div className="text-[32px] leading-none font-bold tabular-nums">{cop(UVT[ANIO])}</div>
                    <span className="text-sm text-sobre-monte">UVT {ANIO} usada en el cálculo</span>
                  </div>
                </div>
              </div>
              <div className="hidden justify-self-end md:block">
                <Ventana titulo="My House · Renta DIAN" className="w-[520px]">
                  <PanelRenta />
                </Ventana>
              </div>
              <div className="flex justify-center md:hidden">
                <Telefono>
                  <PanelRenta compacto />
                </Telefono>
              </div>
            </div>
          </div>
        </section>

        {/* 2 · Calculadora */}
        <Seccion fondo="arena" id="calculadora">
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-5">
              <Antetitulo>¿Me toca declarar?</Antetitulo>
              <h2 className={H2}>Basta superar un tope para estar obligado</h2>
              <p className={`${ENTRADA} text-cuerpo`}>Mueve las barras con tus cifras de {ANIO}, el año que declaras en {DECLARA}. My House hace este cálculo solo, cada mes, con lo que registras.</p>
              <p className={`${PARRAFO} text-cuerpo`}>
                Topes del año gravable {ANIO} con UVT de {cop(UVT[ANIO])}. La declaración es individual: cada persona del hogar se mide por separado. Es una orientación; tu contador tiene la última palabra.
              </p>
            </div>
            <CalculadoraRenta anio={ANIO} topes={calculadora} cta={{ href: REGISTRO, texto: "Vigilar mis topes todo el año" }} />
          </div>
        </Seccion>

        {/* 3 · Topes */}
        <Seccion fondo="blanca">
          <div className="flex flex-col gap-8">
            <div className="max-w-[760px]">
              <Antetitulo>Los 5 topes</Antetitulo>
              <h2 className={H2}>Guardados en UVT, actualizados con un solo valor</h2>
            </div>
            <div className="relative overflow-x-auto rounded-2xl border border-borde">
              <table className="w-full border-collapse bg-elevada text-[13px] md:text-[15px]">
                <thead>
                  <tr className="text-left text-[13px] tracking-[0.06em] text-cuerpo uppercase">
                    <th scope="col" className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">Tope</th>
                    <th scope="col" className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">UVT</th>
                    <th scope="col" className="hidden border-b border-divisor px-[18px] py-4 md:table-cell">Año gravable 2025</th>
                    <th scope="col" className="border-b border-divisor bg-seleccion px-2.5 py-3 md:px-[18px] md:py-4">Año gravable {ANIO}</th>
                  </tr>
                </thead>
                <tbody>
                  {TOPES_UVT.map((t) => (
                    <tr key={t.clave}>
                      <th scope="row" className="border-b border-divisor px-2.5 py-3 text-left font-normal md:px-[18px] md:py-4">{t.nombre}</th>
                      <td className="border-b border-divisor px-2.5 py-3 tabular-nums md:px-[18px] md:py-4">{formatearMiles(t.uvt)}</td>
                      <td className="hidden border-b border-divisor px-[18px] py-4 tabular-nums md:table-cell">{cop(pesos(t.uvt, 2025))}</td>
                      <td className="border-b border-divisor bg-seleccion px-2.5 py-3 font-bold tabular-nums md:px-[18px] md:py-4">{cop(pesos(t.uvt, ANIO))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-cuerpo">
              UVT 2025: {cop(UVT[2025])}. UVT {ANIO}: {cop(UVT[ANIO])}. Cuando la DIAN publique la UVT nueva, la app recalcula todos los topes.
            </p>
          </div>
        </Seccion>

        {/* 4 · Línea de tiempo */}
        <Seccion>
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-5">
              <Antetitulo>Tu año, sin carreras</Antetitulo>
              <h2 className={H2}>Del gasto de hoy a la declaración de agosto de {DECLARA}</h2>
              <p className={`${ENTRADA} text-cuerpo`}>La renta no se prepara en agosto: se arma sola, movimiento por movimiento, durante todo el año.</p>
            </div>
            <ol className="flex flex-col">
              {[
                ["Todo el año", "Cada movimiento con su etiqueta", "Medicina prepagada, dependientes, aportes a pensión, intereses de vivienda. La etiqueta sale de la categoría y el asistente la propone cuando lee una factura."],
                ["Cada mes", "Semáforo de topes", "Bajo el tope, cerca u obligado, por persona. Te escribimos por correo cuando alcanzas uno."],
                ["Enero", "Saldos al 31 de diciembre", "Los saldos de tus cuentas y deudas para estimar el patrimonio bruto."],
                ["Marzo", "Certificados a la carpeta", "Ingresos y retenciones, certificados bancarios y de pensión. Los subes como soporte o se los mandas al asistente."],
                ["Agosto", "Tu fecha, sin sorpresas", "Con los dos últimos dígitos de tu cédula, la app te recuerda por correo 60, 30 y 7 días antes de tu plazo."],
              ].map(([t, h, p], i, arr) => (
                <li key={t} className={`grid grid-cols-[64px_22px_minmax(0,1fr)] items-start gap-2.5 md:grid-cols-[96px_28px_minmax(0,1fr)] md:gap-4 ${i < arr.length - 1 ? "pb-9" : ""}`}>
                  <span className="pt-0.5 text-right text-[15px] font-bold">{t}</span>
                  <span className={`size-[22px] rounded-full border-4 border-arena md:size-7 md:border-[5px] ${i === arr.length - 1 ? "bg-teja shadow-[0_0_0_1px_var(--color-teja)]" : "bg-monte shadow-[0_0_0_1px_var(--color-monte)]"}`} aria-hidden="true" />
                  <div>
                    <h3 className={H3}>{h}</h3>
                    <p className={`${PARRAFO} text-cuerpo`}>{p}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Seccion>

        {/* 5 · Contador */}
        <Seccion fondo="oscura" id="contador">
          <div className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-5">
              <Antetitulo claro>Para tu contador</Antetitulo>
              <h2 className={H2}>Invítalo con acceso de solo lectura</h2>
              <p className={`${ENTRADA} text-sobre-monte`}>Ve movimientos, topes y soportes del año sin pedirte nada por WhatsApp. No puede editar ni ver la configuración del hogar.</p>
              <Check oscuro>Totales por etiqueta tributaria</Check>
              <Check oscuro>Semáforo de topes por persona del hogar</Check>
              <Check oscuro>Quitas el acceso cuando quieras</Check>
            </div>
            <Tarjeta oscura className="gap-4! md:p-8!">
              <b className="text-xl">Tu contador entra gratis</b>
              <p className="text-base leading-[25px] text-sobre-monte">Viene con el plan Familia: lo invitas como una persona más del hogar y él no paga nada. Tú le entregas el reporte anual listo, sin carpetas ni capturas.</p>
              <div>
                <span className="text-4xl font-bold tabular-nums">{cop(precios.familia)}</span> <span className="text-sobre-monte">/ mes, o {cop(precios.familiaAnual)} al año</span>
              </div>
              <a href={REGISTRO} className={boton("claro")}>
                Probar Familia gratis
              </a>
            </Tarjeta>
          </div>
        </Seccion>

        {/* 6 · Preguntas */}
        <Seccion>
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-4">
              <Antetitulo>Preguntas frecuentes</Antetitulo>
              <h2 className={H2}>Claro antes de empezar</h2>
              <p className={`${PARRAFO} text-cuerpo`}>My House organiza y estima con lo que registras. No reemplaza la asesoría de un contador.</p>
            </div>
            <Preguntas lista={PREGUNTAS} />
          </div>
        </Seccion>

        {/* 7 · Cierre */}
        <Seccion fondo="arena">
          <div className="flex flex-col items-center gap-6 text-center">
            <h2 className={`${H2} max-w-[820px]`}>La renta que declaras en {DECLARA} se arma desde hoy.</h2>
            <p className={`${ENTRADA} max-w-[600px] text-cuerpo`}>Crea tu hogar, registra tus movimientos y deja que la carpeta se llene sola hasta agosto.</p>
            <div className="flex w-full flex-wrap justify-center gap-3">
              <a href={REGISTRO} className={boton("primario")}>
                Crear mi hogar gratis
              </a>
              <a href={urlSitio("/")} className={boton("fantasma")}>
                Conocer My House
              </a>
            </div>
          </div>
        </Seccion>
      </main>
      <Pie />
    </div>
  );
}
