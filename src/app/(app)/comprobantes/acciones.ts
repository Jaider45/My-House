"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { formatearCOP } from "@/lib/dinero";
import { comercioVacio, patronDe, type Decision } from "@/lib/comprobantes";
import { catalogos, procesar, registrar, unirSiExiste } from "@/lib/comprobantes/servidor";
import { IaNoConfigurada, type UsoIa } from "@/lib/ia";
import { registrarUsos } from "@/lib/ia/uso";
import { obtenerAlmacen } from "@/lib/almacenamiento";
import { atenderMensaje } from "./atender";
import { textoRespuesta } from "./respuesta";
import type { EstadoRecibo } from "./tipos";

function refrescar() {
  revalidatePath("/comprobantes");
  revalidatePath("/movimientos");
  revalidatePath("/movimientos/revisar");
  revalidatePath("/");
}

/** Mensaje de la familia con fotos, PDF o texto (Registrar → «Foto o PDF»). El chat usa `/api/asistente`, en vivo. */
export async function enviarAlAsistente(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  let rutas: unknown = null;
  try {
    rutas = JSON.parse(String(datos.get("rutas") ?? "[]"));
  } catch {
    // atenderMensaje lo rechaza
  }
  const r = await atenderMensaje(ctx, { texto: String(datos.get("texto") ?? ""), rutas });
  refrescar();
  return r;
}

/** Cuando el chat termina de transmitir: vacía la caché de las pantallas que cambiaron y trae la conversación guardada. */
export async function refrescarAsistente(): Promise<void> {
  refrescar();
}

/** Vuelve a leer un comprobante que falló (se demoró, el servicio no respondió…) sin volver a subirlo. */
export async function reintentarComprobante(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  const [{ data: recibo }, { data: mensaje }] = await Promise.all([
    ctx.supabase.from("receipts").select("id, estado, archivo_path, mime, nombre_archivo").eq("id", id).maybeSingle(),
    ctx.supabase.from("assistant_messages").select("texto").eq("autor", "usuario").contains("receipt_ids", [id]).limit(1).maybeSingle(),
  ]);
  if (!recibo) return { error: NO_ENCONTRADO };
  if (recibo.estado !== "error") return { error: "Ese comprobante ya se leyó." };
  // El texto por defecto («Te mando este comprobante») no dice nada del pago: solo se manda lo que la persona escribió.
  const escrito = mensaje?.texto && !/^Te mando (este comprobante|\d+ comprobantes)$/.test(mensaje.texto) ? mensaje.texto : undefined;
  if (!recibo.archivo_path && !escrito) return { error: "No encontré qué volver a leer. Envíalo de nuevo." };

  const [cat, cupo] = await Promise.all([catalogos(ctx), ctx.supabase.rpc("reservar_uso_ia", { p_hogar: ctx.hogar.id, p_tipo: "comprobante", p_cantidad: 1 })]);
  if (!cat.ia) return { error: new IaNoConfigurada().message };
  if (cupo.error) return { error: mensajeError(cupo.error) };
  const archivo = recibo.archivo_path ? { ruta: recibo.archivo_path, mime: recibo.mime ?? "image/jpeg", nombre: recibo.nombre_archivo, bytes: 0 } : undefined;
  const almacen = archivo ? await obtenerAlmacen() : null;
  await ctx.supabase.from("receipts").update({ estado: "procesando", pregunta: null }).eq("id", id);
  const usos: UsoIa[] = [];
  const inicio = Date.now();
  try {
    // La tarjeta del comprobante se actualiza en su lugar: no hace falta otro mensaje.
    const r = await procesar(ctx, cat, almacen, { archivo, texto: escrito }, usos, { recibo: id });
    // Si la respuesta era solo de este comprobante («No pude leerlo»), se actualiza para que no contradiga la tarjeta.
    const { data: ahora } = await ctx.supabase.from("receipts").select("estado, pregunta").eq("id", id).single();
    if (ahora)
      await ctx.supabase
        .from("assistant_messages")
        .update({ texto: textoRespuesta([{ ...r, estado: ahora.estado as EstadoRecibo, pregunta: ahora.pregunta }]) })
        .eq("autor", "asistente")
        .contains("receipt_ids", [id])
        .containedBy("receipt_ids", [id]);
  } catch (e) {
    await ctx.supabase.from("receipts").update({ estado: "error", pregunta: e instanceof Error ? e.message : "No pude leerlo." }).eq("id", id);
  }
  await registrarUsos(ctx, usos, Date.now() - inicio);
  refrescar();
  return { ok: "Listo." };
}

const esquemaResolver = z.object({
  id: z.uuid(),
  category_id: z.uuid("Elige la categoría."),
  monto: z.coerce.number().int().positive("Escribe el total."),
  fecha: z.iso.date("Escribe la fecha."),
  ambito: z.enum(["personal", "negocio"]),
  account_id: z.uuid("Elige la cuenta."),
  debt_id: z.union([z.uuid(), z.literal("")]).optional().transform((v) => v || null),
  aprender: z.literal("on").optional(),
  /** Solo si el comprobante no lo traía: lo escribe la persona cuando el chat lo pregunta. */
  comercio: z.string().trim().max(200).optional(),
});

/** Completa un comprobante por revisar, lo registra y, si se pide, aprende la regla del comercio. */
export async function resolverComprobante(_: Estado, datos: FormData): Promise<Estado> {
  const r = esquemaResolver.safeParse(Object.fromEntries(datos));
  if (!r.success) return { error: r.error.issues[0].message };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data: recibo } = await ctx.supabase.from("receipts").select("id, datos, archivo_path, estado").eq("id", r.data.id).single();
  if (!recibo || recibo.estado === "registrado") return { error: "Ese comprobante ya no está pendiente." };
  const leido = (recibo.datos ?? {}) as { comercio?: string; tipo?: "gasto" | "ingreso"; etiqueta_dian?: string | null };
  const comercio = r.data.comercio || (comercioVacio(leido.comercio) ? "Comprobante" : leido.comercio!.trim());

  try {
    const decision: Extract<Decision, { accion: "registrar" | "revisar" }> = {
      accion: "registrar",
      pregunta: null,
      tipo: leido.tipo ?? "gasto",
      comercio,
      fecha: r.data.fecha,
      monto: r.data.monto,
      category_id: r.data.category_id,
      account_id: r.data.account_id,
      cuentaLeida: true,
      tax_tag_id: null,
      debt_id: (leido.tipo ?? "gasto") === "gasto" ? r.data.debt_id : null,
      recurring_rule_id: null,
      ambito: r.data.ambito,
      porRegla: false,
    };
    const unido = await unirSiExiste(ctx, decision, recibo.archivo_path);
    const transaccion = unido?.id ?? (await registrar(ctx, decision, recibo.archivo_path));
    await ctx.supabase
      .from("receipts")
      // El lugar que escribió la persona queda en la tarjeta (antes decía «Comprobante»).
      .update({ estado: unido ? "soporte" : "registrado", transaction_id: transaccion, pregunta: null, ...(r.data.comercio ? { datos: { ...(recibo.datos as object), comercio } } : {}) })
      .eq("id", recibo.id);
    const patron = patronDe(comercio);
    if (r.data.aprender && patron.length >= 2) {
      await ctx.supabase
        .from("merchant_rules")
        .upsert({ household_id: ctx.hogar.id, patron, category_id: r.data.category_id, ambito: r.data.ambito, activa: true }, { onConflict: "household_id,patron" });
    }
    await ctx.supabase.from("assistant_messages").insert({
      household_id: ctx.hogar.id,
      autor: "asistente",
      texto: `Listo. ${unido ? unido.texto : `Registré ${comercio} por ${formatearCOP(r.data.monto)}.`}${r.data.aprender && patron ? ` Desde ahora, lo de «${patron}» irá a esa categoría sin preguntarte.` : ""}`,
      receipt_ids: [recibo.id],
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pude registrarlo." };
  }
  refrescar();
  return { ok: "Registrado." };
}

/** Deshace un comprobante registrado: borra el movimiento que creó (no toca movimientos a los que solo se adjuntó). */
export async function deshacerComprobante(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  const { data: recibo } = await ctx.supabase.from("receipts").select("id, estado, transaction_id").eq("id", id).maybeSingle();
  if (!recibo) return { error: NO_ENCONTRADO };
  if (recibo.estado === "registrado" && recibo.transaction_id) {
    const { error } = await ctx.supabase.from("transactions").delete().eq("id", recibo.transaction_id);
    if (error) return { error: mensajeError(error) };
  }
  const { data, error } = await ctx.supabase.from("receipts").update({ estado: "descartado", transaction_id: null }).eq("id", recibo.id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescar();
  return { ok: "Deshecho." };
}

export async function cambiarRegla(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  const { data, error } = await ctx.supabase.from("merchant_rules").update({ activa: datos.get("activa") === "1" }).eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  revalidatePath("/comprobantes");
  return { ok: "Listo." };
}
