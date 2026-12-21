/* Service worker de Mi Cartera: deja abrir la app sin internet.
   Las llamadas al servidor de cuentas (otro origen) nunca se guardan. */
const VERSION = 'mi-cartera-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  const url = new URL(peticion.url);
  if (peticion.method !== 'GET' || url.origin !== self.location.origin) return;
  // El video se pide por pedazos: guardarlo a medias impide que el iPhone lo reproduzca.
  if (peticion.headers.has('range') || url.pathname.endsWith('.mp4')) return;

  // Páginas: primero la red (así se ve siempre la versión nueva); sin internet, la copia guardada.
  if (peticion.mode === 'navigate') {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(VERSION).then((c) => c.put('/', copia));
          return respuesta;
        })
        .catch(() => caches.match('/').then((r) => r || Response.error())),
    );
    return;
  }

  // Archivos (scripts, imágenes, fuentes): la copia guardada y se actualiza en segundo plano.
  evento.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(peticion).then((guardada) => {
        const nueva = fetch(peticion)
          .then((respuesta) => {
            if (respuesta.ok) cache.put(peticion, respuesta.clone());
            return respuesta;
          })
          .catch(() => guardada || Response.error());
        return guardada || nueva;
      }),
    ),
  );
});

self.addEventListener('push', (evento) => {
  const aviso = evento.data ? evento.data.json() : {};
  evento.waitUntil(
    self.registration.showNotification(aviso.titulo || 'Mi Cartera', { body: aviso.cuerpo || '', icon: '/icon-192.png', badge: '/icon-192.png' }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((ventanas) => (ventanas[0] ? ventanas[0].focus() : self.clients.openWindow('/'))),
  );
});
