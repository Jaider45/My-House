"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NombreIcono } from "@/components/marca";
import { evento } from "../_comun/medicion";
import { TarjetaEnlace } from "../_comun/piezas";

/**
 * Buscador del índice de calculadoras. Mientras hay texto muestra solo lo que coincide (sin tildes ni mayúsculas);
 * vacío, muestra los grupos (`children`, que vienen del servidor y son lo que indexa Google).
 */

type Item = { href: string; nombre: string; resumen: string; icono?: NombreIcono; claves: string };

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/×/g, "x");

type Props = {
  items: Item[];
  populares: { href: string; nombre: string }[];
  /** Encabezado y migas, arriba de todo. */
  cabecera: ReactNode;
  /** Chip, título y entrada: el buscador va justo debajo. */
  titulo: ReactNode;
  /** Caja al lado (debajo en celular). */
  lateral: ReactNode;
  children: ReactNode;
};

export function BuscadorCalculadoras({ items, populares, cabecera, titulo, lateral, children }: Props) {
  const [q, setQ] = useState("");
  const palabras = normal(q).split(/\s+/).filter(Boolean);
  const hallados = palabras.length ? items.filter((i) => palabras.every((p) => normal(`${i.nombre} ${i.claves}`).includes(p))) : [];
  const enviado = useRef("");

  // Búsqueda (evento recomendado «search» de GA4) cuando la persona deja de escribir 1,2 s; sin repetir el mismo texto.
  const termino = palabras.join(" ");
  const cuantos = hallados.length;
  useEffect(() => {
    if (termino.length < 2 || termino === enviado.current) return;
    const t = setTimeout(() => {
      enviado.current = termino;
      evento("search", { search_term: termino.slice(0, 60), resultados: cuantos });
    }, 1200);
    return () => clearTimeout(t);
  }, [termino, cuantos]);

  return (
    <>
      <section className="bg-arena">
        <div className="mx-auto max-w-[1200px] px-5 md:px-10">
          {cabecera}
          <div className="grid items-start gap-8 pt-5 pb-14 md:pt-10 md:pb-20 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
            <div className="flex flex-col gap-5">
              {titulo}
              <div className="mt-2 flex flex-col gap-4 rounded-3xl border border-borde bg-elevada p-5 shadow-[0_8px_24px_rgba(14,44,37,0.08)] md:p-6">
                <label htmlFor="buscar-calculadora" className="text-[15px] font-bold">
                  ¿Qué quieres calcular?
                </label>
                <div className="relative">
                  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-cuerpo">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M20 20l-3.5-3.5" />
                  </svg>
                  <input
                    id="buscar-calculadora"
                    type="search"
                    autoComplete="off"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Ej.: prima, liquidación, crédito, CDT"
                    className="h-14 w-full rounded-2xl border border-borde bg-pagina pr-4 pl-12 text-[17px] text-tinta outline-none focus:border-monte focus:ring-2 focus:ring-monte/20"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-cuerpo">Las más usadas:</span>
                  {populares.map((p) => (
                    <a key={p.href} href={p.href} onClick={() => evento("clic_popular", { herramienta: p.nombre })} className="inline-flex min-h-10 items-center rounded-full border border-borde bg-pagina px-3.5 text-[14px] font-semibold hover:border-monte">
                      {p.nombre}
                    </a>
                  ))}
                </div>
              </div>
            </div>
            {lateral}
          </div>
        </div>
      </section>

      {palabras.length ? (
        <section className="py-10 md:py-14" aria-live="polite">
          <div className="mx-auto max-w-[1200px] px-5 md:px-10">
            <p className="mb-5 text-[15px] font-semibold text-cuerpo">
              {hallados.length ? `${hallados.length} ${hallados.length === 1 ? "resultado" : "resultados"} para «${q.trim()}»` : `No encontramos «${q.trim()}». Prueba con otra palabra, como «sueldo» o «ahorro».`}
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {hallados.map((h) => (
                <li key={h.href}>
                  <TarjetaEnlace href={h.href} titulo={h.nombre} texto={h.resumen} icono={h.icono} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        children
      )}
    </>
  );
}
