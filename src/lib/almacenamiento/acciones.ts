"use server";

import { obtenerContexto } from "@/lib/sesion";
import { mensajeError, SOLO_LECTURA } from "@/lib/acciones";
import { limitesApp } from "@/lib/plataforma/config";
import { obtenerAlmacen } from ".";
import { MB_EXTRACTO, type OrigenSubida, type Subida } from "./tipos";

/**
 * Paso 1 y 2 de una subida (decisión 51): la base aparta la ruta (rol, tipo, tamaño y cupo del plan) y el servidor
 * firma una URL para que el navegador suba el archivo DIRECTO al bucket. Aquí solo viajan el nombre, el tipo y el
 * tamaño: los bytes nunca pasan por el servidor de la app.
 */
export async function prepararSubida(e: { origen: OrigenSubida; mime: string; bytes: number; nombre: string }): Promise<{ error: string } | Subida> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  // Ajustes de la plataforma → «Tamaño máximo de un comprobante»; los extractos tienen el suyo.
  const maximoMb = e.origen === "extracto" ? MB_EXTRACTO : (await limitesApp()).comprobante_mb;
  if (!Number.isFinite(e.bytes) || e.bytes <= 0) return { error: `${e.nombre}: el archivo está vacío.` };
  if (e.bytes > maximoMb * 1024 * 1024) return { error: `${e.nombre} pesa más de ${maximoMb} MB.` };
  const { data: ruta, error } = await ctx.supabase.rpc("archivo_reservar", {
    p_hogar: ctx.hogar.id,
    p_origen: e.origen,
    p_mime: e.mime,
    p_bytes: Math.round(e.bytes),
    p_nombre: e.nombre.slice(0, 200),
  });
  if (error || !ruta) return { error: `${e.nombre}: ${mensajeError(error)}` };
  try {
    const almacen = await obtenerAlmacen();
    const { url, cabeceras } = await almacen.urlSubida(ruta, e.mime);
    return { ruta, url, cabeceras };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No pude preparar la subida." };
  }
}
