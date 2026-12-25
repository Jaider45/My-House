import type { Metadata } from "next";
import Link from "next/link";
import { urlSitio } from "@/lib/dominios";
import {
  Antetitulo, DatosEstructurados, Encabezado, ENTRADA, H1, H2, H3, metadatosLanding, PARRAFO, Pie, Preguntas, REGISTRO, Seccion, boton, datosPreguntas, type Fondo,
} from "../piezas";
import { Calculadora } from "./calculadora";
import type { Contenido, Bloque } from "./tipos";
import { PlanDeudas } from "./deudas";
import { ListaMercado } from "./mercado";
import { HERRAMIENTAS, OTRAS_PAGINAS } from "./contenidos";

/**
 * Plantilla de las herramientas del sitio (calculadoras y guías con herramienta, decisión 60). Cada página en
 * `src/app/sitio/<ruta>/page.tsx` solo elige su contenido de `contenidos/`. Herramienta arriba, explicación después,
 * preguntas con JSON-LD, enlaces a las herramientas relacionadas y fuentes.
 */

export function metadatosHerramienta(h: Contenido): Metadata {
  return metadatosLanding(h.ruta, h.titulo, h.descripcion, h.imagen ?? h.ruta.slice(1));
}

function Herramienta({ h }: { h: Contenido }) {
  if (h.herramienta === "deudas") return <PlanDeudas />;
  if (h.herramienta === "mercado") return <ListaMercado />;
  return <Calculadora id={h.herramienta} />;
}

function Tabla({ tabla }: { tabla: NonNullable<Bloque["tabla"]> }) {
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-borde">
      <table className="w-full border-collapse bg-elevada text-[14px] md:text-[15px]">
        <thead>
          <tr className="text-left text-[12px] tracking-[0.06em] text-cuerpo uppercase md:text-[13px]">
            {tabla.columnas.map((c) => (
              <th key={c} scope="col" className="border-b border-divisor px-3 py-3 md:px-[18px]">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tabla.filas.map((f) => (
            <tr key={f.join("|")}>
              {f.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="border-b border-divisor px-3 py-3 text-left font-bold md:px-[18px]">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="border-b border-divisor px-3 py-3 tabular-nums md:px-[18px]">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SeccionBloque({ b, fondo }: { b: Bloque; fondo: Fondo }) {
  const cabeza = (
    <div className="flex flex-col gap-5">
      {b.antetitulo ? <Antetitulo>{b.antetitulo}</Antetitulo> : null}
      <h2 className={H2}>{b.h2}</h2>
      {b.entrada ? <p className={`${ENTRADA} text-cuerpo`}>{b.entrada}</p> : null}
    </div>
  );
  const cuerpo = (
    <div className="flex flex-col gap-5">
      {b.parrafos?.map((p) => (
        <p key={p.slice(0, 40)} className={`${PARRAFO} text-cuerpo`}>
          {p}
        </p>
      ))}
      {b.formula ? <p className="rounded-2xl border border-borde bg-pagina px-5 py-4 text-[17px] leading-7 font-bold">{b.formula}</p> : null}
      {b.pasos ? (
        <ol className="flex flex-col gap-7">
          {b.pasos.map(([h, p], i) => (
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
      ) : null}
      {b.lista ? (
        <ul className="flex flex-col gap-3">
          {b.lista.map(([h, p]) => (
            <li key={h} className="rounded-2xl border border-borde bg-pagina p-4">
              <p className="text-[17px] font-bold">{h}</p>
              <p className={`${PARRAFO} mt-1 text-cuerpo`}>{p}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
  return (
    <Seccion fondo={fondo} id={b.id}>
      {b.tabla && !b.parrafos && !b.pasos && !b.lista ? (
        <div className="flex flex-col gap-8">
          <div className="max-w-[760px]">{cabeza}</div>
          <Tabla tabla={b.tabla} />
          {b.pie ? <p className="text-sm text-cuerpo">{b.pie}</p> : null}
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
            <div className="md:sticky md:top-8">{cabeza}</div>
            {cuerpo}
          </div>
          {b.tabla ? <Tabla tabla={b.tabla} /> : null}
          {b.pie ? <p className="text-sm text-cuerpo">{b.pie}</p> : null}
        </div>
      )}
    </Seccion>
  );
}

function datosAplicacion(h: Contenido) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: h.nombre,
    url: urlSitio(h.ruta),
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    inLanguage: "es-CO",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "COP" },
    publisher: { "@type": "Organization", name: "My House", url: urlSitio("/") },
  };
}

export function PaginaHerramienta({ h }: { h: Contenido }) {
  const todas: Pick<Contenido, "ruta" | "nombre" | "resumen">[] = [...Object.values(HERRAMIENTAS), ...OTRAS_PAGINAS];
  const relacionadas = h.relacionadas.map((r) => todas.find((x) => x.ruta === r)).filter((x) => !!x);
  const fondos: Fondo[] = ["blanca", "pagina"];
  return (
    <div className="min-h-dvh bg-pagina text-tinta">
      <DatosEstructurados datos={datosPreguntas(h.preguntas)} />
      <DatosEstructurados datos={datosAplicacion(h)} />
      <main>
        <section className="bg-arena print:bg-white">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <div className="print:hidden">
              <Encabezado
                enlaces={[
                  { href: "#herramienta", texto: h.verbo },
                  { href: `#${h.bloques[0]?.id ?? "preguntas"}`, texto: "Cómo funciona" },
                  { href: urlSitio("/calculadoras"), texto: "Más calculadoras" },
                ]}
                cta={{ href: REGISTRO, texto: "Probar My House" }}
              />
              <div className="flex max-w-[860px] flex-col gap-5 pt-6 pb-10 md:pt-12 md:pb-14">
                <span className="inline-flex min-h-8 items-center self-start rounded-full border border-borde bg-elevada px-3.5 py-1 text-sm font-semibold">{h.chip}</span>
                <h1 className={H1}>
                  {h.h1[0]}
                  {h.h1[1] ? <span className="text-teja">{h.h1[1]}</span> : null}
                  {h.h1[2] ?? ""}
                </h1>
                <p className={`${ENTRADA} text-cuerpo`}>{h.entrada}</p>
              </div>
            </div>
            <div id="herramienta" className="scroll-mt-6 pb-14 md:pb-24">
              <Herramienta h={h} />
            </div>
          </div>
        </section>

        <div className="print:hidden">
          {h.bloques.map((b, i) => (
            <SeccionBloque key={b.h2} b={b} fondo={fondos[i % 2]} />
          ))}

          <Seccion fondo="oscura">
            <div className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
              <div className="flex flex-col gap-5">
                <Antetitulo claro>{h.cta.antetitulo}</Antetitulo>
                <h2 className={H2}>{h.cta.h2}</h2>
              </div>
              <div className="flex flex-col gap-5">
                <p className={`${ENTRADA} text-sobre-monte`}>{h.cta.texto}</p>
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

          <Seccion fondo="blanca" id="preguntas">
            <div className="grid items-start gap-7 md:grid-cols-2 md:gap-14">
              <div className="flex flex-col gap-4">
                <Antetitulo>Preguntas frecuentes</Antetitulo>
                <h2 className={H2}>{h.tituloPreguntas}</h2>
              </div>
              <Preguntas lista={h.preguntas} />
            </div>
          </Seccion>

          {relacionadas.length ? (
            <Seccion>
              <div className="flex flex-col gap-8">
                <div className="max-w-[760px]">
                  <Antetitulo>Sigue con</Antetitulo>
                  <h2 className={H2}>Otras herramientas gratis</h2>
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {relacionadas.map((r) => (
                    <li key={r.ruta}>
                      <Link href={urlSitio(r.ruta)} className="flex h-full flex-col gap-2 rounded-[20px] border border-borde bg-elevada p-5 transition hover:border-monte">
                        <span className="text-[19px] leading-6 font-bold">{r.nombre}</span>
                        <span className="text-[15px] leading-[22px] text-cuerpo">{r.resumen}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Seccion>
          ) : null}

          <section className="border-t border-borde bg-pagina py-10">
            <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 text-[14px] leading-[22px] text-cuerpo md:px-10">
              <p>
                <b className="text-tinta">Actualizado:</b> {h.actualizado}. {h.aviso ?? "Es una orientación con las reglas generales; tu contrato, tu entidad o tu contador tienen la última palabra en casos especiales."}
              </p>
              {h.fuentes.length ? (
                <p>
                  <b className="text-tinta">Fuentes:</b>{" "}
                  {h.fuentes.map((f, i) => (
                    <span key={f.url}>
                      {i ? " · " : ""}
                      <a href={f.url} className="underline hover:text-tinta" rel="noopener" target="_blank">
                        {f.texto}
                      </a>
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          </section>
        </div>
      </main>
      <div className="print:hidden">
        <Pie />
      </div>
    </div>
  );
}
