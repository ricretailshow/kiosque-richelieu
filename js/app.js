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
  // Peu importe comment on change d'écran, aucune modale ne doit
  // rester accrochée par-dessus un autre écran.
  const emailM = document.getElementById('email-modal');
  const cartM = document.getElementById('cart-modal');
  if (emailM) emailM.hidden = true;
  if (cartM) cartM.hidden = true;
}

let CONTENT = { brands: [] };
let currentBrand = null;
let currentDoc = null;

// pendingSend décrit ce que la modale de courriel doit envoyer quand on
// clique "Envoyer" : soit un seul document (depuis la visionneuse), soit
// tout le panier (depuis la modale panier).
let pendingSend = null;

// ------------------------------------------------------------
// Panier : permet de sélectionner plusieurs documents et de les
// envoyer en un seul courriel, comme l'ancien "panier" de la
// version PyQt (avec le même avertissement au-delà de 10 Mo).
// ------------------------------------------------------------
const CART_SIZE_WARNING_BYTES = 10 * 1024 * 1024;
let cart = new Map(); // clé = doc.file, valeur = { brand, title, file, sizeBytes }

function cartTotalBytes() {
  let total = 0;
  cart.forEach((item) => { total += item.sizeBytes || 0; });
  return total;
}

function formatSize(bytes) {
  if (!bytes) return '0 Mo';
  const mo = bytes / (1024 * 1024);
  return (mo < 0.1 ? '< 0.1' : mo.toFixed(1)) + ' Mo';
}

function updateCartBar() {
  const bar = document.getElementById('cart-bar');
  const count = cart.size;
  bar.hidden = count === 0;
  document.getElementById('cart-bar-count').textContent = count;
  document.getElementById('cart-bar-size').textContent = formatSize(cartTotalBytes());
}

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
    p.textContent = t('noDocsForBrand');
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
      const row = document.createElement('div');
      row.className = 'doc-row';

      const btn = document.createElement('button');
      btn.className = 'doc-btn';
      const thumbHtml = doc.thumb
        ? `<img class="doc-thumb" src="${doc.thumb}" alt="" loading="lazy">`
        : `<span class="doc-thumb doc-thumb-fallback"></span>`;
      btn.innerHTML = `${thumbHtml}<span class="doc-title">${doc.title}</span>`;
      btn.addEventListener('click', () => openDocument(doc));

      // Bouton panier séparé : ajoute/retire ce document sans ouvrir
      // la visionneuse (stopPropagation pour ne pas déclencher btn).
      const cartBtn = document.createElement('button');
      cartBtn.className = 'doc-cart-btn';
      cartBtn.type = 'button';
      const syncCartBtn = () => {
        const inCart = cart.has(doc.file);
        cartBtn.textContent = inCart ? '✓' : '+';
        cartBtn.classList.toggle('doc-cart-btn-active', inCart);
        cartBtn.setAttribute('aria-label', inCart ? t('removeFromCart') : t('addToCart'));
      };
      cartBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (cart.has(doc.file)) {
          cart.delete(doc.file);
        } else {
          cart.set(doc.file, {
            brand: brand.name,
            title: doc.title,
            file: doc.file,
            sizeBytes: doc.sizeBytes || 0,
          });
        }
        syncCartBtn();
        updateCartBar();
      });
      syncCartBtn();

      row.appendChild(btn);
      row.appendChild(cartBtn);
      list.appendChild(row);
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

// ------------------------------------------------------------
// Modale panier : revoir, retirer, vider ou envoyer la sélection
// ------------------------------------------------------------
const cartModal = document.getElementById('cart-modal');

function renderCartModal() {
  const container = document.getElementById('cart-items');
  container.innerHTML = '';

  if (cart.size === 0) {
    container.innerHTML = `<p class="empty-msg">${t('cartEmpty')}</p>`;
  } else {
    cart.forEach((item, key) => {
      const row = document.createElement('div');
      row.className = 'cart-row';
      row.innerHTML = `
        <span class="cart-row-title">${item.brand} — ${item.title}</span>
        <span class="cart-row-size">${formatSize(item.sizeBytes)}</span>
      `;
      const removeBtn = document.createElement('button');
      removeBtn.className = 'cart-row-remove';
      removeBtn.type = 'button';
      removeBtn.textContent = '✕';
      removeBtn.setAttribute('aria-label', t('remove'));
      removeBtn.addEventListener('click', () => {
        cart.delete(key);
        renderCartModal();
        updateCartBar();
      });
      row.appendChild(removeBtn);
      container.appendChild(row);
    });
  }

  const total = cartTotalBytes();
  const totalEl = document.getElementById('cart-total');
  totalEl.textContent = t('total')(formatSize(total));
  totalEl.classList.toggle('cart-total-warning', total > CART_SIZE_WARNING_BYTES);
  if (total > CART_SIZE_WARNING_BYTES) {
    totalEl.textContent += t('bigSendWarning');
  }
}

document.getElementById('cart-bar').addEventListener('click', () => {
  renderCartModal();
  cartModal.hidden = false;
});
document.getElementById('cart-close').addEventListener('click', () => { cartModal.hidden = true; });
document.getElementById('cart-clear').addEventListener('click', () => {
  cart.clear();
  renderCartModal();
  updateCartBar();
  // Les boutons "+/✓" déjà affichés dans la liste de documents doivent
  // revenir à l'état "+" — le plus simple et le plus sûr est de
  // réafficher la liste de la marque courante si on y est encore.
  if (currentBrand) renderDocuments(currentBrand);
});
cartModal.addEventListener('click', (ev) => {
  if (ev.target === cartModal) cartModal.hidden = true;
});

document.getElementById('cart-send').addEventListener('click', () => {
  if (cart.size === 0) return;
  pendingSend = { mode: 'cart', items: Array.from(cart.values()) };
  cartModal.hidden = true;
  document.getElementById('email-modal-title').textContent = t('emailModalTitleCart')(cart.size);
  emailInput.value = '';
  emailStatus.textContent = '';
  emailModal.hidden = false;
  emailInput.focus();
});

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
  pendingSend = { mode: 'single', doc: currentDoc, brand: currentBrand };
  document.getElementById('email-modal-title').textContent = t('emailModalTitleSingle');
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
    emailStatus.textContent = t('invalidEmail');
    return;
  }

  const relayUrl = window.KIOSK_CONFIG && window.KIOSK_CONFIG.RELAY_URL;
  if (!relayUrl) {
    emailStatus.textContent = t('notConfigured');
    setTimeout(() => { emailModal.hidden = true; }, 2500);
    return;
  }

  emailStatus.textContent = t('sending');

  // Deux formes de payload selon l'origine de l'envoi : un seul document
  // (depuis la visionneuse) ou plusieurs (depuis le panier). Le relais
  // (pas encore construit) devra gérer les deux — voir README.
  const send = pendingSend || { mode: 'single', doc: currentDoc, brand: currentBrand };
  const payload = send.mode === 'cart'
    ? { email, items: send.items.map((it) => ({
        brand: it.brand,
        title: it.title,
        fileUrl: new URL(it.file, window.location.href).toString(),
      })) }
    : {
        email,
        brand: send.brand ? send.brand.name : '',
        title: send.doc ? send.doc.title : '',
        fileUrl: new URL(send.doc.file, window.location.href).toString(),
      };

  try {
    const res = await fetch(relayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    // Le relais a répondu (bon ou mauvais signe) — ce n'est PAS un
    // problème de réseau, donc inutile de remettre ça en file d'attente
    // hors-ligne : on affiche directement la vraie raison de l'échec.
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).error || ''; } catch (e2) { /* réponse non-JSON */ }
      emailStatus.textContent = detail || `Erreur du serveur (${res.status}).`;
      setTimeout(() => { emailModal.hidden = true; }, 4000);
      return;
    }

    emailStatus.textContent = t('sentClosing');
    if (send.mode === 'cart') {
      cart.clear();
      updateCartBar();
      if (currentBrand) renderDocuments(currentBrand);
    }
    setTimeout(() => { emailModal.hidden = true; }, 1500);
  } catch (e) {
    // Ici, par contre, fetch() lui-même a échoué AVANT d'obtenir une
    // réponse : vraie panne réseau (ou le relais est injoignable). On
    // garde la demande en mémoire locale et on retente automatiquement
    // au retour du réseau.
    queueFailedSend(payload);
    emailStatus.textContent = t('offlineQueued');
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
window.addEventListener('offline', () => showBanner(t('offlineBanner')));
window.addEventListener('online', () => showBanner(t('onlineBanner'), 3000));

// ------------------------------------------------------------
// Changement de langue : ce que js/i18n.js appelle après avoir basculé
// FR/EN et retraduit les éléments statiques, pour que le contenu généré
// dynamiquement (listes, modale panier) suive aussi.
// ------------------------------------------------------------
function onLanguageChanged() {
  if (currentBrand && screens.documents.classList.contains('active')) {
    renderDocuments(currentBrand);
  }
  if (!cartModal.hidden) renderCartModal();
}

// ------------------------------------------------------------
// Écran de veille : après une période d'inactivité (voir
// content.json -> screensaver.idleTimeoutSeconds, 120s par défaut),
// on revient à l'écran des marques et on affiche un diaporama des
// images de content.json -> screensaver.slides (générées depuis les
// PDF du dossier Veille). S'il n'y en a aucune, on affiche simplement
// le logo de l'entreprise, comme dans l'ancienne version. N'importe
// quelle interaction (toucher, clic, touche, mouvement) referme
// l'écran de veille.
// ------------------------------------------------------------
const screensaverEl = document.getElementById('screensaver');
const screensaverImg = document.getElementById('screensaver-img');
const screensaverFallback = document.getElementById('screensaver-fallback-logo');
let idleTimer = null;
let slideTimer = null;
let slideIndex = 0;

function startScreensaver() {
  const cfg = CONTENT.screensaver || {};
  const slides = cfg.slides || [];

  showScreen('brands');
  document.getElementById('pdf-frame').src = 'about:blank';
  cart.clear();
  updateCartBar();

  if (slides.length === 0) {
    screensaverImg.hidden = true;
    screensaverFallback.hidden = false;
  } else {
    screensaverFallback.hidden = true;
    screensaverImg.hidden = false;
    slideIndex = 0;
    screensaverImg.src = slides[slideIndex];
    const slideMs = (cfg.slideSeconds || 120) * 1000;
    if (slides.length > 1) {
      slideTimer = setInterval(() => {
        slideIndex = (slideIndex + 1) % slides.length;
        screensaverImg.src = slides[slideIndex];
      }, slideMs);
    }
  }

  screensaverEl.hidden = false;
}

function stopScreensaver() {
  if (screensaverEl.hidden) return;
  screensaverEl.hidden = true;
  if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
}

function resetIdleTimer() {
  if (!screensaverEl.hidden) stopScreensaver();
  if (idleTimer) clearTimeout(idleTimer);
  const seconds = (CONTENT.screensaver && CONTENT.screensaver.idleTimeoutSeconds) || 120;
  idleTimer = setTimeout(startScreensaver, seconds * 1000);
}

['click', 'touchstart', 'mousemove', 'keydown'].forEach((evt) => {
  window.addEventListener(evt, resetIdleTimer, { passive: true });
});

// ------------------------------------------------------------
// Démarrage
// ------------------------------------------------------------
loadContent().then(resetIdleTimer);
flushQueue();
if (navigator.onLine === false) {
  showBanner(t('offlineMode'), 4000);
}
