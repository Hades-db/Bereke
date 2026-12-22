const C = 'bereke-v16', SHELL = ['index.html', 'admin.html', 'seller.js', 'shop-join.js', 'xlsx.js', 'style.css', 'api.js', 'art.js', 'auth.js', 'kyc.js', 'scan.js', 'orders.js', 'vendor/qrcode.js', 'vendor/jsQR.js', 'notify.js', 'pay.js', 'mock.js', 'app.js', 'demo-history.json', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x))))));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.includes('/api/')) return; // API всегда по сети
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});

// нажатие на системное уведомление открывает приложение
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow('./index.html'))));
});
