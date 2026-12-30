/* cut, uniq et un grep qui comprend vraiment les expressions régulières. */
(function () {
  'use strict';
  const C = (window.COMMANDES = window.COMMANDES || {});

  /** Contenu des fichiers donnés, sinon l'entrée standard. */
  C.entree = function (shell, io, fichiers, nom) {
    if (!fichiers.length) return io.stdin;
    return shell._expandArgs(fichiers).map((f) => {
      const n = shell.fs.getNode(f);
      if (!n || !n.isFile()) throw new Error(nom + ': ' + f + ': fichier introuvable');
      if (!n.ownerR()) throw new Error(nom + ': ' + f + ': permission non accordée');
      return n.content;
    }).join('');
  };
  C.lignes = (t) => (t === '' ? [] : t.replace(/\n$/, '').split('\n'));

  C.cut = function (args, io) {
    let sep = '\t', champs = null;
    const fichiers = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a.startsWith('-d')) sep = a.slice(2) || args[++i];
      else if (a.startsWith('-f')) champs = a.slice(2) || args[++i];
      else fichiers.push(a);
    }
    if (!champs) { io.stderr.writeln('usage : cut -d SEP -f LISTE [fichier]'); return 1; }
    const plages = champs.split(',').map((p) => {
      const [a, b] = p.split('-');
      return [Number(a || 1), b === undefined ? Number(a) : Number(b || Infinity)];
    });
    for (const l of C.lignes(C.entree(this, io, fichiers, 'cut'))) {
      const cols = l.split(sep);
      io.stdout.writeln(cols.length === 1 ? l
        : cols.filter((_, i) => plages.some(([a, b]) => i + 1 >= a && i + 1 <= b)).join(sep));
    }
    return 0;
  };

  C.uniq = function (args, io) {
    const compter = args.includes('-c'), doublons = args.includes('-d');
    const lignes = C.lignes(C.entree(this, io, args.filter((a) => a[0] !== '-'), 'uniq'));
    for (let i = 0, j; i < lignes.length; i = j) {
      for (j = i + 1; j < lignes.length && lignes[j] === lignes[i]; j++);
      if (doublons && j - i < 2) continue;
      io.stdout.writeln((compter ? String(j - i).padStart(7) + ' ' : '') + lignes[i]);
    }
    return 0;
  };

  C.grep = function (args, io) {
    const o = {};
    const reste = [];
    for (const a of args) {
      if (/^-[ivcnlE]+$/.test(a)) for (const c of a.slice(1)) o[c] = true;
      else reste.push(a);
    }
    if (!reste.length) { io.stderr.writeln('usage : grep [-ivcnlE] MOTIF [fichier...]'); return 2; }
    const [motif, ...fichiers] = reste;
    /* Sans -E, les caractères + ? | ( ) { } sont des caractères ordinaires. */
    const source = o.E ? motif : motif.replace(/(\\?)([+?|(){}])/g, (_, b, c) => (b ? c : '\\' + c));
    const re = new RegExp(source, o.i ? 'i' : '');
    const liste = this._expandArgs(fichiers);
    let trouve = 0, erreur = false;
    for (const f of liste.length ? liste : [null]) {
      let texte;
      try { texte = C.entree(this, io, f === null ? [] : [f], 'grep'); }
      catch (e) { io.stderr.writeln(e.message); erreur = true; continue; }
      const prefixe = liste.length > 1 ? f + ':' : '';
      let n = 0;
      C.lignes(texte).forEach((l, i) => {
        if (re.test(l) === !!o.v) return;
        n++;
        if (!o.c && !o.l) io.stdout.writeln(prefixe + (o.n ? i + 1 + ':' : '') + l);
      });
      if (o.l && n) io.stdout.writeln(f === null ? '(entrée standard)' : f);
      else if (o.c) io.stdout.writeln(prefixe + n);
      trouve += n;
    }
    return erreur ? 2 : trouve ? 0 : 1;
  };
})();
