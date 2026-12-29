# Despliegue: Supabase Cloud + Vercel

Guía para publicar My House por primera vez. Toma unos 40 minutos con el correo, el captcha y Google. Al final la
app queda en una URL `https://…vercel.app` (o tu dominio) que se instala como PWA en el celular.

## 1. Supabase Cloud

1. Crea un proyecto en <https://supabase.com/dashboard>. El de My House está en **us-east-1** (Virginia); la
   región debe coincidir con la de Vercel en `vercel.json` (ver §2). Guarda la contraseña de la base de datos en tu gestor de contraseñas.
2. Vincula el repositorio y sube las migraciones (desde la raíz del proyecto):

   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-del-proyecto>
   npx supabase db push
   ```

   Esto crea las tablas, las políticas RLS, las funciones, el bucket `soportes`, el catálogo tributario de
   Colombia y la tarea diaria de `pg_cron` que programa los gastos recurrentes.
3. **Authentication → Providers → Email:** deja activa la confirmación de correo.
4. **Authentication → Multi-Factor:** activa **TOTP** (inscripción y verificación).
5. **Authentication → URL Configuration:**
   - *Site URL:* la URL de producción (por ejemplo `https://myhouse.vercel.app`).
   - *Redirect URLs:* agrega `https://myhouse.vercel.app/**` (y la de previews de Vercel si las usas).
6. **Authentication → Hooks → Customize Access Token (JWT) Claims:** actívalo con la función de Postgres
   `public.custom_access_token_hook`. Pone en el token el hogar, el rol y si la persona tiene verificación en dos
   pasos: así el proxy y las páginas no consultan la base ni Auth en cada clic (sin él la app funciona, más lenta).
7. **Project Settings → API:** copia la URL del proyecto y la llave `anon` (pública).

### 1.1 Correo propio (Resend) y plantillas en español

Hay dos tipos de correo. Los de **acceso** (código, restablecer, confirmar registro, cambio de correo y contraseña
cambiada) los envía **Supabase**. Los demás (bienvenida, invitaciones, nuevo inicio de sesión, recordatorios, pagos
vencidos, resumen semanal y Renta DIAN) los envía **la app** con la API de Resend. Los dos usan el mismo diseño
(`src/lib/correo`) y la misma cuenta de Resend. El correo integrado de Supabase manda muy pocos por hora: sin uno
propio, la recuperación de contraseña y el ingreso con código fallan en cuanto varias personas los usan.

1. Crea una cuenta en <https://resend.com>, agrega tu dominio (**Domains → Add domain**) y copia los registros DNS
   que te muestra (SPF, DKIM) en tu proveedor de dominio. Espera a que aparezca «Verified».
2. **API Keys → Create API key** con permiso *Sending access*.
3. En Supabase, **Authentication → Emails → SMTP Settings → Enable custom SMTP**:

   | Campo | Valor |
   | --- | --- |
   | Sender email | `no-responder@tu-dominio.com` |
   | Sender name | `My House` |
   | Host | `smtp.resend.com` |
   | Port | `465` |
   | Username | `resend` |
   | Password | la API key de Resend |

4. **Authentication → Rate Limits:** sube «emails per hour» (por ejemplo a 100).
   **Authentication → Providers → Email → Email OTP Expiration:** `1800` segundos (los correos dicen «vence en 30
   minutos»).
5. **Authentication → Emails → Templates:** pega el contenido de cada archivo de `supabase/templates/` con su asunto
   (en local ya los usa `supabase/config.toml`):

   | Plantilla en Supabase | Archivo | Asunto |
   | --- | --- | --- |
   | Confirm signup | `confirmacion.html` | Confirma tu correo para activar tu cuenta de My House |
   | Reset password | `recuperacion.html` | Restablece tu contraseña de My House |
   | Magic link | `codigo.html` | `Tu código de My House: {{ .Token }}` |
   | Change email address | `cambio-correo.html` | Confirma tu correo nuevo en My House |
   | Password changed (notificación) | `contrasena-cambiada.html` | Tu contraseña de My House cambió |

   La de *Magic link* muestra el código de 6 dígitos del ingreso sin contraseña: no la cambies por un enlace. Las
   imágenes (logo e íconos) se cargan desde `{{ .SiteURL }}/correo/`: el *Site URL* del paso 5 debe ser el de
   producción. Las plantillas se generan desde el código: si cambias el diseño, regenéralas con
   `ACTUALIZAR_CORREOS=1 npx vitest run src/lib/correo` y vuelve a pegarlas.
6. **Avisos de la app:** con `RESEND_API_KEY` y `CORREO_REMITENTE` en Vercel (paso 2) la app envía sus correos.
   Los programados los corre Vercel Cron todos los días a las 7:00 a. m. de Bogotá (`vercel.json` →
   `/api/avisos`), protegido con `CRON_SECRET`; recorre todos los hogares, por eso necesita
   `SUPABASE_SERVICE_ROLE_KEY` (solo en el servidor). Para probarlo: `curl -H "Authorization: Bearer $CRON_SECRET"
   https://tu-dominio/api/avisos` responde cuántos avisos y correos salieron. Procesa los hogares por páginas de
   100 y, si quedan más o se acaba el tiempo, se vuelve a llamar sola (`siguiente` en la respuesta, máx. 30 vueltas; cada vuelta deja
   una línea `[avisos]` en los logs de Vercel). Envía 2 correos por segundo (límite por defecto de Resend; confírmalo en tu cuenta);
   con un plan mayor, sube `AVISOS_CORREOS_POR_SEGUNDO`.

### 1.2 Captcha (Cloudflare Turnstile)

Frena los robots que prueban contraseñas o crean cuentas en masa. Casi siempre es invisible.

1. En <https://dash.cloudflare.com> → **Turnstile → Add widget**: nombre `My House`, dominio de producción (y
   `localhost` si quieres probarlo en local), modo **Managed**. Copia la *Site key* y la *Secret key*.
2. En Supabase, **Authentication → Attack Protection → Enable Captcha protection**: proveedor *Turnstile*, pega la
   *Secret key*.
3. En Vercel agrega `NEXT_PUBLIC_TURNSTILE_SITE_KEY` con la *Site key* (paso 2 de Vercel) y vuelve a desplegar.

Activa las dos partes juntas: con el captcha encendido en Supabase pero sin la variable en Vercel nadie puede
ingresar. Para apagarlo, quita primero la protección en Supabase.

### 1.3 Ingreso con Google

1. En <https://console.cloud.google.com>: crea un proyecto → **APIs & Services → OAuth consent screen** (tipo
   *External*, nombre `My House`, tu correo de soporte, dominio de producción) → **Credentials → Create
   credentials → OAuth client ID** (tipo *Web application*).
   - *Authorized JavaScript origins:* la URL de producción.
   - *Authorized redirect URIs:* `https://<ref-del-proyecto>.supabase.co/auth/v1/callback`.
2. En Supabase, **Authentication → Providers → Google**: actívalo y pega el *Client ID* y el *Client secret*.
3. En Vercel agrega `NEXT_PUBLIC_GOOGLE_ACTIVO=1`. Sin esa variable el botón «Continuar con Google» no aparece.

### 1.4 Contraseñas filtradas

**Authentication → Attack Protection → Prevent use of leaked passwords** (requiere plan Pro): rechaza contraseñas
que aparecen en filtraciones conocidas (HaveIBeenPwned). La app ya muestra un medidor de fuerza al crearlas.

### 1.5 Servidor OAuth para el conector de Claude (decisión 61)

1. **Authentication → OAuth Server**: activar «OAuth 2.1 server capabilities», *Authorization Path* `/oauth/consent` y
   «Allow dynamic client registration» (Claude se registra solo). La pantalla de autorización queda en
   *Site URL* + ruta: el *Site URL* (Authentication → URL Configuration) debe ser `https://app.myhousecol.co`.
2. Aplicar la migración `conector_claude` (`npx supabase db push --remote`, primero con `--dry-run`): crea
   `conector_registro` y cambia el hook para que los tokens de Claude nunca traigan permisos del equipo (`staff`).
3. Probar: en Claude → Configuración → Conectores → «Agregar conector personalizado» con
   `https://app.myhousecol.co/api/mcp`, entrar y permitir; en un chat pedir «muéstrame mis categorías de My House».
   `curl -i -X POST https://app.myhousecol.co/api/mcp` sin token debe responder 401 con `www-authenticate`.

## 2. Vercel

1. Importa el repositorio `Jaider45/My-House` en <https://vercel.com/new> (framework: Next.js, sin cambios).
   `vercel.json` fija la región `iad1` (Washington), junto a Supabase `us-east-1`: cada consulta cruza la ciudad y
   no el continente (~5 ms en vez de ~120 ms). Si el proyecto de Supabase está en otra región, cambia `regions` a
   la de Vercel más cercana (São Paulo `sa-east-1` → `gru1`). La región de Supabase no se puede cambiar después.
2. Variables de entorno (Production y Preview):

   | Variable | Valor |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave `anon` |
   | `NEXT_PUBLIC_SITE_URL` | URL de producción, sin `/` al final |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | *Site key* de Turnstile (si activaste el captcha, 1.2) |
   | `NEXT_PUBLIC_GOOGLE_ACTIVO` | `1` si activaste Google (1.3) |
   | `RESEND_API_KEY` | API key de Resend: correos de la app (1.1) |
   | `CORREO_REMITENTE` | `My House <no-responder@tu-dominio.com>` (dominio verificado en Resend) |
   | `CRON_SECRET` | Texto aleatorio largo (`openssl rand -hex 24`): protege `/api/avisos`. Vercel lo envía solo |
   | `SUPABASE_SERVICE_ROLE_KEY` | Llave `service_role`: solo la usa `/api/avisos` en el servidor |
   | `ANTHROPIC_API_KEY` | Llave de Anthropic para el asistente con Claude (opcional) |
   | `OPENAI_API_KEY` | Llave de OpenAI para el asistente con GPT (opcional) |
   | `IA_PROVEEDOR`, `ANTHROPIC_MODEL`, `OPENAI_MODEL` | Opcionales: proveedor y modelos por defecto |
   | `CSP_MODO` | Vacío al principio. `activa` cuando la CSP en modo Report-Only no muestre bloqueos (ver abajo) |

   El asistente de comprobantes y la importación de PDF necesitan **al menos una** de las dos llaves de IA. Con las
   dos, cada hogar elige proveedor y modelo en Configuración → Hogar → Asistente de IA. Las llaves solo viven en el
   servidor; la base guarda únicamente qué proveedor y modelo eligió el hogar. Con OpenAI se envía `store: false`.

   `SUPABASE_SERVICE_ROLE_KEY` salta RLS: nunca le pongas el prefijo `NEXT_PUBLIC_` y no la uses fuera de
   `src/app/api/avisos`. Si no quieres avisos programados, no la agregues: el resto de la app no la necesita.
   **Content Security Policy:** sale primero como `Content-Security-Policy-Report-Only`: el navegador no bloquea
   nada, solo avisa en la consola (DevTools → Console, mensajes «[Report Only]»). Usa la app unos días (ingreso con
   captcha y Google, 2FA, comprobantes, importar) y, si no aparece ningún aviso, agrega `CSP_MODO=activa` y
   redespliega. Si cambian los orígenes (otro proveedor de captcha, imágenes externas), ajústala en `next.config.ts`.
3. Despliega. Si cambia la URL (dominio propio), actualiza `NEXT_PUBLIC_SITE_URL`, las URLs de Supabase, el dominio
   del widget de Turnstile y los orígenes de Google.

### 2.1 Cobro de los planes (Wompi)

También se conecta sin variables desde la consola: **Integraciones → Pagos · Wompi** (cifra los secretos y prueba la
conexión). Lo mismo para Resend, WhatsApp, Anthropic y OpenAI. Las variables de entorno siguen funcionando como respaldo.


1. Crea la cuenta de comercio en <https://comercios.wompi.co> (necesita RUT o razón social).
2. **Desarrolladores → Llaves del API**: copia la llave pública, el secreto de integridad y el secreto de eventos. En
   el sandbox empiezan por `pub_test_`, `test_integrity_` y `test_events_`. Agrégalas en Vercel como
   `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET` y `WOMPI_EVENTS_SECRET` (solo servidor, sin `NEXT_PUBLIC_`).
3. **Desarrolladores → URL de eventos**: `https://tu-dominio/api/pagos/wompi`. Es lo único que da por pagado un plan.
4. Prueba en sandbox con las tarjetas de prueba de Wompi: el plan pasa a Familia en segundos y llega el correo «Recibimos
   tu pago». En la consola, **Suscripciones y cobros** avisa si Wompi está en modo pruebas.
5. El cron `/api/cobros` (7:15 a. m.) renueva, avisa la mora y baja a Gratis al día 14. Usa `CRON_SECRET` y
   `SUPABASE_SERVICE_ROLE_KEY`, como `/api/avisos`.
6. Factura electrónica: falta elegir el proveedor (Alegra, Factus u otro con API). Mientras tanto los cobros quedan
   con factura «Pendiente» en la consola.

### 2.2 Monitores y página de estado (Better Stack)

Configurado el 2026-11-12. Página pública: <https://status.myhousecol.co> (también `my-house.betteruptime.com`), equipo
`t633643` de Better Stack. La consola la enlaza en **Sistema** con `ESTADO_URL` (Production y Preview en Vercel; como
toda variable, aplica desde el siguiente despliegue).

**Monitores** (tipo *status*: caído si no responde 2xx; cada 3 min desde us/eu/as/au, 15 s de límite, 60 s de
confirmación, alerta por correo):

| Monitor | URL | Estado |
| --- | --- | --- |
| My House · App | `/api/salud/app` | activo |
| My House · Base de datos | `/api/salud/base` | activo |
| My House · Inicio de sesión | `/api/salud/auth` | activo |
| My House · Archivos | `/api/salud/archivos` | activo |
| My House · Correo | `/api/salud/correo` | activo |
| My House · Asistente IA | `/api/salud/ia` | activo |
| My House · Pagos | `/api/salud/pagos` | **pausado**: responde 503 mientras Wompi no esté conectado |
| my-house-woad.vercel.app/ingresar | `/ingresar` | activo (repite a App; candidato a borrar) |

No hay monitor para `/api/salud` (resumen): repite a los demás y hoy responde 503 por Pagos.

**Página de estado**: sección *Aplicación* (App, Inicio de sesión, Base de datos) y *Servicios* (Archivos, Correo,
Asistente IA), con barra de disponibilidad diaria, zona horaria Bogotá, tema claro y contacto `/ayuda`. Los nombres
públicos van sin el prefijo «My House ·». El porcentaje de disponibilidad arranca bajo porque los 90 días de historia
previos a la creación cuentan como «sin monitorear».

**Al conectar Wompi**: confirmar que `/api/salud/pagos` responde 200, reanudar su monitor y agregarlo a *Servicios*.

**Límites del plan gratuito**: ~10 monitores (se usan 8); no deja activar la suscripción de visitantes ni ocultar la
página de buscadores (la página solo muestra estados, ningún dato de hogares). Better Stack no permite crear una
página de estado por API/MCP: se crea en el panel y luego se configura.

**Pendiente — monitorear funciones** (movimientos, registro, soporte, importación, cobros). Dos opciones:
1. *Recomendada*: chequeos por función en `/api/salud/<funcion>`, de solo lectura, que prueban lo que la pantalla
   necesita: movimientos (lectura de `transactions` y las RPC del registro rápido), registro (Auth acepta registros,
   captcha configurado, existe `crear_hogar`), soporte (tabla de tickets y `crear_ticket`, correo conectado para avisar
   respuestas). Un monitor por función y una sección *Funciones* en la página. Barato y sin escribir datos.
2. Pruebas de punta a punta con un usuario de prueba (monitores Playwright de Better Stack: entrar, registrar y borrar
   un movimiento, abrir un ticket). Es lo más fiel, pero es de pago, exige un hogar de prueba excluido de métricas y
   cobros, y escribe en producción cada pocos minutos.
Con más de 2 funciones nuevas hay que borrar el monitor de `/ingresar` o subir de plan.

### 2.3 Archivos en Cloudflare R2

Los comprobantes, extractos y soportes van a un bucket de Cloudflare R2 (sin R2 conectado se usa Supabase Storage,
con 1 GB en el plan gratuito). El navegador sube directo al bucket con URLs firmadas: el servidor no carga archivos.

1. En <https://dash.cloudflare.com> → **R2 Object Storage** → **Create bucket** (por ejemplo `my-house-soportes`),
   ubicación automática o *North America East* (cerca de Vercel `iad1`). **Sin** acceso público ni dominio público.
2. **R2 → Manage API tokens → Create API token**: permiso **Admin Read & Write**, limitado a ese bucket. Copia el
   *Access Key ID* y el *Secret Access Key* (solo se ven una vez) y el *Account ID*.
3. Consola → **Integraciones → Archivos · Cloudflare R2**: pega los datos y conecta. Se prueba el bucket y se le pone
   el CORS (PUT/GET/HEAD desde `NEXT_PUBLIC_SITE_URL`). Si el token no tiene permiso de admin, ponlo a mano en el bucket
   → *Settings → CORS policy*. Desde ese momento las subidas nuevas van a R2.
4. Pasa lo que ya estaba en Supabase (con las variables `R2_*` en `.env.produccion.local` o el entorno):
   `node scripts/migrar-soportes-r2.mjs` y, cuando revises que los soportes se ven en Renta DIAN, otra vez con
   `--borrar`. Es idempotente.

**Videos de la Academia:** van en otro bucket privado, en la carpeta `academia/` (`nombre.mp4` y su portada
`nombre.jpg`), con las variables `ACADEMIA_R2_*` en Vercel. En Consola → Academia, el campo Video de la lección lleva
`academia/nombre.mp4`: se ve dentro de la lección con una URL firmada de 6 horas.

Costo de R2: 10 GB y las descargas gratis; luego unos US$0,015 por GB al mes.

### 2.4 Dos dominios: landing y app (decisión 60)

`myhousecol.co` muestra la landing (para buscadores y pauta) y la app vive en `app.myhousecol.co`. Es el mismo
proyecto de Vercel: el proxy decide por el dominio.

1. **Vercel → Settings → Domains**: agrega `app.myhousecol.co` (en el DNS, un `CNAME app → cname.vercel-dns.com`).
   `myhousecol.co` y `www.myhousecol.co` quedan en el proyecto **sin** redirección de Vercel (el proxy manda `www`
   al apex y conserva la sesión de quienes tenían la app instalada en `www`).
2. **Variables (Production)**: `NEXT_PUBLIC_SITE_URL=https://app.myhousecol.co` y
   `NEXT_PUBLIC_SITIO_URL=https://myhousecol.co`. Son `NEXT_PUBLIC`: aplican desde el siguiente build.
3. **Supabase → Authentication → URL Configuration**: *Site URL* `https://app.myhousecol.co`; en *Redirect URLs*
   `https://app.myhousecol.co/**` (deja las de `www` unos días, por los correos que ya salieron).
4. **Turnstile**: agrega `app.myhousecol.co` a los dominios del widget si no lo cubre `myhousecol.co`.
5. **Google** (si está activo): *Authorized JavaScript origins* `https://app.myhousecol.co`.
6. **R2**: Consola → Integraciones → Archivos → volver a conectar (pone el CORS para el dominio nuevo).
7. **Wompi**: la URL de eventos puede quedar en `www`/apex (las `/api` responden en cualquier dominio); lo limpio es
   `https://app.myhousecol.co/api/pagos/wompi`.
8. **Better Stack**: los monitores siguen respondiendo; cámbialos a `app.myhousecol.co` cuando quieras.

Las cookies de sesión son por dominio: cada persona vuelve a entrar una vez. Quien instaló la app desde `www` la
abre y llega a la app (tiene sesión), pero conviene reinstalarla desde `app.myhousecol.co`.

## 3. Primer uso

**Consola del equipo (`/consola`).** Para entrar tú primero, crea tu cuenta en `/registro` y dale el rol de superadmin
desde tu computador (la llave `service_role` no sale de ahí):

```bash
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<llave service_role> \
  node scripts/crear-superadmin.mjs tu@correo.com "Tu nombre"
```

Luego abre `https://tu-dominio/consola`: te pide activar la verificación en dos pasos (obligatoria para el equipo).
Al resto del equipo lo invitas desde **Equipo y permisos**.

1. Abre la URL en el celular, crea tu cuenta (confirma el correo) y luego el hogar.
2. **Configuración → Seguridad:** activa la verificación en dos pasos.
3. **Configuración → Miembros:** invita a tu pareja y comparte el enlace por WhatsApp.
4. Crea las cuentas (con su titular), revisa las categorías y agrega los gastos recurrentes.
5. Instala la app: en Android, Chrome ofrece «Instalar app»; en iPhone, Safari → Compartir → «Agregar a
   inicio».
6. Prueba una vez «¿Olvidaste tu contraseña?» y «Con código al correo» para confirmar que el correo llega (y que
   no cae en spam). En **Recordatorios** activa, si quieres, el resumen de los lunes.

## 4. Después

- **Nuevas migraciones:** `npx supabase db push` (nunca edites una migración ya aplicada; crea otra con
  `npx supabase migration new <nombre>`).
- **UVT de un año nuevo:** consola → **Parámetros DIAN** → «Cargar o editar un año» y luego «Publicar» (los hogares
  solo ven lo publicado). El calendario de vencimientos se pega ahí mismo cuando la DIAN lo publique.
- **Precios de la IA:** consola → **IA y automatizaciones**: carga el precio por millón de tokens de cada modelo para
  ver el costo del mes y, si quieres, un tope de gasto que pause las lecturas al alcanzarlo.
- **Mantenimiento:** `MANTENIMIENTO=1` en Vercel y volver a desplegar; quitarla para salir. Feature flags: consola →
  **Sistema**.
- **Solicitudes de datos (Ley 1581):** llegan desde Ayuda o al correo de datos; se atienden en consola → **Privacidad y
  auditoría**. La supresión borra archivos y la cuenta de Auth: requiere `SUPABASE_SERVICE_ROLE_KEY` en el servidor.
- **Respaldo:** el plan gratuito de Supabase no tiene copias diarias descargables. Para datos de una familia,
  un `npx supabase db dump --data-only > respaldo.sql` mensual guardado fuera de la nube es suficiente.
