// Missions d’origine : tubes. L’ordre de chargement compte.
  function potionInit(game) {
    const cave = cavePath(game);
    ensureDir(game, cave);
    const bookDir = cave + '/' + I18N.obj('Book_of_potions');
    // remove cauldron, add servillus
    const caveNode = game.fs.getNode(cave);
    if (caveNode) {
      delete caveNode.children[I18N.obj('cauldron')];
    }
    installBook(game, bookDir);
    makeSignedFile(game, cave + '/servillus', artFor('servillus'));
    // keep a copy for checks
    game.tmp.bookCopy = bookPages().map(p => p);
  }

  function potionCheckCommon(game, missionDir) {
    const cave = cavePath(game);
    if (game.fs.cwd !== cave) {
      return { pass: false, msg: game.mt(missionDir, 'You are not in the cave with Servillus!') };
    }
    // check book not altered
    const bookDir = cave + '/' + I18N.obj('Book_of_potions');
    const bookNode = game.fs.getNode(bookDir);
    if (!bookNode) {
      return { pass: false, msg: game.mt(missionDir, 'You altered the book...') };
    }
    const pages = game.tmp.bookCopy || bookPages();
    for (let i = 0; i < pages.length; i++) {
      const pageNum = i === 0 ? I18N.obj('table_of_contents') : I18N.obj('page') + '_' + String(i).padStart(2, '0');
      const node = game.fs.getNode(bookDir + '/' + pageNum);
      if (!node || node.content !== pages[i] + '\n') {
        return { pass: false, msg: game.mt(missionDir, 'You altered the book...') };
      }
    }
    return null;
  }

  function prevCmdCheck(game, missionDir, mustContain, expectedFn) {
    const pc = game.shell.lastCommandLine;
    if (!pc) return { pass: false, msg: game.mt(missionDir, 'Your previous command does not give the expected result...') };
    if (mustContain && !pc.includes(mustContain)) {
      return { pass: false, msg: game.mt(missionDir, "You have not used the '$cmd' command!", { cmd: mustContain }) };
    }
    const firstWord = pc.trim().split(/\s+/)[0];
    if (firstWord === 'gsh') {
      return { pass: false, msg: game.mt(missionDir, 'Your previous command does not give the expected result...') };
    }
    const result = game.shell.replay(pc);
    const expected = expectedFn();
    if (result.stdout.replace(/\n$/, '') !== expected.replace(/\n$/, '')) {
      return { pass: false, msg: game.mt(missionDir, 'Your previous command does not give the expected result...') };
    }
    return { pass: true };
  }

  M['pipe_intro_book_of_potions/01_head'] = {
    name: '01_head',
    init(game) { potionInit(game); },
    check(game) {
      const common = potionCheckCommon(game, 'pipe_intro_book_of_potions/01_head');
      if (common) return common;
      const pages = game.tmp.bookCopy;
      const page7 = pages[7];
      const expected = page7.split('\n').slice(0, 6).join('\n');
      return prevCmdCheck(game, 'pipe_intro_book_of_potions/01_head', 'head', () => expected);
    },
    clean(game) {
      const cave = cavePath(game);
      const caveNode = game.fs.getNode(cave);
      if (caveNode) {
        delete caveNode.children['servillus'];
        delete caveNode.children[I18N.obj('Book_of_potions')];
      }
      makeSignedFile(game, cave + '/' + I18N.obj('cauldron'), artFor('cauldron'));
      delete game.tmp.bookCopy;
    },
  };

  M['pipe_intro_book_of_potions/02_tail'] = {
    name: '02_tail',
    init(game) { potionInit(game); },
    check(game) {
      const common = potionCheckCommon(game, 'pipe_intro_book_of_potions/02_tail');
      if (common) return common;
      const pages = game.tmp.bookCopy;
      const page12 = pages[12];
      const lines = page12.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      const expected = lines.slice(-9).join('\n');
      return prevCmdCheck(game, 'pipe_intro_book_of_potions/02_tail', 'tail', () => expected);
    },
    clean(game) {
      const cave = cavePath(game);
      const caveNode = game.fs.getNode(cave);
      if (caveNode) {
        delete caveNode.children['servillus'];
        delete caveNode.children[I18N.obj('Book_of_potions')];
      }
      makeSignedFile(game, cave + '/' + I18N.obj('cauldron'), artFor('cauldron'));
      delete game.tmp.bookCopy;
    },
  };

  M['pipe_intro_book_of_potions/03_cat'] = {
    name: '03_cat',
    init(game) { potionInit(game); },
    check(game) {
      const common = potionCheckCommon(game, 'pipe_intro_book_of_potions/03_cat');
      if (common) return common;
      const pages = game.tmp.bookCopy;
      const expected = pages[1] + '\n' + pages[2];
      return prevCmdCheck(game, 'pipe_intro_book_of_potions/03_cat', 'cat', () => expected);
    },
    clean(game) {
      const cave = cavePath(game);
      const caveNode = game.fs.getNode(cave);
      if (caveNode) {
        delete caveNode.children['servillus'];
        delete caveNode.children[I18N.obj('Book_of_potions')];
      }
      makeSignedFile(game, cave + '/' + I18N.obj('cauldron'), artFor('cauldron'));
      delete game.tmp.bookCopy;
    },
  };

  M['pipe_intro_book_of_potions/04_pipe'] = {
    name: '04_pipe',
    init(game) { potionInit(game); },
    check(game) {
      const common = potionCheckCommon(game, 'pipe_intro_book_of_potions/04_pipe');
      if (common) return common;
      const pages = game.tmp.bookCopy;
      const combined = pages[3] + '\n' + pages[4];
      const lines = combined.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      const expected = lines.slice(-16).join('\n');
      return prevCmdCheck(game, 'pipe_intro_book_of_potions/04_pipe', 'tail', () => expected);
    },
    clean(game) {
      const cave = cavePath(game);
      const caveNode = game.fs.getNode(cave);
      if (caveNode) {
        delete caveNode.children['servillus'];
        delete caveNode.children[I18N.obj('Book_of_potions')];
      }
      makeSignedFile(game, cave + '/' + I18N.obj('cauldron'), artFor('cauldron'));
      delete game.tmp.bookCopy;
    },
  };

  M['pipe_intro_book_of_potions/05_pipe_head_tail'] = {
    name: '05_pipe_head_tail',
    init(game) { potionInit(game); },
    check(game) {
      const common = potionCheckCommon(game, 'pipe_intro_book_of_potions/05_pipe_head_tail');
      if (common) return common;
      const pc = game.shell.lastCommandLine;
      if (pc && (pc.includes('awk') || pc.includes('sed'))) {
        return { pass: false, msg: game.mt('pipe_intro_book_of_potions/05_pipe_head_tail', 'If you know awk or sed, what are you doing playing GameShell?') };
      }
      const pages = game.tmp.bookCopy;
      const page13 = pages[13];
      const first6 = page13.split('\n').slice(0, 6);
      const expected = first6.slice(-3).join('\n');
      return prevCmdCheck(game, 'pipe_intro_book_of_potions/05_pipe_head_tail', 'tail', () => expected);
    },
    clean(game) {
      const cave = cavePath(game);
      const caveNode = game.fs.getNode(cave);
      if (caveNode) {
        delete caveNode.children['servillus'];
        delete caveNode.children[I18N.obj('Book_of_potions')];
      }
      makeSignedFile(game, cave + '/' + I18N.obj('cauldron'), artFor('cauldron'));
      delete game.tmp.bookCopy;
    },
  };

  // ---- processes/01_ps_kill ----
