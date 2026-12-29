"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

/**
 * Responde la autorización que pidió Claude (servidor OAuth 2.1 de Supabase, decisión 61) y vuelve a Claude con el
 * código o con «acceso negado». La sesión es la de la persona en My House (cookies).
 */
export async function responderAutorizacion(datos: FormData): Promise<void> {
  const id = String(datos.get("authorization_id") ?? "");
  if (!/^[\w-]{8,200}$/.test(id)) redirect("/oauth/consent?error=1");
  const supabase = await crearClienteServidor();
  const aprobar = datos.get("decision") === "aprobar";
  if (aprobar) {
    // El token que recibe Claude no trae el aal: la 2FA se comprueba aquí, en la sesión de quien autoriza.
    const { data: c } = await supabase.auth.getClaims();
    const claims = c?.claims as { mfa_activa?: boolean; exigir_2fa?: boolean; aal?: string } | undefined;
    if (!claims) redirect(`/ingresar`);
    if (claims.mfa_activa && claims.aal !== "aal2") redirect("/mfa");
    if (claims.exigir_2fa && !claims.mfa_activa) redirect("/ajustes/seguridad");
  }
  const { data, error } = aprobar
    ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
    : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
  if (error || !data?.redirect_url) redirect(`/oauth/consent?authorization_id=${encodeURIComponent(id)}&error=1`);
  redirect(data.redirect_url);
}
