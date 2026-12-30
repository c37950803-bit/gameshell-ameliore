/* Branche les nouvelles commandes sur chaque shell créé. Charger après les commandes. */
(function () {
  'use strict';
  const PAGES = {
    awk: 'awk - traite un texte colonne par colonne\n\n  awk [-F SEP] \'motif { action }\' fichier\n\n  $1, $2 : colonnes   NR : n° de ligne   NF : nb de colonnes\n  BEGIN { } : avant    END { } : après\n  Ex. : awk -F\';\' \'$3 > 50 { print $1 }\' registre.csv',
    cut: 'cut - extrait des colonnes\n\n  cut -d\';\' -f1,3 fichier',
    uniq: 'uniq - fusionne les lignes identiques VOISINES (triez avant)\n\n  sort f | uniq -c',
    grep: 'grep - cherche des lignes\n\n  grep [-ivcnlE] MOTIF fichier\n  ^ début de ligne, $ fin, . un caractère, [0-9] un chiffre',
  };
  const G = window.Game;
  const demarrer = G.demarrer;
  G.demarrer = function (profil) {
    const setup = Shell.prototype._setupCommands;
    Shell.prototype._setupCommands = function () {
      setup.call(this);
      for (const nom of ['awk', 'cut', 'uniq', 'grep']) {
        this.commands[nom] = (args, io) => {
          try { return COMMANDES[nom].call(this, args, io); }
          catch (e) { io.stderr.writeln(e.message); return 2; }
        };
      }
      Object.assign(this._manPages, PAGES);
    };
    return demarrer.call(this, profil);
  };
})();
