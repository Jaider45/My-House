import { Icono, type NombreIcono } from "@/components/marca";
import { formatearCOP as cop } from "@/lib/dinero";
import { ChatWhatsApp, PanelComprobante, ResumenMes } from "../_comun/maquetas";
import {
  Antetitulo, DatosEstructurados, Encabezado, ENTRADA, H1, H2, H3, IconoCaja, INGRESO, metadatosLanding, PARRAFO, Pie, Preguntas,
  REGISTRO, Seccion, Tarjeta, Telefono, Ventana, boton, datosPreguntas,
} from "../_comun/piezas";
import { obtenerPrecios } from "../_comun/precios";

/**
 * Landing «Registra un gasto en 10 segundos» (diseño «LandingWhatsApp», decisión 60), en myhousecol.co/whatsapp.
 * Lo que promete sale de las decisiones 55–56: escribir, foto/PDF o WhatsApp (plan Familia) y el recordatorio diario.
 */

const TITULO = "Registra tus gastos por WhatsApp en 10 segundos · My House";
const DESCRIPCION =
  "Escribe el gasto, sube la factura o mándala por WhatsApp. My House la lee, la registra y la categoriza para los dos. Sin claves bancarias.";

export const metadata = metadatosLanding("/whatsapp", TITULO, DESCRIPCION, "whatsapp");

const COMPARACION = [
  { k: "Registrar un gasto", a: "Si te acuerdas", b: "Al llegar al computador", c: "Formulario en la app", d: "10 s: escribe, foto o WhatsApp" },
  { k: "Lee facturas y capturas", a: "No", b: "No", c: "A veces", d: "Sí, y evita duplicados" },
  { k: "Los dos al tiempo", a: "Un solo cuaderno", b: "Archivo compartido", c: "Pocas lo permiten", d: "Sí, con roles" },
  { k: "Extracto del banco", a: "No", b: "Copiar y pegar", c: "A veces", d: "CSV o PDF, sin duplicar lo registrado" },
  { k: "Personal o negocio", a: "No", b: "Si lo armas", c: "Rara vez", d: "En cada movimiento" },
  { k: "Renta DIAN", a: "No", b: "No", c: "No", d: "Topes por persona y soportes" },
];

const PREGUNTAS = [
  { p: "¿Cómo conecto mi WhatsApp?", r: "En la app, Registrar → Por WhatsApp te da un código. Lo mandas desde tu WhatsApp y queda vinculado a tu cuenta: solo tu número puede registrar en tu hogar." },
  { p: "¿Qué le puedo mandar?", r: "Texto como «almuerzo 32 mil» o «pagué la Visa 1.200.000», la foto de una factura, un PDF o la captura de una transferencia. Te responde en el mismo chat lo que registró." },
  { p: "¿Está en el plan gratis?", r: "El registro por WhatsApp es del plan Familia. En el plan gratis registras escribiendo en la app o con foto (5 lecturas al mes) e importas extractos." },
  { p: "¿Y si se me olvida registrar?", r: "Le escribes «recordar 8pm» y, si ese día nadie ha registrado nada, My House te escribe a esa hora." },
];

const FORMAS: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: "egresos", titulo: "Escribe", texto: "El botón Registrar abre con el monto listo para escribir. Concepto, cuenta y, si quieres, categoría: si no la sabes, la eliges después." },
  { icono: "documentos", titulo: "Sube el comprobante", texto: "Foto, PDF o captura de Nequi. El asistente lee comercio, fecha y monto, evita duplicados y te pregunta solo lo que no sabe." },
  { icono: "conectividad", titulo: "Mándalo por WhatsApp", texto: "Escribe «almuerzo 32 mil» o reenvía la foto. Te confirma en el mismo chat lo que registró y cuánto te queda del presupuesto." },
];

export default async function LandingWhatsApp() {
  const precios = await obtenerPrecios();
  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <DatosEstructurados datos={datosPreguntas(PREGUNTAS)} />

      <main>
        {/* 1 · Hero */}
        <section className="overflow-hidden bg-pagina">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <Encabezado
              enlaces={[
                { href: "#dia", texto: "Un día con My House" },
                { href: "#seguridad", texto: "Seguridad" },
              ]}
              cta={{ href: REGISTRO, texto: "Empezar gratis" }}
            />
            <div className="grid items-center gap-10 pt-6 pb-14 md:grid-cols-2 md:pt-12 md:pb-24">
              <div className="flex flex-col gap-6">
                <span className="inline-flex h-8 items-center gap-2 self-start rounded-full border border-borde bg-elevada px-3.5 text-sm font-semibold">
                  <span className="size-2 rounded-full bg-ok" aria-hidden="true" />
                  Funciona con WhatsApp
                </span>
                <h1 className={H1}>
                  Toma la foto. <span className="text-teja">Listo</span>, quedó registrado.
                </h1>
                <p className={`${ENTRADA} text-cuerpo`}>Escribe el gasto, sube la factura o mándala por WhatsApp. My House la lee, la registra y la categoriza en segundos, para los dos.</p>
                <div className="flex flex-wrap gap-3">
                  <a href={REGISTRO} className={boton("primario")}>
                    Empezar gratis
                  </a>
                  <a href="#dia" className={boton("fantasma")}>
                    Ver un día con My House
                  </a>
                </div>
              </div>
              <div className="relative flex h-[600px] justify-center md:h-[640px]">
                <Telefono className="absolute top-0 z-20 md:left-5">
                  <PanelComprobante compacto />
                </Telefono>
                <div className="absolute top-20 right-0 z-10 hidden w-[270px] rounded-[40px] bg-[#0e2c25] p-2.5 shadow-[0_30px_70px_rgba(20,61,51,0.25)] lg:block" aria-hidden="true">
                  <div className="h-[520px] overflow-hidden rounded-[31px] bg-[#e9f3ee] pt-6">
                    <ChatWhatsApp className="rounded-none" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2 · Cifras */}
        <section className="bg-monte py-12 text-arena" aria-label="My House en cifras">
          <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-3 px-5 md:grid-cols-4 md:gap-5 md:px-10">
            {[
              ["10 s", "para registrar un gasto"],
              ["3", "formas: escribir, foto o WhatsApp"],
              ["2", "personas registrando en el mismo hogar, gratis"],
              ["0", "claves bancarias pedidas"],
            ].map(([n, t]) => (
              <div key={t}>
                <div className="text-[40px] leading-none font-bold">{n}</div>
                <p className="mt-2 text-base leading-[25px] text-sobre-monte">{t}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3 · Un día */}
        <Seccion fondo="arena" id="dia">
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-5">
              <Antetitulo>Un día con My House</Antetitulo>
              <h2 className={H2}>El registro pasa mientras viven, no el domingo en la noche</h2>
              <p className={`${ENTRADA} text-cuerpo`}>Así se ve un martes cualquiera en un hogar que usa My House.</p>
              <ChatWhatsApp className="max-w-[420px]" />
            </div>
            <ol className="flex flex-col">
              {[
                ["7:42 a. m.", "Camila manda la foto del mercado", "Por WhatsApp, sin abrir la app. Queda registrado con categoría, cuenta y la factura como soporte."],
                ["1:15 p. m.", "Andrés anota un almuerzo de trabajo", "Monto, concepto, listo. Lo marca como Negocio para separarlo de los gastos de la casa."],
                ["6:00 p. m.", "Llega el extracto de la tarjeta", "Lo suben y lo ya registrado se une en vez de duplicarse. El pago fijo de la Visa toma el valor del extracto."],
                ["8:00 p. m.", "Recordatorio, solo si hace falta", "Si ese día nadie registró nada, My House les escribe por WhatsApp a la hora que eligieron."],
                ["Lunes", "Resumen de la semana", "En el correo: cuánto gastaron, qué categoría se pasó y qué vence esta semana."],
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

        {/* 4 · Tres formas */}
        <Seccion fondo="blanca">
          <div className="flex flex-col gap-10">
            <div className="max-w-[760px]">
              <Antetitulo>Tres formas de registrar</Antetitulo>
              <h2 className={H2}>Usa la que tengas a la mano</h2>
            </div>
            <div className="grid gap-7 md:grid-cols-3 md:gap-6">
              {FORMAS.map((f) => (
                <Tarjeta key={f.titulo} className="bg-pagina!">
                  <IconoCaja nombre={f.icono} blanco />
                  <h3 className={H3}>{f.titulo}</h3>
                  <p className={`${PARRAFO} text-cuerpo`}>{f.texto}</p>
                </Tarjeta>
              ))}
            </div>
            <Ventana titulo="My House · Resumen del mes" className="hidden md:block">
              <ResumenMes />
            </Ventana>
          </div>
        </Seccion>

        {/* 5 · Comparación */}
        <Seccion>
          <div className="flex flex-col gap-8">
            <div className="max-w-[760px]">
              <Antetitulo>Comparado con lo de siempre</Antetitulo>
              <h2 className={H2}>El cuaderno y la hoja de cálculo se abandonan. Esto no.</h2>
            </div>
            <div className="relative overflow-x-auto rounded-2xl border border-borde">
              <table className="w-full border-collapse bg-elevada text-[13px] md:text-[15px]">
                <thead>
                  <tr className="text-left text-[13px] tracking-[0.06em] text-cuerpo uppercase">
                    <td className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4" />
                    <th scope="col" className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">Cuaderno</th>
                    <th scope="col" className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">Hoja de cálculo</th>
                    <th scope="col" className="hidden border-b border-divisor px-[18px] py-4 md:table-cell">App de presupuesto genérica</th>
                    <th scope="col" className="border-b border-divisor bg-seleccion px-2.5 py-3 md:px-[18px] md:py-4">My House</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARACION.map((r) => (
                    <tr key={r.k}>
                      <th scope="row" className="border-b border-divisor px-2.5 py-3 text-left font-semibold md:px-[18px] md:py-4">{r.k}</th>
                      <td className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">{r.a}</td>
                      <td className="border-b border-divisor px-2.5 py-3 md:px-[18px] md:py-4">{r.b}</td>
                      <td className="hidden border-b border-divisor px-[18px] py-4 md:table-cell">{r.c}</td>
                      <td className="border-b border-divisor bg-seleccion px-2.5 py-3 font-bold md:px-[18px] md:py-4">{r.d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Seccion>

        {/* 6 · Hecho para dos */}
        <Seccion fondo="blanca">
          <div className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
            <div className="flex flex-col gap-5">
              <Antetitulo>Hecho para dos</Antetitulo>
              <h2 className={H2}>Los dos registran. Los dos ven lo mismo. Nadie tiene que pasar recibos.</h2>
              <p className={`${ENTRADA} text-cuerpo`}>Invita a tu pareja con un enlace. Y si quieres, a tu contador, solo para mirar.</p>
            </div>
            <div className="flex flex-col gap-3">
              {(
                [
                  ["familia", "Pareja o familiar", "Registra y edita los movimientos del hogar", "Editor"],
                  ["configuracion", "Quien administra", "Además invita personas y ajusta el hogar", "Administrador"],
                  ["declaracion-renta", "Contador", "Ve movimientos, renta y soportes", "Solo lectura"],
                ] as const
              ).map(([icono, t, m, v]) => (
                <div key={t} className="flex items-center gap-4 rounded-2xl border border-borde bg-pagina p-4">
                  <span className="flex size-11 flex-none items-center justify-center rounded-xl bg-elevada">
                    <Icono nombre={icono} tamano={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{t}</p>
                    <p className="text-sm text-cuerpo">{m}</p>
                  </div>
                  <span className="text-sm font-semibold whitespace-nowrap">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </Seccion>

        {/* 7 · Seguridad */}
        <Seccion fondo="oscura" id="seguridad">
          <div className="flex flex-col gap-10">
            <div className="max-w-[760px]">
              <Antetitulo claro>Tus datos</Antetitulo>
              <h2 className={H2}>La plata de tu casa es asunto de tu casa</h2>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 md:gap-5">
              {[
                ["Sin claves bancarias", "Nunca conectamos ni pedimos el acceso a tu banco."],
                ["Cada hogar, lo suyo", "Las reglas de acceso están en la base de datos: nadie de otro hogar ve tus movimientos."],
                ["Verificación en dos pasos", "Con una app autenticadora, y códigos de respaldo por si pierdes el celular."],
                ["Ley 1581", "Tratamiento de datos personales conforme a la ley colombiana."],
              ].map(([t, p]) => (
                <Tarjeta key={t} oscura>
                  <b className="text-lg">{t}</b>
                  <p className="text-[15px] leading-[23px] text-sobre-monte">{p}</p>
                </Tarjeta>
              ))}
            </div>
          </div>
        </Seccion>

        {/* 8 · Preguntas */}
        <Seccion>
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div>
              <Antetitulo>Preguntas frecuentes</Antetitulo>
              <h2 className={H2}>Registrar por WhatsApp, paso a paso</h2>
            </div>
            <Preguntas lista={PREGUNTAS} />
          </div>
        </Seccion>

        {/* 9 · Cierre */}
        <Seccion fondo="arena">
          <div className="flex flex-col items-center gap-6 text-center">
            <h2 className={`${H2} max-w-[860px]`}>El próximo gasto, regístralo en 10 segundos.</h2>
            <p className={`${ENTRADA} max-w-[620px] text-cuerpo`}>Gratis para 1 hogar y 2 personas. El plan Familia, con asistente sin límite y WhatsApp, cuesta {cop(precios.familia)} al mes.</p>
            <div className="flex w-full flex-wrap justify-center gap-3">
              <a href={REGISTRO} className={boton("primario")}>
                Empezar gratis
              </a>
              <a href={INGRESO} className={boton("fantasma")}>
                Ya tengo cuenta
              </a>
            </div>
          </div>
        </Seccion>
      </main>
      <Pie />
    </div>
  );
}
