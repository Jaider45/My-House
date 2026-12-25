import Link from "next/link";
import { urlSitio } from "@/lib/dominios";
import { ANIO } from "@/lib/calculadoras/laboral";
import { GRUPOS, HERRAMIENTAS, OTRAS_PAGINAS } from "../_comun/herramientas/contenidos";
import { Antetitulo, Encabezado, ENTRADA, H1, H2, metadatosLanding, Pie, REGISTRO, Seccion } from "../_comun/piezas";

/** Índice de las herramientas gratis del sitio (myhousecol.co/calculadoras): enlaza todas para Google y las personas. */

const TITULO = `Calculadoras gratis de dinero y trabajo ${ANIO} | My House`;
const DESCRIPCION = `Calculadoras gratis para Colombia ${ANIO}: liquidación, cesantías, prima, horas extras, salario neto, créditos, CDT, 4×1000, presupuesto y deudas.`;

export const metadata = metadatosLanding("/calculadoras", TITULO, DESCRIPCION, "calculadoras");

export default function LandingCalculadoras() {
  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <main>
        <section className="bg-arena">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <Encabezado enlaces={GRUPOS.map((g, i) => ({ href: `#grupo-${i}`, texto: g.titulo }))} cta={{ href: REGISTRO, texto: "Probar My House" }} />
            <div className="flex max-w-[860px] flex-col gap-5 pt-6 pb-14 md:pt-12 md:pb-20">
              <span className="inline-flex h-8 items-center self-start rounded-full border border-borde bg-elevada px-3.5 text-sm font-semibold">Gratis · Sin registrarte · Actualizadas a {ANIO}</span>
              <h1 className={H1}>
                Calculadoras <span className="text-teja">para las cuentas de la casa</span>
              </h1>
              <p className={`${ENTRADA} text-cuerpo`}>Las cuentas que más se hacen en Colombia, con las cifras de {ANIO}: lo que te deben en el trabajo, lo que cuesta un crédito y cómo repartir la plata del mes. Todo se calcula en tu navegador.</p>
            </div>
          </div>
        </section>
        {GRUPOS.map((g, i) => (
          <Seccion key={g.titulo} id={`grupo-${i}`} fondo={i % 2 ? "pagina" : "blanca"}>
            <div className="flex flex-col gap-8">
              <div>
                <Antetitulo>{`${g.claves.length} herramientas`}</Antetitulo>
                <h2 className={H2}>{g.titulo}</h2>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.claves.map((k) => {
                  const h = HERRAMIENTAS[k];
                  return (
                    <li key={k}>
                      <Link href={urlSitio(h.ruta)} className="flex h-full flex-col gap-2 rounded-[20px] border border-borde bg-pagina p-5 transition hover:border-monte">
                        <span className="text-[19px] leading-6 font-bold">{h.nombre}</span>
                        <span className="text-[15px] leading-[22px] text-cuerpo">{h.resumen}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Seccion>
        ))}
        <Seccion fondo="arena">
          <div className="flex flex-col gap-6">
            <h2 className={H2}>También te puede servir</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {OTRAS_PAGINAS.map((p) => (
                <li key={p.ruta}>
                  <Link href={urlSitio(p.ruta)} className="flex h-full flex-col gap-2 rounded-[20px] border border-borde bg-elevada p-5 transition hover:border-monte">
                    <span className="text-[19px] leading-6 font-bold">{p.nombre}</span>
                    <span className="text-[15px] leading-[22px] text-cuerpo">{p.resumen}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Seccion>
      </main>
      <Pie />
    </div>
  );
}
