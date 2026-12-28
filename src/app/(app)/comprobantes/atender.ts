import "server-only";
import { mensajeError, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { IaNoConfigurada, type UsoIa } from "@/lib/ia";
import { confirmarSubidas, obtenerAlmacen, type Almacen, type ArchivoSubido } from "@/lib/almacenamiento";
import { registrarUsos } from "@/lib/ia/uso";
import { limitesApp } from "@/lib/plataforma/config";
import { catalogos, crearRecibo, procesar, type Ctx } from "@/lib/comprobantes/servidor";
import { textoRespuesta } from "./respuesta";
import { COLUMNAS_MENSAJE, COLUMNAS_RECIBO, type EventoAsistente, type Mensaje, type Recibo } from "./tipos";

export const MAX_ARCHIVOS = 5;


/** Rutas de comprobantes que el navegador subió directo al bucket (decisión 51). null = alguna no es válida. */
export function rutasValidas(lista: unknown, hogar: string): string[] | null {
  if (!Array.isArray(lista)) return null;
  const patron = new RegExp(`^${hogar}/comprobantes/[0-9a-f-]{36}\\.(jpg|png|webp|gif|pdf)$`);
  return lista.every((r) => typeof r === "string" && patron.test(r)) ? (lista as string[]) : null;
}

/**
 * Atiende un mensaje del chat: guarda lo que escribió la familia, crea un comprobante por archivo (o uno por el texto),
 * los lee **en paralelo** y responde con el resumen. `emitir` cuenta cada paso (la ruta `/api/asistente` lo transmite
 * en vivo); la acción de Registrar → «Foto o PDF» lo ignora. Siempre deja una respuesta del asistente en la
 * conversación, también si algo falla, para que ningún mensaje quede sin contestar.
 */
export async function atenderMensaje(
  ctx: Ctx,
  pedido: { texto: string; rutas: unknown },
  emitir: (e: EventoAsistente) => void = () => {},
  cancelar?: AbortSignal,
): Promise<Estado> {
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const texto = pedido.texto.trim().slice(0, 1000);
  const rutas = rutasValidas(pedido.rutas ?? [], ctx.hogar.id);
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

  const entradas = archivos.length ? archivos.map((archivo) => ({ archivo, texto: texto || undefined })) : [{ texto }];
  const { data: mensaje } = await ctx.supabase
    .from("assistant_messages")
    .insert({ household_id: ctx.hogar.id, autor: "usuario", texto: texto || (archivos.length === 1 ? "Te mando este comprobante" : `Te mando ${archivos.length} comprobantes`) })
    .select("id")
    .single();

  const responder = async (textoRespuesta: string, ids: string[]) => {
    const { data } = await ctx.supabase
      .from("assistant_messages")
      .insert({ household_id: ctx.hogar.id, autor: "asistente", texto: textoRespuesta, receipt_ids: ids })
      .select(COLUMNAS_MENSAJE)
      .single();
    return (data as Mensaje | null) ?? null;
  };

  let ids: string[] = [];
  try {
    ids = await Promise.all(entradas.map((e) => crearRecibo(ctx, "archivo" in e ? e.archivo : undefined)));
    if (mensaje) await ctx.supabase.from("assistant_messages").update({ receipt_ids: ids }).eq("id", mensaje.id);
    emitir({ tipo: "inicio", mensaje: mensaje?.id ?? null, recibos: ids.map((id, i) => ({ id, nombre: "archivo" in entradas[i] ? entradas[i].archivo.nombre : null })) });

    const usos: UsoIa[] = [];
    const inicio = Date.now();
    // Cada comprobante se transmite apenas está listo: el chat no espera al más lento para mostrar los demás.
    const resultados = await Promise.all(
      entradas.map(async (e, i) => {
        const r = await procesar(ctx, cat, almacen, e, usos, { recibo: ids[i], alPaso: (paso) => emitir({ tipo: "paso", recibo: ids[i], paso }), cancelar });
        const { data } = await ctx.supabase.from("receipts").select(COLUMNAS_RECIBO).eq("id", ids[i]).single();
        if (data) emitir({ tipo: "recibo", recibo: data as Recibo });
        return { ...r, estado: (data as Recibo | null)?.estado ?? "error", pregunta: (data as Recibo | null)?.pregunta ?? null };
      }),
    );
    await registrarUsos(ctx, usos, Date.now() - inicio);

    const texto = textoRespuesta(resultados);
    const respuesta = await responder(texto, ids);
    emitir({ tipo: "fin", respuesta });
    return { ok: texto };
  } catch (e) {
    const error = e instanceof Error ? e.message : "No pude procesar el mensaje.";
    if (ids.length) await ctx.supabase.from("receipts").update({ estado: "error", pregunta: error }).in("id", ids).eq("estado", "procesando");
    const respuesta = await responder(`No pude terminar: ${error}`, ids);
    emitir({ tipo: "fin", respuesta });
    return { error };
  }
}
