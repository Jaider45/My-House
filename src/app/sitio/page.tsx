import type { Metadata } from "next";
import Link from "next/link";
import { Icono, Logo, type NombreIcono } from "@/components/marca";
import { clasesBoton } from "@/components/ui";
import { urlApp, urlSitio } from "@/lib/dominios";

/**
 * Landing de myhousecol.co (decisión 60). El dominio principal queda para la presentación y el posicionamiento
 * orgánico; la app vive en app.myhousecol.co. Estática: no toca la base ni la sesión. El proxy la sirve en «/» del
 * dominio principal (en local, en /sitio).
 */

const TITULO = "My House · Las finanzas de tu casa, claras y sin hojas de cálculo";
const DESCRIPCION =
  "Registra los gastos del hogar en segundos (también por WhatsApp), importa los extractos del banco sin duplicados, conoce tu costo de vida real y llega a la declaración de renta con todo en orden.";

export const metadata: Metadata = {
  title: { absolute: TITULO },
  description: DESCRIPCION,
  robots: { index: true, follow: true },
  alternates: { canonical: urlSitio("/") },
  openGraph: { type: "website", locale: "es_CO", siteName: "My House", title: TITULO, description: DESCRIPCION, url: urlSitio("/") },
  twitter: { card: "summary", title: TITULO, description: DESCRIPCION },
};

const BENEFICIOS: { icono: NombreIcono; titulo: string; texto: string }[] = [
  {
    icono: "egresos",
    titulo: "Registrar toma segundos",
    texto: "Escríbelo, mándale una foto del recibo o escríbele a My House por WhatsApp: «almuerzo 18.000». Si no sabes la categoría, la eliges después.",
  },
  {
    icono: "documentos",
    titulo: "El extracto del banco, sin duplicados",
    texto: "Sube el CSV o el PDF de tu banco. Lo que ya habías registrado se une en vez de repetirse, y los pagos a tu propio Nequi o a la tarjeta no inflan tus gastos.",
  },
  {
    icono: "resumen",
    titulo: "Cuánto cuesta vivir en tu casa",
    texto: "Costo de vida del mes, gastos fijos y variables, el número mínimo para vivir tranquilos y los gastos hormiga que se comen el sueldo.",
  },
  {
    icono: "declaracion-renta",
    titulo: "Listos para la renta",
    texto: "Un semáforo por persona te dice si te toca declarar ante la DIAN, con los soportes guardados y un reporte para tu contador.",
  },
];

const PASOS = [
  { titulo: "Crea tu hogar", texto: "Tus cuentas, tarjetas y los pagos fijos de cada mes. Invita a tu pareja: los dos ven lo mismo." },
  { titulo: "Registra como te quede fácil", texto: "A mano, con foto, por WhatsApp o importando el extracto. Todo termina en el mismo lugar." },
  { titulo: "Decide con números claros", texto: "Presupuesto, metas de ahorro, deudas y lo que falta pagar de cada tarjeta antes de la fecha límite." },
];

const PREGUNTAS = [
  {
    p: "¿Tengo que conectar mi cuenta del banco?",
    r: "No. My House nunca te pide la clave del banco. Registras a mano, por foto o WhatsApp, o subes el extracto que descargas de tu banco.",
  },
  {
    p: "¿Sirve para la pareja o la familia?",
    r: "Sí. Un hogar tiene varias personas con su rol: quien administra, quien registra y, si quieres, tu contador con acceso de solo lectura.",
  },
  {
    p: "¿Qué pasa con las tarjetas de crédito?",
    r: "Las compras cuentan como gasto el día que las haces; pagar la tarjeta no es un gasto nuevo. Ves cuánto pagar del extracto, antes de qué fecha y lo que va a cuotas.",
  },
  {
    p: "¿Mis datos están seguros?",
    r: "Cada hogar solo ve lo suyo, con verificación en dos pasos opcional. Tratamos tus datos según la Ley 1581 de Colombia; lo explicamos en la política de privacidad.",
  },
];

export default function Sitio() {
  const registro = urlApp("/registro");
  const ingreso = urlApp("/ingresar");
  const datos = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "My House",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web, Android, iOS",
    description: DESCRIPCION,
    url: urlSitio("/"),
    inLanguage: "es-CO",
    offers: { "@type": "Offer", price: "0", priceCurrency: "COP" },
  };

  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos) }} />
      <header className="border-b border-borde bg-elevada">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 md:px-6">
          <Link href={urlSitio("/")} aria-label="My House, inicio">
            <Logo alto={30} />
          </Link>
          <nav className="flex items-center gap-2 text-sm font-semibold">
            <a href={ingreso} className={clasesBoton("secundario")}>
              Entrar
            </a>
            <a href={registro} className={clasesBoton("primario")}>
              Crear cuenta
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section className="bg-monte text-arena">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.2fr_1fr] md:items-center md:px-6 md:py-20">
            <div className="space-y-5">
              <p className="text-sm font-semibold tracking-wide uppercase opacity-80">Finanzas del hogar en Colombia</p>
              <h1 className="text-4xl leading-tight font-bold md:text-5xl">Sabe en qué se va la plata de tu casa, sin hojas de cálculo.</h1>
              <p className="max-w-xl text-lg opacity-90">{DESCRIPCION}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a href={registro} className="inline-flex h-12 items-center rounded-xl bg-arena px-6 text-base font-semibold text-monte hover:opacity-90">
                  Empieza gratis
                </a>
                <a href={ingreso} className="inline-flex h-12 items-center rounded-xl border border-arena/40 px-6 text-base font-semibold hover:bg-arena/10">
                  Ya tengo cuenta
                </a>
              </div>
            </div>
            <div className="rounded-2xl bg-elevada p-5 text-tinta shadow-xl" aria-hidden="true">
              <p className="text-sm text-tenue">Costo de vida de este mes</p>
              <p className="mt-1 text-3xl font-bold">$ 4.870.000</p>
              <div className="mt-4 space-y-3 text-sm">
                {[
                  ["Vivienda", 38],
                  ["Mercado", 24],
                  ["Transporte", 12],
                  ["Salud", 9],
                ].map(([n, p]) => (
                  <div key={n}>
                    <div className="flex justify-between">
                      <span>{n}</span>
                      <span className="text-tenue">{p} %</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-mosaico">
                      <div className="h-2 rounded-full bg-monte" style={{ width: `${Number(p) * 2}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-xl bg-alerta-fondo p-3 text-[13px] text-alerta-tinta">
                <b>Visa: por pagar $ 1.234.000 antes del 20</b>
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20" aria-labelledby="beneficios">
          <h2 id="beneficios" className="text-2xl font-bold md:text-3xl">
            Todo lo que pasa con la plata de la casa, en un solo lugar
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFICIOS.map((b) => (
              <article key={b.titulo} className="rounded-2xl border border-borde bg-elevada p-5">
                <Icono nombre={b.icono} tamano={28} />
                <h3 className="mt-3 text-lg font-semibold">{b.titulo}</h3>
                <p className="mt-2 text-[15px] leading-6 text-cuerpo">{b.texto}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-borde bg-elevada" aria-labelledby="como">
          <div className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20">
            <h2 id="como" className="text-2xl font-bold md:text-3xl">
              Cómo funciona
            </h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {PASOS.map((p, i) => (
                <li key={p.titulo} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-monte font-bold text-arena">{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{p.titulo}</h3>
                    <p className="mt-1 text-[15px] leading-6 text-cuerpo">{p.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-14 md:px-6 md:py-20" aria-labelledby="preguntas">
          <h2 id="preguntas" className="text-2xl font-bold md:text-3xl">
            Preguntas frecuentes
          </h2>
          <div className="mt-6 divide-y divide-borde rounded-2xl border border-borde bg-elevada">
            {PREGUNTAS.map((q) => (
              <details key={q.p} className="group p-5">
                <summary className="cursor-pointer list-none text-base font-semibold marker:hidden">{q.p}</summary>
                <p className="mt-2 text-[15px] leading-6 text-cuerpo">{q.r}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-monte text-arena">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-12 md:flex-row md:items-center md:justify-between md:px-6">
            <h2 className="text-2xl font-bold">Empieza hoy con tu hogar. Es gratis.</h2>
            <a href={registro} className="inline-flex h-12 items-center rounded-xl bg-arena px-6 text-base font-semibold text-monte hover:opacity-90">
              Crear mi cuenta
            </a>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-tenue md:px-6">
        <p>My House · Finanzas del hogar</p>
        <nav className="flex gap-4">
          <Link href={urlSitio("/terminos")} className="hover:text-tinta">
            Términos
          </Link>
          <Link href={urlSitio("/privacidad")} className="hover:text-tinta">
            Privacidad
          </Link>
          <a href={ingreso} className="hover:text-tinta">
            Entrar
          </a>
        </nav>
      </footer>
    </div>
  );
}
