// ============================================================
// Configuration du kiosque
// ============================================================
// RELAY_URL : adresse du petit service qui envoie les courriels
// (Brevo) à la place du kiosque. Tant que ce service n'est pas
// déployé, laisse la valeur à null — le bouton "Envoyer par
// courriel" reste visible mais affiche un message clair plutôt
// que d'échouer silencieusement.
//
// Une fois le relais Brevo en place, remplace simplement la
// valeur ci-dessous par son adresse (ex. une URL Cloudflare
// Workers) et pousse le changement sur GitHub : tous les
// kiosques le recevront automatiquement à leur prochaine
// vérification de mise à jour, sans qu'on ait à toucher aux
// machines.
window.KIOSK_CONFIG = {
  RELAY_URL: null, // ex. "https://kiosque-relais.ton-compte.workers.dev/envoyer"
};
