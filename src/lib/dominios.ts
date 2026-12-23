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

/** Enlace a una página del sitio (absoluto si hay dominios separados; en local, bajo /sitio). */
export const urlSitio = (ruta: string) => (dominiosSeparados() ? `${SITIO_URL}${ruta}` : ruta === "/" ? "/sitio" : ruta);
