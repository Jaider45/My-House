import { SITIO_URL } from "@/lib/dominios";

/** robots.txt del dominio principal (el proxy lo sirve en /robots.txt de myhousecol.co): la landing sí se indexa. */
export function GET() {
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITIO_URL}/sitemap.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
