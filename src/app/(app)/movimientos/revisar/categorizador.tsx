"use client";

import { useState, useTransition } from "react";
import { Aviso, Boton } from "@/components/ui";
import { formatearCOP } from "@/lib/dinero";
import { opcionesCategoria, type Categoria } from "@/lib/categorias";
import { ETIQUETA_FUENTE, opcionesConNueva } from "@/lib/categorizacion";
import { aplicarCategorias, proponerCategorias, type Grupo } from "./categorizar";

type Fila = Grupo & { category_id: string | null; incluir: boolean };

/**
 * «Categorizar»: revisa los movimientos sin categoría, propone una por comercio (reglas, historial, IA) y la persona
 * confirma o corrige antes de aplicar. Lo que aplica se aprende como regla.
 */
export function Categorizador({
  sinCategoria,
  categorias,
  iaDisponible,
  etiquetasDian = {},
}: {
  sinCategoria: number;
  categorias: Categoria[];
  iaDisponible: boolean;
  /** Código → nombre de las etiquetas DIAN, para mostrar la que propuso la IA. */
  etiquetasDian?: Record<string, string>;
}) {
  const [filas, setFilas] = useState<Fila[]>();
  const [aprender, setAprender] = useState(true);
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "ok" | "info"; texto: string }>();
  const [pendiente, iniciar] = useTransition();

  function revisar() {
    setMensaje(undefined);
    iniciar(async () => {
      const r = await proponerCategorias({ conIa: iaDisponible });
      if (r.error || !r.grupos) return setMensaje({ tipo: "error", texto: r.error ?? "No pude revisar los movimientos." });
      if (!r.grupos.length) return setMensaje({ tipo: "info", texto: "No hay movimientos sin categoría." });
      setFilas(r.grupos.map((g) => ({ ...g, category_id: g.sugerencia?.category_id ?? null, incluir: !!g.sugerencia })));
      if (r.aviso) setMensaje({ tipo: "info", texto: r.aviso });
    });
  }

  function aplicar() {
    if (!filas) return;
    const elegidas = filas.filter((f) => f.incluir && f.category_id);
    iniciar(async () => {
      const r = await aplicarCategorias({
        grupos: elegidas.map((f) => ({
          descripcion: f.descripcion,
          ids: f.ids,
          category_id: f.category_id!,
          // La etiqueta DIAN de la IA solo vale con la categoría que ella propuso.
          etiqueta: f.sugerencia && f.category_id === f.sugerencia.category_id ? (f.sugerencia.etiqueta ?? null) : null,
        })),
        aprender,
      });
      if (r.error) return setMensaje({ tipo: "error", texto: r.error });
      setMensaje({ tipo: "ok", texto: r.ok ?? "Listo." });
      setFilas(undefined);
    });
  }

  const actualizar = (i: number, cambio: Partial<Fila>) => setFilas((fs) => fs?.map((f, j) => (j === i ? { ...f, ...cambio } : f)));
  const porAplicar = filas?.filter((f) => f.incluir && f.category_id).reduce((n, f) => n + f.ids.length, 0) ?? 0;
  const propuestos = filas?.filter((f) => f.sugerencia).length ?? 0;
  const nuevas = new Set(filas?.filter((f) => f.incluir && f.category_id?.startsWith("nueva:")).map((f) => f.category_id)).size;

  return (
    <section data-guia="categorizar" className="flex flex-col gap-3 rounded-2xl border border-borde bg-elevada p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <b className="text-[17px]">Categorizar automáticamente</b>
          <span className="block text-[13px] text-tenue">
            {sinCategoria === 0
              ? "Todos tus movimientos tienen categoría."
              : `${sinCategoria} ${sinCategoria === 1 ? "movimiento sin categoría" : "movimientos sin categoría"}. Uso tus reglas, lo que ya categorizaste${iaDisponible ? " y la IA" : ""}; tú confirmas antes de aplicar.`}
          </span>
        </div>
        {!filas && (
          <Boton type="button" onClick={revisar} disabled={pendiente || sinCategoria === 0}>
            {pendiente ? (iaDisponible ? "Revisando con IA…" : "Revisando…") : "Categorizar"}
          </Boton>
        )}
      </div>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      {filas && (
        <>
          <p className="text-sm">
            Propuse categoría para <strong>{propuestos}</strong> de {filas.length} comercios. Corrige lo que no sea y marca lo que quieras aplicar.
            {nuevas > 0 && ` Al aplicar crearé ${nuevas} ${nuevas === 1 ? "categoría nueva" : "categorías nuevas"} (las marcadas con ✚); si prefieres, elige una que ya tengas.`}
          </p>
          <ul className="max-h-[60vh] divide-y divide-divisor overflow-y-auto">
            {filas.map((f, i) => (
              <li key={f.clave} className={`space-y-1 py-2 ${f.incluir ? "" : "opacity-60"}`}>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-5 accent-monte"
                    checked={f.incluir}
                    disabled={!f.category_id}
                    onChange={(e) => actualizar(i, { incluir: e.target.checked })}
                    aria-label={`Aplicar a ${f.descripcion}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{f.descripcion}</span>
                    <span className="text-xs text-tenue">
                      {f.ids.length} {f.ids.length === 1 ? "movimiento" : "movimientos"} · {f.tipo === "ingreso" ? "+" : "−"}
                      {formatearCOP(f.total)}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2 pl-7">
                  {f.sugerencia && f.category_id === f.sugerencia.category_id && (
                    <span className="rounded-full bg-pista px-2 py-0.5 text-[11px] text-cuerpo">
                      {f.sugerencia.nueva ? "Nueva · " : ""}
                      {ETIQUETA_FUENTE[f.sugerencia.fuente]}
                      {f.sugerencia.confianza != null && ` ${f.sugerencia.confianza} %`}
                    </span>
                  )}
                  {f.sugerencia?.etiqueta && f.category_id === f.sugerencia.category_id && (
                    <span className="rounded-full bg-arena px-2 py-0.5 text-[11px] text-tinta">DIAN: {etiquetasDian[f.sugerencia.etiqueta] ?? f.sugerencia.etiqueta}</span>
                  )}
                  <select
                    value={f.category_id ?? ""}
                    onChange={(e) => actualizar(i, { category_id: e.target.value || null, incluir: !!e.target.value })}
                    className="min-h-8 min-w-0 flex-1 rounded-lg border border-control bg-transparent px-2 text-xs"
                    aria-label={`Categoría de ${f.descripcion}`}
                  >
                    <option value="">Sin categoría</option>
                    {opcionesConNueva(opcionesCategoria(categorias, f.tipo), f.sugerencia, f.category_id).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-monte" checked={aprender} onChange={(e) => setAprender(e.target.checked)} />
            Recordar estas categorías para lo que llegue después
          </label>
          <div className="flex flex-wrap gap-2">
            <Boton type="button" onClick={aplicar} disabled={pendiente || !porAplicar}>
              {pendiente ? "Aplicando…" : `Aplicar a ${porAplicar} movimientos`}
            </Boton>
            <Boton type="button" variante="secundario" onClick={() => setFilas(undefined)} disabled={pendiente}>
              Cancelar
            </Boton>
          </div>
        </>
      )}
    </section>
  );
}
