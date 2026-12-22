"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { formatearCOP } from "@/lib/dinero";
import { IaNoConfigurada, type UsoIa } from "@/lib/ia";
import { confirmarSubidas, obtenerAlmacen, type Almacen, type ArchivoSubido } from "@/lib/almacenamiento";
import { registrarUsos } from "@/lib/ia/uso";
import { limitesApp } from "@/lib/plataforma/config";
import { patronDe, type Decision } from "@/lib/comprobantes";
import { catalogos, procesar, registrar, unirSiExiste } from "@/lib/comprobantes/servidor";

const MAX_ARCHIVOS = 5;

function refrescar() {
  revalidatePath("/comprobantes");
  revalidatePath("/movimientos");
  revalidatePath("/movimientos/revisar");
  revalidatePath("/");
}

/** Rutas de comprobantes que el navegador subió directo al bucket (decisión 51), en el campo `rutas` (JSON). */
function rutasDe(datos: FormData, hogar: string): string[] | null {
  try {
    const lista = JSON.parse(String(datos.get("rutas") ?? "[]")) as unknown;
    if (!Array.isArray(lista)) return null;
    const patron = new RegExp(`^${hogar}/comprobantes/[0-9a-f-]{36}\\.(jpg|png|webp|gif|pdf)$`);
    return lista.every((r) => typeof r === "string" && patron.test(r)) ? (lista as string[]) : null;
  } catch {
    return null;
  }
}

/** Mensaje de la familia con fotos, PDF o texto: se leen en paralelo y el asistente responde con el resumen. */
export async function enviarAlAsistente(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const texto = String(datos.get("texto") ?? "").trim().slice(0, 1000);
  const rutas = rutasDe(datos, ctx.hogar.id);
  if (!rutas) return { error: "No reconocí los archivos adjuntos. Vuelve a adjuntarlos." };
  if (!texto && !rutas.length) return { error: "Escribe un mensaje o adjunta un comprobante." };
  if (rutas.length > MAX_ARCHIVOS) return { error: `Máximo ${MAX_ARCHIVOS} archivos por mensaje.` };
  // Ajustes de la plataforma → «Tamaño máximo de un comprobante».
  const { comprobante_mb } = await limitesApp();
  let almacen: Almacen | null = null;
  let archivos: ArchivoSubido[] = [];
  if (rutas.length) {
    try {
      almacen = await obtenerAlmacen();
      archivos = await confirmarSubidas(ctx.supabase, almacen, rutas, "comprobante", comprobante_mb * 1024 * 1024);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "No pude recibir los archivos." };
    }
  }
  // El cupo de IA se reserva en paralelo con los catálogos: sus ~10 ms quedan escondidos.
  const [cat, cupo] = await Promise.all([
    catalogos(ctx),
    ctx.supabase.rpc("reservar_uso_ia", { p_hogar: ctx.hogar.id, p_tipo: "comprobante", p_cantidad: Math.max(1, archivos.length) }),
  ]);
  if (!cat.ia) return { error: new IaNoConfigurada().message };
  if (cupo.error) return { error: mensajeError(cupo.error) };
  const { data: mensaje } = await ctx.supabase
    .from("assistant_messages")
    .insert({ household_id: ctx.hogar.id, autor: "usuario", texto: texto || (archivos.length === 1 ? "Te mando este comprobante" : `Te mando ${archivos.length} comprobantes`) })
    .select("id")
    .single();

  const usos: UsoIa[] = [];
  const inicio = Date.now();
  try {
    const entradas = archivos.length ? archivos.map((archivo) => ({ archivo, texto: texto || undefined })) : [{ texto }];
    const resultados = await Promise.all(entradas.map((e) => procesar(ctx, cat, almacen, e, usos)));
    await registrarUsos(ctx, usos, Date.now() - inicio);
    const ids = resultados.map((r) => r.id);
    if (mensaje) await ctx.supabase.from("assistant_messages").update({ receipt_ids: ids }).eq("id", mensaje.id);

    const registrados = resultados.filter((r) => r.registrado);
    const total = registrados.reduce((s, r) => s + (r.registrado ?? 0), 0);
    const encabezado = registrados.length
      ? `Registré ${registrados.length} ${registrados.length === 1 ? "movimiento" : "movimientos"} por ${formatearCOP(total)}.`
      : resultados.length > 1
        ? `Leí los ${resultados.length} comprobantes.`
        : "";
    await ctx.supabase.from("assistant_messages").insert({
      household_id: ctx.hogar.id,
      autor: "asistente",
      texto: [encabezado, ...resultados.map((r) => r.resumen)].filter(Boolean).join("\n"),
      receipt_ids: ids,
    });
    refrescar();
    return { ok: encabezado || "Listo." };
  } catch (e) {
    refrescar();
    return { error: e instanceof Error ? e.message : "No pude procesar el mensaje." };
  }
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
  const comercio = leido.comercio || "Comprobante";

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
    await ctx.supabase.from("receipts").update({ estado: unido ? "soporte" : "registrado", transaction_id: transaccion, pregunta: null }).eq("id", recibo.id);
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
