@AGENTS.md

# My House — finanzas familiares

WebApp (PWA) para que un hogar registre ingresos y gastos, conozca su costo de vida, y llegue a la
declaración de renta con todo ordenado. MVP para una familia; arquitectura multi-tenant (SaaS) desde el día uno.

**Fase actual: SaaS** (rama `feat/saas`). Abrir la app a muchas familias y contadores, con planes, cobro y una consola
para el equipo de My House. Objetivo, pantallas, arquitectura y fases S0–S8 en `docs/ROADMAP-SAAS.md` (diseños:
sección Admin SaaS del lienzo «My House — Pantallas webapp», `project/Admin*.dc.html`).

- Interfaz en español, locale `es-CO`, moneda COP, miles con punto (`$ 1.234.567`). Zona horaria `America/Bogota`.
- Jurisdicción tributaria inicial: Colombia (DIAN). El módulo tributario es intercambiable por país (`src/lib/impuestos`).

## Stack
- Next.js 16 (App Router, `cacheComponents: true`) + React 19 + TypeScript estricto + Tailwind v4.
- Supabase: Postgres, Auth (email + TOTP), Storage (bucket `soportes`). Cliente: `@supabase/ssr`.
- Validación `zod`. CSV con `papaparse` (en el navegador). Pruebas con Vitest.

## Comandos
| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run check` | lint + typecheck + pruebas unitarias (correr antes de cada commit) |
| `npm test` | Pruebas unitarias (`src/**/*.test.ts`) |
| `npm run test:rls` | Pruebas de aislamiento contra Supabase local (`tests/rls`). Requiere `npm run db:start` y `.env.local` |
| `npm run db:start` / `db:stop` | Supabase local (Docker), sin Studio/realtime/logs para ahorrar disco |
| `npm run db:reset` | Recrea la BD local aplicando migraciones + `supabase/seed.sql` |
| `npm run db:types` | Regenera `src/lib/supabase/database.types.ts` |
| `npx supabase migration new <nombre>` | Nueva migración versionada |

## Estructura
- `supabase/migrations/` — esquema versionado. Nunca editar una migración ya aplicada en la nube: crear otra.
- `src/app/(auth)` pantallas públicas; `src/app/(app)` pantallas autenticadas; `src/app/onboarding` crear hogar.
- `src/lib/dinero` formateo/parseo COP · `src/lib/finanzas` costo de vida y número mínimo ·
  `src/lib/importacion` CSV y duplicados · `src/lib/impuestos` jurisdicciones (`co/`) ·
  `src/lib/ingesta` punto único para crear movimientos (manual, CSV, recurrente; luego OCR/WhatsApp/banco) ·
  `src/lib/ia` lectura con IA (Claude u OpenAI) · `src/lib/hogar` configuración y personas a cargo ·
  `src/lib/cola` registros sin conexión · `src/lib/correo` diseño y envío de correos · `src/lib/avisos` avisos
  programados por correo.
- Pruebas unitarias junto al código (`*.test.ts`); pruebas RLS en `tests/rls`.

## Convenciones
- **Dinero**: `bigint` en BD, pesos enteros, `monto > 0`; el signo lo da `tipo`. En TS se maneja como `number` entero
  (seguro hasta 9e15). Nunca `float` para montos ni divisiones sin redondear con `Math.round`.
- **Multi-tenant**: toda tabla de negocio tiene `household_id` + RLS. Las referencias entre tablas usan FK compuesta
  `(id, household_id)` para que no se pueda apuntar a filas de otro hogar.
- Helpers RLS en schema `private`: `private.mis_hogares()`, `private.tiene_rol(h, roles)`.
- Roles: `admin` (todo, gestiona miembros), `editor` (escribe datos), `contador` (solo lectura).
- Lectura de sesión (`cookies()`) siempre detrás de `<Suspense>` (exigencia de Cache Components).
- Datos financieros no se cachean con `use cache`: frescura > velocidad.
- Código y nombres de dominio en español (tablas del modelo en inglés porque así se definieron); commits en español.
- Topes tributarios se guardan en UVT; los pesos se calculan (`uvt × tope`), nunca se guardan fijos.

## Decisiones (lo no especificado, elegido por simplicidad)
1. Montos `bigint` en pesos. Monedas con centavos (SaaS) se guardarían en unidades mínimas.
2. Semáforo DIAN **por persona** (miembro adulto), porque los topes son por persona natural. Atribución:
   `transactions.member_id`, o el titular de la cuenta (`accounts.titular_member_id`).
3. Campos extra al modelo: `members.user_id` nullable (dependientes sin acceso); `categories.clase` (gasto/ingreso),
   `excluir_de_costo_vida`; `transactions.cuenta_destino_id/estado/origen/import_hash/import_batch_id`;
   `attachments.household_id`; `recurring_rules.account_id/fecha_inicio/ocurrencias/activa`;
   tablas `invitations` e `import_batches`; `households.config` (`cuota_imprevistos_pct`, por defecto 10).
4. Invitación: enlace copiable y, si hay por dónde enviar, también por correo (ver 30).
5. Contador = solo lectura.
6. 2FA TOTP opcional por usuario; si está activa se exige AAL2 en cada ingreso.
7. Recurrentes: pg_cron diario genera movimientos `programado` hasta 7 días adelante; el usuario los confirma.
   Fecha n = `fecha_inicio + n·periodo` (evita que el día 31 se corra). Quincenal = cada 15 días.
   La programación arranca en la primera ocurrencia desde hoy (no se crean pagos pasados). Al editar, pausar o
   reactivar una regla se borran sus programados futuros y se regeneran. `src/lib/recurrentes` replica en TS la
   fecha del SQL; `tests/rls/recurrentes.test.ts` verifica que coincidan.
   Cuidado con Cache Components: en una página, llamar `obtenerContexto()` antes de `hoy()`.
8. `tax_tags.renglon_formulario` vacío hasta validarlo contra el formulario 210 del año.
9. Pago de tarjeta = transferencia banco → tarjeta; el gasto cuenta cuando se compra (cómo se reconoce: ver 58).
10. Patrimonio bruto del semáforo = saldos de cuentas del titular (no incluye inmuebles/vehículos: limitación conocida).
    Semáforo: verde < 70 %, amarillo 70–99 %, rojo ≥ 100 % del tope; el porcentaje se trunca. Consignaciones =
    ingresos a cuentas banco + transferencias recibidas en banco (puede sobrestimar; es lo prudente).
    Módulo por país: `src/lib/impuestos/tipos.ts` (contrato), `registro.ts` (países), `co/` (Colombia).
    Para agregar un país: implementar `JurisdiccionTributaria`, registrarlo y sembrar `tax_params`/`tax_tags`.
11. Costo de vida y número mínimo (`resumirMes`, cálculo puro en `src/lib/finanzas`), por categoría raíz y sin las
    categorías `excluir_de_costo_vida`. En el mes en curso se usa el **plan** (`armarPlan` en `src/lib/presupuesto`,
    cargado con `cargarPlan`): presupuesto = equivalente mensual de los pagos fijos activos + gasto variable presupuestado.
    Antes se medía solo con movimientos y los pagos fijos aún no programados (se programan 7 días antes) no contaban.
    - Costo de vida = Σ max(presupuesto, confirmado + programado). Meses cerrados: lo gastado. Lo sin categoría cuenta
      como variable no esencial. Costo por persona divide entre todos los miembros (con dependientes).
    - Fijos = max(pagos fijos del plan, lo gastado si la categoría es de tipo fijo); variables = el resto.
    - Número mínimo = Σ categorías esenciales max(presupuesto, promedio de los 3 últimos meses cerrados con gastos
      categorizados —si no hay, el mes actual—, fijos) + cuota de imprevistos (% sobre esa suma).
    - Ingresos esperados = max(confirmados + programados, ingresos fijos del plan); ahorro proyectado = ingresos
      esperados − costo de vida. Pagos pendientes = programados + ocurrencias del mes que aún no se programan.
12. Next 16 con `cacheComponents` activo (será obligatorio en la próxima versión mayor).
13. `@types/node@24` (coincide con Node 24 y lo exige Vitest 5).
14. Cada usuario opera un hogar a la vez: el elegido en `hogar_activo` (selector de S5; aparece con más de un
    hogar) o, si nunca eligió, el primero al que entró. Cambiarlo llama `elegir_hogar` + `auth.refreshSession()`.
15. Velocidad: el JWT trae el hogar, el miembro y el rol (`public.custom_access_token_hook`, activado en
    `config.toml` y en el panel de Supabase Cloud). `obtenerContexto()` los lee con `getClaims()` (verificación local
    con la llave pública, sin red) y solo consulta la base si el token no los trae. Tras crear hogar, aceptar
    invitación o editar hogar/rol propio se llama `auth.refreshSession()`. Vercel en `iad1`, junto a Supabase (`us-east-1`).
    `crearClienteServidor()` llama `await connection()`: todo lo que toca Supabase se renderiza por request
    (supabase-js usa `Date.now()` y Cache Components lo rechaza en prerender).
    Navegación: `staleTimes.dynamic: 30` reutiliza en el navegador lo visitado hace < 30 s. Toda acción que guarda
    debe llamar `revalidatePath` (vacía esa caché).
    **Las páginas no llevan `<Suspense>` propio**: el único está en `(app)/layout.tsx` (cubre la carga directa). Al
    navegar, React deja la pantalla anterior hasta que la nueva llega (~80–200 ms) con una barra fina
    (`useLinkStatus` en `navegacion.tsx`). Con esqueleto por página React lo retiene ≥ 300 ms aunque los datos
    lleguen en 40 ms (medido: 315 → ~100 ms). Por eso `instantInsights.validationLevel: "manual-warning"`.
    `src/components/marca.tsx` es componente de cliente: si los SVG se arman en el servidor, sus trazos (~150 KB)
    viajan en los datos de cada pantalla.
    Desarrollo: `next dev` en el disco G: (HDD) es 5–10× más lento que producción; para sentir la velocidad real,
    `npm run build && npm start`.
16. Autoría (`created_by`, `creada_por`) la fija un trigger con `auth.uid()`; el cliente no puede falsearla.
    `npm audit` en CI solo para producción: el tooling de ESLint arrastra `minimatch` <11 sin arreglo compatible.
17. Sesión y 2FA se chequean en `src/proxy.ts` (optimista, leyendo el JWT; ver 29); la autorización real es RLS.
    `obtenerContexto()` (`src/lib/sesion.ts`) es la capa de acceso: usuario + miembro + hogar por request.
18. PWA sin librerías: `src/app/manifest.ts` + `public/sw.js` escrito a mano. El SW no guarda páginas ni datos
    (información financiera); solo estáticos con hash y la página `/sin-conexion`. Solo se registra en producción.
    Íconos: `node scripts/generar-iconos.mjs` (usa `sharp`, que ya trae Next).
19. Cuentas y categorías con movimientos no se borran: se archivan (borrar una cuenta borraría su historia en
    cascada). En tarjetas, el "saldo inicial" se captura como deuda y se guarda negativo.
20. Importación CSV: se parsea en el navegador (UTF-8, o Windows-1252 si hay caracteres dañados), se detecta
    el encabezado y se recuerda el mapeo por cuenta. Huella = sha256(cuenta|fecha|tipo|monto|descripción
    normalizada|n-ésima repetición en el archivo), recalculada en el servidor. Lo ya registrado se une en vez de
    duplicarse (ver 57). Lo importado puede quedar sin
    categoría; se sugiere la de comercios ya categorizados. Deshacer = borrar el lote (cascada), sin perder lo que
    concilió otro extracto (ver 59).
    Extractos de ejemplo: `node scripts/generar-extractos.mjs` → `docs/ejemplos/`.
21. Diseño visual: sistema "My House" (lienzo de pantallas en claude.ai). Tokens en `src/app/globals.css` (`@theme`:
    `monte`, `teja`, `arena`, `pagina`, `elevada`, `tinta`, `cuerpo`, `tenue`, `ok/alerta/error` + `-fondo`/`-tinta`),
    fuente Figtree, solo modo claro. Íconos y logo en `src/components/marca.tsx` (datos generados en `marca-datos.ts`;
    el ícono de categoría sale de `src/lib/categorias/iconos.ts`). Tamaños: celular < 768 (barra inferior + botón
    flotante), laptop ≥ 1024 (barra lateral colapsada), escritorio ≥ 1440 (`xl`, barra lateral completa).
    Los componentes de `src/components/ui` ya traen los estilos: no usar colores de Tailwind (`zinc`, `teal`…).
    Cuidado: dos utilidades de la misma propiedad en un elemento (p. ej. `hidden` + `inline-flex` de `clasesBoton`)
    no se resuelven por orden; envolver en un `<span className="hidden lg:contents">` o usar `!`.
    **Sensación nativa en celular** (2026-12-27): campos a 16 px en < 768 (regla fuera de capas en `globals.css`; con
    menos, iPhone hace zoom al tocarlos); barra de estado `default` + `themeColor` del color de la página (con
    `black-translucent` el título quedaba bajo la hora); sin destello al tocar (`tap-highlight`, `touch-action`);
    botones chicos con `.zona-toque` (~44 px invisibles); título grande que, al bajar, deja una barra compacta arriba
    (`TituloGrande` en `Titulo`); barra inferior translúcida con la marca solo detrás del ícono. Un `backdrop-filter`
    va en una capa de fondo aparte: en el contenedor cambiaría la referencia de lo `fixed` de adentro (la línea de
    carga). Listas en celular agrupadas por día en una tarjeta con divisores; el chip «Pagado» no se muestra.
22. Módulos (migración `modulos`): presupuesto = pagos fijos de la categoría + gasto variable (`budgets_goals` tipo
    `presupuesto`, en la interfaz «Gasto variable», se repite cada mes). Los pagos fijos se crean en Pagos → Pagos
    fijos (`FormularioRegla`); el onboarding admite hasta 10 pagos extra con categoría; pronóstico de cierre = max(real + programado, fijos) + ritmo del gasto variable
    (`src/lib/presupuesto`). Deudas (`debts`): pagado = `pagado_inicial` + movimientos con `debt_id`; un abono es un
    gasto en Deudas. Metas (`budgets_goals` tipo `meta`): ahorrado = `ahorrado_inicial` + movimientos con `goal_id`
    (gasto en «Ahorro e inversión», fuera del costo de vida). Recordatorios guardan fechas y canales; el correo ya se
    envía (ver 30); WhatsApp y notificación quedan guardados hasta que se conecten esos servicios.
23. IA (`src/lib/ia`, salida estructurada con Zod): el asistente de comprobantes lee fotos, PDF o texto;
    `src/lib/comprobantes` decide (registrar, revisar o descartar; confianza mínima 70; reglas aprendidas por comercio
    en `merchant_rules`). Duplicado = mismo tipo y monto a ±2 días: se adjunta como soporte en lugar de crear otro
    movimiento. Los extractos en PDF se convierten en filas (fecha, descripción, valor) que el importador trata como
    CSV. Las fotos se comprimen a 1600 px en el navegador antes de subirlas.
    **Chat en vivo** (2026-12-27, `/comprobantes` = «Asistente»): el navegador sube los archivos y llama
    `POST /api/asistente` (`atenderMensaje` en `comprobantes/atender.ts`, compartido con Registrar → «Foto o PDF»), que
    responde una línea JSON por evento (`EventoAsistente`: inicio, paso de cada comprobante, cada uno apenas queda listo y
    la respuesta). No es acción de servidor: Next las ejecuta de a una y no transmiten. La ruta revisa `Origin` (CSRF).
    Cada lectura tiene tope de `SEGUNDOS_LECTURA` (60) y se corta si la persona cancela (`senal` hasta el SDK); el archivo
    queda en el recibo para «Volver a leer» (`reintentarComprobante`). Siempre se guarda una respuesta del asistente,
    también si falla. El texto de la respuesta es corto (`textoRespuesta`): el detalle va en la tarjeta. Al revisar,
    `ResolverRapido` pregunta solo lo que falta.
    **Lo que falta lo pregunta la app, no el modelo** (`src/lib/comprobantes/faltantes.ts`, puro): el modelo lee una vez;
    si el JSON trae vacío el total, la fecha, el comercio («No especificado», «Pago»… cuentan como vacío:
    `comercioVacio`) o la categoría, `decidir` lo deja por revisar con la pregunta de la app (`preguntaDe`) y el chat la
    hace una a una (lugar → total → fecha → categoría con chips), sin otra llamada a la IA. La pregunta del modelo solo
    se usa si todo está pero la confianza es baja. El lugar escrito llega a `resolverComprobante` (`comercio`).
    **Proveedores**: Anthropic (`anthropic.ts`, streaming + `fallbacks: "default"`, `effort: low` solo en Opus/Sonnet)
    y OpenAI (`openai.ts`, Responses API, `zodTextFormat` estricto, `store: false`). Mismo contrato
    (`pedirEstructurado`), mismos esquemas y textos (`esquemas.ts`). Llaves solo en el servidor (`ANTHROPIC_API_KEY`,
    `OPENAI_API_KEY`); sin ninguna la app avisa y lo demás funciona. El hogar elige proveedor y modelo (texto libre
    con sugerencias) en `households.config.ia`; `resolverIa` (`proveedores.ts`): elección del hogar si su proveedor
    tiene llave → `IA_PROVEEDOR` → el primero con llave; modelo: el del hogar → `*_MODEL` → por defecto
    (`claude-opus-5-5`, `gpt-6.1-sol`). Errores de API se traducen en `explicarError` (llave, modelo inexistente…).
    Pruebas de adaptadores con los SDK reales contra un servidor falso local (`OPENAI_BASE_URL`/`ANTHROPIC_BASE_URL`).
24. Datos de prueba: `node scripts/sembrar-demo.mjs` crea el hogar de demostración (andres@ y camila@myhouse.test,
    clave de las pruebas RLS) con 12 meses de movimientos y dos personas a cargo. Solo contra Supabase local.
25. Contexto del hogar: `households.config` se lee con `leerConfigHogar` y se escribe con `fusionarConfigHogar` (nunca
    reemplazar el jsonb entero: borraría la configuración de otra pantalla). `config.contexto` (texto libre, ≤ 600)
    y las personas a cargo (`members` con `parentesco`, `fecha_nacimiento`, `a_cargo_de`, `nota`,
    `dependiente_dian`) se resumen con `describirHogar` en el texto de sistema del asistente.
    DIAN: la jurisdicción expone `dependientes` (opcional): orientación por parentesco/edad (art. 387 E.T.) y topes de
    la deducción desde `tax_params.deducciones` en UVT (10 % hasta 384 UVT/año; 72 UVT adicionales por dependiente,
    máx. 4). Es orientativo: no se resta de nada ni cambia el semáforo.
26. Registro sin conexión: si no hay red al guardar en `/rapido`, el registro queda en `localStorage`
    (`src/lib/cola`, máx. 50) y `ColaSinConexion` (en el layout) lo envía con `registrarRapido` al volver la señal o al
    abrir la app. Lo que el servidor rechaza queda visible para descartarlo. Solo funciona con la pantalla ya abierta:
    el SW no guarda páginas. Sin duplicados: cada registro lleva `clave` (UUID de `nuevaClave`, que funciona también
    por http en la red local) que se guarda en `transactions.client_id` con `unique (household_id, client_id)`; si la
    respuesta se perdió y la cola lo reenvía, el choque se responde como «guardado».
27. Trato: toda la interfaz tutea («tú»), como el diseño.
28. Acciones de servidor: además de RLS, cada acción que escribe revisa `puedeEditar`/`esAdmin` y devuelve un mensaje
    (RLS sin permiso actualiza 0 filas sin error, y la acción reportaría éxito). Parámetros de URL que van a filtros
    de PostgREST (`or(...)`) se validan como UUID antes.
    Toda acción devuelve `Estado` (nunca `return;` mudo): permiso primero (`SOLO_LECTURA`/`SOLO_ADMIN`, sin tocar la
    base), id con `idDe(datos)` y `.select("id")` en el mismo `update`/`delete` para detectar 0 filas (`NO_ENCONTRADO`),
    todo en `src/lib/acciones.ts`. Los botones sueltos de las páginas de servidor (archivar, pausar, confirmar…) usan
    `FormularioAccion` (`src/components/ui/formulario-accion.tsx`): `useActionState` y el error junto al botón.
    Presupuesto: `guardar_presupuesto(p_hogar, p_items)` (RPC `security invoker`, todo o nada; el upsert de supabase-js
    no sirve con el índice parcial). El formulario solo envía las categorías que cambiaron.
    Cupo de IA: `reservar_uso_ia` (security definer, candado por hogar) antes de llamar al modelo, en paralelo con la
    preparación: 30 lecturas por persona y hora, 150 por hogar y día (topes en el SQL); `ia_usos` sin políticas de
    escritura para que nadie recargue su cupo.
29. Contraseñas: `CampoContrasena` (`src/components/ui`) con botón para verla (se oculta al enviar, para que el navegador
    ofrezca guardarla), aviso de Bloq Mayús y medidor orientativo (`src/lib/contrasena`); el valor vive en el componente
    porque React vacía los campos no controlados tras cada acción. Recuperación: `/recuperar` → correo de Supabase →
    `/auth/confirmar` → `/nueva-contrasena` (responde igual exista o no la cuenta). No se pide la contraseña actual si el
    JWT trae `amr` `recovery` u `otp` de hace < 1 h (`verificoCorreoHacePoco`: ya demostró que controla el correo); si
    no, se compara en la base con `verificar_contrasena_actual` (RPC, pausa 1 s al fallar; no abre otra sesión ni pasa
    por el captcha). Al cambiarla, casilla marcada «cerrar sesión en mis otros dispositivos» (`signOut({scope:"others"})`).
    Una acción envuelta en una función propia de `useActionState` no puede hacer `redirect()`: la navegación queda
    pendiente para siempre; ahí navega el cliente.
    Ingreso: contraseña, código de 6 dígitos al correo (`signInWithOtp` con `shouldCreateUser: false` + `verifyOtp`; la
    plantilla *magic link* muestra `{{ .Token }}`) o Google (botón solo con `NEXT_PUBLIC_GOOGLE_ACTIVO=1`). Tras abrir
    sesión, la acción manda a `/mfa` si hace falta (`destinoTrasIngreso`): la redirección de una acción se renderiza en
    la misma petición sin pasar por el proxy, y antes mostraba la primera pantalla sin el código.
    2FA en el proxy: el JWT trae `mfa_activa` y `aal`; solo los tokens viejos (sin el claim) consultan a Auth.
    Captcha: Cloudflare Turnstile (`src/components/ui/captcha.tsx`), token en el campo `captcha`, se reinicia tras cada
    intento. Apagado en local (`config.toml`); en la nube se activan juntos Supabase (secreta) y
    `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Probado con las llaves de prueba de Cloudflare.
    Correos: plantillas en español en `supabase/templates/` (también se pegan en el panel de la nube); SMTP propio
    (Resend) solo en la nube. Pasos en `docs/DESPLIEGUE.md` §1.1–1.4.
    Subidas: `src/proxy.ts` pasa por todas las rutas y Next solo copia `proxyClientMaxBodySize` (10 MB por defecto) del
    cuerpo: debe ser ≥ `serverActions.bodySizeLimit` (30 MB), o la acción falla con "Unexpected end of form".
30. Correos (diseño «Email» del lienzo «My House — Pantallas webapp» en claude.ai): `src/lib/correo/plantilla.ts` arma
    HTML para clientes de correo (tablas y estilos en línea: Gmail/Outlook ignoran flex y grid; media query para
    celular) + texto plano + vista previa oculta. Logo e íconos en PNG (los clientes bloquean SVG) en
    `public/correo/`, generados con `node scripts/generar-imagenes-correo.mjs`. `correos.ts` tiene un constructor
    por tipo (código, restablecer, registro, cambio de correo, contraseña cambiada, bienvenida, invitación, contador,
    nuevo inicio de sesión, recordatorio, vencido, resumen, DIAN, reporte). Vista previa: `/dev/correos` (en
    producción 404 salvo `VISTA_CORREOS=1`).
    **Supabase** envía los de acceso (en la nube se suben con `node scripts/subir-correos-supabase.mjs`: plantillas,
    asuntos, vigencia y SMTP Resend; token en `.env.produccion.local`): `supabase/templates/*.html` se GENERAN desde `src/lib/correo/supabase.ts` con
    variables de Go como texto crudo (`crudo("{{ .Token }}")`); `plantillas-supabase.test.ts` falla si se
    desincronizan (regenerar con `ACTUALIZAR_CORREOS=1 npx vitest run src/lib/correo`). Vigencia 30 min
    (`otp_expiry = 1800` = `MINUTOS_OTP`). Saludo con `{{ .Data.nombre }}`; el código se parte con `slice`.
    **La app** envía el resto con `enviarCorreo` (`enviar.ts`): Resend si hay `RESEND_API_KEY`; si la base es local,
    Mailpit (`/api/v1/send`); si no, no envía. Nunca rompe la acción que lo pidió.
    Disparadores: bienvenida al terminar el paso 2 del onboarding («Omitir» también pasa por la acción; una sola vez:
    `config.correo.bienvenida_enviada`; número mínimo = fijos + cuota de imprevistos); invitación y contador al
    invitar; «¿Fuiste tú?» al entrar desde un navegador sin la cookie `mh_dispositivo` (httpOnly, huellas de hasta 5
    usuarios; no avisa a cuentas de < 15 min ni al abrir el enlace de recuperación).
    Programados (`/api/avisos`, Vercel Cron diario 12:00 UTC = 7:00 Bogotá, `Authorization: Bearer CRON_SECRET`,
    llave service_role solo ahí): `planificarAvisos` (puro, `src/lib/avisos`) decide recordatorios con canal correo
    (en los días de anticipación elegidos), pagos programados vencidos ayer (si la regla tiene `recordar`), resumen de
    los lunes (si el admin lo activó en Recordatorios: `config.correo.resumen_semanal`) y Renta DIAN (una vez por
    persona y año al alcanzar un tope; usa `cargarSemaforo`). Destinatarios: admin y editor (no contador).
    `avisos_enviados` (RLS sin políticas) guarda la clave de cada aviso: se reserva antes de enviar y se libera si no
    salió ninguno. `?hoy=` simula la fecha fuera de producción o con `AVISOS_SIMULAR_FECHA=1`.
    Escala: hogares por páginas (`?desde=` cursor por id, 100 por página), reserva de todas las claves en un `upsert`
    con `ignoreDuplicates`, envío a `AVISOS_CORREOS_POR_SEGUNDO` (2), correos de Auth con `correos_de_usuarios`
    (solo service_role) en vez de `listUsers`. Con poco tiempo restante libera lo no enviado y se vuelve a llamar con
    `after()` (máx. 30 vueltas); es idempotente. El secreto se compara con `timingSafeEqual`.
    El reporte para el contador ya se envía (Renta DIAN → «Enviar el reporte al contador», `enviarReporte`). Falta:
    WhatsApp/notificaciones.
31. Seguridad web (docs/mejoras.md): CSP fija en `next.config.ts` **sin nonce** (rompería el prerender parcial), en
    `Report-Only` hasta poner `CSP_MODO=activa`. `robots.ts` + `metadata.robots` noindex (app privada; la landing del dominio
    principal sí se indexa, ver 60). `global-error.tsx` con estilos en línea, sin `PaginaEstado` ni `marca.tsx`.
    `papaparse` se carga con `import()` al acercarse al selector de archivo (`/importar` pesa ~19 KB menos).
    `globals.css` excluye `.claude/` de Tailwind (`@source not`): un enlace a skills fuera del proyecto rompía el build.
32. JS del navegador (skill `vercel-react-best-practices`, docs/MEJORAS.md 11–15): un componente `"use client"` solo
    importa de `src/lib` módulos livianos. Constantes que conviven con zod/supabase se separan (`src/lib/hogar/constantes.ts`);
    si no, el navegador descarga la librería entera (zod ~107 KB, supabase-js ~260 KB). El 2FA (`/mfa`,
    Seguridad) usa acciones de servidor, no `crearClienteNavegador`. Consultas independientes de una página van en
    `Promise.all` (Movimientos arranca catálogos y movimientos juntos). Medir: suma de chunks de
    `.next/server/app/<ruta>/page_client-reference-manifest.js` tras `npm run build`.
33. Consola del equipo (`/consola`, SaaS S1; migración `consola`). El equipo de My House (`platform_staff`, roles
    `superadmin`/`soporte`/`finanzas`/`contenido`) NO es miembro de ningún hogar. Todo pasa por funciones `consola_*`
    (security definer) que llaman `private.exigir_staff(permiso)`: persona activa + **AAL2 exigido en la base** + permiso
    de la matriz `private.permisos_de_rol` (réplica en `src/lib/consola/permisos.ts`; `tests/rls/consola.test.ts` verifica
    que coincidan). Tablas sin políticas de escritura; las funciones devuelven datos del equipo y agregados, nunca
    movimientos ni montos de un hogar. `auditoria` es inmutable (trigger bloquea update/delete/truncate, también a
    service_role); `private.auditar` guarda IP y navegador de las cabeceras `x-mh-ip`/`x-mh-agente`, que manda
    `crearClienteConsola()`. El JWT trae `staff: {rol, nombre}` (hook) solo para el chequeo optimista del proxy;
    `obtenerStaff()` relee la fila propia en cada request (desactivar corta el acceso en el siguiente clic).
    Proxy: sin sesión → `/consola/ingresar`; cliente → `/`; equipo sin AAL2 → código o `/consola/dos-pasos` (2FA
    obligatoria); 30 min sin abrir pantallas de la consola (cookie `mh_consola_actividad`, path `/consola`) →
    `/consola/salir?motivo=inactividad`. El ingreso termina en `entrar()` (`src/lib/consola/ingreso.ts`: registra
    `ingreso_consola` y reinicia la cookie). Invitaciones: token en el enlace, en la base solo su sha256; se acepta con
    el mismo correo. Primer superadmin: `node scripts/crear-superadmin.mjs correo "Nombre"` (service_role).
    No hechos del diseño: «confiar en este equipo 12 h» (bajaría a AAL1), llave de seguridad (WebAuthn), IP permitidas.
34. Planes y límites (SaaS S2; migración `planes`). `planes` (precios con IVA, `limites` jsonb: personas,
    comprobantes_mes —null = ilimitados—, almacenamiento_mb, metas, renta_reporte, whatsapp; claves del plan Contador
    para S5) y `plataforma_config` (prueba_dias, descuento_anual_visible, iva_incluido). **La base hace cumplir**:
    triggers en `invitations`/`members` (personas = miembros con usuario + invitaciones vigentes; dependientes no
    cuentan), `budgets_goals` (metas), política de Storage (`cabe_en_almacenamiento`) y `reservar_uso_ia` (lecturas del
    mes; el tope técnico por hora/día sigue). Los límites solo frenan a personas (`auth.uid()` no nulo): scripts y
    service_role pasan. Leer límites con `private.limite_num`/`limite_bool` (un `null` jsonb no se castea).
    Plan efectivo = `households.plan`, o Familia si `prueba_hasta` está vigente (prueba una vez por hogar,
    `iniciar_prueba`). El plan solo lo cambian el cobro y la consola (trigger `proteger_plan`). Hogar suspendido = solo
    lectura: `private.tiene_rol` exige `estado = 'activo'`; el JWT trae `hogar.suspendido` para el aviso del layout.
    En TS: `src/lib/planes` (liviano, cliente) y `servidor.ts` (`cargarMiPlan` con uso; `limitesHogar`/`tieneFuncion`
    livianos para Metas y Presupuesto). `cargarPlan` de `src/lib/presupuesto` es otra cosa (plan de gastos).
    Consola: Hogares (lista por cursor, filtros, CSV con permiso exportar), Detalle (uso, miembros, cobros, cambiar plan
    y suspender con permiso `cobros`, notas internas en `hogar_notas`), Usuarios (correo enmascarado; verlo, cerrar
    sesiones y restablecer 2FA quedan auditados; permiso nuevo `usuarios`, Superadmin y Soporte) y Planes.
35. Cobros (SaaS S3; migración `cobros`). **Web Checkout de Wompi por periodo**, sin guardar datos de pago:
    `crear_cobro` (admin, cotiza con cupón y anula pendientes) → la acción redirige al checkout con firma de integridad
    → Wompi vuelve a `/ajustes/plan?id=` (solo se muestra el estado) → **solo el webhook** `/api/pagos/wompi` (checksum
    con WOMPI_EVENTS_SECRET, `registrar_pago_wompi` service_role, idempotente por `transacción:estado`, monto exacto en
    centavos) da por pagado y extiende `suscripciones` (si paga en mora conserva el ciclo). `/api/cobros` (Vercel Cron
    7:15 Bogotá) llama `procesar_vencimientos`: renovación 3 días antes (cobro con `periodo_vence`, único), mora días
    1/3/7 con correo, día 14 a Gratis; pidió no renovar → Gratis al vencer; prueba que termina en 2 días. Los correos no
    se repiten (`avisos_enviados`). Cupones: porcentaje por N cobros (null = siempre) o meses gratis (solo el alta);
    uno por hogar; si el cobro queda en $0 se activa sin Wompi. Reembolso: el dinero se devuelve en el panel de Wompi y
    la consola lo registra (permiso `cobros`). Factura electrónica: `cobros.factura_estado` queda `pendiente` hasta
    elegir proveedor. Débito automático (tarjeta tokenizada) queda para después. Sin las 3 variables WOMPI_* la app no
    ofrece pagar. En local: llaves de prueba inventadas en `.env.local` + `AVISOS_SIMULAR_FECHA=1` para `?hoy=`.

36. Integraciones (consola → Integraciones, permiso `sistema`; migración `integraciones`). Resend, Wompi, WhatsApp
    (Meta Cloud API), Anthropic y OpenAI se conectan sin código: `integraciones` guarda valores no secretos y, por
    secreto, el id en **Supabase Vault** y sus últimos 4 caracteres; solo `integracion_leer` (service_role) descifra.
    Campos permitidos en `private.campos_integracion` (= `src/lib/integraciones/catalogo.ts`). `leerIntegracion` lee la
    consola y, si no hay, las variables de entorno de antes (caché 60 s por instancia; `olvidar()` al guardar).
    «Conectar» guarda y prueba contra la API real (`probar`); correo y WhatsApp tienen envío de prueba. Webhooks:
    `/api/pagos/wompi` y `/api/whatsapp` (GET verifica `verify_token`; POST exige `X-Hub-Signature-256` con el secreto
    de la app; hoy solo registra `ultimo_evento`). La IA recibe la llave por petición (`llave` en
    `PeticionEstructurada`, un cliente por llave); nunca pasar `entornoIa()` a un componente de cliente.
    La conexión «de un clic» de WhatsApp (Embedded Signup) exige ser proveedor tecnológico aprobado por Meta.
37. Seguridad: ver `docs/SEGURIDAD.md`. `revision_seguridad()` (service_role) lista configuración insegura (tablas sin
    RLS, vistas sin `security_invoker`, funciones para anon fuera de la lista, definer sin `search_path`, funciones de
    servidor expuestas, tablas sensibles con permisos, buckets públicos); `tests/rls/seguridad.test.ts` exige cero.
    Una función nueva que solo debe usar el servidor va en esa lista; una tabla sensible nueva, también.

38. Métricas y comunicaciones (SaaS S4; migración `metricas`). `households.canal`/`referido_por` se fijan al crear el
    hogar (el proxy guarda `utm_source` y `ref` en cookies `mh_canal`/`mh_ref`; el onboarding las pasa a `crear_hogar`).
    `eventos` (registro, pagos_fijos_cargados, primer_gasto, invito_pareja una vez por hogar; pago y cancelacion
    repetibles) los escriben triggers; nadie los lee por la API. Panel general y Analítica salen de
    `consola_metricas()`/`consola_analitica()` (gráficas CSS en `graficas.tsx`, sin librerías). «Cobrado por mes» es
    caja, no MRR histórico. `correos_enviados`: `enviarCorreo` registra cada envío (destinatario enmascarado) y el
    webhook de Resend (`/api/correos/webhook`, firma Svix verificada en `src/lib/correo/eventos.ts`, secreto
    `webhook_secret` de la integración resend) sube el estado (entregado→abierto→clic; rebote queda). Campañas
    (`campanas`, permiso `campanas`): segmentos fijos (todos/gratis/familia/prueba/mora/inactivos) ∩ hogares con
    `config.correo.novedades` (opt-in, toggle en Recordatorios); las envía el cron `/api/cobros` (reclama con
    update condicional; `campana_hogares` es service_role); «Enviarme una prueba» va solo al staff. CAC: pendiente.
39. Contadores (SaaS S5; migración `contadores`). `hogar_activo` + `elegir_hogar` + `mis_hogares_lista`; el hook y
    `obtenerContexto` usan `private.hogar_activo_de` (el fallback TS sigue tomando el primero: solo tokens viejos).
    `/clientes` (enlace «Clientes» solo para contadores, vía `NavegacionConDatos`): cartera (`mis_clientes`),
    semáforo DIAN por cliente (reusa `cargarSemaforo` con el hogar del cliente; RLS lo permite por ser miembro) solo
    con firma (hogar propio admin + plan efectivo contador, `mi_firma`), enlace de referidos
    (`/registro?ref=CODIGO`, `obtener_ref` genera `households.ref_codigo` una vez) y comisiones propias. Límite de
    clientes: `aceptar_invitacion` lo exige solo si hay firma (sin plan no hay tope ni panel). Consola → Contadores:
    verificar firma (`contador_verificado`), `consola_liquidar_comisiones(mes)` (% del plan sobre cobros pagados de
    referidos, mes cerrado, upsert solo pendientes) y marcar pagada (la transferencia se hace por fuera). El plan
    Contador se compra en Configuración → Plan (ahora lista también planes `para = contador`).

40. Revisión general (2026-11-10). Hallazgos corregidos: el cron de campañas no terminaba si no había campaña (una
    función SQL que devuelve un registro compuesto responde un objeto con todo en `null`, no `null`: chequear `id`;
    tumbaba el servidor); campañas grandes se envían por tandas con cursor (`campana_reclamar`/`campana_avance`,
    migración `campanas_reanudar`); métricas y el evento «primer gasto» ignoran lo que genera el cron de pagos fijos
    (`private.mov_activo`: origen ≠ `recurrente`); el rol contador no ocupa cupo de personas del plan del cliente;
    `eliminarCuenta` validaba mal el id de un filtro `or()`; `cerrarSesion` vacía la caché del navegador
    (`revalidatePath("/", "layout")`); la lista de hogares del layout se pide una vez por request (`misHogares`, `cache`);
    el semáforo de clientes lee `tax_params` una vez por país; `/api/avisos` usa `cronAutorizado` y
    `crearClienteServicio` compartidos; tres campos sin nombre accesible; el formulario de campañas conserva lo escrito
    tras guardar. `adaptadores.test.ts` con 30 s por prueba (fallaba intermitente bajo carga en el HDD).
    Constantes compartidas entre un componente de servidor y uno `"use client"` van en un módulo aparte
    (`comunicaciones/segmentos.ts`): importadas desde el archivo de cliente llegan como referencias, no valores.
41. Contenido y parámetros (SaaS S6; migración `contenido`). **Parámetros DIAN**: `tax_params` con `publicado` +
    `borrador` (jsonb): guardar crea/actualiza el borrador y solo `consola_publicar_parametros` lo aplica (los hogares
    leen solo publicados; las consultas TS filtran `publicado` porque el cron usa service_role). `calendario_tributario`
    (pais, año gravable, dígitos 0–99, fecha; se pega como lo publica la DIAN, `src/lib/consola/calendario.ts`) +
    `members.nit_digitos` (solo los 2 últimos, `guardar_digitos_cedula`: la persona o el admin) → fecha en Renta DIAN y
    correo 60/30/7 días antes a quien alcanzó un tope el año gravable (`/api/avisos`, clave `plazo:año:miembro:días`).
    **Catálogos**: `categorias_base` (sin políticas; `sembrar_categorias` la lee, cae a CO si el país no tiene),
    `reglas_comercio_globales` (por nombre de categoría; `decidir` las usa solo si ninguna del hogar aplica; «aprendidas»
    = patrón en ≥ 3 hogares) y `formatos_extracto` (`formatoPara` en el importador, después del mapeo guardado de la
    cuenta). **IA**: `plataforma_config` `ia_umbral` (reemplaza `CONFIANZA_MINIMA` en la decisión), `ia_tope_usd_mes`
    (`reservar_uso_ia` frena todo al pasarlo) e `ia_precios` (prefijo de modelo → US$/M tokens; vacío hasta que el equipo
    los cargue). Los adaptadores reportan tokens (`alUsar`) y `registrarUsos` llama `registrar_costo_ia`, que calcula el
    costo en la base. Precisión = comprobantes registrados cuya categoría sigue siendo la que leyó la IA.
    Ojo: un jsonb `null` no se escribe con supabase-js (llega NULL de SQL): las funciones hacen `coalesce(p, 'null')`.

42. Soporte y privacidad (SaaS S7; migración `soporte_privacidad`). **Tickets**: el hogar escribe desde `/ayuda`
    (`crear_ticket`: prioridad alta si es de cobros o cuenta; máx. 5 abiertos y 10 por día); solo quien lo escribió lo
    ve (RLS). SLA de primera respuesta por prioridad (4/8/24/72 h, `private.sla_de`). Consola → Soporte (permiso
    `tickets`): respuestas guardadas (`{nombre}`), notas internas que el hogar no ve, asignar, escalar; responder avisa
    por correo. **Registro técnico** (`registrar_error`, `src/lib/registro-tecnico.ts`): errores de IA e importación
    sin montos, solo lo lee la consola en el ticket; se purga a los 90 días. **Acceso de soporte** (`accesos_soporte`):
    Soporte/superadmin pide con motivo y horas (1–72) → aviso en la app (`AvisoAccesoSoporte`, solo admin) + correo →
    el admin aprueba, rechaza o revoca → `consola_ver_finanzas` (cuentas con saldo, 100 movimientos, importaciones)
    solo con acceso vigente propio y audita cada lectura. No toca `mis_hogares()`: el equipo sigue fuera de RLS.
    **Ley 1581** (`solicitudes_privacidad`, permiso `auditoria`): plazo en días hábiles con festivos de Colombia en SQL
    (`private.festivos_co`, Emiliani y Pascua; consulta 10, reclamo 15), desde la app o registradas por correo con su
    fecha de recibo; exportación JSON (con enlaces firmados de 7 días a los soportes) o CSV; supresión: archivos de
    Storage primero (service_role), luego `consola_supresion` (hogares donde es la única persona con cuenta en cascada;
    en los compartidos se retira y el admin pasa a la persona más antigua) y la cuenta de Auth. Para retirar a alguien,
    `proteger_miembro` permite `user_id → null` solo dentro de una función de la base (`current_user = 'postgres'`).
    Retención: `purgar_retencion` (cron `/api/cobros`) borra `correos_enviados` y `registro_tecnico` de más de 90 días.
43. Sistema (SaaS S8; migración `sistema`). `funciones` (feature flags, sin políticas): encendida + planes (vacío =
    todos) + porcentaje con cubeta estable `hashtextextended(clave:hogar) % 100` (subir el % no saca a nadie) + solo
    equipo; el equipo ve encendido todo lo activo en su propio hogar. En código: `funcionActiva(clave)`
    (`src/lib/funciones.ts`, `mis_funciones` una vez por request). Mantenimiento: `MANTENIMIENTO=1` → el proxy reescribe
    a `/mantenimiento` con 503, salvo `/consola`, `/api/*` y estáticos (sin consultar la base). Consola → Sistema:
    versión (`VERCEL_GIT_COMMIT_SHA`), última migración, colas, integraciones y enlaces (`SENTRY_URL`, `ESTADO_URL`,
    `SUPABASE_PANEL_URL`).

44. Bases legales (SaaS S0; migración `consentimientos`). `/terminos` y `/privacidad` (grupo `(legal)`, públicas, sin
    base). Datos del responsable y `VERSION_LEGAL` en `src/lib/legal/responsable.ts` (con marcadores `[…]` las páginas
    muestran «Borrador»). `consentimientos` (historial, solo inserciones; trigger bloquea update): el registro con correo
    manda `consentimiento` en los metadatos de `signUp` y el trigger sobre `auth.users` lo guarda; quien entra con
    Google o sin la versión vigente marca las casillas al crear hogar o aceptar invitación (`exigirConsentimiento`,
    RPC `aceptar_consentimientos`, IP por `x-mh-ip`). Comunicaciones aceptadas → `config.correo.novedades` del hogar
    nuevo. La exportación Ley 1581 incluye los consentimientos. Falta: volver a pedir una versión nueva a quien ya
    está dentro de la app.

45. Monitoreo con Sentry (`@sentry/nextjs`, org `my-house-kr`, proyecto `my-house`). Opciones comunes en
    `src/lib/monitoreo.ts` (navegador `src/instrumentation-client.ts`, servidor/edge `src/sentry.*.config.ts`,
    `src/instrumentation.ts` con `onRequestError`); `error.tsx` y `global-error.tsx` llaman `captureException`. Sin
    `NEXT_PUBLIC_SENTRY_DSN` no envía nada. Datos financieros: sin cuerpos, cabeceras, cookies, variables locales, datos
    de consultas ni entradas/salidas de IA (`dataCollection`). Trazas 10 % en producción, 100 % en local/preview
    (`NEXT_PUBLIC_VERCEL_ENV`). La CSP agrega el origen del DSN a `connect-src`. Source maps solo con
    `SENTRY_AUTH_TOKEN` en el build. Crons de `vercel.json` vigilados (`_experimental.vercelCronsMonitoring`).

46. Página de estado: externa (Better Stack, ROADMAP §4.12); la consola la enlaza con `ESTADO_URL`. La app expone
    `/api/salud/<componente>` (`app`, `base`, `auth`, `archivos`, `correo`, `pagos`, `ia`; `src/lib/salud`): 200
    operativo, 503 falla, sin detalles (el motivo va al log). Resultado cacheado 60 s por instancia, 8 s de límite por
    chequeo. Correo sin enviar nada: una llave Resend de solo envío responde `restricted_api_key` (401) = operativa.
    IA operativa si al menos un proveedor conectado responde. `/api/salud` resume todo (503 si algo falla).
    En la nube (2026-11-12): un monitor por componente y página `status.myhousecol.co`; Pagos pausado hasta conectar
    Wompi. Detalle, límites del plan gratuito y la idea pendiente de monitorear funciones (movimientos, registro,
    soporte) en `docs/DESPLIEGUE.md` §2.2.

47. Guías interactivas (rama `feat/recorrido`). `src/lib/guias` (puro): catálogo de guías (bienvenida, cuenta, gasto,
    ver movimiento, revisar, importar, deuda, pago fijo, recordatorio, presupuesto, meta, renta, asistente, invitar,
    dos pasos), cada paso con `ruta` (`/x/*` = subrutas; `?nuevo=1` = parámetro exigido), `objetivo` (selector CSS:
    primer elemento visible —Next 16 deja la pantalla anterior oculta en el DOM—; un campo se ilumina con su
    `<label>`), `avance` (`siguiente`, `clic`, `envio` = el `submit` del formulario, que el navegador no dispara si
    falta un campo) y `omitirSi`. Los formularios de crear están en ventanas (decisión 48): el paso «toca Nueva…»
    ilumina el botón del encabezado o el flotante (`crear()`), avanza con el clic y los siguientes usan la ruta con
    `?nuevo=1` (si la persona cierra la ventana, el motor la reabre). `MotorGuia` (`src/components/guia`, en el layout)
    oscurece con cuatro paneles que además bloquean los toques fuera del hueco, sigue la posición por
    `requestAnimationFrame`, enseña el enlace del menú si está visible o navega solo, y espera 15 s antes de decir
    «no lo encuentro». Paso en curso en sessionStorage; guías hechas en `user_metadata.guias`. Se inicia con
    `BotonGuia` («¿Cómo se usa?» en cada encabezado; en celular solo el ícono) o en Academia → Guías paso a paso
    (`/guias` redirige ahí); las de registrar se niegan al rol contador. Marcas: `data-guia` (`Tarjeta guia="…"`,
    `Ventana guia="…"`, `AccionPrincipal guia="…"`). Al cambiar un formulario, revisar su guía.

48. Diseño «App» del lienzo (2026-11-13, rama `feat/diseno-app`). Navegación agrupada (`navegacion.tsx`): Inicio,
    Movimientos (con los comprobantes por revisar), Asistente; Pagos (pagos fijos con los vencidos, deudas,
    recordatorios); Planea (presupuesto, metas); Impuestos; Aprende (Academia «Nuevo»); abajo Cuentas, Hogar y ajustes,
    Ayuda y el hogar activo. Barra lateral pegada al borde: 84 px en laptop, 272 px en escritorio. Celular: barra
    inferior (Inicio, Movimientos, Presupuesto, Pagos fijos, Más → `/mas`) y botón flotante «Registrar» (antes
    cambiaba según la sección; ver 55). Secciones con pestañas (`PestanasSeccion`, `pestanas-secciones.tsx`):
    Movimientos (Todos, Por revisar = `/movimientos/revisar`, Importar), Pagos y Planea. Crear = **ventana**
    (`src/components/ui/ventana.tsx`): `?nuevo=1` en la URL la abre (Atrás la cierra; `?nuevo=abono-<id>`,
    `aporte-<id>`, `editar-<id>` para las de una fila), hoja desde abajo en celular/tablet; los formularios usan
    `PieVentana` (Cancelar + guardar) y `useCerrarAlGuardar`. Registrar (`/rapido`) es una ventana con tres modos
    (Escribirlo, Foto o PDF → asistente, Por WhatsApp = aviso «muy pronto»); abierta desde otra pantalla es una ruta
    interceptada (`@modal/(.)rapido`, con `@modal/[...resto]` y `@modal/page.tsx` en null para cerrarla al navegar);
    al escribir el concepto sugiere categoría y cuenta de lo último registrado igual (`src/lib/registro`), y
    «Lo pago después» la deja `programado`. Inicio: 6 indicadores (gasto pronosticado = Σ pronóstico de
    `filasPresupuesto` con `entradasPorCategoria`, el mismo cálculo de Presupuesto), accesos rápidos, top 5 categorías
    con semáforo y Academia. Academia (`src/lib/academia`, puro): 6 rutas de lecciones escritas con repaso y
    «Aplícalo en My House», avance por persona en `user_metadata.academia`, recomendaciones según el hogar, glosario;
    sin videos ni taller en vivo (no existen). Renta DIAN: tarjeta por persona, «Qué hacer ahora» y reporte para el
    contador (vista imprimible `/reporte-renta`, Excel/CSV en `/api/reporte-renta` y envío por correo al contador). Tablas con `relative` en su
    contenedor con scroll: un `sr-only` absoluto se salía y daba scroll horizontal a toda la página.

49. Categorización automática (`src/lib/categorizacion`, puro; `servidor.ts` carga y llama la IA). Orden: regla del
    hogar (`merchant_rules`) → historial (categoría más votada del mismo comercio o de su patrón, sin lo del cron de
    pagos fijos) → reglas globales → IA. Solo se propone una categoría de la clase del tipo (gasto ↔ gasto). La IA
    (`categorizarMovimientos`, solo texto) recibe los comercios sin sugerencia agrupados por patrón (máx. 150 por
    pedido) y las reglas del hogar como ejemplos; se acepta si la confianza ≥ `ia_umbral`. Cupo: `reservar_uso_ia`
    tipo `categorizacion` (migración `categorizacion_ia`): cuenta para el tope técnico y el de US$, **no** para las
    lecturas del plan (`comprobantes_mes` solo cuenta comprobante y extracto). Aprender (`aprenderCategorias`,
    `reglasPorAprender`): por patrón la categoría más elegida; la última corrección reemplaza la regla. Se aprende al
    importar (casilla «Recordar mis categorías»), al aplicar «Categorizar» y al editar la categoría de un movimiento.
    `patronDe` ignora lo que agrega el banco («COMPRA EN», «PAGO PSE», «DEBITO AUTOMATICO»…) y acepta «D1».
    Importador: analizar responde con reglas al instante y, si hay IA, la pide aparte para lo que quedó vacío; cambiar
    la categoría de una fila la copia a las del mismo comercio que la persona no tocó. Movimientos → Por revisar:
    «Categorizar» propone por comercio (1000 sin categoría más recientes), la persona confirma y se aplica solo a lo
    que sigue sin categoría.

50. Recuperar la cuenta sin la app autenticadora (migración `recuperar_2fa`, `src/lib/dos-pasos` puro). En `/mfa`
    (sesión AAL1: ya puso la contraseña) «¿Perdiste tu autenticador?» ofrece dos vías. **Códigos de respaldo**: 10 de
    un solo uso (`XXXXX-XXXXX`, sin 0/O/1/I), se entregan al confirmar la 2FA en Seguridad (copiar/descargar, se ven
    una vez; en la base solo sha256); `generar_codigos_respaldo` exige AAL2; `usar_codigo_respaldo` quita la 2FA al
    instante (5 equivocados por hora). **Por correo**: código de 6 dígitos (30 min, máx. 3 por hora) que solo genera el
    servidor (`recuperacion_2fa_solicitar`, service_role: si lo diera la API, la sesión bastaría) + contraseña si la
    cuenta tiene (Google no) → `esperando` 24 h → «Quitar la verificación y entrar». Correo con enlace «No fui yo»
    (`/recuperar/cancelar-2fa?t=`, botón y no GET por los antivirus de correo) y, si la persona entra con su
    autenticador, `verificarMfa` la cancela sola y le avisa. Quitar = `private.quitar_2fa`: factores, códigos y las
    demás sesiones (conserva la actual: `session_id` del JWT); después `refreshSession` (el JWT deja de traer
    `mfa_activa`) y a `/ajustes/seguridad?recuperada=1`. Correos con etiqueta `dos-pasos` (no apagables).
    **El equipo (`platform_staff`) no puede recuperarse solo**: su 2FA protege la consola. Lo restablece otro
    superadmin (Consola → Usuarios, que ahora también borra códigos) o `node scripts/restablecer-2fa.mjs correo`.
    Mensajes de error de estas funciones sin `errcode 42501`: `mensajeError` los cambiaría por «No tienes permiso».

51. Archivos directo al bucket (migración `almacenamiento`, `src/lib/almacenamiento`). **Los bytes nunca pasan por el
    servidor de la app**: `subirArchivo` (navegador) → `prepararSubida` (acción: tipo/tamaño + `archivo_reservar` en la
    base: rol, tipos por origen, 25 MB y cupo del plan; devuelve la ruta `<hogar>/<comprobantes|extractos>/<uuid>.<ext>`)
    → URL firmada → PUT directo → la acción que procesa recibe solo rutas y `confirmarSubidas` (HEAD, sin bajar nada) +
    `archivo_confirmar` (el tipo sale de lo apartado, no del navegador). La IA lee por URL firmada de 15 min
    (`archivoParaIa`; Claude `source.type: "url"`, OpenAI `file_url`/`image_url`); solo en local, donde la IA no alcanza
    127.0.0.1, el servidor baja el archivo. Dos buckets con la misma interfaz (`obtenerAlmacen`): **Cloudflare R2** si
    está la integración `r2` (consola o `R2_*`; al conectar se prueba y se pone el CORS) o Supabase Storage `soportes`.
    Cliente S3 propio sin SDK (`s3.ts`; firma SigV4 en `s3-firma.ts`, probada con el vector oficial de AWS y contra el S3
    de Supabase local, que habla el mismo protocolo que R2: así se prueba sin cuenta de Cloudflare). Sin RLS en R2: la
    tabla `archivos` lleva tamaño y estado (pendiente/subido) y solo se firman rutas leídas antes con RLS
    (`attachments`, `receipts`). `almacenamiento_mb` = `archivos` + lo de Supabase aún no registrado. El cron
    `/api/cobros` borra reservas sin confirmar de más de 1 día. El PDF de un extracto queda en
    `import_batches.archivo_ruta` y se borra al deshacer. `bodySizeLimit` bajó a 4 MB (Vercel corta en 4,5 MB).
    Migrar lo que había en Supabase: `node scripts/migrar-soportes-r2.mjs` (idempotente; `--borrar` libera Supabase).

52. Importar categorías en bloque (Categorías → «Importar categorías», ventana `?nuevo=importar`; migración
    `categorias_importar`). `src/lib/categorias/importar.ts` (puro, en el navegador: el archivo no se sube) lee CSV o lo
    pegado de Excel con encabezados (Categoría, Subcategoría, Clase, Tipo, Esencial, Etiqueta DIAN; `,` `;` o tab), una
    por línea (`Padre > Hija`, también `›` `/` `:`) o con sangría; vista previa «Nueva / Ya existe». La base hace el resto
    con `importar_categorias` (`security invoker`, todo o nada, máx. 500): compara nombres con `private.clave_nombre`
    (sin tildes, mayúsculas ni espacios de más), reutiliza lo que existe sin modificarlo (salvo poner la etiqueta DIAN si
    no tenía) y devuelve las ids por `clase|padre|hija`. Plantilla descargable en la ventana.

53. Categorizar con categorías nuevas y etiqueta DIAN. **Nuevas**: si ninguna categoría sirve, la IA propone
    `nueva_categoria` («Padre › Hija», reusando una principal existente); viaja como `nueva:<clase>|<padre>|<hija>` en
    el mismo campo que una id (`codificarNueva`/`leerNueva`, `opcionesConNueva` la pone arriba del selector con «✚») y
    solo se crea al aplicar, con `resolverCategorias` → `importar_categorias`. Si ya existe con ese nombre, se usa esa.
    Funciona en el importador y en «Categorizar». **DIAN**: `categories.tax_tag_id` (etiqueta sugerida; se edita en
    Categorías e importa con la columna «Etiqueta DIAN»; las categorías base ya traían `etiqueta_dian` y ahora pasa al
    hogar, también a los existentes). El trigger `transactions_etiqueta_categoria` copia la etiqueta de la categoría al
    movimiento sin etiqueta al crearlo o cambiarle la categoría (todo lo que registra: a mano, importación, comprobantes,
    pagos fijos). Además la IA puede proponer `etiqueta_dian` por movimiento (4×1000 → gmf…); se guarda solo donde no
    haya otra y solo si la persona dejó la categoría que propuso la IA.

54. Análisis de gastos (`/gastos`, pestaña «Análisis» de Movimientos; `src/lib/analisis` puro). Periodo: este mes,
    3 o 12 meses, contra el anterior del mismo largo (el mes en curso contra el anterior hasta el mismo día). Solo
    gastos confirmados y sin las categorías «no es costo de vida» (ahorro). Cifras grandes (total y variación, lo que
    más pesa, hormigas), barras horizontales por categoría principal (una serie, monto y % escritos, se abren en
    subcategorías), columnas por mes (6 o 12; el mes en curso en teja, con leyenda) y tablas de comercios y hormigas.
    CSS en componentes de servidor, sin librerías. **Gasto hormiga**: compra ≤ `config.hormiga.tope` ($ 25.000) en
    categoría variable no esencial (o sin categoría), de un comercio (`patronDe`) que se repite `veces` (4) o más por mes
    en promedio; «al año» = promedio mensual × 12. El admin lo ajusta en la misma pantalla. Consultas de a 1000 filas
    (PostgREST corta ahí). Comercio visible: `bonito()` quita «COMPRA EN», «PAGO PSE»… y números del final.

55. Ritmo de registro (2026-12-21, rama `feat/ritmo-registro`). Registrar → «Escribirlo»: **¿Cuándo?** Hoy / Ayer /
    Otro día (fecha ≤ hoy; «Guardar y otro» conserva el día, para ponerse al día). **Guardar sin categoría**: el botón
    se habilita con monto y cuenta; sin categoría manda `revisar_despues=1` (campo del esquema de `src/lib/ingesta`
    que solo salta la exigencia de categoría y no llega a la base) y, si no hay concepto, `comercio = "Sin detalle"`
    para que aparezca en Movimientos → Por revisar. **Respuesta útil**: un gasto confirmado con categoría responde lo
    que queda del presupuesto de su categoría principal este mes (`restoDelPresupuesto`: pagos fijos mensualizados +
    gasto variable, contra lo confirmado del árbol; calla si no hay presupuesto o algo falla). **Botón flotante**
    siempre «Registrar»; `AccionPrincipal` («Nueva deuda»…) ahora se ve también en celular y las guías la iluminan a
    ella (`crear()` ya no incluye el flotante). **Compartir a My House** (`share_target` del manifest, POST
    multipart a `/compartir`): `public/sw.js` guarda los archivos en la caché `my-house-compartido` y abre
    `/rapido?modo=foto&compartido=1`; «Foto o PDF» los toma y borra la caché. Sin SW activo, `src/app/compartir/route.ts`
    solo redirige a «Foto o PDF» (los bytes nunca pasan por el servidor, decisión 51). Solo Android/Chrome con la app
    instalada; iOS no admite share_target.

56. Registrar por WhatsApp (2026-12-21, rama `feat/ritmo-registro`; migración `registro_whatsapp`). **El canal vive
    fuera de la app**: un intermediario (n8n + Evolution en el VPS, o Meta) llama `POST /api/mensajes`
    (`{ de, id, texto?, archivo?: { base64, mime, nombre? } }`, `Authorization: Bearer MENSAJES_SECRETO`) y envía la
    `respuesta` al chat (`null` = no contestar: repetido, grupo, vacío). **Vincular = demostrar el número**: Registrar →
    «Por WhatsApp» → `crear_codigo_whatsapp` (6 caracteres, sha256, 15 min) → la persona manda «vincular CODIGO» desde
    ese WhatsApp (enlace `wa.me` con el texto listo) → `vincular_whatsapp` (service_role) marca
    `contactos.telefono_verificado` (único entre verificados; 5 códigos errados por número y hora). Cambiar el número en
    Configuración quita la verificación (trigger). **Sesión real por mensaje** (`src/lib/mensajeria/servidor.ts`): el
    servidor genera un enlace mágico (no envía correo), lo verifica y usa ese token (`contextoDeToken`): RLS, cupo de IA,
    `created_by` y hogar activo como en la app; la llave service_role solo vincula, busca el dueño del número y
    deduplica (`mensaje_entrante_nuevo`, 30 días). `cerrar()` revoca la sesión. Nunca procesar datos del hogar con
    service_role: `catalogos` y compañía no filtran por hogar, confían en RLS. El texto va al mismo asistente
    (`src/lib/comprobantes/servidor.ts`, sacado de `comprobantes/acciones.ts` para compartirlo) con `origen
    'whatsapp'`; un mensaje escrito sin fecha es de hoy (`fechaPorDefecto`; fotos y PDF siguen exigiéndola). Responde
    con lo que queda del presupuesto (`restoDelPresupuesto`, ahora en `src/lib/presupuesto/servidor.ts`). Fotos/PDF:
    base64 ≤ 3 MB, se suben con la sesión (`archivo_reservar` + URL firmada + `confirmarSubidas`). Solo quienes editan
    (como el asistente en la app). Comandos (`src/lib/mensajeria`, puro): «vincular X», «ayuda», «recordar 8pm»,
    «baja»; lo demás es un registro. **Recordatorio diario**: `GET /api/mensajes/recordatorios` (n8n cada hora en
    punto; `?hora=` para pruebas) devuelve `{ para, texto }` de quienes eligieron esa hora y hoy no registraron nada
    (`created_by`, sin pagos fijos). Variables: `MENSAJES_SECRETO`, `NEXT_PUBLIC_WHATSAPP_NUMERO` (en el build).

57. Conciliar extractos (2026-12-21, rama `feat/ritmo-registro`; migración `conciliar_extractos`). **Un pago real =
    un movimiento; capturas, extracto y pago fijo son evidencias que se le unen.** El importador ya no usa su
    comparación propia (monto exacto ±2 días, misma cuenta, «¿Duplicado?» desmarcado que no unía nada): usa
    `emparejarExtracto` (`src/lib/conciliacion`), que mira lo de la cuenta y lo no importado de las demás. Estados:
    `duplicado` (huella), `registrado` (mismo monto, el banco asienta de 2 días antes a 5 después, su cuenta y un
    nombre que no contradice: se **une**), `pago_fijo` (`puntajePendiente`, o monto exacto ±10 días aunque el texto sea
    genérico: se confirma con el monto y la fecha del banco), `posible` (otra cuenta, nombre que contradice o empate
    entre dos iguales: «¿Es «X»?» Sí, es ese / No, es otro) y `nuevo`. Cada existente se usa una vez y gana la pareja
    de menor puntaje del archivo. Las transferencias cuentan por lado (el pago de la tarjeta es el gasto del banco).
    **Unir** (`unirConRegistrados`, relee con RLS): conserva nombre, fecha y categoría de la familia; pone `import_hash`
    (reimportar lo reconoce), `account_id` de la cuenta del extracto y `descripcion_banco` (columna nueva: el texto del
    banco). No lleva `import_batch_id`: deshacer el lote no borra lo que la familia registró. En el lado destino de una
    transferencia solo se anota el texto. **Al revés** (extracto primero, captura después): `puntajeConfirmado` acepta
    hasta 5 días si lo existente tiene texto genérico, y `aplicarPar` le pone el nombre de la captura.
    **Nequi y compañía** (`CANALES` en `src/lib/comprobantes`): Nequi, Daviplata, Bre-B, llaves… son ruido para
    `patronDe` y `similares`: dicen cómo se pagó, no a quién (antes «TRANSFERENCIA NEQUI» aprendía la regla «nequi» y
    mandaba todo a una categoría). `esGenerica` = sin patrón. Una fila genérica sin pareja pide «¿A quién?» y sugiere
    con `sugerirContraparte` (mismo tipo, monto ±3 %, últimos 200 días, el nombre más repetido sin empate); el nombre
    escrito va a `comercio`, el del banco a `descripcion_banco`, y se aprende la categoría por ese nombre.
    **Registro a mano** contra pago fijo: también coincide por la misma categoría principal con monto ±15 % (antes
    exigía la categoría exacta y «Vivienda» no reconocía el pago fijo de «Vivienda › Arriendo»; `raices`).

58. Plata entre cuentas propias y pago de tarjetas (2026-12-22, rama `feat/ritmo-registro`; migración
    `transferencias_propias`). Pagar la tarjeta o pasar del banco al Nequi propio es **transferencia**: no es gasto ni
    ingreso. `src/lib/conciliacion/propias.ts` (puro): `esPagoTarjeta` («PAGO TC 4567», «ABONO TARJ CRED»; desde la
    tarjeta, cualquier pago que entra menos devoluciones; «compra con la tarjeta» no), `tarjetaDelPago` (por últimos 4,
    entidad o nombre; la única si hay una), `pareceEntrePropias` (el texto solo tiene canales, bancos, relleno o
    nombres de cuentas y de la familia). **Cada lado tiene su huella**: `import_hash` el que sale (`account_id`),
    `import_hash_destino` el que entra (`cuenta_destino_id`, único con él); reimportar cualquiera de los dos extractos lo
    reconoce y una transferencia conciliada por un lado sigue libre por el otro (`libreEn`). En `emparejarExtracto`
    (recibe `{ cuentas, nombres }`): estado `propia` (1) **otro lado ya importado** suelto: mismo monto, sentido
    contrario, otra cuenta, ±3 días y ningún texto nombra a alguien de fuera → ese movimiento se vuelve la
    transferencia (`unirOtroLado`, guarda las dos huellas; conserva el `import_batch_id` de su lote); (2) **por el
    texto**, pago de tarjeta: desde el banco a la tarjeta, o en la tarjeta desde la cuenta que nombra el texto / del
    mismo banco que la tarjeta / la única (`segura: false` si adivinó: el selector se marca). «TRANSFERENCIA NEQUI»
    sin el otro lado **no** se asume propia (casi siempre es a otra persona): queda nuevo con `sugerida` («Fue a mi
    Nequi»). El **pago fijo de la tarjeta** (transferencia programada) se confirma con cualquier monto ±12 días si el
    texto es de pago entre cuentas (el monto cambia cada mes), desde el banco o desde la tarjeta. A mano
    (transferencia) y por el asistente/WhatsApp («pagué la Visa 1.200.000»: `pagoDeTarjeta`, la cuenta leída si es la
    tarjeta es el destino y sale de la de siempre) también confirman ese pendiente
    (`confirmarTransferenciaPendiente`) en vez de duplicarlo. **Cuánto pagar** (`src/lib/conciliacion/tarjeta.ts`,
    Cuentas): con `dia_corte`, por pagar = deuda al último corte − pagado desde el corte; lo comprado después va al
    próximo extracto; vencido si pasó `dia_pago`. No conoce pago mínimo (diferidos: ver 59).

59. Deshacer sin perder el otro lado, pago fijo de la tarjeta = extracto y compras a cuotas (2026-12-23, migración
    `deshacer_y_cuotas`). **Deshacer**: `import_uniones (lote_id, transaction_id, previo)` guarda, por cada movimiento
    que un lote cambió sin crearlo (`unirConRegistrados`, `unirOtroLado` → `aplicarUnion`), los valores previos de las
    columnas que cambió (`previoDe`, solo `COLUMNAS_UNION`). `deshacerLote` arma `planDeshacer`
    (`src/lib/conciliacion/deshacer.ts`, puro): lo que unió el lote vuelve a `previo` (un pago fijo vuelve a programado);
    lo que creó y otro lote M concilió después pasa a M (`import_batch_id`) y pierde solo el lado del lote (si M lo había
    vuelto transferencia, vuelve al gasto o ingreso que M leyó); el resto se borra en cascada con el lote. **Pago fijo
    de la tarjeta**: `sincronizarPagosTarjeta` (`tarjetas-servidor.ts`) pone en la transferencia programada del periodo
    (después del corte y hasta 10 días tras el límite) el «por pagar» del extracto, si es > 0. Corre tras guardar
    movimientos, importar, deshacer, comprobantes/WhatsApp y en `/api/avisos` (service_role, por página de hogares)
    antes de avisar. **Cuotas**: `transactions.cuotas` (1–48; el formulario lo muestra en gastos de una tarjeta). El
    gasto cuenta completo el día de la compra (decisión 9); `estadoTarjeta` resta de lo facturado el capital de compras a
    cuotas que aún no cobra ningún extracto (`porFacturar`: cuota k en el k-ésimo corte desde `corteDe(compra)`, la
    última absorbe el redondeo) y lo muestra como «a cuotas sin facturar». Sin intereses ni pago mínimo.

60. Dos dominios (2026-12-23): **myhousecol.co** = landing (`src/app/sitio`, estática, indexable, JSON-LD, robots y
    sitemap propios en `/sitio/robots.txt` y `/sitio/sitemap.xml`) y **app.myhousecol.co** = la app
    (`NEXT_PUBLIC_SITE_URL`). `NEXT_PUBLIC_SITIO_URL` activa la separación (`src/lib/dominios.ts`); sin ella (local)
    la landing está en `/sitio`. `separarDominios` en `src/proxy.ts`, antes de la sesión: `/api/*` responde en
    cualquier dominio (webhooks no siguen redirecciones); en el principal «/» reescribe a `/sitio` o, con cookie de
    sesión `sb-*-auth-token` (apps instaladas en www), va a la app; `www` → apex; `/terminos`, `/privacidad`, `/legal/*`
    se sirven ahí, igual que las landings de `LANDINGS` (`/declarar-renta`, `/whatsapp`, en `/sitio/<ruta>`);
    `/manifest.webmanifest` es uno mínimo con `display: browser` (la landing no se instala ni registra el SW); las
    pantallas de la app (`RUTAS_APP`, que `dominios.test.ts` compara con las carpetas de `src/app`) van 308 a la app
    (enlaces de correos viejos) y lo demás responde el 404 de Next (un rewrite no conserva el status). SEO: título
    ≤ ~60 y descripción ≤ ~155 caracteres por landing (`metadatosLanding`), tarjeta para compartir en `public/og/`
    (`CHROME=… node scripts/og-landings.mjs`, también genera `favicon.ico`), JSON-LD Organization + SoftwareApplication
    en «/» y FAQPage en cada landing. Renta: `ANIO` = año gravable de los topes; se declara en `ANIO + 1`. **Plantillas de ahorro** (`/plantillas-de-ahorro`, pico de búsqueda en enero): `src/lib/plantilla-ahorro.ts` (puro, sin imports: Node lo importa desde el script) reparte la meta en casillas que suman exacto (variadas: 4 valores 1-2-5 con igual número de casillas, máx. 96, barajadas con semilla; iguales: una por periodo) y dibuja la hoja A4 en SVG; `evaluarIngreso` compara la cuota mensual con el ingreso (≤ 10 % cómoda, ≤ 20 % exigente; el ingreso no sale del navegador). Generador en `_comun/generador-ahorro.tsx` (imprime solo la hoja con `@media print`); plantillas listas (`LISTAS`) en `public/plantillas` con `CHROME=… node scripts/plantillas-ahorro.mjs`. Al cambiar de año, `ANIO` de la página y la tarjeta og. **Herramientas** (2026-12-25, 20 calculadoras y guías + índice `/calculadoras`): cálculos puros en `src/lib/calculadoras` (`laboral.ts`: mínimo, auxilio, UVT del proyecto DIAN, jornada 42 h = 210 h/mes, recargo dominical 90 %/100 % desde julio de 2027, días con año de 360; `finanzas.ts`: cuota fija, CDT con retención 4 %, interés compuesto, 4×1000 con 350 UVT, vivienda 70/80 % y cuota ≤ 30 % del ingreso, deudas bola de nieve/avalancha); calculadoras como datos en `_comun/herramientas/definiciones.ts` (las pinta `calculadora.tsx`; `deudas.tsx` y `mercado.tsx` aparte); textos en `herramientas/contenidos/` y una plantilla (`pagina.tsx`) para todas; cada `src/app/sitio/<ruta>/page.tsx` solo elige su contenido. Ruta nueva = contenido + carpeta + `LANDINGS` + sitemap + tarjeta en `herramientas/tarjetas.ts` (`herramientas.test.ts` lo exige). **Analítica**: GA4 (`sitio/layout.tsx`, solo con dominios separados, sin señales de Google ni anuncios); eventos con `evento()` de `_comun/medicion.ts` (`usar_calculadora`, `compartir_resultado`, `ver_detalle`, `search`, `clic_popular`; `MedicionClics` mide `clic_registro`, `clic_ingreso` y `descargar_plantilla`). Nunca mandar lo que la persona escribe en una calculadora. Al cambiar de año: constantes de `laboral.ts` (y la UVT definitiva), pruebas y tarjetas (`SOLO=… CHROME=… node scripts/og-landings.mjs`). En la app, `/sitio*` va al principal. robots.txt y el
    manifest ya no se excluyen del matcher del proxy. Las cookies de sesión son por host: al cambiar de dominio hay que
    volver a entrar una vez.

61. Conector para Claude (MCP, 2026-12-29; migración `conector_claude`). Solo configuración: categorías, reglas por
    comercio, recordatorios, pagos fijos y presupuesto de gasto variable; no registra movimientos ni ve saldos. Gratis en
    todos los planes. `POST /api/mcp` (`@modelcontextprotocol/sdk`, transporte web sin estado, un servidor por petición,
    respuestas JSON). **Acceso = OAuth 2.1 de Supabase** (beta; `[auth.oauth_server]` en `config.toml`, en la nube
    Authentication → OAuth Server, ver `docs/DESPLIEGUE.md` §1.5): Claude se registra solo (registro dinámico), la persona
    entra y autoriza en `/oauth/consent` (un formulario por botón: el valor del botón que envía no viaja si se
    deshabilita al enviar). Metadatos en `/.well-known/oauth-protected-resource/api/mcp` y
    `/.well-known/oauth-authorization-server` (copia de la de Supabase); sin token responde 401 con `WWW-Authenticate`.
    `abrirAcceso` (`src/lib/conector/acceso.ts`): `getClaims` + `getUser` (desconectar corta al
    instante) + `contextoDeToken`: RLS, rol y hogar activo como en la app. **2FA**: los tokens de OAuth siempre
    llegan con `aal1` (Supabase no copia el aal de quien autorizó), así que la 2FA se exige al tocar «Permitir» (proxy +
    `responderAutorizacion`) y `/api/mcp` solo pide `aal2` a tokens sin `client_id` (los normales de la app). **El hook no pone `staff` en tokens de OAuth**
    (`client_id` en los claims): Claude nunca entra a la consola. Ajustes → Claude: dirección, pasos, conexiones
    (`listGrants`/`revokeGrant`) y «Lo que cambió Claude». **Lógica compartida**: `src/lib/configuracion/servidor.ts`
    (esquemas zod + guardar/pausar/eliminar, con `puedeEditar` y `revalidatePath`); las acciones de la app solo leen el
    FormData y la llaman, y las herramientas (`src/lib/conector/herramientas.ts`) también. Lotes, presupuesto y borrados
    piden vista previa y `confirmar: true`; categorías con movimientos se archivan. Cada cambio queda en
    `conector_registro` (inmutable, RLS por hogar) y cuenta para el tope `CAMBIOS_POR_HORA` (120 por hogar). Reglas:
    `problemaDelPatron` rechaza canales («nequi», «pago pse») y `probar_regla_comercio` muestra a qué movimientos de los
    últimos 12 meses aplicaría. Prueba local del flujo completo: registro dinámico + PKCE + Playwright (`/oauth/consent`)
    + llamadas JSON-RPC a `/api/mcp` con el token.

62. Tres planes para el hogar (2026-12-31; migración `tres_planes`). Gratis (0), **Hogar** (29.900 / 299.000 al año: 3
    personas, 40 lecturas, 1 GB, metas y WhatsApp) y **Familia** (49.900 / 499.000: 6 personas, lecturas sin tope,
    5 GB, renta y contador invitado). La prueba sigue dando Familia (el botón de prueba solo sale en esa tarjeta). **El
    contador es un invitado del hogar, no un cliente**: límite `contador_invitado` (trigger `limite_contador` al invitar
    con rol contador o pasarle ese rol a alguien; los ya invitados se quedan), sigue sin ocupar cupo de personas. El plan
    Contador, `/clientes` y las comisiones quedan despublicados, no borrados (decisión 39), para retomarlos.
    Precio elegido con anclas: Spotify Familiar 30.500, YNAB/Monarch USD 14,99, contador por declaración 200–500 mil.

## Entorno local: problemas conocidos
- Si el disco se llena mientras Docker descarga imágenes, pueden quedar archivos de 0 bytes en las capas
  (pasó con `storage-api`: migraciones vacías y Storage arrancaba sin tablas). Síntoma: `relation "storage.buckets"
  does not exist`. Arreglo usado: reconstruir la imagen localmente con `migrations/` y `package.json` del tag
  oficial de github.com/supabase/storage, con el mismo nombre de imagen, y `supabase stop --no-backup`.
- `.env.local` se genera con `npx supabase status -o env` (API_URL, ANON_KEY, SERVICE_ROLE_KEY).
- `supabase start` puede fallar por health check (Storage tarda en arrancar; pg-meta fallaba): `db:start` excluye
  `postgres-meta` (solo lo usa Studio). Si la CLI cree que todo corre pero falta un servicio, `npx supabase stop`
  (conserva los datos) y `npm run db:start`.

## Fuera de la Fase 1 (preparado, no implementado)
OCR con IA, registro por WhatsApp, pronóstico estadístico, pagos/suscripciones, conexión bancaria.
Ganchos: enum `mov_origen`, `src/lib/ingesta`, registro de jurisdicciones, `households.plan`, tabla `budgets_goals`.

## Estado
- [x] 0. Scaffold
- [x] 1. Migraciones + RLS + prueba de aislamiento
- [x] 2. Dinero y fechas
- [x] 3. Auth, 2FA, crear hogar, invitación
- [x] 4. Layout + PWA
- [x] 5. Cuentas y categorías
- [x] 6. Movimientos + registro rápido
- [x] 7. Recurrentes
- [x] 8. Importación CSV
- [x] 9. Dashboard del mes
- [x] 10. Semáforo DIAN
- [x] 11. Cierre: CI, autoría en BD, guía de despliegue (`docs/DESPLIEGUE.md`)
- [x] 12. Diseño visual del sistema My House (navegación, Inicio, Movimientos, Pagos fijos, Renta DIAN, Configuración)
- [x] 13. Velocidad (JWT con hogar), pantallas del diseño, asistente de comprobantes e importación de PDF
- [x] 14. Contexto del hogar (personas a cargo, dependientes DIAN), OpenAI como proveedor, filtro Personal/Negocio,
  registro sin conexión, tuteo en toda la app
- [ ] Publicar en Supabase Cloud + Vercel (requiere las cuentas del usuario) — es la fase S0 del roadmap SaaS

### Fase SaaS (`docs/ROADMAP-SAAS.md`)
- [ ] S0. Despliegue y bases legales — desplegado; términos, política y consentimientos hechos (faltan los datos del responsable)
- [x] S1. Consola: acceso con 2FA, equipo y permisos, auditoría (verificado en local el 2026-11-09)
- [x] S2. Planes y límites, Hogares, Usuarios, Planes (verificado en local el 2026-11-10)
- [x] S3. Cobro con Wompi, cupones, recuperación de pagos fallidos (factura electrónica: falta el proveedor)
- [x] S4. Métricas (panel, analítica) y comunicaciones (campañas por correo) — CAC y canal WhatsApp pendientes
- [x] S5. Contadores: selector de hogares, panel con semáforo por cliente, referidos y comisiones — descarga masiva y recordatorios masivos pendientes
- [x] S6. Parámetros DIAN (borrador/publicar, calendario por cédula), catálogos (categorías base, reglas globales, formatos de extracto) e IA (umbral, tope de gasto, costo y precisión)
- [x] S7. Soporte (tickets, registro técnico), acceso a finanzas con permiso del hogar y Ley 1581 (plazos hábiles, exportación, supresión)
- [x] S8. Sistema: feature flags por plan/porcentaje/equipo, mantenimiento, versión y colas — Integraciones ya está hecha (decisión 36)

### Criterios de terminado de la Fase 1 (verificados el 2026-11-04 en local)
- Dos usuarios del mismo hogar ven los mismos movimientos y otro hogar no ve nada: `tests/rls` + prueba en
  navegador (Ana admin, Beto invitado como editor).
- Extracto de 3 meses sin duplicados: `docs/ejemplos` (39 filas) + extracto solapado (13 ya importados, 2 nuevos);
  pruebas en `src/lib/importacion`.
- Tablero con costo de vida del mes y semáforo DIAN del año en curso.
- PWA: manifest + service worker verificados en build de producción; registro rápido en 3 toques. Instalar en
  el celular requiere HTTPS (después del despliegue).
