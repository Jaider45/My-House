"use client";

import { useId, useState, type ReactNode } from "react";

/** Pestañas «Por dentro» de la landing: cambia la maqueta que se ve (los paneles llegan ya armados del servidor). */
export function VistasApp({ vistas }: { vistas: { nombre: string; texto: string; panel: ReactNode }[] }) {
  const [activa, setActiva] = useState(0);
  const id = useId();
  const v = vistas[activa];
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div role="tablist" aria-label="Vistas de la app" className="flex flex-wrap justify-center gap-1 rounded-2xl bg-pista p-1">
        {vistas.map((x, i) => (
          <button
            key={x.nombre}
            type="button"
            role="tab"
            id={`${id}-t${i}`}
            aria-selected={i === activa}
            aria-controls={`${id}-p`}
            onClick={() => setActiva(i)}
            className={`h-11 rounded-xl px-[18px] text-[15px] font-semibold transition ${i === activa ? "bg-elevada text-tinta shadow-sm" : "text-cuerpo hover:text-tinta"}`}
          >
            {x.nombre}
          </button>
        ))}
      </div>
      <p className="max-w-[620px] text-center text-base leading-[25px] text-cuerpo">{v.texto}</p>
      <div id={`${id}-p`} role="tabpanel" aria-labelledby={`${id}-t${activa}`} className="w-full max-w-[640px]">
        <div className="overflow-hidden rounded-2xl border border-borde bg-pagina shadow-[0_30px_80px_rgba(20,61,51,0.18)]">
          <div className="flex h-[34px] items-center gap-1.5 border-b border-borde bg-elevada px-3.5" aria-hidden="true">
            <i className="size-2.5 rounded-full bg-pista" />
            <i className="size-2.5 rounded-full bg-pista" />
            <i className="size-2.5 rounded-full bg-pista" />
            <span className="ml-3 rounded-md bg-pagina px-2.5 py-0.5 text-xs text-cuerpo">My House · {v.nombre}</span>
          </div>
          <div aria-hidden="true">{v.panel}</div>
        </div>
      </div>
    </div>
  );
}
