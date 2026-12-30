/* Version française uniquement. Charger juste après js/i18n.js.
 * On force la langue AVANT la construction du monde : noms et textes concordent. */
(function () {
  'use strict';
  I18N.detectLang = () => 'fr';
  I18N.setLang('fr');
  I18N.setLang = () => {};               // plus aucune bascule possible
  document.documentElement.lang = 'fr';
})();

/* Retire la ligne « mot de passe admin ... '$password' » jamais remplacée. */
(function () {
  const texte = I18N.goalText;
  I18N.goalText = (...a) => texte(...a).replace(/^.*\$password.*$/m, '');
})();
