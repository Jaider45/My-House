/** Tipos compartidos entre la página del asistente (servidor), su conversación (cliente) y la ruta que transmite. */
import type { PasoRecibo } from "@/lib/comprobantes/servidor";

export type EstadoRecibo = "procesando" | "registrado" | "soporte" | "por_revisar" | "descartado" | "error";

export type Recibo = {
  id: string;
  estado: EstadoRecibo;
  nombre_archivo: string | null;
  pregunta: string | null;
  transaction_id: string | null;
  created_at: string;
  datos: {
    comercio?: string;
    fecha?: string | null;
    total?: number | null;
    tipo?: "gasto" | "ingreso";
    categoria?: string | null;
    confianza?: number;
    cuenta?: string | null;
    etiqueta_dian?: string | null;
    deuda?: string | null;
    ambito?: string | null;
  };
};

export const COLUMNAS_RECIBO = "id, estado, nombre_archivo, pregunta, transaction_id, created_at, datos";
export const COLUMNAS_MENSAJE = "id, autor, texto, receipt_ids, created_by, created_at";

export type Mensaje = { id: string; autor: "usuario" | "asistente"; texto: string; receipt_ids: string[]; created_by: string | null; created_at: string };

/** Lo que `/api/asistente` transmite, una línea JSON por evento. */
export type EventoAsistente =
  | { tipo: "inicio"; mensaje: string | null; recibos: { id: string; nombre: string | null }[] }
  | { tipo: "paso"; recibo: string; paso: PasoRecibo }
  | { tipo: "recibo"; recibo: Recibo }
  | { tipo: "fin"; respuesta: Mensaje | null }
  | { tipo: "error"; error: string };
