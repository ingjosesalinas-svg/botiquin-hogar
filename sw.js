const V = 'bh-v4', DATA = 'bh-data';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V && n !== DATA).map(n => caches.delete(n)))).then(() => clients.claim())); });
// Cache primero; CDN (Tailwind, Lucide, fuentes) se guarda al primer uso y luego funciona sin internet
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match('./index.html'))));
});
// Recordatorios: la app envía la lista; el SW intenta avisar en segundo plano (mejor esfuerzo, depende de Chrome)
self.addEventListener('message', e => {
  if (e.data?.type === 'SYNC_REMINDERS')
    e.waitUntil(caches.open(DATA).then(c => c.put('/reminders', new Response(JSON.stringify(e.data.reminders)))));
});
async function checkDue() {
  const r = await (await caches.open(DATA)).match('/reminders'); if (!r) return;
  const list = await r.json(), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  for (const m of list) {
    if (!m.active || !m.time) continue;
    const [h, mi] = m.time.split(':').map(Number), d = nowMin - (h * 60 + mi);
    if (d >= 0 && d <= 15) await self.registration.showNotification('💊 ' + m.medName, { body: (m.profileName || '') + ' • ' + (m.doseNote || ''), tag: m.id, requireInteraction: true });
  }
}
self.addEventListener('periodicsync', e => { if (e.tag === 'check-reminders') e.waitUntil(checkDue()); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow('./')); });
