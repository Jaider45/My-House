import { SITIO_URL } from "@/lib/dominios";

/** Mapa del sitio del dominio principal: las landings y las páginas legales. Las de la app no se indexan. */
const PAGINAS = [
  { ruta: "/", prioridad: "1.0" },
  { ruta: "/declarar-renta", prioridad: "0.8" },
  { ruta: "/whatsapp", prioridad: "0.8" },
  { ruta: "/plantillas-de-ahorro", prioridad: "0.8" },
  { ruta: "/terminos", prioridad: "0.3" },
  { ruta: "/privacidad", prioridad: "0.3" },
];

export function GET() {
  const urls = PAGINAS.map((p) => `  <url><loc>${SITIO_URL}${p.ruta}</loc><priority>${p.prioridad}</priority></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
