/* Échec d'une mission : retour à l'état du début de mission.
 * Charger après sauvegarde.js. */
(function () {
  'use strict';
  const G = window.Game;
  const prendre = () => { G.etat.instantane = { index: G.missionIndex, fs: G.fs.serialize(), aliases: Object.assign({}, G.shell.aliases) }; };
  function restaurer() {
    const s = G.etat.instantane;
    if (!s || s.index !== G.missionIndex) return;
    const f = FS.deserialize(s.fs);
    Object.assign(G.fs, { root: f.root, cwd: f.cwd, prevCwd: f.prevCwd });
    for (const k of Object.keys(G.shell.aliases)) delete G.shell.aliases[k];
    Object.assign(G.shell.aliases, s.aliases);
  }
  let enReset = false;
  const commencer = G.startMission;
  G.startMission = function (...a) {
    const r = commencer.apply(this, a);
    /* Pendant un reset, l'instantané d'origine est conservé. */
    if (!enReset) prendre();
    return r;
  };
  const reset = G.resetMission;
  G.resetMission = function () {
    restaurer();
    enReset = true;
    try { return reset.call(this); } finally { enReset = false; prendre(); }
  };
  const resultat = G.handleCheckResult;
  G.handleCheckResult = function (r) {
    const r2 = resultat.call(this, r);
    /* sauvegarde.js réinitialise déjà après une mauvaise réponse saisie. */
    if (r && r.pass === false && !r.interactive && !this._reponse) this.resetMission();
    return r2;
  };
  const demarrer = G.demarrer;
  G.demarrer = function (p) {
    const ancien = (Profils.charger(p.id) || {}).etat;
    demarrer.call(this, p);
    if (ancien && ancien.instantane) this.etat.instantane = ancien.instantane; else prendre();
    this.saveGame();
  };
})();
