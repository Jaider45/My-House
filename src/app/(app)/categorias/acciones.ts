"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";

const opcional = z.uuid().optional().or(z.literal("").transform(() => undefined));

const esquema = z.object({
  id: opcional,
  padre_id: opcional,
  nombre: z.string().trim().min(1, "Escribe el nombre.").max(60),
  clase: z.enum(["gasto", "ingreso"]),
  tipo: z.enum(["fijo", "variable"]),
  es_esencial: z.literal("on").optional(),
  excluir_de_costo_vida: z.literal("on").optional(),
  /** Ausente = el formulario no la mostró (se deja como está); vacía = ninguna. */
  tax_tag_id: z.union([z.uuid(), z.literal("")]).optional(),
});

export async function guardarCategoria(_: Estado, datos: FormData): Promise<Estado> {
  const r = esquema.safeParse(Object.fromEntries(datos));
  if (!r.success) return { error: r.error.issues[0].message };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: "Tu rol es de solo lectura." };

  const { id, padre_id, nombre, clase, tipo } = r.data;
  const fila = {
    nombre,
    tipo,
    es_esencial: r.data.es_esencial === "on",
    excluir_de_costo_vida: r.data.excluir_de_costo_vida === "on",
    ...(r.data.tax_tag_id === undefined ? {} : { tax_tag_id: r.data.tax_tag_id || null }),
  };
  const { error } = id
    ? await ctx.supabase.from("categories").update(fila).eq("id", id)
    : await ctx.supabase
        .from("categories")
        .insert({ ...fila, clase, padre_id: padre_id ?? null, household_id: ctx.hogar.id });
  if (error) return { error: mensajeError(error) };
  revalidatePath("/categorias");
  return { ok: id ? "Guardado." : `«${nombre}» creada.` };
}

export async function archivarCategoria(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  const { data, error } = await ctx.supabase
    .from("categories")
    .update({ archivada: datos.get("archivar") === "1" })
    .eq("id", id)
    .select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  revalidatePath("/categorias");
  return { ok: "Listo." };
}

export async function eliminarCategoria(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: "Tu rol es de solo lectura." };
  const { error } = await ctx.supabase.from("categories").delete().eq("id", String(datos.get("id")));
  if (error?.code === "23503") {
    return { error: "Tiene movimientos, reglas o subcategorías. Archívala en lugar de eliminarla." };
  }
  if (error) return { error: mensajeError(error) };
  revalidatePath("/categorias");
  return { ok: "Eliminada." };
}

const itemImportar = z.object({
  padre: z.string().trim().min(1).max(60),
  nombre: z.string().trim().min(1).max(60).nullable(),
  clase: z.enum(["gasto", "ingreso"]),
  tipo: z.enum(["fijo", "variable"]),
  esencial: z.boolean(),
  etiqueta: z.string().trim().max(60).nullable(),
});

/** Importar en bloque (decisión 52): la base crea lo que falta y reutiliza lo que existe, todo o nada. */
export async function importarCategorias(items: z.infer<typeof itemImportar>[]): Promise<Estado> {
  const r = z.array(itemImportar).min(1, "No hay categorías para importar.").max(500, "Importa hasta 500 de una vez.").safeParse(items);
  if (!r.success) return { error: r.error.issues[0].message };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.rpc("importar_categorias", { p_hogar: ctx.hogar.id, p_items: r.data });
  if (error) return { error: mensajeError(error) };
  const d = data as { padres: number; hijas: number; existentes: number; etiquetas_desconocidas: string[] };
  revalidatePath("/categorias");
  const creadas = d.padres + d.hijas;
  const n = (cantidad: number, una: string, varias: string) => `${cantidad} ${cantidad === 1 ? una : varias}`;
  const partes = [
    creadas ? `Creé ${n(creadas, "categoría", "categorías")}: ${n(d.padres, "principal", "principales")} y ${n(d.hijas, "subcategoría", "subcategorías")}.` : "No había categorías nuevas.",
    d.existentes ? (d.existentes === 1 ? "1 ya existía y la dejé como estaba." : `${d.existentes} ya existían y las dejé como estaban.`) : "",
    d.etiquetas_desconocidas.length ? `No reconocí estas etiquetas DIAN: ${d.etiquetas_desconocidas.join(", ")}.` : "",
  ];
  return { ok: partes.filter(Boolean).join(" ") };
}
