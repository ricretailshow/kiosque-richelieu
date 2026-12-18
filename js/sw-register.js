// ============================================================
// Enregistrement du service worker + mise en cache du contenu
// ============================================================

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').then(() => {
      cacheContentFiles();
    });
  });

  // Le kiosque reste allumé pendant des heures : on revérifie
  // périodiquement s'il y a du nouveau contenu, sans jamais
  // interrompre un visiteur en train de consulter un document.
  setInterval(cacheContentFiles, 5 * 60 * 1000); // toutes les 5 minutes
  window.addEventListener('online', cacheContentFiles);
}

async function cacheContentFiles() {
  try {
    const res = await fetch('content/content.json', { cache: 'no-store' });
    const content = await res.json();
    const files = [];
    // brand.documents est un objet { "Promo": [...], "Plano": [...] },
    // pas un tableau — Object.values() donne les tableaux de chaque
    // catégorie, qu'on aplatit ensuite. (Avant ce correctif, le
    // .forEach direct sur l'objet ne faisait rien silencieusement :
    // aucun PDF, logo ou vignette n'était jamais mis en cache pour le
    // mode hors-ligne.)
    (content.brands || []).forEach((brand) => {
      if (brand.logo) files.push(brand.logo);
      Object.values(brand.documents || {}).forEach((docs) => {
        (docs || []).forEach((doc) => {
          if (doc.file) files.push(doc.file);
          if (doc.thumb) files.push(doc.thumb);
        });
      });
    });

    // Images de l'écran de veille, pour qu'il fonctionne aussi hors-ligne.
    if (content.screensaver && content.screensaver.slides) {
      content.screensaver.slides.forEach((s) => files.push(s));
    }

    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'CACHE_CONTENT_FILES',
        files,
      });
    }
  } catch (e) {
    // Pas de réseau — on ne peut pas vérifier de nouveau contenu
    // maintenant, ce n'est pas grave, on réessaiera plus tard.
  }
}
