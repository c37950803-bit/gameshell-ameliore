/* Profils locaux, à la manière d'Affaire Delmas. Aucune interface ici. */
window.Profils = (function () {
  'use strict';
  const PREFIXE = 'gsh:v2:';
  const FORMAT = 'gameshell-save';
  /* SHA-256 du code professeur (vide = désactivé). */
  const CODE_PROF_HASH = '';
  const memoire = {};

  const brut = (c) => { try { const v = localStorage.getItem(PREFIXE + c); return v === null ? (memoire[c] ?? null) : v; } catch (e) { return memoire[c] ?? null; } };
  const ecrireBrut = (c, v) => { memoire[c] = v; try { localStorage.setItem(PREFIXE + c, v); return true; } catch (e) { return false; } };
  const effacer = (c) => { delete memoire[c]; try { localStorage.removeItem(PREFIXE + c); } catch (e) {} };
  const lire = (c) => { try { return JSON.parse(brut(c)); } catch (e) { return null; } };
  const ecrire = (c, v) => ecrireBrut(c, JSON.stringify(v));

  const slug = (s) => String(s).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const idDe = (prenom, nom) => slug(nom) + '_' + slug(prenom);
  const liste = () => { const l = lire('registre'); return Array.isArray(l) ? l : []; };
  const inscrire = (p) => ecrire('registre', [p].concat(liste().filter((q) => q.id !== p.id)));

  async function sha(t) {
    const o = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(o)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function hacher(id, mdp) {
    const t = mdp + '|' + id;
    if (window.crypto && crypto.subtle) return 'sha256:' + await sha(t);
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return 'local:' + h.toString(16);
  }
  async function verifier(id, mdp) {
    if (CODE_PROF_HASH && window.crypto && crypto.subtle && await sha(String(mdp).trim()) === CODE_PROF_HASH) return true;
    const h = brut('pwd:' + id);
    return !!h && h === await hacher(id, mdp);
  }

  /** Crée le profil, ou l'ouvre si le mot de passe est bon. */
  async function ouvrir(prenom, nom, mdp) {
    if (!slug(prenom) || !slug(nom)) throw new Error('Indiquez un prénom et un nom.');
    if (!mdp || mdp.length < 4) throw new Error('Mot de passe : 4 caractères minimum.');
    const id = idDe(prenom, nom);
    let p = liste().find((q) => q.id === id);
    if (p) { if (!await verifier(id, mdp)) throw new Error('Mot de passe incorrect.'); }
    else {
      p = { id, prenom: prenom.trim(), nom: nom.trim(), graine: Hasard.nouvelleGraine(), missionsDone: 0, missionsTotal: 0, finished: false };
      ecrireBrut('pwd:' + id, await hacher(id, mdp));
    }
    p.lastPlayed = Date.now();
    inscrire(p);
    return p;
  }

  const charger = (id) => lire('partie:' + id);
  function sauver(id, partie) {
    if (partie === null) { effacer('partie:' + id); return true; }
    partie.savedAt = Date.now();
    return ecrire('partie:' + id, partie);
  }
  function progression(id, faites, total) {
    const p = liste().find((q) => q.id === id);
    if (p) inscrire(Object.assign(p, { missionsDone: faites, missionsTotal: total, finished: total > 0 && faites >= total, lastPlayed: Date.now() }));
  }
  async function supprimer(id, mdp) {
    if (!await verifier(id, mdp)) throw new Error('Mot de passe incorrect.');
    effacer('partie:' + id);
    effacer('pwd:' + id);
    ecrire('registre', liste().filter((p) => p.id !== id));
  }

  const exporter = (profil) => JSON.stringify({
    format: FORMAT, version: 1, exportedAt: new Date().toISOString(),
    profile: liste().find((p) => p.id === profil.id) || profil,
    passwordHash: brut('pwd:' + profil.id), save: charger(profil.id),
  }, null, 2);

  /** Contrôle le fichier avant de remplacer une partie. */
  function importer(texte) {
    let d;
    try { d = JSON.parse(texte); } catch (e) { throw new Error('Fichier JSON illisible.'); }
    const p = d && d.profile, s = d && d.save;
    if (!d || d.format !== FORMAT || !p || !s || typeof p.prenom !== 'string' || typeof p.nom !== 'string' || !slug(p.prenom) || !slug(p.nom)) throw new Error('Fichier de sauvegarde non reconnu.');
    if (typeof s.fs !== 'string' || !s.etat || !Number.isInteger(s.missionIndex)) throw new Error('Sauvegarde illisible ou corrompue.');
    if (!/^(sha256|local):[0-9a-f]+$/.test(d.passwordHash || '')) throw new Error('Mot de passe absent du fichier.');
    const id = idDe(p.prenom, p.nom);
    const ancien = charger(id);
    if (ancien && !confirm((ancien.savedAt > (s.savedAt || 0) ? 'La partie de ce poste est PLUS RÉCENTE. ' : 'Ce profil existe déjà. ') + 'La remplacer ?')) throw new Error('Import annulé.');
    const profil = Object.assign({}, p, { id });
    ecrireBrut('pwd:' + id, d.passwordHash);
    ecrire('partie:' + id, s);
    inscrire(profil);
    return profil;
  }
  return { liste, ouvrir, charger, sauver, progression, supprimer, exporter, importer };
})();
