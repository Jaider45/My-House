"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { mensajeError, SOLO_LECTURA } from "@/lib/acciones";
import { claveAgrupar, type Sugerencia, type TipoMov } from "@/lib/categorizacion";
import { aprenderCategorias, sugerirCategorias } from "@/lib/categorizacion/servidor";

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

const aplicar = z.object({
  grupos: z
    .array(z.object({ descripcion: z.string().max(200), ids: z.array(z.uuid()).min(1).max(MAX_MOVIMIENTOS), category_id: z.uuid() }))
    .min(1)
    .max(MAX_MOVIMIENTOS),
  aprender: z.boolean(),
});

/** Aplica las categorías elegidas (solo a lo que sigue sin categoría) y, si se pide, las aprende como reglas. */
export async function aplicarCategorias(entrada: z.infer<typeof aplicar>): Promise<{ ok?: string; error?: string }> {
  const r = aplicar.safeParse(entrada);
  if (!r.success) return { error: "Elige al menos una categoría." };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };

  // Una actualización por categoría (no por comercio): pocos viajes aunque haya cientos de comercios.
  const porCategoria = new Map<string, string[]>();
  for (const g of r.data.grupos) porCategoria.set(g.category_id, [...(porCategoria.get(g.category_id) ?? []), ...g.ids]);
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
  const reglas = r.data.aprender ? await aprenderCategorias(ctx, r.data.grupos) : 0;

  revalidatePath("/movimientos");
  revalidatePath("/movimientos/revisar");
  revalidatePath("/");
  revalidatePath("/presupuesto");
  return {
    ok: `Categoricé ${actualizados} ${actualizados === 1 ? "movimiento" : "movimientos"}.${reglas ? ` Aprendí ${reglas} ${reglas === 1 ? "regla" : "reglas"} para lo que llegue después.` : ""}`,
  };
}
