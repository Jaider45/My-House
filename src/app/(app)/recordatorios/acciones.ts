"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { parsearFecha } from "@/lib/fechas";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_ADMIN, type Estado } from "@/lib/acciones";
import * as config from "@/lib/configuracion/servidor";
import { fusionarConfigHogar, leerConfigHogar } from "@/lib/hogar";
import type { Json } from "@/lib/supabase/database.types";

/** El formulario: fecha, monto y casillas como texto. Lo demás lo valida `esquemaRecordatorio` (compartido con el conector). */
const formulario = z.object({
  fecha: z.string().transform((v, c) => parsearFecha(v) ?? (c.addIssue({ code: "custom", message: "Escribe la fecha." }), "")),
  monto: z.coerce.number().int().min(0),
  avisos: z.array(z.coerce.number().int()),
  avisar_todos: z
    .enum(["1", "0"])
    .optional()
    .transform((v) => v !== "0"),
});

export async function guardarRecordatorio(_: Estado, datos: FormData): Promise<Estado> {
  const crudo = { ...Object.fromEntries(datos), avisos: datos.getAll("avisos"), canales: datos.getAll("canales") };
  const f = formulario.safeParse(crudo);
  if (!f.success) return { error: f.error.issues[0].message };
  const r = config.esquemaRecordatorio.safeParse({ ...crudo, ...f.data, id: undefined });
  if (!r.success) return { error: r.error.issues[0].message };
  return config.guardarRecordatorio(await obtenerContexto(), r.data);
}

/** Prende o apaga un recordatorio (`tipo` = recordatorio) o el aviso de un pago fijo (`tipo` = regla). */
export async function cambiarRecordatorio(_: Estado, datos: FormData): Promise<Estado> {
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  return config.cambiarRecordatorio(await obtenerContexto(), datos.get("tipo") === "regla" ? "regla" : "recordatorio", id, datos.get("activo") === "1");
}

/** Prende o apaga una preferencia de correo del hogar (solo administradores). */
async function cambiarCorreo(clave: "resumen_semanal" | "novedades", activo: boolean): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.esAdmin) return { error: SOLO_ADMIN };
  const { data, error: eLeer } = await ctx.supabase.from("households").select("config").eq("id", ctx.hogar.id).single();
  if (eLeer) return { error: mensajeError(eLeer) };
  const correo = { ...leerConfigHogar(data.config).correo, [clave]: activo };
  const { data: hogar, error } = await ctx.supabase
    .from("households")
    .update({ config: fusionarConfigHogar(data.config, { correo }) as { [k: string]: Json } })
    .eq("id", ctx.hogar.id)
    .select("id");
  if (error) return { error: mensajeError(error) };
  if (!hogar.length) return { error: SOLO_ADMIN };
  revalidatePath("/recordatorios");
  revalidatePath("/ajustes/privacidad");
  return { ok: activo ? "Activado." : "Apagado." };
}

export async function cambiarResumenSemanal(_: Estado, datos: FormData): Promise<Estado> {
  return cambiarCorreo("resumen_semanal", datos.get("activo") === "1");
}

/** Novedades y promociones de My House (las campañas solo llegan con esto activo). */
export async function cambiarNovedades(_: Estado, datos: FormData): Promise<Estado> {
  return cambiarCorreo("novedades", datos.get("activo") === "1");
}
