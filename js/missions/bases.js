// Missions d’origine : bases. L’ordre de chargement compte.
  M['basic/01_cd_tower'] = {
    name: '01_cd_tower',
    init(game) {},
    check(game) {
      const goal = towerTopPath(game);
      if (game.fs.cwd === goal) return { pass: true };
      game.fs.cwd = game.fs.home;
      return { pass: false, msg: game.mt('basic/01_cd_tower', 'You are not at the top of the tower!') + '\n' + game.mt('basic/01_cd_tower', 'You need to start over from the start.') };
    },
    clean(game) {},
  };

  // ---- basic/02_cd.._cellar ----
  M['basic/02_cd.._cellar'] = {
    name: '02_cd.._cellar',
    init(game) {},
    check(game) {
      const goal = cellarPath(game);
      if (game.fs.cwd === goal) return { pass: true };
      return { pass: false, msg: game.mt('basic/02_cd.._cellar', 'You are not in the cellar...') };
    },
    clean(game) {},
  };

  // ---- basic/03_cd_HOME_throne ----
  M['basic/03_cd_HOME_throne'] = {
    name: '03_cd_HOME_throne',
    init(game) {
      // teleport to cellar if not there
      const expected = cellarPath(game);
      if (game.fs.cwd !== expected) {
        game.fs.cwd = expected;
        game._teleportMsg = game.mt('basic/03_cd_HOME_throne', 'You have been teleported to') + ' .../' + expected.slice(game.fs.home.length + 1);
      }
    },
    check(game) {
      const goal = throneRoomPath(game);
      if (game.fs.cwd !== goal) {
        return { pass: false, msg: game.mt('basic/03_cd_HOME_throne', 'You are not in the throne room.') };
      }
      // check the second-to-last command
      const hist = game.shell.history;
      // find the last two non-gsh commands
      const cmds = hist.filter(h => !h.trim().startsWith('gsh'));
      if (cmds.length < 2) {
        return { pass: false, msg: game.mt('basic/03_cd_HOME_throne', 'The previous to last command must take you to the starting point.') };
      }
      const prev2 = cmds[cmds.length - 2].trim();
      // accept "cd" or "cd ~"
      if (/^cd(\s+~)?$/.test(prev2)) {
        return { pass: true };
      }
      if (/^cd\s+\.\./.test(prev2)) {
        return { pass: false, msg: game.mt('basic/03_cd_HOME_throne', 'The previous to last command is too complex.') };
      }
      return { pass: false, msg: game.mt('basic/03_cd_HOME_throne', 'The previous to last command must take you to the starting point.') };
    },
    clean(game) {},
  };

  // ---- basic/04_mkdir_chest ----
  M['basic/04_mkdir_chest'] = {
    name: '04_mkdir_chest',
    init(game) {},
    check(game) {
      const forest = forestPath(game);
      const forestNode = game.fs.getNode(forest);
      if (!forestNode) return { pass: false, msg: game.mt('basic/04_mkdir_chest', 'You did not build a hut in the forest!') };
      const hutName = I18N.obj('Hut');
      const chestName = I18N.obj('Chest');
      // count huts (case-insensitive)
      let nbHuts = 0, nbChests = 0;
      const _count = (node) => {
        for (const k in node.children) {
          const child = node.children[k];
          if (child.isDir()) {
            if (k.toLowerCase() === hutName.toLowerCase()) nbHuts++;
            if (k.toLowerCase() === chestName.toLowerCase()) nbChests++;
            _count(child);
          }
        }
      };
      _count(forestNode);
      if (nbHuts >= 2) return { pass: false, msg: game.mt('basic/04_mkdir_chest', 'You built too many huts in the forest!') };
      if (nbHuts < 1) return { pass: false, msg: game.mt('basic/04_mkdir_chest', 'You did not build a hut in the forest!') };
      if (nbChests >= 2) return { pass: false, msg: game.mt('basic/04_mkdir_chest', 'You built too many chests in your hut!') };
      if (nbChests < 1) return { pass: false, msg: game.mt('basic/04_mkdir_chest', 'You did not build a chest in your hut!') };
      // check chest is at root of hut
      const chest = chestPath(game);
      if (!game.fs.getNode(chest)) {
        return { pass: false, msg: game.mt('basic/04_mkdir_chest', 'The $dir_name directory does not exist!', { dir_name: '.../' + chest.slice(game.fs.home.length + 1) }) };
      }
      return { pass: true };
    },
    clean(game) {},
  };

  // ---- basic/05_rm_spiders_cellar ----
  M['basic/05_rm_spiders_cellar'] = {
    name: '05_rm_spiders_cellar',
    init(game) {
      const cellar = cellarPath(game);
      ensureDir(game, cellar);
      const spider = I18N.obj('spider');
      const bat = I18N.obj('bat');
      for (let i = 1; i <= 3; i++) {
        makeSignedFile(game, cellar + '/' + spider + '_' + i, artFor('spider'));
      }
      for (let i = 1; i <= 2; i++) {
        makeSignedFile(game, cellar + '/' + bat + '_' + i, artFor('bat'));
      }
    },
    check(game) {
      const cellar = cellarPath(game);
      const cellarNode = game.fs.getNode(cellar);
      if (!cellarNode) return { pass: false, msg: game.mt('basic/05_rm_spiders_cellar', 'There still are spiders in the cellar!') };
      const spider = I18N.obj('spider');
      const bat = I18N.obj('bat');
      let nbSpiders = 0, nbBats = 0;
      for (const k in cellarNode.children) {
        if (k.startsWith(spider + '_')) nbSpiders++;
        if (k.startsWith(bat + '_')) nbBats++;
      }
      if (nbSpiders > 0) return { pass: false, msg: game.mt('basic/05_rm_spiders_cellar', 'There still are spiders in the cellar!') };
      if (nbBats !== 2) return { pass: false, msg: game.mt('basic/05_rm_spiders_cellar', 'You removed a bat!') };
      return { pass: true };
    },
    clean(game) {},
  };

  // ---- basic/06_mv_coins_garden ----
  M['basic/06_mv_coins_garden'] = {
    name: '06_mv_coins_garden',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const garden = gardenPath(game);
      ensureDir(game, garden);
      const coin = I18N.obj('coin');
      for (let i = 1; i <= 3; i++) {
        makeSignedFile(game, garden + '/' + coin + '_' + i, artFor('coin'));
      }
    },
    check(game) {
      const chest = chestPath(game);
      const garden = gardenPath(game);
      const coin = I18N.obj('coin');
      for (let i = 1; i <= 3; i++) {
        const name = coin + '_' + i;
        if (game.fs.getNode(garden + '/' + name)) {
          return { pass: false, msg: game.mt('basic/06_mv_coins_garden', "The coin '$coin_name' is still in the garden!", { coin_name: name }) };
        }
        const chestCoin = game.fs.getNode(chest + '/' + name);
        if (!chestCoin) {
          return { pass: false, msg: game.mt('basic/06_mv_coins_garden', "The coin '$coin_name' is not in the chest!", { coin_name: name }) };
        }
        if (!game.fs.checkSign(chest + '/' + name)) {
          return { pass: false, msg: game.mt('basic/06_mv_coins_garden', "The coin '$coin_name' has been tampered with...", { coin_name: name }) };
        }
      }
      return { pass: true };
    },
    clean(game) {
      // remove any stray coins
      const home = game.fs.home;
      const coin = I18N.obj('coin');
      const found = game.fs.find(home, { name: coin + '_?' });
      for (const f of found) game.fs.rm(f, { f: true });
    },
  };

  // ---- basic/07_mv_hidden_coins_garden ----
  M['basic/07_mv_hidden_coins_garden'] = {
    name: '07_mv_hidden_coins_garden',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const garden = gardenPath(game);
      ensureDir(game, garden);
      const coin = I18N.obj('coin');
      // remove old hidden coins
      const gardenNode = game.fs.getNode(garden);
      if (gardenNode) {
        for (const k in gardenNode.children) {
          if (k.startsWith('.' + coin + '_') || k.includes('_' + coin + '_')) {
            delete gardenNode.children[k];
          }
        }
      }
      for (let i = 1; i <= 3; i++) {
        const name = '.' + randInt(100000) + '_' + coin + '_' + i;
        makeSignedFile(game, garden + '/' + name, artFor('coin'));
      }
    },
    check(game) {
      const chest = chestPath(game);
      const garden = gardenPath(game);
      const coin = I18N.obj('coin');
      for (let i = 1; i <= 3; i++) {
        const suffix = '_' + coin + '_' + i;
        // count in garden
        let nGarden = 0, nChest = 0;
        let chestCoin = null;
        const gardenNode = game.fs.getNode(garden);
        if (gardenNode) {
          for (const k in gardenNode.children) {
            if (k.startsWith('.') && k.endsWith(suffix)) nGarden++;
          }
        }
        const chestNode = game.fs.getNode(chest);
        if (chestNode) {
          for (const k in chestNode.children) {
            if (k.startsWith('.') && k.endsWith(suffix)) {
              nChest++;
              chestCoin = chest + '/' + k;
            }
          }
        }
        if (nGarden > 0) {
          return { pass: false, msg: game.mt('basic/07_mv_hidden_coins_garden', "The coin '$coin_name...' is still in the garden!", { coin_name: coin }) };
        }
        if (nChest > 1) {
          return { pass: false, msg: game.mt('basic/07_mv_hidden_coins_garden', "There are several '$coin_name...' in your chest!", { coin_name: coin }) };
        }
        if (nChest === 0) {
          return { pass: false, msg: game.mt('basic/07_mv_hidden_coins_garden', "There is no '$coin_name...' in your chest!", { coin_name: coin }) };
        }
        if (!game.fs.checkSign(chestCoin)) {
          return { pass: false, msg: game.mt('basic/07_mv_hidden_coins_garden', "The coin '$coin_name...' has been tampered with...", { coin_name: coin }) };
        }
      }
      return { pass: true };
    },
    clean(game) {},
  };

  // ---- basic/08_rm_wildcard_spiders_cellar ----
  M['basic/08_rm_wildcard_spiders_cellar'] = {
    name: '08_rm_wildcard_spiders_cellar',
    init(game) {
      const cellar = cellarPath(game);
      ensureDir(game, cellar);
      const cellarNode = game.fs.getNode(cellar);
      const spider = I18N.obj('spider');
      const bat = I18N.obj('bat');
      // remove old spiders/bats
      for (const k in cellarNode.children) {
        if (k.toLowerCase().includes(spider.toLowerCase()) || k.toLowerCase().includes(bat.toLowerCase())) {
          delete cellarNode.children[k];
        }
      }
      for (let i = 1; i <= 50; i++) {
        const name = randInt(100000) + '_' + spider + '_' + i;
        makeSignedFile(game, cellar + '/' + name, artFor('spider'));
      }
      for (let i = 1; i <= 5; i++) {
        const name = randInt(100000) + '_' + bat + '_' + i;
        makeSignedFile(game, cellar + '/' + name, artFor('bat'));
      }
      // record bats checksum
      const bats = Object.keys(cellarNode.children).filter(k => k.includes('_' + bat + '_')).sort();
      game.tmp.bats8 = bats.join('|');
    },
    check(game) {
      const cellar = cellarPath(game);
      const cellarNode = game.fs.getNode(cellar);
      if (!cellarNode) return { pass: false, msg: game.mt('basic/08_rm_wildcard_spiders_cellar', 'There still are some spiders ($nb_spiders) in the cellar!', { nb_spiders: 0 }) };
      const spider = I18N.obj('spider');
      const bat = I18N.obj('bat');
      let nbSpiders = 0;
      const bats = [];
      for (const k in cellarNode.children) {
        if (k.includes('_' + spider + '_')) nbSpiders++;
        if (k.includes('_' + bat + '_')) bats.push(k);
      }
      if (nbSpiders !== 0) {
        return { pass: false, msg: game.mt('basic/08_rm_wildcard_spiders_cellar', 'There still are some spiders ($nb_spiders) in the cellar!', { nb_spiders: nbSpiders }) };
      }
      bats.sort();
      if (bats.join('|') !== (game.tmp.bats8 || '')) {
        return { pass: false, msg: game.mt('basic/08_rm_wildcard_spiders_cellar', 'Some bats have been modified!') };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.bats8;
    },
  };

  // ---- basic/09_rm_wildcard_hidden_spiders_cellar ----
  M['basic/09_rm_wildcard_hidden_spiders_cellar'] = {
    name: '09_rm_wildcard_hidden_spiders_cellar',
    init(game) {
      const cellar = cellarPath(game);
      ensureDir(game, cellar);
      const cellarNode = game.fs.getNode(cellar);
      const spider = I18N.obj('spider');
      const bat = I18N.obj('bat');
      for (const k in cellarNode.children) {
        if (k.toLowerCase().includes(spider.toLowerCase()) || k.startsWith('.' + bat.toLowerCase())) {
          delete cellarNode.children[k];
        }
      }
      for (let i = 1; i <= 50; i++) {
        const name = '.' + randInt(100000) + '_' + spider + '_' + i;
        makeSignedFile(game, cellar + '/' + name, artFor('spider'));
      }
      for (let i = 1; i <= 5; i++) {
        const name = '.' + randInt(100000) + '_' + bat + '_' + i;
        makeSignedFile(game, cellar + '/' + name, artFor('bat'));
      }
      const bats = Object.keys(cellarNode.children).filter(k => k.includes('_' + bat + '_')).sort();
      game.tmp.bats9 = bats.join('|');
    },
    check(game) {
      const cellar = cellarPath(game);
      const cellarNode = game.fs.getNode(cellar);
      if (!cellarNode) return { pass: false, msg: game.mt('basic/09_rm_wildcard_hidden_spiders_cellar', 'There still are some spiders ($nb_spiders) in the cellar!', { nb_spiders: 0 }) };
      const spider = I18N.obj('spider');
      const bat = I18N.obj('bat');
      let nbSpiders = 0;
      const bats = [];
      for (const k in cellarNode.children) {
        if (k.includes('_' + spider + '_')) nbSpiders++;
        if (k.includes('_' + bat + '_')) bats.push(k);
      }
      if (nbSpiders !== 0) {
        return { pass: false, msg: game.mt('basic/09_rm_wildcard_hidden_spiders_cellar', 'There still are some spiders ($nb_spiders) in the cellar!', { nb_spiders: nbSpiders }) };
      }
      bats.sort();
      if (bats.join('|') !== (game.tmp.bats9 || '')) {
        return { pass: false, msg: game.mt('basic/09_rm_wildcard_hidden_spiders_cellar', 'Some bats have been modified!') };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.bats9;
    },
  };

  // ---- basic/10_cp_standard_great_hall ----
  M['basic/10_cp_standard_great_hall'] = {
    name: '10_cp_standard_great_hall',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const hall = greatHallPath(game);
      ensureDir(game, hall);
      const hallNode = game.fs.getNode(hall);
      const standard = I18N.obj('standard');
      const stag = I18N.obj('stag_head');
      const shield = I18N.obj('decorative_shield');
      const armour = I18N.obj('suit_of_armour');
      // remove old
      for (const k in hallNode.children) {
        if (k.includes('_' + stag) || k.includes('_' + shield) || k.includes('_' + armour) || k.includes(standard)) {
          delete hallNode.children[k];
        }
      }
      makeSignedFile(game, hall + '/' + randInt(100000) + '_' + stag, artFor('stag_head'));
      makeSignedFile(game, hall + '/' + randInt(100000) + '_' + shield, artFor('shield'));
      makeSignedFile(game, hall + '/' + randInt(100000) + '_' + armour, artFor('armour'));
      for (let i = 1; i <= 4; i++) {
        makeSignedFile(game, hall + '/' + standard + '_' + i, 'standard ' + i);
      }
      // record hall contents
      game.tmp.hall10 = Object.keys(game.fs.getNode(hall).children).sort().join('|');
    },
    check(game) {
      const hall = greatHallPath(game);
      const chest = chestPath(game);
      const hallNode = game.fs.getNode(hall);
      const chestNode = game.fs.getNode(chest);
      if (!hallNode || !chestNode) return { pass: false, msg: game.mt('basic/10_cp_standard_great_hall', 'You changed the contents of the great hall!') };
      const current = Object.keys(hallNode.children).sort().join('|');
      if (current !== (game.tmp.hall10 || '')) {
        return { pass: false, msg: game.mt('basic/10_cp_standard_great_hall', 'You changed the contents of the great hall!') };
      }
      const standard = I18N.obj('standard');
      const shield = I18N.obj('decorative_shield');
      const stag = I18N.obj('stag_head');
      const armour = I18N.obj('suit_of_armour');
      // check chest doesn't have shield/armour/stag
      for (const k in chestNode.children) {
        if (k.includes(shield) || k.includes(armour) || k.includes(stag)) {
          return { pass: false, msg: game.mt('basic/10_cp_standard_great_hall', 'I only wanted the standards!') };
        }
      }
      // check all standards are in chest
      const hallStandards = Object.keys(hallNode.children).filter(k => k.includes(standard)).sort();
      const chestStandards = Object.keys(chestNode.children).filter(k => k.includes(standard)).sort();
      if (hallStandards.join('|') !== chestStandards.join('|')) {
        return { pass: false, msg: game.mt('basic/10_cp_standard_great_hall', 'I wanted all the standards!') };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.hall10;
    },
  };

  // ---- basic/11_cp_wildcards_tapestries_great_hall ----
  M['basic/11_cp_wildcards_tapestries_great_hall'] = {
    name: '11_cp_wildcards_tapestries_great_hall',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const hall = greatHallPath(game);
      ensureDir(game, hall);
      const hallNode = game.fs.getNode(hall);
      const tapestry = I18N.obj('tapestry');
      const stag = I18N.obj('stag_head');
      const shield = I18N.obj('decorative_shield');
      const armour = I18N.obj('suit_of_armour');
      for (const k in hallNode.children) {
        if (k.includes('_' + stag) || k.includes('_' + shield) || k.includes('_' + armour) || k.includes(tapestry)) {
          delete hallNode.children[k];
        }
      }
      makeSignedFile(game, hall + '/' + randInt(100000) + '_' + stag, artFor('stag_head'));
      makeSignedFile(game, hall + '/' + randInt(100000) + '_' + shield, artFor('shield'));
      makeSignedFile(game, hall + '/' + randInt(100000) + '_' + armour, artFor('armour'));
      for (let i = 1; i <= 10; i++) {
        const name = randInt(100000) + '_' + tapestry + '_' + String(i).padStart(2, '0');
        makeSignedFile(game, hall + '/' + name, artFor('tapestry'));
      }
      game.tmp.hall11 = Object.keys(game.fs.getNode(hall).children).sort().join('|');
    },
    check(game) {
      const hall = greatHallPath(game);
      const chest = chestPath(game);
      const hallNode = game.fs.getNode(hall);
      const chestNode = game.fs.getNode(chest);
      if (!hallNode || !chestNode) return { pass: false, msg: game.mt('basic/11_cp_wildcards_tapestries_great_hall', 'You changed the contents of the great hall!') };
      const current = Object.keys(hallNode.children).sort().join('|');
      if (current !== (game.tmp.hall11 || '')) {
        return { pass: false, msg: game.mt('basic/11_cp_wildcards_tapestries_great_hall', 'You changed the contents of the great hall!') };
      }
      const tapestry = I18N.obj('tapestry');
      const shield = I18N.obj('decorative_shield');
      const stag = I18N.obj('stag_head');
      const armour = I18N.obj('suit_of_armour');
      for (const k in chestNode.children) {
        if (k.includes(shield) || k.includes(armour) || k.includes(stag)) {
          return { pass: false, msg: game.mt('basic/11_cp_wildcards_tapestries_great_hall', 'I only wanted the tapestries!') };
        }
      }
      const hallTapestries = Object.keys(hallNode.children).filter(k => k.includes(tapestry)).sort();
      const chestTapestries = Object.keys(chestNode.children).filter(k => k.includes(tapestry)).sort();
      if (hallTapestries.join('|') !== chestTapestries.join('|')) {
        return { pass: false, msg: game.mt('basic/11_cp_wildcards_tapestries_great_hall', 'I wanted all the tapestries!') };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.hall11;
    },
  };

  // ---- basic/12_cp_ls_mtime_paintings_tower ----
  M['basic/12_cp_ls_mtime_paintings_tower'] = {
    name: '12_cp_ls_mtime_paintings_tower',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const floor = firstFloorPath(game);
      ensureDir(game, floor);
      // remove old paintings
      const found = game.fs.find(game.fs.home, { iname: I18N.obj('painting') + '_*' });
      for (const f of found) game.fs.rm(f, { f: true });
      const painting = I18N.obj('painting');
      const now = Date.now();
      const names = [];
      // 3 paintings with different mtimes
      const p1 = painting + '_' + randomString(8);
      const p2 = painting + '_' + randomString(8);
      const p3 = painting + '_' + randomString(8);
      makeSignedFile(game, floor + '/' + p1, artFor('painting'));
      makeSignedFile(game, floor + '/' + p2, artFor('painting'));
      makeSignedFile(game, floor + '/' + p3, artFor('painting'));
      // set mtimes: p1 oldest (1980s), p2 (1995s), p3 (2010s)
      game.fs.getNode(floor + '/' + p1).mtime = new Date(1980 + randInt(10), randInt(12), 1 + randInt(28)).getTime();
      game.fs.getNode(floor + '/' + p2).mtime = new Date(1995 + randInt(10), randInt(12), 1 + randInt(28)).getTime();
      game.fs.getNode(floor + '/' + p3).mtime = new Date(2010 + randInt(10), randInt(12), 1 + randInt(28)).getTime();
      game.tmp.painting12 = p1; // the oldest
    },
    check(game) {
      const chest = chestPath(game);
      const floor = firstFloorPath(game);
      const filename = game.tmp.painting12;
      if (!filename) return { pass: false, msg: game.mt('basic/12_cp_ls_mtime_paintings_tower', 'There is no painting in your chest...') };
      const painting = I18N.obj('painting');
      const chestNode = game.fs.getNode(chest);
      let n = 0;
      if (chestNode) {
        for (const k in chestNode.children) if (k.startsWith(painting + '_')) n++;
      }
      if (n === 0) return { pass: false, msg: game.mt('basic/12_cp_ls_mtime_paintings_tower', 'There is no painting in your chest...') };
      if (n > 1) return { pass: false, msg: game.mt('basic/12_cp_ls_mtime_paintings_tower', 'There are too many paintings in your chest...') };
      if (!game.fs.getNode(floor + '/' + filename)) {
        return { pass: false, msg: game.mt('basic/12_cp_ls_mtime_paintings_tower', 'The painting is not in the tower anymore...') };
      }
      if (!game.fs.getNode(chest + '/' + filename)) {
        return { pass: false, msg: game.mt('basic/12_cp_ls_mtime_paintings_tower', 'The painting is not in your chest...') };
      }
      if (!game.fs.checkSign(chest + '/' + filename)) {
        return { pass: false, msg: game.mt('basic/12_cp_ls_mtime_paintings_tower', 'The painting in your chest is invalid...') };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.painting12;
    },
  };

  // ---- misc/01_cal_nostradamus ----
  M['misc/01_cal_nostradamus'] = {
    name: '01_cal_nostradamus',
    init(game) {
      const YYYY = 1902 + randInt(136);
      const MM = String(1 + randInt(12)).padStart(2, '0');
      const DD = String(13 + randInt(15)).padStart(2, '0');
      game.tmp.calDate = { YYYY, MM, DD };
      game.tmp.calAnswer = new Date(YYYY, parseInt(MM) - 1, parseInt(DD)).getDay();
    },
    goal(game) {
      const d = game.tmp.calDate;
      let g = I18N.goalText('misc/01_cal_nostradamus');
      g = g.replace(/\$YYYY/g, d.YYYY).replace(/\$MM/g, d.MM).replace(/\$DD/g, d.DD);
      return g;
    },
    check(game) {
      // interactive: ask for the day of week
      const d = game.tmp.calDate;
      const question = game.mt('misc/01_cal_nostradamus', 'What was the day of the week for the $MM-$DD-$YYYY?', { MM: d.MM, DD: d.DD, YYYY: d.YYYY });
      const daysEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const daysFr = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
      const days = (I18N.getLang() === 'fr') ? daysFr : daysEn;
      return {
        interactive: true,
        question: question + '\n' + days.map((day, i) => '  ' + (i + 1) + ' : ' + day).join('\n') + '\n' + game.mt('misc/01_cal_nostradamus', 'Your answer:') + ' ',
        validate: (answer) => {
          const n = parseInt(answer.trim(), 10);
          if (isNaN(n) || n < 1 || n > 7) {
            return { pass: false, msg: game.mt('misc/01_cal_nostradamus', "That's not even a valid answer!") };
          }
          // day 1 = Sunday (2000-05-01 was a Sunday)
          const targetDow = (n - 1) % 7; // 0=Sunday
          if (targetDow === game.tmp.calAnswer) {
            return { pass: true };
          }
          return { pass: false, msg: game.mt('misc/01_cal_nostradamus', "That's not even a valid answer!") };
        },
      };
    },
    clean(game) {
      delete game.tmp.calDate;
      delete game.tmp.calAnswer;
    },
  };

  // ---- intermediate/01_alias_la ----
  M['intermediate/01_alias_la'] = {
    name: '01_alias_la',
    init(game) {
      // create a hidden nice rock in the current dir
      const cwd = game.fs.cwd;
      const rock = I18N.obj('nice_rock');
      makeSignedFile(game, cwd + '/.' + rock, artFor('nice_rock'));
    },
    check(game) {
      const alias = game.shell.aliases['la'];
      if (alias === undefined) {
        return { pass: false, msg: game.mt('intermediate/01_alias_la', "The alias 'la' doesn't exist...") };
      }
      const cmd = alias.replace(/['"]/g, '').replace(/\s+/g, '');
      if (cmd !== 'ls-A') {
        return { pass: false, msg: game.mt('intermediate/01_alias_la', "The alias 'la' doesn't run 'ls -A'...") };
      }
      return { pass: true };
    },
    clean(game) {},
  };

  // ---- misc/02_nano_journal ----
  M['misc/02_nano_journal'] = {
    name: '02_nano_journal',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
    },
    check(game) {
      const chest = chestPath(game);
      const journal = I18N.obj('journal') + '.txt';
      const journalFile = chest + '/' + journal;
      const node = game.fs.getNode(journalFile);
      if (!node) {
        return { pass: false, msg: game.mt('misc/02_nano_journal', "The file '$journal_file' doesn't exist...", { journal_file: '~/' + journalFile.slice(game.fs.home.length + 1) }) };
      }
      if (node.isDir()) {
        return { pass: false, msg: game.mt('misc/02_nano_journal', "'$journal_file' is a directory!", { journal_file: '~/' + journalFile.slice(game.fs.home.length + 1) }) };
      }
      if (node.content.length === 0) {
        return { pass: false, msg: game.mt('misc/02_nano_journal', "The file '$journal_file' is empty...", { journal_file: '~/' + journalFile.slice(game.fs.home.length + 1) }) };
      }
      return { pass: true };
    },
    clean(game) {},
  };

  // ---- intermediate/02_alias_journal ----
  M['intermediate/02_alias_journal'] = {
    name: '02_alias_journal',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
    },
    check(game) {
      const aliasName = I18N.obj('journal');
      const alias = game.shell.aliases[aliasName];
      if (alias === undefined) {
        return { pass: false, msg: game.mt('intermediate/02_alias_journal', "No alias '$alias_name' has been found...", { alias_name: aliasName }) };
      }
      const editor = game.shell.env.EDITOR || 'nano';
      const cmd = alias.replace(/['"]/g, '');
      if (!cmd.includes(editor)) {
        return { pass: false, msg: game.mt('intermediate/02_alias_journal', "Your alias doesn't use the command '$EDITOR'...", { EDITOR: editor }) };
      }
      // extract the file path from the alias
      const m = cmd.match(new RegExp(editor + '\\s+(.+)$'));
      if (!m) {
        return { pass: false, msg: game.mt('intermediate/02_alias_journal', "Your alias doesn't use the command '$EDITOR'...", { EDITOR: editor }) };
      }
      let target = m[1].trim().replace(/['"]/g, '');
      // expand ~
      target = game.fs.resolve(target);
      const expected = chestPath(game) + '/' + I18N.obj('journal') + '.txt';
      if (target !== expected) {
        return { pass: false, msg: game.mt('intermediate/02_alias_journal', "It seems you alias doesn't refer to the appropriate file ($target_path).\nMake sure to use an absolute path...", { target_path: target }) };
      }
      return { pass: true };
    },
    clean(game) {},
  };

  // ---- intermediate/03_tab_spider_lair ----
  M['intermediate/03_tab_spider_lair'] = {
    name: '03_tab_spider_lair',
    init(game) {
      const cellar = cellarPath(game);
      ensureDir(game, cellar);
      const lairName = I18N.obj('Lair_of_the_spider_queen') + ' ' + randomAlphaNum(16) + ' ' + randomAlphaNum(16);
      const lair = cellar + '/' + lairName;
      ensureDir(game, lair);
      const queen = randomAlphaNum(16) + '_' + I18N.obj('spider_queen') + '_' + randomAlphaNum(16);
      const bat = randomAlphaNum(16) + '_' + I18N.obj('baby_bat') + '_' + randomAlphaNum(16);
      makeSignedFile(game, lair + '/' + queen, artFor('spider_queen'));
      makeSignedFile(game, lair + '/' + bat, artFor('baby_bat'));
      game.tmp.lair = lair;
      game.tmp.startTime = Date.now();
    },
    check(game) {
      const MAX_DELAY = window.DELAI_ARAIGNEE || 20; // réglable dans js/config.js
      const lair = game.tmp.lair;
      if (!lair) return { pass: false, msg: game.mt('intermediate/03_tab_spider_lair', 'You are not in the queen spider lair!') };
      if (game.fs.cwd !== lair) {
        return { pass: false, msg: game.mt('intermediate/03_tab_spider_lair', 'You are not in the queen spider lair!') };
      }
      const lairNode = game.fs.getNode(lair);
      const queen = I18N.obj('spider_queen');
      const bat = I18N.obj('baby_bat');
      let hasQueen = false, hasBat = false;
      if (lairNode) {
        for (const k in lairNode.children) {
          if (k.includes(queen)) hasQueen = true;
          if (k.includes(bat)) hasBat = true;
        }
      }
      if (hasQueen) return { pass: false, msg: game.mt('intermediate/03_tab_spider_lair', 'The queen spider is still in its lair...') };
      if (!hasBat) return { pass: false, msg: game.mt('intermediate/03_tab_spider_lair', 'Where is the baby bat?') };
      const elapsed = Math.floor((Date.now() - game.tmp.startTime) / 1000);
      if (elapsed > MAX_DELAY) {
        return { pass: false, msg: game.mt('intermediate/03_tab_spider_lair', 'Good, but you took $nb_seconds seconds. You needed to take less than $MAX_DELAY seconds...', { nb_seconds: elapsed, MAX_DELAY: MAX_DELAY }) };
      }
      return { pass: true, msg: game.mt('intermediate/03_tab_spider_lair', 'Perfect, it took you only $nb_seconds seconds to complete this mission!', { nb_seconds: elapsed }) };
    },
    clean(game) {
      if (game.tmp.lair) {
        game.fs.rm(game.tmp.lair, { r: true, f: true });
      }
      delete game.tmp.lair;
      delete game.tmp.startTime;
    },
  };

  // ---- intermediate/05_background ----
  M['intermediate/05_background'] = {
    name: '05_background',
    init(game) {
      // flarigo is a command; nothing to set up in the world
      game.tmp.flarigoCount = 0;
    },
    goal(game) {
      let g = I18N.goalText('intermediate/05_background');
      g = g.replace(/\$command/g, I18N.obj('flarigo'));
      return g;
    },
    check(game) {
      // count flarigo processes that were started (background)
      // The pyrotechnician looks for 2 seconds; we check how many flarigo
      // background jobs exist.
      const procs = game.shell.processes.filter(p => p.name === I18N.obj('flarigo') && p.status !== 'done');
      const nb = procs.length;
      if (nb >= 3) {
        return { pass: true, msg: game.mt('intermediate/05_background', 'Great, that looked good!') };
      }
      if (nb === 0) {
        return { pass: false, msg: game.mt('intermediate/05_background', "Mmm... I didn't see anything.") + '\n\n' + game.mt('intermediate/05_background', 'NOTE: you need to make sure the pyrotechnician sees all the fireworks while he is waiting.') };
      }
      return { pass: false, msg: game.mt('intermediate/05_background', 'Mmm... I only saw $NB fireworks. That\'s not enough.', { NB: nb }) + '\n\n' + game.mt('intermediate/05_background', 'NOTE: you need to make sure the pyrotechnician sees all the fireworks while he is waiting.') };
    },
    clean(game) {
      // kill flarigo processes
      for (const p of game.shell.processes) {
        if (p.name === I18N.obj('flarigo')) game.shell._terminateProc(p);
      }
      delete game.tmp.flarigoCount;
    },
  };

  // ---- intermediate/06_control-C ----
  M['intermediate/06_control-C'] = {
    name: '06_control-C',
    init(game) {
      const code = randomAlphaNum(4).toUpperCase();
      game.tmp.charmCode = code;
      game.tmp.charmTries = 0;
    },
    goal(game) {
      let g = I18N.goalText('intermediate/06_control-C');
      g = g.replace(/\$command/g, I18N.obj('charmiglio'));
      return g;
    },
    charmiglio(game, args, io) {
      const code = game.tmp.charmCode;
      if (!code) { io.stdout.writeln(I18N.t('charmiglio_msg')); return 0; }
      const input = (args[0] || '').toUpperCase();
      if (input === code) {
        io.stdout.writeln(I18N.t('charmiglio_ok'));
        game.tmp.charmSolved = true;
        return 0;
      }
      // wrong: simulate a long reaction that the player must interrupt
      io.stdout.writeln(I18N.t('charmiglio_msg'));
      // start a background process that will run "forever" until killed
      const proc = game.shell._startProcess({
        name: I18N.obj('charmiglio'),
        cmd: I18N.obj('charmiglio') + ' ' + args[0],
        interval: 1000,
        tick: (p, shell) => {
          // keep running; player must Ctrl-C (kill INT) or kill it
        },
      });
      game.tmp.charmProc = proc.pid;
      return 0;
    },
    check(game) {
      const code = game.tmp.charmCode;
      if (!code) return { pass: false };
      if (game.tmp.charmSolved) {
        return { pass: true, msg: game.mt('intermediate/06_control-C', 'It works! The special incantation is $CODE', { CODE: code }) };
      }
      // ask for the code
      return {
        interactive: true,
        question: game.mt('intermediate/06_control-C', "What's a valid 4 letters sequence?") + ' ',
        validate: (answer) => {
          const a = answer.trim().toUpperCase();
          if (a === code) {
            game.tmp.charmSolved = true;
            return { pass: true, msg: game.mt('intermediate/06_control-C', 'It works! The special incantation is $CODE', { CODE: code }) };
          }
          return { pass: false, msg: game.mt('intermediate/06_control-C', "That's not working, try a different combination...") };
        },
      };
    },
    clean(game) {
      if (game.tmp.charmProc) {
        game.shell._killProc(game.tmp.charmProc, 'KILL');
      }
      delete game.tmp.charmCode;
      delete game.tmp.charmTries;
      delete game.tmp.charmSolved;
      delete game.tmp.charmProc;
    },
  };

  // ---- finding_files_maze/01_ls_cd ----
  M['finding_files_maze/01_ls_cd'] = {
    name: '01_ls_cd',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const maze = mazePath(game);
      // clear maze
      game.fs.rm(maze, { r: true, f: true });
      ensureDir(game, maze);
      const leaves = genMaze(game, maze, 3, 2, 1);
      const coinDir = leaves[randInt(leaves.length)];
      const coinName = 'OOOOO_' + I18N.obj('copper_coin') + '_OOOOO';
      const content = game.fs._hash(coinDir);
      game.fs.write(coinDir + '/' + coinName, content + '\n');
      game.tmp.copperCoin = content;
    },
    goal(game) {
      let g = I18N.goalText('finding_files_maze/01_ls_cd');
      g = g.replace(/\$maze/g, mazePath(game));
      return g;
    },
    check(game) {
      const maze = mazePath(game);
      const chest = chestPath(game);
      const coin = I18N.obj('copper_coin');
      // check no copper coin in maze
      const inMaze = game.fs.find(maze, { name: '*' + coin + '*' });
      if (inMaze.length > 0) {
        return { pass: false, msg: game.mt('finding_files_maze/01_ls_cd', 'There still are some copper coins in the maze!') };
      }
      // check coin in chest
      const chestNode = game.fs.getNode(chest);
      let coinFile = null;
      if (chestNode) {
        for (const k in chestNode.children) {
          if (k.includes(coin)) coinFile = chest + '/' + k;
        }
      }
      if (!coinFile) {
        return { pass: false, msg: game.mt('finding_files_maze/01_ls_cd', 'There is no copper coin in your chest!') };
      }
      const node = game.fs.getNode(coinFile);
      if (node.content.trim() !== (game.tmp.copperCoin || '')) {
        return { pass: false, msg: game.mt('finding_files_maze/01_ls_cd', 'Booh... The copper coin in you chest is invalid!') };
      }
      return { pass: true };
    },
    clean(game) {
      game.fs.rm(mazePath(game), { r: true, f: true });
      ensureDir(game, mazePath(game));
      delete game.tmp.copperCoin;
    },
  };

  // ---- finding_files_maze/02_tree ----
  M['finding_files_maze/02_tree'] = {
    name: '02_tree',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const maze = mazePath(game);
      game.fs.rm(maze, { r: true, f: true });
      ensureDir(game, maze);
      const leaves = genMaze(game, maze, 3, 3, 1);
      const coinDir = leaves[randInt(leaves.length)];
      const coinName = 'OOOOO_' + I18N.obj('silver_coin') + '_OOOOO';
      const content = game.fs._hash(coinDir);
      game.fs.write(coinDir + '/' + coinName, content + '\n');
      game.tmp.silverCoin = content;
    },
    check(game) {
      const maze = mazePath(game);
      const chest = chestPath(game);
      const coin = I18N.obj('silver_coin');
      const inMaze = game.fs.find(maze, { name: '*' + coin + '*' });
      if (inMaze.length > 0) {
        return { pass: false, msg: game.mt('finding_files_maze/02_tree', 'There still are some silver coins in the maze!') };
      }
      const chestNode = game.fs.getNode(chest);
      let coinFile = null;
      if (chestNode) {
        for (const k in chestNode.children) {
          if (k.includes(coin)) coinFile = chest + '/' + k;
        }
      }
      if (!coinFile) {
        return { pass: false, msg: game.mt('finding_files_maze/02_tree', 'There is no silver coin in your chest!') };
      }
      const node = game.fs.getNode(coinFile);
      if (node.content.trim() !== (game.tmp.silverCoin || '')) {
        return { pass: false, msg: game.mt('finding_files_maze/02_tree', 'The silver coin in you chest is invalid!') };
      }
      return { pass: true };
    },
    clean(game) {
      game.fs.rm(mazePath(game), { r: true, f: true });
      ensureDir(game, mazePath(game));
      delete game.tmp.silverCoin;
    },
  };

  // ---- finding_files_maze/03_find_1 ----
  M['finding_files_maze/03_find_1'] = {
    name: '03_find_1',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const maze = mazePath(game);
      game.fs.rm(maze, { r: true, f: true });
      ensureDir(game, maze);
      const leaves = genMaze(game, maze, 3, 10, 2);
      const dir1 = leaves[0];
      const dir2 = leaves[1];
      const gold = I18N.obj('gold_coin');
      const gold2 = I18N.obj('GolD_CoiN');
      const c1 = game.fs._hash(dir1);
      const c2 = game.fs._hash(dir2);
      game.fs.write(dir1 + '/' + gold + '_1', c1 + '\n');
      game.fs.write(dir2 + '/' + gold2 + '_2', c2 + '\n');
      game.tmp.goldCoin1 = c1;
      game.tmp.goldCoin2 = c2;
    },
    check(game) {
      const maze = mazePath(game);
      const chest = chestPath(game);
      const gold = I18N.obj('gold_coin');
      const gold2 = I18N.obj('GolD_CoiN');
      const inMaze = game.fs.find(maze, { iname: gold, type: 'f' });
      if (inMaze.length > 2) {
        return { pass: false, msg: game.mt('finding_files_maze/03_find_1', 'There are too many gold coins in the maze!') };
      }
      if (inMaze.length > 0) {
        return { pass: false, msg: game.mt('finding_files_maze/03_find_1', 'There still are some gold coins in the maze!') };
      }
      const chestNode = game.fs.getNode(chest);
      let coin1 = null, coin2 = null;
      if (chestNode) {
        for (const k in chestNode.children) {
          if (k.endsWith(gold + '_1')) coin1 = chest + '/' + k;
          if (k.endsWith(gold2 + '_2')) coin2 = chest + '/' + k;
        }
      }
      if (!coin1 || !coin2) {
        return { pass: false, msg: game.mt('finding_files_maze/03_find_1', 'Some of the coins are not in your chest!') };
      }
      if (game.fs.getNode(coin1).content.trim() !== (game.tmp.goldCoin1 || '')) {
        return { pass: false, msg: game.mt('finding_files_maze/03_find_1', "Coin '$coin_name' in your chest is invalid!", { coin_name: gold + '_1' }) };
      }
      if (game.fs.getNode(coin2).content.trim() !== (game.tmp.goldCoin2 || '')) {
        return { pass: false, msg: game.mt('finding_files_maze/03_find_1', "Coin '$coin_name' in your chest is invalid!", { coin_name: gold2 + '_2' }) };
      }
      return { pass: true };
    },
    clean(game) {
      game.fs.rm(mazePath(game), { r: true, f: true });
      ensureDir(game, mazePath(game));
      delete game.tmp.goldCoin1;
      delete game.tmp.goldCoin2;
    },
  };

  // ---- pipe_intro_book_of_potions/01_head ----
