"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { clasificar, huellas, type Clasificacion, type FilaLeida } from "@/lib/importacion";
import type { Sugerencia } from "@/lib/categorizacion";
import { aprenderCategorias, etiquetasPorCodigo, resolverCategorias, sugerirCategorias } from "@/lib/categorizacion/servidor";
import { validarMovimiento } from "@/lib/ingesta";
import { hoy, sumarDias } from "@/lib/fechas";
import { IaNoConfigurada, iaDelHogar, leerExtracto, type UsoIa } from "@/lib/ia";
import { registrarUsos } from "@/lib/ia/uso";
import { registrarError } from "@/lib/registro-tecnico";
import { archivoParaIa, confirmarSubidas, obtenerAlmacen } from "@/lib/almacenamiento";
import { MB_EXTRACTO } from "@/lib/almacenamiento/tipos";
import { crearClienteServicio, hayServicio } from "@/lib/supabase/servicio";

const MAX_FILAS = 5000;

const fila = z.object({
  fila: z.number().int(),
  fecha: z.iso.date(),
  monto: z.number().int().positive(),
  tipo: z.enum(["ingreso", "gasto"]),
  descripcion: z.string().max(200),
});

const mapeo = z.object({
  fecha: z.string(),
  descripcion: z.string(),
  modo: z.enum(["unico", "separado"]),
  monto: z.string().optional(),
  debito: z.string().optional(),
  credito: z.string().optional(),
  gastosNegativos: z.boolean(),
});

export type Analisis = { error?: string; estados?: Clasificacion[]; sugerencias?: (Sugerencia | null)[] };

/**
 * Clasifica cada fila (nuevo / duplicado / posible) y sugiere categoría con las reglas del hogar, su historial y
 * las reglas generales. Sin IA: responde al instante; la IA va aparte (`categorizarConIa`).
 */
export async function analizarImportacion(entrada: { cuentaId: string; filas: FilaLeida[] }): Promise<Analisis> {
  const r = z.object({ cuentaId: z.uuid(), filas: z.array(fila).min(1).max(MAX_FILAS) }).safeParse(entrada);
  if (!r.success) return { error: "El archivo no tiene filas válidas." };
  const { cuentaId, filas } = r.data;
  const ctx = await obtenerContexto();

  const fechas = filas.map((f) => f.fecha).sort();
  const [existentes, sugeridas, hashes] = await Promise.all([
    ctx.supabase
      .from("transactions")
      .select("fecha, monto, tipo, import_hash, origen")
      .eq("account_id", cuentaId)
      .gte("fecha", sumarDias(fechas[0], -2))
      .lte("fecha", sumarDias(fechas[fechas.length - 1], 2))
      .limit(20_000),
    sugerirCategorias(ctx, filas, { conIa: false }),
    huellas(cuentaId, filas),
  ]);
  if (existentes.error) return { error: mensajeError(existentes.error) };

  return { estados: clasificar(filas, hashes, existentes.data), sugerencias: sugeridas.sugerencias };
}

const pendiente = z.object({ descripcion: z.string().max(200), tipo: z.enum(["ingreso", "gasto"]) });

/** Pide a la IA categoría para las filas que ninguna regla resolvió (las repetidas van una sola vez). */
export async function categorizarConIa(entrada: { filas: { descripcion: string; tipo: "ingreso" | "gasto" }[] }): Promise<{ sugerencias?: (Sugerencia | null)[]; aviso?: string; error?: string }> {
  const r = z.object({ filas: z.array(pendiente).min(1).max(MAX_FILAS) }).safeParse(entrada);
  if (!r.success) return { error: "No hay movimientos para categorizar." };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const res = await sugerirCategorias(ctx, r.data.filas, { conIa: true });
  if (res.ia === "no_configurada") return { error: new IaNoConfigurada().message };
  return { sugerencias: res.sugerencias, aviso: res.aviso };
}

export type Resultado = { error?: string; importadas?: number; duplicadas?: number; reglas?: number };

/**
 * Importa las filas marcadas. Recibe TODAS las filas del archivo para calcular las huellas igual que en el
 * análisis (la huella depende de las repeticiones dentro del archivo). El índice único (cuenta, huella) es la
 * última barrera contra duplicados.
 */
export async function importarMovimientos(entrada: {
  cuentaId: string;
  archivo: string;
  mapeo: z.infer<typeof mapeo>;
  /** `category_id`: id o categoría nueva por crear (`nueva:…`); `etiqueta`: código DIAN que propuso la IA. */
  filas: (FilaLeida & { incluir: boolean; category_id: string | null; etiqueta?: string | null })[];
  /** Banco del formato reconocido (Catálogos) y filas que no se pudieron leer: métricas de la consola. */
  banco?: string | null;
  invalidas?: number;
  /** Ruta del PDF del extracto en el bucket (si vino en PDF): queda como soporte del lote. */
  extracto?: string | null;
  /** Recordar las categorías elegidas como reglas del comercio. */
  aprender?: boolean;
}): Promise<Resultado> {
  const r = z
    .object({
      cuentaId: z.uuid(),
      archivo: z.string().trim().min(1).max(200),
      mapeo,
      filas: z
        .array(
          fila.extend({
            incluir: z.boolean(),
            category_id: z.union([z.uuid(), z.string().regex(/^nueva:(gasto|ingreso)\|[^|]{1,60}\|[^|]{0,60}$/)]).nullable(),
            etiqueta: z.string().max(40).nullish(),
          }),
        )
        .min(1)
        .max(MAX_FILAS),
      banco: z.string().trim().max(60).nullish(),
      invalidas: z.number().int().min(0).max(MAX_FILAS).optional(),
      extracto: z.string().regex(/^[0-9a-f-]{36}\/extractos\/[0-9a-f-]{36}\.pdf$/).nullish(),
      aprender: z.boolean().optional(),
    })
    .safeParse(entrada);
  if (!r.success) return { error: "Datos de importación inválidos." };
  const { cuentaId, archivo, filas } = r.data;
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };

  const hashes = await huellas(cuentaId, filas);
  const marcadas = filas.map((f, i) => ({ f, hash: hashes[i] })).filter(({ f }) => f.incluir);
  if (!marcadas.length) return { error: "No marcó ninguna fila para importar." };

  // Categorías nuevas que la persona confirmó (decisión 53): se crean antes de importar, todo o nada.
  let reales: Map<string, string>;
  try {
    reales = await resolverCategorias(ctx, marcadas.map(({ f }) => f.category_id));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pude crear las categorías nuevas." };
  }
  const elegidas = marcadas.map(({ f, hash }) => ({ f: { ...f, category_id: f.category_id ? (reales.get(f.category_id) ?? null) : null }, hash }));
  const etiquetas = await etiquetasPorCodigo(ctx, elegidas.map(({ f }) => f.etiqueta));

  const { data: lote, error: eLote } = await ctx.supabase
    .from("import_batches")
    .insert({
      household_id: ctx.hogar.id,
      account_id: cuentaId,
      archivo_nombre: archivo,
      filas_total: filas.length,
      filas_importadas: 0,
      filas_duplicadas: 0,
      banco: r.data.banco || null,
      filas_invalidas: r.data.invalidas ?? 0,
      archivo_ruta: r.data.extracto?.startsWith(`${ctx.hogar.id}/`) ? r.data.extracto : null,
    })
    .select("id")
    .single();
  if (eLote) return { error: mensajeError(eLote) };

  const registros = [];
  for (const { f, hash } of elegidas) {
    const v = validarMovimiento({
      tipo: f.tipo,
      fecha: f.fecha,
      monto: f.monto,
      account_id: cuentaId,
      category_id: f.category_id,
      comercio: f.descripcion,
      origen: "importacion",
    });
    if (!v.ok) return { error: `Fila ${f.fila}: ${v.error}` };
    // La etiqueta DIAN de la categoría la pone el trigger de la base; aquí solo la que la IA reconoció en la fila.
    const tax = f.etiqueta ? etiquetas.get(f.etiqueta) : undefined;
    registros.push({ ...v.movimiento, ...(tax ? { tax_tag_id: tax } : {}), household_id: ctx.hogar.id, import_batch_id: lote.id, import_hash: hash });
  }

  const { data: insertadas, error } = await ctx.supabase
    .from("transactions")
    .upsert(registros, { onConflict: "account_id,import_hash", ignoreDuplicates: true })
    .select("id");
  if (error) {
    await ctx.supabase.from("import_batches").delete().eq("id", lote.id);
    return { error: mensajeError(error) };
  }
  const importadas = insertadas?.length ?? 0;
  const duplicadas = filas.length - importadas;
  await Promise.all([
    ctx.supabase.from("import_batches").update({ filas_importadas: importadas, filas_duplicadas: duplicadas }).eq("id", lote.id),
    ctx.supabase.from("accounts").update({ mapeo_csv: r.data.mapeo }).eq("id", cuentaId),
  ]);
  if (!importadas) await ctx.supabase.from("import_batches").delete().eq("id", lote.id);
  const reglas =
    importadas && r.data.aprender !== false
      ? await aprenderCategorias(
          ctx,
          elegidas.flatMap(({ f }) => (f.category_id && f.descripcion ? [{ descripcion: f.descripcion, category_id: f.category_id }] : [])),
        )
      : 0;

  revalidatePath("/importar");
  revalidatePath("/movimientos");
  revalidatePath("/");
  return { importadas, duplicadas, reglas };
}

export async function deshacerLote(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  // Borrar el lote borra en cascada sus movimientos. El PDF del extracto (si lo hay) se borra del bucket.
  const { data, error } = await ctx.supabase.from("import_batches").delete().eq("id", id).select("id, archivo_ruta");
  if (error) return { error: mensajeError(error) };
  if (!data.length) return { error: NO_ENCONTRADO };
  const ruta = data[0].archivo_ruta;
  if (ruta && hayServicio()) {
    try {
      await (await obtenerAlmacen()).borrar([ruta]);
      await crearClienteServicio().rpc("archivos_olvidar", { p_rutas: [ruta] });
    } catch {
      // Si el bucket no responde, el archivo queda; la importación ya se deshizo.
    }
  }
  revalidatePath("/importar");
  revalidatePath("/movimientos");
  revalidatePath("/");
  return { ok: "Importación deshecha." };
}

/**
 * Lee un extracto en PDF con el modelo y devuelve sus filas (fecha, descripción, valor con signo) para que el
 * importador las trate igual que un CSV: mismo mapeo, mismas huellas y la misma detección de duplicados.
 */
export async function leerExtractoPdf(ruta: string): Promise<{ filas?: { fecha: string; descripcion: string; valor: number }[]; banco?: string | null; error?: string }> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  if (typeof ruta !== "string" || !ruta.startsWith(`${ctx.hogar.id}/extractos/`)) return { error: "Elige un archivo PDF." };
  // El PDF ya está en el bucket (lo subió el navegador): se confirma con HEAD en paralelo con el cupo de IA.
  const [ia, cupo, archivo] = await Promise.all([
    iaDelHogar(ctx),
    ctx.supabase.rpc("reservar_uso_ia", { p_hogar: ctx.hogar.id, p_tipo: "extracto" }),
    obtenerAlmacen()
      .then(async (almacen) => ({ almacen, subido: (await confirmarSubidas(ctx.supabase, almacen, [ruta], "extracto", MB_EXTRACTO * 1024 * 1024))[0] }))
      .catch((e: unknown) => (e instanceof Error ? e : new Error("No pude recibir el PDF."))),
  ]);
  if (archivo instanceof Error) return { error: archivo.message };
  if (!ia) return { error: new IaNoConfigurada().message };
  if (cupo.error) return { error: mensajeError(cupo.error) };
  const usos: UsoIa[] = [];
  const inicio = Date.now();
  try {
    const pdf = await archivoParaIa(archivo.almacen, archivo.subido);
    const { banco, filas } = await leerExtracto(ia, pdf, hoy(), (u) => usos.push(u)).finally(() =>
      registrarUsos(ctx, usos, Date.now() - inicio),
    );
    if (!filas.length) return { error: "No encontré movimientos en ese PDF. ¿Es un extracto?" };
    if (filas.length > MAX_FILAS) return { error: `El extracto tiene más de ${MAX_FILAS} movimientos: divídelo.` };
    return { banco, filas };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : "No pude leer el PDF.";
    await registrarError(ctx, "importacion", mensaje, { archivo: (archivo.subido.nombre ?? "").slice(0, 120), bytes: archivo.subido.bytes, proveedor: ia.proveedor, modelo: ia.modelo });
    return { error: mensaje };
  }
}
