// ============================================================
// Service worker — cache hors-ligne du kiosque
// ============================================================
// Principe : tout ce qui est listé ci-dessous (le "squelette" de
// l'appli + le contenu décrit dans content/content.json) est mis
// en cache localement. Le kiosque s'affiche donc correctement
// même sans Wi-Fi au démarrage. Quand une connexion existe, on
// vérifie en arrière-plan si content.json a changé et on met à
// jour le cache sans rien casser pour l'utilisateur en cours.
// ============================================================

const SHELL_CACHE = 'kiosk-shell-v1';
const CONTENT_CACHE = 'kiosk-content-v1';

const SHELL_FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/config.js',
  'js/app.js',
  'js/sw-register.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((n) => n !== SHELL_CACHE && n !== CONTENT_CACHE)
          .map((n) => caches.delete(n))
      )
    )
  );
  self.clients.claim();
});

// Stratégie : cache d'abord, réseau en secours. Si le réseau répond,
// on met discrètement à jour le cache pour la prochaine visite
// ("stale-while-revalidate") — utile pour que le code de l'appli
// lui-même (pas juste le contenu) se mette à jour tout seul.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            const cacheName = event.request.url.includes('/content/')
              ? CONTENT_CACHE
              : SHELL_CACHE;
            caches.open(cacheName).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached); // pas de réseau : on garde ce qu'on a

      return cached || networkFetch;
    })
  );
});

// Message envoyé par js/sw-register.js quand content.json a changé :
// on télécharge et on met en cache les nouveaux fichiers (logos, PDF).
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CACHE_CONTENT_FILES') {
    const files = event.data.files || [];
    caches.open(CONTENT_CACHE).then((cache) => {
      files.forEach((file) => {
        fetch(file, { cache: 'no-store' })
          .then((res) => { if (res.ok) cache.put(file, res); })
          .catch(() => {});
      });
    });
  }
});
