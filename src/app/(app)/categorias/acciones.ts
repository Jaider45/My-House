"use server";

import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, NO_ENCONTRADO, type Estado } from "@/lib/acciones";
import * as config from "@/lib/configuracion/servidor";

const opcional = z.uuid().optional().or(z.literal("").transform(() => undefined));

/** El formulario: casillas «on» y vacíos. Lo demás lo valida `esquemaCategoria` (compartido con el conector). */
const formulario = z.object({
  id: opcional,
  padre_id: opcional,
  nombre: z.string(),
  clase: z.string(),
  tipo: z.string(),
  es_esencial: z.literal("on").optional(),
  excluir_de_costo_vida: z.literal("on").optional(),
  /** Ausente = el formulario no la mostró (se deja como está); vacía = ninguna. */
  tax_tag_id: z.union([z.uuid(), z.literal("")]).optional(),
});

export async function guardarCategoria(_: Estado, datos: FormData): Promise<Estado> {
  const f = formulario.safeParse(Object.fromEntries(datos));
  if (!f.success) return { error: f.error.issues[0].message };
  const r = config.esquemaCategoria.safeParse({
    ...f.data,
    es_esencial: f.data.es_esencial === "on",
    excluir_de_costo_vida: f.data.excluir_de_costo_vida === "on",
    tax_tag_id: f.data.tax_tag_id === undefined ? undefined : f.data.tax_tag_id || null,
  });
  if (!r.success) return { error: r.error.issues[0].message };
  return config.guardarCategoria(await obtenerContexto(), r.data);
}

export async function archivarCategoria(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  const r = await config.archivarCategoria(ctx, id, datos.get("archivar") === "1");
  return r.ok ? { ok: "Listo." } : r;
}

export async function eliminarCategoria(_: Estado, datos: FormData): Promise<Estado> {
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  return config.eliminarCategoria(await obtenerContexto(), id);
}

/** Importar en bloque (decisión 52): la base crea lo que falta y reutiliza lo que existe, todo o nada. */
export async function importarCategorias(items: config.ItemImportar[]): Promise<Estado> {
  return config.importarCategorias(await obtenerContexto(), items);
}
