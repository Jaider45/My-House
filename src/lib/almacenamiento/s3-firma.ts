import { createHash, createHmac } from "node:crypto";

/*
 * Firma AWS Signature V4 por query string (URLs prefirmadas de S3 / Cloudflare R2). Puro y sin «server-only»: lo usan
 * el cliente S3 del servidor y scripts/migrar-soportes-r2.mjs (Node lo importa quitando los tipos).
 */

export type Firma = {
  metodo: "GET" | "PUT" | "HEAD" | "DELETE" | "POST";
  /** Ruta ya codificada, con / inicial: /<bucket>/<clave>. */
  ruta: string;
  host: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  segundos: number;
  /** Parámetros extra de la URL (sin firmar todavía), p. ej. list-type, prefix, response-content-disposition. */
  consulta?: Record<string, string>;
  /** Cabeceras que el cliente DEBE enviar tal cual (quedan firmadas: no se pueden cambiar). */
  cabeceras?: Record<string, string>;
  ahora?: Date;
};

/** Codificación de URI de AWS: todo menos A-Z a-z 0-9 - _ . ~ (y / en rutas). */
export function codificar(texto: string, conBarra = false): string {
  const c = encodeURIComponent(texto).replace(/[!'()*]/g, (x) => `%${x.charCodeAt(0).toString(16).toUpperCase()}`);
  return conBarra ? c.replace(/%2F/g, "/") : c;
}

const sha256 = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");
const hmac = (llave: Buffer | string, t: string) => createHmac("sha256", llave).update(t, "utf8").digest();

/** URL prefirmada (SigV4, query string). Devuelve la URL completa sin el esquema ni el host. */
export function prefirmar(f: Firma): string {
  const ahora = f.ahora ?? new Date();
  const amzFecha = ahora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20130524T000000Z
  const dia = amzFecha.slice(0, 8);
  const alcance = `${dia}/${f.region}/s3/aws4_request`;
  const cabeceras: Record<string, string> = { host: f.host };
  for (const [k, v] of Object.entries(f.cabeceras ?? {})) cabeceras[k.toLowerCase()] = String(v).trim();
  const firmadas = Object.keys(cabeceras).sort();
  const consulta: Record<string, string> = {
    ...(f.consulta ?? {}),
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${f.accessKeyId}/${alcance}`,
    "X-Amz-Date": amzFecha,
    "X-Amz-Expires": String(f.segundos),
    "X-Amz-SignedHeaders": firmadas.join(";"),
  };
  const canonica = Object.keys(consulta)
    .sort()
    .map((k) => `${codificar(k)}=${codificar(consulta[k])}`)
    .join("&");
  const peticion = [
    f.metodo,
    f.ruta,
    canonica,
    firmadas.map((k) => `${k}:${cabeceras[k]}\n`).join(""),
    firmadas.join(";"),
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const aFirmar = ["AWS4-HMAC-SHA256", amzFecha, alcance, sha256(peticion)].join("\n");
  const llave = hmac(hmac(hmac(hmac(`AWS4${f.secretAccessKey}`, dia), f.region), "s3"), "aws4_request");
  const firma = createHmac("sha256", llave).update(aFirmar, "utf8").digest("hex");
  return `${f.ruta}?${canonica}&X-Amz-Signature=${firma}`;
}
