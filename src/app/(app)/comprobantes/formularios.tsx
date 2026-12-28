"use client";

import { useActionState, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CampoDeuda, type OpcionDeuda } from "@/components/ui/campo-deuda";
import { Campo, Casilla, Selector, cx } from "@/components/ui";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { CampoMonto } from "@/components/ui/campo-monto";
import { MensajeEstado } from "@/components/ui/estado";
import { formatearCOP } from "@/lib/dinero";
import { formatearFecha } from "@/lib/fechas";
import { faltantes, preguntaDe, type Faltante } from "@/lib/comprobantes/faltantes";
import { resolverComprobante } from "./acciones";
import type { Recibo } from "./tipos";

type Opcion = { id: string; etiqueta: string };

/** Lo que el chat necesita saber del hogar para completar un comprobante (lo arma la página). */
export type Catalogo = {
  categorias: { gasto: Opcion[]; ingreso: Opcion[] };
  cuentas: Opcion[];
  deudas: OpcionDeuda[];
  /** Deudas y sus subcategorías: ahí se pregunta qué deuda se paga. */
  categoriasDeudas: string[];
  /** Las categorías más usadas este mes, para ofrecerlas con un toque. */
  recientes: { gasto: string[]; ingreso: string[] };
  /** Nombre en minúsculas → id (la IA devuelve nombres). */
  porNombre: { categoria: Record<string, string>; cuenta: Record<string, string>; deuda: Record<string, string> };
  hoy: string;
};

/** «Mercado › Supermercado» → «Supermercado»: en un chip cabe el nombre corto. */
const corto = (etiqueta: string) => etiqueta.split(" › ").at(-1) ?? etiqueta;

const claseChip = (activo: boolean) =>
  cx(
    "inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold transition active:scale-[0.97]",
    activo ? "border-monte bg-monte text-arena shadow-sm" : "border-borde bg-elevada text-tinta hover:border-monte",
  );

const ETIQUETA: Record<Exclude<Faltante, "categoria">, string> = { comercio: "Lugar", monto: "Total", fecha: "Fecha" };
const AVISO: Record<Exclude<Faltante, "categoria">, string> = {
  comercio: "Escribe dónde fue.",
  monto: "Escribe el total.",
  fecha: "Elige una fecha de hoy o antes.",
};

/**
 * Completa lo que el asistente no pudo leer y lo registra. La app (no el modelo) ve qué campo llegó vacío y lo pregunta
 * como en una conversación, una cosa a la vez: el lugar, el total, la fecha y al final la categoría con chips (la que
 * leyó la IA y las más usadas). No vuelve a llamar a la IA. Lo demás se ve resumido y se edita si hace falta.
 */
export function ResolverRapido({ recibo, catalogo }: { recibo: Recibo; catalogo: Catalogo }) {
  const d = recibo.datos ?? {};
  const tipo = d.tipo === "ingreso" ? "ingreso" : "gasto";
  const opciones = catalogo.categorias[tipo];
  const etiquetaDe = new Map(opciones.map((o) => [o.id, o.etiqueta]));
  const leida = d.categoria ? (catalogo.porNombre.categoria[d.categoria.toLowerCase()] ?? null) : null;
  const cuentaLeida = d.cuenta ? (catalogo.porNombre.cuenta[d.cuenta.toLowerCase()] ?? null) : null;
  const deudaLeida = d.deuda ? (catalogo.porNombre.deuda[d.deuda.toLowerCase()] ?? null) : null;
  const sugeridas = [...new Set([leida, ...catalogo.recientes[tipo]].filter((x): x is string => !!x && etiquetaDe.has(x)))].slice(0, 5);
  // Lo que se pregunta antes de la categoría, en el mismo orden que el servidor.
  const [pasos] = useState(() => faltantes({ monto: d.total, fecha: d.fecha, comercio: d.comercio, categoria: "x" }) as Exclude<Faltante, "categoria">[]);

  const [estado, accion] = useActionState(resolverComprobante, null);
  const [paso, setPaso] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [comercio, setComercio] = useState("");
  const [monto, setMonto] = useState(d.total ?? 0);
  const [fecha, setFecha] = useState(d.fecha ?? "");
  const [cat, setCat] = useState(leida ?? "");
  const [otra, setOtra] = useState(sugeridas.length === 0);
  const [editar, setEditar] = useState(false);
  const [deuda, setDeuda] = useState(deudaLeida ?? "");
  const actual = useRef<HTMLDivElement>(null);
  const avanzo = useRef(false);
  const cuenta = cuentaLeida ?? catalogo.cuentas[0]?.id ?? "";
  const nombreCuenta = catalogo.cuentas.find((c) => c.id === cuenta)?.etiqueta;
  const enCategoria = paso >= pasos.length;

  // Al pasar de pregunta, el cursor va a la nueva (no al abrir el chat: abriría el teclado en cada tarjeta).
  useEffect(() => {
    if (avanzo.current) actual.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, button")?.focus();
  }, [paso]);

  const valor = (campo: Exclude<Faltante, "categoria">) =>
    campo === "comercio" ? comercio.trim() : campo === "monto" ? (monto > 0 ? formatearCOP(monto) : "") : fecha && fecha <= catalogo.hoy ? formatearFecha(fecha) : "";
  const siguiente = () => {
    const campo = pasos[paso];
    if (!valor(campo)) return setAviso(AVISO[campo]);
    setAviso(null);
    avanzo.current = true;
    setPaso(paso + 1);
  };
  const enter = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    siguiente();
  };
  const volverA = (i: number) => {
    avanzo.current = true;
    setAviso(null);
    setPaso(i);
  };

  const titulo = !leida ? preguntaDe("categoria", tipo) : pasos.length ? "¿Está bien la categoría?" : (recibo.pregunta ?? "¿Confirmas estos datos?");
  const resumen = [!pasos.includes("monto") && d.total && formatearCOP(d.total), !pasos.includes("fecha") && d.fecha && formatearFecha(d.fecha), nombreCuenta, d.ambito === "negocio" && "Negocio"].filter(Boolean);

  return (
    <form action={accion} className="mt-3 flex flex-col gap-3.5">
      <input type="hidden" name="id" value={recibo.id} />
      {pasos.includes("comercio") && <input type="hidden" name="comercio" value={comercio.trim()} />}

      {/* Lo ya respondido: la pregunta y la respuesta, con «Cambiar» para volver. */}
      {pasos.slice(0, paso).map((campo, i) => (
        <p key={campo} className="mh-entrar flex flex-wrap items-baseline gap-x-2 text-[13px] text-cuerpo">
          <span>{ETIQUETA[campo]}:</span>
          <b className="text-[15px] text-tinta">{valor(campo)}</b>
          <button type="button" onClick={() => volverA(i)} className="font-semibold text-tinta underline underline-offset-2">
            Cambiar
          </button>
        </p>
      ))}

      {/* Cada pregunta sigue montada aunque no se vea: así conserva lo escrito al volver atrás. */}
      {pasos.map((campo, i) => (
        <div key={campo} ref={i === paso ? actual : undefined} hidden={i !== paso} className="mh-entrar flex flex-col gap-2">
          <p className="text-[15px] font-semibold text-tinta">
            {preguntaDe(campo, tipo)}
            {pasos.length > 0 && <span className="ml-2 text-xs font-medium text-tenue">{i + 1} de {pasos.length + 1}</span>}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            {campo === "comercio" && (
              <Campo
                etiqueta={tipo === "ingreso" ? "Quién" : "Lugar o comercio"}
                value={comercio}
                onChange={(e) => setComercio(e.target.value)}
                onKeyDown={enter}
                maxLength={200}
                placeholder={tipo === "ingreso" ? "Ej.: Empresa, cliente, Juan" : "Ej.: Éxito, panadería, Rappi"}
                className="min-w-0 flex-1 basis-56"
              />
            )}
            {campo === "monto" && <CampoMonto etiqueta="Total" name="monto_paso" valorInicial={monto} onCambio={setMonto} onKeyDown={enter} className="min-w-0 flex-1 basis-40" />}
            {campo === "fecha" && <Campo etiqueta="Fecha" type="date" value={fecha} max={catalogo.hoy} onChange={(e) => setFecha(e.target.value)} onKeyDown={enter} className="min-w-0 flex-1 basis-40" />}
            <button type="button" onClick={siguiente} className="inline-flex h-11 items-center rounded-full bg-monte px-4 text-sm font-semibold text-arena transition hover:bg-monte/90 active:scale-[0.97]">
              Siguiente
            </button>
          </div>
          {aviso && i === paso && (
            <p role="alert" className="text-[13px] font-semibold text-error-tinta">
              {aviso}
            </p>
          )}
        </div>
      ))}

      <div ref={enCategoria ? actual : undefined} hidden={!enCategoria} className="flex flex-col gap-3.5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold text-tinta">
            {titulo}
            {pasos.length > 0 && <span className="ml-2 text-xs font-medium text-tenue">{pasos.length + 1} de {pasos.length + 1}</span>}
          </legend>
          <div className="flex flex-wrap gap-2">
            {sugeridas.map((id) => (
              <button key={id} type="button" aria-pressed={!otra && cat === id} onClick={() => (setCat(id), setOtra(false))} className={claseChip(!otra && cat === id)}>
                {corto(etiquetaDe.get(id)!)}
              </button>
            ))}
            {sugeridas.length > 0 && (
              <button type="button" aria-pressed={otra} onClick={() => setOtra(true)} className={claseChip(otra)}>
                Otra…
              </button>
            )}
          </div>
          {otra ? (
            <Selector etiqueta="Categoría" name="category_id" value={cat} onChange={(e) => setCat(e.target.value)} autoFocus={sugeridas.length > 0}>
              <option value="">Elige…</option>
              {opciones.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.etiqueta}
                </option>
              ))}
            </Selector>
          ) : (
            <input type="hidden" name="category_id" value={cat} />
          )}
        </fieldset>

        {editar ? (
          <div className="mh-entrar grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CampoMonto etiqueta="Total" name="monto" valorInicial={monto} onCambio={setMonto} />
            <Campo etiqueta="Fecha" name="fecha" type="date" value={fecha || catalogo.hoy} max={catalogo.hoy} onChange={(e) => setFecha(e.target.value)} />
            <Selector etiqueta="Cuenta" name="account_id" defaultValue={cuenta}>
              {catalogo.cuentas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.etiqueta}
                </option>
              ))}
            </Selector>
            <fieldset className="flex flex-wrap items-end gap-2">
              <legend className="mb-1.5 text-[13px] font-semibold text-cuerpo">¿Personal o del negocio?</legend>
              {(["personal", "negocio"] as const).map((a) => (
                <label key={a} className="inline-flex h-9 cursor-pointer items-center rounded-full border border-control bg-elevada px-3 text-sm has-[:checked]:border-monte has-[:checked]:bg-monte has-[:checked]:text-arena">
                  <input type="radio" name="ambito" value={a} defaultChecked={a === (d.ambito === "negocio" ? "negocio" : "personal")} className="sr-only" />
                  {a === "personal" ? "Personal" : "Negocio"}
                </label>
              ))}
            </fieldset>
          </div>
        ) : (
          <>
            <input type="hidden" name="monto" value={monto} />
            <input type="hidden" name="fecha" value={fecha} />
            <input type="hidden" name="account_id" value={cuenta} />
            <input type="hidden" name="ambito" value={d.ambito === "negocio" ? "negocio" : "personal"} />
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-cuerpo">
              {resumen.join(" · ")}
              <button type="button" onClick={() => setEditar(true)} className="font-semibold text-tinta underline underline-offset-2">
                Cambiar detalles
              </button>
            </p>
          </>
        )}

        {catalogo.categoriasDeudas.includes(cat) && <CampoDeuda deudas={catalogo.deudas} valor={deuda} onCambio={(x) => setDeuda(x?.id ?? "")} />}
        <Casilla etiqueta="Recordar la categoría para este comercio" name="aprender" defaultChecked />
        <MensajeEstado estado={estado} />
        <BotonEnviar className="self-start">Registrar</BotonEnviar>
      </div>
    </form>
  );
}
