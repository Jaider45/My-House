import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { FRECUENCIAS, primeraDesde, type Frecuencia } from "@/lib/recurrentes";
import { hoy } from "@/lib/fechas";
import { normalizarDescripcion } from "@/lib/importacion";
import type { ReglaComercio } from "@/lib/comprobantes";
import type { Contexto } from "@/lib/sesion";
import type { crearClienteServidor } from "@/lib/supabase/server";
import { problemaDelPatron, probarPatron, type PruebaRegla } from "./index";

/**
 * Guardar la configuración del hogar: categorías, reglas por comercio, recordatorios, pagos fijos y presupuesto.
 * Lo usan las acciones de la app (después de leer el formulario) y el conector de Claude (`/api/mcp`), así nada se
 * guarda por un camino distinto (decisión 61). Cada función revisa el rol antes de tocar la base y devuelve `Estado`.
 */

export type Ctx = Contexto & { supabase: Awaited<ReturnType<typeof crearClienteServidor>> };
type Resultado = { ok: string; error?: undefined } | { error: string; ok?: undefined };

const uuid = z.uuid();

// ── Categorías ──────────────────────────────────────────────────────────────────────────────────────────────────

export const esquemaCategoria = z.object({
  id: uuid.optional(),
  padre_id: uuid.nullable().optional(),
  nombre: z.string().trim().min(1, "Escribe el nombre.").max(60),
  clase: z.enum(["gasto", "ingreso"]),
  tipo: z.enum(["fijo", "variable"]),
  es_esencial: z.boolean(),
  excluir_de_costo_vida: z.boolean(),
  /** Ausente = no se cambia; null = ninguna. */
  tax_tag_id: uuid.nullable().optional(),
});
export type DatosCategoria = z.infer<typeof esquemaCategoria>;

const refrescarCategorias = () => revalidatePath("/categorias");

export async function guardarCategoria(ctx: Ctx, d: DatosCategoria): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const fila = {
    nombre: d.nombre,
    tipo: d.tipo,
    es_esencial: d.es_esencial,
    excluir_de_costo_vida: d.excluir_de_costo_vida,
    ...(d.tax_tag_id === undefined ? {} : { tax_tag_id: d.tax_tag_id }),
  };
  if (d.id) {
    const { data, error } = await ctx.supabase.from("categories").update(fila).eq("id", d.id).select("id");
    if (error) return { error: mensajeError(error) };
    if (!data.length) return { error: NO_ENCONTRADO };
  } else {
    const { error } = await ctx.supabase
      .from("categories")
      .insert({ ...fila, clase: d.clase, padre_id: d.padre_id ?? null, household_id: ctx.hogar.id });
    if (error) return { error: mensajeError(error) };
  }
  refrescarCategorias();
  return { ok: d.id ? "Guardado." : `«${d.nombre}» creada.` };
}

export async function archivarCategoria(ctx: Ctx, id: string, archivar: boolean): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.from("categories").update({ archivada: archivar }).eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescarCategorias();
  return { ok: archivar ? "Archivada." : "Activa otra vez." };
}

export async function eliminarCategoria(ctx: Ctx, id: string): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.from("categories").delete().eq("id", id).select("id");
  if (error?.code === "23503") return { error: "Tiene movimientos, reglas o subcategorías. Archívala en lugar de eliminarla." };
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescarCategorias();
  return { ok: "Eliminada." };
}

export const itemImportar = z.object({
  padre: z.string().trim().min(1).max(60),
  nombre: z.string().trim().min(1).max(60).nullable(),
  clase: z.enum(["gasto", "ingreso"]),
  tipo: z.enum(["fijo", "variable"]),
  esencial: z.boolean(),
  etiqueta: z.string().trim().max(60).nullable(),
});
export type ItemImportar = z.infer<typeof itemImportar>;

/** Importar en bloque (decisión 52): la base crea lo que falta y reutiliza lo que existe, todo o nada. */
export async function importarCategorias(ctx: Ctx, items: ItemImportar[]): Promise<Resultado> {
  const r = z.array(itemImportar).min(1, "No hay categorías para importar.").max(500, "Importa hasta 500 de una vez.").safeParse(items);
  if (!r.success) return { error: r.error.issues[0].message };
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.rpc("importar_categorias", { p_hogar: ctx.hogar.id, p_items: r.data });
  if (error) return { error: mensajeError(error) };
  const d = data as { padres: number; hijas: number; existentes: number; etiquetas_desconocidas: string[] };
  refrescarCategorias();
  const creadas = d.padres + d.hijas;
  const n = (cantidad: number, una: string, varias: string) => `${cantidad} ${cantidad === 1 ? una : varias}`;
  const partes = [
    creadas ? `Creé ${n(creadas, "categoría", "categorías")}: ${n(d.padres, "principal", "principales")} y ${n(d.hijas, "subcategoría", "subcategorías")}.` : "No había categorías nuevas.",
    d.existentes ? (d.existentes === 1 ? "1 ya existía y la dejé como estaba." : `${d.existentes} ya existían y las dejé como estaban.`) : "",
    d.etiquetas_desconocidas.length ? `No reconocí estas etiquetas DIAN: ${d.etiquetas_desconocidas.join(", ")}.` : "",
  ];
  return { ok: partes.filter(Boolean).join(" ") };
}

// ── Reglas por comercio (merchant_rules) ────────────────────────────────────────────────────────────────────────

export const esquemaReglaComercio = z.object({
  id: uuid.optional(),
  patron: z.string().trim().min(2).max(80),
  category_id: uuid,
  ambito: z.enum(["personal", "negocio"]).nullable().optional(),
});
export type DatosReglaComercio = z.infer<typeof esquemaReglaComercio>;

const refrescarReglas = () => {
  revalidatePath("/comprobantes");
  revalidatePath("/categorias");
};

/** Crea o cambia una regla. Si ya hay una con ese patrón, la reemplaza (la última palabra de la familia gana). */
export async function guardarReglaComercio(ctx: Ctx, d: DatosReglaComercio): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const problema = problemaDelPatron(d.patron);
  if (problema) return { error: problema };
  const patron = normalizarDescripcion(d.patron);
  const fila = { patron, category_id: d.category_id, ...(d.ambito === undefined ? {} : { ambito: d.ambito }), activa: true };
  const { data, error } = d.id
    ? await ctx.supabase.from("merchant_rules").update(fila).eq("id", d.id).select("id")
    : await ctx.supabase.from("merchant_rules").upsert({ ...fila, household_id: ctx.hogar.id }, { onConflict: "household_id,patron" }).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescarReglas();
  return { ok: `Listo: lo de «${patron}» irá a esa categoría.` };
}

export async function cambiarReglaComercio(ctx: Ctx, id: string, activa: boolean): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.from("merchant_rules").update({ activa }).eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescarReglas();
  return { ok: activa ? "Regla activada." : "Regla pausada." };
}

export async function eliminarReglaComercio(ctx: Ctx, id: string): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.from("merchant_rules").delete().eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescarReglas();
  return { ok: "Regla eliminada." };
}

/** Prueba una regla contra los movimientos de los últimos 12 meses, sin guardar nada. */
export async function probarReglaComercio(ctx: Ctx, patron: string, categoria: string | null): Promise<{ error: string } | { prueba: PruebaRegla }> {
  const problema = problemaDelPatron(patron);
  if (problema) return { error: problema };
  const desde = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const movimientos: { comercio: string; category_id: string | null; tipo: string }[] = [];
  // PostgREST corta en 1000 filas: de a páginas, máximo 5000 movimientos.
  for (let pagina = 0; pagina < 5; pagina++) {
    const { data, error } = await ctx.supabase
      .from("transactions")
      .select("comercio, category_id, tipo")
      .gte("fecha", desde)
      .not("comercio", "is", null)
      .neq("origen", "recurrente")
      .order("fecha", { ascending: false })
      .range(pagina * 1000, pagina * 1000 + 999);
    if (error) return { error: mensajeError(error) };
    movimientos.push(...data.map((m) => ({ comercio: m.comercio ?? "", category_id: m.category_id, tipo: m.tipo })));
    if (data.length < 1000) break;
  }
  const { data: reglas, error } = await ctx.supabase.from("merchant_rules").select("patron, category_id, ambito, activa");
  if (error) return { error: mensajeError(error) };
  return { prueba: probarPatron(patron, categoria, movimientos, (reglas ?? []) as ReglaComercio[]) };
}

// ── Recordatorios ───────────────────────────────────────────────────────────────────────────────────────────────

export const esquemaRecordatorio = z.object({
  id: uuid.optional(),
  nombre: z.string().trim().min(1, "¿Qué hay que pagar?").max(80),
  fecha: z.iso.date("Escribe la fecha como AAAA-MM-DD."),
  monto: z.number().int().min(0).nullable(),
  repetir: z.enum(["una_vez", "mensual", "anual"]),
  avisos: z.array(z.number().int().refine((n) => [0, 1, 3, 7, 14, 30].includes(n), "Los avisos van 0, 1, 3, 7, 14 o 30 días antes.")).min(1, "Elige cuándo avisar."),
  canales: z.array(z.enum(["whatsapp", "correo", "notificacion"])).min(1, "Elige por dónde avisar."),
  avisar_todos: z.boolean(),
});
export type DatosRecordatorio = z.infer<typeof esquemaRecordatorio>;

export async function guardarRecordatorio(ctx: Ctx, d: DatosRecordatorio): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { id, monto, ...resto } = d;
  const fila = { ...resto, monto: monto || null };
  if (id) {
    const { data, error } = await ctx.supabase.from("reminders").update(fila).eq("id", id).select("id");
    if (error) return { error: mensajeError(error) };
    if (!data.length) return { error: NO_ENCONTRADO };
  } else {
    const { error } = await ctx.supabase.from("reminders").insert({ ...fila, household_id: ctx.hogar.id });
    if (error) return { error: mensajeError(error) };
  }
  revalidatePath("/recordatorios");
  return { ok: id ? "Recordatorio actualizado." : "Recordatorio guardado." };
}

/** Prende o apaga un recordatorio (`recordatorio`) o el aviso de un pago fijo (`regla`). */
export async function cambiarRecordatorio(ctx: Ctx, tipo: "recordatorio" | "regla", id: string, activo: boolean): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } =
    tipo === "regla"
      ? await ctx.supabase.from("recurring_rules").update({ recordar: activo }).eq("id", id).select("id")
      : await ctx.supabase.from("reminders").update({ activo }).eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  revalidatePath("/recordatorios");
  return { ok: activo ? "Recordatorio activado." : "Recordatorio pausado." };
}

export async function eliminarRecordatorio(ctx: Ctx, id: string): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data, error } = await ctx.supabase.from("reminders").delete().eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  revalidatePath("/recordatorios");
  return { ok: "Recordatorio eliminado." };
}

// ── Pagos fijos (recurring_rules) ───────────────────────────────────────────────────────────────────────────────

export const esquemaPagoFijo = z.object({
  id: uuid.optional(),
  descripcion: z.string().trim().min(1, "Escribe una descripción.").max(120),
  monto: z.number().int().positive("Escribe un monto mayor que cero."),
  tipo: z.enum(["gasto", "ingreso"]),
  account_id: z.uuid("Elige una cuenta."),
  category_id: z.uuid("Elige una categoría."),
  frecuencia: z.enum(FRECUENCIAS),
  fecha_inicio: z.iso.date("Escribe la fecha como AAAA-MM-DD."),
  /** «Recordarme 3 días antes» (correo a quienes registran; WhatsApp cuando esté conectado). */
  recordar: z.boolean(),
});
export type DatosPagoFijo = z.infer<typeof esquemaPagoFijo>;

function refrescarPagos() {
  revalidatePath("/recurrentes");
  revalidatePath("/movimientos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

/**
 * Quita los programados futuros de la regla y la reprograma desde hoy (cambios de monto, fecha o pausa).
 * Devuelve el mensaje de error del primer paso que falle, o null.
 */
async function reprogramar(ctx: Ctx, id: string, inicio: string, frecuencia: Frecuencia, activa: boolean): Promise<string | null> {
  const desde = hoy();
  const borrar = await ctx.supabase.from("transactions").delete().eq("recurring_rule_id", id).eq("estado", "programado").gte("fecha", desde);
  if (borrar.error) return mensajeError(borrar.error);
  const { ocurrencias, fecha } = primeraDesde(inicio, frecuencia, desde);
  const regla = await ctx.supabase.from("recurring_rules").update({ proxima_fecha: fecha, ocurrencias, activa }).eq("id", id).select("id");
  if (regla.error) return mensajeError(regla.error);
  if (!regla.data.length) return NO_ENCONTRADO;
  if (activa) {
    const generar = await ctx.supabase.rpc("generar_recurrentes_hogar", { p_household: ctx.hogar.id });
    if (generar.error) return mensajeError(generar.error);
  }
  return null;
}

export async function guardarPagoFijo(ctx: Ctx, d: DatosPagoFijo): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { id, ...campos } = d;
  const { ocurrencias, fecha } = primeraDesde(campos.fecha_inicio, campos.frecuencia, hoy());
  const res = id
    ? await ctx.supabase.from("recurring_rules").update(campos).eq("id", id).select("id, activa").maybeSingle()
    : await ctx.supabase
        .from("recurring_rules")
        .insert({ ...campos, household_id: ctx.hogar.id, proxima_fecha: fecha, ocurrencias })
        .select("id, activa")
        .single();
  if (res.error) return { error: mensajeError(res.error) };
  if (!res.data) return { error: NO_ENCONTRADO };
  const fallo = await reprogramar(ctx, res.data.id, campos.fecha_inicio, campos.frecuencia, res.data.activa);
  refrescarPagos();
  if (fallo) return { error: `Se guardó el pago fijo, pero no pude reprogramar sus pagos: ${fallo}` };
  return { ok: id ? "Cambios guardados." : "Listo: ya cuenta en el presupuesto y en el costo de vida del mes." };
}

export async function cambiarEstadoPagoFijo(ctx: Ctx, id: string, activar: boolean): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const { data: regla } = await ctx.supabase.from("recurring_rules").select("fecha_inicio, frecuencia").eq("id", id).maybeSingle();
  if (!regla) return { error: NO_ENCONTRADO };
  const fallo = await reprogramar(ctx, id, regla.fecha_inicio, regla.frecuencia, activar);
  refrescarPagos();
  if (fallo) return { error: fallo };
  return { ok: activar ? "Pago fijo reactivado." : "Pago fijo pausado." };
}

export async function eliminarPagoFijo(ctx: Ctx, id: string): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  // Los programados pendientes se van con la regla; los confirmados quedan como historia.
  const programados = await ctx.supabase.from("transactions").delete().eq("recurring_rule_id", id).eq("estado", "programado");
  if (programados.error) return { error: mensajeError(programados.error) };
  const { data, error } = await ctx.supabase.from("recurring_rules").delete().eq("id", id).select("id");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  refrescarPagos();
  return { ok: "Pago fijo eliminado." };
}

// ── Presupuesto (gasto variable por categoría) ──────────────────────────────────────────────────────────────────

export const esquemaPresupuesto = z.object({
  items: z
    .array(z.object({ category_id: uuid, monto: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) }))
    .max(500)
    // Una categoría repetida se queda con el último valor.
    .transform((items) => [...new Map(items.map((i) => [i.category_id, i])).values()]),
  /** `AAAA-MM`: solo ese mes. null = se repite cada mes. */
  soloMes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable(),
});

/** Gasto variable mensual por categoría (0 lo borra). Todo en una llamada (`guardar_presupuesto`): todo o nada. */
export async function guardarPresupuesto(ctx: Ctx, d: z.input<typeof esquemaPresupuesto>): Promise<Resultado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const r = esquemaPresupuesto.safeParse(d);
  if (!r.success) return { error: "Datos de presupuesto inválidos." };
  if (r.data.items.length) {
    const mes = r.data.soloMes ? `${r.data.soloMes}-01` : null;
    const { error } = await ctx.supabase.rpc("guardar_presupuesto", { p_hogar: ctx.hogar.id, p_items: r.data.items.map((i) => ({ ...i, mes })) });
    if (error) return { error: mensajeError(error) };
  }
  revalidatePath("/presupuesto");
  revalidatePath("/");
  return { ok: r.data.items.length ? "Presupuesto guardado." : "No había cambios." };
}

/** Para las acciones que esperan `Estado`. */
export const comoEstado = (r: Resultado): Estado => r;
