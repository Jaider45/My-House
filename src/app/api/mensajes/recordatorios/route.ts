import { NextResponse, type NextRequest } from "next/server";
import { connection } from "next/server";
import { cronAutorizado } from "@/lib/pagos/servidor";
import { crearClienteServicio, hayServicio } from "@/lib/supabase/servicio";
import { RESPUESTAS } from "@/lib/mensajeria";
import { ZONA } from "@/lib/fechas";

/*
 * Recordatorio diario por WhatsApp (decisión 56). El intermediario (n8n) lo llama cada hora en punto con
 * `Authorization: Bearer MENSAJES_SECRETO` y envía cada mensaje de la lista. Solo salen para quienes eligieron esa
 * hora y hoy no han registrado nada. `?hora=20` fija la hora (pruebas); si no, la hora actual en Bogotá.
 */
export async function GET(request: NextRequest) {
  await connection();
  if (!cronAutorizado(request.headers.get("authorization"), process.env.MENSAJES_SECRETO)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!hayServicio()) return NextResponse.json({ error: "Falta la llave de servicio" }, { status: 503 });
  const pedida = request.nextUrl.searchParams.get("hora");
  const hora = pedida !== null ? Number(pedida) : Number(new Intl.DateTimeFormat("en-US", { timeZone: ZONA, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) return NextResponse.json({ error: "Hora no válida" }, { status: 400 });
  const { data, error } = await crearClienteServicio().rpc("recordatorios_whatsapp", { p_hora: hora });
  if (error) return NextResponse.json({ error: "No pude leer los recordatorios" }, { status: 500 });
  return NextResponse.json({ hora, mensajes: (data ?? []).map((r) => ({ para: r.telefono.replace("+", ""), texto: RESPUESTAS.recordatorio(r.nombre) })) });
}
