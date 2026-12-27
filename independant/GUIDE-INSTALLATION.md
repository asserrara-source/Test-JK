# Récolte : version indépendante (sans claude.ai)

Cette version fonctionne avec **votre propre compte Firebase** (service de Google), qui gère :
- la **base de données** partagée entre tous les téléphones ;
- les **comptes** avec identifiant et mot de passe, créés par vous dans l'application.

Pour une ferme de cette taille, l'offre **gratuite** de Firebase (« Spark ») suffit. Elle ne demande pas de carte bancaire.

---

## 1. Créer le projet Firebase (une seule fois, environ 10 minutes, sur un ordinateur)

1. Allez sur **https://console.firebase.google.com** et connectez-vous avec un compte Google, de préférence celui de la ferme.
2. Cliquez sur **Créer un projet**, nommez-le par exemple `recolte-ferme` et **désactivez Google Analytics** (inutile ici).
3. Dans le menu de gauche, ouvrez **Créer > Authentication**, puis **Commencer**.
   Dans l'onglet **Mode de connexion**, choisissez **Adresse e-mail/Mot de passe**, cochez **Activer**, puis **Enregistrer**.
   (Les agents n'ont pas besoin d'e-mail : l'application utilise seulement un identifiant.)
4. Ouvrez **Créer > Firestore Database**, puis **Créer une base de données** :
   - emplacement : **eur3 (Europe)** ;
   - mode : **production**.
5. Toujours dans Firestore, ouvrez l'onglet **Règles**. Effacez tout, collez le contenu du fichier
   [`firestore.rules`](firestore.rules), puis cliquez sur **Publier**.
   **Ne sautez pas cette étape** : ce sont ces règles qui font respecter les rôles (admin, agent, lecture seule).
6. Cliquez sur l'engrenage ⚙ > **Paramètres du projet**. Sous **Vos applications**, cliquez sur l'icône **Web `</>`**,
   nommez l'application `Récolte`, puis **Enregistrer** (ne cochez pas « Firebase Hosting »).
   Firebase affiche un bloc qui commence par `const firebaseConfig = {`. **Copiez ce bloc** :
   c'est la configuration de votre ferme.

> Cette configuration n'est pas un mot de passe. Elle indique seulement à l'application quelle base utiliser.
> La protection vient des règles de l'étape 5 et des mots de passe des comptes.

## 2. Installer l'application sur les téléphones Android

1. Envoyez le fichier **`Recolte-independant.apk`** sur le téléphone (WhatsApp, e-mail ou câble USB).
2. Ouvrez-le, puis autorisez l'**installation d'applications inconnues** quand Android le demande. Choisissez ensuite **Installer**,
   et « Installer quand même » si Play Protect affiche un avertissement : l'application ne vient pas du Play Store.
3. **Au premier lancement**, l'application demande la configuration : collez le bloc copié à l'étape 1.6,
   puis appuyez sur **Enregistrer la configuration**. Cela se fait une seule fois par téléphone.
   *Pour éviter ce collage sur chaque téléphone, envoyez-moi le bloc : je refais un APK qui le contient déjà.*

## 3. Créer le compte administrateur, puis les comptes des agents

1. Sur **le premier téléphone** (le vôtre), l'application affiche **« Créer le compte administrateur »**.
   Choisissez un identifiant (ex. `souad`), votre nom et un mot de passe. Ce premier compte est le seul
   qui peut devenir administrateur de cette façon. Ensuite, l'écran normal de connexion s'affiche pour tout le monde.
2. Ouvrez **Compte > Utilisateurs > Créer un compte** pour chaque personne :

   | Rôle | Pour qui | Droits |
   |---|---|---|
   | **Administrateur** | vous, le responsable technique | tout : Réglages, Utilisateurs, « Rouvrir » un voyage |
   | **Agent de saisie** | un agent de transfert par parcours | Information, Saisie, « Voyage terminé », Résultats **de son parcours**, Indicateurs de toute la ferme |
   | **Lecture seule** | chefs secteur, direction | Résultats et Indicateurs |

   Pour un agent de saisie, choisissez aussi son **Parcours** (ex. P02) : il ne pourra saisir que sur ce parcours
   (même règle côté Firebase), et ses Résultats ne montrent que ce parcours. Les 5 agents peuvent saisir en même temps.
   « Tous les parcours » laisse l'agent travailler partout. Le parcours se change à tout moment dans la liste des comptes.

   ⚠ Si vous aviez déjà publié les règles avant la version 2.2, **republiez `firestore.rules`** (étape 2). Idem en 2.3 (ajout de la Prévision journalière).

3. Donnez à chaque personne **son identifiant et son mot de passe**. Chacun peut ensuite changer son mot de passe
   dans **Compte > Changer mon mot de passe**.
4. **Mot de passe oublié ou départ d'un agent** : passez son compte en **« désactivé »**, ce qui le bloque immédiatement,
   puis créez-lui un nouveau compte si besoin.

## 4. Réglages de la ferme

Une fois connecté en administrateur :
- ouvrez **Réglages** et importez la **fiche parcelle** (Excel avec les colonnes Parcour et Parcelle) ;
- complétez les parcours (agent, chef secteur, tracteur, équipes) et les calibres ;
- cliquez sur **Enregistrer les paramètres**. Tous les téléphones reçoivent les nouveaux paramètres.

## Bon à savoir

- **Internet** est nécessaire pour se connecter la première fois. Ensuite, si le réseau coupe pendant la saisie,
  les saisies restent sur le téléphone et partent automatiquement quand il revient.
- **Excel** : dans Résultat, « Télécharger Excel » demande où enregistrer le fichier sur le téléphone (Téléchargements, Drive…).
- **Sur ordinateur** (facultatif) : la même application peut être mise en ligne gratuitement avec Firebase Hosting
  (commande `firebase deploy` dans ce dossier, avec l'outil `firebase-tools`). On l'ouvre alors à l'adresse
  `https://<votre-projet>.web.app`, avec les mêmes comptes.
- **Mise à jour de l'APK** : si une nouvelle version n'est pas signée avec la même clé, Android demande de
  désinstaller l'ancienne d'abord. Les données ne sont pas perdues, car elles sont dans Firebase. Envoyez d'abord les saisies
  en attente (en haut de l'écran, « 0 envoi en attente »).
- **Limites de l'offre gratuite** : 50 000 lectures et 20 000 écritures par jour, ce qui est largement suffisant pour une
  dizaine d'utilisateurs.

---

### Pour le développeur

- `generer.py` produit `www/index.html` à partir de la version claude.ai (`../web/index.html`). Il remplace
  la base de données, les comptes et le téléchargement par Firebase, et ajoute l'écran de connexion et la page Compte
  (`demarrage.js`). Les écrans et les calculs restent les mêmes dans les deux versions.
- `www/config.js` : configuration Firebase intégrée à l'APK. Si elle n'est pas remplie, elle est demandée au premier lancement.
- `android/build.sh` construit `Recolte-independant.apk`. L'application s'ouvre dans une WebView, et les fichiers de `www/`
  sont servis depuis l'APK.
- Testé de bout en bout avec les émulateurs Firebase (`firebase emulators:exec --only auth,firestore`) et les
  vraies règles : 39 vérifications (comptes, rôles, règles, saisie, voyage terminé, rouvrir, désactivation, Excel,
  mot de passe).
