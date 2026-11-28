"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { formatearCOP } from "@/lib/dinero";
import { hoy } from "@/lib/fechas";
import { aplicarPar, conciliar } from "@/lib/conciliacion/servidor";
import { entornoIa, IaNoConfigurada, leerComprobante, type UsoIa } from "@/lib/ia";
import { archivoParaIa, confirmarSubidas, obtenerAlmacen, type Almacen, type ArchivoSubido } from "@/lib/almacenamiento";
import { registrarUsos } from "@/lib/ia/uso";
import { registrarError } from "@/lib/registro-tecnico";
import { resolverIa } from "@/lib/ia/proveedores";
import { describirHogar, leerConfigHogar, type PersonaHogar } from "@/lib/hogar";
import type { Database } from "@/lib/supabase/database.types";
import { limitesApp } from "@/lib/plataforma/config";
import { CONFIANZA_MINIMA, decidir, patronDe, reglasGlobalesDelHogar, type Decision, type ReglaComercio } from "@/lib/comprobantes";

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

const MAX_ARCHIVOS = 5;

function refrescar() {
  revalidatePath("/comprobantes");
  revalidatePath("/movimientos");
  revalidatePath("/movimientos/revisar");
  revalidatePath("/");
}

/** Catálogos que la lectura y la decisión necesitan, en una sola ida a la base. */
async function catalogos(ctx: Ctx) {
  const [{ data: categorias }, { data: cuentas }, { data: etiquetas }, { data: reglas }, { data: hogar }, { data: personas }, { data: globales }, { data: umbral }, { data: deudas }, { data: pagosFijos }] = await Promise.all([
    ctx.supabase.from("categories").select("id, nombre, padre_id, clase").eq("archivada", false),
    ctx.supabase.from("accounts").select("id, nombre, tipo").eq("archivada", false).order("created_at"),
    ctx.supabase.from("tax_tags").select("id, nombre").eq("pais", ctx.hogar.pais),
    ctx.supabase.from("merchant_rules").select("patron, category_id, ambito, activa"),
    ctx.supabase.from("households").select("config").eq("id", ctx.hogar.id).single(),
    ctx.supabase.from("members").select("id, nombre, es_dependiente, parentesco, fecha_nacimiento, a_cargo_de, nota").order("created_at"),
    ctx.supabase.from("reglas_comercio_globales").select("patron, categoria, ambito").eq("pais", ctx.hogar.pais),
    ctx.supabase.from("plataforma_config").select("valor").eq("clave", "ia_umbral").maybeSingle(),
    ctx.supabase.from("debts").select("id, nombre").eq("archivada", false).order("created_at"),
    ctx.supabase.from("recurring_rules").select("id, descripcion").eq("activa", true).order("created_at"),
  ]);
  const config = leerConfigHogar(hogar?.config);
  return {
    categorias: categorias ?? [],
    cuentas: cuentas ?? [],
    etiquetas: etiquetas ?? [],
    reglas: (reglas ?? []) as ReglaComercio[],
    reglasGlobales: reglasGlobalesDelHogar(globales ?? [], categorias ?? []),
    deudas: deudas ?? [],
    pagosFijos: (pagosFijos ?? []).map((r) => ({ id: r.id, nombre: r.descripcion })),
    categoriaDeudas: categorias?.find((c) => c.nombre === "Deudas" && !c.padre_id && c.clase === "gasto")?.id ?? null,
    umbral: typeof umbral?.valor === "number" ? umbral.valor : CONFIANZA_MINIMA,
    ia: resolverIa(config.ia, await entornoIa()),
    hogar: describirHogar((personas ?? []) as PersonaHogar[], config.contexto, hoy()),
  };
}

async function registrar(ctx: Ctx, d: Extract<Decision, { accion: "registrar" | "revisar" }>, archivoPath: string | null) {
  const { data, error } = await ctx.supabase
    .from("transactions")
    .insert({
      household_id: ctx.hogar.id,
      account_id: d.account_id!,
      fecha: d.fecha!,
      monto: d.monto!,
      tipo: d.tipo,
      category_id: d.category_id,
      comercio: d.comercio,
      tax_tag_id: d.tax_tag_id,
      debt_id: d.debt_id,
      ambito: d.ambito,
      member_id: ctx.miembro.id,
      origen: "ocr",
    })
    .select("id")
    .single();
  if (error) throw new Error(mensajeError(error));
  if (archivoPath) await ctx.supabase.from("attachments").insert({ household_id: ctx.hogar.id, transaction_id: data.id, archivo_path: archivoPath, tipo: "factura" });
  return data.id;
}

type Resultado = { id: string; resumen: string; registrado?: number };

/**
 * Si el pago ya está en la base —el mismo movimiento, la cuota pendiente de la deuda o el pago fijo pendiente— se
 * concilia (ver src/lib/conciliacion) y el archivo queda adjunto a ese movimiento. null = hay que registrarlo.
 */
async function unirSiExiste(ctx: Ctx, d: Extract<Decision, { accion: "registrar" | "revisar" }>, archivoPath: string | null) {
  const par = await conciliar(ctx, { tipo: d.tipo, fecha: d.fecha!, monto: d.monto!, category_id: d.category_id, comercio: d.comercio, debt_id: d.debt_id, recurring_rule_id: d.recurring_rule_id });
  if (!par) return null;
  const r = await aplicarPar(ctx, par, {
    monto: d.monto!,
    fecha: d.fecha!,
    account_id: d.cuentaLeida ? d.account_id : null,
    category_id: d.category_id,
    debt_id: d.debt_id,
    tax_tag_id: d.tax_tag_id,
  });
  if (archivoPath) await ctx.supabase.from("attachments").insert({ household_id: ctx.hogar.id, transaction_id: r.id, archivo_path: archivoPath, tipo: "factura" });
  return { ...r, pagoFijo: par.motivo === "pago_fijo" };
}

/** Lee un comprobante (archivo o texto), decide y lo registra, adjunta o deja por revisar. */
async function procesar(ctx: Ctx, cat: Awaited<ReturnType<typeof catalogos>>, almacen: Almacen | null, entrada: { archivo?: ArchivoSubido; texto?: string }, usos: UsoIa[]): Promise<Resultado> {
  const fecha = hoy();
  const { data: recibo, error } = await ctx.supabase
    .from("receipts")
    .insert({ household_id: ctx.hogar.id, nombre_archivo: entrada.archivo?.nombre ?? null, mime: entrada.archivo?.mime ?? "text/plain" })
    .select("id")
    .single();
  if (error) throw new Error(mensajeError(error));

  const actualizar = (cambios: Database["public"]["Tables"]["receipts"]["Update"]) => ctx.supabase.from("receipts").update(cambios).eq("id", recibo.id);
  try {
    if (!cat.ia) throw new IaNoConfigurada();
    // El archivo ya está en el bucket (lo subió el navegador): la IA lo lee por una URL firmada.
    const archivoPath = entrada.archivo?.ruta ?? null;
    const lectura = await leerComprobante(
        cat.ia,
        {
          archivo: entrada.archivo && almacen ? await archivoParaIa(almacen, entrada.archivo) : undefined,
          texto: entrada.texto,
        },
        {
          hoy: fecha,
          categorias: cat.categorias.map((c) => c.nombre),
          cuentas: cat.cuentas.map((c) => c.nombre),
          etiquetas: cat.etiquetas.map((e) => e.nombre),
          deudas: cat.deudas.map((d) => d.nombre),
          pagosFijos: cat.pagosFijos.map((r) => r.nombre),
          hogar: cat.hogar,
        },
        (uso) => usos.push(uso),
      );
    const cuentaPorDefecto = cat.cuentas.find((c) => c.tipo !== "tarjeta")?.id ?? cat.cuentas[0]?.id ?? null;
    const d = decidir(lectura, { ...cat, hoy: fecha, cuentaPorDefecto });
    const datos = { ...lectura, confianza: lectura.confianza };

    if (d.accion === "descartar") {
      await actualizar({ archivo_path: archivoPath, estado: "descartado", datos, pregunta: d.motivo });
      return { id: recibo.id, resumen: d.motivo };
    }
    if (d.accion === "registrar") {
      const unido = await unirSiExiste(ctx, d, archivoPath);
      if (unido) {
        // «soporte»: deshacer el comprobante no borra el movimiento al que se unió (el pago fijo sigue existiendo).
        await actualizar({ archivo_path: archivoPath, estado: "soporte", datos, transaction_id: unido.id });
        return { id: recibo.id, resumen: `${d.comercio}: ${unido.texto}`, registrado: unido.pagoFijo ? d.monto! : undefined };
      }
      if (!d.account_id) {
        await actualizar({ archivo_path: archivoPath, estado: "por_revisar", datos, pregunta: "Crea una cuenta para poder registrarlo." });
        return { id: recibo.id, resumen: "Necesito que crees una cuenta antes de registrar comprobantes." };
      }
      const transaccion = await registrar(ctx, d, archivoPath);
      await actualizar({ archivo_path: archivoPath, estado: "registrado", datos, transaction_id: transaccion });
      return { id: recibo.id, resumen: `${d.comercio}: ${formatearCOP(d.monto!)} registrado.`, registrado: d.monto! };
    }
    await actualizar({ archivo_path: archivoPath, estado: "por_revisar", datos, pregunta: d.pregunta });
    return { id: recibo.id, resumen: `${d.comercio || "Un comprobante"}: ${d.pregunta}` };
  } catch (e) {
    const texto = e instanceof Error ? e.message : "No pude leer el comprobante.";
    await Promise.all([
      actualizar({ estado: "error", pregunta: texto }),
      registrarError(ctx, "ia", texto, { recibo: recibo.id, mime: entrada.archivo?.mime ?? "text/plain", proveedor: cat.ia?.proveedor ?? null, modelo: cat.ia?.modelo ?? null }),
    ]);
    if (e instanceof IaNoConfigurada) throw e;
    return { id: recibo.id, resumen: texto };
  }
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
