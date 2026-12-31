import { ipPermitida } from "@/lib/consola/ips";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { esRutaPublica } from "@/lib/rutas";
import { APP_URL, HOST_APP, LANDINGS, RUTAS_APP, SITIO_URL, dominioCompartido, dominiosSeparados, esHostSitio } from "@/lib/dominios";
import { COOKIE_ACTIVIDAD, COOKIE_CONFIABLE, HORAS_CONFIABLE, MINUTOS_INACTIVIDAD, opcionesCookieActividad, type ClaimStaff } from "@/lib/consola/permisos";

/**
 * Refresca la sesión de Supabase en cada request y hace los chequeos optimistas:
 * sin sesión → /ingresar; con 2FA activa pero sin verificar en esta sesión → /mfa.
 * La autorización real la hace RLS en la base de datos.
 */
export async function proxy(request: NextRequest) {
  // Modo mantenimiento (variable de entorno, sin consultar la base): la app muestra /mantenimiento con 503. Siguen
  // la consola (para el equipo), las API (webhooks de pago y crons) y los archivos estáticos.
  if (process.env.MANTENIMIENTO === "1") {
    const p = request.nextUrl.pathname;
    if (!(p === "/mantenimiento" || p === "/consola" || p.startsWith("/consola/") || p.startsWith("/api/"))) {
      return NextResponse.rewrite(new URL("/mantenimiento", request.url), { status: 503, headers: { "retry-after": "600" } });
    }
  }
  const porDominio = separarDominios(request);
  if (porDominio) {
    // En el sitio también: quien llega por un anuncio a una calculadora se registra después en la app.
    if (esHostSitio(request.headers.get("host"))) marcarLlegada(request, porDominio);
    return porDominio;
  }
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista, cabeceras) => {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          respuesta = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
          Object.entries(cabeceras ?? {}).forEach(([k, v]) => respuesta.headers.set(k, v));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const ruta = request.nextUrl.pathname;

  marcarLlegada(request, respuesta);

  const redirigir = (destino: string, conSiguiente = false) => {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = conSiguiente ? `?siguiente=${encodeURIComponent(ruta + request.nextUrl.search)}` : "";
    const r = NextResponse.redirect(url);
    respuesta.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (ruta === "/consola" || ruta.startsWith("/consola/")) {
    return await consola(request, respuesta, redirigir, data?.claims);
  }

  if (!data?.claims) {
    return esRutaPublica(ruta) ? respuesta : redirigir("/ingresar", ruta !== "/");
  }

  if (ruta !== "/mfa" && ruta !== "/salir") {
    // El JWT trae `mfa_activa` (custom_access_token_hook) y `aal`: no hace falta consultar a Auth en cada request.
    // Tokens emitidos antes de la migración no lo traen: para esos se pregunta como antes.
    const { mfa_activa, aal } = data.claims as { mfa_activa?: boolean; aal?: string };
    const exigir =
      typeof mfa_activa === "boolean"
        ? mfa_activa && aal !== "aal2"
        : await supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data: n }) => n?.nextLevel === "aal2" && n.currentLevel !== "aal2");
    if (exigir) {
      return redirigir("/mfa", ruta !== "/");
    }
  }

  // Ajustes de la plataforma → «Cerrar la sesión tras N días sin usar la app» (0 = nunca). La cookie guarda la
  // última visita; se reescribe a lo sumo cada hora para no mandar una cookie en cada respuesta.
  const limites = await configPublica("limites_app", { exigir_2fa_admins: false, sesion_dias: 0 });
  const visita = Number(request.cookies.get(COOKIE_VISITA)?.value);
  if (limites.sesion_dias > 0 && visita && Date.now() - visita > limites.sesion_dias * 86_400_000 && ruta !== "/salir") {
    const url = request.nextUrl.clone();
    url.pathname = "/salir";
    url.search = "?motivo=inactividad";
    return NextResponse.redirect(url);
  }
  if (!visita || Date.now() - visita > 3_600_000) {
    respuesta.cookies.set(COOKIE_VISITA, String(Date.now()), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 120, secure: process.env.NODE_ENV === "production" });
  }

  // Ajustes de la plataforma → «Pedir 2FA a todos los administradores de hogar»: sin verificación activa, el
  // administrador solo puede entrar a Seguridad para activarla. Se mira el ajuste (caché de 1 min) además del claim
  // del hook, para que aplique en un minuto y no hasta que se renueve el token.
  const { exigir_2fa, mfa_activa, hogar } = data.claims as { exigir_2fa?: boolean; mfa_activa?: boolean; hogar?: { rol?: string } };
  const pedir2fa = exigir_2fa || (limites.exigir_2fa_admins && hogar?.rol === "admin");
  if (pedir2fa && mfa_activa === false && !ruta.startsWith("/ajustes/seguridad") && ruta !== "/mfa" && ruta !== "/salir" && !ruta.startsWith("/api/") && !esRutaPublica(ruta)) {
    const url = request.nextUrl.clone();
    url.pathname = "/ajustes/seguridad";
    url.search = "?exigida=1";
    const r = NextResponse.redirect(url);
    respuesta.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  }

  if (ruta === "/ingresar" || ruta === "/registro" || ruta === "/recuperar") {
    return redirigir("/");
  }
  return respuesta;
}

/** Páginas del dominio principal además de la landing: las legales y lo que el proxy reescribe a /sitio. */
const DEL_SITIO = new Set(["/terminos", "/privacidad"]);
/** Landings del dominio principal que viven en /sitio/<ruta> (una por intención de búsqueda). */
const LANDINGS_SITIO = new Set<string>(LANDINGS);

/**
 * Dos dominios (decisión 60): myhousecol.co (y www) es la landing; app.myhousecol.co, la app. En el principal:
 * «/» muestra la landing (o manda a la app si hay sesión: así las apps instaladas antes en www siguen abriendo la
 * app), robots y sitemap propios, un manifest no instalable, cualquier pantalla de la app (RUTAS_APP) redirige a la misma
 * ruta en el subdominio (enlaces de correos viejos). Las API responden en cualquier dominio: los webhooks no siguen
 * redirecciones. Sin dominios separados (local) no hace nada y la landing está en /sitio.
 */
/**
 * De dónde llegó la persona (utm_source de la pauta o `ref` de un enlace de referido): queda en cookies hasta crear el
 * hogar (onboarding). Con dominios separados la cookie es de todo myhousecol.co, para que la app la lea. Gana el
 * primer canal; el referido, el último.
 */
function marcarLlegada(request: NextRequest, respuesta: NextResponse) {
  const utm = request.nextUrl.searchParams.get("utm_source");
  const ref = request.nextUrl.searchParams.get("ref");
  const opciones = { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === "production", domain: dominioCompartido() } as const;
  if (utm && /^[\w-]{1,40}$/.test(utm) && !request.cookies.get("mh_canal")) respuesta.cookies.set("mh_canal", utm.toLowerCase(), opciones);
  if (ref && /^[a-z0-9]{6,12}$/i.test(ref)) respuesta.cookies.set("mh_ref", ref.toUpperCase(), opciones);
}

function separarDominios(request: NextRequest): NextResponse | null {
  const host = request.headers.get("host");
  const ruta = request.nextUrl.pathname;
  if (!dominiosSeparados()) return ruta === "/robots.txt" || ruta === "/manifest.webmanifest" ? NextResponse.next() : null;
  if (ruta.startsWith("/api/")) return null;
  if (!esHostSitio(host)) {
    if (host !== HOST_APP) return null;
    // En la app: lo del sitio se ve en el dominio principal; robots y manifest son los de la app.
    if (ruta === "/sitio" || ruta.startsWith("/sitio/")) return NextResponse.redirect(`${SITIO_URL}${ruta.slice("/sitio".length) || "/"}`, 308);
    if (ruta === "/robots.txt" || ruta === "/manifest.webmanifest") return NextResponse.next();
    return null;
  }
  const conSesion = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  const esWww = host!.startsWith("www.");
  if (ruta === "/") {
    if (conSesion) return NextResponse.redirect(`${APP_URL}/`, 307);
    if (esWww) return NextResponse.redirect(`${SITIO_URL}/${request.nextUrl.search}`, 308);
    return NextResponse.rewrite(new URL(`/sitio${request.nextUrl.search}`, request.url));
  }
  if (ruta === "/robots.txt" || ruta === "/sitemap.xml") return NextResponse.rewrite(new URL(`/sitio${ruta}`, request.url));
  if (LANDINGS_SITIO.has(ruta)) {
    if (esWww) return NextResponse.redirect(`${SITIO_URL}${ruta}${request.nextUrl.search}`, 308);
    return NextResponse.rewrite(new URL(`/sitio${ruta}${request.nextUrl.search}`, request.url));
  }
  // Manifest mínimo y no instalable (display «browser»): las páginas lo enlazan y sin él el navegador marca error.
  if (ruta === "/manifest.webmanifest") return NextResponse.rewrite(new URL("/sitio/manifest.webmanifest", request.url));
  if (ruta === "/sitio" || ruta.startsWith("/sitio/")) return NextResponse.redirect(`${SITIO_URL}${ruta.slice("/sitio".length) || "/"}`, 308);
  if (DEL_SITIO.has(ruta) || ruta.startsWith("/legal/")) return esWww ? NextResponse.redirect(`${SITIO_URL}${ruta}${request.nextUrl.search}`, 308) : null;
  if (RUTAS_APP.has(ruta.split("/")[1] ?? "")) return NextResponse.redirect(`${APP_URL}${ruta}${request.nextUrl.search}`, 308);
  // Lo demás no existe: sigue y Next responde su 404 (not-found.tsx, status 404). Antes iba a la app y Google lo leía
  // como «soft 404». Ojo: un rewrite no conserva un status 404.
  return esWww ? NextResponse.redirect(`${SITIO_URL}${ruta}${request.nextUrl.search}`, 308) : NextResponse.next();
}

type Claims = { staff?: ClaimStaff; aal?: string; mfa_activa?: boolean };

/** Última visita a la app (cierre de sesión por inactividad de Ajustes de la plataforma → Límites). */
const COOKIE_VISITA = "mh_visita";

/**
 * Ajustes de `plataforma_config` (lectura pública) que mira el proxy, con caché de 60 s por instancia. Si la base no
 * responde se usa el valor por defecto: no se bloquea a nadie (la base sigue exigiendo AAL2 y permisos).
 */
const cacheConfig = new Map<string, { hasta: number; valor: unknown }>();
async function configPublica<T extends object>(clave: string, porDefecto: T): Promise<T> {
  const c = cacheConfig.get(clave);
  if (c && c.hasta > Date.now()) return c.valor as T;
  let valor = porDefecto;
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/plataforma_config?clave=eq.${clave}&select=valor`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    const filas = r.ok ? ((await r.json()) as { valor: Partial<T> }[]) : [];
    if (filas[0]?.valor) valor = { ...porDefecto, ...filas[0].valor };
  } catch {
    // valor por defecto
  }
  cacheConfig.set(clave, { hasta: Date.now() + 60_000, valor });
  return valor;
}

/**
 * Consola del equipo (/consola). Chequeo optimista con el JWT; la base exige lo mismo en cada función.
 * - Sin sesión: solo el ingreso, la invitación y salir.
 * - Con sesión pero fuera del equipo: solo el ingreso (que lo explica) y la invitación.
 * - Del equipo sin AAL2: al código (si tiene 2FA) o a activarla (si no). La 2FA es obligatoria para el equipo.
 * - Con AAL2: adentro, con cierre de sesión tras los minutos de «Cerrar sesión por inactividad» (Equipo y permisos).
 */
async function consola(request: NextRequest, respuesta: NextResponse, redirigir: (destino: string, conSiguiente?: boolean) => NextResponse, claims?: Claims) {
  const ruta = request.nextUrl.pathname;
  const libre = ruta.startsWith("/consola/invitacion/") || ruta === "/consola/salir";
  if (!claims) return libre || ruta === "/consola/ingresar" ? respuesta : redirigir("/consola/ingresar", ruta !== "/consola");
  if (libre) return respuesta;
  if (!claims.staff) return ruta === "/consola/ingresar" ? respuesta : redirigir("/");

  if (claims.aal !== "aal2") {
    const destino = claims.mfa_activa ? "/consola/ingresar" : "/consola/dos-pasos";
    return ruta === destino ? respuesta : redirigir(destino, ruta !== "/consola");
  }
  if (ruta === "/consola/ingresar" || ruta === "/consola/dos-pasos") return redirigir("/consola");

  // Equipo y permisos → «Ingreso solo desde IP permitidas».
  const [ips, sesion] = await Promise.all([
    configPublica("consola_ips", { activo: false, ips: [] as string[] }),
    configPublica("consola_sesion", { minutos: MINUTOS_INACTIVIDAD }),
  ]);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "";
  if (ips.activo && !ipPermitida(ip, ips.ips)) {
    return new NextResponse(`Tu conexión (${ip || "IP desconocida"}) no está en las IP permitidas de la consola. Pide a un superadmin que la agregue.`, {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const ultima = Number(request.cookies.get(COOKIE_ACTIVIDAD)?.value);
  // «Confiar en este equipo por 12 horas»: en este navegador la inactividad no cierra la sesión mientras dure.
  const confiable = Number(request.cookies.get(COOKIE_CONFIABLE)?.value);
  const limite = confiable && Date.now() - confiable < HORAS_CONFIABLE * 3_600_000 ? HORAS_CONFIABLE * 60 : Math.max(5, sesion.minutos);
  if (ultima && Date.now() - ultima > limite * 60_000) {
    const url = request.nextUrl.clone();
    url.pathname = "/consola/salir";
    url.search = "?motivo=inactividad";
    return NextResponse.redirect(url);
  }
  respuesta.cookies.set(COOKIE_ACTIVIDAD, String(Date.now()), opcionesCookieActividad);
  return respuesta;
}

export const config = {
  // robots.txt y manifest.webmanifest pasan por el proxy: en el dominio principal son otros (separarDominios).
  // /api/salud no pasa: la consulta el monitor de Better Stack, no lleva sesión y cada paso por el proxy gasta CPU.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|iconos/|api/salud/|.*\\.(?:png|svg|ico|webp|pdf)$).*)"],
};
