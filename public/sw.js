// 앱 화면을 기기에 보관해, 서버가 잠들어 있어도 바로 열린다. __VER__는 서버가 파일 내용으로 채운다.
const NAME = 'praise-__VER__', FONT = 'praise-fonts';
const FILES = ['/index.html', '/style.css', '/app.js', '/library.js', '/bg.js', '/split.js', '/qrcode.js', '/icon.svg', '/icon-192.png', '/icon-180.png', '/manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('praise-') && k !== NAME && k !== FONT).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(caches.open(FONT).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()).catch(() => {}); return r; })));
  if (u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const page = e.request.mode === 'navigate' && (u.pathname === '/' || u.pathname === '/lead' || /^\/\d{5}(\/(screen|board))?$/.test(u.pathname));
  const key = page ? '/index.html' : FILES.includes(u.pathname) ? u.pathname : null;
  if (key) e.respondWith(caches.open(NAME).then(c => c.match(key)).then(r => r || fetch(e.request)));
});
