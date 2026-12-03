/* PEC · service worker: alertas push con la app cerrada y la app disponible con mala señal. */
const CACHE = 'pec-v4';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'data.js', 'auth.js', 'seed.js', 'config.js', 'ack.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/badge-96.png', 'img/pec-logo.jpg', 'vendor/supabase.min.js', 'vendor/simplewebauthn-browser.min.js'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

/* Red primero (para recibir siempre la última versión) y, sin señal, lo último guardado. */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/.netlify/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { title: 'Alerta PEC', body: e.data ? e.data.text() : '' }; }
  const opts = {
    body: d.body, tag: d.tag || 'pec', renotify: true, requireInteraction: !!d.urgent, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', 'img/pec-logo.jpg',
    vibrate: d.urgent ? [600, 200, 600, 200, 600, 200, 600] : [200], data: d,
    actions: d.needAck ? [{ action: 'camino', title: 'En camino' }, { action: 'nodisp', title: 'No disponible' }] : []
  };
  e.waitUntil(self.registration.showNotification(d.title || 'Alerta PEC', opts)
    .then(() => self.clients.matchAll({ type: 'window' })).then(cs => cs.forEach(c => c.postMessage({ type: 'pec-push', alert: d.alert }))));
});

self.addEventListener('notificationclick', e => {
  const d = e.notification.data || {}; e.notification.close();
  if (e.action && d.token && d.ackUrl) {
    e.waitUntil(fetch(d.ackUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: d.token, st: e.action }) })
      .then(r => self.registration.showNotification(r.ok ? 'Respuesta enviada a la sala' : 'No se pudo enviar la respuesta', { body: r.ok ? d.title : 'Abrí la app del PEC y respondé desde ahí.', tag: (d.tag || 'pec') + '-ok', icon: 'icons/icon-192.png' }))
      .catch(() => self.registration.showNotification('Sin conexión', { body: 'Abrí la app del PEC y respondé cuando tengas señal.', icon: 'icons/icon-192.png' })));
    return;
  }
  const url = d.url || './#alertas';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).origin === location.origin);
    return c ? c.focus().then(w => w && w.navigate ? w.navigate(url).catch(() => w) : w) : self.clients.openWindow(url);
  }));
});
