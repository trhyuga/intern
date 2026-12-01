// ============================================================
//  service worker：いつもネットから取りに行き、つながらないときだけ保存しておいたものを使う
//  （更新はすぐ反映され、電波が切れても起動できる。Android ではホーム画面への追加の案内にも要る）
//  版を上げたら CACHE の名前を変える。古い保存は消える
// ============================================================
const CACHE = 'ashen-v12';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ashen-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return; // 文字のフォントなど、ほかのサイトのものは触らない
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); }
    return res;
  }).catch(() => caches.match(req)));
});
