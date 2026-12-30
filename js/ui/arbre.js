/* Arborescence complète en temps réel : dossiers et fichiers, sans contenu. */
window.Arbre = function (pre, caches) {
  'use strict';
  const G = window.Game;
  function branche(noeud, prefixe) {
    const noms = Object.keys(noeud.children).filter((n) => caches.checked || n[0] !== '.')
      .sort((a, b) => (noeud.children[b].type === 'dir') - (noeud.children[a].type === 'dir') || a.localeCompare(b));
    return noms.map((n, i) => {
      const e = noeud.children[n], fin = i === noms.length - 1, dossier = e.type === 'dir';
      return prefixe + (fin ? '└─ ' : '├─ ') + n + (dossier ? '/' : '') + (e === G.fs.getNode(G.fs.cwd) ? '  ◄ ici' : '') + '\n'
        + (dossier ? branche(e, prefixe + (fin ? '   ' : '│  ')) : '');
    }).join('');
  }
  const dessiner = () => {
    const t = '~\n' + branche(G.fs.getNode(G.fs.home), '');
    if (pre.textContent !== t) pre.textContent = t;
  };
  caches.addEventListener('change', dessiner);
  /* Intervalle : capte aussi nano et les processus d'arrière-plan. */
  setInterval(dessiner, 500);
  dessiner();
};
