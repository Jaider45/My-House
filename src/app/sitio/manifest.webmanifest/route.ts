import { APP_URL } from "@/lib/dominios";

/**
 * Manifest del dominio principal: las páginas lo enlazan (src/app/manifest.ts aplica a todo), pero el sitio no se
 * instala: `display: browser` no ofrece instalar y la app instalable sigue siendo la del subdominio.
 */
export function GET() {
  return Response.json(
    {
      name: "My House · Finanzas del hogar",
      short_name: "My House",
      lang: "es-CO",
      start_url: APP_URL || "/",
      display: "browser",
      background_color: "#f2efea",
      theme_color: "#143d33",
      icons: [
        { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
        { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=86400" } },
  );
}
