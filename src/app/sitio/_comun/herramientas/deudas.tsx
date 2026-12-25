"use client";

import { useId, useState } from "react";
import { planDeudas, type Deuda } from "@/lib/calculadoras/finanzas";

/** Plan para salir de deudas (landing /como-salir-de-deudas): compara bola de nieve y avalancha en el navegador. */

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
const miles = (t: string) => Number(t.replace(/\D/g, "").slice(0, 11)) || 0;
const ENTRADA = "h-11 w-full rounded-xl border border-borde bg-pagina px-3 text-[16px] text-tinta tabular-nums outline-none focus:border-monte focus:ring-2 focus:ring-monte/20";

type Fila = Deuda & { id: number };

const EJEMPLO: Fila[] = [
  { id: 1, nombre: "Tarjeta de crédito", saldo: 4_500_000, ea: 0.3, minimo: 250_000 },
  { id: 2, nombre: "Crédito de libre inversión", saldo: 8_000_000, ea: 0.22, minimo: 320_000 },
  { id: 3, nombre: "Préstamo de un familiar", saldo: 1_200_000, ea: 0, minimo: 100_000 },
];

const duracion = (m: number) => {
  const a = Math.floor(m / 12);
  const r = m % 12;
  return [a ? `${a} ${a === 1 ? "año" : "años"}` : "", r ? `${r} ${r === 1 ? "mes" : "meses"}` : ""].filter(Boolean).join(" y ") || "0 meses";
};

export function PlanDeudas() {
  const base = useId();
  const [filas, setFilas] = useState<Fila[]>(EJEMPLO);
  const [extra, setExtra] = useState(200_000);
  const [tasas, setTasas] = useState<Record<number, string>>(() => Object.fromEntries(EJEMPLO.map((f) => [f.id, String(f.ea * 100).replace(".", ",")])));

  const cambiar = (id: number, campo: keyof Deuda, valor: string | number) => setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, [campo]: valor } : f)));
  const validas = filas.filter((f) => f.saldo > 0);
  const bola = planDeudas(validas, extra, "bola");
  const ava = planDeudas(validas, extra, "avalancha");
  const total = validas.reduce((s, f) => s + f.saldo, 0);
  const minimos = validas.reduce((s, f) => s + f.minimo, 0);

  return (
    <div className="flex flex-col gap-6 rounded-3xl border border-borde bg-elevada p-5 text-tinta md:p-8">
      <div className="flex flex-col gap-4">
        {filas.map((f, i) => (
          <fieldset key={f.id} className="grid gap-3 rounded-2xl border border-borde bg-pagina p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_0.7fr_1fr_auto] lg:items-end">
            <legend className="sr-only">Deuda {i + 1}</legend>
            <label className="flex flex-col gap-1.5 text-[14px] font-bold">
              Nombre
              <input value={f.nombre} onChange={(e) => cambiar(f.id, "nombre", e.target.value.slice(0, 40))} className={ENTRADA} />
            </label>
            <label className="flex flex-col gap-1.5 text-[14px] font-bold">
              Lo que debes hoy
              <input inputMode="numeric" value={f.saldo ? f.saldo.toLocaleString("es-CO") : ""} placeholder="0" onChange={(e) => cambiar(f.id, "saldo", miles(e.target.value))} className={ENTRADA} />
            </label>
            <label className="flex flex-col gap-1.5 text-[14px] font-bold">
              Tasa % E.A.
              <input
                inputMode="decimal"
                value={tasas[f.id] ?? ""}
                onChange={(e) => {
                  const t = e.target.value.replace(/[^\d,.]/g, "").slice(0, 6);
                  setTasas((x) => ({ ...x, [f.id]: t }));
                  cambiar(f.id, "ea", Math.min(2, (Number(t.replace(",", ".")) || 0) / 100));
                }}
                className={ENTRADA}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[14px] font-bold">
              Pago mínimo al mes
              <input inputMode="numeric" value={f.minimo ? f.minimo.toLocaleString("es-CO") : ""} placeholder="0" onChange={(e) => cambiar(f.id, "minimo", miles(e.target.value))} className={ENTRADA} />
            </label>
            <button type="button" onClick={() => setFilas((fs) => fs.filter((x) => x.id !== f.id))} className="h-11 rounded-xl border border-borde px-4 text-[14px] font-semibold text-cuerpo hover:border-error-tinta hover:text-error-tinta" aria-label={`Quitar ${f.nombre || `deuda ${i + 1}`}`}>
              Quitar
            </button>
          </fieldset>
        ))}
        {filas.length < 10 ? (
          <button
            type="button"
            onClick={() => setFilas((fs) => [...fs, { id: Math.max(0, ...fs.map((x) => x.id)) + 1, nombre: `Deuda ${fs.length + 1}`, saldo: 0, ea: 0.25, minimo: 0 }])}
            className="h-11 self-start rounded-xl border border-dashed border-cuerpo px-4 text-[15px] font-semibold hover:bg-tinta/5"
          >
            + Agregar otra deuda
          </button>
        ) : null}
        <label htmlFor={`${base}-extra`} className="flex flex-col gap-1.5 text-[15px] font-bold sm:max-w-[360px]">
          Lo que puedes pagar de más cada mes, además de los mínimos
          <input id={`${base}-extra`} inputMode="numeric" value={extra ? extra.toLocaleString("es-CO") : ""} placeholder="0" onChange={(e) => setExtra(miles(e.target.value))} className={ENTRADA} />
        </label>
        <p className="text-[13px] text-cuerpo">
          Debes {pesos(total)} en total y pagarías {pesos(minimos + extra)} al mes. Se calcula en tu navegador: no guardamos nada.
        </p>
      </div>

      {!validas.length ? (
        <p className="rounded-[14px] bg-alerta-fondo px-4 py-3.5 text-[15px] font-semibold text-alerta-tinta">Escribe al menos una deuda con su saldo.</p>
      ) : !bola || !ava ? (
        <p className="rounded-[14px] bg-error-fondo px-4 py-3.5 text-[15px] font-semibold text-error-tinta">
          Con estos pagos la deuda no baja: los intereses de cada mes son más que lo que abonas. Sube el pago extra o pide a la entidad un refinanciamiento a menor tasa antes de seguir.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2" aria-live="polite">
          {[
            { nombre: "Bola de nieve", desc: "Primero la deuda más pequeña", p: bola },
            { nombre: "Avalancha", desc: "Primero la de tasa más alta", p: ava },
          ].map(({ nombre, desc, p }) => {
            const mejor = p.intereses === Math.min(bola.intereses, ava.intereses);
            return (
              <div key={nombre} className={`flex flex-col gap-3 rounded-2xl p-5 ${mejor ? "bg-monte text-arena" : "border border-borde bg-pagina"}`}>
                <div>
                  <p className="text-xl font-bold">{nombre}</p>
                  <p className={`text-[14px] ${mejor ? "text-sobre-monte" : "text-cuerpo"}`}>{desc}</p>
                </div>
                <p className="text-[34px] leading-none font-bold tabular-nums">{duracion(p.meses)}</p>
                <p className="text-[15px]">
                  Pagas {pesos(p.intereses)} en intereses{mejor && bola.intereses !== ava.intereses ? " (el que menos)" : ""}.
                </p>
                <ol className="flex list-decimal flex-col gap-1 pl-5 text-[14px]">
                  {p.orden.map((o) => (
                    <li key={o.nombre}>
                      {o.nombre}: libre en el mes {o.mes}
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
