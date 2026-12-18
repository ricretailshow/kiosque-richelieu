// ============================================================
// Traductions FR / EN de l'interface (pas du contenu : les PDF et
// leurs titres restent dans la langue où ils ont été fournis).
// ============================================================

const I18N = {
  fr: {
    chooseBrand: 'Choisissez une marque',
    noContent: 'Aucun contenu disponible pour le moment.',
    noDocsForBrand: 'Aucun document disponible pour cette marque.',
    backToBrands: '⬅ Retour aux marques',
    close: '⬅ Fermer',
    close2: 'Fermer',
    sendEmail: '✉ Envoyer par courriel',
    emailModalTitleSingle: 'Envoyer ce document par courriel',
    emailModalTitleCart: (n) => `Envoyer ces ${n} documents par courriel`,
    emailPlaceholder: 'adresse@courriel.com',
    cancel: 'Annuler',
    send: 'Envoyer',
    invalidEmail: 'Entrez une adresse courriel valide.',
    notConfigured: "L'envoi par courriel n'est pas encore configuré.",
    sending: 'Envoi en cours...',
    sentClosing: 'Envoyé! Fermeture automatique...',
    offlineQueued: "Pas de connexion pour l'instant — l'envoi se fera automatiquement dès que possible.",
    myCart: 'Mon panier',
    cartEmpty: 'Panier vide.',
    clear: 'Vider',
    sendCart: '✉ Envoyer le panier',
    total: (s) => `Total : ${s}`,
    bigSendWarning: ' — gros envoi, ça peut prendre plus de temps.',
    cartBarLabel: 'document(s)',
    addToCart: 'Ajouter au panier',
    removeFromCart: 'Retirer du panier',
    remove: 'Retirer',
    offlineBanner: 'Connexion internet perdue — le kiosque continue de fonctionner hors-ligne.',
    onlineBanner: 'Connexion rétablie.',
    offlineMode: 'Mode hors-ligne.',
  },
  en: {
    chooseBrand: 'Choose a brand',
    noContent: 'No content available at the moment.',
    noDocsForBrand: 'No documents available for this brand.',
    backToBrands: '⬅ Back to brands',
    close: '⬅ Close',
    close2: 'Close',
    sendEmail: '✉ Send by email',
    emailModalTitleSingle: 'Send this document by email',
    emailModalTitleCart: (n) => `Send these ${n} documents by email`,
    emailPlaceholder: 'email@address.com',
    cancel: 'Cancel',
    send: 'Send',
    invalidEmail: 'Enter a valid email address.',
    notConfigured: 'Email sending is not configured yet.',
    sending: 'Sending...',
    sentClosing: 'Sent! Closing automatically...',
    offlineQueued: 'No connection right now — it will be sent automatically as soon as possible.',
    myCart: 'My cart',
    cartEmpty: 'Cart is empty.',
    clear: 'Clear',
    sendCart: '✉ Send cart',
    total: (s) => `Total: ${s}`,
    bigSendWarning: ' — large send, this may take longer.',
    cartBarLabel: 'document(s)',
    addToCart: 'Add to cart',
    removeFromCart: 'Remove from cart',
    remove: 'Remove',
    offlineBanner: 'Internet connection lost — the kiosk keeps working offline.',
    onlineBanner: 'Connection restored.',
    offlineMode: 'Offline mode.',
  },
};

function getLang() {
  return localStorage.getItem('kiosk-lang') || 'fr';
}

function t(key) {
  const dict = I18N[getLang()] || I18N.fr;
  return dict[key] !== undefined ? dict[key] : I18N.fr[key];
}

function applyI18n() {
  document.documentElement.lang = getLang();

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const value = t(key);
    if (typeof value === 'string') el.textContent = value;
  });

  const input = document.getElementById('email-input');
  if (input) input.placeholder = t('emailPlaceholder');

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) langBtn.textContent = getLang() === 'fr' ? 'EN' : 'FR';

  const cartLabel = document.getElementById('cart-bar-label');
  if (cartLabel) cartLabel.textContent = t('cartBarLabel');
}

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();
  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      localStorage.setItem('kiosk-lang', getLang() === 'fr' ? 'en' : 'fr');
      applyI18n();
      // Les listes de marques/documents et les boutons +/panier sont
      // générés dynamiquement par js/app.js : on les redessine pour que
      // leurs textes (ex. aria-label) suivent aussi la langue choisie.
      if (typeof onLanguageChanged === 'function') onLanguageChanged();
    });
  }
});
