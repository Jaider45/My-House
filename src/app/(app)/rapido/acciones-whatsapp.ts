"use server";

import { revalidatePath } from "next/cache";
import { obtenerContexto } from "@/lib/sesion";
import { mensajeError, SOLO_LECTURA, type Estado } from "@/lib/acciones";

/** Código de un solo uso (15 min) para mandar «vincular CODIGO» desde el WhatsApp que se quiere vincular. */
export async function pedirCodigoWhatsapp(): Promise<{ codigo: string } | { error: string }> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.rpc("crear_codigo_whatsapp");
  if (error || !data) return { error: mensajeError(error) };
  return { codigo: data };
}

/** Hora del recordatorio diario (vacío = sin recordatorio). */
export async function guardarRecordatorioWhatsapp(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  const valor = String(datos.get("hora") ?? "");
  const hora = valor === "" ? null : Number(valor);
  if (hora !== null && !(Number.isInteger(hora) && hora >= 0 && hora <= 23)) return { error: "Elige una hora válida." };
  const { error } = await ctx.supabase.rpc("guardar_recordatorio_whatsapp", { p_hora: hora as number });
  if (error) return { error: mensajeError(error) };
  revalidatePath("/rapido");
  return { ok: hora === null ? "Listo: sin recordatorio." : "Listo: te escribo a esa hora si ese día no registraste nada." };
}

export async function desvincularWhatsapp(): Promise<Estado> {
  const ctx = await obtenerContexto();
  const { error } = await ctx.supabase.rpc("desvincular_whatsapp");
  if (error) return { error: mensajeError(error) };
  revalidatePath("/rapido");
  return { ok: "Desvinculado. Ya no registro lo que llegue desde ese número." };
}
