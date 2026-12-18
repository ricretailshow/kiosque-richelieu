# Kiosque Richelieu

Appli web pour les écrans tactiles des salons. Hébergée sur GitHub Pages,
mise à jour automatiquement sur tous les kiosques dès qu'une modification
est poussée ici — aucune intervention sur les machines n'est nécessaire.

## Ajouter ou remplacer du contenu

Tout le contenu affiché vient de `content/content.json`. Pour ajouter un
document :

1. Dépose le PDF dans `content/<marque>/` (ex. `content/klassen/`)
2. Ajoute une entrée dans `content/content.json` :
   ```json
   { "title": "Nom affiché à l'écran", "file": "content/klassen/mon-fichier.pdf" }
   ```
3. Pousse les changements (`git add`, `git commit`, `git push`)

Chaque kiosque vérifie automatiquement les mises à jour toutes les 5 minutes
pendant qu'il est allumé et connecté — pas besoin d'y toucher.

Les logos des marques vont dans `assets/logos/` (format PNG, fond transparent
recommandé) et sont référencés par le champ `logo` de chaque marque dans
`content.json`.

## Fonctionnement hors-ligne

Le service worker (`service-worker.js`) garde une copie locale de l'appli et
de tout le contenu listé dans `content.json`. Un kiosque déjà utilisé une
fois affiche donc correctement son contenu même sans Wi-Fi — seules les
mises à jour et l'envoi de courriel ont besoin d'une connexion.

**Important avant un show** : ouvre le site une fois sur chaque machine,
sur une bonne connexion, avant de l'envoyer au salon, pour que le cache se
remplisse au complet.

## Envoi par courriel — à finaliser

Le bouton "Envoyer par courriel" est en place mais désactivé tant que
`js/config.js` n'a pas de `RELAY_URL` valide. Il reste à :

1. Créer un compte Brevo (ou équivalent), vérifier l'adresse expéditrice
   `ricretailshow@richelieu.com`
2. Déployer le petit service relais qui reçoit la demande du kiosque et
   appelle l'API Brevo (clé API à garder côté serveur, jamais dans ce dépôt)
3. Mettre à jour `RELAY_URL` dans `js/config.js` et pousser le changement

## Préparer une machine pour un show

Voir les instructions détaillées fournies séparément (mode kiosque Chrome,
démarrage automatique, Wi-Fi par salon). Résumé : Chrome en plein écran
pointé sur l'adresse GitHub Pages de ce dépôt, lancé automatiquement au
démarrage de Windows, écran qui ne se met jamais en veille.

## Structure

```
index.html          Page unique (3 écrans : marques / documents / visionneuse)
css/style.css        Apparence
js/config.js         Configuration (URL du relais courriel)
js/app.js            Logique de l'appli
js/sw-register.js    Enregistrement du service worker + mise en cache du contenu
service-worker.js    Cache hors-ligne
manifest.json        Manifeste PWA
content/content.json Liste des marques et documents (à modifier pour ajouter du contenu)
content/<marque>/    PDF de chaque marque
assets/logos/        Logos des marques
```
