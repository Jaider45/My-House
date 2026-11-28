import { execSync } from "node:child_process";
import { afterAll, describe, expect, it, vi } from "vitest";
import { entornoDePrueba } from "./utilidades";

vi.mock("server-only", () => ({}));
const { clienteS3 } = await import("@/lib/almacenamiento/s3");

/**
 * Subidas directas al bucket (migración almacenamiento, decisión 51): la base decide quién sube qué y cuánto, y el
 * cliente S3 (el de Cloudflare R2) funciona contra un S3 real: el de Supabase local.
 */
const entorno = entornoDePrueba();
afterAll(() => entorno.limpiar());

const MB = 1024 * 1024;

describe("reservar y confirmar archivos", () => {
  it("el editor aparta una ruta de su hogar; otro hogar no puede ni verla", async () => {
    const { db } = await entorno.usuario("archivos-admin");
    const hogar = await entorno.hogar(db, "Hogar archivos");
    const { data: ruta, error } = await db.rpc("archivo_reservar", { p_hogar: hogar, p_origen: "comprobante", p_mime: "image/jpeg", p_bytes: 200_000, p_nombre: "factura.jpg" });
    expect(error).toBeNull();
    expect(ruta).toMatch(new RegExp(`^${hogar}/comprobantes/[0-9a-f-]{36}\\.jpg$`));

    // Queda pendiente: no cuenta en el cupo hasta confirmarlo.
    const { data: fila } = await db.from("archivos").select("estado, bytes, nombre").eq("ruta", ruta).single();
    expect(fila).toMatchObject({ estado: "pendiente", bytes: 200_000, nombre: "factura.jpg" });

    const { db: otro } = await entorno.usuario("archivos-otro");
    await entorno.hogar(otro, "Otro hogar");
    expect((await otro.rpc("archivo_reservar", { p_hogar: hogar, p_origen: "comprobante", p_mime: "image/jpeg", p_bytes: 1000 })).error?.message).toMatch(/solo lectura/);
    expect((await otro.from("archivos").select("ruta").eq("ruta", ruta)).data).toHaveLength(0);
    expect((await otro.rpc("archivo_confirmar", { p_ruta: ruta, p_bytes: 1000 })).error?.message).toMatch(/No encontramos/);

    const confirmado = await db.rpc("archivo_confirmar", { p_ruta: ruta, p_bytes: 180_000 });
    expect(confirmado.data).toMatchObject({ origen: "comprobante", mime: "image/jpeg", nombre: "factura.jpg" });
    expect((await db.from("archivos").select("estado, bytes").eq("ruta", ruta).single()).data).toMatchObject({ estado: "subido", bytes: 180_000 });
  });

  it("solo acepta los tipos de cada origen y hasta 25 MB", async () => {
    const { db } = await entorno.usuario("archivos-tipos");
    const hogar = await entorno.hogar(db, "Hogar tipos");
    const reservar = (origen: string, mime: string, bytes = 1000) => db.rpc("archivo_reservar", { p_hogar: hogar, p_origen: origen, p_mime: mime, p_bytes: bytes });
    expect((await reservar("extracto", "image/png")).error?.message).toMatch(/tipo de archivo/);
    expect((await reservar("comprobante", "text/html")).error?.message).toMatch(/tipo de archivo/);
    expect((await reservar("otro", "application/pdf")).error?.message).toMatch(/tipo de archivo/);
    expect((await reservar("extracto", "application/pdf", 26 * MB)).error?.message).toMatch(/25 MB/);
    expect((await reservar("extracto", "application/pdf")).data).toMatch(/\/extractos\/[0-9a-f-]{36}\.pdf$/);
  });

  it("respeta el almacenamiento del plan", async () => {
    const { db } = await entorno.usuario("archivos-cupo");
    const hogar = await entorno.hogar(db, "Hogar cupo", "gratis");
    const { data: plan } = await entorno.admin.from("planes").select("limites").eq("codigo", "gratis").single();
    const tope = (plan!.limites as { almacenamiento_mb: number | null }).almacenamiento_mb;
    expect(tope).toBeGreaterThan(0);
    const { data: ruta } = await db.rpc("archivo_reservar", { p_hogar: hogar, p_origen: "comprobante", p_mime: "application/pdf", p_bytes: 1000 });
    await db.rpc("archivo_confirmar", { p_ruta: ruta, p_bytes: Math.round((tope! - 0.5) * MB) });
    const lleno = await db.rpc("archivo_reservar", { p_hogar: hogar, p_origen: "comprobante", p_mime: "application/pdf", p_bytes: MB });
    expect(lleno.error?.message).toMatch(/almacenamiento de tu plan/);
  });

  it("la limpieza de pendientes es solo del servidor", async () => {
    const { db } = await entorno.usuario("archivos-limpieza");
    expect((await db.rpc("archivos_pendientes_viejos", { p_limite: 10 })).error).not.toBeNull();
    expect((await db.rpc("archivos_olvidar", { p_rutas: ["x"] })).error).not.toBeNull();
    expect((await entorno.admin.rpc("archivos_pendientes_viejos", { p_limite: 10 })).error).toBeNull();
  });
});

/** Llaves del S3 de Supabase local (`supabase status -o env`). */
function s3Local() {
  try {
    const env = Object.fromEntries(
      execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
        .split(/\r?\n/)
        .filter((l) => l.includes("="))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
    );
    return env.STORAGE_S3_URL && env.S3_PROTOCOL_ACCESS_KEY_ID
      ? { endpoint: env.STORAGE_S3_URL, region: env.S3_PROTOCOL_REGION || "local", bucket: "soportes", accessKeyId: env.S3_PROTOCOL_ACCESS_KEY_ID, secretAccessKey: env.S3_PROTOCOL_ACCESS_KEY_SECRET }
      : null;
  } catch {
    return null;
  }
}

describe("cliente S3 (el de Cloudflare R2) contra un S3 real", () => {
  const config = s3Local();

  it.skipIf(!config)("sube con la URL firmada, consulta, lee, lista y borra", async () => {
    const s3 = clienteS3(config!);
    expect((await s3.probar()).ok).toBe(true);
    const clave = `00000000-0000-4000-8000-${Date.now().toString().padStart(12, "0").slice(-12)}/comprobantes/prueba.pdf`;
    const contenido = "%PDF-1.4 prueba de subida directa";

    // Así sube el navegador: PUT a la URL firmada, con la cabecera firmada.
    const { url, cabeceras } = s3.urlSubida(clave, "application/pdf");
    const subida = await fetch(url, { method: "PUT", headers: cabeceras, body: contenido });
    expect(subida.status).toBe(200);

    // Con otro tipo la firma no vale: el navegador no puede cambiar lo que la base apartó.
    const trampa = await fetch(url, { method: "PUT", headers: { "content-type": "text/html" }, body: "<script>" });
    expect(trampa.ok).toBe(false);

    expect(await s3.info(clave)).toMatchObject({ bytes: contenido.length, mime: "application/pdf" });
    expect(await (await fetch(s3.urlLectura(clave, 60, "mi factura.pdf"))).text()).toBe(contenido);
    expect(await s3.listar(clave.split("/")[0] + "/")).toContain(clave);

    await s3.borrar([clave]);
    expect(await s3.info(clave)).toBeNull();
  });

  it.skipIf(!config)("una URL vencida o con la firma alterada no sirve", async () => {
    const s3 = clienteS3(config!);
    const url = s3.urlLectura("00000000-0000-4000-8000-000000000000/nada.pdf", 60);
    const alterada = url.replace(/X-Amz-Signature=[0-9a-f]{4}/, "X-Amz-Signature=0000");
    expect((await fetch(alterada)).ok).toBe(false);
  });
});
