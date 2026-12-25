import { urlSitio } from "@/lib/dominios";
import { ANIO, AUXILIO_TRANSPORTE, JORNADA_SEMANAL, SMMLV, UVT, UVT_ES_PROYECTO } from "@/lib/calculadoras/laboral";
import { GRUPOS, HERRAMIENTAS, ICONOS_RUTA, OTRAS_PAGINAS, POPULARES } from "../_comun/herramientas/contenidos";
import { Antetitulo, DatosEstructurados, datosMigas, Encabezado, ENTRADA, H1, H2, metadatosLanding, Migas, Pie, REGISTRO, Seccion, TarjetaEnlace } from "../_comun/piezas";
import type { Contenido } from "../_comun/herramientas/tipos";
import { BuscadorCalculadoras } from "./buscador";

/** Índice de las herramientas gratis del sitio (myhousecol.co/calculadoras): enlaza todas para Google y las personas. */

const TITULO = `Calculadoras gratis de dinero y trabajo ${ANIO} | My House`;
const DESCRIPCION = `Calculadoras gratis para Colombia ${ANIO}: liquidación, cesantías, prima, horas extras, salario neto, créditos, CDT, 4×1000, presupuesto y deudas.`;

export const metadata = metadatosLanding("/calculadoras", TITULO, DESCRIPCION, "calculadoras");

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

const CIFRAS: [string, string][] = [
  ["Salario mínimo", pesos(SMMLV)],
  ["Auxilio de transporte", pesos(AUXILIO_TRANSPORTE)],
  ["Mínimo + auxilio", pesos(SMMLV + AUXILIO_TRANSPORTE)],
  [`UVT ${ANIO}${UVT_ES_PROYECTO ? " (proyecto DIAN)" : ""}`, pesos(UVT)],
  ["Jornada máxima", `${JORNADA_SEMANAL} horas a la semana`],
  ["Intereses de cesantías", "12 % al año"],
];

const CONFIANZA: [string, string][] = [
  ["Reglas oficiales", "Código Sustantivo del Trabajo, decretos del Ministerio del Trabajo, DIAN y Superfinanciera. Cada calculadora cita sus fuentes al final."],
  [`Cifras de ${ANIO}`, "Salario mínimo, auxilio y jornada ya actualizados. Cada página dice la fecha de su última revisión."],
  ["Tus datos no salen", "Todo se calcula en tu navegador: no pedimos registro, no guardamos ni enviamos lo que escribes."],
];

const MIGAS = [{ texto: "Inicio", href: urlSitio("/") }, { texto: "Calculadoras" }];

export default function LandingCalculadoras() {
  const todas: (Pick<Contenido, "ruta" | "nombre" | "resumen"> & Partial<Pick<Contenido, "titulo" | "descripcion">>)[] = [...Object.values(HERRAMIENTAS), ...OTRAS_PAGINAS];
  const items = todas.map((h) => {
    const texto = `${h.resumen} ${h.titulo ?? ""} ${h.descripcion ?? ""}`;
    return { href: urlSitio(h.ruta), nombre: h.nombre, resumen: h.resumen, icono: ICONOS_RUTA[h.ruta], claves: /salario/i.test(texto) ? `${texto} sueldo` : texto };
  });
  const populares = POPULARES.map(([k, nombre]) => ({ href: urlSitio(HERRAMIENTAS[k].ruta), nombre }));

  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <DatosEstructurados datos={datosMigas(MIGAS, urlSitio("/calculadoras"))} />
      <main>
        <BuscadorCalculadoras
          items={items}
          populares={populares}
          cabecera={
            <>
              <Encabezado enlaces={[...GRUPOS.map((g, i) => ({ href: `#grupo-${i}`, texto: g.titulo })), { href: "#como-calculamos", texto: "Cómo calculamos" }]} cta={{ href: REGISTRO, texto: "Probar My House" }} />
              <Migas items={MIGAS} />
            </>
          }
          titulo={
            <>
              <span className="inline-flex min-h-8 items-center self-start rounded-full border border-borde bg-elevada px-3.5 py-1 text-sm font-semibold">Gratis · Sin registrarte · Actualizadas a {ANIO}</span>
              <h1 className={H1}>
                Calculadoras <span className="text-teja">para las cuentas de la casa</span>
              </h1>
              <p className={`${ENTRADA} text-cuerpo`}>Lo que te deben en el trabajo, lo que cuesta un crédito y cómo repartir la plata del mes, con las cifras de {ANIO}.</p>
            </>
          }
          lateral={
            <aside aria-labelledby="cifras" className="rounded-3xl bg-monte p-5 text-arena md:p-6 lg:mt-14">
              <h2 id="cifras" className="text-[13px] font-bold tracking-[0.12em] uppercase">
                Cifras {ANIO} en Colombia
              </h2>
              <dl className="mt-3 flex flex-col divide-y divide-[#2c5c50]">
                {CIFRAS.map(([e, v]) => (
                  <div key={e} className="flex items-baseline justify-between gap-4 py-2.5">
                    <dt className="text-[15px] text-sobre-monte">{e}</dt>
                    <dd className="text-right text-[16px] font-bold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          }
        >
          {GRUPOS.map((g, i) => (
            <Seccion key={g.titulo} id={`grupo-${i}`} fondo={i % 2 ? "blanca" : "pagina"} className="scroll-mt-4">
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
                        <TarjetaEnlace href={urlSitio(h.ruta)} titulo={h.nombre} texto={h.resumen} icono={ICONOS_RUTA[h.ruta]} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Seccion>
          ))}
        </BuscadorCalculadoras>

        <Seccion fondo="arena" id="como-calculamos" className="scroll-mt-4">
          <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-14">
            <div>
              <Antetitulo>Por qué confiar</Antetitulo>
              <h2 className={H2}>Cómo hacemos las cuentas</h2>
            </div>
            <ul className="flex flex-col gap-6">
              {CONFIANZA.map(([t, p]) => (
                <li key={t} className="border-l-[3px] border-teja pl-5">
                  <p className="text-[18px] font-bold">{t}</p>
                  <p className="mt-1 text-base leading-[25px] text-cuerpo">{p}</p>
                </li>
              ))}
            </ul>
          </div>
        </Seccion>

        <Seccion fondo="blanca">
          <div className="flex flex-col gap-6">
            <h2 className={H2}>También te puede servir</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {OTRAS_PAGINAS.map((p) => (
                <li key={p.ruta}>
                  <TarjetaEnlace href={urlSitio(p.ruta)} titulo={p.nombre} texto={p.resumen} icono={ICONOS_RUTA[p.ruta]} />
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
