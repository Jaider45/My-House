import "server-only";
import { leerIntegracion } from "@/lib/integraciones/servidor";
import { configR2 } from "./config";
import { crearClienteServicio, hayServicio } from "@/lib/supabase/servicio";
import { clienteS3, type ConfigS3 } from "./s3";
import type { Archivo } from "@/lib/ia/tipos";

/*
 * Dónde viven los comprobantes, extractos y soportes (decisión 51). Una sola interfaz para dos buckets:
 * - Cloudflare R2 (producción): integración «r2» de la consola o variables R2_*. Sin RLS: la base aparta cada ruta
 *   (`archivo_reservar`) y la app solo firma URLs de lo que la persona puede ver.
 * - Supabase Storage, bucket «soportes» (local y respaldo mientras R2 no esté conectado).
 * En los dos el navegador sube directo con una URL firmada y la IA lee por URL: los bytes no pasan por el servidor.
 */

export const BUCKET_SUPABASE = "soportes";

export type Almacen = {
  proveedor: "r2" | "supabase";
  /** ¿Un servicio de internet (la IA) puede abrir sus URLs firmadas? En local (127.0.0.1) no. */
  legibleDesdeInternet: boolean;
  urlSubida(ruta: string, mime: string): Promise<{ url: string; cabeceras: Record<string, string> }>;
  urlLectura(ruta: string, segundos?: number, nombre?: string): Promise<string>;
  urlsLectura(rutas: string[], segundos?: number): Promise<Map<string, string>>;
  info(ruta: string): Promise<{ bytes: number; mime: string } | null>;
  borrar(rutas: string[]): Promise<void>;
  listar(prefijo: string): Promise<string[]>;
  /** Solo en desarrollo, cuando la IA no puede abrir la URL: el contenido en base64. */
  descargarBase64(ruta: string): Promise<string>;
};

const esLocal = (url: string) => /\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0)[:/]/.test(url);

function almacenS3(c: ConfigS3): Almacen {
  const s3 = clienteS3(c);
  return {
    proveedor: "r2",
    legibleDesdeInternet: !esLocal(c.endpoint),
    urlSubida: async (ruta, mime) => s3.urlSubida(ruta, mime),
    urlLectura: async (ruta, segundos = 3600, nombre) => s3.urlLectura(ruta, segundos, nombre),
    urlsLectura: async (rutas, segundos = 3600) => new Map(rutas.map((r) => [r, s3.urlLectura(r, segundos)])),
    info: (ruta) => s3.info(ruta),
    borrar: (rutas) => s3.borrar(rutas),
    listar: (prefijo) => s3.listar(prefijo),
    async descargarBase64(ruta) {
      const r = await fetch(s3.urlLectura(ruta, 120), { cache: "no-store" });
      if (!r.ok) throw new Error(`No pude leer el archivo (${r.status}).`);
      return Buffer.from(await r.arrayBuffer()).toString("base64");
    },
  };
}

function almacenSupabase(): Almacen {
  const bucket = () => crearClienteServicio().storage.from(BUCKET_SUPABASE);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return {
    proveedor: "supabase",
    legibleDesdeInternet: !esLocal(url),
    async urlSubida(ruta, mime) {
      const { data, error } = await bucket().createSignedUploadUrl(ruta);
      if (error || !data) throw new Error("No pude preparar la subida. Inténtalo de nuevo.");
      return { url: data.signedUrl, cabeceras: { "content-type": mime } };
    },
    async urlLectura(ruta, segundos = 3600, nombre) {
      const { data, error } = await bucket().createSignedUrl(ruta, segundos, nombre ? { download: nombre } : undefined);
      if (error || !data) throw new Error("No encontré ese archivo.");
      return data.signedUrl;
    },
    async urlsLectura(rutas, segundos = 3600) {
      if (!rutas.length) return new Map();
      const { data } = await bucket().createSignedUrls(rutas, segundos);
      return new Map((data ?? []).filter((f) => f.path && f.signedUrl).map((f) => [f.path!, f.signedUrl]));
    },
    async info(ruta) {
      const { data, error } = await bucket().info(ruta);
      if (error || !data) return null;
      const d = data as { size?: number; contentType?: string; metadata?: { size?: number; mimetype?: string } };
      return { bytes: Number(d.size ?? d.metadata?.size ?? 0), mime: d.contentType ?? d.metadata?.mimetype ?? "" };
    },
    async borrar(rutas) {
      for (let i = 0; i < rutas.length; i += 500) {
        const { error } = await bucket().remove(rutas.slice(i, i + 500));
        if (error) throw new Error(error.message);
      }
    },
    async listar(prefijo) {
      // Storage lista por carpeta: se recorre a lo hondo (un objeto sin id es una carpeta).
      const rutas: string[] = [];
      const pendientes = [prefijo.replace(/\/+$/, "")];
      while (pendientes.length) {
        const carpeta = pendientes.pop()!;
        for (let desde = 0; ; desde += 1000) {
          const { data, error } = await bucket().list(carpeta, { limit: 1000, offset: desde });
          if (error) throw new Error(error.message);
          for (const o of data ?? []) (o.id ? rutas : pendientes).push(`${carpeta}/${o.name}`);
          if ((data ?? []).length < 1000) break;
        }
      }
      return rutas;
    },
    async descargarBase64(ruta) {
      const { data, error } = await bucket().download(ruta);
      if (error || !data) throw new Error("No pude leer el archivo.");
      return Buffer.from(await data.arrayBuffer()).toString("base64");
    },
  };
}

/** El bucket en uso: R2 si está conectado; si no, Supabase Storage. */
export async function obtenerAlmacen(): Promise<Almacen> {
  const r2 = await leerIntegracion("r2");
  const config = r2 ? configR2(r2.valores) : null;
  if (config) return almacenS3(config);
  if (!hayServicio()) throw new Error("El almacenamiento de archivos no está configurado.");
  return almacenSupabase();
}

/**
 * Videos y portadas de la Academia: bucket privado aparte (variables ACADEMIA_R2_*), con llaves que no alcanzan los
 * archivos de los hogares. Sin esas variables (local) usa el almacén de siempre.
 */
export async function obtenerAlmacenAcademia(): Promise<Pick<Almacen, "urlsLectura">> {
  const config = configR2({
    endpoint: process.env.ACADEMIA_R2_ENDPOINT,
    bucket: process.env.ACADEMIA_R2_BUCKET,
    access_key_id: process.env.ACADEMIA_R2_ACCESS_KEY_ID,
    secret_access_key: process.env.ACADEMIA_R2_SECRET_ACCESS_KEY,
  });
  return config ? almacenS3(config) : obtenerAlmacen();
}

// ───────────────────────────── confirmar lo que subió el navegador ─────────────────────────────

type Supa = { rpc: ReturnType<typeof crearClienteServicio>["rpc"] };
export type ArchivoSubido = { ruta: string; mime: string; nombre: string | null; bytes: number };

/**
 * Paso 3: confirma que cada ruta apartada llegó al bucket (HEAD, sin bajar el contenido) y la da por subida. El tipo
 * sale de lo apartado en la base, no del navegador. Lo que no llegó o pesa más de lo permitido se rechaza.
 * `supabase`: el cliente con la sesión de la persona (el rol se revisa en `archivo_confirmar`).
 */
export async function confirmarSubidas(supabase: Supa, almacen: Almacen, rutas: string[], origen: "comprobante" | "extracto", maximoBytes: number): Promise<ArchivoSubido[]> {
  return Promise.all(
    rutas.map(async (ruta) => {
      const info = await almacen.info(ruta);
      if (!info || info.bytes <= 0) throw new Error("Un archivo no terminó de subir. Vuelve a adjuntarlo.");
      if (info.bytes > maximoBytes) {
        await almacen.borrar([ruta]).catch(() => {});
        throw new Error("Un archivo pesa más de lo permitido.");
      }
      const { data, error } = await supabase.rpc("archivo_confirmar", { p_ruta: ruta, p_bytes: info.bytes });
      if (error || !data) throw new Error(error?.message ?? "No encontramos ese archivo.");
      const d = data as { origen: string; mime: string; nombre: string | null };
      if (d.origen !== origen) throw new Error("Ese archivo no es de este tipo.");
      return { ruta, mime: d.mime, nombre: d.nombre, bytes: info.bytes };
    }),
  );
}

/**
 * Lo que recibe la IA: en producción, una URL firmada de 15 minutos (el proveedor la descarga; el servidor no toca
 * los bytes). En desarrollo la IA no alcanza 127.0.0.1, así que se manda el contenido.
 */
export async function archivoParaIa(almacen: Almacen, a: ArchivoSubido): Promise<Archivo> {
  const nombre = a.nombre ?? undefined;
  if (almacen.legibleDesdeInternet) return { mime: a.mime, nombre, url: await almacen.urlLectura(a.ruta, 900) };
  return { mime: a.mime, nombre, base64: await almacen.descargarBase64(a.ruta) };
}
