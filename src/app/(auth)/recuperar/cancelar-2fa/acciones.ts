"use server";

import { crearClienteServicio, hayServicio } from "@/lib/supabase/servicio";

export type EstadoCancelar = { ok?: boolean; error?: string } | null;

/**
 * Enlace «No fui yo: cancelar» del correo de recuperación (decisión 50). Página pública: quien la abre puede no tener
 * sesión. El token (48 hex) solo existe en ese correo; la base guarda su sha256.
 */
export async function cancelarRecuperacion2fa(_: EstadoCancelar, datos: FormData): Promise<EstadoCancelar> {
  const token = String(datos.get("t") ?? "");
  if (!/^[0-9a-f]{48}$/.test(token)) return { error: "El enlace no es válido. Ábrelo de nuevo desde el correo." };
  if (!hayServicio()) return { error: "No pudimos cancelar en este momento. Escríbenos a soporte." };
  const { data, error } = await crearClienteServicio().rpc("recuperacion_2fa_cancelar", { p_token: token });
  if (error) return { error: "No pudimos cancelar en este momento. Inténtalo de nuevo." };
  return data ? { ok: true } : { error: "Esta recuperación ya no está en curso: ya se canceló o ya se aplicó." };
}
