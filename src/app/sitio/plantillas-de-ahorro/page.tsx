import Image from "next/image";
import { urlSitio } from "@/lib/dominios";
import { casillas, cuota, LISTAS, METAS, nombreArchivo, pesos, type OpcionesPlantilla } from "@/lib/plantilla-ahorro";
import { GeneradorAhorro } from "../_comun/generador-ahorro";
import {
  Antetitulo, DatosEstructurados, Encabezado, ENTRADA, H1, H2, H3, metadatosLanding, PARRAFO, Pie, Preguntas, REGISTRO, Seccion,
  boton, datosPreguntas,
} from "../_comun/piezas";

/**
 * Landing «Plantillas de ahorro» (decisión 60), en myhousecol.co/plantillas-de-ahorro. Herramienta antes que texto:
 * el generador arriba y las plantillas listas (public/plantillas, `scripts/plantillas-ahorro.mjs`). La búsqueda sube
 * en enero; al cambiar de año, actualizar `ANIO`.
 */

const ANIO = 2027;
const TITULO = `Plantillas de ahorro ${ANIO} gratis para imprimir (PDF)`;
const DESCRIPCION = `Descarga gratis plantillas de ahorro de 1, 2, 5 y 10 millones para ${ANIO}. Elige meta y plazo, imprímela en PDF y marca cada casilla al ahorrar.`;

export const metadata = metadatosLanding("/plantillas-de-ahorro", TITULO, DESCRIPCION, "plantillas");

const millones = (n: number) => `${n / 1_000_000} ${n === 1_000_000 ? "millón" : "millones"}`;
const tituloLista = (o: OpcionesPlantilla) => `Plantilla para ahorrar ${millones(o.meta)} en ${o.meses} meses`;

const PREGUNTAS = [
  {
    p: "¿Cuánto debo ahorrar por quincena para juntar 5 millones?",
    r: `Unos ${pesos(cuota(5_000_000, 12, "quincenal"))} cada quincena si te das 12 meses, ${pesos(cuota(5_000_000, 6, "quincenal"))} en 6 meses o ${pesos(cuota(5_000_000, 3, "quincenal"))} en 3 meses. Con la plantilla de casillas no tienes que guardar siempre lo mismo: cada quincena coloreas las casillas que sumen lo que alcanzaste a apartar.`,
  },
  {
    p: "¿Cuánto de mi sueldo debería ahorrar?",
    r: "Una referencia común es entre el 10 % y el 20 % de lo que entra al mes. Si la cuota de tu meta pasa del 20 %, es mejor darte más plazo o bajar la meta que abandonar la plantilla a mitad de camino. En el generador escribes tu ingreso y te dice qué tan realista es.",
  },
  {
    p: "¿Cómo funciona una plantilla de ahorro de casillas?",
    r: "Cada casilla tiene un valor y todas juntas suman tu meta. Cuando guardas ese dinero, coloreas la casilla. Así ves cuánto llevas sin hacer cuentas, y la hoja te recuerda la meta cada vez que pasas por la nevera.",
  },
  {
    p: "¿Qué es mejor, montos variados o montos iguales?",
    r: "Los montos variados sirven si tus ingresos cambian: en una quincena apretada coloreas una casilla pequeña y en una buena, una grande. Los montos iguales sirven si tienes sueldo fijo, porque cada casilla es una quincena (o una semana, o un mes) y sabes enseguida si vas atrasado.",
  },
  {
    p: "¿Puedo usar la plantilla en el celular en vez de imprimirla?",
    r: "Sí. Guárdala en PDF y márcala con cualquier editor de PDF, o lleva la meta en My House: registras cada aporte y la app te dice cuánto llevas, cuánto falta y si vas a tiempo.",
  },
  {
    p: "¿Dónde guardo el dinero que voy ahorrando?",
    r: "Lejos de la cuenta con la que pagas el día a día, para no gastarlo sin darte cuenta: una cuenta o un bolsillo aparte en tu banco o billetera digital. Si la meta es a más de un año, vale la pena preguntar qué opciones con rendimiento te ofrece tu entidad.",
  },
  {
    p: "¿Las plantillas tienen algún costo?",
    r: "No. Las descargas e imprimes gratis y sin registrarte. Puedes compartirlas con tu familia.",
  },
];

const CONSEJOS = [
  ["Dale nombre y fecha a la meta", "«5 millones para la matrícula de agosto» se sostiene mucho mejor que «ahorrar más este año». Escríbelo en la línea «Para» de la hoja y pégala donde la veas todos los días."],
  ["Aparta el día que te pagan", "Si esperas a ver qué sobra a fin de mes, casi nunca sobra. Pasa el dinero de la casilla apenas te llega el sueldo, antes de hacer el mercado o pagar los domicilios."],
  ["Guárdalo fuera de la cuenta del gasto", "Una cuenta o un bolsillo aparte, que no uses para pagar con tarjeta, evita que el ahorro se vaya en compras pequeñas sin que lo notes."],
  ["Usa las casillas grandes con la plata extra", "La prima de junio y diciembre, un bono o una venta pueden llenar de una vez las casillas más grandes y adelantarte varias semanas."],
  ["Si una quincena no alcanza, colorea una pequeña", "Lo que hace perder la meta no es una quincena floja, sino dejar la hoja guardada. Con los montos variados siempre hay una casilla que sí puedes llenar."],
];

export default function LandingPlantillas() {
  const tabla = METAS.map((m) => ({
    meta: m,
    q3: cuota(m, 3, "quincenal"),
    q6: cuota(m, 6, "quincenal"),
    s12: cuota(m, 12, "semanal"),
    q12: cuota(m, 12, "quincenal"),
    m12: cuota(m, 12, "mensual"),
  }));

  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <DatosEstructurados datos={datosPreguntas(PREGUNTAS)} />

      <main>
        {/* 1 · Hero + generador */}
        <section className="bg-arena print:bg-white">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <div className="print:hidden">
              <Encabezado
                enlaces={[
                  { href: "#generador", texto: "Crear mi plantilla" },
                  { href: "#listas", texto: "Plantillas listas" },
                  { href: "#tabla", texto: "Tabla de ahorro" },
                ]}
                cta={{ href: REGISTRO, texto: "Probar My House" }}
              />
              <div className="flex max-w-[820px] flex-col gap-5 pt-6 pb-10 md:pt-12 md:pb-14">
                <span className="inline-flex h-8 items-center self-start rounded-full border border-borde bg-elevada px-3.5 text-sm font-semibold">Gratis · Para imprimir o guardar en PDF</span>
                <h1 className={H1}>
                  Plantillas de ahorro {ANIO} para <span className="text-teja">imprimir gratis</span>
                </h1>
                <p className={`${ENTRADA} text-cuerpo`}>
                  Elige cuánto quieres juntar y en cuánto tiempo, mira si cabe en lo que ganas y arma tu plantilla de casillas en un momento. Cada casilla que coloreas es plata que ya guardaste, y cuando las llenas todas, llegaste a la meta.
                </p>
              </div>
            </div>
            <div id="generador" className="scroll-mt-6 pb-14 md:pb-24">
              <GeneradorAhorro />
            </div>
          </div>
        </section>

        <div className="print:hidden">
          {/* 2 · Plantillas listas */}
          <Seccion fondo="blanca" id="listas">
            <div className="flex flex-col gap-8">
              <div className="max-w-[760px]">
                <Antetitulo>Plantillas listas</Antetitulo>
                <h2 className={H2}>Las metas más buscadas, listas para descargar</h2>
                <p className={`${ENTRADA} mt-4 text-cuerpo`}>Todas en tamaño A4, con montos variados y pensadas para ahorrar cada quincena. Descarga el PDF e imprímelo, o guarda la imagen en el celular.</p>
              </div>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {LISTAS.map((o) => {
                  const archivo = nombreArchivo(o.meta, o.meses);
                  const titulo = tituloLista(o);
                  return (
                    <li key={archivo} id={archivo} className="flex flex-col gap-4 rounded-[20px] border border-borde bg-pagina p-5">
                      <Image src={`/plantillas/${archivo}.png`} alt={`${titulo}: hoja con ${casillas(o).length} casillas para colorear`} width={840} height={1188} className="h-auto w-full rounded-xl border border-borde bg-white" sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 90vw" />
                      <div>
                        <h3 className={H3}>{titulo}</h3>
                        <p className={`${PARRAFO} mt-1 text-cuerpo`}>
                          Unos {pesos(cuota(o.meta, o.meses, o.frecuencia))} por quincena · {casillas(o).length} casillas
                        </p>
                      </div>
                      <div className="mt-auto flex flex-wrap gap-2">
                        <a href={`/plantillas/${archivo}.pdf`} download className={boton("primario", true)}>
                          Descargar PDF
                        </a>
                        <a href={`/plantillas/${archivo}.png`} download className={boton("fantasma", true)}>
                          Imagen
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="text-sm text-cuerpo">
                ¿Otra meta o la quieres semanal? <a href="#generador" className="font-semibold text-tinta underline">Arma la tuya con el generador</a>.
              </p>
            </div>
          </Seccion>

          {/* 3 · Tabla de ahorro */}
          <Seccion id="tabla">
            <div className="flex flex-col gap-8">
              <div className="max-w-[760px]">
                <Antetitulo>Tabla de ahorro</Antetitulo>
                <h2 className={H2}>¿Cuánto apartar para llegar a tu meta?</h2>
                <p className={`${ENTRADA} mt-4 text-cuerpo`}>Lo que toca guardar cada vez, redondeado a mil pesos. Un año tiene 52 semanas, 24 quincenas y 12 meses.</p>
              </div>
              <div className="relative overflow-x-auto rounded-2xl border border-borde">
                <table className="w-full border-collapse bg-elevada text-[13px] md:text-[15px]">
                  <thead>
                    <tr className="text-left text-[13px] tracking-[0.06em] text-cuerpo uppercase">
                      <th scope="col" className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">Meta</th>
                      <th scope="col" className="hidden border-b border-divisor px-[18px] py-4 md:table-cell">3 meses · quincena</th>
                      <th scope="col" className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">6 meses · quincena</th>
                      <th scope="col" className="hidden border-b border-divisor px-[18px] py-4 md:table-cell">12 meses · semana</th>
                      <th scope="col" className="border-b border-divisor bg-seleccion px-2.5 py-3 md:px-[18px] md:py-4">12 meses · quincena</th>
                      <th scope="col" className="hidden border-b border-divisor px-[18px] py-4 md:table-cell">12 meses · mes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tabla.map((f) => (
                      <tr key={f.meta}>
                        <th scope="row" className="border-b border-divisor px-2.5 py-3 text-left font-bold tabular-nums md:px-[18px] md:py-4">{pesos(f.meta)}</th>
                        <td className="hidden border-b border-divisor px-[18px] py-4 tabular-nums md:table-cell">{pesos(f.q3)}</td>
                        <td className="border-b border-divisor px-2.5 py-3 tabular-nums md:px-[18px] md:py-4">{pesos(f.q6)}</td>
                        <td className="hidden border-b border-divisor px-[18px] py-4 tabular-nums md:table-cell">{pesos(f.s12)}</td>
                        <td className="border-b border-divisor bg-seleccion px-2.5 py-3 font-bold tabular-nums md:px-[18px] md:py-4">{pesos(f.q12)}</td>
                        <td className="hidden border-b border-divisor px-[18px] py-4 tabular-nums md:table-cell">{pesos(f.m12)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Seccion>

          {/* 4 · Consejos */}
          <Seccion fondo="blanca">
            <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
              <div className="flex flex-col gap-5 md:sticky md:top-8">
                <Antetitulo>Que dure todo el año</Antetitulo>
                <h2 className={H2}>Cómo usar la plantilla sin abandonarla en febrero</h2>
                <p className={`${ENTRADA} text-cuerpo`}>En enero todos empiezan con ganas, y para marzo muchas hojas ya están olvidadas en un cajón. Estas cinco costumbres son las que más ayudan a terminarla.</p>
              </div>
              <ol className="flex flex-col gap-7">
                {CONSEJOS.map(([h, p], i) => (
                  <li key={h} className="grid grid-cols-[40px_minmax(0,1fr)] gap-4">
                    <span className="flex size-10 items-center justify-center rounded-full bg-monte text-lg font-bold text-arena" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className={H3}>{h}</h3>
                      <p className={`${PARRAFO} mt-1 text-cuerpo`}>{p}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </Seccion>

          {/* 5 · En familia */}
          <Seccion>
            <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
              <div className="flex flex-col gap-5">
                <Antetitulo>En familia o en pareja</Antetitulo>
                <h2 className={H2}>Una meta de la casa se cumple más fácil entre todos</h2>
              </div>
              <div className="flex flex-col gap-4">
                <p className={`${PARRAFO} text-cuerpo`}>
                  Cuando la meta es de todos, como las vacaciones de mitad de año, el fondo para imprevistos o la cuota inicial del apartamento, conviene que la hoja esté a la vista de todos. Pégala en la nevera y acuerden quién aporta cuánto: puede ser mitad y mitad, o en proporción a lo que gana cada uno.
                </p>
                <p className={`${PARRAFO} text-cuerpo`}>
                  Si hay niños en la casa, dejen que ellos coloreen las casillas. Ver cómo se llena la hoja les enseña, sin discursos, que las cosas grandes se pagan juntando poco a poco.
                </p>
                <p className={`${PARRAFO} text-cuerpo`}>
                  Y si cada uno ahorra en una cuenta distinta, usen colores diferentes en la misma plantilla: al final del mes se nota quién va adelante y nadie tiene que preguntar.
                </p>
              </div>
            </div>
          </Seccion>

          {/* 6 · My House */}
          <Seccion fondo="oscura">
            <div className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
              <div className="flex flex-col gap-5">
                <Antetitulo claro>Del papel al celular</Antetitulo>
                <h2 className={H2}>Lleva la meta junto a los gastos de la casa</h2>
              </div>
              <div className="flex flex-col gap-5">
                <p className={`${ENTRADA} text-sobre-monte`}>
                  En My House creas la meta, registras cada aporte y la app te dice cuánto llevas, cuánto te falta y cuánto apartar cada mes para llegar a tiempo. Como ahí también están los pagos fijos y el mercado, ves si el ahorro de este mes cabe antes de gastarlo.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a href={REGISTRO} className={boton("claro")}>
                    Crear mi hogar gratis
                  </a>
                  <a href={urlSitio("/")} className={boton("fantasma-claro")}>
                    Conocer My House
                  </a>
                </div>
              </div>
            </div>
          </Seccion>

          {/* 7 · Preguntas */}
          <Seccion fondo="blanca">
            <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
              <div className="flex flex-col gap-4">
                <Antetitulo>Preguntas frecuentes</Antetitulo>
                <h2 className={H2}>Antes de imprimir</h2>
              </div>
              <Preguntas lista={PREGUNTAS} />
            </div>
          </Seccion>

          {/* 8 · Cierre */}
          <Seccion fondo="arena">
            <div className="flex flex-col items-center gap-6 text-center">
              <h2 className={`${H2} max-w-[820px]`}>Que {ANIO} sea el año en que sí llegas a la meta.</h2>
              <p className={`${ENTRADA} max-w-[600px] text-cuerpo`}>Arma tu plantilla, pégala en la nevera y colorea la primera casilla hoy mismo.</p>
              <div className="flex w-full flex-wrap justify-center gap-3">
                <a href="#generador" className={boton("primario")}>
                  Crear mi plantilla
                </a>
                <a href={REGISTRO} className={boton("fantasma")}>
                  Llevarla en My House
                </a>
              </div>
            </div>
          </Seccion>
        </div>
      </main>
      <div className="print:hidden">
        <Pie />
      </div>
    </div>
  );
}
