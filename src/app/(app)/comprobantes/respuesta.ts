import { formatearCOP } from "@/lib/dinero";
import type { EstadoRecibo } from "./tipos";

/**
 * Lo que dice el asistente: corto, porque cada comprobante ya trae su tarjeta (monto, categoría, cuenta y la pregunta
 * si falta algo). Solo se escribe lo que la tarjeta no cuenta: a qué movimiento se unió un soporte.
 */
export function textoRespuesta(resultados: { estado: EstadoRecibo; resumen: string; registrado?: number; pregunta?: string | null }[]): string {
  const registrados = resultados.filter((r) => r.registrado);
  const total = registrados.reduce((s, r) => s + (r.registrado ?? 0), 0);
  const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const lineas: string[] = [];
  if (registrados.length) lineas.push(`Listo: registré ${cuantos(registrados.length, "movimiento", "movimientos")} por ${formatearCOP(total)}.`);
  for (const r of resultados) if (r.estado === "soporte" && !r.registrado) lineas.push(r.resumen);
  const revisar = resultados.filter((r) => r.estado === "por_revisar").length;
  const fallos = resultados.filter((r) => r.estado === "error").length;
  const descartados = resultados.filter((r) => r.estado === "descartado").length;
  // Con un solo comprobante, el asistente hace la pregunta (la que eligió la app según el dato vacío).
  const unico = resultados.length === 1 ? resultados[0] : null;
  if (revisar) lineas.push(unico ? (unico.pregunta ? `Casi listo. ${unico.pregunta}` : "Casi listo: me falta un dato para registrarlo.") : `${cuantos(revisar, "necesita", "necesitan")} un dato tuyo.`);
  if (fallos) lineas.push(fallos === 1 && resultados.length === 1 ? "No pude leerlo. Puedes volver a intentarlo." : `${cuantos(fallos, "no se pudo leer", "no se pudieron leer")}.`);
  if (descartados) lineas.push(descartados === 1 && resultados.length === 1 ? "No parece un pago, así que no registré nada." : `${cuantos(descartados, "no parece un pago", "no parecen pagos")}.`);
  return lineas.join("\n") || "Listo.";
}
