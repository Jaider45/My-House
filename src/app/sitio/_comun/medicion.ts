/**
 * Eventos de Google Analytics del sitio público (decisión 60). Sin `gtag` (local, pruebas, bloqueadores) no hace nada.
 * Nunca mandar lo que la persona escribe en una calculadora (montos, fechas): solo qué hizo y en qué herramienta.
 */
type Gtag = (comando: "event", nombre: string, datos?: Record<string, string | number | boolean>) => void;

export function evento(nombre: string, datos: Record<string, string | number | boolean> = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === "function") gtag("event", nombre, datos);
}
