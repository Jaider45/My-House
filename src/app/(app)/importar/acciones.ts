"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { huellas, type FilaLeida } from "@/lib/importacion";
import { emparejarExtracto, sugerirContraparte, type Emparejado, type Registrado } from "@/lib/conciliacion";
import { nombreTransferencia, type CuentaPropia } from "@/lib/conciliacion/propias";
import { planDeshacer, previoDe, type MovLote, type Union } from "@/lib/conciliacion/deshacer";
import { sincronizarPagosTarjeta } from "@/lib/conciliacion/tarjetas-servidor";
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

/** `contrapartes`: para transferencias genéricas sin pareja («TRANSFERENCIA NEQUI»), a quién se le pagó ese monto antes. */
export type Contraparte = { comercio: string; category_id: string | null; veces: number };
export type Analisis = { error?: string; pares?: Emparejado[]; sugerencias?: (Sugerencia | null)[]; contrapartes?: (Contraparte | null)[] };

const COLUMNAS_REGISTRADO =
  "id, fecha, monto, tipo, estado, category_id, debt_id, recurring_rule_id, comercio, account_id, cuenta_destino_id, import_hash, import_hash_destino, origen";
/** Para unir: además lo que guarda `import_uniones.previo` (decisión 59). */
const COLUMNAS_UNIR = `${COLUMNAS_REGISTRADO}, tax_tag_id, descripcion_banco`;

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
  const desde = sumarDias(fechas[0], -10);
  const hasta = sumarDias(fechas[fechas.length - 1], 10);
  const [propios, otros, historia, sugeridas, hashes, cuentas, miembros] = await Promise.all([
    // De esta cuenta (también lo que entra a ella por transferencia): lo importado (huellas) y lo registrado.
    ctx.supabase
      .from("transactions")
      .select(COLUMNAS_REGISTRADO)
      .or(`account_id.eq.${cuentaId},cuenta_destino_id.eq.${cuentaId}`)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .limit(20_000),
    // De las demás: una captura guardada con otra cuenta, o el otro lado ya importado de una transferencia propia
    // (lo que salió del banco hacia el Nequi, visto desde el Nequi).
    ctx.supabase
      .from("transactions")
      .select(COLUMNAS_REGISTRADO)
      .neq("account_id", cuentaId)
      .or(`cuenta_destino_id.is.null,cuenta_destino_id.neq.${cuentaId}`)
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .limit(5000),
    // Para adivinar a quién fue una transferencia genérica: lo pagado en los últimos meses.
    ctx.supabase
      .from("transactions")
      .select("fecha, monto, tipo, comercio, category_id")
      .eq("estado", "confirmado")
      .gte("fecha", sumarDias(fechas[0], -200))
      .lte("fecha", fechas[fechas.length - 1])
      .order("fecha", { ascending: false })
      .limit(5000),
    sugerirCategorias(ctx, filas, { conIa: false }),
    huellas(cuentaId, filas),
    ctx.supabase.from("accounts").select("id, tipo, nombre, entidad, ultimos4").eq("archivada", false),
    ctx.supabase.from("members").select("nombre"),
  ]);
  const error = propios.error ?? otros.error ?? historia.error ?? cuentas.error;
  if (error) return { error: mensajeError(error) };

  const pares = emparejarExtracto(filas, hashes, [...(propios.data ?? []), ...(otros.data ?? [])] as Registrado[], cuentaId, {
    cuentas: (cuentas.data ?? []) as CuentaPropia[],
    nombres: (miembros.data ?? []).map((m) => m.nombre),
  });
  const contrapartes = filas.map((f, i) => (pares[i].estado === "nuevo" ? sugerirContraparte(f, historia.data ?? []) : null));
  return { pares, sugerencias: sugeridas.sugerencias, contrapartes };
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

export type Resultado = { error?: string; importadas?: number; unidas?: number; duplicadas?: number; reglas?: number };

/**
 * Importa las filas marcadas. Recibe TODAS las filas del archivo para calcular las huellas igual que en el
 * análisis (la huella depende de las repeticiones dentro del archivo). El índice único (cuenta, huella) es la
 * última barrera contra duplicados.
 */
export async function importarMovimientos(entrada: {
  cuentaId: string;
  archivo: string;
  mapeo: z.infer<typeof mapeo>;
  /**
   * `category_id`: id o categoría nueva por crear (`nueva:…`); `etiqueta`: código DIAN que propuso la IA;
   * `unir_con`: movimiento ya registrado con que se une la fila (no se crea otro); `comercio`: a quién fue, si la
   * persona lo escribió («TRANSFERENCIA NEQUI» → «Doña Rosa»); `transferir`: la otra cuenta de la familia si es plata
   * entre cuentas propias (pago de la tarjeta, recarga al Nequi propio): se guarda como transferencia.
   */
  filas: (FilaLeida & {
    incluir: boolean;
    category_id: string | null;
    etiqueta?: string | null;
    unir_con?: string | null;
    comercio?: string | null;
    transferir?: string | null;
  })[];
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
            unir_con: z.uuid().nullish(),
            comercio: z.string().trim().max(120).nullish(),
            transferir: z.uuid().nullish(),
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

  // Cuentas propias de las transferencias (RLS: solo las del hogar), para validar y nombrar.
  const ids = [...new Set(elegidas.flatMap(({ f }) => (f.transferir ? [f.transferir] : [])))];
  const { data: otrasCuentas } = ids.length
    ? await ctx.supabase.from("accounts").select("id, tipo, nombre, entidad, ultimos4").in("id", [...ids, cuentaId])
    : { data: [] };
  const cuentaDe = new Map(((otrasCuentas ?? []) as CuentaPropia[]).map((c) => [c.id, c]));
  if (ids.some((id) => id === cuentaId || !cuentaDe.has(id))) {
    await ctx.supabase.from("import_batches").delete().eq("id", lote.id);
    return { error: "Una transferencia apunta a una cuenta que no existe o es la misma del extracto." };
  }

  // Las que ya estaban registradas se unen (decisión 57): el movimiento conserva su nombre y recibe la huella.
  // Con `transferir`, el otro lado de una transferencia propia que se importó suelto pasa a ser la transferencia.
  const aUnir = elegidas.filter(({ f }) => f.unir_con);
  let unidas: number;
  try {
    unidas =
      (await unirConRegistrados(ctx, lote.id, cuentaId, aUnir.filter(({ f }) => !f.transferir).map(({ f, hash }) => ({ ...f, unir_con: f.unir_con!, hash })))) +
      (await unirOtroLado(ctx, lote.id, cuentaId, cuentaDe, aUnir.filter(({ f }) => f.transferir).map(({ f, hash }) => ({ ...f, unir_con: f.unir_con!, transferir: f.transferir!, hash }))));
  } catch (e) {
    await ctx.supabase.from("import_batches").delete().eq("id", lote.id);
    return { error: e instanceof Error ? e.message : "No pude unir los movimientos ya registrados." };
  }

  const registros = [];
  /** Transferencias que entran a esta cuenta: su huella es la del lado destino. */
  const entrantes = [];
  for (const { f, hash } of elegidas.filter(({ f }) => !f.unir_con)) {
    const otra = f.transferir ? cuentaDe.get(f.transferir) : undefined;
    // Entre cuentas propias: si sale de esta cuenta va a la otra; si entra, viene de la otra.
    const [origen, destino] = otra ? (f.tipo === "gasto" ? [cuentaId, otra.id] : [otra.id, cuentaId]) : [cuentaId, null];
    const v = validarMovimiento({
      tipo: otra ? "transferencia" : f.tipo,
      fecha: f.fecha,
      monto: f.monto,
      account_id: origen,
      cuenta_destino_id: destino,
      category_id: f.category_id,
      comercio: f.comercio || (otra ? nombreTransferencia(cuentaDe.get(destino!)!) : f.descripcion),
      origen: "importacion",
    });
    if (!v.ok) return { error: `Fila ${f.fila}: ${v.error}` };
    // La etiqueta DIAN de la categoría la pone el trigger de la base; aquí solo la que la IA reconoció en la fila.
    const tax = f.etiqueta && !otra ? etiquetas.get(f.etiqueta) : undefined;
    const base = { ...v.movimiento, ...(tax ? { tax_tag_id: tax } : {}), household_id: ctx.hogar.id, import_batch_id: lote.id, descripcion_banco: f.descripcion || null };
    if (otra && f.tipo === "ingreso") entrantes.push({ ...base, import_hash: null, import_hash_destino: hash });
    else registros.push({ ...base, import_hash: hash });
  }

  const [normales, destino] = await Promise.all([
    registros.length
      ? ctx.supabase.from("transactions").upsert(registros, { onConflict: "account_id,import_hash", ignoreDuplicates: true }).select("id")
      : { data: [], error: null },
    entrantes.length
      ? ctx.supabase.from("transactions").upsert(entrantes, { onConflict: "cuenta_destino_id,import_hash_destino", ignoreDuplicates: true }).select("id")
      : { data: [], error: null },
  ]);
  const error = normales.error ?? destino.error;
  if (error) {
    await ctx.supabase.from("import_batches").delete().eq("id", lote.id);
    return { error: mensajeError(error) };
  }
  const importadas = (normales.data?.length ?? 0) + (destino.data?.length ?? 0);
  const duplicadas = filas.length - importadas - unidas;
  await Promise.all([
    ctx.supabase.from("import_batches").update({ filas_importadas: importadas, filas_duplicadas: duplicadas }).eq("id", lote.id),
    ctx.supabase.from("accounts").update({ mapeo_csv: r.data.mapeo }).eq("id", cuentaId),
  ]);
  if (!importadas) await ctx.supabase.from("import_batches").delete().eq("id", lote.id);
  const reglas =
    (importadas || unidas) && r.data.aprender !== false
      ? await aprenderCategorias(
          ctx,
          elegidas.flatMap(({ f }) => {
            if (f.transferir) return [];
            const nombre = f.comercio || f.descripcion;
            return f.category_id && nombre ? [{ descripcion: nombre, category_id: f.category_id }] : [];
          }),
        )
      : 0;
  await sincronizarPagosTarjeta(ctx.supabase, hoy(), [ctx.hogar.id]);

  revalidatePath("/importar");
  revalidatePath("/movimientos");
  revalidatePath("/");
  revalidatePath("/recurrentes");
  revalidatePath("/cuentas");
  return { importadas, unidas, duplicadas, reglas };
}

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

/**
 * Une cada fila con el movimiento que ya estaba registrado: guarda la huella (reimportar el extracto la reconoce) y
 * el texto del banco, conserva el nombre y la fecha que puso la familia, y si era un pago fijo pendiente lo confirma
 * con el monto y la fecha del banco. Se relee cada movimiento con RLS: solo se une lo del hogar y aún sin importar.
 */
async function unirConRegistrados(
  ctx: Ctx,
  loteId: string,
  cuentaId: string,
  filas: { unir_con: string; hash: string; fecha: string; monto: number; descripcion: string; category_id: string | null; comercio?: string | null }[],
): Promise<number> {
  if (!filas.length) return 0;
  const ids = [...new Set(filas.map((f) => f.unir_con))];
  if (ids.length !== filas.length) throw new Error("Dos filas del extracto apuntan al mismo movimiento registrado.");
  const { data, error } = await ctx.supabase.from("transactions").select(COLUMNAS_UNIR).in("id", ids);
  if (error) throw new Error(mensajeError(error));
  const existentes = new Map((data as unknown as Registrado[]).map((e) => [e.id, e]));
  let unidas = 0;
  for (const f of filas) {
    const e = existentes.get(f.unir_con);
    if (!e) continue;
    const programado = e.estado === "programado";
    const entra = e.tipo === "transferencia" && e.cuenta_destino_id === cuentaId;
    // Ya no está o ya se concilió por este lado: no se toca.
    if ((entra ? e.import_hash_destino : e.tipo === "transferencia" ? e.import_hash : e.import_hash || e.origen === "importacion")) continue;
    // Transferencia que entra a esta cuenta (el pago de la tarjeta visto desde la tarjeta): su huella va en
    // `import_hash_destino` (decisión 58); la del banco sigue en `import_hash`.
    const cambios = {
      descripcion_banco: f.descripcion || null,
      ...(entra ? { import_hash_destino: f.hash } : { import_hash: f.hash, account_id: cuentaId }),
      ...(programado ? { estado: "confirmado" as const, monto: f.monto, fecha: f.fecha } : {}),
      ...(!e.category_id && f.category_id ? { category_id: f.category_id } : {}),
      ...(f.comercio ? { comercio: f.comercio } : {}),
    };
    unidas += await aplicarUnion(ctx, loteId, e, cambios);
  }
  return unidas;
}

/**
 * El otro lado de una transferencia propia ya estaba importado como gasto o ingreso suelto (salió del banco como
 * «TRANSFERENCIA NEQUI»; ahora entra al Nequi): ese movimiento pasa a ser la transferencia, sin categoría, y guarda
 * las dos huellas —cada extracto reconoce la suya al reimportar—. No se crea otro.
 */
async function unirOtroLado(
  ctx: Ctx,
  loteId: string,
  cuentaId: string,
  cuentaDe: Map<string, CuentaPropia>,
  filas: { unir_con: string; transferir: string; hash: string; tipo: "gasto" | "ingreso"; monto: number; descripcion: string; comercio?: string | null }[],
): Promise<number> {
  if (!filas.length) return 0;
  const { data, error } = await ctx.supabase.from("transactions").select(COLUMNAS_UNIR).in("id", filas.map((f) => f.unir_con));
  if (error) throw new Error(mensajeError(error));
  const existentes = new Map((data as unknown as Registrado[]).map((e) => [e.id, e]));
  let unidas = 0;
  for (const f of filas) {
    const e = existentes.get(f.unir_con);
    // Debe ser el lado contrario, en la otra cuenta y por el mismo monto; si cambió desde el análisis, no se toca.
    if (!e || e.tipo === "transferencia" || e.tipo === f.tipo || e.account_id !== f.transferir || e.monto !== f.monto) continue;
    const sale = f.tipo === "gasto"; // sale de esta cuenta hacia la del movimiento existente
    const destino = cuentaDe.get(sale ? f.transferir : cuentaId)!;
    const cambios = {
      tipo: "transferencia" as const,
      category_id: null,
      debt_id: null,
      tax_tag_id: null,
      comercio: f.comercio || nombreTransferencia(destino),
      ...(sale
        ? { account_id: cuentaId, cuenta_destino_id: f.transferir, import_hash: f.hash, import_hash_destino: e.import_hash, descripcion_banco: f.descripcion || null }
        : { cuenta_destino_id: cuentaId, import_hash_destino: f.hash }),
    };
    unidas += await aplicarUnion(ctx, loteId, e, cambios);
  }
  return unidas;
}

/**
 * Cambia un movimiento que el lote no creó y guarda en `import_uniones` lo que tenía antes en esas columnas, para
 * que deshacer el lote lo devuelva (decisión 59). Primero la unión: si el cambio falla, se borra.
 */
async function aplicarUnion(ctx: Ctx, loteId: string, e: Registrado, cambios: Record<string, unknown>): Promise<number> {
  const previo = previoDe(e as unknown as Record<string, unknown>, cambios);
  const { error: eU } = await ctx.supabase
    .from("import_uniones")
    .upsert({ lote_id: loteId, transaction_id: e.id, household_id: ctx.hogar.id, previo: previo as never }, { onConflict: "lote_id,transaction_id" });
  if (eU) throw new Error(mensajeError(eU));
  const { data: hecho, error } = await ctx.supabase.from("transactions").update(cambios as never).eq("id", e.id).select("id");
  if (error || !hecho.length) await ctx.supabase.from("import_uniones").delete().eq("lote_id", loteId).eq("transaction_id", e.id);
  if (error) throw new Error(mensajeError(error));
  return hecho.length;
}

export async function deshacerLote(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  // Antes de borrar: lo que el lote unió vuelve a como estaba, y lo que creó pero otro extracto ya concilió se queda
  // con el otro lado (decisión 59). Después, borrar el lote borra en cascada lo demás que creó.
  const plan = await planDeLote(ctx, id);
  if ("error" in plan) return { error: plan.error };
  for (const c of plan.cambios) {
    const { error: eC } = await ctx.supabase.from("transactions").update(c.cambios as never).eq("id", c.id);
    if (eC) return { error: mensajeError(eC) };
  }
  for (const u of plan.unionesBorrar) await ctx.supabase.from("import_uniones").delete().eq("lote_id", u.lote_id).eq("transaction_id", u.transaction_id);
  // El PDF del extracto (si lo hay) se borra del bucket.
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
  await sincronizarPagosTarjeta(ctx.supabase, hoy(), [ctx.hogar.id]);
  revalidatePath("/cuentas");
  revalidatePath("/recurrentes");
  return { ok: plan.cambios.length ? "Importación deshecha. Lo que concilió otro extracto se conservó." : "Importación deshecha." };
}

/** Lo que creó el lote (de a 1000) y las uniones que lo tocan: lo que necesita `planDeshacer`. */
async function planDeLote(ctx: Ctx, lote: string): Promise<ReturnType<typeof planDeshacer> | { error: string }> {
  const creados: MovLote[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await ctx.supabase
      .from("transactions")
      .select("id, tipo, account_id, cuenta_destino_id, import_hash, import_hash_destino, import_batch_id, comercio, descripcion_banco")
      .eq("import_batch_id", lote)
      .order("id")
      .range(desde, desde + 999);
    if (error) return { error: mensajeError(error) };
    creados.push(...(data as MovLote[]));
    if (data.length < 1000) break;
  }
  const propias = await ctx.supabase.from("import_uniones").select("lote_id, transaction_id, previo").eq("lote_id", lote);
  if (propias.error) return { error: mensajeError(propias.error) };
  const uniones = [...(propias.data as Union[])];
  // Uniones de otros lotes sobre lo que creó este (de a 200 ids: la URL de PostgREST tiene límite).
  const ids = creados.filter((m) => m.tipo === "transferencia").map((m) => m.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await ctx.supabase.from("import_uniones").select("lote_id, transaction_id, previo").in("transaction_id", ids.slice(i, i + 200)).neq("lote_id", lote);
    if (error) return { error: mensajeError(error) };
    uniones.push(...(data as Union[]));
  }
  return planDeshacer(lote, creados, uniones);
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
