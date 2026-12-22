import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { cronAutorizado } from "@/lib/pagos/servidor";
import { crearClienteServicio, hayServicio } from "@/lib/supabase/servicio";
import { interpretar, normalizarTelefono, RESPUESTAS } from "@/lib/mensajeria";
import { abrirSesion } from "@/lib/mensajeria/servidor";
import { catalogos, procesar, type Ctx } from "@/lib/comprobantes/servidor";
import { restoDelPresupuesto } from "@/lib/presupuesto/servidor";
import { registrarUsos } from "@/lib/ia/uso";
import { confirmarSubidas, obtenerAlmacen, type Almacen, type ArchivoSubido } from "@/lib/almacenamiento";
import { limitesApp } from "@/lib/plataforma/config";
import { mensajeError } from "@/lib/acciones";
import type { UsoIa } from "@/lib/ia";

/*
 * Registrar por WhatsApp (decisión 56). Un intermediario (n8n con Evolution, o la API de Meta) recibe el mensaje,
 * lo manda aquí con `Authorization: Bearer MENSAJES_SECRETO` y envía la `respuesta` de vuelta al chat.
 * `respuesta: null` = no contestar (mensaje repetido, de un grupo o sin nada que hacer).
 */
export const maxDuration = 60;

const MB_MAXIMO = 3; // Vercel corta el cuerpo en 4,5 MB y el base64 pesa un tercio más.

const esquema = z.object({
  canal: z.literal("whatsapp").default("whatsapp"),
  /** Número de quien escribe («573001234567» o «573001234567@s.whatsapp.net»). */
  de: z.string().min(5).max(80),
  /** Id del mensaje en el canal: el mismo mensaje no se procesa dos veces. */
  id: z.string().min(1).max(200),
  texto: z.string().max(4000).optional(),
  archivo: z
    .object({
      base64: z.string().min(1),
      mime: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
      nombre: z.string().max(200).optional(),
    })
    .optional(),
});

const responder = (respuesta: string | null, extra: Record<string, unknown> = {}) => NextResponse.json({ respuesta, ...extra });

export async function POST(request: NextRequest) {
  if (!cronAutorizado(request.headers.get("authorization"), process.env.MENSAJES_SECRETO)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!hayServicio()) return NextResponse.json({ error: "Falta la llave de servicio" }, { status: 503 });
  const leido = esquema.safeParse(await request.json().catch(() => null));
  if (!leido.success) return NextResponse.json({ error: leido.error.issues[0].message }, { status: 400 });
  const m = leido.data;

  const telefono = normalizarTelefono(m.de);
  if (!telefono) return responder(null, { ignorado: "remitente" });
  const servicio = crearClienteServicio();
  const { data: nuevo, error: errorNuevo } = await servicio.rpc("mensaje_entrante_nuevo", { p_canal: m.canal, p_id: m.id });
  if (errorNuevo) return NextResponse.json({ error: "No pude leer el mensaje" }, { status: 500 });
  if (!nuevo) return responder(null, { duplicado: true });

  const comando = m.archivo ? ({ tipo: "registro", texto: (m.texto ?? "").trim() } as const) : interpretar(m.texto ?? "");
  if (comando.tipo === "registro" && !comando.texto && !m.archivo) return responder(null, { ignorado: "vacio" });

  if (comando.tipo === "vincular") {
    const { data: dueno } = await servicio.rpc("vincular_whatsapp", { p_telefono: telefono, p_codigo: comando.codigo });
    if (!dueno) return responder(RESPUESTAS.codigoInvalido);
    const { data: usuario } = await servicio.auth.admin.getUserById(dueno);
    const nombre = String(usuario.user?.user_metadata?.nombre ?? "").split(" ")[0];
    return responder(RESPUESTAS.vinculado(nombre));
  }

  const { data: duenos } = await servicio.rpc("usuario_por_telefono", { p_telefono: telefono });
  const dueno = duenos?.[0];
  if (!dueno?.email) return responder(comando.tipo === "ayuda" ? `${RESPUESTAS.ayuda}\n\n${RESPUESTAS.noVinculado}` : RESPUESTAS.noVinculado);

  if (comando.tipo === "ayuda") return responder(RESPUESTAS.ayuda);
  if (comando.tipo === "recordar" || comando.tipo === "baja") {
    const hora = comando.tipo === "recordar" ? comando.hora : null;
    const { error } = await servicio.rpc("whatsapp_recordatorio", { p_telefono: telefono, p_hora: hora as number });
    if (error) return responder(RESPUESTAS.error);
    return responder(hora === null ? RESPUESTAS.baja : RESPUESTAS.recordar(hora));
  }

  let sesion: Awaited<ReturnType<typeof abrirSesion>> | null = null;
  try {
    sesion = await abrirSesion(servicio, dueno.email);
    const ctx = sesion.ctx;
    if (!ctx) return responder(RESPUESTAS.noVinculado);
    // El asistente es de quienes editan (como en la app); el rol Familiar registra a mano.
    if (!ctx.puedeEditar) return responder(ctx.puedeRegistrar ? "Con tu rol, registra los gastos en la app con «Escribirlo»." : RESPUESTAS.soloLectura);
    const respuesta = await registrarMensaje(ctx, comando.texto, m.archivo);
    revalidatePath("/comprobantes");
    revalidatePath("/movimientos");
    revalidatePath("/");
    return responder(respuesta);
  } catch (e) {
    console.error("mensajes:", e instanceof Error ? e.message : e);
    return responder(RESPUESTAS.error);
  } finally {
    await sesion?.cerrar();
  }
}

/** Sube la foto o PDF del chat al bucket con la sesión de la persona (reserva, cupo y tipo los revisa la base). */
async function subirAdjunto(ctx: Ctx, archivo: NonNullable<z.infer<typeof esquema>["archivo"]>): Promise<{ almacen: Almacen; subido: ArchivoSubido } | string> {
  const bytes = Buffer.from(archivo.base64, "base64");
  const { comprobante_mb } = await limitesApp();
  const maximo = Math.min(MB_MAXIMO, comprobante_mb);
  if (!bytes.length) return "El archivo llegó vacío. Mándalo otra vez.";
  if (bytes.length > maximo * 1024 * 1024) return `El archivo pesa más de ${maximo} MB. Súbelo en la app con «Foto o PDF».`;
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[archivo.mime];
  const nombre = (archivo.nombre || `whatsapp.${extension}`).slice(0, 200);
  const { data: ruta, error } = await ctx.supabase.rpc("archivo_reservar", { p_hogar: ctx.hogar.id, p_origen: "comprobante", p_mime: archivo.mime, p_bytes: bytes.length, p_nombre: nombre });
  if (error || !ruta) return mensajeError(error);
  const almacen = await obtenerAlmacen();
  const { url, cabeceras } = await almacen.urlSubida(ruta, archivo.mime);
  const subida = await fetch(url, { method: "PUT", headers: { ...cabeceras, "content-type": archivo.mime }, body: bytes });
  if (!subida.ok) return "No pude guardar el archivo. Inténtalo otra vez.";
  const [subido] = await confirmarSubidas(ctx.supabase, almacen, [ruta], "comprobante", maximo * 1024 * 1024);
  return { almacen, subido };
}

/** Lo mismo que el chat del asistente en la app: lee, decide, registra o deja por revisar, y responde. */
async function registrarMensaje(ctx: Ctx, texto: string, archivo: z.infer<typeof esquema>["archivo"]): Promise<string> {
  const [cat, cupo] = await Promise.all([catalogos(ctx), ctx.supabase.rpc("reservar_uso_ia", { p_hogar: ctx.hogar.id, p_tipo: "comprobante", p_cantidad: 1 })]);
  if (!cat.ia) return RESPUESTAS.sinIa;
  if (cupo.error) return mensajeError(cupo.error);

  let almacen: Almacen | null = null;
  let subido: ArchivoSubido | undefined;
  if (archivo) {
    const r = await subirAdjunto(ctx, archivo);
    if (typeof r === "string") return r;
    ({ almacen, subido } = r);
  }

  const { data: mensaje } = await ctx.supabase
    .from("assistant_messages")
    .insert({ household_id: ctx.hogar.id, autor: "usuario", texto: `Por WhatsApp: ${texto || "te mando este comprobante"}` })
    .select("id")
    .single();
  const usos: UsoIa[] = [];
  const inicio = Date.now();
  const resultado = await procesar(ctx, cat, almacen, { archivo: subido, texto: texto || undefined, origen: "whatsapp" }, usos);
  await registrarUsos(ctx, usos, Date.now() - inicio);
  await ctx.supabase.from("assistant_messages").insert({ household_id: ctx.hogar.id, autor: "asistente", texto: resultado.resumen, receipt_ids: [resultado.id] });
  if (mensaje) await ctx.supabase.from("assistant_messages").update({ receipt_ids: [resultado.id] }).eq("id", mensaje.id);

  if (!resultado.transaccion) {
    // Quedó por revisar: contestar «ayer» llegaría como un gasto nuevo, así que se dice cómo completarlo.
    const { data: recibo } = await ctx.supabase.from("receipts").select("estado").eq("id", resultado.id).maybeSingle();
    return recibo?.estado === "por_revisar"
      ? `${resultado.resumen}

Escríbemelo otra vez con ese dato (por ejemplo «almuerzo 32 mil nequi ayer») o complétalo en My House → Asistente.`
      : resultado.resumen;
  }
  // Registrado: lo que queda del presupuesto de su categoría, como al guardar en la app.
  const { data: mov } = await ctx.supabase.from("transactions").select("tipo, category_id, fecha, estado").eq("id", resultado.transaccion).maybeSingle();
  const resto = mov?.tipo === "gasto" && mov.estado === "confirmado" ? await restoDelPresupuesto(ctx, mov) : null;
  return [resultado.resumen, resto].filter(Boolean).join("\n");
}
