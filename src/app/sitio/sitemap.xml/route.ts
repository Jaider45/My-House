import { SITIO_URL } from "@/lib/dominios";

/** Mapa del sitio del dominio principal: las landings y las páginas legales. Las de la app no se indexan. */
const PAGINAS = [
  { ruta: "/", prioridad: "1.0" },
  { ruta: "/declarar-renta", prioridad: "0.8" },
  { ruta: "/whatsapp", prioridad: "0.8" },
  { ruta: "/plantillas-de-ahorro", prioridad: "0.8" },
  { ruta: "/calculadoras", prioridad: "0.8" },
  { ruta: "/calculadora-de-liquidacion", prioridad: "0.7" },
  { ruta: "/calculadora-de-cesantias", prioridad: "0.7" },
  { ruta: "/intereses-de-cesantias", prioridad: "0.7" },
  { ruta: "/calculadora-de-prima", prioridad: "0.7" },
  { ruta: "/calculadora-de-vacaciones", prioridad: "0.7" },
  { ruta: "/calculadora-de-indemnizacion", prioridad: "0.7" },
  { ruta: "/calculadora-horas-extras", prioridad: "0.7" },
  { ruta: "/salario-minimo-2027", prioridad: "0.7" },
  { ruta: "/calculadora-salario-neto", prioridad: "0.7" },
  { ruta: "/seguridad-social-independientes", prioridad: "0.7" },
  { ruta: "/simulador-de-credito", prioridad: "0.7" },
  { ruta: "/simulador-cdt", prioridad: "0.7" },
  { ruta: "/calculadora-interes-compuesto", prioridad: "0.7" },
  { ruta: "/calculadora-4x1000", prioridad: "0.7" },
  { ruta: "/simulador-credito-de-vivienda", prioridad: "0.7" },
  { ruta: "/regla-50-30-20", prioridad: "0.7" },
  { ruta: "/fondo-de-emergencia", prioridad: "0.7" },
  { ruta: "/gastos-hormiga", prioridad: "0.7" },
  { ruta: "/como-salir-de-deudas", prioridad: "0.7" },
  { ruta: "/lista-de-mercado", prioridad: "0.7" },
  { ruta: "/terminos", prioridad: "0.3" },
  { ruta: "/privacidad", prioridad: "0.3" },
];

export function GET() {
  const urls = PAGINAS.map((p) => `  <url><loc>${SITIO_URL}${p.ruta}</loc><priority>${p.prioridad}</priority></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
