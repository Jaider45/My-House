// Pasa los archivos del bucket «soportes» de Supabase Storage a Cloudflare R2 (decisión 51) y los registra en la
// tabla `archivos` (cupo del plan). Es idempotente: lo que ya está en R2 con el mismo tamaño se salta.
//
// Uso:  node scripts/migrar-soportes-r2.mjs            (copia y verifica; no borra nada de Supabase)
//       node scripts/migrar-soportes-r2.mjs --borrar   (además borra de Supabase lo que quedó verificado en R2)
//
// Variables (de .env.local o del entorno): NEXT_PUBLIC_SUPABASE_URL (o SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY,
// R2_ACCOUNT_ID (o R2_ENDPOINT), R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
// Conecta R2 en la consola ANTES de correrlo: desde ese momento las subidas nuevas ya van a R2.
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { codificar, prefirmar } from "../src/lib/almacenamiento/s3-firma.ts";

const archivo = existsSync(".env.local")
  ? Object.fromEntries(
      readFileSync(".env.local", "utf8")
        .split(/\r?\n/)
        .filter((l) => l.includes("=") && !l.startsWith("#"))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
    )
  : {};
const env = (k) => process.env[k] ?? archivo[k];
const URL_SUPABASE = env("SUPABASE_URL") ?? env("NEXT_PUBLIC_SUPABASE_URL");
const LLAVE = env("SUPABASE_SERVICE_ROLE_KEY");
const ENDPOINT = env("R2_ENDPOINT") || (env("R2_ACCOUNT_ID") ? `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com` : "");
const BUCKET = env("R2_BUCKET");
const ACCESO = env("R2_ACCESS_KEY_ID");
const SECRETO = env("R2_SECRET_ACCESS_KEY");
const REGION = env("R2_REGION") || "auto";
const BORRAR = process.argv.includes("--borrar");

if (!URL_SUPABASE || !LLAVE || !ENDPOINT || !BUCKET || !ACCESO || !SECRETO) {
  console.error("Faltan variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, R2_ACCOUNT_ID (o R2_ENDPOINT), R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.");
  process.exit(1);
}

const db = createClient(URL_SUPABASE, LLAVE, { auth: { persistSession: false } });
const base = new URL(ENDPOINT.replace(/\/+$/, ""));
const r2 = (metodo, clave, cabeceras = {}) =>
  `${base.origin}${prefirmar({
    metodo,
    ruta: `${base.pathname.replace(/\/+$/, "")}/${codificar(BUCKET)}/${codificar(clave, true)}`,
    host: base.host,
    region: REGION,
    accessKeyId: ACCESO,
    secretAccessKey: SECRETO,
    segundos: 300,
    cabeceras,
  })}`;

/** Todas las rutas del bucket de Supabase (carpeta por carpeta: un objeto sin id es una carpeta). */
async function listar(carpeta = "") {
  const rutas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.storage.from("soportes").list(carpeta, { limit: 1000, offset: desde });
    if (error) throw error;
    for (const o of data) {
      const ruta = carpeta ? `${carpeta}/${o.name}` : o.name;
      if (o.id) rutas.push({ ruta, bytes: Number(o.metadata?.size ?? 0), mime: o.metadata?.mimetype ?? "application/octet-stream" });
      else rutas.push(...(await listar(ruta)));
    }
    if (data.length < 1000) return rutas;
  }
}

const origenDe = (ruta) => (ruta.split("/")[1] === "comprobantes" ? "comprobante" : ruta.split("/")[1] === "extractos" ? "extracto" : "adjunto");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const objetos = await listar();
console.log(`${objetos.length} archivos en Supabase Storage.`);
let copiados = 0, saltados = 0, fallidos = 0, borrados = 0;

for (const o of objetos) {
  const hogar = o.ruta.split("/")[0];
  if (!UUID.test(hogar)) {
    console.warn(`Salto ${o.ruta}: no está en la carpeta de un hogar.`);
    saltados++;
    continue;
  }
  try {
    const ya = await fetch(r2("HEAD", o.ruta), { method: "HEAD" });
    if (ya.ok && Number(ya.headers.get("content-length")) === o.bytes) {
      saltados++;
    } else {
      const { data: blob, error } = await db.storage.from("soportes").download(o.ruta);
      if (error) throw error;
      const subida = await fetch(r2("PUT", o.ruta, { "content-type": o.mime }), { method: "PUT", headers: { "content-type": o.mime }, body: blob });
      if (!subida.ok) throw new Error(`R2 respondió ${subida.status}`);
      const revisado = await fetch(r2("HEAD", o.ruta), { method: "HEAD" });
      if (!revisado.ok || Number(revisado.headers.get("content-length")) !== o.bytes) throw new Error("el tamaño en R2 no coincide");
      copiados++;
    }
    const { error: e } = await db
      .from("archivos")
      .upsert({ household_id: hogar, ruta: o.ruta, origen: origenDe(o.ruta), mime: o.mime, bytes: Math.max(o.bytes, 1), estado: "subido", subido_por: null }, { onConflict: "ruta" });
    if (e) throw e;
    if (BORRAR) {
      const { error: eb } = await db.storage.from("soportes").remove([o.ruta]);
      if (eb) throw eb;
      borrados++;
    }
  } catch (err) {
    fallidos++;
    console.error(`No pude pasar ${o.ruta}: ${err instanceof Error ? err.message : err}`);
  }
}

console.log(`Listo: ${copiados} copiados, ${saltados} ya estaban o se saltaron, ${fallidos} con error${BORRAR ? `, ${borrados} borrados de Supabase` : ""}.`);
if (fallidos) process.exit(1);
if (!BORRAR && copiados) console.log("Cuando revises la app con R2, vuelve a correrlo con --borrar para liberar Supabase Storage.");
