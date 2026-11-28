import { afterAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { conDosPasos, entornoDePrueba } from "./utilidades";

/**
 * Recuperar la cuenta sin la app autenticadora (migración recuperar_2fa): códigos de respaldo y recuperación por
 * correo con 24 h de espera. Se prueba en la base porque ahí vive toda la seguridad.
 */
const entorno = entornoDePrueba();
const CLAVE = "Clave-de-prueba-123";

/** Otra sesión con contraseña (AAL1): como quien llega a /mfa en otro navegador. */
async function entrar(email: string): Promise<SupabaseClient> {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { error } = await db.auth.signInWithPassword({ email, password: CLAVE });
  if (error) throw error;
  return db;
}

const idDe = async (db: SupabaseClient) => (await db.auth.getUser()).data.user!.id;

async function factores(userId: string) {
  const { data, error } = await entorno.admin.auth.admin.mfa.listFactors({ userId });
  if (error) throw error;
  return data.factors.filter((f) => f.status === "verified").length;
}

/** Persona con 2FA activa: su sesión AAL2, otra AAL1 (la que perdió el autenticador) y su id. */
async function conAutenticador(nombre: string) {
  const { email, db } = await entorno.usuario(nombre);
  await conDosPasos(db);
  return { email, db, id: await idDe(db), perdido: await entrar(email) };
}

afterAll(() => entorno.limpiar());

describe("códigos de respaldo", () => {
  it("solo se generan con la 2FA verificada en la sesión, y se ven una sola vez", async () => {
    const { db } = await entorno.usuario("respaldo-gen");
    expect((await db.rpc("generar_codigos_respaldo")).error?.message).toMatch(/Activa la verificación/);

    await conDosPasos(db);
    const { data: codigos, error } = await db.rpc("generar_codigos_respaldo");
    expect(error).toBeNull();
    expect(codigos).toHaveLength(10);
    expect(new Set(codigos).size).toBe(10);
    for (const c of codigos as string[]) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
    expect((await db.rpc("codigos_respaldo_disponibles")).data).toBe(10);

    // Nadie lee la tabla, ni siquiera sus propios hashes.
    const lectura = await db.from("codigos_respaldo").select("*");
    expect(lectura.data ?? []).toHaveLength(0);

    // Generar otra vez invalida los anteriores.
    const { data: nuevos } = await db.rpc("generar_codigos_respaldo");
    expect((nuevos as string[]).some((c) => (codigos as string[]).includes(c))).toBe(false);
  });

  it("sin el autenticador, solo con la contraseña, no se pueden generar", async () => {
    const { perdido } = await conAutenticador("respaldo-aal1");
    expect((await perdido.rpc("generar_codigos_respaldo")).error?.message).toMatch(/Activa la verificación/);
  });

  it("con la contraseña y un código válido se quita la 2FA y se cierran las demás sesiones", async () => {
    const { db, id, perdido } = await conAutenticador("respaldo-usar");
    const { data: codigos } = await db.rpc("generar_codigos_respaldo");

    expect((await perdido.rpc("usar_codigo_respaldo", { p_codigo: "AAAAA-BBBBB" })).data).toBe(false);
    expect(await factores(id)).toBe(1);

    // En minúsculas y sin guion también sirve.
    const r = await perdido.rpc("usar_codigo_respaldo", { p_codigo: (codigos as string[])[3].toLowerCase().replace("-", "") });
    expect(r.error).toBeNull();
    expect(r.data).toBe(true);
    expect(await factores(id)).toBe(0);
    expect((await perdido.rpc("codigos_respaldo_disponibles")).data).toBe(0);

    // La sesión que recuperó sigue viva; la del otro navegador quedó cerrada.
    expect((await perdido.auth.refreshSession()).error).toBeNull();
    expect((await db.auth.refreshSession()).error).not.toBeNull();
  });

  it("frena los intentos a ciegas: con 5 códigos equivocados en la hora ya no deja probar", async () => {
    const { db, id, perdido } = await conAutenticador("respaldo-tope");
    const { data: codigos } = await db.rpc("generar_codigos_respaldo");
    const r = await entorno.admin.from("intentos_respaldo").insert(Array.from({ length: 5 }, () => ({ user_id: id })));
    expect(r.error).toBeNull();
    const intento = await perdido.rpc("usar_codigo_respaldo", { p_codigo: (codigos as string[])[0] });
    expect(intento.error?.message).toMatch(/Demasiados códigos/);
    expect(await factores(id)).toBe(1);
  });
});

describe("recuperación por correo", () => {
  it("el código del correo solo lo genera el servidor", async () => {
    const { id, perdido } = await conAutenticador("correo-servidor");
    expect((await perdido.rpc("recuperacion_2fa_solicitar", { p_user: id })).error).not.toBeNull();
    expect((await perdido.rpc("recuperacion_2fa_confirmar", { p_user: id, p_codigo: "000000", p_clave: CLAVE })).error).not.toBeNull();
    expect((await perdido.rpc("recuperacion_2fa_cancelar", { p_token: "x".repeat(48) })).error).not.toBeNull();
  });

  it("código + contraseña → espera de 24 h → se quita la 2FA", async () => {
    const { id, perdido } = await conAutenticador("correo-ok");
    const { data: codigo, error } = await entorno.admin.rpc("recuperacion_2fa_solicitar", { p_user: id });
    expect(error).toBeNull();
    expect(codigo).toMatch(/^\d{6}$/);
    expect((await perdido.rpc("mi_recuperacion_2fa")).data).toMatchObject({ estado: "codigo", tiene_clave: true });

    const otro = codigo === "123456" ? "654321" : "123456";
    const mal = await entorno.admin.rpc("recuperacion_2fa_confirmar", { p_user: id, p_codigo: otro, p_clave: CLAVE });
    expect(mal.data).toMatchObject({ ok: false, error: expect.stringMatching(/no coincide/) });
    const sinClave = await entorno.admin.rpc("recuperacion_2fa_confirmar", { p_user: id, p_codigo: codigo, p_clave: "otra" });
    expect(sinClave.data).toMatchObject({ ok: false, error: expect.stringMatching(/contraseña/) });

    const ok = await entorno.admin.rpc("recuperacion_2fa_confirmar", { p_user: id, p_codigo: codigo, p_clave: CLAVE });
    expect(ok.data).toMatchObject({ ok: true });
    expect((ok.data as { token: string }).token).toMatch(/^[0-9a-f]{48}$/);
    const listo = new Date((ok.data as { listo_desde: string }).listo_desde).getTime();
    expect(Math.round((listo - Date.now()) / 3_600_000)).toBe(24);

    // Antes de las 24 h no se aplica.
    expect((await perdido.rpc("aplicar_recuperacion_2fa")).data).toBe(false);
    expect(await factores(id)).toBe(1);

    // Pasaron las 24 h (se simula moviendo la fecha).
    await entorno.admin.from("recuperaciones_2fa").update({ listo_desde: new Date(Date.now() - 60_000).toISOString() }).eq("user_id", id).eq("estado", "esperando");
    expect((await perdido.rpc("aplicar_recuperacion_2fa")).data).toBe(true);
    expect(await factores(id)).toBe(0);
    expect((await perdido.rpc("mi_recuperacion_2fa")).data).toMatchObject({ estado: null });
  });

  it("el enlace «No fui yo» cancela, y entrar con el autenticador también", async () => {
    const { db, id } = await conAutenticador("correo-cancelar");
    const pedir = async () => {
      const { data: codigo } = await entorno.admin.rpc("recuperacion_2fa_solicitar", { p_user: id });
      const { data } = await entorno.admin.rpc("recuperacion_2fa_confirmar", { p_user: id, p_codigo: codigo, p_clave: CLAVE });
      return (data as { token: string }).token;
    };

    const token = await pedir();
    expect((await entorno.admin.rpc("recuperacion_2fa_cancelar", { p_token: token })).data).toBe(true);
    expect((await entorno.admin.rpc("recuperacion_2fa_cancelar", { p_token: token })).data).toBe(false);

    await pedir();
    expect((await db.rpc("cancelar_mi_recuperacion_2fa")).data).toBe(true); // db está en AAL2
    expect((await db.rpc("mi_recuperacion_2fa")).data).toMatchObject({ estado: null });
    expect(await factores(id)).toBe(1);
  });

  it("solo con la contraseña no se puede cancelar la recuperación del dueño", async () => {
    const { id, perdido } = await conAutenticador("correo-cancelar-aal1");
    const { data: codigo } = await entorno.admin.rpc("recuperacion_2fa_solicitar", { p_user: id });
    await entorno.admin.rpc("recuperacion_2fa_confirmar", { p_user: id, p_codigo: codigo, p_clave: CLAVE });
    expect((await perdido.rpc("cancelar_mi_recuperacion_2fa")).data).toBe(false);
    expect((await perdido.rpc("mi_recuperacion_2fa")).data).toMatchObject({ estado: "esperando" });
  });

  it("no deja pedir más de 3 códigos por hora", async () => {
    const { id } = await conAutenticador("correo-tope");
    for (let i = 0; i < 3; i++) expect((await entorno.admin.rpc("recuperacion_2fa_solicitar", { p_user: id })).error).toBeNull();
    expect((await entorno.admin.rpc("recuperacion_2fa_solicitar", { p_user: id })).error?.message).toMatch(/varios códigos/);
  });
});

describe("equipo de My House", () => {
  it("no puede recuperarse solo: lo restablece otro superadmin", async () => {
    const { db, id, perdido } = await conAutenticador("staff-recuperar");
    const { data: codigos } = await db.rpc("generar_codigos_respaldo");
    const r = await entorno.admin.from("platform_staff").insert({ user_id: id, nombre: "Staff prueba", rol: "soporte" });
    expect(r.error).toBeNull();

    expect((await perdido.rpc("usar_codigo_respaldo", { p_codigo: (codigos as string[])[0] })).error?.message).toMatch(/equipo de My House/);
    expect((await entorno.admin.rpc("recuperacion_2fa_solicitar", { p_user: id })).error?.message).toMatch(/equipo de My House/);
    expect(await factores(id)).toBe(1);
  });
});
