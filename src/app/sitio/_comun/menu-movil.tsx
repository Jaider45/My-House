"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Menú del encabezado de las landings en celular (en computador los enlaces se ven en línea). Se cierra al elegir un
 * enlace, con Escape o al tocar fuera.
 */
export function MenuMovil({ enlaces, oscuro }: { enlaces: { href: string; texto: string }[]; oscuro?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [abierto]);

  if (!enlaces.length) return null;
  return (
    <div ref={caja} className="relative md:hidden">
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
        onClick={() => setAbierto((a) => !a)}
        className={`flex size-11 items-center justify-center rounded-xl border ${oscuro ? "border-[#9fb8b0] text-arena" : "border-borde bg-elevada text-tinta"}`}
      >
        <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
          {abierto ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {abierto ? (
        <ul id={id} className="absolute top-[52px] right-0 z-50 flex w-[min(280px,calc(100vw-40px))] flex-col rounded-2xl border border-borde bg-elevada p-2 text-tinta shadow-[0_12px_32px_rgba(14,44,37,0.18)]">
          {enlaces.map((e) => (
            <li key={e.href}>
              <a href={e.href} onClick={() => setAbierto(false)} className="flex min-h-12 items-center rounded-xl px-4 text-[16px] font-semibold hover:bg-pagina">
                {e.texto}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
