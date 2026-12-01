// Cache para funcionar offline. Aumente a versão ao publicar mudanças.
var CACHE = 'chaves-v12';
var FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/fonts.css', 'css/tokens.css', 'css/base.css', 'css/layout.css', 'css/components.css', 'css/motion.css',
  'js/core/dates.js', 'js/core/domain.js', 'js/core/storage.js', 'js/core/sections.js', 'js/core/activity.js', 'js/core/store.js', 'js/ui/theme.js',
  'js/ui/dom.js', 'js/ui/overlays.js', 'js/ui/motion.js', 'js/ui/components.js', 'js/ui/items-editor.js',
  'js/report/pdf-writer.js', 'js/report/daily-report.js', 'js/report/table-report.js', 'js/report/section-reports.js', 'js/report/zip.js', 'js/report/requisition-template.js', 'js/report/requisition-xlsx.js', 'js/platform.js', 'js/actions.js',
  'js/sheets/checkout.js', 'js/sheets/movement.js', 'js/sheets/key.js', 'js/sheets/meal.js', 'js/sheets/overtime.js', 'js/sheets/tool.js', 'js/sheets/loan.js', 'js/sheets/requisition.js', 'js/sheets/delivery.js', 'js/sheets/diary.js', 'js/sheets/absence.js', 'js/sheets/quick-add.js',
  'js/screens/home.js', 'js/screens/keys.js', 'js/screens/board.js', 'js/screens/reports.js', 'js/screens/history.js', 'js/screens/settings.js', 'js/screens/meals.js', 'js/screens/overtime.js', 'js/screens/tools.js', 'js/screens/requisitions.js', 'js/screens/deliveries.js', 'js/screens/diary.js', 'js/screens/absences.js',
  'js/main.js',
  'icons/icon.svg', 'icons/icon-foreground.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Rede primeiro (pega atualizações), cache se estiver offline
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); })
  );
});
