import { formatearCOP as cop } from "@/lib/dinero";
import { urlSitio } from "@/lib/dominios";
import { Icono } from "@/components/marca";
import { ResumenMes, PanelDeudas, PanelMetas, PanelPagosFijos, PanelPresupuesto, Chip } from "./_comun/maquetas";
import {
  Antetitulo, Check, DatosEstructurados, Encabezado, ENTRADA, H1, H2, H3, IconoCaja, INGRESO, metadatosLanding, PARRAFO, Pie,
  Preguntas, REGISTRO, Seccion, Tarjeta, TarjetaEnlace, Telefono, Ventana, boton, datosPreguntas,
} from "./_comun/piezas";
import { HERRAMIENTAS, ICONOS_RUTA, OTRAS_PAGINAS } from "./_comun/herramientas/contenidos";
import { obtenerPrecios } from "./_comun/precios";
import { VistasApp } from "./_comun/vistas";

/**
 * Landing principal de myhousecol.co (diseño «LandingMinimo», decisión 60): el número mínimo del hogar.
 * Estática; los precios salen de `planes` con caché de una hora. Otras landings: /declarar-renta y /whatsapp.
 */

/** Las herramientas más buscadas, enlazadas desde la principal (ayudan a que Google las encuentre y valore). */
const HERRAMIENTAS_INICIO = [
  HERRAMIENTAS.liquidacion,
  HERRAMIENTAS.prima,
  HERRAMIENTAS.intereses,
  HERRAMIENTAS.credito,
  HERRAMIENTAS.presupuesto,
  ...OTRAS_PAGINAS.filter((p) => p.ruta === "/plantillas-de-ahorro"),
];

const TITULO = "App para el control de gastos del hogar, gratis · My House";
const DESCRIPCION =
  "Controla los gastos de la casa en familia: pagos fijos, metas y un solo número con lo mínimo que necesitan al mes. Gratis y sin conectar tu banco.";

export const metadata = metadatosLanding("/", TITULO, DESCRIPCION, "inicio");

const PREGUNTAS = [
  { p: "¿Tengo que conectar mi cuenta del banco?", r: "No. Registras a mano, con foto de la factura, por WhatsApp o importando el extracto de tu banco en CSV o PDF. My House nunca te pide claves bancarias." },
  { p: "¿Lo podemos usar los dos?", r: "Sí. Invitas a tu pareja y los dos registran y ven lo mismo. Con el plan Familia también le das acceso de solo lectura a tu contador, sin que él pague." },
  { p: "¿Qué es exactamente el número mínimo?", r: "La suma de tus pagos fijos, tus gastos variables esenciales y una cuota para imprevistos. Es lo que la casa necesita cada mes para no atrasarse." },
  { p: "¿Sirve si no declaro renta?", r: "Sí. El control de gastos, pagos y metas funciona igual. Y si algún tope de la DIAN se acerca, la app te lo muestra a tiempo." },
  { p: "¿Dónde quedan mis datos?", r: "Cada hogar solo ve lo suyo, con verificación en dos pasos opcional y tratamiento conforme a la Ley 1581 de 2012. Lo explicamos en la política de privacidad." },
];

export default async function LandingMinimo() {
  const precios = await obtenerPrecios();
  const organizacion = { "@type": "Organization", "@id": `${urlSitio("/")}#organizacion`, name: "My House", url: urlSitio("/"), logo: urlSitio("/iconos/icono-512.png"), areaServed: "CO" };
  const datos = {
    "@context": "https://schema.org",
    "@graph": [
      organizacion,
      {
        "@type": "SoftwareApplication",
        name: "My House",
        publisher: { "@id": organizacion["@id"] },
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web, Android, iOS",
        description: DESCRIPCION,
        url: urlSitio("/"),
        inLanguage: "es-CO",
        offers: [
          { "@type": "Offer", name: "Gratis", price: "0", priceCurrency: "COP" },
          { "@type": "Offer", name: "Hogar", price: String(precios.hogar), priceCurrency: "COP" },
          { "@type": "Offer", name: "Familia", price: String(precios.familia), priceCurrency: "COP" },
        ],
      },
    ],
  };

  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <DatosEstructurados datos={datos} />
      <DatosEstructurados datos={datosPreguntas(PREGUNTAS)} />

      <header className="bg-arena">
        <div className="mx-auto max-w-[1200px] px-5 md:px-10">
          <Encabezado
            enlaces={[
              { href: "#como", texto: "Cómo funciona" },
              { href: "#planes", texto: "Planes" },
              { href: urlSitio("/calculadoras"), texto: "Calculadoras" },
              { href: INGRESO, texto: "Entrar" },
            ]}
            cta={{ href: REGISTRO, texto: "Crear mi hogar" }}
          />
        </div>
      </header>

      <main>
        {/* 1 · Hero */}
        <section className="bg-arena">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <div className="flex flex-col items-center gap-6 pt-8 pb-10 text-center md:pt-16 md:pb-14">
              <span className="inline-flex h-8 items-center gap-2 rounded-full border border-borde bg-elevada px-3.5 text-sm font-semibold">
                <Icono nombre="casa" tamano={18} />
                Control de gastos del hogar, hecho en Colombia
              </span>
              <h1 className={`${H1} max-w-[900px]`}>
                Sabe cuánto cuesta <span className="text-teja">sostener tu casa</span>, al peso.
              </h1>
              <p className={`${ENTRADA} max-w-[680px] text-cuerpo`}>My House junta los gastos, los pagos fijos y las metas del hogar, y te da un solo número: lo mínimo que necesitan cada mes para que nada se atrase.</p>
              <div className="flex w-full flex-wrap justify-center gap-3">
                <a href={REGISTRO} className={boton("primario")}>
                  Crear mi hogar gratis
                </a>
                <a href="#como" className={boton("fantasma")}>
                  Ver cómo funciona
                </a>
              </div>
              <p className="text-sm text-cuerpo">Gratis para 1 hogar y 2 personas · Sin conectar tu banco · Sin tarjeta</p>
            </div>
            <div className="relative z-10 -mb-44 hidden md:block">
              <Ventana titulo="My House · Resumen de noviembre" className="mx-auto max-w-[1120px]">
                <ResumenMes />
              </Ventana>
            </div>
            <div className="relative z-10 -mb-32 flex justify-center md:hidden">
              <Telefono>
                <ResumenMes compacto />
              </Telefono>
            </div>
          </div>
        </section>

        {/* 2 · Problema */}
        <Seccion className="pt-[180px]! md:pt-[260px]!">
          <div className="flex flex-col gap-10">
            <div className="max-w-[720px]">
              <Antetitulo>El problema</Antetitulo>
              <h2 className={H2}>La plata se va y nadie en la casa sabe bien en qué</h2>
            </div>
            <div className="grid gap-7 md:grid-cols-3 md:gap-6">
              <Tarjeta>
                <IconoCaja nombre="egresos" />
                <h3 className={H3}>Se anota tarde, o nunca</h3>
                <p className={`${PARRAFO} text-cuerpo`}>El tinto, el domicilio, el mercado de la semana. Lo que no se anota el mismo día se pierde, y sin historial no hay presupuesto que aguante.</p>
              </Tarjeta>
              <Tarjeta>
                <IconoCaja nombre="calendario" />
                <h3 className={H3}>Pagos que se vencen por olvido</h3>
                <p className={`${PARRAFO} text-cuerpo`}>Arriendo, jardín, servicios, la cuota del crédito. Cada uno con su fecha, y la mora llega justo el mes más apretado.</p>
              </Tarjeta>
              <Tarjeta>
                <IconoCaja nombre="declaracion-renta" />
                <h3 className={H3}>Agosto llega sin soportes</h3>
                <p className={`${PARRAFO} text-cuerpo`}>Certificados, facturas y extractos se buscan a última hora para la declaración de renta, cuando ya no hay tiempo de ordenarlos.</p>
              </Tarjeta>
            </div>
          </div>
        </Seccion>

        {/* 3 · Número mínimo */}
        <Seccion fondo="oscura">
          <div className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-5">
              <Antetitulo claro>El número mínimo del hogar</Antetitulo>
              <h2 className={H2}>Un número para decidir todo lo demás</h2>
              <p className={`${ENTRADA} text-sobre-monte`}>Es lo que la casa necesita cada mes para funcionar: los pagos fijos, lo esencial que varía y una cuota para imprevistos. Con él sabes si te alcanza, cuánto puedes ahorrar y qué compromiso nuevo aguantas.</p>
              <div className="flex flex-col gap-2.5">
                <Check oscuro>Se recalcula solo cada vez que registras</Check>
                <Check oscuro>Te dice cuántas veces lo cubren tus ingresos</Check>
                <Check oscuro>Es la base del fondo de emergencia: 3 a 6 meses de este número</Check>
              </div>
            </div>
            <Tarjeta oscura className="gap-[18px]! md:p-8!">
              <span className="text-sm text-sobre-monte">Ejemplo · hogar de 3 personas en Bogotá</span>
              {(
                [
                  ["Pagos fijos", 7_463_575],
                  ["Variables esenciales", 1_812_000],
                  ["Cuota de imprevistos", 463_358],
                ] as const
              ).map(([n, v]) => (
                <div key={n} className="flex justify-between gap-3 text-[17px]">
                  <span className="text-sobre-monte">{n}</span>
                  <b className="tabular-nums">{cop(v)}</b>
                </div>
              ))}
              <div className="h-px bg-[#2c5a4d]" />
              <span className="text-sm text-sobre-monte">Número mínimo del hogar</span>
              <span className="text-[44px] leading-none font-bold tabular-nums md:text-[64px]">{cop(9_738_933)}</span>
              <span className="text-[15px] text-sobre-monte">{cop(3_246_311)} por persona · los ingresos lo cubren 1,22 veces</span>
            </Tarjeta>
          </div>
        </Seccion>

        {/* 4 · Cómo funciona */}
        <Seccion id="como">
          <div className="flex flex-col gap-10">
            <div className="max-w-[720px]">
              <Antetitulo>Cómo funciona</Antetitulo>
              <h2 className={H2}>Tres pasos y la casa queda en orden</h2>
            </div>
            <ol className="grid gap-7 md:grid-cols-3 md:gap-6">
              {[
                ["Carga tus pagos fijos", "Arriendo, servicios, jardín, créditos. Cinco minutos una sola vez; cada mes se programan solos."],
                ["Registra en 10 segundos", "Monto, concepto y listo. O manda la foto de la factura: el asistente la lee, la registra y la categoriza."],
                ["Mira tu mes antes de que pase", "Gasto pronosticado y presupuesto con semáforo: ves qué categoría se está pasando antes de fin de mes."],
              ].map(([t, x], i) => (
                <li key={t}>
                  <Tarjeta className="h-full">
                    <span className="text-[40px] leading-none font-bold text-teja">{i + 1}</span>
                    <h3 className={H3}>{t}</h3>
                    <p className={`${PARRAFO} text-cuerpo`}>{x}</p>
                  </Tarjeta>
                </li>
              ))}
            </ol>
          </div>
        </Seccion>

        {/* 5 · Por dentro */}
        <Seccion fondo="blanca">
          <div className="flex flex-col items-center gap-8">
            <div className="max-w-[720px] text-center">
              <Antetitulo>Por dentro</Antetitulo>
              <h2 className={H2}>Todo lo de la casa, en un solo lugar</h2>
            </div>
            <VistasApp
              vistas={[
                { nombre: "Presupuesto", texto: "Cada categoría con su semáforo: en rango, atento o excedido, más el promedio de 3 meses y el pronóstico de cierre.", panel: <PanelPresupuesto /> },
                { nombre: "Pagos fijos", texto: "El mes con lo pagado, lo pendiente y lo vencido. El pago de la tarjeta toma solo el valor del extracto.", panel: <PanelPagosFijos /> },
                { nombre: "Metas de ahorro", texto: "Fondo de emergencia, viajes y matrículas con su aporte sugerido y si vas a tiempo.", panel: <PanelMetas /> },
                { nombre: "Deudas", texto: "Saldo, pagado y pendiente de cada deuda, incluidas las compras a cuotas de la tarjeta.", panel: <PanelDeudas /> },
              ]}
            />
          </div>
        </Seccion>

        {/* 6 · Ahorro */}
        <Seccion>
          <div className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
            <div className="order-2 flex flex-col gap-4 rounded-[20px] bg-monte p-5 text-arena md:order-1 md:p-7" aria-hidden="true">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#1b4a3e]">
                  <Icono nombre="ahorro" tamano={24} acento={false} />
                </span>
                <b className="flex-1 text-xl">Fondo de emergencia</b>
                <Chip tono="alerta">Atrasada</Chip>
              </div>
              <div>
                <span className="text-4xl font-bold tabular-nums">{cop(21_400_000)}</span> <span className="text-sobre-monte">de {cop(29_216_799)}</span>
              </div>
              <div className="h-3.5 overflow-hidden rounded-full bg-[#1b4a3e]">
                <span className="block h-full w-[73%] bg-teja" />
              </div>
              <p className="text-[15px] leading-[23px] text-sobre-monte">Con {cop(900_000)} al mes no llegas a tiempo. Sube el aporte {cop(216_686)} al mes y llegas en la fecha que pusiste.</p>
            </div>
            <div className="order-1 flex flex-col gap-5 md:order-2">
              <Antetitulo>Ahorro con fecha</Antetitulo>
              <h2 className={H2}>Cada meta con su aporte mensual y una respuesta honesta: ¿vas a tiempo?</h2>
              <p className={`${ENTRADA} text-cuerpo`}>Fondo de emergencia, matrícula, viaje, cuota inicial. My House calcula cuánto apartar cada mes y te dice cuando el ritmo no alcanza, con la cifra exacta para corregir.</p>
            </div>
          </div>
        </Seccion>

        {/* 7 · Planes */}
        <Seccion fondo="blanca" id="planes">
          <div className="flex flex-col gap-10">
            <div className="max-w-[720px]">
              <Antetitulo>Planes</Antetitulo>
              <h2 className={H2}>Empieza gratis. Sube de plan cuando la casa lo pida.</h2>
            </div>
            <div className="grid items-stretch gap-7 md:grid-cols-3 md:gap-6">
              <div className="flex flex-col gap-4 rounded-[20px] border border-borde bg-pagina p-7">
                <b className="text-lg">Gratis</b>
                <div className="text-[40px] leading-none font-bold">$ 0</div>
                <p className={`${PARRAFO} text-cuerpo`}>Para empezar a registrar en pareja.</p>
                <Check>1 hogar y 2 personas</Check>
                <Check>Registro a mano, extractos y pagos fijos</Check>
                <Check>Presupuesto y número mínimo</Check>
                <Check>5 lecturas de facturas al mes</Check>
                <a href={REGISTRO} className={`${boton("fantasma")} mt-auto`}>
                  Crear mi hogar
                </a>
              </div>
              <div className="flex flex-col gap-4 rounded-[20px] border border-borde bg-pagina p-7">
                <b className="text-lg">Hogar</b>
                <div className="text-[40px] leading-none font-bold tabular-nums">
                  {cop(precios.hogar)} <small className="text-[15px] font-semibold">/ mes</small>
                </div>
                <p className={`${PARRAFO} text-cuerpo`}>O {cop(precios.hogarAnual)} al año. Para llevar la casa al día sin esfuerzo.</p>
                <Check>Hasta 3 personas</Check>
                <Check>40 lecturas de facturas al mes</Check>
                <Check>Registro por WhatsApp</Check>
                <Check>Metas de ahorro</Check>
                <a href={REGISTRO} className={`${boton("fantasma")} mt-auto`}>
                  Crear mi hogar
                </a>
              </div>
              <div className="flex flex-col gap-4 rounded-[20px] bg-monte p-7 text-arena">
                <b className="text-lg">Familia</b>
                <div className="text-[40px] leading-none font-bold tabular-nums">
                  {cop(precios.familia)} <small className="text-[15px] font-semibold">/ mes</small>
                </div>
                <p className={`${PARRAFO} text-sobre-monte`}>O {cop(precios.familiaAnual)} al año. Todo lo de Hogar, más la renta y tu contador.</p>
                <Check oscuro>Hasta 6 personas</Check>
                <Check oscuro>Asistente que lee facturas, sin límite al mes</Check>
                <Check oscuro>Renta DIAN por persona y reporte anual</Check>
                <Check oscuro>Tu contador entra gratis, solo a mirar</Check>
                <a href={REGISTRO} className={`${boton("claro")} mt-auto`}>
                  Probar Familia gratis
                </a>
              </div>
            </div>
          </div>
        </Seccion>

        {/* 7b · Herramientas gratis (enlaces internos a las calculadoras) */}
        <Seccion fondo="arena" id="calculadoras">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="max-w-[720px]">
                <Antetitulo>Gratis, sin registrarte</Antetitulo>
                <h2 className={H2}>Calculadoras para las cuentas de la casa</h2>
              </div>
              <a href={urlSitio("/calculadoras")} className={boton("fantasma", true)}>
                Ver las 20 calculadoras →
              </a>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {HERRAMIENTAS_INICIO.map((h) => (
                <li key={h.ruta}>
                  <TarjetaEnlace href={urlSitio(h.ruta)} titulo={h.nombre} texto={h.resumen} icono={ICONOS_RUTA[h.ruta]} />
                </li>
              ))}
            </ul>
          </div>
        </Seccion>

        {/* 8 · Preguntas */}
        <Seccion>
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div>
              <Antetitulo>Preguntas frecuentes</Antetitulo>
              <h2 className={H2}>Lo que la gente pregunta antes de empezar</h2>
            </div>
            <Preguntas lista={PREGUNTAS} />
          </div>
        </Seccion>

        {/* 9 · Cierre */}
        <Seccion fondo="oscura">
          <div className="flex flex-col items-center gap-6 text-center">
            <h2 className={`${H2} max-w-[820px]`}>Este mes, sabe cuánto cuesta tu casa.</h2>
            <p className={`${ENTRADA} max-w-[600px] text-sobre-monte`}>Crea tu hogar en 3 pasos. Es gratis para empezar.</p>
            <a href={REGISTRO} className={boton("teja")}>
              Crear mi hogar gratis
            </a>
          </div>
        </Seccion>
      </main>
      <Pie />
    </div>
  );
}
