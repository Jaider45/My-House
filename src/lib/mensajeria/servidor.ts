import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Servicio } from "@/lib/supabase/servicio";
import type { crearClienteServidor } from "@/lib/supabase/server";
import { contextoDeToken } from "@/lib/sesion";

type ClienteSesion = Awaited<ReturnType<typeof crearClienteServidor>>;

const opciones = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } } as const;

/**
 * Abre una sesión REAL de la persona dueña del número (decisión 56): enlace mágico generado por el servidor (no se
 * envía ningún correo) y verificado al instante. Con ella todo pasa por RLS, cupos de IA, autoría (`created_by`) y
 * el hogar activo del JWT, igual que en la app. La llave service_role nunca toca los datos del hogar.
 * Llamar `cerrar()` siempre al terminar: revoca la sesión.
 */
export async function abrirSesion(servicio: Servicio, email: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const { data: enlace, error } = await servicio.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !enlace.properties?.hashed_token) throw new Error(`No pude abrir la sesión: ${error?.message ?? "sin enlace"}`);
  const auth = createClient<Database>(url, anon, opciones);
  const { data: verificado, error: errorVerificar } = await auth.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: "magiclink" });
  const token = verificado.session?.access_token;
  if (errorVerificar || !token) throw new Error(`No pude abrir la sesión: ${errorVerificar?.message ?? "sin token"}`);
  const supabase = createClient<Database>(url, anon, { ...opciones, global: { headers: { Authorization: `Bearer ${token}` } } }) as unknown as ClienteSesion;
  const ctx = await contextoDeToken(supabase, token);
  return {
    ctx,
    cerrar: async () => {
      await servicio.auth.admin.signOut(token, "local").catch(() => {});
    },
  };
}
