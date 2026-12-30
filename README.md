# GameShell-web — version française

[![Licence : GPL v3](https://img.shields.io/badge/licence-GPL%20v3-blue.svg)](LICENSE)
[![Technologies : HTML, CSS, JS natifs](https://img.shields.io/badge/technologies-HTML%20%C2%B7%20CSS%20%C2%B7%20JS%20natifs-orange.svg)](#lancer-le-jeu)
[![Fonctionne hors ligne](https://img.shields.io/badge/fonctionne-hors%20ligne-green.svg)](#lancer-le-jeu)
[![Langue : français](https://img.shields.io/badge/langue-fran%C3%A7aise-blueviolet.svg)](#contenu-pédagogique)
[![Missions : 62](https://img.shields.io/badge/missions-62-yellow.svg)](#contenu-pédagogique)

Jeu sérieux dans le navigateur pour apprendre le shell Unix en s'amusant.
L'élève évolue dans un univers médiéval (château, forêt, marché) et résout des
missions en tapant de vraies commandes : `cd`, `ls`, `cp`, `mv`, `rm`, `find`,
`grep`, `chmod`, `ps`, `kill`, tubes, redirections, `awk`, etc.

Adaptation française et enrichie de [GameShell-web](https://github.com/phyver/GameShell)
(elle-même version navigateur du jeu GameShell de phyver).

- **Auteur :** punch2 ([github.com/c37950803-bit](https://github.com/c37950803-bit))
- **Technologie :** HTML, CSS et JavaScript natifs — aucun build, aucune dépendance réseau.
- **Fonctionne hors ligne**, y compris en ouvrant `index.html` directement (`file://`).

## Aperçu

| Écran de connexion | Mission en cours |
|---|---|
| ![Écran de connexion avec la liste des profils](docs/screenshots/connexion.png) | ![Mission en cours avec le terminal, le panneau et l'arborescence](docs/screenshots/jeu.png) |

## Sommaire

- [Ce que l'application apporte](#ce-que-lapplication-apporte)
- [Lancer le jeu](#lancer-le-jeu)
- [Commandes du jeu](#commandes-du-jeu)
- [Structure du projet](#structure-du-projet)
- [Tests](#tests)
- [Contribuer](#contribuer)
- [Licence](#licence)
- [Remerciements](#remerciements)

## Ce que l'application apporte

### Contenu pédagogique
- **62 missions** guidées, dont :
  - 44 missions du jeu d'origine (navigation, fichiers, processus, tubes, droits, recherche…) ;
  - **10 missions `awk`** dans le chapitre « La Trésorerie » (de `grep` à l'examen `awk`, données propres à chaque élève) ;
  - **7 révisions** sans indice après chaque chapitre ;
  - la mission `xeyes` rétablie.
- **Leçons et indices progressifs** : `gsh lecon` affiche une fiche et un exemple, `gsh indice` donne les indices un par un.
- **Bilan à retenir** affiché après chaque réussite.
- Monde et missions **générés par graine** : chaque élève a ses propres données (fichiers, noms, valeurs).

### Profils et sauvegarde
- **Plusieurs élèves sur le même poste**, chacun avec prénom, nom et **mot de passe haché** (SHA-256, jamais stocké en clair).
- Écran de connexion avec **liste des profils** et progression (`missions faites / total`), reprise ou suppression (après mot de passe).
- **Sauvegarde automatique** après chaque commande : mission en cours, fichiers, historique, états des indices.
- **Export de partie** en fichier JSON et **import contrôlé** (format vérifié, confirmation avant remplacement, fichier invalide refusé).
- Stockage local au navigateur (`localStorage`), avec repli en mémoire si indisponible.

### Confort et pédagogie
- **Arborescence complète en temps réel** sous `~` (dossiers, sous-dossiers, fichiers, sans leur contenu), dossier courant marqué `◄ ici`, option « Fichiers cachés ».
- **Retour arrière après échec** : `gsh check` raté, mauvaise réponse ou `gsh reset` remettent fichiers, dossier courant et alias dans l'état du début de mission ; une mission réussie conserve les créations de l'élève.
- **Anti-triche** : une mauvaise réponse verrouillée génère de nouvelles données, deviner ne sert à rien.
- **Code professeur** pour `gsh skip` et `gsh goto`.
- **Interface accessible** : libellés lisibles, lecture d'écran (`aria-live`), confirmation avant `Recommencer`, cadre ASCII simplifié sur petit écran.
- **Interface 100 % française**.

### Pour le professeur
- Code professeur : dans la console du navigateur, `new FS()._hash('votre-code')`, puis coller le résultat dans `CODE_PROF` (`js/core/sauvegarde.js`).
- Chrono de la mission de l'araignée : `DELAI_ARAIGNEE` dans `js/config.js`.
- **Limite connue** : tout s'exécute dans le navigateur ; un élève qui maîtrise la console peut contourner les contrôles.

## Lancer le jeu

Aucune installation n'est nécessaire.

- **Le plus simple :** ouvrir `index.html` dans un navigateur récent.
- **Ou via un petit serveur local :**

```sh
python -m http.server 8000
# puis ouvrir http://localhost:8000
```

Navigateurs visés : Chrome, Edge, Firefox et Safari récents, sur ordinateur.
Le test navigateur `parcours_fr.js` demande en plus Google Chrome ou Chromium et Node.js 22 ou plus.

## Commandes du jeu

| Commande | Rôle |
|---|---|
| `gsh goal` | Afficher la consigne de la mission |
| `gsh lecon` | Afficher la leçon et un exemple |
| `gsh indice` | Afficher l'indice suivant |
| `gsh check` | Vérifier la mission en cours |
| `gsh reset` | Recommencer la mission |
| `gsh index` | Lister les missions |
| `gsh help` | Aide du jeu |
| `gsh skip CODE` / `gsh goto N` | Réservés au professeur (code) ou aux missions déjà atteintes |

## Structure du projet

| Chemin | Contenu |
|---|---|
| `index.html` | Point d'entrée, ordre de chargement des scripts |
| `css/style.css` | Thème sombre, terminal, panneau, écran de connexion |
| `js/config.js` | Réglages du professeur |
| `js/fs.js` | Système de fichiers simulé |
| `js/shell/` | Commandes et shell simulés (`noyau`, `fichiers`, `texte`, `systeme`, `manuel`) |
| `js/commandes/` | `awk`, `cut`, `uniq`, `grep` |
| `js/missions/` | Missions d'origine, chapitre `awk`, révisions, fiches de leçon |
| `js/core/` | `profils.js`, `sauvegarde.js`, `instantane.js`, `pedagogie.js`, `hasard.js`, `francais.js` |
| `js/ui/` | `connexion.js`, `arbre.js`, `interface.js` |
| `js/game.js` | Logique de jeu (missions, vérification, progression) |
| `js/vendor/seedrandom.min.js` | Générateur pseudo-aléatoire à graine (David Bau, licence MIT) |
| `docs/screenshots/` | Captures d'écran utilisées dans le README |
| `test.js`, `playthrough.js` | Tests Node (sans navigateur) |
| `parcours_fr.js` | Test de bout en bout dans un vrai Chrome (CDP, sans dépendance) |

## Tests

Prérequis pour les tests : Node.js (version 22 ou plus pour le test navigateur).

```sh
node test.js          # tests unitaires (commandes, fichiers, shell)
node playthrough.js   # résout les 44 missions d'origine dans l'ordre
```

Le test navigateur `parcours_fr.js` utilise le Chrome déjà installé (ou `CHROME_PATH`) et le WebSocket natif de Node 22+ : aucune dépendance à installer.

```sh
node parcours_fr.js
```

Avec npm, les mêmes commandes sont disponibles via `npm test`, `npm run test:unitaire`,
`npm run test:parcours` et `npm run test:navigateur`.
L'intégration continue (GitHub Actions) exécute `test.js` et `playthrough.js` à chaque
poussée sur `main` et à chaque demande de fusion.

## Contribuer

Les retours et les contributions sont bienvenus. Lisez [CONTRIBUTING.md](CONTRIBUTING.md)
avant d'ouvrir une *issue* ou une *pull request*.
Les changements sont consignés dans [CHANGELOG.md](CHANGELOG.md).

## Licence

Ce projet est une **version modifiée** de GameShell-web (lui-même adapté de
[GameShell](https://github.com/phyver/GameShell)), distribué sous **GNU GPL v3**.
En tant qu'œuvre dérivée, le projet reste sous GPL v3 : voir [LICENSE](LICENSE).

Licences des composants tiers :

- **seedrandom** (David Bau) : licence **MIT** — voir [LICENSES/seedrandom-MIT.txt](LICENSES/seedrandom-MIT.txt).
- **GameShell / GameShell-web** : licence **GPL v3** — voir [LICENSE](LICENSE).

## Remerciements

- [phyver](https://github.com/phyver) pour le jeu original GameShell et sa version navigateur.
- David Bau pour la bibliothèque `seedrandom`.
