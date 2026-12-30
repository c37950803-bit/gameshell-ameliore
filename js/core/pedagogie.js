/* Leçon, indices progressifs et bilan. Le contenu est dans js/missions/fiches.js.
 * Commandes : gsh lecon | gsh indice. */
(function () {
  'use strict';
  const G = window.Game;
  window.FICHES = window.FICHES || {};

  const gsh = G.gshCommand;
  G.gshCommand = function (args, io) {
    const id = this.currentMissionId();
    const f = FICHES[id];
    if (args[0] === 'lecon') {
      io.stdout.writeln(f ? f.lecon + '\n\nExemple :\n  ' + f.exemple : 'Pas de fiche : essayez man.');
      return 0;
    }
    if (args[0] === 'indice') {
      if (!f) { io.stdout.writeln('Pas d’indice : relisez gsh goal.'); return 0; }
      const n = Math.min(this.etat.indices[id] || 0, f.indices.length - 1);
      io.stdout.writeln('Indice ' + (n + 1) + '/' + f.indices.length + ' : ' + f.indices[n]);
      this.etat.indices[id] = n + 1;
      return 0;
    }
    return gsh.call(this, args, io);
  };

  /* Après une réussite : on nomme ce qui vient d'être appris. */
  const avancer = G.advanceMission;
  G.advanceMission = function () {
    const f = FICHES[this.currentMissionId()];
    if (f) this.appendOutput('\n★ À retenir : ' + f.bilan + '\n');
    return avancer.call(this);
  };
})();
