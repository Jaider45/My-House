-- Política de tratamiento de datos 1.2: Sentry (registro de errores) como encargado y la Unión Europea en la
-- transmisión internacional. Cambio no sustancial: no se pide aceptar de nuevo ni se envía correo. Parte de la 1.1
-- (20261225000100_politica_analitica.sql).
insert into public.documento_versiones
  (documento, version, contenido, resumen, estado, vigente_desde, pedir_aceptacion, avisar_correo, aviso_enviado_en,
   revisado_por, revisado_en, publicada_en, publicada_por, editado_nombre)
values
  ('politica_datos', '1.2', $md$Esta política explica cómo My House recoge, usa, guarda y protege tus datos personales, conforme a la Ley 1581 de 2012, el Decreto 1074 de 2015 (capítulo 25) y las demás normas colombianas de protección de datos.

## 1. Responsable del tratamiento

- **{razon_social}**, identificado con {identificacion}.
- Domicilio: {direccion}.
- Teléfono: {telefono}.
- Correo para consultas y reclamos sobre tus datos: [{correo_datos}](mailto:{correo_datos}).
- Sitio web: {sitio}.

## 2. Qué datos tratamos

- **De tu cuenta:** nombre, correo, contraseña (guardada cifrada; nadie puede leerla), y si la activas, la configuración de verificación en dos pasos.
- **De tu hogar:** nombre del hogar, ciudad, personas que lo integran, cuentas, ingresos, gastos, pagos fijos, deudas, metas, presupuestos y los soportes que subes (fotos, PDF y extractos).
- **De las personas a cargo** que registras (por ejemplo, hijos o padres): nombre, parentesco, fecha de nacimiento y notas que tú escribas.
- **Tributarios:** los dos últimos dígitos de la cédula (para el calendario de la DIAN), si los escribes.
- **De pago:** plan, fechas y estado de los cobros. Los datos de tu tarjeta o cuenta bancaria los recibe directamente Wompi; My House no los ve ni los guarda.
- **Técnicos:** dirección IP, navegador, fecha de ingreso y registros de errores (sin montos), para seguridad, prevención de fraude y soporte.
- **De navegación en el sitio público** ({sitio}, las páginas y calculadoras que se usan sin iniciar sesión): páginas visitadas, tiempo en cada una, de dónde llegaste, tipo de dispositivo y navegador, y ciudad o país aproximados, que recoge Google Analytics. No incluye lo que escribes en las calculadoras: esos cálculos se hacen en tu navegador y no se envían a nadie.

No pedimos datos sensibles (salud, origen étnico, orientación política o religiosa, datos biométricos). Te pedimos no escribirlos en las notas ni en las descripciones de los movimientos.

## 3. Para qué los usamos (finalidades)

- Crear y administrar tu cuenta y tu hogar, y permitir que las personas que invitas vean la misma información.
- Calcular el costo de vida, el número mínimo, los presupuestos, los pagos pendientes y el semáforo de renta.
- Leer comprobantes y extractos con inteligencia artificial, solo cuando tú los subes, para proponerte el movimiento y su categoría.
- Enviarte correos del servicio: códigos de acceso, avisos de seguridad, recordatorios de pago, resúmenes y avisos de la DIAN que actives.
- Cobrar el plan que elijas, emitir la factura y gestionar renovaciones, reembolsos y pagos fallidos.
- Atender tus solicitudes de soporte y las consultas o reclamos sobre tus datos.
- Proteger el servicio: detectar accesos sospechosos, abuso y fraude.
- Medir el uso del servicio de forma agregada para mejorarlo (sin vender ni ceder tus datos).
- Contar cuántas personas visitan el sitio público y qué páginas y calculadoras usan, con estadísticas agregadas de Google Analytics, para mejorarlas.
- Solo si lo autorizas aparte: enviarte novedades y promociones de My House. Puedes retirar esta autorización cuando quieras desde Recordatorios o con el enlace de cada correo.

My House **no vende** tus datos ni los usa para publicidad de terceros. Los proveedores de inteligencia artificial que usamos no entrenan sus modelos con lo que les enviamos.

## 4. Quién más trata tus datos (encargados) y transmisión internacional

Para prestar el servicio, estos proveedores tratan datos por cuenta nuestra y bajo nuestras instrucciones:

- Supabase Inc. (Estados Unidos): base de datos, archivos y acceso a la cuenta.
- Vercel Inc. (Estados Unidos): servidores donde funciona la aplicación.
- Resend (Estados Unidos): envío de correos.
- OpenAI y Anthropic (Estados Unidos): lectura de comprobantes y extractos que subes.
- Wompi, de Bancolombia S.A. (Colombia): procesamiento de pagos.
- Cloudflare (Estados Unidos) y Google (Estados Unidos), si usas el captcha o el ingreso con Google.
- Google LLC (Estados Unidos): Google Analytics, solo en el sitio público {sitio}, para medir las visitas. No está en la app donde registras tus finanzas.
- Functional Software, Inc., que opera Sentry (Estados Unidos; guarda los datos en Alemania): registro de errores técnicos de la app y del sitio, para encontrarlos y corregirlos. Recibe el error, la página donde ocurrió y el navegador, sin montos, formularios, cookies ni datos de tu cuenta.

Varios de ellos guardan la información fuera de Colombia, principalmente en Estados Unidos y en la Unión Europea. Al aceptar esta política autorizas esa **transmisión internacional**, que se hace con proveedores que ofrecen niveles adecuados de seguridad y que solo pueden usar los datos para prestarnos el servicio.

Dentro de tu hogar, la información la ven las personas que el administrador invita, según su rol. Un contador invitado solo puede leer. El equipo de My House no ve tus movimientos ni tus saldos: si necesitas ayuda con ellos, te pediremos acceso y tú decides si lo apruebas, por cuánto tiempo, y puedes revocarlo.

Solo entregaremos datos a una autoridad cuando una norma o una orden judicial o administrativa lo exija.

## 5. Datos de niños, niñas y adolescentes

My House es para personas mayores de edad. Los datos de menores que registres como personas a cargo los tratamos solo para las finalidades de tu hogar (por ejemplo, la orientación sobre dependientes en la declaración de renta), respetando su interés superior y sus derechos fundamentales. Al registrarlos declaras que eres su representante legal o que cuentas con su autorización.

## 6. Tus derechos

Como titular de los datos tienes derecho a:

- Conocer, actualizar y rectificar tus datos.
- Pedir prueba de la autorización que nos diste.
- Saber qué uso le hemos dado a tus datos.
- Revocar la autorización y pedir que borremos tus datos, cuando no haya un deber legal de conservarlos.
- Acceder gratis a tus datos.
- Presentar quejas ante la Superintendencia de Industria y Comercio (SIC), después de haber hecho la consulta o el reclamo ante nosotros.

Muchos de estos derechos los ejerces directamente en la app: editar tu perfil y tu hogar, borrar movimientos o soportes, y apagar los correos de novedades.

## 7. Cómo hacer una consulta o un reclamo

Escríbenos a [{correo_datos}](mailto:{correo_datos}) desde el correo de tu cuenta, o desde [Ayuda](/ayuda) en la app. Indica tu nombre, tu identificación, qué pides y, si es un reclamo, los hechos y los documentos que quieras aportar. Si actúas en nombre de otra persona, adjunta el documento que te autoriza.

- **Consultas** (qué datos tenemos, cómo los usamos): respondemos en máximo 10 días hábiles, prorrogables una vez por 5 días hábiles más, avisándote el motivo.
- **Reclamos** (corregir, actualizar, borrar, revocar la autorización o reportar un incumplimiento): respondemos en máximo 15 días hábiles, prorrogables una vez por 8 días hábiles más. Si el reclamo está incompleto te pediremos lo que falta dentro de los 5 días siguientes; si no lo envías en 2 meses, entenderemos que desististe.

## 8. Cuánto tiempo guardamos tus datos

- Los datos de tu cuenta y tu hogar, mientras tengas la cuenta.
- Si pides borrarlos, eliminamos la cuenta, los soportes y los hogares en los que eres la única persona con cuenta. En un hogar compartido, se borra tu acceso y la información del hogar sigue disponible para las demás personas.
- Los datos de cobros y facturación los conservamos por el tiempo que exigen las normas contables y tributarias.
- Los registros técnicos y de correos enviados, 90 días.
- La prueba de tu autorización, mientras exista la cuenta y el tiempo necesario para atender reclamos.

## 9. Seguridad

Ciframos la información en tránsito y en reposo, aislamos los datos de cada hogar en la base de datos, ofrecemos verificación en dos pasos y exigimos verificación en dos pasos a todo el equipo de My House. Cada acción del equipo queda registrada en un historial que no se puede modificar. Ningún sistema es infalible: si ocurre un incidente que afecte tus datos, te avisaremos y lo reportaremos a la SIC como lo exige la ley.

## 10. Cookies

- **En la app** usamos solo cookies necesarias: mantener tu sesión, recordar este navegador para avisarte de ingresos desde dispositivos nuevos y saber de qué campaña o contador llegaste.
- **En el sitio público** ({sitio}) usamos además cookies de analítica de Google Analytics («_ga» y «_ga_…»). Guardan un identificador al azar de tu navegador, hasta por 2 años, para contar visitas sin saber quién eres. No las usamos para publicidad ni las unimos con tu cuenta de My House.

Puedes borrar o bloquear las cookies de analítica desde la configuración de tu navegador, o instalar el [complemento de Google para inhabilitar Analytics](https://tools.google.com/dlpage/gaoptout). El sitio y las calculadoras siguen funcionando igual. No usamos cookies de publicidad.

## 11. Cambios y vigencia

Esta política rige desde la fecha de la versión indicada arriba. Si la cambiamos de forma sustancial te avisaremos por correo o en la app y, cuando la ley lo exija, te pediremos aceptarla de nuevo.$md$,
   'Agregamos Sentry, el servicio que registra los errores técnicos de la app y del sitio (sin montos ni datos de tu cuenta).',
   'publicada', '2026-12-26', false, false, now(), 'Equipo My House', now(), now(), 'Sistema', 'Sistema')
on conflict (documento, version) do nothing;
