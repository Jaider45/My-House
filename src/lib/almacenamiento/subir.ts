import { prepararSubida } from "./acciones";
import type { OrigenSubida } from "./tipos";

/**
 * Sube un archivo desde el navegador DIRECTO al bucket (R2 o Supabase Storage) y devuelve su ruta. El servidor de la
 * app solo firma la URL; después, la acción que procesa el archivo confirma con HEAD que llegó completo.
 */
export async function subirArchivo(archivo: File, origen: OrigenSubida): Promise<string> {
  const subida = await prepararSubida({ origen, mime: archivo.type, bytes: archivo.size, nombre: archivo.name });
  if ("error" in subida) throw new Error(subida.error);
  let respuesta: Response;
  try {
    respuesta = await fetch(subida.url, { method: "PUT", headers: subida.cabeceras, body: archivo });
  } catch {
    throw new Error(`${archivo.name}: se cortó la conexión mientras subía. Inténtalo de nuevo.`);
  }
  if (!respuesta.ok) throw new Error(`${archivo.name}: no se pudo subir (${respuesta.status}). Inténtalo de nuevo.`);
  return subida.ruta;
}
