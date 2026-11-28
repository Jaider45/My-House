"use client";

import { useMemo, useState, useTransition } from "react";
import { Aviso, Boton, cx } from "@/components/ui";
import { useVentana } from "@/components/ui/ventana";
import { leerCategorias, PLANTILLA_CATEGORIAS, vistaPrevia, type Existente, type ItemCategoria } from "@/lib/categorias/importar";
import { importarCategorias } from "./acciones";

/**
 * Importar categorías en bloque (decisión 52): se pega o se elige un CSV, se ve qué es nuevo y qué ya existe, y se
 * crean de una vez. El archivo se lee aquí en el navegador: no se sube.
 */
export function ImportarCategorias({ clase, existentes }: { clase: ItemCategoria["clase"]; existentes: Existente[] }) {
  const ventana = useVentana();
  const [texto, setTexto] = useState("");
  const [resultado, setResultado] = useState<{ tipo: "ok" | "error"; texto: string }>();
  const [pendiente, iniciar] = useTransition();

  const lectura = useMemo(() => (texto.trim() ? leerCategorias(texto, clase) : null), [texto, clase]);
  const vista = useMemo(() => (lectura ? vistaPrevia(lectura.items, existentes) : null), [lectura, existentes]);

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    // UTF-8 o, si trae caracteres dañados (CSV guardado desde Excel en Windows), Windows-1252.
    const utf8 = new TextDecoder("utf-8").decode(bytes);
    setTexto(utf8.includes("�") ? new TextDecoder("windows-1252").decode(bytes) : utf8);
    setResultado(undefined);
  }

  function descargarPlantilla() {
    const url = URL.createObjectURL(new Blob(["﻿" + PLANTILLA_CATEGORIAS], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: "plantilla-categorias.csv" }).click();
    URL.revokeObjectURL(url);
  }

  function importar() {
    if (!lectura?.items.length) return;
    iniciar(async () => {
      const r = await importarCategorias(lectura.items);
      if (r?.error) return setResultado({ tipo: "error", texto: r.error });
      setResultado({ tipo: "ok", texto: r?.ok ?? "Listo." });
      setTexto("");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-cuerpo">
        Pega una por línea (<code className="rounded bg-mosaico px-1">Mascotas &gt; Veterinario</code>), con sangría para las
        subcategorías, o un CSV con las columnas Categoría, Subcategoría, Clase, Tipo, Esencial y Etiqueta DIAN. Lo que ya
        existe no se duplica.
      </p>
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-cuerpo bg-elevada px-4 text-[15px] font-semibold hover:bg-mosaico">
          Elegir archivo CSV
          <input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={(e) => (elegir(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
        <Boton type="button" variante="fantasma" onClick={descargarPlantilla}>
          Descargar plantilla
        </Boton>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Categorías</span>
        <textarea
          value={texto}
          onChange={(e) => (setTexto(e.target.value), setResultado(undefined))}
          rows={7}
          spellCheck={false}
          placeholder={"Mascotas > Veterinario\nMascotas > Comida\nHijos\n  Colegio\n  Transporte escolar"}
          className="rounded-lg border border-borde bg-elevada px-3 py-2 font-mono text-sm focus:border-monte focus:outline-none"
        />
      </label>

      {lectura?.errores.map((e) => (
        <Aviso key={e}>{e}</Aviso>
      ))}
      {resultado && <Aviso tipo={resultado.tipo}>{resultado.texto}</Aviso>}

      {vista && vista.grupos.length > 0 && (
        <section aria-label="Vista previa" className="max-h-72 overflow-y-auto rounded-xl border border-borde p-3">
          <p className="mb-2 text-sm font-semibold">
            {vista.nuevas ? `${vista.nuevas} ${vista.nuevas === 1 ? "nueva" : "nuevas"}` : "Todas ya existen"} · {vista.grupos.length}{" "}
            {vista.grupos.length === 1 ? "categoría principal" : "categorías principales"}
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {vista.grupos.map((g) => (
              <li key={`${g.clase}|${g.padre}`}>
                <span className="font-medium">{g.padre}</span> <Marca nueva={g.nueva} />
                {g.clase === "ingreso" && <span className="ml-1 text-xs text-tenue">(ingreso)</span>}
                {g.hijas.length > 0 && (
                  <ul className="mt-1 ml-4 border-l border-borde pl-3">
                    {g.hijas.map((h) => (
                      <li key={h.nombre}>
                        {h.nombre} <Marca nueva={h.nueva} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex justify-end gap-3 border-t border-divisor pt-4">
        {ventana && (
          <button type="button" onClick={ventana.cerrar} className="inline-flex h-10 items-center rounded-lg px-4 text-[15px] font-semibold hover:bg-mosaico">
            {resultado?.tipo === "ok" ? "Cerrar" : "Cancelar"}
          </button>
        )}
        <Boton type="button" onClick={importar} disabled={pendiente || !vista?.nuevas} className="min-w-40">
          {pendiente ? "Importando…" : vista?.nuevas ? `Importar ${vista.nuevas}` : "Importar"}
        </Boton>
      </div>
    </div>
  );
}

function Marca({ nueva }: { nueva: boolean }) {
  return (
    <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", nueva ? "bg-ok-fondo text-ok-tinta" : "bg-mosaico text-tenue")}>
      {nueva ? "Nueva" : "Ya existe"}
    </span>
  );
}
