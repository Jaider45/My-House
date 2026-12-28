import type * as z from "zod/v4";

/**
 * Archivo para la IA: `url` firmada (producción: el proveedor la descarga y el servidor no toca los bytes) o `base64`
 * (desarrollo, cuando la IA no alcanza el bucket local). Decisión 51.
 */
export type Archivo = { mime: string; nombre?: string } & ({ url: string; base64?: undefined } | { base64: string; url?: undefined });

/** Lo que cada proveedor sabe hacer: un mensaje (archivo opcional + texto) → JSON validado con Zod. */
export type PeticionEstructurada<T extends z.ZodType> = {
  modelo: string;
  /** Llave del proveedor (Integraciones o entorno). Sin ella, el SDK la toma de su variable de entorno. */
  llave?: string;
  sistema: string;
  archivo?: Archivo;
  texto: string;
  esquema: T;
  nombre: string;
  /** Tope de salida; los extractos largos necesitan más. */
  maxTokens: number;
  /** Poco razonamiento: extraer datos no lo necesita y responde más rápido. */
  esfuerzoBajo?: boolean;
  /** Recibe los tokens usados (para el costo de la consola → IA). */
  alUsar?: (uso: UsoIa) => void;
  /** Corta la llamada (tiempo máximo o la persona canceló). */
  senal?: AbortSignal;
};

/** Tokens de una llamada al modelo. */
export type UsoIa = { modelo: string; entrada: number; salida: number };

/** Error con mensaje listo para la familia. */
export class ErrorIa extends Error {}
export class RespuestaCortada extends ErrorIa {}
/** La lectura se pasó del tiempo máximo o la persona la canceló. */
export class LecturaCortada extends ErrorIa {}
