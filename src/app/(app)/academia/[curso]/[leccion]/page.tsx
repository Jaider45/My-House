import Link from "next/link";
import { notFound } from "next/navigation";
import { Barra, clasesBoton, cx } from "@/components/ui";
import { Icono } from "@/components/marca";
import { BotonGuia } from "@/components/guia/boton-guia";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { FormularioEstado } from "@/components/ui/formulario-estado";
import { obtenerContexto, obtenerUsuario } from "@/lib/sesion";
import { avanceCurso, claveLeccion, esVideoPropio, leccionDe, leerVistasAcademia, portadaVideo, type Bloque } from "@/lib/academia";
import { obtenerAlmacenAcademia } from "@/lib/almacenamiento";
import { cargarCursos } from "@/lib/academia/servidor";
import { armarNiveles, avanceNivel, hrefPaso, pasoDe } from "@/lib/academia/niveles";
import { MarcaPaso } from "../../marca-paso";
import { Calificar } from "./calificar";
import { guiaPorId } from "@/lib/guias";
import { calificarLeccion, marcarLeccion } from "../../acciones";
import { Repaso } from "./repaso";
import { Reproductor } from "./reproductor";

export async function generateMetadata({ params }: PageProps<"/academia/[curso]/[leccion]">) {
  const { curso, leccion } = await params;
  const { supabase } = await obtenerUsuario();
  return { title: leccionDe(await cargarCursos(supabase), curso, leccion)?.leccion.titulo ?? "Academia" };
}

/** Lección (diseño «Lección»): temario con avance a la izquierda y la lectura con su repaso a la derecha. */
export default async function Leccion({ params, searchParams }: PageProps<"/academia/[curso]/[leccion]">) {
  const [p, sp] = await Promise.all([params, searchParams]);
  const [ctx, { user, supabase }] = await Promise.all([obtenerContexto(), obtenerUsuario()]);
  const cursos = await cargarCursos(supabase);
  const l = leccionDe(cursos, p.curso, p.leccion);
  if (!l) notFound();
  const vistas = new Set(leerVistasAcademia(user.user_metadata, cursos));
  const clave = claveLeccion(l.curso.slug, l.leccion.slug);
  const vista = vistas.has(clave);
  // Con ?camino=1 el temario y «seguir» van por el nivel; sin él, por la ruta de la lección.
  const paso = sp.camino === "1" ? pasoDe(armarNiveles(cursos), l.curso.slug, l.leccion.slug) : null;
  const a = paso ? avanceNivel(paso.nivel, vistas) : avanceCurso(l.curso, vistas);
  const pasos = paso
    ? paso.nivel.pasos.map((x) => ({ clave: x.clave, titulo: x.leccion.titulo, href: hrefPaso(x) }))
    : l.curso.lecciones.map((x) => ({ clave: claveLeccion(l.curso.slug, x.slug), titulo: x.titulo, href: `/academia/${l.curso.slug}/${x.slug}` }));
  const indice = pasos.findIndex((x) => x.clave === clave);
  const anterior = pasos[indice - 1];
  const siguiente = pasos[indice + 1];

  return (
    <div className="flex flex-col gap-4">
      <Link href="/academia" className="text-sm font-semibold text-cuerpo hover:underline">
        ← Academia · {paso ? `Nivel ${paso.nivel.numero}: ${paso.nivel.titulo}` : l.curso.titulo}
      </Link>
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="order-2 flex flex-col gap-3 lg:order-1">
          <nav aria-label={paso ? "Lecciones del nivel" : "Lecciones del curso"} className="rounded-2xl border border-borde bg-elevada p-2">
            {pasos.map((x, i) => {
              const actual = x.clave === clave;
              return (
                <Link
                  key={x.clave}
                  href={x.href}
                  aria-current={actual ? "page" : undefined}
                  className={cx("flex items-center gap-2.5 rounded-[10px] p-2.5 text-sm leading-[19px]", actual ? "bg-seleccion font-bold" : "hover:bg-mosaico")}
                >
                  <MarcaPaso numero={i + 1} hecha={vistas.has(x.clave)} actual={actual} />
                  {x.titulo}
                </Link>
              );
            })}
          </nav>
          <Barra porcentaje={a.porcentaje} tono="marca" />
          <span className="text-[13px] text-tenue">
            {a.hechas} de {a.total} lecciones{a.faltanMinutos ? ` · ${a.faltanMinutos} min restantes` : " · completo"}
          </span>
        </aside>

        <article className="order-1 flex max-w-[760px] flex-col gap-[18px] lg:order-2">
          <p className="text-xs leading-4 font-bold tracking-[0.12em] uppercase">
            Lección {indice + 1} de {pasos.length} · {l.leccion.minutos} min de lectura
          </p>
          <h1 className="text-[26px] leading-8 font-bold md:text-[34px] md:leading-10">{l.leccion.titulo}</h1>
          {l.leccion.bloques.map((b, i) => (
            <Bloque key={i} b={b} titulo={l.leccion.titulo} contador={ctx.miembro.rol === "contador"} />
          ))}
          <Calificar clave={clave} accion={calificarLeccion} />
          <div className="flex flex-wrap justify-between gap-2.5 pt-2">
            {anterior ? (
              <Link href={anterior.href} className={clasesBoton("fantasma")}>
                ← Lección {indice}
              </Link>
            ) : (
              <span />
            )}
            <FormularioEstado accion={marcarLeccion} className="flex flex-col items-end gap-2">
              <input type="hidden" name="curso" value={l.curso.slug} />
              <input type="hidden" name="leccion" value={l.leccion.slug} />
              {paso && <input type="hidden" name="camino" value="1" />}
              <BotonEnviar pendiente="Guardando…">
                {siguiente ? (vista ? "Seguir →" : "Marcar como vista y seguir →") : vista ? "Volver a la Academia" : "Marcar como vista y terminar"}
              </BotonEnviar>
            </FormularioEstado>
          </div>
        </article>
      </div>
    </div>
  );
}

/** Video propio: enlace firmado de 6 horas. Si el almacén falla, la lección se sigue pudiendo leer. */
async function VideoPropio({ ruta, titulo }: { ruta: string; titulo: string }) {
  const portada = portadaVideo(ruta);
  const urls = await obtenerAlmacenAcademia()
    .then((a) => a.urlsLectura([ruta, portada], 6 * 3600))
    .catch(() => null);
  const src = urls?.get(ruta);
  if (!src) return <p className="rounded-2xl border border-borde bg-elevada px-5 py-[18px] text-sm text-cuerpo">El video no está disponible en este momento. Puedes seguir con la lectura.</p>;
  return <Reproductor key={ruta} src={src} portada={urls?.get(portada)} titulo={titulo} />;
}

/** Un bloque de la lectura. Las guías de registrar se ocultan al contador (su rol es de solo lectura). */
function Bloque({ b, titulo, contador }: { b: Bloque; titulo: string; contador: boolean }) {
  if ("p" in b) return <p className="text-[17px] leading-7 text-[#2d3a36]">{b.p}</p>;
  if ("h2" in b) return <h2 className="mt-2 text-[22px] leading-7 font-bold">{b.h2}</h2>;
  if ("video" in b && esVideoPropio(b.video.url)) return <VideoPropio ruta={b.video.url} titulo={titulo} />;
  if ("video" in b)
    return (
      <a href={b.video.url} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-2xl bg-monte px-5 py-[18px] text-arena hover:bg-monte/90">
        <span aria-hidden className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-arena text-lg text-monte">
          ▶
        </span>
        <span className="flex-1">
          <b className="text-[17px]">Ver el video</b>
          {b.video.duracion && <span className="text-sm text-sobre-monte"> · {b.video.duracion}</span>}
        </span>
      </a>
    );
  if ("plantilla" in b)
    return (
      <a href={b.plantilla.url} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-2xl border border-borde bg-elevada px-5 py-[18px] hover:bg-mosaico">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-mosaico">
          <Icono nombre="documentos" tamano={22} />
        </span>
        <span className="flex-1">
          <b className="text-[17px]">Descarga la plantilla</b>
          <br />
          <span className="text-sm text-cuerpo">{b.plantilla.titulo}</span>
        </span>
      </a>
    );
  if ("opciones" in b)
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {b.opciones.map((o) => (
          <div key={o.titulo} className="rounded-[14px] border border-borde bg-elevada p-4 text-sm leading-[21px] text-cuerpo">
            <b className="mb-1 block text-base text-tinta">{o.titulo}</b>
            {o.texto}
          </div>
        ))}
      </div>
    );
  if ("aplica" in b)
    return (
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-monte px-5 py-[18px] text-arena">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#1b4a3e]">
          <Icono nombre="meta" tamano={22} />
        </span>
        <span className="min-w-[200px] flex-1">
          <b className="text-[17px]">{b.aplica.titulo}</b>
          <br />
          <span className="text-sm text-sobre-monte">{b.aplica.texto}</span>
        </span>
        <Link href={b.aplica.href} className={clasesBoton("secundario", "border-arena bg-arena text-monte hover:bg-arena/90")}>
          {b.aplica.boton}
        </Link>
      </div>
    );
  if ("guia" in b) {
    const g = guiaPorId(b.guia.id);
    if (!g || (contador && g.para !== "todos")) return null;
    return (
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-borde bg-elevada px-5 py-[18px]">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-mosaico">
          <Icono nombre={g.icono} tamano={22} />
        </span>
        <span className="min-w-[200px] flex-1">
          <b className="text-[17px]">Hazlo con la guía: {g.titulo.toLowerCase()}</b>
          <br />
          <span className="text-sm text-cuerpo">{b.guia.texto}</span>
        </span>
        <BotonGuia id={g.id} compacto={false} variante="primario">
          Empezar la guía
        </BotonGuia>
      </div>
    );
  }
  return <Repaso {...b.quiz} />;
}
