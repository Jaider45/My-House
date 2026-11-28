/** Tipos y constantes de las subidas directas al bucket (decisión 51). Liviano: lo usa el navegador. */

export type OrigenSubida = "comprobante" | "extracto";

/** Lo que el servidor entrega para subir: la ruta apartada y la URL firmada (con las cabeceras que exige la firma). */
export type Subida = { ruta: string; url: string; cabeceras: Record<string, string> };

/** Tamaño máximo de un extracto en PDF. Los comprobantes usan Ajustes de la plataforma (comprobante_mb). */
export const MB_EXTRACTO = 20;
