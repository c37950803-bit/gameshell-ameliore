/* Écran d'identification et fenêtre mot de passe.
 * Même principe que l'écran de session d'Affaire Delmas (fenêtres modales,
 * liste des profils, import), avec la palette et la police de GameShell. */
window.Connexion = function (lancer) {
  'use strict';
  const el = (b, a = {}, ...c) => {
    const n = document.createElement(b);
    for (const [k, v] of Object.entries(a)) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : n.setAttribute(k, v);
    n.append(...c);
    return n;
  };
  const slug = (s) => String(s).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const idDe = (prenom, nom) => slug(nom) + '_' + slug(prenom);

  /* ---------- Écran d'identification ---------- */
  const prenom = el('input', { id: 'prenom', type: 'text', autocomplete: 'off', maxlength: '40' });
  const nom = el('input', { id: 'nom', type: 'text', autocomplete: 'off', maxlength: '40' });
  const erreur = el('p', { id: 'erreur', role: 'alert' });
  const info = el('p', { id: 'info', role: 'status' });
  const listeSessions = el('div', { id: 'liste-sessions' });
  const blocSessions = el('div', { id: 'sessions', hidden: '' },
    el('p', { id: 'sessions-titre' }, 'Parties déjà enregistrées sur ce poste — cliquez pour reprendre :'),
    listeSessions);
  const boutonDemarrer = el('button', { id: 'demarrer', type: 'submit' }, '▶ Démarrer la session');
  const boutonImport = el('button', { id: 'bouton-import', type: 'button',
    title: 'Choisissez un fichier exporté avec le bouton Exporter sur un autre poste' }, '📥 Importer une sauvegarde');
  const fichier = el('input', { id: 'fichier-import', type: 'file', accept: '.json,application/json', hidden: '' });
  const formulaire = el('form', { id: 'connexion' },
    el('h2', {}, '🏰 GameShell'),
    el('p', {}, 'Identifiez-vous pour démarrer ', el('b', {}, 'votre'), ' session sur ce poste.', el('br'),
      'Votre progression sera enregistrée à votre nom : plusieurs élèves peuvent jouer sur le même ordinateur.'),
    el('label', { for: 'prenom' }, 'Prénom'), prenom,
    el('label', { for: 'nom' }, 'Nom'), nom,
    erreur, info,
    el('div', { class: 'boutons-login' }, boutonDemarrer),
    blocSessions,
    el('div', { id: 'ligne-import' }, boutonImport),
    el('p', { id: 'note-locale' }, '💾 Sauvegarde locale : votre partie reste sur ce poste et ce navigateur.'),
    fichier);
  const voile = el('div', { id: 'voile', role: 'dialog', 'aria-label': "Identification de l'étudiant" }, formulaire);

  /* ---------- Fenêtre mot de passe ---------- */
  const pwdTitre = el('h2', { id: 'pwd-titre' }, '🔒 Mot de passe');
  const pwdMessage = el('p', { id: 'pwd-message' });
  const pwdInput = el('input', { id: 'pwd-input', type: 'password', autocomplete: 'off', maxlength: '60' });
  const pwdConfirm = el('input', { id: 'pwd-confirm', type: 'password', autocomplete: 'off', maxlength: '60' });
  const pwdConfirmRow = el('div', { id: 'pwd-confirm-row' },
    el('label', { for: 'pwd-confirm' }, 'Confirmez le mot de passe'), pwdConfirm);
  const pwdErreur = el('p', { id: 'pwd-erreur', role: 'alert' });
  const pwdOk = el('button', { id: 'pwd-ok', type: 'button' }, 'Valider');
  const pwdAnnuler = el('button', { id: 'pwd-annuler', type: 'button' }, 'Annuler');
  const pwdModal = el('div', { id: 'pwdmodal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pwd-titre' },
    el('div', { id: 'pwdfenetre' }, pwdTitre, pwdMessage,
      el('label', { for: 'pwd-input' }, 'Mot de passe'), pwdInput, pwdConfirmRow, pwdErreur,
      el('div', { class: 'boutons-pwd' }, pwdOk, pwdAnnuler)));

  document.body.append(voile, pwdModal);

  let pwdCtx = null;

  /** Ouvre la fenêtre mot de passe. mode 'create' : mot de passe + confirmation. */
  function askPassword({ mode, titre, message }) {
    return new Promise((resolve) => {
      pwdCtx = { mode, resolve };
      pwdTitre.textContent = titre;
      pwdMessage.textContent = message;
      pwdInput.value = '';
      pwdConfirm.value = '';
      pwdErreur.textContent = '';
      pwdConfirmRow.hidden = mode !== 'create';
      pwdModal.classList.add('visible');
      pwdInput.focus();
    });
  }
  function closePwd(resultat) {
    const ctx = pwdCtx;
    pwdCtx = null;
    pwdModal.classList.remove('visible');
    if (ctx) ctx.resolve(resultat);
  }
  function submitPwd() {
    if (!pwdCtx) return;
    const v = pwdInput.value;
    if (!v.trim()) { pwdErreur.textContent = 'Tapez un mot de passe.'; pwdInput.focus(); return; }
    if (pwdCtx.mode === 'create') {
      if (v.trim().length < 4) { pwdErreur.textContent = 'Choisissez au moins 4 caractères.'; pwdInput.focus(); return; }
      if (v !== pwdConfirm.value) {
        pwdErreur.textContent = 'Les deux mots de passe ne sont pas identiques.';
        pwdConfirm.focus();
        return;
      }
    }
    closePwd(v);
  }
  pwdOk.addEventListener('click', submitPwd);
  pwdAnnuler.addEventListener('click', () => closePwd(null));
  [pwdInput, pwdConfirm].forEach((i) => i.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitPwd(); }
    if (e.key === 'Escape') { e.preventDefault(); closePwd(null); }
  }));
  pwdModal.addEventListener('click', (e) => { if (e.target === pwdModal) closePwd(null); });

  /* ---------- Actions ---------- */
  const entrer = async (p, n, m) => {
    const profil = await Profils.ouvrir(p, n, m);
    voile.remove();
    lancer(profil);
  };

  async function ouvrirProfil(p, n) {
    erreur.textContent = '';
    info.textContent = '';
    const id = idDe(p, n);
    const existe = Profils.liste().some((q) => q.id === id);
    if (!existe) {
      const mdp = await askPassword({ mode: 'create',
        titre: '🔒 Choisissez un mot de passe',
        message: 'Premier démarrage : choisissez un mot de passe pour protéger votre session. Notez-le bien.' });
      if (!mdp) return;
      try { await entrer(p, n, mdp); } catch (e) { erreur.textContent = e.message; }
      return;
    }
    const mdp = await askPassword({ mode: 'verify',
      titre: '🔒 Mot de passe',
      message: 'Session de ' + p.trim() + ' ' + n.trim().toUpperCase()
        + ' : tapez le mot de passe. Mot de passe oublié : demandez à votre professeur.' });
    if (!mdp) return;
    try { await entrer(p, n, mdp); }
    catch (e) { erreur.textContent = 'Mot de passe incorrect. Réessayez.'; }
  }

  async function supprimerProfil(p) {
    erreur.textContent = '';
    info.textContent = '';
    const mdp = await askPassword({ mode: 'verify',
      titre: '🗑 Supprimer le profil',
      message: 'Supprimer définitivement ' + p.prenom + ' ' + p.nom.toUpperCase()
        + ' (partie et mot de passe) ? Tapez son mot de passe.' });
    if (!mdp) return;
    try { await Profils.supprimer(p.id, mdp); lister(); }
    catch (e) { erreur.textContent = 'Mot de passe incorrect : suppression annulée.'; }
  }

  function demarrerSession() {
    erreur.textContent = '';
    info.textContent = '';
    const p = prenom.value.trim();
    const n = nom.value.trim();
    if (!p || !n) {
      erreur.textContent = "Merci d'indiquer votre prénom ET votre nom.";
      (p ? nom : prenom).focus();
      return;
    }
    if (!slug(p) || !slug(n)) { erreur.textContent = 'Indiquez un prénom et un nom.'; return; }
    ouvrirProfil(p, n);
  }
  formulaire.addEventListener('submit', (e) => { e.preventDefault(); demarrerSession(); });

  function lister() {
    const profils = Profils.liste().slice().sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));
    listeSessions.replaceChildren(...profils.map((p) => {
      const nomComplet = p.prenom + ' ' + p.nom.toUpperCase();
      const session = el('button', { class: 'session', type: 'button', onclick: () => ouvrirProfil(p.prenom, p.nom) },
        el('span', {}, '👤 ' + nomComplet),
        el('span', { class: 'progress' + (p.finished ? ' done' : '') },
          p.finished ? '🏆 terminé' : 'mission ' + (p.missionsDone + 1) + '/' + (p.missionsTotal || '?')));
      const supprimer = el('button', { class: 'supprimer', type: 'button',
        title: 'Supprimer le profil de ' + nomComplet, 'aria-label': 'Supprimer le profil de ' + nomComplet,
        onclick: () => supprimerProfil(p) }, '🗑');
      return el('div', { class: 'session-row' }, session, supprimer);
    }));
    blocSessions.hidden = profils.length === 0;
  }

  boutonImport.addEventListener('click', () => fichier.click());
  fichier.addEventListener('change', async () => {
    erreur.textContent = '';
    info.textContent = '';
    if (!fichier.files || !fichier.files[0]) return;
    try {
      const p = Profils.importer(await fichier.files[0].text());
      fichier.value = '';
      lister();
      info.textContent = '📥 Sauvegarde de ' + p.prenom + ' ' + p.nom.toUpperCase()
        + ' importée : cliquez sur votre profil pour reprendre.';
    } catch (e) {
      fichier.value = '';
      erreur.textContent = e.message;
    }
  });

  lister();
  prenom.focus();
};
