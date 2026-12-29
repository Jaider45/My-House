"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { parsearFecha } from "@/lib/fechas";
import * as config from "@/lib/configuracion/servidor";

/** El formulario: montos y fechas como texto. Lo demás lo valida `esquemaPagoFijo` (compartido con el conector). */
const formulario = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  monto: z.coerce.number(),
  fecha_inicio: z.string().transform((v, c) => parsearFecha(v) ?? (c.addIssue({ code: "custom", message: "Fecha no válida." }), "")),
  /** «Recordarme 3 días antes». */
  recordar: z
    .enum(["1", "0"])
    .optional()
    .transform((v) => v !== "0"),
});

function refrescar() {
  revalidatePath("/recurrentes");
  revalidatePath("/movimientos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function guardarRegla(_: Estado, datos: FormData): Promise<Estado> {
  const crudo = Object.fromEntries(datos);
  const f = formulario.safeParse(crudo);
  if (!f.success) return { error: f.error.issues[0].message };
  const r = config.esquemaPagoFijo.safeParse({ ...crudo, ...f.data });
  if (!r.success) return { error: r.error.issues[0].message };
  return config.guardarPagoFijo(await obtenerContexto(), r.data);
}

export async function cambiarEstadoRegla(_: Estado, datos: FormData): Promise<Estado> {
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  return config.cambiarEstadoPagoFijo(await obtenerContexto(), id, datos.get("activar") === "1");
}

export async function eliminarRegla(_: Estado, datos: FormData): Promise<Estado> {
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  return config.eliminarPagoFijo(await obtenerContexto(), id);
}

/** «Generar pagos del mes»: programa ya todos los pagos fijos que faltan del mes (sin esperar a los 7 días antes). */
export async function generarPagosMes(): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.rpc("generar_pagos_mes", { p_household: ctx.hogar.id });
  if (error) return { error: mensajeError(error) };
  refrescar();
  return { ok: data ? `Listo: programamos ${data} ${data === 1 ? "pago" : "pagos"} del mes.` : "Ya estaban todos los pagos del mes." };
}
