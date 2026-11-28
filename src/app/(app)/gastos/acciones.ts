"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { mensajeError, SOLO_ADMIN, type Estado } from "@/lib/acciones";
import { digitosAMonto } from "@/lib/dinero";
import { fusionarConfigHogar } from "@/lib/hogar";
import type { Json } from "@/lib/supabase/database.types";

const esquema = z.object({
  tope: z.string().transform((v) => digitosAMonto(v)).pipe(z.number().int().min(1000, "El tope mínimo es $ 1.000.").max(1_000_000, "El tope máximo es $ 1.000.000.")),
  veces: z.coerce.number().int().min(2, "Mínimo 2 veces al mes.").max(31, "Máximo 31 veces al mes."),
});

/** Qué cuenta como gasto hormiga en este hogar (solo administradores; decisión 54). */
export async function guardarHormiga(_: Estado, datos: FormData): Promise<Estado> {
  const r = esquema.safeParse(Object.fromEntries(datos));
  if (!r.success) return { error: r.error.issues[0].message };
  const ctx = await obtenerContexto();
  if (!ctx.esAdmin) return { error: SOLO_ADMIN };
  const { data, error: eLeer } = await ctx.supabase.from("households").select("config").eq("id", ctx.hogar.id).single();
  if (eLeer) return { error: mensajeError(eLeer) };
  const { data: hogar, error } = await ctx.supabase
    .from("households")
    .update({ config: fusionarConfigHogar(data.config, { hormiga: r.data }) as { [k: string]: Json } })
    .eq("id", ctx.hogar.id)
    .select("id");
  if (error) return { error: mensajeError(error) };
  if (!hogar.length) return { error: SOLO_ADMIN };
  revalidatePath("/gastos");
  return { ok: "Guardado." };
}
