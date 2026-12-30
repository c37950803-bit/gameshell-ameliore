# Contribuer à GameShell-web — version française

Merci de votre intérêt pour le projet. Ce guide décrit comment signaler un
problème, proposer une amélioration et envoyer une modification.

## Signaler un problème

Ouvrez une *issue* avec le modèle « Rapport de bug » et indiquez :

- le navigateur et sa version (Chrome, Firefox, Edge, Safari) ;
- le système d'exploitation ;
- la mission concernée (numéro et nom) ;
- les étapes pour reproduire le problème ;
- le résultat attendu et le résultat obtenu (capture d'écran si possible).

## Proposer une amélioration

Ouvrez une *issue* avec le modèle « Suggestion » : décrivez le besoin
pédagogique, le public visé et le comportement souhaité.

## Modifier le code

1. Créez une branche à partir de `main` :

   ```sh
   git checkout -b ma-modification
   ```

2. Modifiez les fichiers concernés en respectant les règles ci-dessous.
3. Lancez les tests :

   ```sh
   node test.js
   node playthrough.js
   ```

   Si vous modifiez l'interface ou la connexion, lancez aussi le test navigateur :

   ```sh
   node parcours_fr.js
   ```

4. Ouvrez une *pull request* vers `main` en expliquant le « pourquoi » et le
   « comment ». Mentionnez les tests exécutés.

## Règles de style

- L'application reste en **HTML, CSS et JavaScript natifs** : pas de build, pas
  de bibliothèque externe, pas d'appel réseau.
- Le code et l'interface sont **en français** (commentaires, libellés, messages).
- Respectez le style existant : scripts classiques (`window.X = ...`), deux
  espaces d'indentation, guillemets simples en JavaScript.
- Gardez la compatibilité avec `file://` et le fonctionnement hors ligne.
- N'ajoutez pas de fichier volumineux ni de capture d'écran hors de
  `docs/screenshots/`.

## Licence

En proposant une contribution, vous acceptez qu'elle soit distribuée sous
**GNU GPL v3**, comme le reste du projet (voir [LICENSE](LICENSE)).
