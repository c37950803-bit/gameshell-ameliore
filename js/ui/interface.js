/* Interface : connexion, barre de progression, panneau de mission, arborescence.
 * Charger en dernier. Aucun innerHTML avec des données saisies par l'élève. */
(function () {
  'use strict';
  const G = window.Game;
  const el = (balise, attrs = {}, ...enfants) => {
    const n = document.createElement(balise);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
    }
    n.append(...enfants);
    return n;
  };
  const $ = (id) => document.getElementById(id);
  const commande = (c) => () => { if (!G.awaitingInput) { G.appendOutput('\n> ' + c + '\n'); G.executeLine(c); } G.focusInput(); };

  function exporter() {
    G.saveGame();
    const lien = el('a', { download: 'gameshell-' + G.profil.id + '.json',
      href: URL.createObjectURL(new Blob([Profils.exporter(G.profil)], { type: 'application/json' })) });
    lien.click();
    URL.revokeObjectURL(lien.href);
  }

  function rafraichir() {
    if (!$('panneau') || !G.profil) return;
    const id = G.currentMissionId();
    const faites = Object.values(G.completed).filter((v) => v === true).length;
    $('jauge').max = G.totalMissions - 1;
    $('jauge').value = faites;
    $('qui').textContent = G.profil.prenom + ' · ' + faites + ' / ' + (G.totalMissions - 1);
    $('mission-indicator').textContent = titreMission(id);
    $('consigne').textContent = G.getGoalText(id);
  }

  const CHAPITRES = { basic: 'Les bases', intermediate: 'Intermédiaire', processes: 'Processus', pipe: 'Tubes et redirections', permissions: 'Droits', finding_files_maze: 'Recherche de fichiers', tresorerie: 'Trésorerie (awk)' };
  const titreMission = (id) => {
    const [chapitre, reste] = id.split('/');
    if (!reste) return 'Mission finale';
    return (CHAPITRES[chapitre] || chapitre.replace(/_/g, ' ')) + ' · mission ' + parseInt(reste, 10);
  };

  /* Libellés lisibles, lecture d'écran, et double clic avant de perdre un travail. */
  function accessibilite() {
    for (const [id, t] of Object.entries({ 'btn-goal': 'Consigne', 'btn-help': 'Aide', 'btn-reset': 'Recommencer' })) {
      $(id).textContent = t; $(id).title = t;
    }
    $('output').setAttribute('aria-live', 'polite');
    const annuler = (b) => { delete b.dataset.sur; b.textContent = 'Recommencer'; };
    $('btn-reset').addEventListener('click', (e) => {
      const b = e.currentTarget;
      if (b.dataset.sur) return annuler(b);
      e.stopImmediatePropagation();
      b.dataset.sur = '1'; b.textContent = 'Confirmer ?';
      setTimeout(() => annuler(b), 4000);
    }, { capture: true });
  }

  function monter() {
    accessibilite();
    /* Sur petit écran, les cadres ASCII se cassent : texte simple. */
    const cadre = G.boxText;
    G.boxText = function (t) { return window.innerWidth < 800 ? '──────\n' + t : cadre.call(this, t); };
    const bouton = (t, f) => el('button', { type: 'button', onclick: f }, t);
    $('terminal').after(el('aside', { id: 'panneau' },
      el('div', { id: 'qui' }), el('progress', { id: 'jauge' }),
      el('div', { class: 'actions' }, bouton('✔ Vérifier', commande('gsh check')), bouton('📖 Leçon', commande('gsh lecon')),
        bouton('💡 Indice', commande('gsh indice')), bouton('💾 Exporter', exporter), bouton('👤 Changer', () => { G.saveGame(); location.reload(); })),
      el('h2', {}, 'Mission'), el('pre', { id: 'consigne' }),
      el('h2', {}, 'Arborescence'), el('label', {}, el('input', { type: 'checkbox', id: 'caches' }), ' Fichiers cachés'), el('pre', { id: 'arbre' })));
    Arbre($('arbre'), $('caches'));
    $('btn-lang').remove();
    $('status-right').hidden = true;
    const maj = G.updateUI;
    G.updateUI = function () { maj.call(this); rafraichir(); };
    G.updateUI();
    G.focusInput();
  }
  Connexion((p) => { G.demarrer(p); monter(); });
})();
