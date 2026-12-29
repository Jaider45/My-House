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
  const { data, error } = aprobar
    ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
    : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
  if (error || !data?.redirect_url) redirect(`/oauth/consent?authorization_id=${encodeURIComponent(id)}&error=1`);
  redirect(data.redirect_url);
}
