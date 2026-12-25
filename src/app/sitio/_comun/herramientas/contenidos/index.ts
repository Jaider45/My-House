import type { NombreIcono } from "@/components/marca";
import type { Contenido } from "../tipos";
import { FINANZAS } from "./finanzas";
import { LABORAL } from "./laboral";

/** Todas las herramientas del sitio. La ruta de cada una está también en `LANDINGS` (src/lib/dominios.ts). */
export const HERRAMIENTAS = { ...LABORAL, ...FINANZAS } satisfies Record<string, Contenido>;

/** Otras páginas del sitio que una herramienta puede recomendar. */
export const OTRAS_PAGINAS: Pick<Contenido, "ruta" | "nombre" | "resumen">[] = [
  { ruta: "/plantillas-de-ahorro", nombre: "Plantillas de ahorro", resumen: "Arma tu plantilla de casillas e imprímela en PDF." },
  { ruta: "/declarar-renta", nombre: "¿Me toca declarar renta?", resumen: "Los topes de la DIAN en pesos, persona por persona." },
];

/** Grupos de la página /calculadoras. */
export const GRUPOS: { titulo: string; claves: (keyof typeof HERRAMIENTAS)[] }[] = [
  { titulo: "Trabajo y salario", claves: ["liquidacion", "cesantias", "intereses", "prima", "vacaciones", "indemnizacion", "horas", "minimo", "neto", "independiente"] },
  { titulo: "Créditos, ahorro e impuestos", claves: ["credito", "vivienda", "cdt", "compuesto", "gmf", "deudas"] },
  { titulo: "Presupuesto de la casa", claves: ["presupuesto", "fondo", "hormiga", "mercado"] },
];

const ICONO_DE: Record<keyof typeof HERRAMIENTAS, NombreIcono> = {
  liquidacion: "documentos",
  cesantias: "ahorro",
  intereses: "ingresos",
  prima: "ingresos",
  vacaciones: "calendario",
  indemnizacion: "certificados",
  horas: "alertas",
  minimo: "resumen",
  neto: "deducciones",
  independiente: "salud",
  credito: "cuentas",
  vivienda: "casa",
  cdt: "ahorro",
  compuesto: "meta",
  gmf: "declaracion-renta",
  deudas: "egresos",
  presupuesto: "resumen",
  fondo: "meta",
  hormiga: "entretenimiento",
  mercado: "mercado",
};

/** Ícono de cada herramienta y página del sitio, por ruta (tarjetas del índice y de «Sigue con»). */
export const ICONOS_RUTA: Record<string, NombreIcono> = {
  ...Object.fromEntries(Object.entries(HERRAMIENTAS).map(([k, h]) => [h.ruta, ICONO_DE[k as keyof typeof HERRAMIENTAS]])),
  "/plantillas-de-ahorro": "ahorro",
  "/declarar-renta": "declaracion-renta",
};

/** Las más buscadas: accesos directos del índice. */
export const POPULARES: [keyof typeof HERRAMIENTAS, string][] = [
  ["liquidacion", "Liquidación"],
  ["prima", "Prima"],
  ["intereses", "Intereses de cesantías"],
  ["cesantias", "Cesantías"],
  ["horas", "Horas extras"],
  ["neto", "Salario neto"],
  ["credito", "Crédito"],
];
