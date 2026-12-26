"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { evento } from "../medicion";
import { frases, textoParaCompartir } from "./compartir";
import { DEFINICIONES, type Campo, type IdCalculadora, type Resultado, type Tono, type Valor, type Valores } from "./definiciones";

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

/**
 * Muestra la barra fija del celular cuando la calculadora está en pantalla pero su resultado no (queda debajo del
 * formulario y la persona no ve que el número cambió).
 */
function useBarraResultado() {
  const caja = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [ver, setVer] = useState(false);
  useEffect(() => {
    const c = caja.current;
    const p = panel.current;
    if (!c || !p || typeof IntersectionObserver === "undefined") return;
    let enCaja = false;
    let enPanel = false;
    const obs = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.target === c) enCaja = e.isIntersecting;
        else enPanel = e.isIntersecting;
      }
      setVer(enCaja && !enPanel);
    });
    obs.observe(c);
    obs.observe(p);
    return () => obs.disconnect();
  }, []);
  return { caja, panel, ver };
}

function Acciones({ resultado, herramienta }: { resultado: Resultado; herramienta: string }) {
  const [copiado, setCopiado] = useState(false);
  const url = () => `${window.location.origin}${window.location.pathname}`;
  const boton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-borde bg-elevada px-4 text-[15px] font-semibold text-tinta transition hover:border-monte";
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap print:hidden">
      <button
        type="button"
        className={`${boton} col-span-2`}
        onClick={() => {
          evento("compartir_resultado", { metodo: "whatsapp", herramienta });
          window.open(`https://wa.me/?text=${encodeURIComponent(textoParaCompartir(resultado, url()))}`, "_blank", "noopener");
        }}
      >
        <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" aria-hidden="true" className="text-[#1f8f4e]">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.7 2.6 4.1 3.6 1.5.7 2.1.7 2.9.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
        </svg>
        Enviar por WhatsApp
      </button>
      <button
        type="button"
        className={boton}
        onClick={async () => {
          try {
            evento("compartir_resultado", { metodo: "copiar", herramienta });
            await navigator.clipboard.writeText(textoParaCompartir(resultado, url()).replace(/\*/g, ""));
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2500);
          } catch {
            setCopiado(false);
          }
        }}
      >
        {copiado ? "¡Copiado!" : "Copiar resultado"}
      </button>
      <button type="button" className={boton} onClick={() => {
          evento("compartir_resultado", { metodo: "imprimir", herramienta });
          window.print();
        }}>
        Imprimir o PDF
      </button>
      <span className="sr-only" aria-live="polite">
        {copiado ? "Resultado copiado" : ""}
      </span>
    </div>
  );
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
  const { caja, panel, ver } = useBarraResultado();
  const filas = resultado.filas.filter((f) => !(f.fuerte && f.valor === resultado.destacado.valor));
  const nota = resultado.nota ? frases(resultado.nota) : [];

  const usada = useRef(false);
  const cambiar = (clave: string, valor: Valor) => {
    if (!usada.current) {
      usada.current = true;
      evento("usar_calculadora", { herramienta: id, campo: clave });
    }
    setEstado((e) => {
      const tocados = new Set(e.tocados).add(clave);
      return { tocados, valores: iniciales(def.campos, { ...e.valores, [clave]: valor }, tocados) };
    });
  };

  return (
    <div ref={caja} className="grid grid-cols-1 items-start gap-6 rounded-3xl border border-borde bg-elevada p-5 text-tinta md:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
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

      <div id={`${base}-resultado`} className="flex scroll-mt-4 flex-col gap-4 lg:sticky lg:top-6" aria-live="polite">
        <div ref={panel} className="rounded-2xl bg-monte p-5 text-arena md:p-6">
          <p className="text-[15px] font-semibold text-sobre-monte">{resultado.destacado.etiqueta}</p>
          <p className="mt-1 text-[40px] leading-none font-bold tracking-[-0.02em] tabular-nums md:text-[48px]">{resultado.destacado.valor}</p>
        </div>
        <dl className="flex flex-col divide-y divide-divisor rounded-2xl border border-borde bg-pagina">
          {filas.map((f) => (
            <div key={f.etiqueta} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <dt className={`text-[15px] ${f.fuerte ? "font-bold" : "text-cuerpo"}`}>{f.etiqueta}</dt>
              <dd className={`text-right tabular-nums ${f.fuerte ? "text-lg font-bold" : "text-[15px]"}`}>{f.valor}</dd>
            </div>
          ))}
        </dl>
        {resultado.aviso ? <p className={`rounded-[14px] px-4 py-3.5 text-[15px] leading-[22px] font-semibold ${TONO[resultado.aviso.tono]}`}>{resultado.aviso.texto}</p> : null}
        {nota.length ? (
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-[22px] text-cuerpo marker:text-teja">
            {nota.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        ) : null}
        <Acciones resultado={resultado} herramienta={id} />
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

      <div
        aria-hidden={!ver}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#2c5c50] bg-monte px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] text-arena shadow-[0_-8px_24px_rgba(14,44,37,0.18)] transition duration-200 lg:hidden print:hidden ${ver ? "translate-y-0" : "pointer-events-none invisible translate-y-full"}`}
      >
        <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-sobre-monte">{resultado.destacado.etiqueta}</p>
            <p className="truncate text-[24px] leading-7 font-bold tabular-nums">{resultado.destacado.valor}</p>
          </div>
          <button
            type="button"
            tabIndex={ver ? 0 : -1}
            onClick={() => {
              evento("ver_detalle", { herramienta: id });
              document.getElementById(`${base}-resultado`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-arena px-4 text-[15px] font-bold text-monte"
          >
            Ver detalle <span aria-hidden="true">↓</span>
          </button>
        </div>
      </div>
    </div>
  );
}
