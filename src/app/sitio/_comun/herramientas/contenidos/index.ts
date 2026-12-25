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
