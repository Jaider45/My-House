"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { mensajeError, SOLO_LECTURA } from "@/lib/acciones";
import { claveAgrupar, type Sugerencia, type TipoMov } from "@/lib/categorizacion";
import { aprenderCategorias, etiquetasPorCodigo, resolverCategorias, sugerirCategorias } from "@/lib/categorizacion/servidor";

/** Movimientos sin categoría que se revisan por vez (los más recientes). */
const MAX_MOVIMIENTOS = 1000;

export type Grupo = {
  clave: string;
  descripcion: string;
  tipo: TipoMov;
  ids: string[];
  total: number;
  sugerencia: Sugerencia | null;
};

/**
 * Revisa los movimientos sin categoría y propone una por comercio: reglas del hogar → lo que ya categorizaste →
 * reglas generales → IA (si `conIa` y hay proveedor). No cambia nada: la persona revisa y aplica.
 */
export async function proponerCategorias(entrada: { conIa: boolean }): Promise<{ grupos?: Grupo[]; aviso?: string; error?: string }> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase
    .from("transactions")
    .select("id, tipo, comercio, monto")
    .is("category_id", null)
    .in("tipo", ["gasto", "ingreso"])
    .not("comercio", "is", null)
    .order("fecha", { ascending: false })
    .limit(MAX_MOVIMIENTOS);
  if (error) return { error: mensajeError(error) };
  const movs = (data ?? []).filter((m) => m.comercio?.trim()).map((m) => ({ ...m, tipo: m.tipo as TipoMov, comercio: m.comercio! }));
  if (!movs.length) return { grupos: [] };

  const grupos = new Map<string, Omit<Grupo, "sugerencia">>();
  for (const m of movs) {
    const clave = claveAgrupar({ descripcion: m.comercio, tipo: m.tipo });
    const g = grupos.get(clave) ?? { clave, descripcion: m.comercio.trim(), tipo: m.tipo, ids: [], total: 0 };
    g.ids.push(m.id);
    g.total += m.monto;
    grupos.set(clave, g);
  }
  const lista = [...grupos.values()].sort((a, b) => b.ids.length - a.ids.length || b.total - a.total);
  const r = await sugerirCategorias(ctx, lista, { conIa: entrada.conIa });
  return {
    grupos: lista.map((g, i) => ({ ...g, sugerencia: r.sugerencias[i] })),
    aviso: [r.aviso, data && data.length >= MAX_MOVIMIENTOS ? `Revisé los ${MAX_MOVIMIENTOS} más recientes; aplica y vuelve a revisar para el resto.` : ""].filter(Boolean).join(" ") || undefined,
  };
}

/** Una categoría del hogar o una nueva por crear (`nueva:<clase>|<padre>|<hija>`, decisión 53). */
const categoriaElegida = z.union([z.uuid(), z.string().regex(/^nueva:(gasto|ingreso)\|[^|]{1,60}\|[^|]{0,60}$/)]);

const aplicar = z.object({
  grupos: z
    .array(
      z.object({
        descripcion: z.string().max(200),
        ids: z.array(z.uuid()).min(1).max(MAX_MOVIMIENTOS),
        category_id: categoriaElegida,
        /** Código de la etiqueta DIAN que propuso la IA (si no, queda la de la categoría). */
        etiqueta: z.string().max(40).nullish(),
      }),
    )
    .min(1)
    .max(MAX_MOVIMIENTOS),
  aprender: z.boolean(),
});

/**
 * Aplica las categorías elegidas (solo a lo que sigue sin categoría): primero crea las nuevas que la persona
 * confirmó, luego asigna y pone la etiqueta DIAN que propuso la IA a lo que no tenga. Si se pide, aprende reglas.
 */
export async function aplicarCategorias(entrada: z.infer<typeof aplicar>): Promise<{ ok?: string; error?: string }> {
  const r = aplicar.safeParse(entrada);
  if (!r.success) return { error: "Elige al menos una categoría." };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };

  let reales: Map<string, string>;
  try {
    reales = await resolverCategorias(ctx, r.data.grupos.map((g) => g.category_id));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pude crear las categorías nuevas." };
  }
  const grupos = r.data.grupos.map((g) => ({ ...g, category_id: reales.get(g.category_id)! }));
  const creadas = new Set(r.data.grupos.filter((g) => g.category_id.startsWith("nueva:")).map((g) => g.category_id)).size;

  // Una actualización por categoría (no por comercio): pocos viajes aunque haya cientos de comercios. La etiqueta DIAN
  // de la categoría la pone el trigger de la base al cambiar la categoría.
  const porCategoria = new Map<string, string[]>();
  for (const g of grupos) porCategoria.set(g.category_id, [...(porCategoria.get(g.category_id) ?? []), ...g.ids]);
  let actualizados = 0;
  for (const [category_id, ids] of porCategoria) {
    // Los ids van en la URL del filtro: de a 200 para no pasar el largo máximo.
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await ctx.supabase
        .from("transactions")
        .update({ category_id })
        .in("id", ids.slice(i, i + 200))
        .is("category_id", null)
        .select("id");
      if (error) return { error: mensajeError(error) };
      actualizados += data.length;
    }
  }
  // Etiqueta DIAN que la IA reconoció en el movimiento (4×1000, medicina prepagada…): solo donde no haya otra.
  const etiquetas = await etiquetasPorCodigo(ctx, grupos.map((g) => g.etiqueta));
  let etiquetados = 0;
  for (const g of grupos) {
    const tax = g.etiqueta ? etiquetas.get(g.etiqueta) : undefined;
    if (!tax) continue;
    for (let i = 0; i < g.ids.length; i += 200) {
      const { data } = await ctx.supabase.from("transactions").update({ tax_tag_id: tax }).in("id", g.ids.slice(i, i + 200)).is("tax_tag_id", null).select("id");
      etiquetados += data?.length ?? 0;
    }
  }
  const reglas = r.data.aprender ? await aprenderCategorias(ctx, grupos) : 0;

  revalidatePath("/movimientos");
  revalidatePath("/movimientos/revisar");
  revalidatePath("/");
  revalidatePath("/presupuesto");
  revalidatePath("/categorias");
  revalidatePath("/impuestos");
  return {
    ok: [
      `Categoricé ${actualizados} ${actualizados === 1 ? "movimiento" : "movimientos"}.`,
      creadas ? `Creé ${creadas} ${creadas === 1 ? "categoría nueva" : "categorías nuevas"}.` : "",
      etiquetados ? `Etiqueté ${etiquetados} para la DIAN.` : "",
      reglas ? `Aprendí ${reglas} ${reglas === 1 ? "regla" : "reglas"} para lo que llegue después.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}
