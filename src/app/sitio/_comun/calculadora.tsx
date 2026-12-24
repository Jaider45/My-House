"use client";

import { useState } from "react";

/**
 * Calculadora «¿Me toca declarar?» de la landing de renta. Orientativa: compara tres cifras con los topes en pesos
 * del año (UVT × tope, decisión de topes en UVT); la app lo hace sola con lo registrado.
 */

type Tope = { clave: string; nombre: string; tope: number; max: number; inicial: number };

const formato = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

const NIVELES = [
  { etiqueta: "Bajo el tope", chip: "bg-ok-fondo text-ok-tinta" },
  { etiqueta: "Cerca", chip: "bg-alerta-fondo text-alerta-tinta" },
  { etiqueta: "Obligado", chip: "bg-error-fondo text-error-tinta" },
];

const RESULTADOS = [
  { texto: "Con estas cifras no estarías obligado. Igual conviene vigilar los otros topes: consignaciones y compras totales también cuentan.", clase: "bg-ok-fondo text-ok-tinta" },
  { texto: "Estás cerca de un tope. Empieza a guardar soportes desde ya.", clase: "bg-alerta-fondo text-alerta-tinta" },
  { texto: "Superas al menos un tope: te tocaría declarar renta el año siguiente.", clase: "bg-error-fondo text-error-tinta" },
];

export function CalculadoraRenta({ topes, cta, anio }: { topes: Tope[]; cta: { href: string; texto: string }; anio: number }) {
  const [valores, setValores] = useState<Record<string, number>>(() => Object.fromEntries(topes.map((t) => [t.clave, t.inicial])));
  const filas = topes.map((t) => {
    const p = valores[t.clave] / t.tope;
    return { ...t, valor: valores[t.clave], nivel: p >= 1 ? 2 : p >= 0.8 ? 1 : 0 };
  });
  const r = RESULTADOS[Math.max(...filas.map((f) => f.nivel))];
  return (
    <div className="flex flex-col gap-[18px] rounded-3xl border border-borde bg-elevada p-5 text-tinta md:p-8">
      {filas.map((f) => (
        <div key={f.clave} className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <label htmlFor={`calc-${f.clave}`} className="text-[15px] font-bold">
              {f.nombre}
            </label>
            <b className="text-xl tabular-nums">{formato.format(f.valor)}</b>
          </div>
          <input
            id={`calc-${f.clave}`}
            type="range"
            min={0}
            max={f.max}
            step={1_000_000}
            value={f.valor}
            onChange={(e) => setValores((v) => ({ ...v, [f.clave]: Number(e.target.value) }))}
            className="h-7 w-full accent-monte"
            aria-valuetext={formato.format(f.valor)}
          />
          <div className="flex justify-between gap-2.5 text-[13px] text-cuerpo">
            <span>
              Tope {anio}: {formato.format(f.tope)}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${NIVELES[f.nivel].chip}`}>{NIVELES[f.nivel].etiqueta}</span>
          </div>
        </div>
      ))}
      <p aria-live="polite" className={`rounded-[14px] px-[18px] py-4 text-[17px] leading-6 font-bold ${r.clase}`}>
        {r.texto}
      </p>
      <a href={cta.href} className="inline-flex h-14 items-center justify-center rounded-xl bg-monte px-7 text-[17px] font-bold text-arena hover:bg-[#1b4a3e]">
        {cta.texto}
      </a>
    </div>
  );
}
