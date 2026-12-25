import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icono, Logo, type NombreIcono } from "@/components/marca";
import { urlApp, urlSitio } from "@/lib/dominios";
import { MenuMovil } from "./menu-movil";

/**
 * Piezas de las landings del dominio principal (diseño «Landing*» del lienzo «My House — Pantallas webapp»).
 * Componentes de servidor sin estado: las páginas son estáticas y no tocan la sesión.
 */

export const REGISTRO = urlApp("/registro");
export const INGRESO = urlApp("/ingresar");

/**
 * Metadatos comunes de una landing indexable. `imagen` es la tarjeta para compartir (public/og/<imagen>.png,
 * 1200×630; se rehacen con `scripts/og-landings.mjs`). Títulos de hasta ~60 caracteres y descripciones de hasta ~155.
 */
export function metadatosLanding(ruta: string, titulo: string, descripcion: string, imagen: string): Metadata {
  const url = urlSitio(ruta);
  const og = { url: urlSitio(`/og/${imagen}.png`), width: 1200, height: 630, alt: titulo };
  return {
    title: { absolute: titulo },
    description: descripcion,
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "es_CO", siteName: "My House", title: titulo, description: descripcion, url, images: [og] },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: [og.url] },
  };
}

export function DatosEstructurados({ datos }: { datos: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos) }} />;
}

type TipoBoton = "primario" | "teja" | "fantasma" | "claro" | "fantasma-claro";
const ESTILO_BOTON: Record<TipoBoton, string> = {
  primario: "bg-monte text-arena hover:bg-[#1b4a3e]",
  teja: "bg-teja text-[#1b130f] hover:brightness-105",
  fantasma: "border border-cuerpo text-tinta hover:bg-tinta/5",
  claro: "bg-arena text-monte hover:bg-white",
  "fantasma-claro": "border border-[#9fb8b0] text-arena hover:bg-arena/10",
};

/** Botón grande de las landings (56 px; 44 px con `chico`). En celular ocupa el ancho salvo `chico`. */
export function boton(tipo: TipoBoton, chico = false) {
  const tam = chico ? "h-11 px-[18px] text-[15px]" : "h-14 w-full px-7 text-[17px] sm:w-auto";
  return `inline-flex items-center justify-center gap-2.5 rounded-xl font-bold whitespace-nowrap transition ${tam} ${ESTILO_BOTON[tipo]}`;
}

const FONDO = {
  pagina: "bg-pagina",
  blanca: "bg-elevada",
  arena: "bg-arena",
  oscura: "bg-monte text-arena",
} as const;
export type Fondo = keyof typeof FONDO;

export function Seccion({ fondo = "pagina", id, className = "", children, etiqueta }: { fondo?: Fondo; id?: string; className?: string; children: ReactNode; etiqueta?: string }) {
  return (
    <section id={id} aria-label={etiqueta} className={`${FONDO[fondo]} py-14 md:py-24 ${className}`} data-fondo={fondo}>
      <div className="mx-auto max-w-[1200px] px-5 md:px-10">{children}</div>
    </section>
  );
}

export function Antetitulo({ children, claro }: { children: ReactNode; claro?: boolean }) {
  return <p className={`mb-3.5 text-[13px] leading-4 font-bold tracking-[0.12em] uppercase ${claro ? "text-arena" : "text-tinta"}`}>{children}</p>;
}

export const H1 = "text-[38px] leading-[1.04] font-bold tracking-[-0.02em] md:text-[64px]";
export const H2 = "text-[30px] leading-[1.1] font-bold tracking-[-0.01em] md:text-[44px]";
export const H3 = "text-[22px] leading-7 font-bold";
export const ENTRADA = "text-[17px] leading-[26px] md:text-xl md:leading-[30px]";
export const PARRAFO = "text-base leading-[25px]";

export function Check({ children, oscuro }: { children: ReactNode; oscuro?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 text-[15px] leading-[22px]">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`mt-0.5 flex-none ${oscuro ? "text-teja" : "text-ok"}`}>
        <path d="M5 12l5 5 9-10" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function Tarjeta({ children, className = "", oscura }: { children: ReactNode; className?: string; oscura?: boolean }) {
  return <div className={`flex flex-col gap-3 rounded-[20px] border p-5 md:p-7 ${oscura ? "border-[#1b4a3e] bg-[#1b4a3e] text-arena" : "border-borde bg-elevada"} ${className}`}>{children}</div>;
}

export function IconoCaja({ nombre, blanco }: { nombre: NombreIcono; blanco?: boolean }) {
  return (
    <span className={`flex size-12 items-center justify-center rounded-xl ${blanco ? "bg-elevada" : "bg-mosaico"}`}>
      <Icono nombre={nombre} tamano={24} />
    </span>
  );
}

export function Preguntas({ lista }: { lista: { p: string; r: string }[] }) {
  return (
    <div className="border-t border-borde">
      {lista.map((q, i) => (
        <details key={q.p} open={i === 0} className="group border-b border-borde py-5">
          <summary className="flex cursor-pointer list-none justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
            {q.p}
            <span aria-hidden="true" className="text-2xl leading-none text-cuerpo group-open:hidden">
              +
            </span>
            <span aria-hidden="true" className="hidden text-2xl leading-none text-cuerpo group-open:inline">
              −
            </span>
          </summary>
          <p className="mt-3 text-base leading-[25px] text-cuerpo">{q.r}</p>
        </details>
      ))}
    </div>
  );
}

/** Datos para el JSON-LD de preguntas frecuentes (Google las puede mostrar en los resultados). */
export function datosPreguntas(lista: { p: string; r: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: lista.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
  };
}

/** Marco de navegador para una maqueta de la app. */
export function Ventana({ titulo, children, className = "" }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-borde bg-pagina shadow-[0_30px_80px_rgba(20,61,51,0.18)] ${className}`} aria-hidden="true">
      <div className="flex h-[34px] items-center gap-1.5 border-b border-borde bg-elevada px-3.5">
        <i className="size-2.5 rounded-full bg-pista" />
        <i className="size-2.5 rounded-full bg-pista" />
        <i className="size-2.5 rounded-full bg-pista" />
        <span className="ml-3 rounded-md bg-pagina px-2.5 py-0.5 text-xs text-tenue">{titulo}</span>
      </div>
      {children}
    </div>
  );
}

/** Marco de celular para una maqueta de la app. */
export function Telefono({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`w-[300px] flex-none rounded-[40px] bg-[#0e2c25] p-2.5 shadow-[0_30px_70px_rgba(20,61,51,0.25)] ${className}`} aria-hidden="true">
      <div className="h-[580px] overflow-hidden rounded-[31px] bg-pagina">{children}</div>
    </div>
  );
}

type Enlace = { href: string; texto: string };

export function Encabezado({ enlaces, cta, oscuro }: { enlaces: Enlace[]; cta: Enlace; oscuro?: boolean }) {
  return (
    <nav aria-label="Principal" className="flex items-center justify-between gap-4 py-5">
      <Link href={urlSitio("/")} aria-label="My House, inicio">
        <Logo alto={34} negativo={oscuro} />
      </Link>
      <div className="flex items-center gap-3 text-[15px] font-semibold md:gap-7">
        {enlaces.map((e) => (
          <a key={e.href} href={e.href} className={`hidden hover:underline md:inline ${oscuro ? "text-arena" : "text-tinta"}`}>
            {e.texto}
          </a>
        ))}
        <a href={cta.href} className={boton(oscuro ? "claro" : "primario", true)}>
          {cta.texto}
        </a>
        <MenuMovil enlaces={enlaces} oscuro={oscuro} />
      </div>
    </nav>
  );
}

/**
 * Tarjeta que lleva a otra página: blanca, con flecha y realce al pasar el mouse, para que no se confunda con los
 * recuadros que solo informan.
 */
export function TarjetaEnlace({ href, titulo, texto, icono }: { href: string; titulo: string; texto: string; icono?: NombreIcono }) {
  return (
    <Link
      href={href}
      className="group flex h-full items-start gap-4 rounded-[20px] border border-borde bg-elevada p-5 shadow-[0_1px_2px_rgba(14,44,37,0.06)] transition hover:-translate-y-0.5 hover:border-monte hover:shadow-[0_8px_24px_rgba(14,44,37,0.10)] focus-visible:border-monte"
    >
      {icono ? (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mosaico">
          <Icono nombre={icono} tamano={22} />
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-[18px] leading-6 font-bold">{titulo}</span>
        <span className="text-[15px] leading-[22px] text-cuerpo">{texto}</span>
      </span>
      <span aria-hidden="true" className="mt-0.5 text-xl leading-6 text-monte transition group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

export function Pie() {
  return (
    <footer className="bg-[#0e2c25] py-10 text-sm text-[#b9c8c2]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 md:flex-row md:items-start md:justify-between md:px-10">
        <div className="flex flex-col gap-3">
          <Logo alto={28} negativo />
          <span>Finanzas del hogar, hechas en Colombia.</span>
        </div>
        <nav aria-label="Pie de página" className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
          <Link href={urlSitio("/")} className="hover:text-arena">
            Número mínimo del hogar
          </Link>
          <Link href={urlSitio("/declarar-renta")} className="hover:text-arena">
            ¿Me toca declarar renta?
          </Link>
          <Link href={urlSitio("/whatsapp")} className="hover:text-arena">
            Registrar por WhatsApp
          </Link>
          <Link href={urlSitio("/plantillas-de-ahorro")} className="hover:text-arena">
            Plantillas de ahorro
          </Link>
          <Link href={urlSitio("/calculadoras")} className="hover:text-arena">
            Calculadoras gratis
          </Link>
          <Link href={urlSitio("/calculadora-de-liquidacion")} className="hover:text-arena">
            Calculadora de liquidación
          </Link>
          <Link href={urlSitio("/calculadora-de-prima")} className="hover:text-arena">
            Calculadora de prima
          </Link>
          <Link href={urlSitio("/salario-minimo-2027")} className="hover:text-arena">
            Salario mínimo 2027
          </Link>
          <Link href={urlSitio("/simulador-de-credito")} className="hover:text-arena">
            Simulador de crédito
          </Link>
          <Link href={urlSitio("/regla-50-30-20")} className="hover:text-arena">
            Presupuesto 50/30/20
          </Link>
          <Link href={urlSitio("/terminos")} className="hover:text-arena">
            Términos
          </Link>
          <Link href={urlSitio("/privacidad")} className="hover:text-arena">
            Privacidad y datos (Ley 1581)
          </Link>
          <a href={INGRESO} className="hover:text-arena">
            Entrar
          </a>
        </nav>
      </div>
    </footer>
  );
}

type Miga = { texto: string; href?: string };

/** Migas de pan (Inicio › Calculadoras › …). La última es la página actual y no lleva enlace. */
export function Migas({ items }: { items: Miga[] }) {
  return (
    <nav aria-label="Estás en" className="pt-1 text-[14px] leading-5 text-cuerpo">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((m, i) => (
          <li key={m.texto} className="flex items-center gap-2">
            {i ? <span aria-hidden="true">›</span> : null}
            {m.href ? (
              <Link href={m.href} className="underline-offset-2 hover:text-tinta hover:underline">
                {m.texto}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold text-tinta">
                {m.texto}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** JSON-LD BreadcrumbList de las migas (la última sin enlace usa `actual`). */
export function datosMigas(items: Miga[], actual: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.texto, item: m.href ?? actual })),
  };
}
