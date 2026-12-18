// ============================================================
// Kiosque Richelieu — logique de l'application
// ============================================================
// Trois écrans (comme les 3 pages du QStackedWidget de l'ancienne
// version PyQt) : marques -> documents -> visionneuse PDF.
// Tout le contenu (marques, documents) vient de content/content.json
// pour qu'on puisse le mettre à jour sans toucher au code.
// ============================================================

const screens = {
  brands: document.getElementById('screen-brands'),
  documents: document.getElementById('screen-documents'),
  viewer: document.getElementById('screen-viewer'),
};

function showScreen(name) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  screens[name].classList.add('active');
  // Peu importe comment on change d'écran, la modale de courriel ne doit
  // jamais rester accrochée par-dessus un autre écran.
  const modal = document.getElementById('email-modal');
  if (modal) modal.hidden = true;
}

let CONTENT = { brands: [] };
let currentBrand = null;
let currentDoc = null;

// ------------------------------------------------------------
// Chargement du contenu
// ------------------------------------------------------------
async function loadContent() {
  try {
    // "no-store" : on veut toujours vérifier s'il y a du nouveau
    // contenu quand on est en ligne, plutôt que de se fier à un
    // vieux cache HTTP du navigateur (le service worker gère déjà
    // le mode hors-ligne séparément, voir js/sw-register.js).
    const res = await fetch('content/content.json', { cache: 'no-store' });
    CONTENT = await res.json();
  } catch (e) {
    // Pas de réseau : on retombe sur ce que le service worker a
    // en cache (il intercepte cette même requête, voir service-worker.js).
    try {
      const res = await fetch('content/content.json');
      CONTENT = await res.json();
    } catch (e2) {
      console.error('Impossible de charger content.json', e2);
      CONTENT = { brands: [] };
    }
  }
  renderBrands();
}

// ------------------------------------------------------------
// Écran 1 : marques
// ------------------------------------------------------------
function brandDocCount(brand) {
  const docs = brand.documents || {};
  return Object.values(docs).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
}

function renderBrands() {
  const grid = document.getElementById('brand-grid');
  const empty = document.getElementById('brands-empty');
  grid.innerHTML = '';

  // Une marque sans aucun document (dans aucune catégorie) reste masquée,
  // comme dans la version Python d'origine.
  const visibleBrands = (CONTENT.brands || []).filter((b) => brandDocCount(b) > 0);

  if (visibleBrands.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  visibleBrands.forEach((brand) => {
    const btn = document.createElement('button');
    btn.className = 'brand-btn';
    const scale = brand.logoScale || 1;
    const maxHeight = Math.round(90 * scale);
    btn.innerHTML = `<img src="${brand.logo}" alt="${brand.name}" style="max-height:${maxHeight}px" onerror="this.outerHTML='${brand.name}'">`;
    btn.addEventListener('click', () => openBrand(brand));
    grid.appendChild(btn);
  });
}

function openBrand(brand) {
  currentBrand = brand;

  // Le vrai logo de la marque en en-tête, pas juste le nom écrit
  // (comme DocPageLogoLabel dans l'ancienne version).
  const titleEl = document.getElementById('brand-title');
  const scale = brand.logoScale || 1;
  const maxHeight = Math.round(56 * scale);
  titleEl.innerHTML = `<img src="${brand.logo}" alt="${brand.name}" style="max-height:${maxHeight}px" onerror="this.outerHTML='${brand.name}'">`;

  renderCategoryQuickActions(brand);
  renderDocuments(brand);
  showScreen('documents');
}

// ------------------------------------------------------------
// Boutons rapides "Promo" / "Plano" en haut de la page de marque :
// un clic amène directement au PDF s'il n'y en a qu'un dans la
// catégorie, sinon défile jusqu'à la section de cette catégorie.
// ------------------------------------------------------------
function renderCategoryQuickActions(brand) {
  const row = document.getElementById('category-quick-actions');
  row.innerHTML = '';

  const categories = CONTENT.categories || Object.keys(brand.documents || {});
  categories.forEach((cat) => {
    const docs = (brand.documents && brand.documents[cat]) || [];
    if (docs.length === 0) return;

    const btn = document.createElement('button');
    btn.className = 'category-quick-btn';
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      if (docs.length === 1) {
        openDocument(docs[0]);
      } else {
        const section = document.getElementById('cat-section-' + cat);
        if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    row.appendChild(btn);
  });

  row.hidden = row.children.length === 0;
}

// ------------------------------------------------------------
// Écran 2 : documents de la marque
// ------------------------------------------------------------
function renderDocuments(brand) {
  const list = document.getElementById('doc-list');
  list.innerHTML = '';

  const categories = CONTENT.categories || Object.keys(brand.documents || {});
  const hasAny = brandDocCount(brand) > 0;

  if (!hasAny) {
    const p = document.createElement('p');
    p.className = 'empty-msg';
    p.textContent = 'Aucun document disponible pour cette marque.';
    list.appendChild(p);
    return;
  }

  categories.forEach((cat) => {
    const docs = (brand.documents && brand.documents[cat]) || [];
    if (docs.length === 0) return;

    const header = document.createElement('h2');
    header.className = 'category-title';
    header.id = 'cat-section-' + cat;
    header.textContent = cat;
    list.appendChild(header);

    docs.forEach((doc) => {
      const btn = document.createElement('button');
      btn.className = 'doc-btn';
      const thumbHtml = doc.thumb
        ? `<img class="doc-thumb" src="${doc.thumb}" alt="" loading="lazy">`
        : `<span class="doc-thumb doc-thumb-fallback"></span>`;
      btn.innerHTML = `${thumbHtml}<span class="doc-title">${doc.title}</span>`;
      btn.addEventListener('click', () => openDocument(doc));
      list.appendChild(btn);
    });
  });
}

// ------------------------------------------------------------
// Écran 3 : visionneuse PDF
// ------------------------------------------------------------
function openDocument(doc) {
  currentDoc = doc;
  document.getElementById('viewer-title').textContent = doc.title;
  document.getElementById('pdf-frame').src = doc.file;
  showScreen('viewer');
}

document.getElementById('back-to-brands').addEventListener('click', () => showScreen('brands'));
document.getElementById('back-to-docs').addEventListener('click', () => {
  document.getElementById('pdf-frame').src = 'about:blank';
  showScreen('documents');
});

// ------------------------------------------------------------
// Envoi par courriel
// ------------------------------------------------------------
const emailModal = document.getElementById('email-modal');
const emailInput = document.getElementById('email-input');
const emailStatus = document.getElementById('email-status');

document.getElementById('send-email-btn').addEventListener('click', () => {
  emailInput.value = '';
  emailStatus.textContent = '';
  emailModal.hidden = false;
  emailInput.focus(); // déclenche le clavier tactile sur un poste tactile bien configuré
});

document.getElementById('email-cancel').addEventListener('click', () => {
  emailModal.hidden = true;
});

// Cliquer sur le fond sombre (en dehors de la boîte) ferme aussi la modale.
emailModal.addEventListener('click', (ev) => {
  if (ev.target === emailModal) {
    emailModal.hidden = true;
  }
});

document.getElementById('email-send').addEventListener('click', async () => {
  const email = emailInput.value.trim();
  if (!email || !email.includes('@')) {
    emailStatus.textContent = 'Entrez une adresse courriel valide.';
    return;
  }

  const relayUrl = window.KIOSK_CONFIG && window.KIOSK_CONFIG.RELAY_URL;
  if (!relayUrl) {
    emailStatus.textContent = "L'envoi par courriel n'est pas encore configuré.";
    setTimeout(() => { emailModal.hidden = true; }, 2500);
    return;
  }

  emailStatus.textContent = 'Envoi en cours...';
  const payload = {
    email,
    brand: currentBrand ? currentBrand.name : '',
    title: currentDoc ? currentDoc.title : '',
    fileUrl: new URL(currentDoc.file, window.location.href).toString(),
  };

  try {
    const res = await fetch(relayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    emailStatus.textContent = 'Envoyé! Fermeture automatique...';
    setTimeout(() => { emailModal.hidden = true; }, 1500);
  } catch (e) {
    // Hors-ligne ou erreur du relais : on garde la demande en
    // mémoire locale et on retente automatiquement au retour du réseau.
    queueFailedSend(payload);
    emailStatus.textContent = "Pas de connexion pour l'instant — l'envoi se fera automatiquement dès que possible.";
    setTimeout(() => { emailModal.hidden = true; }, 2500);
  }
});

// ------------------------------------------------------------
// File d'attente pour les envois ratés faute de réseau
// ------------------------------------------------------------
const QUEUE_KEY = 'kiosk-pending-emails';

function queueFailedSend(payload) {
  const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  queue.push(payload);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

async function flushQueue() {
  const relayUrl = window.KIOSK_CONFIG && window.KIOSK_CONFIG.RELAY_URL;
  if (!relayUrl) return;
  let queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  if (queue.length === 0) return;

  const remaining = [];
  for (const payload of queue) {
    try {
      const res = await fetch(relayUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
    } catch (e) {
      remaining.push(payload);
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
}

window.addEventListener('online', flushQueue);

// ------------------------------------------------------------
// Bannière d'état (discrète, en bas de l'écran)
// ------------------------------------------------------------
const banner = document.getElementById('status-banner');
function showBanner(text, ms) {
  banner.textContent = text;
  banner.hidden = false;
  if (ms) setTimeout(() => { banner.hidden = true; }, ms);
}
window.addEventListener('offline', () => showBanner('Connexion internet perdue — le kiosque continue de fonctionner hors-ligne.'));
window.addEventListener('online', () => showBanner('Connexion rétablie.', 3000));

// ------------------------------------------------------------
// Démarrage
// ------------------------------------------------------------
loadContent();
flushQueue();
if (navigator.onLine === false) {
  showBanner('Mode hors-ligne.', 4000);
}
