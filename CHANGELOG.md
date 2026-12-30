# Journal des modifications

Toutes les évolutions notables de ce projet sont consignées dans ce fichier.
Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et respecte
le [versionnage sémantique](https://semver.org/lang/fr/).

## [1.0.0] — 2026-12-30

Première version publiée.

### Ajouté

- **62 missions** guidées en français : 44 missions d'origine, 10 missions `awk`
  (« La Trésorerie »), 7 révisions sans indice et la mission `xeyes`.
- **Leçons et indices progressifs** (`gsh lecon`, `gsh indice`) et bilan affiché
  après chaque réussite.
- **Monde et missions générés par graine** : données propres à chaque élève.
- **Gestion des profils** : plusieurs élèves par poste, mot de passe haché en
  SHA-256, liste des profils avec progression, reprise et suppression protégées.
- **Sauvegarde automatique** après chaque commande, **export** JSON et **import**
  contrôlé d'une partie.
- **Retour arrière après échec** : `gsh check` raté, mauvaise réponse ou
  `gsh reset` restaurent l'état du début de mission.
- **Arborescence en temps réel** sous `~`, avec dossier courant et option
  « Fichiers cachés ».
- **Code professeur** pour `gsh skip` et `gsh goto`.
- **Tests** : `test.js` (unitaire), `playthrough.js` (44 missions d'origine),
  `parcours_fr.js` (bout en bout dans Chrome, sans dépendance).
- **Intégration continue** GitHub Actions pour les tests Node.

### Modifié

- Interface entièrement traduite en français.
- Écran de connexion et fenêtres modales de mot de passe au style de GameShell.
- Accessibilité : libellés explicites, `aria-live`, confirmation avant
  « Recommencer », cadre ASCII simplifié sur petit écran.

### Technique

- Application 100 % HTML, CSS et JavaScript natifs, sans build ni réseau ;
  fonctionne en ouvrant `index.html` (`file://`).
- Licence **GNU GPL v3** conservée (œuvre dérivée de GameShell-web) ; licence
  MIT de `seedrandom` fournie séparément dans `LICENSES/`.

[1.0.0]: https://github.com/c37950803-bit/gameshell-ameliore/releases/tag/v1.0.0
