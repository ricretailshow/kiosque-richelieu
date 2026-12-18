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

const SHELL_CACHE = 'kiosk-shell-v3';
const CONTENT_CACHE = 'kiosk-content-v1';

const SHELL_FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/config.js',
  'js/i18n.js',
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

// Deux stratégies selon le type de fichier :
//
// - Code de l'appli (HTML/CSS/JS, le "squelette") : RÉSEAU D'ABORD.
//   On veut toujours la dernière version dès qu'il y a du Wi-Fi ;
//   le cache ne sert que de filet de sécurité si le réseau est hors
//   service. Sans ça, une mise à jour de code (comme un correctif de
//   bug) peut rester invisible indéfiniment sur un poste qui a déjà
//   visité le site, même après un rechargement complet.
//
// - Contenu (PDF/logos dans content/) : CACHE D'ABORD, réseau en
//   secours, avec mise à jour discrète en arrière-plan. Ces fichiers
//   sont gros et changent rarement — on privilégie la rapidité et le
//   fonctionnement hors-ligne.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const isContent = event.request.url.includes('/content/');

  if (isContent) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CONTENT_CACHE).then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request)) // hors-ligne : on retombe sur le cache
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
