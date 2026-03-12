// Clean-Ka UPA — Service Worker v1.0
const CACHE = 'cleankaupa-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json'
];

// Install
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

// Activate
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch — cache first, network fallback
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});

// Push Notifications
self.addEventListener('push', e => {
  let data = { title: 'Clean-Ka UPA', body: 'Nuevo cambio de estado en un salón', icon: './icon-192.png', badge: './icon-192.png' };
  try { if (e.data) data = { ...data, ...e.data.json() }; } catch {}
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon,
      badge: data.badge,
      vibrate: [200, 100, 200],
      tag: 'cleankaupa-notif',
      renotify: true,
      data: data.url || './'
    })
  );
});

// Notification click
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cls => {
      if (cls.length > 0) { cls[0].focus(); cls[0].navigate('./'); }
      else clients.openWindow('./');
    })
  );
});

// Background Sync — enviar reportes offline
self.addEventListener('sync', e => {
  if (e.tag === 'sync-reportes') {
    e.waitUntil(syncPendingReportes());
  }
});

async function syncPendingReportes() {
  // Cuando vuelva la conexión, notifica a todos los clientes
  const cls = await clients.matchAll({ type: 'window' });
  cls.forEach(c => c.postMessage({ type: 'SYNC_DONE' }));
}
