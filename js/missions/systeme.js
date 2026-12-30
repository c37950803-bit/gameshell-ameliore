// Missions d’origine : systeme. L’ordre de chargement compte.
  M['processes/01_ps_kill'] = {
    name: '01_ps_kill',
    init(game) {
      const spellName = I18N.obj('spell');
      const proc = game.shell._startProcess({
        name: spellName,
        cmd: spellName,
        interval: 3000,
        tick: (p, shell) => {
          const art = ['      *#@*', '     &_**/~', '       !$-#'];
          const indent = ' '.repeat(2 + randInt(15));
          shell.sink.writeln(indent + art[randInt(art.length)]);
        },
      });
      game.tmp.spellPid = proc.pid;
    },
    goal(game) {
      let g = I18N.goalText('processes/01_ps_kill');
      g = g.replace(/\$PS/g, 'ps');
      return g;
    },
    check(game) {
      const pid = game.tmp.spellPid;
      const proc = game.shell._findProc(pid);
      if (proc && proc.status !== 'done') {
        return { pass: false, msg: game.mt('processes/01_ps_kill', 'The spell is still running!') };
      }
      return { pass: true };
    },
    clean(game) {
      if (game.tmp.spellPid) {
        game.shell._killProc(game.tmp.spellPid, 'KILL');
      }
      delete game.tmp.spellPid;
    },
  };

  // ---- processes/02_ps_kill_signal ----
  M['processes/02_ps_kill_signal'] = {
    name: '02_ps_kill_signal',
    init(game) {
      const spellName = I18N.obj('spell');
      game.tmp.spellPids = [];
      const startSpell = () => {
        const proc = game.shell._startProcess({
          name: spellName,
          cmd: spellName,
          interval: 3000,
          onSignal: {
            TERM: (p, shell) => {
              shell.sink.writeln(game.mt('processes/02_ps_kill_signal', "You'll need to do better than that to kill my spell!"));
              // spawn a new spell
              const newProc = startSpell();
              game.tmp.spellPids.push(newProc.pid);
            },
          },
          tick: (p, shell) => {
            const art = ['      *#@*', '     $@%#\\4', '     &"_%<@', '      +8^@j', '       #!v@'];
            const indent = ' '.repeat(2 + randInt(15));
            shell.sink.writeln(indent + art[randInt(art.length)]);
          },
        });
        game.tmp.spellPids.push(proc.pid);
        return proc;
      };
      startSpell();
    },
    goal(game) {
      let g = I18N.goalText('processes/02_ps_kill_signal');
      g = g.replace(/\$PS/g, 'ps');
      return g;
    },
    check(game) {
      const spellName = I18N.obj('spell');
      const running = game.shell.processes.filter(p => p.name === spellName && p.status !== 'done');
      if (running.length > 0) {
        return { pass: false, msg: game.mt('processes/02_ps_kill_signal', 'Some spells ($nb_spells) are still running!', { nb_spells: running.length }) };
      }
      if ((game.tmp.spellPids || []).length < 2) {
        return { pass: false, msg: game.mt('processes/02_ps_kill_signal', "You haven't tried using the standard TERM signal on the spell.") };
      }
      return { pass: true };
    },
    clean(game) {
      for (const pid of (game.tmp.spellPids || [])) {
        game.shell._killProc(pid, 'KILL');
      }
      delete game.tmp.spellPids;
    },
  };

  // ---- processes/03_pstree_kill ----
  M['processes/03_pstree_kill'] = {
    name: '03_pstree_kill',
    init(game) {
      const cellar = cellarPath(game);
      ensureDir(game, cellar);
      const fairyName = I18N.obj('nice_fairy');
      const impName = I18N.obj('mischievous_imp');
      const spellName = I18N.obj('spell');
      game.tmp.fairySpellPids = [];
      game.tmp.impSpellPids = [];
      game.tmp.snowflakes = [];

      const startSpell = (parent, isFairy) => {
        const proc = game.shell._startProcess({
          name: spellName,
          cmd: spellName,
          parent: parent.pid,
          interval: 3000,
          tick: (p, shell) => {
            const objName = isFairy ? I18N.obj('snowflake') : I18N.obj('coal');
            const name = randInt(100000) + '_' + objName;
            makeSignedFile(game, cellar + '/' + name, artFor(isFairy ? 'snowflake' : 'coal'));
            if (isFairy) game.tmp.snowflakes.push(name);
          },
        });
        if (isFairy) game.tmp.fairySpellPids.push(proc.pid);
        else game.tmp.impSpellPids.push(proc.pid);
        return proc;
      };

      const fairy = game.shell._startProcess({
        name: fairyName,
        cmd: fairyName,
        interval: 100000,
      });
      game.tmp.fairyPid = fairy.pid;
      for (let i = 0; i < 3; i++) startSpell(fairy, true);

      const imp = game.shell._startProcess({
        name: impName,
        cmd: impName,
        interval: 100000,
      });
      game.tmp.impPid = imp.pid;
      for (let i = 0; i < 3; i++) startSpell(imp, false);
    },
    check(game) {
      const fairyName = I18N.obj('nice_fairy');
      const impName = I18N.obj('mischievous_imp');
      const spellName = I18N.obj('spell');
      const cellar = cellarPath(game);
      // fairy still running?
      const fairy = game.shell._findProc(game.tmp.fairyPid);
      if (!fairy || fairy.status === 'done') {
        return { pass: false, msg: game.mt('processes/03_pstree_kill', 'Did you kill the fairy?') };
      }
      const imp = game.shell._findProc(game.tmp.impPid);
      if (!imp || imp.status === 'done') {
        return { pass: false, msg: game.mt('processes/03_pstree_kill', 'Did you kill the imp?') };
      }
      // fairy's spells still running (>=3)?
      const fairySpellsRunning = game.tmp.fairySpellPids.filter(pid => {
        const p = game.shell._findProc(pid);
        return p && p.status !== 'done';
      }).length;
      if (fairySpellsRunning < 3) {
        return { pass: false, msg: game.mt('processes/03_pstree_kill', "Did you remove some of the fairy's spells?") };
      }
      // imp's spells all killed?
      const impSpellsRunning = game.tmp.impSpellPids.filter(pid => {
        const p = game.shell._findProc(pid);
        return p && p.status !== 'done';
      }).length;
      if (impSpellsRunning !== 0) {
        return { pass: false, msg: game.mt('processes/03_pstree_kill', "Are you sure you removed all the imp's spells?") };
      }
      // no coal in cellar?
      const coal = I18N.obj('coal');
      const cellarNode = game.fs.getNode(cellar);
      let nbCoals = 0;
      if (cellarNode) {
        for (const k in cellarNode.children) if (k.includes('_' + coal)) nbCoals++;
      }
      if (nbCoals !== 0) {
        return { pass: false, msg: game.mt('processes/03_pstree_kill', 'There still is some coal in the cellar!') };
      }
      // all snowflakes still present?
      const snowflake = I18N.obj('snowflake');
      let missing = 0;
      if (cellarNode) {
        for (const sf of game.tmp.snowflakes) {
          if (!cellarNode.children[sf]) missing++;
        }
      }
      if (missing > 0) {
        return { pass: false, msg: game.mt('processes/03_pstree_kill', 'Did you melt some of the snowflakes?') };
      }
      return { pass: true };
    },
    clean(game) {
      // kill all spells, fairy, imp
      for (const pid of (game.tmp.fairySpellPids || [])) game.shell._killProc(pid, 'KILL');
      for (const pid of (game.tmp.impSpellPids || [])) game.shell._killProc(pid, 'KILL');
      if (game.tmp.fairyPid) game.shell._killProc(game.tmp.fairyPid, 'KILL');
      if (game.tmp.impPid) game.shell._killProc(game.tmp.impPid, 'KILL');
      // remove coal and extra snowflakes
      const cellar = cellarPath(game);
      const cellarNode = game.fs.getNode(cellar);
      if (cellarNode) {
        const coal = I18N.obj('coal');
        const snowflake = I18N.obj('snowflake');
        let sfCount = 0;
        for (const k in cellarNode.children) {
          if (k.includes('_' + coal)) delete cellarNode.children[k];
          else if (k.includes('_' + snowflake)) sfCount++;
        }
        // keep at most 10 snowflakes
        const sfs = Object.keys(cellarNode.children).filter(k => k.includes('_' + snowflake));
        for (let i = 10; i < sfs.length; i++) delete cellarNode.children[sfs[i]];
      }
      delete game.tmp.fairySpellPids;
      delete game.tmp.impSpellPids;
      delete game.tmp.snowflakes;
      delete game.tmp.fairyPid;
      delete game.tmp.impPid;
    },
  };

  // ---- stdin_stdout_stderr/01_stdin_additions ----
  M['stdin_stdout_stderr/01_stdin_additions'] = {
    name: '01_stdin_additions',
    init(game) {
      const questions = [];
      for (let i = 0; i < 5; i++) {
        const a = 1 + randInt(100);
        const b = 1 + randInt(100);
        questions.push({ a, b, r: a + b });
      }
      game.tmp.additions = questions;
    },
    check(game) {
      const questions = game.tmp.additions;
      if (!questions || questions.length === 0) return { pass: false };
      let idx = 0;
      return {
        interactive: true,
        multi: true,
        question: (i) => questions[i].a + ' + ' + questions[i].b + ' = ?? ',
        count: questions.length,
        validate: (answer, i) => {
          const n = parseInt(answer.trim(), 10);
          if (isNaN(n)) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/01_stdin_additions', "That's not even a number!") };
          }
          if (n !== questions[i].r) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/01_stdin_additions', 'Too bad! The answer was $result...', { result: questions[i].r }) };
          }
          return { pass: true };
        },
      };
    },
    clean(game) {
      delete game.tmp.additions;
    },
  };

  // ---- stdin_stdout_stderr/02_stdin_redirection_multiplications ----
  M['stdin_stdout_stderr/02_stdin_redirection_multiplications'] = {
    name: '02_stdin_redirection_multiplications',
    init(game) {
      const library = libraryPath(game);
      ensureDir(game, library);
      // create the cheat book
      const cheat = '.' + I18N.obj('How_to_cheat_for_exams');
      game.fs.write(library + '/' + cheat, game.mt('stdin_stdout_stderr/02_stdin_redirection_multiplications', 'The book \'Mathematics_101\' contains all the answers.\nJust copy all its lines to get perfect score.') + '\n');
      // create the math book with answers
      const book = I18N.obj('Mathematics_101');
      const questions = [];
      const answers = [];
      for (let i = 0; i < 100; i++) {
        const a = 1 + randInt(100);
        const b = 1 + randInt(100);
        questions.push({ a, b, r: a * b });
        answers.push(String(a * b));
      }
      game.fs.write(library + '/' + book, answers.join('\n') + '\n');
      game.tmp.multiplications = questions;
    },
    check(game) {
      const questions = game.tmp.multiplications;
      if (!questions) return { pass: false };
      const startTime = Date.now();
      const TIME_LIMIT = 10000;
      return {
        interactive: true,
        multi: true,
        question: (i) => questions[i].a + ' * ' + questions[i].b + ' = ?? ',
        count: questions.length,
        validate: (answer, i) => {
          if (Date.now() - startTime > TIME_LIMIT) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/02_stdin_redirection_multiplications', 'Too slow! You need to give the answers in less than 10 seconds...') };
          }
          const n = parseInt(answer.trim(), 10);
          if (isNaN(n)) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/02_stdin_redirection_multiplications', "That's not even a number!") };
          }
          if (n !== questions[i].r) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/02_stdin_redirection_multiplications', 'Too bad! The answer was $result...', { result: questions[i].r }) };
          }
          return { pass: true };
        },
      };
    },
    clean(game) {
      delete game.tmp.multiplications;
    },
  };

  // ---- stdin_stdout_stderr/03_stdout_redirection_inventory ----
  M['stdin_stdout_stderr/03_stdout_redirection_inventory'] = {
    name: '03_stdout_redirection_inventory',
    init(game) {
      const office = officePath(game);
      ensureDir(game, office);
      const grimoire = I18N.obj('grimoire');
      // remove old grimoires
      const officeNode = game.fs.getNode(office);
      for (const k in officeNode.children) {
        if (k.startsWith(grimoire + '_')) delete officeNode.children[k];
      }
      const names = [];
      for (let i = 0; i < 100; i++) {
        const name = grimoire + '_' + randInt(100000);
        game.fs.write(office + '/' + name, randomString(100) + '\n');
        if (randInt(2) === 0) {
          game.fs.chmod(office + '/' + name, '---r--r--');
        }
        names.push(name);
      }
      game.tmp.inventory = names.sort().join('\n');
    },
    check(game) {
      const office = officePath(game);
      const drawer = drawerPath(game);
      const inventoryFile = I18N.obj('inventory.txt');
      const node = game.fs.getNode(drawer + '/' + inventoryFile);
      if (!node || !node.isFile()) {
        return { pass: false, msg: game.mt('stdin_stdout_stderr/03_stdout_redirection_inventory', 'There is no $inventory_file in the drawer...', { inventory_file: inventoryFile }) };
      }
      const lines = node.content.split('\n').filter(l => l !== '').sort();
      const expected = (game.tmp.inventory || '').split('\n').filter(l => l !== '').sort();
      if (lines.join('\n') !== expected.join('\n')) {
        return { pass: false, msg: game.mt('stdin_stdout_stderr/03_stdout_redirection_inventory', 'The content of $inventory_file is invalid.\nYou can check its content with the command\n    $ less $inventory_file', { inventory_file: inventoryFile }) };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.inventory;
    },
  };

  // ---- stdin_stdout_stderr/04_stderr_dev-null_grimoires ----
  M['stdin_stdout_stderr/04_stderr_dev-null_grimoires'] = {
    name: '04_stderr_dev-null_grimoires',
    init(game) {
      const office = officePath(game);
      ensureDir(game, office);
      const grimoire = I18N.obj('grimoire');
      const officeNode = game.fs.getNode(office);
      for (const k in officeNode.children) {
        if (k.startsWith(grimoire + '_')) delete officeNode.children[k];
      }
      const patterns = ['gsh', 'gsH', 'gSh', 'gSH', 'Gsh', 'GsH', 'GSh', 'GSH'];
      const matching = [];
      for (let i = 0; i < 100; i++) {
        const name = grimoire + '_' + randomString(8 + randInt(24));
        let content = randomString(100 + randInt(100)) + '\n';
        if (randInt(2) === 0) {
          // remove gsh (case insensitive) - won't match
          content = content.replace(/[gG][sS][hH]/g, '');
        } else {
          // insert a pattern
          const pattern = patterns[randInt(patterns.length)];
          const pos = randInt(content.length);
          content = content.slice(0, pos) + pattern + content.slice(pos);
          matching.push(name);
        }
        game.fs.write(office + '/' + name, content);
        if (randInt(2) === 0) {
          game.fs.chmod(office + '/' + name, '---------');
        }
      }
      // expected: readable grimoires containing gsh (case insensitive)
      const expected = matching.filter(name => {
        const node = game.fs.getNode(office + '/' + name);
        return node && node.ownerR();
      }).sort();
      game.tmp.gshGrimoires = expected.join('\n');
    },
    check(game) {
      const pc = game.shell.lastCommandLine;
      const firstWord = pc ? pc.trim().split(/\s+/)[0] : '';
      if (!pc || firstWord === 'gsh') {
        return { pass: false, msg: game.mt('stdin_stdout_stderr/04_stderr_dev-null_grimoires', "Your previous command doesn't use the 'grep' command...") };
      }
      if (!pc.includes('grep')) {
        return { pass: false, msg: game.mt('stdin_stdout_stderr/04_stderr_dev-null_grimoires', "Your previous command doesn't use the 'grep' command...") };
      }
      // replay with | sort, capturing stdout and stderr
      const result = game.shell.replay(pc + ' | sort');
      const expected = (game.tmp.gshGrimoires || '').split('\n').filter(l => l !== '').sort();
      const got = result.stdout.split('\n').filter(l => l !== '').sort();
      if (got.join('\n') !== expected.join('\n')) {
        return { pass: false, msg: game.mt('stdin_stdout_stderr/04_stderr_dev-null_grimoires', "Your command shouldn't generate error messages...") };
      }
      if (result.stderr.trim() !== '') {
        return { pass: false, msg: game.mt('stdin_stdout_stderr/04_stderr_dev-null_grimoires', "Your command shouldn't generate error messages...") };
      }
      return { pass: true };
    },
    clean(game) {
      delete game.tmp.gshGrimoires;
    },
  };

  // ---- stdin_stdout_stderr/05_stdout_stderr_redirection_merlin ----
  M['stdin_stdout_stderr/05_stdout_stderr_redirection_merlin'] = {
    name: '05_stdout_stderr_redirection_merlin',
    init(game) {
      const obs = observatoryPath(game);
      ensureDir(game, obs);
      const key = randomString(200);
      game.tmp.secretKey = key;
      // create the merlin executable
      const merlin = obs + '/merlin';
      game.fs.write(merlin, '#!/bin/sh\n# merlin\n');
      game.fs.getNode(merlin).executable = true;
      game.fs.chmod(merlin, 'rwxr-xr-x');
    },
    getSecretKey() {
      return game.tmp.secretKey || '';
    },
    check(game) {
      const secret = game.tmp.secretKey;
      if (!secret) return { pass: false };
      return {
        interactive: true,
        question: game.mt('stdin_stdout_stderr/05_stdout_stderr_redirection_merlin', 'What is the secret key?') + ' ',
        validate: (answer) => {
          if (answer.trim() !== secret) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/05_stdout_stderr_redirection_merlin', "That's not the correct key!") };
          }
          // check that a redirection was used (the player should have used < or >)
          const pc = game.shell.lastCommandLine || '';
          if (!/[<>]/.test(pc)) {
            return { pass: false, msg: game.mt('stdin_stdout_stderr/05_stdout_stderr_redirection_merlin', "That's correct, but you need to use a redirection to complete this mission!") };
          }
          return { pass: true };
        },
      };
    },
    clean(game) {
      delete game.tmp.secretKey;
    },
  };

  // ---- permissions/01_chmod_x_dir_king_quarter ----
  M['permissions/01_chmod_x_dir_king_quarter'] = {
    name: '01_chmod_x_dir_king_quarter',
    init(game) {
      const dir = kingsQuarterPath(game);
      ensureDir(game, dir);
      game.fs.chmod(dir, 'rw-r--r--'); // remove x
    },
    check(game) {
      const dir = kingsQuarterPath(game);
      if (game.fs.cwd === dir) return { pass: true };
      return { pass: false, msg: game.mt('permissions/01_chmod_x_dir_king_quarter', "You are not in the King's quarter!") };
    },
    clean(game) {
      const dir = kingsQuarterPath(game);
      if (game.fs.cwd === dir) game.fs.cwd = throneRoomPath(game);
      game.fs.chmod(dir, 'rwxr-xr-x');
    },
  };

  // ---- permissions/02_chmod_r_file_king_quarter ----
  M['permissions/02_chmod_r_file_king_quarter'] = {
    name: '02_chmod_r_file_king_quarter',
    init(game) {
      const dir = kingsQuarterPath(game);
      ensureDir(game, dir);
      game.fs.chmod(dir, 'rwxr-xr-x');
      const key = String(randInt(100000)) + String(randInt(100000));
      game.tmp.key = key;
      const secretNote = '.' + I18N.obj('secret_note');
      game.fs.write(dir + '/' + secretNote, key + '\n');
      game.fs.chmod(dir + '/' + secretNote, '---------');
      const note = I18N.obj('note');
      game.fs.write(dir + '/' + note, '0123456789\n');
    },
    check(game) {
      const key = game.tmp.key;
      if (!key) return { pass: false };
      return {
        interactive: true,
        question: game.mt('permissions/02_chmod_r_file_king_quarter', "What's the combination to open the King's safe?") + ' ',
        validate: (answer) => {
          if (answer.trim() === key) return { pass: true };
          return { pass: false, msg: game.mt('permissions/02_chmod_r_file_king_quarter', "That's not the real combination!") };
        },
      };
    },
    clean(game) {
      delete game.tmp.key;
    },
  };

  // ---- permissions/03_chmod_rw_file_dir_throne_room ----
  M['permissions/03_chmod_rw_file_dir_throne_room'] = {
    name: '03_chmod_rw_file_dir_throne_room',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const throne = throneRoomPath(game);
      ensureDir(game, throne);
      const safe = throne + '/' + I18N.obj('Safe');
      ensureDir(game, safe);
      const crown = I18N.obj('crown');
      const k = String(randInt(1000)).padStart(3, '0');
      const crownContent = artFor('crown') + '\n' + 'KEY:' + k;
      game.fs.write(safe + '/' + crown, crownContent);
      game.tmp.crownKey = k;
      game.tmp.crownContent = crownContent;
      // lock the safe and crown
      game.fs.chmod(safe + '/' + crown, '---------');
      game.fs.chmod(safe, '---------');
    },
    check(game) {
      const chest = chestPath(game);
      const crown = I18N.obj('crown');
      const node = game.fs.getNode(chest + '/' + crown);
      if (!node || !node.isFile()) {
        return { pass: false, msg: game.mt('permissions/03_chmod_rw_file_dir_throne_room', 'There is no crown in your chest!') };
      }
      if (!node.ownerR()) {
        return { pass: false, msg: game.mt('permissions/03_chmod_rw_file_dir_throne_room', 'The crown in your chest is not readable!') };
      }
      if (node.content !== (game.tmp.crownContent || '')) {
        return { pass: false, msg: game.mt('permissions/03_chmod_rw_file_dir_throne_room', 'The crown in your chest is a fake!') };
      }
      const realKey = game.tmp.crownKey;
      return {
        interactive: true,
        question: game.mt('permissions/03_chmod_rw_file_dir_throne_room', 'What are the 3 digits inscribed on the base of the crown?') + ' ',
        validate: (answer) => {
          if (answer.trim() === realKey) return { pass: true };
          return { pass: false, msg: game.mt('permissions/03_chmod_rw_file_dir_throne_room', 'Those digits are not correct!') };
        },
      };
    },
    clean(game) {
      const throne = throneRoomPath(game);
      const safe = throne + '/' + I18N.obj('Safe');
      if (game.fs.cwd === safe) game.fs.cwd = throne;
      game.fs.chmod(safe, 'rwxr-xr-x');
      const crown = I18N.obj('crown');
      if (game.fs.getNode(safe + '/' + crown)) {
        game.fs.chmod(safe + '/' + crown, 'rw-r--r--');
      }
      delete game.tmp.crownKey;
      delete game.tmp.crownContent;
    },
  };

  // ---- finding_files_maze/04_find_2 ----
  M['finding_files_maze/04_find_2'] = {
    name: '04_find_2',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const maze = mazePath(game);
      game.fs.rm(maze, { r: true, f: true });
      ensureDir(game, maze);
      const leaves = genMaze(game, maze, 3, 10, 6);
      const rubyDir = leaves[0];
      const R = randInt(100000);
      const ruby = I18N.obj('ruby');
      const stone = I18N.obj('stone');
      const sum = game.fs._hash(R + ' ' + ruby);
      game.fs.write(rubyDir + '/' + R, R + ' ' + ruby + ' ' + sum + '\n');
      game.tmp.rubyFile = String(R);
      game.tmp.rubyContent = R + ' ' + ruby + ' ' + sum + '\n';
      // decoy stones
      for (let i = 1; i < leaves.length; i++) {
        const R2 = randInt(100000);
        const sum2 = game.fs._hash(R2 + ' ' + stone);
        game.fs.write(leaves[i] + '/' + R2, R2 + ' ' + stone + ' ' + sum2 + '\n');
      }
    },
    check(game) {
      const maze = mazePath(game);
      const chest = chestPath(game);
      const ruby = I18N.obj('ruby');
      // count files in maze containing ruby
      let nbRuby = 0;
      const mazeNode = game.fs.getNode(maze);
      const _count = (node) => {
        for (const k in node.children) {
          const child = node.children[k];
          if (child.isDir()) _count(child);
          else if (child.content.includes(ruby)) nbRuby++;
        }
      };
      if (mazeNode) _count(mazeNode);
      if (nbRuby > 1) {
        return { pass: false, msg: game.mt('finding_files_maze/04_find_2', 'There are too many rubys in the maze!') };
      }
      if (nbRuby > 0) {
        return { pass: false, msg: game.mt('finding_files_maze/04_find_2', 'The ruby is still in the maze!') };
      }
      const filename = game.tmp.rubyFile;
      const chestNode = game.fs.getNode(chest);
      if (!chestNode || !chestNode.children[filename]) {
        return { pass: false, msg: game.mt('finding_files_maze/04_find_2', 'The ruby is not in the chest!') };
      }
      if (chestNode.children[filename].content !== (game.tmp.rubyContent || '')) {
        return { pass: false, msg: game.mt('finding_files_maze/04_find_2', 'The ruby in your chest is not valid!') };
      }
      return { pass: true };
    },
    clean(game) {
      game.fs.rm(mazePath(game), { r: true, f: true });
      ensureDir(game, mazePath(game));
      delete game.tmp.rubyFile;
      delete game.tmp.rubyContent;
    },
  };

  // ---- finding_files_maze/05_find_xargs_grep ----
  M['finding_files_maze/05_find_xargs_grep'] = {
    name: '05_find_xargs_grep',
    init(game) {
      const chest = chestPath(game);
      ensureDir(game, chest);
      const maze = mazePath(game);
      game.fs.rm(maze, { r: true, f: true });
      ensureDir(game, maze);
      const leaves = genMaze(game, maze, 3, 10, 1);
      const fileDir = leaves[0];
      const R = randomString(10);
      const diamond = I18N.obj('diamond');
      const sum = game.fs._hash(R + ' ' + diamond);
      game.fs.write(fileDir + '/' + R, R + ' ' + diamond + ' ' + sum + '\n');
      game.tmp.diamondFile = R;
      game.tmp.diamondContent = R + ' ' + diamond + ' ' + sum + '\n';
    },
    check(game) {
      const maze = mazePath(game);
      const chest = chestPath(game);
      const diamond = I18N.obj('diamond');
      let nbDiamond = 0;
      const mazeNode = game.fs.getNode(maze);
      const _count = (node) => {
        for (const k in node.children) {
          const child = node.children[k];
          if (child.isDir()) _count(child);
          else if (child.content.includes(diamond)) nbDiamond++;
        }
      };
      if (mazeNode) _count(mazeNode);
      if (nbDiamond > 1) {
        return { pass: false, msg: game.mt('finding_files_maze/05_find_xargs_grep', 'There are too many diamonds in the maze!') };
      }
      if (nbDiamond > 0) {
        return { pass: false, msg: game.mt('finding_files_maze/05_find_xargs_grep', 'The diamond is still in the maze.') };
      }
      const filename = game.tmp.diamondFile;
      const chestNode = game.fs.getNode(chest);
      if (!chestNode || !chestNode.children[filename]) {
        return { pass: false, msg: game.mt('finding_files_maze/05_find_xargs_grep', 'The diamond is not in the chest!') };
      }
      if (chestNode.children[filename].content !== (game.tmp.diamondContent || '')) {
        return { pass: false, msg: game.mt('finding_files_maze/05_find_xargs_grep', 'The diamond in your chest is not valid!') };
      }
      return { pass: true };
    },
    clean(game) {
      game.fs.rm(mazePath(game), { r: true, f: true });
      ensureDir(game, mazePath(game));
      delete game.tmp.diamondFile;
      delete game.tmp.diamondContent;
    },
  };

  // ---- pipes_merchant_stall/01_pipe_1 ----
  const FIRSTNAMES = ['Abdel','Adelaide','Adrien','Agnes','Alaric','Bernard','Cecile','David','Emma','Felix','Gabriel','Hugo','Ines','Julien','Karin','Lucas','Marie','Nicolas','Olivia','Paul','Quentin','Rachel','Simon','Therese','Ulrich','Victor','Wendy','Xavier','Yvonne','Zachary'];
  const LASTNAMES = ['Ageorges','Alamartine','Anglais','Aubernard','Boulanger','Cabrera','Chauvin','Coulomb','Coulon','Courtois','Duchesne','Fromentin','Langlois','Larsonneur','Legros','Lenain','Marchand','Messonnier','Metivier','Pelletier','Poudevigne','Rabier','Roux','Sarrazin'];
  const OBJECTS = ['a bag flour','a belt','a blanket','a bottle of cider','a chackal','a hen','a cow','a dented helm','a goat','a horse','a knife','a leather bag','a leather ball','a pick','a bar of soap','a pin','a ruby','a shiny pebble','a shovel','a stool','a wooden spoon','an apple','an opal','a walking stick'];
  const OBJECTS_FR = ['un sac de farine','une ceinture','une couverture','une bouteille de cidre','un chacal','une poule','une vache','un heaume cabosse','une chevre','un cheval','un couteau','une besace en cuir','une balle en cuir','un pic','un morceau de savon','une epingle','un rubis','un caillou brillant','une pelle','un tabouret','une cuillere en bois','une pomme','une opale','un baton de marche'];

  function genStall(game) {
    const stall = stallPath(game);
    ensureDir(game, stall);
    // clear stall
    const stallNode = game.fs.getNode(stall);
    for (const k in stallNode.children) delete stallNode.children[k];
    const lang = I18N.getLang();
    const objects = (lang === 'fr') ? OBJECTS_FR : OBJECTS;
    const king = I18N.obj('the King');
    const paid = I18N.obj('PAID');
    const boring = I18N.obj('boring_object');
    const scroll = I18N.obj('s_c_r_o_l_l');
    // boring objects
    for (let i = 0; i < 5000; i++) {
      const name = randomString(4 + randInt(8)) + '_' + boring + '_' + randomString(4 + randInt(8));
      game.fs.write(stall + '/' + name, '');
    }
    // transactions
    const nbTransactions = 9000 + randInt(2000);
    let nbKing = 8 + randInt(4);
    let nbKingPaid = Math.floor(nbKing / 2);
    let amountKing = 0;
    let nbUnpaid = 0;
    let lines = '';
    for (let i = 0; i < nbTransactions; i++) {
      const o = objects[randInt(objects.length)];
      const price = 2 + randInt(5);
      let name, p;
      if (randInt(nbTransactions - i) < nbKing) {
        name = king;
        if (randInt(nbKing) < nbKingPaid) {
          p = ' -- ' + paid + '.';
          nbKingPaid--;
        } else {
          p = '.';
          amountKing += price;
          nbUnpaid++;
        }
        nbKing--;
      } else {
        name = FIRSTNAMES[randInt(FIRSTNAMES.length)] + ' ' + LASTNAMES[randInt(LASTNAMES.length)];
        if (Math.random() < 0.995) {
          p = ' -- ' + paid + '.';
        } else {
          p = '.';
          nbUnpaid++;
        }
      }
      lines += name + ' ' + ((lang === 'fr') ? 'a acheté' : 'bought') + ' ' + o + ' ' + ((lang === 'fr') ? 'pour' : 'for') + ' ' + price + ' ' + ((lang === 'fr') ? 'piécettes' : 'coppers') + p + '\n';
    }
    game.fs.write(stall + '/' + scroll, lines);
    game.tmp.amountKing = amountKing;
    game.tmp.nbUnpaid = nbUnpaid;
    game.tmp.nbCommands = 0;
  }

  M['pipes_merchant_stall/01_pipe_1'] = {
    name: '01_pipe_1',
    init(game) {
      genStall(game);
    },
    check(game) {
      const amount = game.tmp.amountKing;
      if (amount === undefined) return { pass: false };
      return {
        interactive: true,
        question: game.mt('pipes_merchant_stall/01_pipe_1', 'How much does the king owe?') + ' ',
        validate: (answer) => {
          const n = parseInt(answer.trim(), 10);
          if (n !== amount) {
            return { pass: false, msg: game.mt('pipes_merchant_stall/01_pipe_1', "That's not the right answer!") };
          }
          if (game.tmp.nbCommands > 3) {
            return { pass: false, msg: game.mt('pipes_merchant_stall/01_pipe_1', "That's the right answer, but you used $nb_cmd commands!", { nb_cmd: game.tmp.nbCommands }) };
          }
          return { pass: true };
        },
      };
    },
    clean(game) {
      const stall = stallPath(game);
      const stallNode = game.fs.getNode(stall);
      if (stallNode) for (const k in stallNode.children) delete stallNode.children[k];
      delete game.tmp.amountKing;
      delete game.tmp.nbUnpaid;
      delete game.tmp.nbCommands;
    },
  };

  M['pipes_merchant_stall/02_pipe_2'] = {
    name: '02_pipe_2',
    init(game) {
      genStall(game);
    },
    check(game) {
      const nbUnpaid = game.tmp.nbUnpaid;
      if (nbUnpaid === undefined) return { pass: false };
      return {
        interactive: true,
        question: game.mt('pipes_merchant_stall/02_pipe_2', 'How many unpaid items are there?') + ' ',
        validate: (answer) => {
          const n = parseInt(answer.trim(), 10);
          if (n !== nbUnpaid) {
            return { pass: false, msg: game.mt('pipes_merchant_stall/02_pipe_2', "That's not the right answer!") };
          }
          if (game.tmp.nbCommands > 1) {
            return { pass: false, msg: game.mt('pipes_merchant_stall/02_pipe_2', "That's the right answer, but you used $nb_cmd commands!", { nb_cmd: game.tmp.nbCommands }) };
          }
          return { pass: true };
        },
      };
    },
    clean(game) {
      const stall = stallPath(game);
      const stallNode = game.fs.getNode(stall);
      if (stallNode) for (const k in stallNode.children) delete stallNode.children[k];
      delete game.tmp.amountKing;
      delete game.tmp.nbUnpaid;
      delete game.tmp.nbCommands;
    },
  };

  // ---- misc/03_tr_caesar_shift ----
  M['misc/03_tr_caesar_shift'] = {
    name: '03_tr_caesar_shift',
    init(game) {
      const drawer = drawerPath(game);
      ensureDir(game, drawer);
      const key = randomAlphaString(4);
      game.tmp.magicWord = key;
      const shift = 12 + randInt(3);
      const ab = 'abcdefghijklmnopqrstuvwxyz';
      const D = ab.slice(shift) + ab.slice(0, shift);
      const message = 'here is my will:\nyou will get my chest, and everything it contains.\nthis chest is in the cellar, and the word to make\nit re-appear is: ' + key + '\nmerlin the enchanter';
      // apply caesar shift
      let encrypted = '';
      for (const c of message) {
        const idx = ab.indexOf(c);
        if (idx >= 0) encrypted += D[idx];
        else encrypted += c;
      }
      const msgFile = I18N.obj('secret_message');
      game.fs.write(drawer + '/' + msgFile, encrypted + '\n');
    },
    check(game) {
      const key = game.tmp.magicWord;
      if (!key) return { pass: false };
      return {
        interactive: true,
        question: game.mt('misc/03_tr_caesar_shift', "What's the key that will make Merlin's chest to appear?") + ' ',
        validate: (answer) => {
          if (answer.trim().toLowerCase() === key) {
            // create Merlin's chest with treasures
            const office = officePath(game);
            const chest = office + '/' + I18N.obj('Merlin_s_chest');
            ensureDir(game, chest);
            makeSignedFile(game, chest + '/' + I18N.obj('medal'), artFor('medal'));
            makeSignedFile(game, chest + '/' + I18N.obj('bottle'), artFor('bottle'));
            game.fs.write(chest + '/' + I18N.obj('secret_recipe'), 'The secret recipe of the philosopher\'s stone.\n');
            return { pass: true };
          }
          return { pass: false, msg: game.mt('misc/03_tr_caesar_shift', "That's not the magic word.") };
        },
      };
    },
    clean(game) {
      delete game.tmp.magicWord;
    },
  };

  // ---- FINAL_MISSION ----
  M['FINAL_MISSION'] = {
    name: 'FINAL_MISSION',
    init(game) {
      game.tmp.finalShown = true;
    },
    goal(game) {
      return I18N.goalText('FINAL_MISSION');
    },
    check(game) {
      return { pass: false, msg: I18N.t('final_congrats') };
    },
    clean(game) {},
  };

  // ------------------------------------------------------------------
  // Export
  // ------------------------------------------------------------------
  window.MISSIONS = {
    order: MISSION_ORDER,
    missions: M,
    buildWorld,
    helpers: { P, chestPath, cellarPath, gardenPath, forestPath, greatHallPath, mazePath, cavePath, stallPath, libraryPath, officePath, drawerPath, throneRoomPath, kingsQuarterPath, observatoryPath, towerTopPath, firstFloorPath, ensureDir, makeSignedFile, artFor, randInt, randomString, randomAlphaString, randomAlphaNum, genMaze, installBook, bookPages },
  };

