import type { IdCalculadora } from "./definiciones";

/** Un bloque de explicación de una herramienta: encabezado y, a la derecha, párrafos, pasos, lista o una tabla. */
export type Bloque = {
  id?: string;
  antetitulo?: string;
  h2: string;
  entrada?: string;
  parrafos?: string[];
  formula?: string;
  pasos?: [string, string][];
  lista?: [string, string][];
  tabla?: { columnas: string[]; filas: string[][] };
  pie?: string;
};

export type Contenido = {
  ruta: `/${string}`;
  /** Nombre corto para enlaces y JSON-LD. */
  nombre: string;
  /** Una línea para la tarjeta de «Otras herramientas». */
  resumen: string;
  titulo: string;
  descripcion: string;
  /** Tarjeta para compartir en public/og (por defecto, la ruta sin «/»). */
  imagen?: string;
  chip: string;
  h1: [string, string?, string?];
  entrada: string;
  /** Texto del enlace del encabezado hacia la herramienta. */
  verbo: string;
  herramienta: IdCalculadora | "deudas" | "mercado";
  bloques: Bloque[];
  cta: { antetitulo: string; h2: string; texto: string };
  tituloPreguntas: string;
  preguntas: { p: string; r: string }[];
  relacionadas: `/${string}`[];
  fuentes: { texto: string; url: string }[];
  actualizado: string;
  aviso?: string;
};
