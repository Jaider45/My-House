import "server-only";
import { mensajeError } from "@/lib/acciones";
import { formatearCOP } from "@/lib/dinero";
import { hoy } from "@/lib/fechas";
import { aplicarPar, conciliar, confirmarTransferenciaPendiente } from "@/lib/conciliacion/servidor";
import { nombreTransferencia, pagoDeTarjeta, type CuentaPropia } from "@/lib/conciliacion/propias";
import { sincronizarPagosTarjeta } from "@/lib/conciliacion/tarjetas-servidor";
import { entornoIa, IaNoConfigurada, leerComprobante, type UsoIa } from "@/lib/ia";
import { archivoParaIa, type Almacen, type ArchivoSubido } from "@/lib/almacenamiento";
import { registrarError } from "@/lib/registro-tecnico";
import { resolverIa } from "@/lib/ia/proveedores";
import { describirHogar, leerConfigHogar, type PersonaHogar } from "@/lib/hogar";
import type { Database } from "@/lib/supabase/database.types";
import type { obtenerContexto } from "@/lib/sesion";
import { CONFIANZA_MINIMA, decidir, reglasGlobalesDelHogar, type Decision, type ReglaComercio } from ".";

/*
 * Lectura y registro de comprobantes (asistente). Lo usan el chat de la app (`comprobantes/acciones.ts`) y los
 * mensajes que llegan por WhatsApp (`/api/mensajes`), siempre con un contexto de sesión de la persona: todo pasa por RLS.
 */
export type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

/** Catálogos que la lectura y la decisión necesitan, en una sola ida a la base. */
export async function catalogos(ctx: Ctx) {
  const [{ data: categorias }, { data: cuentas }, { data: etiquetas }, { data: reglas }, { data: hogar }, { data: personas }, { data: globales }, { data: umbral }, { data: deudas }, { data: pagosFijos }] = await Promise.all([
    ctx.supabase.from("categories").select("id, nombre, padre_id, clase").eq("archivada", false),
    ctx.supabase.from("accounts").select("id, nombre, tipo, entidad, ultimos4").eq("archivada", false).order("created_at"),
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

export async function registrar(ctx: Ctx, d: Extract<Decision, { accion: "registrar" | "revisar" }>, archivoPath: string | null, origen: "ocr" | "whatsapp" = "ocr") {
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
      origen,
    })
    .select("id")
    .single();
  if (error) throw new Error(mensajeError(error));
  if (archivoPath) await ctx.supabase.from("attachments").insert({ household_id: ctx.hogar.id, transaction_id: data.id, archivo_path: archivoPath, tipo: "factura" });
  await sincronizarPagosTarjeta(ctx.supabase, hoy(), [ctx.hogar.id]);
  return data.id;
}

export type Resultado = { id: string; resumen: string; registrado?: number; transaccion?: string };

/** Registra el pago de la tarjeta: confirma su pago fijo pendiente o crea la transferencia. */
async function registrarPagoTarjeta(ctx: Ctx, d: Extract<Decision, { accion: "registrar" | "revisar" }>, p: { origen: string; tarjeta: CuentaPropia }, archivoPath: string | null, origen: "ocr" | "whatsapp") {
  const pendiente = await confirmarTransferenciaPendiente(ctx, { fecha: d.fecha!, monto: d.monto!, account_id: p.origen, cuenta_destino_id: p.tarjeta.id });
  let id = pendiente?.id;
  if (!id) {
    const { data, error } = await ctx.supabase
      .from("transactions")
      .insert({
        household_id: ctx.hogar.id,
        account_id: p.origen,
        cuenta_destino_id: p.tarjeta.id,
        fecha: d.fecha!,
        monto: d.monto!,
        tipo: "transferencia",
        comercio: nombreTransferencia(p.tarjeta),
        member_id: ctx.miembro.id,
        origen,
      })
      .select("id")
      .single();
    if (error) throw new Error(mensajeError(error));
    id = data.id;
  }
  if (archivoPath) await ctx.supabase.from("attachments").insert({ household_id: ctx.hogar.id, transaction_id: id, archivo_path: archivoPath, tipo: "factura" });
  await sincronizarPagosTarjeta(ctx.supabase, hoy(), [ctx.hogar.id]);
  return {
    id,
    texto: pendiente?.texto ?? `Pago de ${p.tarjeta.nombre}: ${formatearCOP(d.monto!)} registrado como transferencia (no cuenta como gasto: las compras ya contaron).`,
    nuevo: !pendiente,
  };
}

/**
 * Si el pago ya está en la base —el mismo movimiento, la cuota pendiente de la deuda o el pago fijo pendiente— se
 * concilia (ver src/lib/conciliacion) y el archivo queda adjunto a ese movimiento. null = hay que registrarlo.
 */
export async function unirSiExiste(ctx: Ctx, d: Extract<Decision, { accion: "registrar" | "revisar" }>, archivoPath: string | null) {
  const par = await conciliar(ctx, { tipo: d.tipo, fecha: d.fecha!, monto: d.monto!, category_id: d.category_id, comercio: d.comercio, debt_id: d.debt_id, recurring_rule_id: d.recurring_rule_id });
  if (!par) return null;
  const r = await aplicarPar(ctx, par, {
    monto: d.monto!,
    fecha: d.fecha!,
    account_id: d.cuentaLeida ? d.account_id : null,
    category_id: d.category_id,
    debt_id: d.debt_id,
    tax_tag_id: d.tax_tag_id,
    comercio: d.comercio,
  });
  if (archivoPath) await ctx.supabase.from("attachments").insert({ household_id: ctx.hogar.id, transaction_id: r.id, archivo_path: archivoPath, tipo: "factura" });
  return { ...r, pagoFijo: par.motivo === "pago_fijo" };
}

/** Pasos de un comprobante mientras se procesa. */
export type PasoRecibo = "leyendo" | "revisando";

/** Crea el comprobante en estado «procesando». */
export async function crearRecibo(ctx: Ctx, archivo?: ArchivoSubido) {
  const { data, error } = await ctx.supabase
    .from("receipts")
    .insert({ household_id: ctx.hogar.id, nombre_archivo: archivo?.nombre ?? null, mime: archivo?.mime ?? "text/plain" })
    .select("id")
    .single();
  if (error) throw new Error(mensajeError(error));
  return data.id;
}

/** Lee un comprobante (archivo o texto), decide y lo registra, adjunta o deja por revisar. */
export async function procesar(
  ctx: Ctx,
  cat: Awaited<ReturnType<typeof catalogos>>,
  almacen: Almacen | null,
  entrada: { archivo?: ArchivoSubido; texto?: string; origen?: "ocr" | "whatsapp" },
  usos: UsoIa[],
  opciones: {
    /** Recibo ya creado con `crearRecibo` (el chat lo muestra «leyendo» antes de procesarlo). */
    recibo?: string;
    /** Avisa en qué va: el chat lo muestra en vivo. */
    alPaso?: (paso: PasoRecibo) => void;
    cancelar?: AbortSignal;
  } = {},
): Promise<Resultado> {
  const fecha = hoy();
  const recibo = { id: opciones.recibo ?? (await crearRecibo(ctx, entrada.archivo)) };

  const actualizar = (cambios: Database["public"]["Tables"]["receipts"]["Update"]) => ctx.supabase.from("receipts").update(cambios).eq("id", recibo.id);
  try {
    if (!cat.ia) throw new IaNoConfigurada();
    // El archivo ya está en el bucket (lo subió el navegador): la IA lo lee por una URL firmada.
    const archivoPath = entrada.archivo?.ruta ?? null;
    opciones.alPaso?.("leyendo");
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
        opciones.cancelar,
      );
    opciones.alPaso?.("revisando");
    const cuentaPorDefecto = cat.cuentas.find((c) => c.tipo !== "tarjeta")?.id ?? cat.cuentas[0]?.id ?? null;
    const d = decidir(lectura, { ...cat, hoy: fecha, cuentaPorDefecto, fechaPorDefecto: entrada.archivo ? null : fecha });
    const datos = { ...lectura, confianza: lectura.confianza };

    if (d.accion === "descartar") {
      await actualizar({ archivo_path: archivoPath, estado: "descartado", datos, pregunta: d.motivo });
      return { id: recibo.id, resumen: d.motivo };
    }
    if (d.accion === "registrar") {
      const tarjeta = pagoDeTarjeta(d, cat.cuentas as CuentaPropia[], cuentaPorDefecto);
      if (tarjeta) {
        const r = await registrarPagoTarjeta(ctx, d, tarjeta, archivoPath, entrada.origen ?? "ocr");
        await actualizar({ archivo_path: archivoPath, estado: r.nuevo ? "registrado" : "soporte", datos, transaction_id: r.id });
        return { id: recibo.id, resumen: r.texto, transaccion: r.nuevo ? r.id : undefined };
      }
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
      const transaccion = await registrar(ctx, d, archivoPath, entrada.origen);
      await actualizar({ archivo_path: archivoPath, estado: "registrado", datos, transaction_id: transaccion });
      return { id: recibo.id, resumen: `${d.comercio}: ${formatearCOP(d.monto!)} registrado.`, registrado: d.monto!, transaccion };
    }
    await actualizar({ archivo_path: archivoPath, estado: "por_revisar", datos, pregunta: d.pregunta });
    return { id: recibo.id, resumen: `${d.comercio || "Un comprobante"}: ${d.pregunta}` };
  } catch (e) {
    const texto = e instanceof Error ? e.message : "No pude leer el comprobante.";
    await Promise.all([
      // El archivo queda guardado para poder reintentar sin volver a subirlo.
      actualizar({ estado: "error", pregunta: texto, archivo_path: entrada.archivo?.ruta ?? null }),
      registrarError(ctx, "ia", texto, { recibo: recibo.id, mime: entrada.archivo?.mime ?? "text/plain", proveedor: cat.ia?.proveedor ?? null, modelo: cat.ia?.modelo ?? null }),
    ]);
    if (e instanceof IaNoConfigurada) throw e;
    return { id: recibo.id, resumen: texto };
  }
}
