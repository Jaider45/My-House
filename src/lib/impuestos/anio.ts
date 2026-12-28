/**
 * Año gravable que se muestra si nadie pidió uno: el actual, o el último con parámetros publicados mientras la DIAN fija
 * la UVT y se carga en Consola → Parámetros. Así en enero nadie se queda sin su semáforo.
 */
export function elegirAnioRenta(publicados: number[], actual: number): number {
  const pasados = publicados.filter((a) => a <= actual);
  return pasados.length ? Math.max(...pasados) : actual;
}
