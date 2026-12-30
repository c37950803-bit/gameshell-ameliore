/* Chapitre « La Trésorerie » : 10 missions, de grep à l'examen awk.
 * Les données dépendent de la graine du profil : chaque élève a ses réponses.
 * Charger après js/missions.js. */
(function () {
  'use strict';
  const NOMS = ['Aline', 'Boris', 'Clara', 'Dorian', 'Elise', 'Firmin', 'Gisele', 'Hugo', 'Irene', 'Jules', 'Kevin', 'Lina'];
  const METIERS = ['meunier', 'forgeron', 'tisserand', 'potier'];
  const VILLAGES = ['Valbrune', 'Rocheclaire', 'Pontvieux'];
  const hasard = (n) => Math.floor(Math.random() * n);
  const un = (l) => l[hasard(l.length)];

  const habitants = () => NOMS.map((nom) =>
    ({ nom, metier: un(METIERS), village: un(VILLAGES), taxe: 20 + hasard(180), paye: un(['oui', 'oui', 'non']) }));
  const enTexte = (l, sep) => l.map((h) => [h.nom, h.metier, h.village, h.taxe, h.paye].join(sep)).join('\n') + '\n';
  const total = (l) => l.reduce((s, h) => s + h.taxe, 0);
  const parVillage = (l) => VILLAGES.filter((v) => l.some((h) => h.village === v)).sort()
    .map((v) => v + ' ' + total(l.filter((h) => h.village === v)));
  const impayes = (l) => l.filter((h) => h.paye === 'non');

  const dossier = (g) => g.fs.home + '/Tresorerie';
  const norme = (t) => String(t).trim().split('\n').map((x) => x.trim().replace(/\s+/g, ' ')).join('\n');
  const lire = (g, nom) => { const n = g.fs.getNode(dossier(g) + '/' + nom); return n && n.isFile() ? n.content : null; };
  const non = (msg) => ({ pass: false, msg });

  /** Fabrique une mission : résultat attendu dans un fichier, ou réponse à saisir. */
  function ajouter(id, def) {
    MISSIONS.order.splice(MISSIONS.order.indexOf('FINAL_MISSION'), 0, id);
    MISSIONS.missions[id] = {
      name: id.split('/')[1],
      init(g) {
        g.fs._mkdirPath(dossier(g), { silent: true });
        g.tmp.liste = habitants();
        g.tmp.debut = g.shell.history.length;
        g.fs.write(dossier(g) + '/registre.txt', enTexte(g.tmp.liste, ' '));
        g.fs.write(dossier(g) + '/registre.csv', 'nom;metier;village;taxe;paye\n' + enTexte(g.tmp.liste, ';'));
        if (def.fichier) g.fs.write(dossier(g) + '/' + def.fichier, '');
      },
      goal: () => def.but + '\n\nDossier : ~/Tresorerie\nAide : gsh lecon, gsh indice',
      check(g) {
        const utilise = g.shell.history.slice(g.tmp.debut).some((c) => new RegExp('(^|\\|)\\s*' + def.outil + '\\b').test(c));
        if (!utilise) return non('Utilisez la commande ' + def.outil + ' : c’est elle que l’on apprend ici.');
        const attendu = def.attendu(g.tmp.liste);
        if (def.question) {
          return { interactive: true, question: def.question + ' ', validate: (r) =>
            (norme(r.replace(',', '.')) === norme(attendu) ? { pass: true } : non('Faux. De nouveaux chiffres vont arriver.')) };
        }
        const obtenu = lire(g, def.fichier);
        if (obtenu === null || obtenu === '') return non('Le fichier ' + def.fichier + ' est vide ou absent.');
        const a = norme(obtenu).split('\n'), b = norme(attendu.join('\n')).split('\n');
        if (a.join('\n') === b.join('\n')) return { pass: true };
        const i = b.findIndex((l, k) => a[k] !== l);
        return non(i < 0 ? 'Il y a des lignes en trop.' : 'Première différence à la ligne ' + (i + 1) + '. Attendu ' + b.length + ' ligne(s), obtenu ' + a.length + '.');
      },
      clean(g) { if (def.fichier) try { g.fs.rm(dossier(g) + '/' + def.fichier, { f: true }); } catch (e) {} },
    };
    FICHES[id] = def.fiche;
  }

  window.FICHES = window.FICHES || {};
  const fiche = (lecon, exemple, indices, bilan) => ({ lecon, exemple, indices, bilan });

  ajouter('tresorerie/01_grep_regex', {
    outil: 'grep', fichier: 'mauvais.txt',
    but: 'Écrivez dans mauvais.txt les lignes de registre.txt qui se terminent par « non ».',
    attendu: (l) => impayes(l).map((h) => [h.nom, h.metier, h.village, h.taxe, h.paye].join(' ')),
    fiche: fiche('^ désigne le début d’une ligne, $ sa fin.', "grep '^A' registre.txt",
      ['Quel symbole désigne la fin de ligne ?', "Le motif est 'non$'.", "grep 'non$' registre.txt > mauvais.txt"],
      '^ et $ ancrent un motif au début ou à la fin.'),
  });
  ajouter('tresorerie/02_uniq', {
    outil: 'uniq', fichier: 'effectifs.txt',
    but: 'Dans effectifs.txt, comptez les habitants par village (format de uniq -c).',
    attendu: (l) => VILLAGES.slice().sort().map((v) => [l.filter((h) => h.village === v).length, v])
      .filter(([n]) => n).map(([n, v]) => n + ' ' + v),
    fiche: fiche('cut isole une colonne ; sort regroupe ; uniq -c compte les voisins identiques.', "cut -d' ' -f2 registre.txt | sort | uniq -c",
      ['Le village est la colonne 3.', 'Il faut trier avant uniq.', "cut -d' ' -f3 registre.txt | sort | uniq -c > effectifs.txt"],
      'cut | sort | uniq -c : le trio pour compter.'),
  });
  ajouter('tresorerie/03_colonnes', {
    outil: 'awk', fichier: 'noms.txt',
    but: 'awk, l’outil du trésorier. Écrivez dans noms.txt le nom et la taxe (colonnes 1 et 4) de chacun.',
    attendu: (l) => l.map((h) => h.nom + ' ' + h.taxe),
    fiche: fiche('awk lit ligne par ligne ; $1, $2... sont les colonnes.', "awk '{print $2}' registre.txt",
      ['La taxe est la 4e colonne.', 'Une virgule dans print met une espace.', "awk '{print $1, $4}' registre.txt > noms.txt"],
      '{print $n} affiche la colonne n.'),
  });
  ajouter('tresorerie/04_filtre', {
    outil: 'awk', fichier: 'riches.txt',
    but: 'Dans riches.txt, les noms de ceux dont la taxe dépasse 100.',
    attendu: (l) => l.filter((h) => h.taxe > 100).map((h) => h.nom),
    fiche: fiche('Une condition avant { } choisit les lignes.', "awk '$5 == \"oui\" {print $1}' registre.txt",
      ['La condition porte sur $4.', "Forme : awk 'CONDITION {print $1}'", "awk '$4 > 100 {print $1}' registre.txt > riches.txt"],
      'motif { action } : la base de awk.'),
  });
  ajouter('tresorerie/05_separateur', {
    outil: 'awk', fichier: 'metiers.txt',
    but: 'registre.csv utilise des « ; » et possède un titre. Écrivez dans metiers.txt « nom metier », sans le titre.',
    attendu: (l) => l.map((h) => h.nom + ' ' + h.metier),
    fiche: fiche('-F choisit le séparateur ; NR est le numéro de ligne.', "awk -F';' 'NR==1' registre.csv",
      ["Ajoutez -F';'.", 'Sautez la ligne 1 avec NR > 1.', "awk -F';' 'NR>1 {print $1, $2}' registre.csv > metiers.txt"],
      '-F pour le séparateur, NR>1 pour sauter le titre.'),
  });
  ajouter('tresorerie/06_somme', {
    outil: 'awk', question: 'Total des taxes IMPAYÉES ?',
    but: 'Calculez avec awk le total des taxes impayées, puis lancez gsh check.',
    attendu: (l) => String(total(impayes(l))),
    fiche: fiche('Une variable garde sa valeur ; END s’exécute après la dernière ligne.', "awk '{n++} END {print n}' registre.txt",
      ['Additionnez avec s += $4.', 'Filtrez avec $5 == "non".', "awk '$5==\"non\" {s+=$4} END {print s}' registre.txt"],
      'accumuler puis afficher dans END.'),
  });
  ajouter('tresorerie/07_moyenne', {
    outil: 'awk', question: 'Taxe moyenne (2 décimales) ?',
    but: 'Calculez la taxe moyenne à partir de registre.csv (attention au titre).',
    attendu: (l) => (total(l) / l.length).toFixed(2),
    fiche: fiche('printf met en forme : %.2f = 2 décimales.', "awk 'BEGIN {printf \"%.2f\\n\", 10/3}'",
      ['Comptez les lignes et additionnez.', 'Divisez dans END.', "awk -F';' 'NR>1 {s+=$4; n++} END {printf \"%.2f\\n\", s/n}' registre.csv"],
      'moyenne = somme / compteur, mise en forme par printf.'),
  });
  ajouter('tresorerie/08_groupes', {
    outil: 'awk', fichier: 'villages.txt',
    but: 'Dans villages.txt : « village total_des_taxes », trié par village.',
    attendu: parVillage,
    fiche: fiche('Un tableau t[clé] cumule par catégorie ; for (k in t) le parcourt.', "awk '{n[$2]++} END {for (m in n) print m, n[m]}' registre.txt",
      ['La clé est $3.', 't[$3] += $4, puis for dans END, puis | sort.', "awk '{t[$3]+=$4} END {for (v in t) print v, t[v]}' registre.txt | sort > villages.txt"],
      'les tableaux associatifs font les totaux par groupe.'),
  });
  ajouter('tresorerie/09_rapport', {
    outil: 'awk', fichier: 'rapport.txt',
    but: 'rapport.txt : la ligne « IMPAYES », les noms des mauvais payeurs, puis « TOTAL n » (leur nombre).',
    attendu: (l) => ['IMPAYES', ...impayes(l).map((h) => h.nom), 'TOTAL ' + impayes(l).length],
    fiche: fiche('BEGIN s’exécute avant la première ligne, END après la dernière.', "awk 'BEGIN {print \"Debut\"} END {print NR}' registre.txt",
      ['Trois parties : BEGIN, filtre, END.', 'Comptez avec n++ ; affichez n+0.', "awk 'BEGIN{print \"IMPAYES\"} $5==\"non\"{print $1; n++} END{print \"TOTAL\", n+0}' registre.txt > rapport.txt"],
      'BEGIN / lignes / END : la structure d’un programme awk.'),
  });

  /* Examen : le script est rejoué sur 3 registres jamais vus. */
  ajouter('tresorerie/10_examen', {
    outil: 'nano', fichier: 'audit.awk', attendu: () => [],
    but: 'EXAMEN. Écrivez audit.awk (avec nano) pour registre.csv : pour chaque village ayant des impayés,\n'
      + 'affichez « village nombre_impayés montant_dû » (ordre libre), puis « TOTAL montant ».\n'
      + 'Essayez : awk -F\';\' -f audit.awk registre.csv\nLe script sera contrôlé sur des données secrètes.',
    fiche: fiche('Combinez NR>1, filtre, deux tableaux et END.', "awk -F';' -f audit.awk registre.csv",
      ['Filtre : NR>1 && $5=="non".', 'Un tableau pour le nombre, un pour le montant.', 'Dans END : for (v in n) print v, n[v], m[v]'],
      'vous savez concevoir, tester et livrer un programme awk.'),
  });
  MISSIONS.missions['tresorerie/10_examen'].check = function (g) {
    const script = lire(g, 'audit.awk');
    if (!script) return non('audit.awk est vide.');
    for (let essai = 0; essai < 3; essai++) {
      const l = habitants();
      let sortie;
      try { sortie = COMMANDES.executerAwk(script, 'nom;metier;village;taxe;paye\n' + enTexte(l, ';'), ';'); }
      catch (e) { return non(e.message); }
      const du = impayes(l);
      const attendu = VILLAGES.filter((v) => du.some((h) => h.village === v))
        .map((v) => { const x = du.filter((h) => h.village === v); return v + ' ' + x.length + ' ' + total(x); })
        .concat('TOTAL ' + total(du));
      const lignes = norme(sortie).split('\n');
      if (lignes[lignes.length - 1] !== attendu[attendu.length - 1] || lignes.sort().join() !== attendu.sort().join()) {
        return non('Échec sur le jeu secret n°' + (essai + 1) + '. Votre script doit marcher avec n’importe quelles données.');
      }
    }
    return { pass: true, msg: '🏆 Examen réussi : Maître awk du royaume !' };
  };
})();
