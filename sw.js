/*
 * sw.js —— 离线小管家：把网页存一份在手机里，没网也能打开；也负责接住「分享」进来的截图
 * 每次更新代码，把 VERSION 和 app.js 里的版本号一起 +1。
 * 同一个网址下还有别的网页（随摊记），只清自己名字开头的旧文件，别碰人家的。
 */
var VERSION = 'yanji-v3';
var FILES = ['./', './index.html', './style.css', './core.js', './store.js', './icons.js', './app.js', './pages.js', './when.js', './entry.js', './mine.js', './check.js', './tidy.js', './ai-core.js', './ai.js', './manifest.json',
  './icons/yanji-180.png', './icons/yanji-192.png', './icons/yanji-512.png', './fonts/barlow-500.woff2', './fonts/barlow-600.woff2', './fonts/barlow-700.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES.map(function (u) { return new Request(u, { cache: 'reload' }); })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^yanji-v/.test(k) && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (r.method === 'POST' && /\/share$/.test(u.pathname)) { e.respondWith(share(r)); return; }
  if (r.method !== 'GET') return;
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(r, { ignoreSearch: true }).then(function (hit) { return hit || fetch(r); });
  }));
});
function share(r) {
  return r.formData().then(function (d) {
    return caches.delete('yanji-share').then(function () { return caches.open('yanji-share'); }).then(function (k) {
      var t = ['title', 'text', 'url'].map(function (n) { return d.get(n) || ''; }).filter(Boolean).join('\n'), jobs = d.getAll('shots').filter(function (f) { return f && f.size; }).slice(0, 6).map(function (f, i) { return k.put('./__share/' + i, new Response(f, { headers: { 'Content-Type': f.type || 'image/png' } })); });
      if (t) jobs.push(k.put('./__share/text', new Response(t)));
      return Promise.all(jobs);
    });
  }).then(function () { return Response.redirect('./?share=1', 303); }, function () { return Response.redirect('./', 303); });
}
