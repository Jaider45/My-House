/**
 * Dominios (decisión 60): la app en `NEXT_PUBLIC_SITE_URL` (app.myhousecol.co) y la landing en
 * `NEXT_PUBLIC_SITIO_URL` (myhousecol.co). Sin `NEXT_PUBLIC_SITIO_URL` (local) todo vive en un solo dominio y la
 * landing se ve en /sitio. Liviano: lo usan el proxy y componentes de cliente.
 */

const limpia = (u: string | undefined) => (u ? u.replace(/\/$/, "") : "");

export const APP_URL = limpia(process.env.NEXT_PUBLIC_SITE_URL);
export const SITIO_URL = limpia(process.env.NEXT_PUBLIC_SITIO_URL);

const host = (u: string) => {
  try {
    return u ? new URL(u).host : "";
  } catch {
    return "";
  }
};

export const HOST_APP = host(APP_URL);
export const HOST_SITIO = host(SITIO_URL);

/** Hay dos dominios distintos (producción). */
export const dominiosSeparados = () => Boolean(HOST_APP && HOST_SITIO && HOST_APP !== HOST_SITIO);

/** El host es el dominio principal (con o sin www). */
export const esHostSitio = (h: string | null | undefined) => dominiosSeparados() && !!h && (h === HOST_SITIO || h === `www.${HOST_SITIO}`);

/** Enlace a una pantalla de la app (absoluto si la app está en otro dominio). */
export const urlApp = (ruta: string) => (dominiosSeparados() ? `${APP_URL}${ruta}` : ruta);

/** Landings del dominio principal además de «/»: viven en /sitio/<ruta> y el proxy las sirve en <ruta>. */
export const LANDINGS = [
  "/declarar-renta", "/whatsapp", "/plantillas-de-ahorro",
  // Herramientas gratis (src/app/sitio/_comun/herramientas)
  "/calculadoras", "/calculadora-de-liquidacion", "/calculadora-de-cesantias", "/intereses-de-cesantias", "/calculadora-de-prima", "/calculadora-de-vacaciones", "/calculadora-de-indemnizacion", "/calculadora-horas-extras", "/salario-minimo-2027", "/calculadora-salario-neto", "/seguridad-social-independientes", "/simulador-de-credito", "/simulador-cdt", "/calculadora-interes-compuesto", "/calculadora-4x1000", "/simulador-credito-de-vivienda", "/regla-50-30-20", "/fondo-de-emergencia", "/gastos-hormiga", "/como-salir-de-deudas", "/lista-de-mercado",
] as const;

/**
 * Primer segmento de las pantallas de la app. En el dominio principal, una ruta que empiece así redirige a la app
 * (enlaces de correos viejos); cualquier otra que no sea del sitio responde 404 del sitio. `dominios.test.ts` revisa
 * que esté al día con las carpetas de src/app.
 */
export const RUTAS_APP = new Set([
  "a", "academia", "ajustes", "auth", "ayuda", "categorias", "clientes", "compartir", "comprobantes", "consola", "cuentas",
  "deudas", "dev", "e", "gastos", "guias", "importar", "impuestos", "ingresar", "invitacion", "mantenimiento", "mas", "metas",
  "mfa", "movimientos", "nueva-contrasena", "o", "oauth", "onboarding", "panel", "presupuesto", "rapido", "recordatorios",
  "recuperar", "recurrentes", "registro", "reporte-renta", "salir", "sin-conexion",
]);

/** Enlace a una página del sitio (absoluto si hay dominios separados; en local, las landings bajo /sitio). */
export const urlSitio = (ruta: string) => {
  if (dominiosSeparados()) return `${SITIO_URL}${ruta}`;
  if (ruta === "/") return "/sitio";
  const base = ruta.split("#")[0];
  return (LANDINGS as readonly string[]).includes(base) ? `/sitio${ruta}` : ruta;
};

/**
 * Dominio para las cookies que deben pasar del sitio a la app (canal de llegada y referido): la persona llega por un
 * anuncio a myhousecol.co y se registra en app.myhousecol.co. Solo si la app es subdominio del sitio; si no, `undefined`
 * (cookie del host actual, como en local).
 */
export const dominioCompartido = (hostApp = HOST_APP, hostSitio = HOST_SITIO) => {
  // El atributo Domain de una cookie no lleva puerto.
  const app = hostApp.replace(/:\d+$/, "");
  const sitio = hostSitio.replace(/:\d+$/, "");
  return app && sitio && app !== sitio && app.endsWith(`.${sitio}`) ? sitio : undefined;
};
