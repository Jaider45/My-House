/**
 * Recuperar la cuenta sin la app autenticadora (decisión 50 de CLAUDE.md). Puro y liviano: lo usan /mfa y Seguridad
 * en el navegador. La seguridad vive en la base (migración recuperar_2fa); esto solo arma textos y valida formatos.
 */

/** Horas entre confirmar la recuperación por correo y poder quitar la 2FA (fijo en el SQL). */
export const HORAS_ESPERA = 24;
/** Vigencia del código de 6 dígitos que llega al correo (fijo en el SQL). */
export const MINUTOS_CODIGO_CORREO = 30;
export const CANTIDAD_CODIGOS = 10;

/** «abcde 12345», «ABCDE-12345» → «ABCDE12345». Igual que `private.normalizar_codigo`. */
export function normalizarCodigoRespaldo(texto: string): string {
  return texto.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** ¿Tiene forma de código de respaldo (10 letras o números)? Para habilitar el botón. */
export function pareceCodigoRespaldo(texto: string): boolean {
  return normalizarCodigoRespaldo(texto).length === 10;
}

/** Contenido del archivo «Descargar» con los códigos (texto plano, para guardarlo fuera del celular). */
export function archivoCodigos(codigos: string[], correo: string, fecha: string): string {
  return [
    "My House · Códigos de respaldo de la verificación en dos pasos",
    `Cuenta: ${correo}`,
    `Generados: ${fecha}`,
    "",
    ...codigos.map((c, i) => `${String(i + 1).padStart(2, " ")}. ${c}`),
    "",
    "Cada código sirve una sola vez. Si pierdes tu app autenticadora, escribe uno en la pantalla del código",
    "(«¿Perdiste tu autenticador?»). Guárdalos fuera del celular: en tu gestor de contraseñas o impresos.",
    "Si generas códigos nuevos, estos dejan de servir.",
    "",
  ].join("\n");
}
