"use server";

import { revalidatePath } from "next/cache";
import { obtenerContexto } from "@/lib/sesion";
import { mensajeError, NO_ENCONTRADO, type Estado } from "@/lib/acciones";

/**
 * Desconectar Claude: Supabase marca el permiso como revocado, cierra las sesiones de ese cliente e invalida sus
 * tokens de renovación (el token vigente vence en máximo una hora).
 */
export async function desconectarClaude(_: Estado, datos: FormData): Promise<Estado> {
  const cliente = String(datos.get("cliente") ?? "");
  if (!/^[\w-]{8,100}$/.test(cliente)) return { error: NO_ENCONTRADO };
  const ctx = await obtenerContexto();
  const { error } = await ctx.supabase.auth.oauth.revokeGrant({ clientId: cliente });
  if (error) return { error: mensajeError(error) };
  revalidatePath("/ajustes/claude");
  return { ok: "Desconectado." };
}
