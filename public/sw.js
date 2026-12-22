// Service worker de My House.
// - Navegación: siempre red; sin conexión muestra /sin-conexion.
// - Archivos estáticos con hash (/_next/static, /iconos): caché primero.
// - Nunca guarda en caché páginas ni datos: la información financiera no se queda en el dispositivo.
// - Compartir a My House (share_target del manifest): el archivo compartido se guarda solo hasta que Registrar lo
//   toma (lo borra al leerlo) y se abre Registrar → «Foto o PDF».
const VERSION = "v2";
const COMPARTIDO = "my-house-compartido";
const CACHE = `my-house-${VERSION}`;
const PRECARGA = ["/sin-conexion", "/iconos/icono-192.png", "/iconos/icono.svg"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k.startsWith("my-house-") && k !== CACHE && k !== COMPARTIDO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Guarda lo compartido (máx. 5 archivos, como Registrar) y abre Registrar → «Foto o PDF». */
async function recibirCompartido(request) {
  try {
    const datos = await request.formData();
    const archivos = datos.getAll("archivos").filter((a) => a instanceof File).slice(0, 5);
    await caches.delete(COMPARTIDO);
    const cache = await caches.open(COMPARTIDO);
    await Promise.all(
      archivos.map((a, i) =>
        cache.put(`/compartido/${i}`, new Response(a, { headers: { "content-type": a.type || "application/octet-stream", "x-nombre": encodeURIComponent(a.name || `compartido-${i}`) } })),
      ),
    );
  } catch {
    // Si no se pudo leer, Registrar abre igual en «Foto o PDF» para elegir el archivo a mano.
  }
  return Response.redirect("/rapido?modo=foto&compartido=1", 303);
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.method === "POST" && url.pathname === "/compartir") {
    evento.respondWith(recibirCompartido(request));
    return;
  }
  if (request.method !== "GET") return;

  if (request.mode === "navigate") {
    evento.respondWith(fetch(request).catch(() => caches.match("/sin-conexion")));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/iconos/")) {
    evento.respondWith(
      caches.match(request).then(
        (guardado) =>
          guardado ||
          fetch(request).then((respuesta) => {
            if (respuesta.ok) {
              const copia = respuesta.clone();
              caches.open(CACHE).then((c) => c.put(request, copia));
            }
            return respuesta;
          }),
      ),
    );
  }
});
