// Missions d’origine : commun. L’ordre de chargement compte.
// Mission definitions for GameShell web edition.
// Each mission: { id, name, init(game), check(game), clean(game) }
// Goal texts come from GOALS_DATA (extracted from the original game).


  // ------------------------------------------------------------------
  // helpers
  // ------------------------------------------------------------------

  function randInt(max) { return Math.floor(Math.random() * max); }
  function randIntRange(min, max) { return min + randInt(max - min + 1); }

  function randomString(len) {
    const chars = '0123456789abcdef';
    let s = '';
    for (let i = 0; i < len; i++) s += chars[randInt(chars.length)];
    return s;
  }

  function randomAlphaString(len) {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    let s = '';
    for (let i = 0; i < len; i++) s += chars[randInt(chars.length)];
    return s;
  }

  function randomAlphaNum(len) {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let s = '';
    for (let i = 0; i < len; i++) s += chars[randInt(chars.length)];
    return s;
  }

  // build an absolute path under home from localized parts
  function P(game, ...parts) {
    return game.fs.home + '/' + parts.map(p => I18N.obj(p)).join('/');
  }

  function chestPath(game) {
    return P(game, 'Forest', 'Hut', 'Chest');
  }
  function cellarPath(game) {
    return P(game, 'Castle', 'Cellar');
  }
  function gardenPath(game) {
    return P(game, 'Garden');
  }
  function forestPath(game) {
    return P(game, 'Forest');
  }
  function greatHallPath(game) {
    return P(game, 'Castle', 'Great_hall');
  }
  function mazePath(game) {
    return P(game, 'Garden', 'Maze');
  }
  function cavePath(game) {
    return P(game, 'Mountain', 'Cave');
  }
  function stallPath(game) {
    return P(game, 'Stall');
  }
  function libraryPath(game) {
    return P(game, 'Castle', 'Main_building', 'Library');
  }
  function officePath(game) {
    return P(game, 'Castle', 'Main_building', 'Library', 'Merlin_s_office');
  }
  function drawerPath(game) {
    return P(game, 'Castle', 'Main_building', 'Library', 'Merlin_s_office', 'Drawer');
  }
  function throneRoomPath(game) {
    return P(game, 'Castle', 'Main_building', 'Throne_room');
  }
  function kingsQuarterPath(game) {
    return P(game, 'Castle', 'Main_building', 'Throne_room', 'Kings_quarter');
  }
  function observatoryPath(game) {
    return P(game, 'Castle', 'Observatory');
  }
  function towerTopPath(game) {
    return P(game, 'Castle', 'Main_tower', 'First_floor', 'Second_floor', 'Top_of_the_tower');
  }
  function firstFloorPath(game) {
    return P(game, 'Castle', 'Main_tower', 'First_floor');
  }

  // ensure a directory exists
  function ensureDir(game, path) {
    game.fs._mkdirPath(path, { silent: true });
  }

  // create a signed file with given content
  function makeSignedFile(game, path, content) {
    game.fs.write(path, content === undefined ? '' : content);
    game.fs.sign(path);
    return game.fs.getNode(path);
  }

  // create an empty signed file
  function makeEmptySignedFile(game, path) {
    return makeSignedFile(game, path, '');
  }

  // ------------------------------------------------------------------
  // ASCII art (simplified placeholders for objects)
  // ------------------------------------------------------------------
  const ART = {
    spider: ['  .--.\n /    \\\n( spider )\n \\    /\n  `--\'',
             '   @@@\n  @ @ @\n spider\n  @ @ @\n   @@@',
             '  ~::~\n (spider)\n  ~::~'],
    bat: ['   /\\_/\\\n  ( o.o )\n   > ^ <\n    bat',
          '  /|  |\\\n  | bat |\n  \\|  |/',
          '   _oo_\n  ( bat )\n   \\__/'],
    coin: ['  .--.\n ( $ )\n  `--\'',
           '  [$$]\n   $$',
           '  (o)\n coin'],
    stag_head: ['   /\\_/\\\n  | stag |\n   \\__/',
                '   (stag)\n    head'],
    shield: ['  .-.\n | ## |\n  `-\'',
             '  [##]\n shield'],
    armour: ['  .-.\n |arm|\n  `-\'',
             '  (armour)'],
    tapestry: ['  .---.\n |tape|\n |stry|\n  `---\'',
               '  [tapestry]',
               '  .====.\n |tape  |\n  `====\''],
    painting: ['  .--.\n |art |\n  `--\'',
               '  [painting]',
               '  .==.\n |art|\n  .==.'],
    bucket: ['  .--.\n |    |\n  `--\'',
             '  [bucket]'],
    flowers: ['  * * *\n flowers\n  * * *',
              '  (flowers)'],
    wheelbarrow: ['  .--.\n |wb  |\n  `--\'',
                  '  [wheelbarrow]'],
    cauldron: ['  .---.\n |     |\n |     |\n  `---\'',
               '  [cauldron]'],
    servillus: ['   .--.\n  ( == )\n  /____\\\n Servillus',
                '  [servillus]'],
    candle: ['   |\\\n  .--.\n  |  |\n  `--\'',
             '  [candle]'],
    star_chart: ['  *  .  *\n .  star  .\n  *  .  *',
                 '  [star chart]'],
    crown: ['   .-.\n  /   \\\n | ### |\n  `-\'-',
            '  [crown]'],
    medal: ['  .--.\n | ## |\n  `--\'',
            '  [medal]'],
    bottle: ['   |\n  .-.\n  |  |\n  `--\'',
             '  [bottle]'],
    ink_scroll: ['  .--.\n |ink |\n |scr |\n  `--\'',
                 '  [ink and scroll]'],
    snowflake: ['   *  *\n  * ** *\n   *  *',
                '  (flake)',
                '  * * *'],
    coal: ['  .--.\n |coal|\n  `--\'',
           '  [coal]'],
    nice_rock: ['  .--.\n |rock|\n  `--\'',
                '  [nice rock]'],
    spider_queen: ['   /\\_/\\\n  | QUEEN |\n   \\___/',
                   '  [spider queen]'],
    baby_bat: ['  /\\/\n ( b )\n  \\_/',
               '  [baby bat]'],
    barrel_of_apples: ['  .--.\n |app |\n |les |\n  `--\'',
                       '  [barrel of apples]'],
  };

  function artFor(name) {
    const arr = ART[name];
    if (arr) return arr[randInt(arr.length)];
    return '  [' + name + ']';
  }

  // ------------------------------------------------------------------
  // Book of potions
  // ------------------------------------------------------------------
  const BOOK_OF_POTIONS = `1. Transformation potion -------------------------- pages 1-2
2. Elixir of youth -------------------------------- pages 3-4
3. Philter of love ----------------------------------- page 5
4. Bottled death (powerful poison) ------------------- page 6
5. Herbal tea ---------------------------------------- page 7
6. Draft of invisibility -------------------------- pages 7-8
7. Homeopathic healing potion (part 1) ------------ pages 8-9
8. Homeopathic healing potion (part 2) -------------- page 10
9. Homeopathic healing potion (part 3) -------------- page 11
10. Toadstool stew ---------------------------------- page 12
11. Distilled water --------------------------------- page 13
12. King's ale -------------------------------------- Page 13
== page 1 ===================================================
vvvvvvvvvvvvvvvvvvvvv
Transformation Potion
^^^^^^^^^^^^^^^^^^^^^
1) Boil water in a cauldron.
2) Add 3 measures of fluxweed to the cauldron.
3) Add 2 bundles of knotgrass to the cauldron.
4) Stir 4 times, clockwise.
5) Wave your wand then let potion brew for 80 minutes.
6) Add 4 leeches to the cauldron.
7) Crush 2 scoops of lacewing flies to a fine paste.
8) Add 2 measures of the crushed lacewings to the cauldron.
9) Heat for 30 seconds on a low heat.
== page 2 -==================================================
10) Add 3 measures of boomslang skin to the cauldron.
11) Crush a bicorn horn into a fine powder.
12) Add 1 measure of the crushed horn to the cauldron.
13) Heat for 20 seconds at a high temperature.
14) Wave your wand then let potion brew for 24 hours.
15) Add 1 additional scoop of lacewings to the cauldron.
16) Stir 3 times, counter-clockwise.
17) Split potion into multiple doses, if desired.
18) Add a pieces of the person you wish to become.
19) Wave your wand to complete the potion.
== page 3 ===================================================
vvvvvvvvvvvvvvv
Elixir of youth
^^^^^^^^^^^^^^^
WARNING: **do not** drink if you are older than 30.
1) Fill a cauldron with used bath water.
2) Put a moderately large frog in the water.
3) Let the preparation rest overnight.
4) The next morning thank and free your little green friend.
5) Boil the water and add in a few sticks of oak tree.
6) Crush 5 river stones to a fine powder.
7) Mix in a third of the powder and stir vigorously.
== page 4 ===================================================
8) Let the preparation rest for a day.
9) Add hairs from the tail of a squirrel (willingly given).
10) Add the remaining stone powder.
11) Stir the potion very vigorously, in all directions.
12) Take some time to rest after such an effort.
13) Rest a little bit more.
14) Even take a nap if you want.
15) Add a few larch tree needles for seasoning.
16) Drink the potion from the cauldron.
== page 5 ===================================================
vvv/
Ph/
^/
/

\\
/
\\
/
\\
7\\
8/
/
== page 6 ===================================================
vv\\
Bot/
^^/
_/
\\
/
\\
/

\\
/
\\
== page 7 ===================================================
vvvvvvvvvv
Herbal tea
^^^^^^^^^^
1) Boil water.
2) Add herbs from the forest.
3) Let it sit for five minutes and drink while hot.
vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv
Draft of invisibility (instruction in invisible ink)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
     .
 \`                .
           '
== page 8 ===================================================

'              .
       '
  '
          \`
vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv
Homeopathic healing potion (part 1)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
1) Grind whatever caused harm to thin dust.
2) Put the dust in a big cauldron.
3) Fill the cauldron with water.
== page 9 ===================================================
4) Empty the cauldron in the sewer.
5) Fill the cauldron with water.
6) Empty the cauldron in the sewer.
7) Fill the cauldron with water.
8) Empty the cauldron in the sewer.
9) Fill the cauldron with water.
11) Empty the cauldron in the sewer.
12) Fill the cauldron with water.
13) Empty the cauldron in the sewer.
14) Fill the cauldron with water.
15) Empty the cauldron in the sewer.
16) Fill the cauldron with water.
== page 10 ==================================================
vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv
Homeopathic healing potion (part 2)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
1) Continue by emptying the cauldron.
2) Fill the cauldron with water.
3) Empty the cauldron in the sewer.
4) Fill the cauldron with water.
5) Empty the cauldron in the sewer.
6) Fill the cauldron with water.
7) Empty the cauldron in the sewer.
8) Fill the cauldron with water.
9) Empty the cauldron in the sewer.
== page 11 ==================================================
vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv
Homeopathic healing potion (part 3)
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
1) Empty the cauldron again (almost done).
2) Fill the cauldron with water.
3) Empty the cauldron in the sewer.
4) Fill the cauldron with water.
5) Empty the cauldron in the sewer.
6) Fill the cauldron with water.
7) Empty the cauldron in the sewer.
8) Fill the cauldron with water.
9) Pour the contents of the cauldron in a flask and drink.
== page 12 ==================================================
vvvvvvvvvvvvvv
Toadstool stew
^^^^^^^^^^^^^^
1) Boil water in a cauldron.
2) Add in a few death caps (Amanita phalloides).
3) Also add a few fly agarics (Amanita muscaria).
4) And some destroying angels (Amanita virosa).
5) Mix in a few deadly webcaps (Cortinarius rubellus).
6) Feel free to add in any colourful fungi you have on hand.
7) Let half of the water evaporate.
8) Season with a pinch of salt and a few herbs.
9) Serve hot in a bowl.
== page 13 ==================================================
vvvvvvvvvvvvvvv
Distilled water
^^^^^^^^^^^^^^^
1) Boil water in a big pot.
2) Condense the vapor in a fresh container.
3) Add minerals for a better taste (optional).
vvvvvvvvvv
King's ale
^^^^^^^^^^
1) Go to the castle's cellar and grab a bottle.
2) Serve cold, in a pint.`;

  // split the book into pages (like csplit on ^== lines)
  function bookPages() {
    const lines = BOOK_OF_POTIONS.split('\n');
    const pages = [];
    let cur = [];
    for (const line of lines) {
      if (/^==/.test(line)) {
        pages.push(cur.join('\n'));
        cur = [];
      } else {
        cur.push(line);
      }
    }
    pages.push(cur.join('\n'));
    // pages[0] is the table of contents, pages[1..] are page 1..13
    return pages;
  }

  // install the book in a directory
  function installBook(game, bookDir) {
    ensureDir(game, bookDir);
    const pages = bookPages();
    // table of contents
    game.fs.write(bookDir + '/' + I18N.obj('table_of_contents'), pages[0] + '\n');
    for (let i = 1; i < pages.length; i++) {
      const num = String(i).padStart(2, '0');
      game.fs.write(bookDir + '/' + I18N.obj('page') + '_' + num, pages[i] + '\n');
    }
  }

  // ------------------------------------------------------------------
  // Maze generation
  // ------------------------------------------------------------------
  // Create a tree of directories under basePath with given depth and width.
  // Returns the list of leaf directory paths.
  function genMaze(game, basePath, depth, width) {
    const leaves = [];
    const _gen = (path, d) => {
      if (d >= depth) {
        leaves.push(path);
        return;
      }
      for (let i = 0; i < width; i++) {
        const name = randomString(8 + randInt(24));
        const child = path + '/' + name;
        ensureDir(game, child);
        _gen(child, d + 1);
      }
    };
    ensureDir(game, basePath);
    _gen(basePath, 0);
    return leaves;
  }

  // ------------------------------------------------------------------
  // Static world
  // ------------------------------------------------------------------
  function buildWorld(game) {
    const fs = game.fs;
    // Castle
    ensureDir(game, P(game, 'Castle'));
    ensureDir(game, towerTopPath(game));
    ensureDir(game, cellarPath(game));
    ensureDir(game, P(game, 'Castle', 'Main_building'));
    ensureDir(game, throneRoomPath(game));
    ensureDir(game, kingsQuarterPath(game));
    ensureDir(game, greatHallPath(game));
    ensureDir(game, libraryPath(game));
    ensureDir(game, officePath(game));
    ensureDir(game, drawerPath(game));
    ensureDir(game, observatoryPath(game));
    // Forest
    ensureDir(game, forestPath(game));
    // Garden
    ensureDir(game, gardenPath(game));
    ensureDir(game, mazePath(game));
    ensureDir(game, P(game, 'Garden', 'Flower_garden'));
    ensureDir(game, P(game, 'Garden', 'Shed'));
    // Mountain
    ensureDir(game, P(game, 'Mountain'));
    ensureDir(game, cavePath(game));
    // Stall
    ensureDir(game, stallPath(game));

    // static files
    makeSignedFile(game, cellarPath(game) + '/' + I18N.obj('barrel_of_apples'), artFor('barrel_of_apples'));
    makeSignedFile(game, P(game, 'Garden', 'Shed') + '/' + I18N.obj('bucket'), artFor('bucket'));
    makeSignedFile(game, P(game, 'Garden', 'Flower_garden') + '/' + I18N.obj('flowers'), artFor('flowers'));
    makeSignedFile(game, P(game, 'Garden', 'Shed') + '/' + I18N.obj('wheelbarrow'), artFor('wheelbarrow'));
    makeSignedFile(game, cavePath(game) + '/' + I18N.obj('cauldron'), artFor('cauldron'));
    makeSignedFile(game, officePath(game) + '/' + I18N.obj('candle'), artFor('candle'));
    makeSignedFile(game, observatoryPath(game) + '/' + I18N.obj('star_chart'), artFor('star_chart'));
    makeSignedFile(game, drawerPath(game) + '/' + I18N.obj('ink_and_scroll'), artFor('ink_scroll'));
    // library books (empty placeholders)
    fs.write(libraryPath(game) + '/' + I18N.obj('Mathematics_101'), '');
    fs.write(libraryPath(game) + '/' + I18N.obj('Greek_Latin_and_other_modern_languages'),
      'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod\n' +
      'tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam,\n' +
      'quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo\n' +
      'consequat.  Duis aute irure dolor in reprehenderit in voluptate velit esse\n' +
      'cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non\n' +
      'proident, sunt in culpa qui officia deserunt mollit anim id est laborum.\n');
  }

  // ------------------------------------------------------------------
  // Mission list (in order, xeyes excluded)
  // ------------------------------------------------------------------
  const MISSION_ORDER = [
    'basic/01_cd_tower',
    'basic/02_cd.._cellar',
    'basic/03_cd_HOME_throne',
    'basic/04_mkdir_chest',
    'basic/05_rm_spiders_cellar',
    'basic/06_mv_coins_garden',
    'basic/07_mv_hidden_coins_garden',
    'basic/08_rm_wildcard_spiders_cellar',
    'basic/09_rm_wildcard_hidden_spiders_cellar',
    'basic/10_cp_standard_great_hall',
    'basic/11_cp_wildcards_tapestries_great_hall',
    'basic/12_cp_ls_mtime_paintings_tower',
    'misc/01_cal_nostradamus',
    'intermediate/01_alias_la',
    'misc/02_nano_journal',
    'intermediate/02_alias_journal',
    'intermediate/03_tab_spider_lair',
    'intermediate/05_background',
    'intermediate/06_control-C',
    'finding_files_maze/01_ls_cd',
    'finding_files_maze/02_tree',
    'finding_files_maze/03_find_1',
    'pipe_intro_book_of_potions/01_head',
    'pipe_intro_book_of_potions/02_tail',
    'pipe_intro_book_of_potions/03_cat',
    'pipe_intro_book_of_potions/04_pipe',
    'pipe_intro_book_of_potions/05_pipe_head_tail',
    'processes/01_ps_kill',
    'processes/02_ps_kill_signal',
    'processes/03_pstree_kill',
    'stdin_stdout_stderr/01_stdin_additions',
    'stdin_stdout_stderr/02_stdin_redirection_multiplications',
    'stdin_stdout_stderr/03_stdout_redirection_inventory',
    'stdin_stdout_stderr/04_stderr_dev-null_grimoires',
    'stdin_stdout_stderr/05_stdout_stderr_redirection_merlin',
    'permissions/01_chmod_x_dir_king_quarter',
    'permissions/02_chmod_r_file_king_quarter',
    'permissions/03_chmod_rw_file_dir_throne_room',
    'finding_files_maze/04_find_2',
    'finding_files_maze/05_find_xargs_grep',
    'pipes_merchant_stall/01_pipe_1',
    'pipes_merchant_stall/02_pipe_2',
    'misc/03_tr_caesar_shift',
    'FINAL_MISSION',
  ];

  // ------------------------------------------------------------------
  // Mission implementations
  // ------------------------------------------------------------------
  const M = {};

  // ---- basic/01_cd_tower ----
