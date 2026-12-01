// Service worker del panel instalado como app (thesortty.dev/dashboard).
// 1) Recibe las notificaciones del servidor.
// 2) Guarda la "cáscara" de la app (la página /dashboard y sus archivos estáticos) para
//    que abra sin internet. NUNCA guarda /api/*: los datos viven en el dispositivo solo
//    en el localStorage de la app (último estado y tareas), no en esta caché.

const CACHE = 'littlemc-cascara-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('littlemc-') && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // La página: primero la red (versión nueva y sesión de Access); sin red, la guardada.
  if (req.mode === 'navigate' && url.pathname.startsWith('/dashboard')) {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok && res.type === 'basic' && !res.redirected) {
            const c = await caches.open(CACHE);
            await c.put('/dashboard', res.clone());
          }
          return res;
        } catch {
          return (await caches.match('/dashboard')) || Response.error();
        }
      })(),
    );
    return;
  }

  // Archivos con hash en el nombre: nunca cambian, se sirven de la caché.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      (async () => {
        const c = await caches.open(CACHE);
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') await c.put(req, res.clone());
        return res;
      })(),
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'littlemc', body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'littlemc', {
      body: data.body || '',
      tag: data.tag,
      renotify: Boolean(data.tag),
      icon: '/icons/littlemc-192.png',
      badge: '/icons/littlemc-192.png',
      data: { url: data.url || '/dashboard' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Solo se abren páginas del propio panel.
  const target = new URL(event.notification.data?.url || '/dashboard', self.location.origin);
  const url = target.origin === self.location.origin && target.pathname.startsWith('/dashboard') ? target.href : `${self.location.origin}/dashboard`;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).pathname.startsWith('/dashboard'));
      if (open) return open.focus();
      return self.clients.openWindow(url);
    })(),
  );
});
