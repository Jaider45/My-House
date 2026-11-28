import "server-only";
import { createHash } from "node:crypto";
import { codificar, prefirmar, type Firma } from "./s3-firma";

export { codificar, prefirmar };

/*
 * Cliente mínimo de S3 (Cloudflare R2, o el S3 de Supabase en pruebas) con URLs prefirmadas (AWS Signature V4 por
 * query string). Sin SDK: el de AWS pesa varios MB y aquí bastan cinco operaciones. Toda petición —también las del
 * servidor— va prefirmada con `UNSIGNED-PAYLOAD`, así el servidor nunca lee ni hashea el contenido de un archivo.
 */

export type ConfigS3 = {
  /** https://<cuenta>.r2.cloudflarestorage.com (R2) o http://127.0.0.1:54321/storage/v1/s3 (Supabase local). */
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

/** Cliente para un bucket. Las claves de objeto son rutas como `<hogar>/comprobantes/<id>.jpg`. */
export function clienteS3(c: ConfigS3) {
  const base = new URL(c.endpoint.replace(/\/+$/, ""));
  const prefijo = base.pathname.replace(/\/+$/, ""); // /storage/v1/s3 en Supabase; vacío en R2
  const url = (metodo: Firma["metodo"], clave: string, segundos: number, extra: Pick<Firma, "consulta" | "cabeceras"> = {}) =>
    `${base.origin}${prefirmar({
      metodo,
      ruta: `${prefijo}/${codificar(c.bucket)}${clave ? `/${codificar(clave, true)}` : ""}`,
      host: base.host,
      region: c.region,
      accessKeyId: c.accessKeyId,
      secretAccessKey: c.secretAccessKey,
      segundos,
      ...extra,
    })}`;
  const tiempo = () => AbortSignal.timeout(15_000);

  return {
    /** El navegador hace PUT a esta URL con exactamente estas cabeceras. */
    urlSubida(clave: string, mime: string, segundos = 600) {
      const cabeceras = { "content-type": mime };
      return { url: url("PUT", clave, segundos, { cabeceras }), cabeceras };
    },
    /** Lectura temporal. `nombre`: el navegador lo descarga con ese nombre. */
    urlLectura(clave: string, segundos = 3600, nombre?: string) {
      const consulta = nombre ? { "response-content-disposition": `inline; filename="${nombre.replace(/["\\\r\n]/g, "")}"` } : undefined;
      return url("GET", clave, segundos, { consulta });
    },
    /** Tamaño y tipo del objeto, o null si no existe. HEAD: no baja el contenido. */
    async info(clave: string): Promise<{ bytes: number; mime: string } | null> {
      const r = await fetch(url("HEAD", clave, 60), { method: "HEAD", signal: tiempo(), cache: "no-store" });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`El almacenamiento respondió ${r.status} al consultar el archivo.`);
      return { bytes: Number(r.headers.get("content-length") ?? 0), mime: r.headers.get("content-type") ?? "" };
    },
    async borrar(claves: string[]) {
      // De a 8 en paralelo: el borrado en lote de S3 exige Content-MD5 del cuerpo y R2 lo valida.
      for (let i = 0; i < claves.length; i += 8) {
        await Promise.all(
          claves.slice(i, i + 8).map(async (k) => {
            const r = await fetch(url("DELETE", k, 60), { method: "DELETE", signal: tiempo(), cache: "no-store" });
            if (!r.ok && r.status !== 404) throw new Error(`El almacenamiento respondió ${r.status} al borrar ${k}.`);
          }),
        );
      }
    },
    /** Claves bajo un prefijo (ListObjectsV2, de a 1000 con continuación). */
    async listar(prefijoClave: string): Promise<string[]> {
      const claves: string[] = [];
      let siguiente: string | undefined;
      do {
        const consulta: Record<string, string> = { "list-type": "2", prefix: prefijoClave, "max-keys": "1000" };
        if (siguiente) consulta["continuation-token"] = siguiente;
        const r = await fetch(url("GET", "", 60, { consulta }), { signal: tiempo(), cache: "no-store" });
        if (!r.ok) throw new Error(`El almacenamiento respondió ${r.status} al listar.`);
        const xml = await r.text();
        for (const m of xml.matchAll(/<Key>([^<]*)<\/Key>/g)) claves.push(desescapar(m[1]));
        siguiente = /<IsTruncated>true<\/IsTruncated>/.test(xml) ? desescapar(/<NextContinuationToken>([^<]*)</.exec(xml)?.[1] ?? "") || undefined : undefined;
      } while (siguiente);
      return claves;
    },
    /**
     * CORS del bucket: sin esto el navegador no puede hacer PUT directo desde la app. Solo los orígenes de la app,
     * solo GET/PUT/HEAD y la cabecera content-type. Exige el permiso «Admin Read & Write» del token de R2.
     */
    async ponerCors(origenes: string[]): Promise<boolean> {
      const reglas = `<CORSRule>${origenes.map((o) => `<AllowedOrigin>${o}</AllowedOrigin>`).join("")}<AllowedMethod>GET</AllowedMethod><AllowedMethod>PUT</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>content-type</AllowedHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule>`;
      const cuerpo = `<?xml version="1.0" encoding="UTF-8"?><CORSConfiguration>${reglas}</CORSConfiguration>`;
      const md5 = createHash("md5").update(cuerpo).digest("base64");
      const cabeceras = { "content-md5": md5, "content-type": "application/xml" };
      const r = await fetch(url("PUT", "", 60, { consulta: { cors: "" }, cabeceras }), { method: "PUT", headers: cabeceras, body: cuerpo, signal: tiempo(), cache: "no-store" });
      return r.ok;
    },
    /** ¿Responde el bucket con estas llaves? (para «Probar conexión»). */
    async probar(): Promise<{ ok: boolean; detalle: string }> {
      const r = await fetch(url("GET", "", 60, { consulta: { "list-type": "2", "max-keys": "1" } }), { signal: tiempo(), cache: "no-store" });
      if (r.ok) return { ok: true, detalle: `Bucket «${c.bucket}» conectado.` };
      if (r.status === 403) return { ok: false, detalle: "Las llaves no tienen permiso sobre ese bucket (revisa que el token sea de lectura y escritura de objetos)." };
      if (r.status === 404) return { ok: false, detalle: `No existe el bucket «${c.bucket}» en esa cuenta.` };
      return { ok: false, detalle: `El almacenamiento respondió ${r.status}.` };
    },
  };
}

export type ClienteS3 = ReturnType<typeof clienteS3>;

const desescapar = (t: string) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
