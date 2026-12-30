/* Hasard reproductible : même graine = même monde, mêmes réponses.
 * Dépend de js/vendor/seedrandom.min.js. */
window.Hasard = {
  /** Exécute fn() avec Math.random remplacé par un générateur à graine. */
  avecGraine(graine, fn) {
    const origine = Math.random;
    Math.random = Math.seedrandom(String(graine), { pass: (r) => r });
    try { return fn(); } finally { Math.random = origine; }
  },
  /** Graine d'un nouveau profil (imprévisible). */
  nouvelleGraine() { return String(crypto.getRandomValues(new Uint32Array(1))[0]); },
};
