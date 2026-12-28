"use client";

import { subirArchivo } from "@/lib/almacenamiento/subir";

/** Reduce fotos grandes a 1600 px en JPEG antes de subirlas: menos espera y menos datos móviles. */
export async function comprimir(archivo: File): Promise<File> {
  if (!archivo.type.startsWith("image/") || archivo.size < 600_000) return archivo;
  try {
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, 1600 / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], archivo.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : archivo;
  } catch {
    return archivo; // formatos que el navegador no decodifica (p. ej. HEIC fuera de Safari) van tal cual
  }
}

/** Comprime y sube los comprobantes al bucket en paralelo; devuelve sus rutas. */
export async function subirComprobantes(archivos: File[]): Promise<string[]> {
  const listos = await Promise.all(archivos.map(comprimir));
  return Promise.all(listos.map((a) => subirArchivo(a, "comprobante")));
}

/**
 * Comprime y sube los comprobantes DIRECTO al bucket (en paralelo) y deja sus rutas en `rutas`: al servidor de la app
 * solo llega el texto y las rutas (decisión 51). Devuelve un error para mostrar, o null.
 */
export async function adjuntarComprobantes(archivos: File[], datos: FormData): Promise<string | null> {
  datos.delete("archivos");
  try {
    datos.set("rutas", JSON.stringify(await subirComprobantes(archivos)));
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "No pude subir los archivos.";
  }
}
