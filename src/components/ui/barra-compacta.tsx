"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Título grande de la pantalla. En celular, cuando sale de la vista al bajar, aparece arriba una barra fina con el
 * mismo título (como el «título grande» de las apps nativas). En laptop no hace falta: la barra lateral ubica.
 */
export function TituloGrande({ children }: { children: ReactNode }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const [compacta, setCompacta] = useState(false);

  useEffect(() => {
    const el = titulo.current;
    if (!el) return;
    const observador = new IntersectionObserver(([e]) => setCompacta(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return (
    <>
      <h1 ref={titulo} className="text-[22px] leading-7 font-bold first-letter:uppercase md:text-[28px] md:leading-[34px]">
        {children}
      </h1>
      <div
        aria-hidden
        className={`fixed inset-x-0 top-0 z-20 border-b border-borde/70 pt-[env(safe-area-inset-top)] transition-[opacity,transform] duration-200 md:hidden ${
          compacta ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        {/* Fondo translúcido aparte: backdrop-filter en la barra cambiaría la referencia de lo `fixed` de adentro. */}
        <span className="absolute inset-0 -z-10 bg-pagina/85 backdrop-blur-xl backdrop-saturate-150" />
        <p className="truncate px-12 py-3 text-center text-[15px] leading-5 font-bold first-letter:uppercase">{children}</p>
      </div>
    </>
  );
}
