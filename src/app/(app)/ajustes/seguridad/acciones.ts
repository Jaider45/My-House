"use server";

import { crearClienteServidor } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { mensajeError } from "@/lib/acciones";

/*
 * Verificación en dos pasos (TOTP). Antes se hacía con supabase-js en el navegador, lo que sumaba ~260 KB de JS
 * (68 KB comprimidos) a esta pantalla y a /mfa. Ver docs/MEJORAS.md («Rendimiento React»).
 * Cada persona solo maneja sus propios factores: Supabase Auth los toma de la sesión de las cookies.
 */

export type Inscripcion = { factorId: string; qr: string; secreto: string };

/** Borra inscripciones a medias y crea una nueva: devuelve el QR y la clave manual. */
export async function iniciarDosPasos(): Promise<{ error: string } | { inscripcion: Inscripcion }> {
  const supabase = await crearClienteServidor();
  const { data: factores } = await supabase.auth.mfa.listFactors();
  await Promise.all(
    (factores?.all ?? []).filter((f) => f.status === "unverified").map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })),
  );
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "My House" });
  if (error) return { error: mensajeError(error) };
  return { inscripcion: { factorId: data.id, qr: data.totp.qr_code, secreto: data.totp.secret } };
}

/**
 * Confirma el autenticador y entrega los 10 códigos de respaldo (decisión 50): la sesión ya quedó en AAL2, que es lo
 * que exige `generar_codigos_respaldo`. Si fallaran, la 2FA queda activa igual y se generan desde Seguridad.
 */
export async function confirmarDosPasos(factorId: string, codigo: string): Promise<{ error?: string; codigos?: string[] }> {
  const code = codigo.replace(/\D/g, "");
  if (code.length !== 6) return { error: "Escribe los 6 dígitos del código." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: mensajeError(error) };
  const { data: codigos } = await supabase.rpc("generar_codigos_respaldo");
  revalidatePath("/ajustes/seguridad");
  return { codigos: codigos ?? undefined };
}

/** Códigos de respaldo nuevos: los anteriores dejan de servir. */
export async function generarCodigosRespaldo(): Promise<{ error?: string; codigos?: string[] }> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("generar_codigos_respaldo");
  if (error) return { error: mensajeError(error) };
  revalidatePath("/ajustes/seguridad");
  return { codigos: data };
}

export async function desactivarDosPasos(factorId: string): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return { error: mensajeError(error) };
  // Sin 2FA los códigos de respaldo no protegen nada; si se vuelve a activar, se entregan otros.
  await supabase.rpc("borrar_mis_codigos_respaldo");
  revalidatePath("/ajustes/seguridad");
  return {};
}

/** Celular de la persona y si autoriza avisos de My House por WhatsApp (Meta exige el consentimiento). */
export async function guardarCelular(_: { ok?: string; error?: string } | null, datos: FormData): Promise<{ ok?: string; error?: string }> {
  const supabase = await crearClienteServidor();
  const whatsapp = datos.get("whatsapp") === "1";
  const { error } = await supabase.rpc("guardar_contacto", { p_telefono: String(datos.get("telefono") ?? ""), p_whatsapp: whatsapp });
  if (error) return { error: mensajeError(error) };
  revalidatePath("/ajustes/seguridad");
  return { ok: whatsapp ? "Listo: te avisaremos también por WhatsApp. Responde BAJA cuando quieras dejar de recibirlos." : "Guardado." };
}
