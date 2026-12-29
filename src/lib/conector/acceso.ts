import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { contextoDeToken } from "@/lib/sesion";
import type { Ctx } from "@/lib/configuracion/servidor";
import { CAMBIOS_POR_HORA } from "@/lib/configuracion";

/**
 * Acceso del conector de Claude (decisión 61). El token lo emite el servidor OAuth 2.1 de Supabase Auth después de que
 * la persona entra a My House y autoriza a Claude en `/oauth/consent`: es un JWT normal de su sesión (mismo hook, mismo
 * hogar activo, sin `staff`). Con él todo pasa por RLS, como en la app. La llave service_role nunca se usa aquí.
 */

const opciones = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } } as const;

/** Dirección pública de la app (la del conector y la de los metadatos OAuth). */
export function urlApp(request: Request): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, "");
  return new URL(request.url).origin;
}

/** El servidor de autorización: Supabase Auth del proyecto. */
export const servidorAutorizacion = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "")}/auth/v1`;

export const rutaMetadatos = "/.well-known/oauth-protected-resource/api/mcp";

export type Acceso = { ctx: Ctx } | { estado: 401 | 403; mensaje: string };

export async function abrirAcceso(request: Request): Promise<Acceso> {
  const cabecera = request.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(cabecera)?.[1]?.trim();
  if (!token) return { estado: 401, mensaje: "Falta iniciar sesión en My House." };

  const supabase = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    ...opciones,
    global: { headers: { Authorization: `Bearer ${token}` } },
  }) as unknown as Ctx["supabase"];

  // getClaims verifica la firma con la llave pública del proyecto (JWKS) y la vigencia.
  const { data, error } = await supabase.auth.getClaims(token);
  const claims = data?.claims as
    | { sub?: string; client_id?: string; mfa_activa?: boolean; exigir_2fa?: boolean; aal?: string }
    | undefined;
  if (error || !claims?.sub) return { estado: 401, mensaje: "La sesión venció o no es válida. Vuelve a conectar My House." };
  // Los tokens de OAuth siempre llegan con aal1 (Supabase no copia el aal de la sesión que autorizó): la 2FA se exige
  // al tocar «Permitir» (proxy + `responderAutorizacion`). Un token normal de la app, en cambio, debe venir verificado
  // como en el proxy: si no, bastaría la contraseña para saltarse la 2FA por aquí.
  if (!claims.client_id && (claims.mfa_activa || claims.exigir_2fa) && claims.aal !== "aal2") {
    return { estado: 403, mensaje: "Tu cuenta tiene verificación en dos pasos: vuelve a conectar My House y escribe el código al entrar." };
  }
  // Una consulta a Auth por petición: si la persona desconectó Claude (o cerró esa sesión), el token deja de servir
  // al instante y no cuando venza (getClaims solo mira la firma).
  const { error: sinSesion } = await supabase.auth.getUser(token);
  if (sinSesion) return { estado: 401, mensaje: "Desconectaste My House o la sesión se cerró. Vuelve a conectarlo." };
  const ctx = await contextoDeToken(supabase, token);
  if (!ctx) return { estado: 403, mensaje: "Tu cuenta todavía no tiene un hogar en My House (o está suspendido). Entra a la app para crearlo." };
  return { ctx };
}

/** Cuántos cambios hizo el conector en la última hora en este hogar. */
export async function cambiosRecientes(ctx: Ctx): Promise<number> {
  const desde = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await ctx.supabase
    .from("conector_registro")
    .select("id", { count: "exact", head: true })
    .eq("household_id", ctx.hogar.id)
    .gte("created_at", desde);
  return count ?? 0;
}

export async function hayCupo(ctx: Ctx): Promise<boolean> {
  return (await cambiosRecientes(ctx)) < CAMBIOS_POR_HORA;
}

/** Anota un cambio hecho desde Claude. Nunca rompe la herramienta que lo pide. */
export async function anotar(ctx: Ctx, herramienta: string, resumen: string): Promise<void> {
  const { error } = await ctx.supabase
    .from("conector_registro")
    .insert({ household_id: ctx.hogar.id, herramienta, resumen: resumen.slice(0, 300) });
  if (error) console.warn(`[conector] no se anotó el cambio: ${error.message}`);
}
