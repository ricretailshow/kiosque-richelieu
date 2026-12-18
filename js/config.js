// ============================================================
// Configuration du kiosque
// ============================================================
// RELAY_URL : adresse du petit service qui envoie les courriels à la
// place du kiosque (voir le dépôt kiosque-relais-courriel, déployé sur
// Vercel — Render/Railway bloquent le SMTP sortant sur leur offre
// gratuite, pas Vercel). Tant que cette valeur est null, le bouton
// "Envoyer par courriel" reste visible mais affiche un message clair
// plutôt que d'échouer silencieusement.
//
// Pour changer de relais plus tard, remplace simplement la valeur
// ci-dessous et pousse le changement sur GitHub : tous les kiosques le
// recevront automatiquement à leur prochaine vérification de mise à
// jour, sans qu'on ait à toucher aux machines.
window.KIOSK_CONFIG = {
  RELAY_URL: 'https://kiosque-relais-courriel.vercel.app/api/send',
};
