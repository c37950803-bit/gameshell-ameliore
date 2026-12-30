/* Sauvegarde complète (mission, fichiers, variables) et anti-triche.
 * Remplace la sauvegarde par cookie de game.js sans modifier ce fichier.
 * Charger après js/game.js. */
(function () {
  'use strict';
  const G = window.Game;
  /* Empreinte du code professeur : new FS()._hash('votre-code') dans la console. */
  const CODE_PROF = '';

  let profil = null;
  let enDemarrage = true;                // interdit d'écraser la partie au lancement
  const etat = { essais: {}, maximum: 0, indices: {}, aides: 0 };
  G.etat = etat;

  /* --- Hasard à graine : monde et missions --- */
  const construire = MISSIONS.buildWorld;
  MISSIONS.buildWorld = (jeu) => Hasard.avecGraine(profil.graine + ':monde', () => construire(jeu));
  for (const id of MISSIONS.order) {
    const m = MISSIONS.missions[id];
    const init = m.init;
    m.init = (jeu) => Hasard.avecGraine(
      profil.graine + ':' + id + ':' + (etat.essais[id] || 0), () => init.call(m, jeu));
  }

  /* --- Écriture --- */
  G.saveGame = function () {
    if (enDemarrage || !profil) return;
    etat.maximum = Math.max(etat.maximum, this.missionIndex);
    const ok = Profils.sauver(profil.id, {
      missionIndex: this.missionIndex, completed: this.completed,
      aliases: this.shell.aliases, historique: this.shell.history.slice(-200),
      fs: this.fs.serialize(), tmp: this.tmp, etat,
    });
    Profils.progression(profil.id, Object.values(this.completed).filter((v) => v === true).length, this.totalMissions - 1);
    if (!ok && !this._alerte) {
      this._alerte = true;
      this.appendOutput('\n⚠ Sauvegarde impossible sur ce navigateur : utilisez « Exporter ».\n');
    }
  };
  G.clearSave = () => Profils.sauver(profil.id, null);

  for (const nom of ['executeLine', 'submitAnswer']) {
    const origine = G[nom];
    G[nom] = function (...args) {
      const r = origine.apply(this, args);
      this.saveGame();
      return r;
    };
  }

  /* --- Lecture --- */
  const initJeu = G.init;
  G.init = () => {};                     // le jeu attend la connexion
  G.demarrer = function (p) {
    profil = p;
    G.profil = p;
    const partie = Profils.charger(p.id);
    if (partie) Object.assign(etat, partie.etat);
    this.loadGame = () => partie;
    initJeu.call(this);
    if (partie) {
      const sauve = FS.deserialize(partie.fs);
      Object.assign(this.fs, { root: sauve.root, cwd: sauve.cwd, prevCwd: sauve.prevCwd });
      /* Une mission à processus doit garder les PID neufs créés par init. */
      if (!this.shell.processes.some((x) => x.status !== 'done')) this.tmp = partie.tmp;
      this.shell.history = partie.historique || [];
      Object.assign(this.shell.aliases, partie.aliases || {});
    }
    enDemarrage = false;
    this.updateUI();
    this.saveGame();
  };

  /* --- Anti-triche --- */
  /* Mauvaise réponse = nouvelles données : deviner au hasard ne sert à rien. */
  const resultat = G.handleCheckResult;
  G.handleCheckResult = function (r) {
    if (!r.pass && this._reponse) {
      const id = this.currentMissionId();
      etat.essais[id] = (etat.essais[id] || 0) + 1;
      if (r.msg) this.appendOutput(r.msg + '\n');
      return this.resetMission();
    }
    return resultat.call(this, r);
  };
  const repondre = G.submitAnswer;
  G.submitAnswer = function (t) {
    this._reponse = true;
    try { return repondre.call(this, t); } finally { this._reponse = false; }
  };
  /* « gsh skip » et « gsh goto » : libres seulement vers une mission déjà atteinte. */
  const gsh = G.gshCommand;
  G.gshCommand = function (args, io) {
    const [sous, a, b] = args;
    const prof = (code) => CODE_PROF !== '' && this.fs._hash(String(code)) === CODE_PROF;
    if (sous === 'skip' && !prof(a)) {
      io.stderr.writeln('Passer une mission demande le code du professeur : gsh skip CODE');
      return 1;
    }
    if (sous === 'goto' && !(Number(a) >= 1 && Number(a) - 1 <= etat.maximum) && !prof(b)) {
      io.stderr.writeln('Mission verrouillée. Terminez d’abord les précédentes.');
      return 1;
    }
    if (sous === 'reset' && a === undefined) etat.essais[this.currentMissionId()] |= 0;
    return gsh.call(this, args, io);
  };
})();
