import { servidorAutorizacion, urlApp } from "@/lib/conector/acceso";

/**
 * Metadatos del recurso protegido (RFC 9728) del conector de Claude: dicen que `/api/mcp` se usa con tokens de
 * Supabase Auth (servidor OAuth 2.1 del proyecto). Responde en `/.well-known/oauth-protected-resource` y en
 * `/.well-known/oauth-protected-resource/api/mcp`.
 */
export function GET(request: Request) {
  const app = urlApp(request);
  return Response.json(
    {
      resource: `${app}/api/mcp`,
      authorization_servers: [servidorAutorizacion()],
      bearer_methods_supported: ["header"],
      scopes_supported: ["openid", "email", "profile"],
      resource_name: "My House",
      resource_documentation: `${app}/ajustes/claude`,
    },
    { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } },
  );
}
