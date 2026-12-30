/* Une révision sans indice après chaque chapitre. */
(function () {
  const d = (g) => g.fs.home + '/Revision';
  const lu = (g, f) => { const n = g.fs.getNode(d(g) + '/' + f); return n ? n.content.trim() : null; };
  const fait = (g, re) => g.shell.history.slice(g.tmp.debut).some((c) => re.test(c.trim()));
  const code = () => 'cle' + Math.floor(Math.random() * 90000);
  function rev(apres, nom, but, preparer, reussi) {
    const id = 'revision/' + nom;
    MISSIONS.order.splice(MISSIONS.order.indexOf(apres) + 1, 0, id);
    MISSIONS.missions[id] = { name: nom,
      init(g) { g.fs.rm(d(g), { r: true, f: true }); g.fs._mkdirPath(d(g), { silent: true }); g.tmp.code = code(); g.tmp.debut = g.shell.history.length; preparer(g); },
      goal: () => 'Révision (sans indice)\n\n' + but + '\n\nDossier : ~/Revision',
      check: (g) => reussi(g) ? { pass: true } : { pass: false, msg: 'Pas encore : relisez la consigne.' },
      clean() {} };
  }
  const w = (g, f, t) => g.fs.write(d(g) + '/' + f, t);
  rev('basic/12_cp_ls_mtime_paintings_tower', 'bases', 'Créez le dossier Archives et déplacez-y tous les fichiers .txt.',
    (g) => ['a.txt', 'b.txt', 'c.txt'].forEach((f) => w(g, f, f)),
    (g) => ['a', 'b', 'c'].every((f) => lu(g, 'Archives/' + f + '.txt') !== null && lu(g, f + '.txt') === null));
  rev('intermediate/06_control-C', 'alias', 'Créez l’alias voir pour « ls -l ».',
    (g) => { delete g.shell.aliases.voir; }, (g) => g.shell.aliases.voir === 'ls -l');
  rev('finding_files_maze/03_find_1', 'recherche', 'Un fichier caché quelque part contient « tresor ». Copiez-le sous le nom trouve.txt.',
    (g) => { g.fs._mkdirPath(d(g) + '/a/b', { silent: true }); w(g, 'a/x', 'rien'); w(g, 'a/b/y', 'tresor ' + g.tmp.code); },
    (g) => lu(g, 'trouve.txt') === 'tresor ' + g.tmp.code);
  rev('pipe_intro_book_of_potions/05_pipe_head_tail', 'tubes', 'Écrivez dans fin.txt les 2 dernières lignes de notes.',
    (g) => w(g, 'notes', 'un\ndeux\n' + g.tmp.code + '\nquatre\n'), (g) => lu(g, 'fin.txt') === g.tmp.code + '\nquatre');
  rev('processes/03_pstree_kill', 'processus', 'Lancez xeyes en arrière-plan, repérez-le avec ps, puis arrêtez-le.',
    () => {}, (g) => fait(g, /^xeyes\s*&$/) && fait(g, /^kill\s/) && !g.shell.processes.some((p) => p.status !== 'done' && JSON.stringify(p).includes('xeyes')));
  rev('stdin_stdout_stderr/05_stdout_stderr_redirection_merlin', 'flux', 'Enregistrez dans erreur.txt le message d’erreur de « cat absent ».',
    () => {}, (g) => /absent/.test(lu(g, 'erreur.txt') || ''));
  rev('permissions/03_chmod_rw_file_dir_throne_room', 'droits', 'Rendez secret lisible, puis copiez-le dans copie.',
    (g) => { w(g, 'secret', g.tmp.code); g.shell._cmdChmod(['u-r', d(g) + '/secret'], { stdout: { writeln() {} }, stderr: { writeln() {} } }); },
    (g) => fait(g, /^chmod\s/) && lu(g, 'copie') === g.tmp.code);

  /* Mission xeyes d’origine, rétablie. */
  const id = 'intermediate/04_bg_xeyes';
  MISSIONS.order.splice(MISSIONS.order.indexOf('intermediate/03_tab_spider_lair') + 1, 0, id);
  MISSIONS.missions[id] = { name: '04_bg_xeyes', init(g) { g.tmp.debut = g.shell.history.length; }, goal: (g) => g.getGoalText ? I18N.goalText(id) : '',
    check: (g) => fait(g, /^xeyes$/) && g.shell.processes.some((p) => p.status !== 'done' && JSON.stringify(p).includes('xeyes'))
      ? { pass: true } : { pass: false, msg: 'Lancez xeyes, puis xeyes & (en arrière-plan).' },
    clean() {} };
})();
