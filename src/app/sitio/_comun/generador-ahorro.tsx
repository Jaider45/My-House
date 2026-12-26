"use client";

import { evento } from "./medicion";
import { useMemo, useState } from "react";
import {
  casillas, cuota, evaluarIngreso, METAS, nombrePeriodo, normalizarMeta, periodos, pesos, PLAZOS, svgPlantilla, type Esfuerzo, type Estilo, type Frecuencia,
} from "@/lib/plantilla-ahorro";

/**
 * Generador de la landing /plantillas-de-ahorro: la persona elige meta, plazo, frecuencia y estilo, ve la hoja y la
 * imprime o la guarda en PDF con el diálogo del navegador (al imprimir solo sale la hoja, ver `@media print`).
 */

const FRECUENCIAS: { valor: Frecuencia; texto: string }[] = [
  { valor: "semanal", texto: "Cada semana" },
  { valor: "quincenal", texto: "Cada quincena" },
  { valor: "mensual", texto: "Cada mes" },
];
const ESTILOS: { valor: Estilo; texto: string }[] = [
  { valor: "variado", texto: "Montos variados" },
  { valor: "igual", texto: "Montos iguales" },
];

const ESFUERZO: Record<Esfuerzo, { titulo: string; clase: string }> = {
  comoda: { titulo: "Meta cómoda", clase: "bg-ok-fondo text-ok-tinta" },
  exigente: { titulo: "Exigente, pero posible", clase: "bg-alerta-fondo text-alerta-tinta" },
  alta: { titulo: "Meta muy alta para tu ingreso", clase: "bg-error-fondo text-error-tinta" },
};

const miles = (texto: string) => {
  const d = texto.replace(/\D/g, "").slice(0, 9);
  return { numero: d ? Number(d) : 0, texto: d ? Number(d).toLocaleString("es-CO") : "" };
};

const corto = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000} ${n === 1_000_000 ? "millón" : "millones"}` : pesos(n));

function Opciones<T extends string | number>({ nombre, opciones, valor, cambiar }: { nombre: string; opciones: { valor: T; texto: string }[]; valor: T; cambiar: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[15px] font-bold">{nombre}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={String(o.valor)}
            type="button"
            aria-pressed={o.valor === valor}
            onClick={() => cambiar(o.valor)}
            className={`h-11 rounded-full border px-4 text-[15px] font-semibold transition ${o.valor === valor ? "border-monte bg-monte text-arena" : "border-borde bg-elevada text-tinta hover:border-monte"}`}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function GeneradorAhorro() {
  const [meta, setMeta] = useState<number>(5_000_000);
  const [personal, setPersonal] = useState(false);
  const [otra, setOtra] = useState("");
  const [ingreso, setIngreso] = useState("");
  const [meses, setMeses] = useState<number>(12);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("quincenal");
  const [estilo, setEstilo] = useState<Estilo>("variado");

  const opciones = { meta: normalizarMeta(meta), meses, frecuencia, estilo };
  const svg = useMemo(() => svgPlantilla(opciones, "inherit"), [opciones.meta, meses, frecuencia, estilo]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = casillas(opciones).length;
  const p = periodos(meses, frecuencia);
  const ingresoMes = miles(ingreso).numero;
  const evaluacion = ingresoMes >= 100_000 ? evaluarIngreso(opciones.meta, meses, ingresoMes) : null;

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
      <style>{`@media print {
        @page { size: A4; margin: 0; }
        body * { visibility: hidden !important; }
        #hoja-ahorro, #hoja-ahorro * { visibility: visible !important; }
        #hoja-ahorro { position: fixed; inset: 0; width: 100%; border: 0 !important; box-shadow: none !important; border-radius: 0 !important; }
      }`}</style>
      <div className="flex flex-col gap-6 rounded-3xl border border-borde bg-elevada p-5 md:p-8 print:hidden">
        <Opciones
          nombre="¿Cuánto quieres ahorrar?"
          opciones={[...METAS.map((m) => ({ valor: m as number, texto: corto(m) })), { valor: 0, texto: "Otra" }]}
          valor={personal ? 0 : meta}
          cambiar={(v) => {
            setPersonal(v === 0);
            if (v === 0) setOtra(meta.toLocaleString("es-CO"));
            else setMeta(v);
          }}
        />
        {personal && (
          <label className="flex flex-col gap-1.5 text-[15px] font-bold">
            Tu meta en pesos
            <input
              inputMode="numeric"
              value={otra}
              onChange={(e) => {
                const m = miles(e.target.value);
                setOtra(m.texto);
                if (m.numero) setMeta(m.numero);
              }}
              className="h-12 rounded-xl border border-borde bg-pagina px-4 text-lg font-bold tabular-nums"
              aria-describedby="meta-ayuda"
            />
            <span id="meta-ayuda" className="text-sm font-normal text-cuerpo">
              Entre {pesos(100_000)} y {pesos(100_000_000)}. Se redondea a miles.
            </span>
          </label>
        )}
        <Opciones nombre="¿En cuánto tiempo?" opciones={PLAZOS.map((m) => ({ valor: m as number, texto: `${m} meses` }))} valor={meses} cambiar={setMeses} />
        <Opciones nombre="¿Cada cuánto vas a ahorrar?" opciones={FRECUENCIAS} valor={frecuencia} cambiar={setFrecuencia} />
        <Opciones nombre="Casillas" opciones={ESTILOS} valor={estilo} cambiar={setEstilo} />

        <label className="flex flex-col gap-1.5 text-[15px] font-bold">
          <span>
            ¿Cuánto entra al mes a tu casa? <span className="font-normal text-cuerpo">(opcional)</span>
          </span>
          <input
            inputMode="numeric"
            placeholder="Ej.: 3.500.000"
            value={ingreso}
            onChange={(e) => setIngreso(miles(e.target.value).texto)}
            className="h-12 rounded-xl border border-borde bg-pagina px-4 text-lg font-bold tabular-nums"
            aria-describedby="ingreso-ayuda"
          />
          <span id="ingreso-ayuda" className="text-sm font-normal text-cuerpo">
            Para decirte si la meta es realista. Se queda en tu navegador: no se guarda ni se envía.
          </span>
        </label>

        {evaluacion && (
          <div aria-live="polite" className={`flex flex-col gap-2 rounded-[14px] px-[18px] py-4 text-[15px] leading-6 ${ESFUERZO[evaluacion.esfuerzo].clase}`}>
            <b className="text-[17px]">{ESFUERZO[evaluacion.esfuerzo].titulo}</b>
            <span>
              Son unos {pesos(evaluacion.aporteMensual)} al mes, el {evaluacion.porcentaje} % de lo que entra. Una referencia común es ahorrar entre el 10 % y el 20 %.
            </span>
            {evaluacion.esfuerzo === "alta" && (
              <>
                <span>
                  Con el 20 % de tu ingreso juntarías {pesos(evaluacion.metaSugerida)} en {meses} meses, o llegarías a {pesos(opciones.meta)} en unos {evaluacion.mesesSugeridos} meses.
                </span>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPersonal(true);
                      setOtra(evaluacion.metaSugerida.toLocaleString("es-CO"));
                      setMeta(evaluacion.metaSugerida);
                    }}
                    className="h-10 rounded-full bg-elevada px-4 font-semibold text-tinta hover:bg-white"
                  >
                    Usar {pesos(evaluacion.metaSugerida)}
                  </button>
                  {PLAZOS.some((m) => m > meses) && (
                    <button
                      type="button"
                      onClick={() => setMeses(PLAZOS.find((m) => m >= evaluacion.mesesSugeridos) ?? PLAZOS[PLAZOS.length - 1])}
                      className="h-10 rounded-full bg-elevada px-4 font-semibold text-tinta hover:bg-white"
                    >
                      Darme más tiempo
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <p aria-live="polite" className="rounded-[14px] bg-seleccion px-[18px] py-4 text-[17px] leading-6">
          Para juntar <b>{pesos(opciones.meta)}</b> en {meses} meses necesitas apartar unos <b>{pesos(cuota(opciones.meta, meses, frecuencia))}</b> cada{" "}
          {nombrePeriodo(frecuencia)} ({p} {nombrePeriodo(frecuencia, p !== 1)}). Tu plantilla tiene {n} casillas.
        </p>
        <button type="button" onClick={() => {
            evento("compartir_resultado", { metodo: "imprimir", herramienta: "plantilla-ahorro" });
            window.print();
          }} className="inline-flex h-14 items-center justify-center rounded-xl bg-monte px-7 text-[17px] font-bold text-arena hover:bg-[#1b4a3e]">
          Imprimir o guardar en PDF
        </button>
        <p className="-mt-3 text-sm text-cuerpo">En el celular, elige «Guardar como PDF» en la ventana de impresión.</p>
      </div>
      <div
        id="hoja-ahorro"
        className="overflow-hidden rounded-2xl border border-borde bg-white shadow-[0_30px_80px_rgba(20,61,51,0.14)] [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
}
