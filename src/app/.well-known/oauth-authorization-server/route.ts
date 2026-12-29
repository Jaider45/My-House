import { servidorAutorizacion } from "@/lib/conector/acceso";

/**
 * Copia de los metadatos del servidor de autorización (Supabase Auth) en el dominio de la app, para clientes MCP que
 * todavía los buscan junto al conector (especificación 2025-03-26) en vez de seguir los del recurso protegido.
 */
export async function GET() {
  const r = await fetch(`${servidorAutorizacion()}/.well-known/oauth-authorization-server`, { cache: "no-store", signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!r?.ok) return Response.json({ error: "no_disponible" }, { status: 503 });
  return Response.json(await r.json(), { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
