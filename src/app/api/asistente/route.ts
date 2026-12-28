import { type NextRequest } from "next/server";
import { obtenerContexto } from "@/lib/sesion";
import { atenderMensaje } from "@/app/(app)/comprobantes/atender";
import type { EventoAsistente } from "@/app/(app)/comprobantes/tipos";

/** Cinco comprobantes en paralelo, cada uno con un tope de 60 s (`SEGUNDOS_LECTURA`), más registrar y responder. */
export const maxDuration = 120;

/**
 * Chat del asistente en vivo: recibe `{ texto, rutas }` (los archivos ya están en el bucket, decisión 51) y responde
 * una línea JSON por evento (`EventoAsistente`): inicio, en qué va cada comprobante, cada uno apenas queda listo y la
 * respuesta final. Si la persona cancela, `request.signal` corta la lectura con IA.
 */
export async function POST(request: NextRequest) {
  // Las acciones de servidor traen esta protección; una ruta propia la necesita a mano (CSRF).
  const origen = request.headers.get("origin");
  const hosts = [request.headers.get("host"), request.headers.get("x-forwarded-host")];
  if (!origen || !hosts.includes(new URL(origen).host)) return new Response("Origen no permitido", { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response("Se esperaba JSON", { status: 415 });

  const ctx = await obtenerContexto();
  const cuerpo = (await request.json().catch(() => null)) as { texto?: unknown; rutas?: unknown } | null;
  const codificar = new TextEncoder();

  const flujo = new ReadableStream<Uint8Array>({
    async start(control) {
      let empezo = false;
      const emitir = (e: EventoAsistente) => {
        if (e.tipo === "inicio") empezo = true;
        try {
          control.enqueue(codificar.encode(`${JSON.stringify(e)}\n`));
        } catch {
          // la persona cerró la pantalla: el trabajo sigue y queda guardado en la conversación
        }
      };
      try {
        const r = await atenderMensaje(ctx, { texto: typeof cuerpo?.texto === "string" ? cuerpo.texto : "", rutas: cuerpo?.rutas }, emitir, request.signal);
        // Antes de empezar (permiso, archivos, cupo) no hay respuesta guardada: el error va solo al chat.
        if (r?.error && !empezo) emitir({ tipo: "error", error: r.error });
      } catch (e) {
        emitir({ tipo: "error", error: e instanceof Error ? e.message : "No pude procesar el mensaje." });
      }
      try {
        control.close();
      } catch {
        // ya cerrado
      }
    },
  });

  return new Response(flujo, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" },
  });
}
