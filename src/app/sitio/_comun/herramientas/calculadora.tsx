"use client";

import { useId, useMemo, useState } from "react";
import { DEFINICIONES, type Campo, type IdCalculadora, type Tono, type Valor, type Valores } from "./definiciones";

/**
 * Calculadora de una herramienta del sitio (definida en `definiciones.ts`). Todo se calcula en el navegador: nada de lo
 * que se escribe se guarda ni se envía. Un campo con valor inicial calculado (el auxilio según el salario) se sigue
 * recalculando hasta que la persona lo toca.
 */

const TONO: Record<Tono, string> = {
  ok: "bg-ok-fondo text-ok-tinta",
  alerta: "bg-alerta-fondo text-alerta-tinta",
  error: "bg-error-fondo text-error-tinta",
};

const ENTRADA = "h-12 w-full rounded-xl border border-borde bg-pagina px-3.5 text-[17px] text-tinta tabular-nums outline-none focus:border-monte focus:ring-2 focus:ring-monte/20";

function iniciales(campos: Campo[], previos: Valores = {}, tocados: Set<string> = new Set()): Valores {
  const v: Valores = { ...previos };
  for (const c of campos) {
    if (tocados.has(c.clave) && c.clave in previos) continue;
    if (typeof c.inicial === "function") v[c.clave] = c.inicial(v);
    else if (!(c.clave in v)) v[c.clave] = c.inicial;
  }
  return v;
}

const miles = (texto: string) => {
  const d = texto.replace(/\D/g, "").slice(0, 12);
  return d ? Number(d) : 0;
};

function CampoPesos({ id, valor, cambiar }: { id: string; valor: number; cambiar: (n: number) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-cuerpo">$</span>
      <input id={id} inputMode="numeric" autoComplete="off" value={valor ? valor.toLocaleString("es-CO") : ""} placeholder="0" onChange={(e) => cambiar(miles(e.target.value))} className={`${ENTRADA} pl-7`} />
    </div>
  );
}

function CampoNumero({ id, campo, valor, cambiar, decimal }: { id: string; campo: Campo; valor: Valor; cambiar: (v: number) => void; decimal?: boolean }) {
  const [texto, setTexto] = useState(String(valor).replace(".", ","));
  return (
    <div className="flex items-center gap-2.5">
      <input
        id={id}
        inputMode={decimal ? "decimal" : "numeric"}
        autoComplete="off"
        value={texto}
        onChange={(e) => {
          const limpio = e.target.value.replace(decimal ? /[^\d,.]/g : /\D/g, "").slice(0, 7);
          setTexto(limpio);
          let num = Number(limpio.replace(",", ".")) || 0;
          if (campo.max !== undefined) num = Math.min(campo.max, num);
          if (campo.min !== undefined) num = Math.max(campo.min, num);
          cambiar(num);
        }}
        className={`${ENTRADA} max-w-[160px]`}
      />
      {campo.sufijo ? <span className="text-[15px] text-cuerpo">{campo.sufijo}</span> : null}
    </div>
  );
}

function Pastillas({ opciones, valor, cambiar, etiqueta }: { opciones: { valor: string; texto: string }[]; valor: string; cambiar: (v: string) => void; etiqueta: string }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          onClick={() => cambiar(o.valor)}
          className={`min-h-11 rounded-full border px-4 py-2 text-left text-[15px] font-semibold transition ${o.valor === valor ? "border-monte bg-monte text-arena" : "border-borde bg-pagina text-tinta hover:border-monte"}`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

export function Calculadora({ id }: { id: IdCalculadora }) {
  const def = DEFINICIONES[id];
  const base = useId();
  const [estado, setEstado] = useState(() => ({ valores: iniciales(def.campos), tocados: new Set<string>() }));
  const { valores } = estado;
  const resultado = useMemo(() => def.calcular(valores), [def, valores]);

  const cambiar = (clave: string, valor: Valor) =>
    setEstado((e) => {
      const tocados = new Set(e.tocados).add(clave);
      return { tocados, valores: iniciales(def.campos, { ...e.valores, [clave]: valor }, tocados) };
    });

  return (
    <div className="grid grid-cols-1 items-start gap-6 rounded-3xl border border-borde bg-elevada p-5 text-tinta md:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
      <form className="flex flex-col gap-5" onSubmit={(e) => e.preventDefault()} aria-label="Datos para el cálculo">
        {def.campos
          .filter((c) => !c.si || c.si(valores))
          .map((c) => {
            const cid = `${base}-${c.clave}`;
            const v = valores[c.clave];
            const etiqueta =
              c.tipo === "opciones" || c.tipo === "si-no" ? (
                <p id={`${cid}-e`} className="text-[15px] font-bold">
                  {c.etiqueta}
                </p>
              ) : (
                <label htmlFor={cid} className="text-[15px] font-bold">
                  {c.etiqueta}
                </label>
              );
            return (
              <div key={c.clave} className="flex flex-col gap-2">
                {etiqueta}
                {c.tipo === "pesos" ? <CampoPesos id={cid} valor={Number(v) || 0} cambiar={(x) => cambiar(c.clave, x)} /> : null}
                {c.tipo === "numero" || c.tipo === "porcentaje" ? <CampoNumero id={cid} campo={c} valor={v} decimal={c.tipo === "porcentaje"} cambiar={(x) => cambiar(c.clave, x)} /> : null}
                {c.tipo === "fecha" ? <input id={cid} type="date" value={String(v)} onChange={(e) => cambiar(c.clave, e.target.value)} className={`${ENTRADA} max-w-[220px]`} /> : null}
                {c.tipo === "opciones" ? <Pastillas etiqueta={c.etiqueta} opciones={c.opciones ?? []} valor={String(v)} cambiar={(x) => cambiar(c.clave, x)} /> : null}
                {c.tipo === "si-no" ? (
                  <Pastillas
                    etiqueta={c.etiqueta}
                    opciones={[
                      { valor: "si", texto: "Sí" },
                      { valor: "no", texto: "No" },
                    ]}
                    valor={v === true ? "si" : "no"}
                    cambiar={(x) => cambiar(c.clave, x === "si")}
                  />
                ) : null}
                {c.ayuda ? <p className="text-[13px] leading-5 text-cuerpo">{c.ayuda}</p> : null}
              </div>
            );
          })}
        <p className="text-[13px] text-cuerpo">Se calcula en tu navegador: no guardamos ni enviamos lo que escribes.</p>
      </form>

      <div className="flex flex-col gap-4 lg:sticky lg:top-6" aria-live="polite">
        <div className="rounded-2xl bg-monte p-5 text-arena md:p-6">
          <p className="text-[15px] font-semibold text-sobre-monte">{resultado.destacado.etiqueta}</p>
          <p className="mt-1 text-[40px] leading-none font-bold tracking-[-0.02em] tabular-nums md:text-[48px]">{resultado.destacado.valor}</p>
        </div>
        <dl className="flex flex-col divide-y divide-divisor rounded-2xl border border-borde bg-pagina">
          {resultado.filas.map((f) => (
            <div key={f.etiqueta} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <dt className={`text-[15px] ${f.fuerte ? "font-bold" : "text-cuerpo"}`}>{f.etiqueta}</dt>
              <dd className={`text-right tabular-nums ${f.fuerte ? "text-lg font-bold" : "text-[15px]"}`}>{f.valor}</dd>
            </div>
          ))}
        </dl>
        {resultado.aviso ? <p className={`rounded-[14px] px-4 py-3.5 text-[15px] leading-[22px] font-semibold ${TONO[resultado.aviso.tono]}`}>{resultado.aviso.texto}</p> : null}
        {resultado.nota ? <p className="text-[14px] leading-[21px] text-cuerpo">{resultado.nota}</p> : null}
      </div>

      {resultado.tabla ? (
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-2">
          <p className="text-[15px] font-bold">{resultado.tabla.titulo}</p>
          <div className="relative overflow-x-auto rounded-2xl border border-borde">
            <table className="w-full border-collapse bg-pagina text-[13px] md:text-[15px]">
              <thead>
                <tr className="text-left text-[12px] tracking-[0.06em] text-cuerpo uppercase">
                  {resultado.tabla.columnas.map((c) => (
                    <th key={c} scope="col" className="border-b border-divisor px-3 py-2.5">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resultado.tabla.filas.map((f, i) => (
                  <tr key={i}>
                    {f.map((c, j) => (
                      <td key={j} className={`border-b border-divisor px-3 py-2.5 tabular-nums ${j === 0 ? "font-semibold" : ""}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
