/* Interpréteur awk (sous-ensemble) : analyse puis exécution, sans eval.
 * Géré : -F -v -f, BEGIN/END, /motif/, $n NF NR FS OFS, calculs, comparaisons,
 * ~ !~ && || ! ?:, tableaux, if, for, next, print, printf,
 * length toupper tolower substr int. */
(function () {
  'use strict';
  const C = (window.COMMANDES = window.COMMANDES || {});

  const LEXEMES = /([ \t\r]+|#[^\n]*)|(\n|;)|("(?:\\.|[^"\\])*")|(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(\+\+|--|\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||!~|[-+*\/%=<>!~?:,(){}\[\]$])/y;

  /** Découpe le programme en lexèmes {t: type, v: valeur}. */
  function decouper(src) {
    const s = [];
    let i = 0;
    while (i < src.length) {
      const avant = s[s.length - 1];
      /* « / » ouvre un motif si aucune valeur ne précède. */
      const valeur = avant && (['num', 'str', 'nom', 're'].includes(avant.t) || [')', ']'].includes(avant.v));
      if (src[i] === '/' && !valeur) {
        const m = /\/((?:\\.|[^\/\\\n])*)\//y;
        m.lastIndex = i;
        const r = m.exec(src);
        if (r) { s.push({ t: 're', v: r[1] }); i = m.lastIndex; continue; }
      }
      LEXEMES.lastIndex = i;
      const m = LEXEMES.exec(src);
      if (!m) throw new Error('awk: caractère inattendu : ' + src[i]);
      i = LEXEMES.lastIndex;
      if (m[2]) s.push({ t: 'fin', v: ';' });
      else if (m[3]) s.push({ t: 'str', v: m[3].slice(1, -1).replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t' }[c] || c)) });
      else if (m[4]) s.push({ t: 'num', v: Number(m[4]) });
      else if (m[5]) s.push({ t: 'nom', v: m[5] });
      else if (m[6]) s.push({ t: 'op', v: m[6] });
    }
    return s;
  }

  const num = (v) => (typeof v === 'number' ? v : parseFloat(v) || 0);
  const txt = (v) => (typeof v === 'number' && !Number.isInteger(v) ? String(Number(v.toPrecision(6))) : String(v ?? ''));
  const estNum = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !isNaN(v));
  const vrai = (v) => (typeof v === 'number' ? v !== 0 : v !== '' && v !== undefined);
  const comparer = (a, b) => {
    const [x, y] = estNum(a) && estNum(b) ? [num(a), num(b)] : [txt(a), txt(b)];
    return x < y ? -1 : x > y ? 1 : 0;
  };
  const NEXT = Symbol('next');

  /** Analyse par descente récursive ; chaque noeud devient une fonction (ctx) => valeur. */
  function compiler(src) {
    const s = decouper(src);
    let p = 0;
    const voir = (v) => s[p] && s[p].t !== 'str' && s[p].v === v;
    const prendre = (v) => (voir(v) ? (p++, true) : false);
    const exiger = (v) => { if (!prendre(v)) throw new Error('awk: « ' + v + ' » attendu'); };
    const sauterFins = () => { while (prendre(';')); };

    function expression() {
      const g = ternaire();
      for (const op of ['=', '+=', '-=', '*=', '/=']) {
        if (prendre(op)) {
          if (!g.ecrire) throw new Error('awk: affectation impossible');
          const d = expression();
          return (c) => {
            const v = op === '=' ? d(c) : calcul(op[0], g(c), d(c));
            g.ecrire(c, v);
            return v;
          };
        }
      }
      return g;
    }
    function ternaire() {
      const t = ou();
      if (!prendre('?')) return t;
      const a = expression(); exiger(':'); const b = expression();
      return (c) => (vrai(t(c)) ? a(c) : b(c));
    }
    function ou() {
      let g = et();
      while (prendre('||')) { const a = g, b = et(); g = (c) => +(vrai(a(c)) || vrai(b(c))); }
      return g;
    }
    function et() {
      let g = correspondance();
      while (prendre('&&')) { const a = g, b = correspondance(); g = (c) => +(vrai(a(c)) && vrai(b(c))); }
      return g;
    }
    function correspondance() {
      let g = comparaison();
      while (voir('~') || voir('!~')) {
        const non = s[p++].v === '!~', a = g;
        const lex = s[p].t === 're' ? s[p++] : null;
        const b = lex ? () => lex.v : comparaison();
        g = (c) => +(new RegExp(b(c)).test(txt(a(c))) !== non);
      }
      return g;
    }
    function comparaison() {
      const a = concat();
      const tests = { '<': (r) => r < 0, '<=': (r) => r <= 0, '>': (r) => r > 0, '>=': (r) => r >= 0, '==': (r) => r === 0, '!=': (r) => r !== 0 };
      for (const op in tests) {
        if (prendre(op)) { const b = concat(); return (c) => +tests[op](comparer(a(c), b(c))); }
      }
      return a;
    }
    /* Deux valeurs côte à côte = concaténation. */
    function concat() {
      let g = somme();
      while (s[p] && (['num', 'str', 'nom'].includes(s[p].t) || voir('$') || voir('('))) {
        const a = g, b = somme();
        g = (c) => txt(a(c)) + txt(b(c));
      }
      return g;
    }
    function calcul(op, x, y) {
      const a = num(x), b = num(y);
      if ((op === '/' || op === '%') && b === 0) throw new Error('awk: division par zéro');
      return op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : a % b;
    }
    function somme() {
      let g = produit();
      while (voir('+') || voir('-')) { const op = s[p++].v, a = g, b = produit(); g = (c) => calcul(op, a(c), b(c)); }
      return g;
    }
    function produit() {
      let g = unaire();
      while (voir('*') || voir('/') || voir('%')) { const op = s[p++].v, a = g, b = unaire(); g = (c) => calcul(op, a(c), b(c)); }
      return g;
    }
    function unaire() {
      if (prendre('!')) { const a = unaire(); return (c) => +!vrai(a(c)); }
      if (prendre('-')) { const a = unaire(); return (c) => -num(a(c)); }
      if (voir('++') || voir('--')) {
        const d = s[p++].v === '++' ? 1 : -1, a = unaire();
        return (c) => { const v = num(a(c)) + d; a.ecrire(c, v); return v; };
      }
      const a = primaire();
      if (voir('++') || voir('--')) {
        const d = s[p++].v === '++' ? 1 : -1;
        return (c) => { const v = num(a(c)); a.ecrire(c, v + d); return v; };
      }
      return a;
    }
    function primaire() {
      const l = s[p++];
      if (!l) throw new Error('awk: programme incomplet');
      if (l.t === 'num' || l.t === 'str') return () => l.v;
      if (l.t === 're') return (c) => +new RegExp(l.v).test(c.f[0]);
      if (l.v === '(') { const e = expression(); exiger(')'); return e; }
      if (l.v === '$') {
        const n = primaire();
        const f = (c) => c.f[num(n(c))] ?? '';
        f.ecrire = (c, v) => c.champ(num(n(c)), txt(v));
        return f;
      }
      if (l.t !== 'nom') throw new Error('awk: « ' + l.v + ' » inattendu');
      if (prendre('(')) return fonction(l.v);
      if (prendre('[')) {
        const k = expression(); exiger(']');
        const tab = (c) => (c.tab[l.v] = c.tab[l.v] || new Map());
        const f = (c) => tab(c).get(txt(k(c))) ?? '';
        f.ecrire = (c, v) => tab(c).set(txt(k(c)), v);
        return f;
      }
      const f = (c) => c.v[l.v] ?? '';
      f.ecrire = (c, v) => { c.v[l.v] = v; };
      f.tableau = l.v;
      return f;
    }
    function fonction(nom) {
      const a = [];
      while (!prendre(')')) { a.push(expression()); prendre(','); }
      const F = {
        length: (c) => (!a.length ? c.f[0].length : a[0].tableau && c.tab[a[0].tableau] ? c.tab[a[0].tableau].size : txt(a[0](c)).length),
        toupper: (c) => txt(a[0](c)).toUpperCase(),
        tolower: (c) => txt(a[0](c)).toLowerCase(),
        int: (c) => Math.trunc(num(a[0](c))),
        substr: (c) => txt(a[0](c)).substr(num(a[1](c)) - 1, a[2] ? num(a[2](c)) : undefined),
      };
      if (!F[nom]) throw new Error('awk: fonction inconnue : ' + nom);
      return F[nom];
    }

    function bloc() {
      exiger('{');
      const l = [];
      sauterFins();
      while (!prendre('}')) { l.push(instruction()); sauterFins(); }
      return (c) => { for (const i of l) i(c); };
    }
    const corps = () => (voir('{') ? bloc() : instruction());
    function instruction() {
      if (voir('{')) return bloc();
      if (prendre('next')) return () => { throw NEXT; };
      if (prendre('if')) {
        exiger('('); const t = expression(); exiger(')'); sauterFins();
        const a = corps();
        const repere = p;
        sauterFins();
        if (prendre('else')) { sauterFins(); const b = corps(); return (c) => (vrai(t(c)) ? a(c) : b(c)); }
        p = repere;
        return (c) => { if (vrai(t(c))) a(c); };
      }
      if (prendre('for')) {
        exiger('(');
        if (s[p + 1] && s[p + 1].v === 'in') {
          const k = s[p].v; p += 2;
          const nom = s[p++].v; exiger(')'); sauterFins();
          const a = corps();
          return (c) => { for (const cle of [...(c.tab[nom] || new Map()).keys()]) { c.v[k] = cle; a(c); } };
        }
        const i = expression(); exiger(';'); const t = expression(); exiger(';'); const m = expression();
        exiger(')'); sauterFins();
        const a = corps();
        return (c) => {
          let n = 0;
          for (i(c); vrai(t(c)); m(c)) { if (++n > 100000) throw new Error('awk: boucle infinie'); a(c); }
        };
      }
      if (voir('print') || voir('printf')) {
        const f = s[p++].v === 'printf';
        const paren = f && prendre('(');
        const a = [];
        while (s[p] && !voir(';') && !voir('}') && !(paren && voir(')'))) {
          a.push(expression());
          if (!prendre(',')) break;
          sauterFins();
        }
        if (paren) exiger(')');
        if (f) return (c) => c.sortie(formater(a.map((x) => x(c))));
        return (c) => c.sortie((a.length ? a.map((x) => txt(x(c))).join(c.v.OFS) : c.f[0]) + '\n');
      }
      return expression();
    }
    function formater([format, ...args]) {
      let i = 0;
      return txt(format).replace(/%(-?)(0?)(\d*)(?:\.(\d+))?([sdf%])/g, (_, gauche, zero, large, prec, type) => {
        if (type === '%') return '%';
        const v = args[i++];
        let r = type === 'd' ? String(Math.trunc(num(v)))
          : type === 'f' ? num(v).toFixed(prec === undefined ? 6 : +prec)
          : prec === undefined ? txt(v) : txt(v).slice(0, +prec);
        return gauche ? r.padEnd(+large) : r.padStart(+large, zero || ' ');
      });
    }

    const regles = [];
    sauterFins();
    while (p < s.length) {
      let quand = 'ligne', motif = null;
      if (prendre('BEGIN')) quand = 'debut';
      else if (prendre('END')) quand = 'fin';
      else if (!voir('{')) motif = expression();
      const action = voir('{') ? bloc() : (c) => c.sortie(c.f[0] + '\n');
      regles.push({ quand, motif, action });
      sauterFins();
    }
    return regles;
  }

  /** Exécute un programme awk sur un texte. Réutilisé par les missions. */
  C.executerAwk = function (programme, texte, fs = ' ', vars = {}) {
    const regles = compiler(programme);
    let sortie = '';
    const c = {
      v: { FS: fs === '\\t' ? '\t' : fs, OFS: ' ', NR: 0, NF: 0, ...vars }, tab: {}, f: [''],
      sortie: (t) => { if ((sortie += t).length > 200000) throw new Error('awk: sortie trop longue'); },
      champ(n, valeur) {
        if (n === 0) return decoupe(valeur);
        while (this.f.length <= n) this.f.push('');
        this.f[n] = valeur;
        this.v.NF = this.f.length - 1;
        this.f[0] = this.f.slice(1).join(this.v.OFS);
      },
    };
    function decoupe(l) {
      const sep = c.v.FS;
      const champs = sep === ' ' ? l.split(/\s+/).filter(Boolean)
        : l === '' ? [] : l.split(sep.length === 1 ? sep : new RegExp(sep));
      c.f = [l, ...champs];
      c.v.NF = champs.length;
    }
    const passer = (q) => { for (const r of regles) if (r.quand === q) r.action(c); };
    passer('debut');
    if (regles.some((r) => r.quand !== 'debut')) {
      for (const l of C.lignes(texte)) {
        c.v.NR++;
        decoupe(l);
        try {
          for (const r of regles) if (r.quand === 'ligne' && (!r.motif || vrai(r.motif(c)))) r.action(c);
        } catch (e) { if (e !== NEXT) throw e; }
      }
    }
    passer('fin');
    return sortie;
  };

  C.awk = function (args, io) {
    let fs = ' ', programme = null;
    const vars = {}, fichiers = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a.startsWith('-F')) fs = a.slice(2) || args[++i];
      else if (a === '-v') { const [k, ...v] = args[++i].split('='); vars[k] = v.join('='); }
      else if (a === '-f') programme = C.entree(this, io, [args[++i]], 'awk');
      else if (programme === null) programme = a;
      else fichiers.push(a);
    }
    if (programme === null) { io.stderr.writeln("usage : awk [-F SEP] 'programme' [fichier]"); return 1; }
    io.stdout.write(C.executerAwk(programme, C.entree(this, io, fichiers, 'awk'), fs, vars));
    return 0;
  };
})();
