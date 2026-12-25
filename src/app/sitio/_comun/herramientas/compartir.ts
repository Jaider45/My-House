import type { Resultado } from "./definiciones";

/** Parte una nota larga en frases para mostrarla en viñetas (no corta «p. m.» ni «a. m.»). */
export function frases(texto: string): string[] {
  return texto
    .split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/)
    .map((f) => f.trim())
    .filter(Boolean);
}

/** Texto para compartir el resultado por WhatsApp o copiarlo. */
export function textoParaCompartir(r: Resultado, url: string): string {
  const filas = r.filas.filter((f) => !(f.fuerte && f.valor === r.destacado.valor)).map((f) => `• ${f.etiqueta}: ${f.valor}`);
  return [`*${r.destacado.etiqueta}: ${r.destacado.valor}*`, ...filas, "", `Cálculo aproximado hecho en ${url}`].join("\n");
}
