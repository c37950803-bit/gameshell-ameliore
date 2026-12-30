// Commandes : fichiers.
etendre(class {
    _cmdCd(args, io) {
      let target;
      if (args.length === 0) {
        target = this.fs.home;
      } else if (args[0] === '-') {
        target = this.fs.prevCwd;
      } else {
        target = this.fs.resolve(args[0]);
      }
      const node = this.fs.getNode(target);
      if (!node) {
        io.stderr.writeln('cd: ' + I18N.t('no_such_file') + ' ' + (args[0] || ''));
        return 1;
      }
      if (!node.isDir()) {
        io.stderr.writeln('cd: ' + I18N.t('not_a_directory') + ' ' + (args[0] || ''));
        return 1;
      }
      if (!node.ownerX()) {
        io.stderr.writeln('cd: ' + I18N.t('permission_denied') + ' ' + (args[0] || ''));
        return 1;
      }
      this.fs.prevCwd = this.fs.cwd;
      this.fs.cwd = target;
      return 0;
    }

    _cmdPwd(args, io) {
      io.stdout.writeln(this._displayPath(this.fs.cwd));
      return 0;
    }

    _displayPath(path) {
      if (path === this.fs.home) return '~';
      if (path.startsWith(this.fs.home + '/')) {
        return '~' + path.slice(this.fs.home.length);
      }
      return path;
    }

    _cmdLs(args, io) {
      let opts = { all: false, showAll: false, long: false, recursive: false, dir: false };
      const files = [];
      for (const a of args) {
        if (a.startsWith('-') && a !== '-' && !/^\d/.test(a)) {
          for (const c of a.slice(1)) {
            if (c === 'a') opts.all = true;
            else if (c === 'A') opts.showAll = true;
            else if (c === 'l') opts.long = true;
            else if (c === 'R') opts.recursive = true;
            else if (c === 'd') opts.dir = true;
            else if (c === 'p') opts.markDir = true;
            else if (c === 'h') opts.human = true;
          }
        } else {
          files.push(a);
        }
      }
      const targets = files.length === 0 ? ['.'] : this._expandArgs(files);
      let exitCode = 0;
      for (const t of targets) {
        const node = this.fs.getNode(t);
        if (!node) {
          io.stderr.writeln('ls: impossible d’accéder à \'' + t + '\': ' + I18N.t('no_such_file'));
          exitCode = 1;
          continue;
        }
        if (node.isFile() && !opts.long) {
          io.stdout.writeln(node.name);
          continue;
        }
        if (node.isDir()) {
          if (!node.ownerR()) {
            io.stderr.writeln('ls: impossible d’ouvrir le dossier \'' + t + '\': ' + I18N.t('permission_denied'));
            exitCode = 1;
            continue;
          }
          if (opts.long && files.length > 1) {
            io.stdout.writeln(t + ':');
          }
          this._lsDir(node, t, opts, io, 0);
        } else {
          // single file with -l
          if (opts.long) {
            io.stdout.writeln(this._lsLongLine(node));
          } else {
            io.stdout.writeln(node.name);
          }
        }
      }
      return exitCode;
    }

    _lsDir(node, path, opts, io, depth) {
      let names = Object.keys(node.children);
      if (!opts.all && !opts.showAll) names = names.filter(n => !n.startsWith('.'));
      names.sort();
      if (opts.long) {
        let total = 0;
        for (const n of names) total += 4;
        io.stdout.writeln(I18N.t('ls_total', { n: total }));
        for (const n of names) {
          const child = node.children[n];
          let line = this._lsLongLine(child);
          if (opts.markDir && child.isDir()) line = line.replace(/([^ ])$/, '$1/');
          io.stdout.writeln(line);
        }
      } else {
        // column format
        if (names.length === 0) return;
        const display = names.map(n => {
          let d = n;
          if (opts.markDir && node.children[n].isDir()) d += '/';
          return d;
        });
        // simple column layout
        const maxLen = Math.max(...display.map(d => d.length));
        const cols = Math.max(1, Math.floor(80 / (maxLen + 2)));
        let line = '';
        let count = 0;
        for (const d of display) {
          line += d.padEnd(maxLen + 2);
          count++;
          if (count >= cols) {
            io.stdout.writeln(line.trimEnd());
            line = '';
            count = 0;
          }
        }
        if (line) io.stdout.writeln(line.trimEnd());
      }
      if (opts.recursive) {
        for (const n of names) {
          const child = node.children[n];
          if (child.isDir() && child.ownerX()) {
            io.stdout.writeln(n + ':');
            this._lsDir(child, path + '/' + n, opts, io, depth + 1);
          }
        }
      }
    }

    _lsLongLine(node) {
      const typeChar = node.isDir() ? 'd' : '-';
      const size = node.isFile() ? node.content.length : 4096;
      const date = this._formatDate(node.mtime);
      const owner = 'player';
      const group = 'player';
      // format: perms owner group size date name
      let line = typeChar + node.perms + ' 1 ' + owner.padEnd(8) + group.padEnd(8) + ' ' + String(size).padStart(6) + ' ' + date + ' ' + node.name;
      return line;
    }

    _formatDate(ms) {
      const d = new Date(ms);
      const now = new Date();
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const mon = months[d.getMonth()];
      const day = String(d.getDate()).padStart(2, ' ');
      let time;
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      } else {
        time = String(d.getFullYear());
      }
      return mon + ' ' + day + ' ' + time;
    }

    _cmdMkdir(args, io) {
      let p = false;
      const dirs = [];
      for (const a of args) {
        if (a === '-p') p = true;
        else if (a.startsWith('-')) { /* ignore */ }
        else dirs.push(a);
      }
      if (dirs.length === 0) { io.stderr.writeln(I18N.t('mkdir_usage')); return 1; }
      let code = 0;
      for (const d of dirs) {
        try {
          if (p) this.fs._mkdirPath(d, { silent: false });
          else this.fs.mkdir(d);
        } catch (e) {
          if (e instanceof FSError && !(p && e.code === 'file_exists')) {
            io.stderr.writeln('mkdir: impossible de créer le dossier \'' + d + '\': ' + (I18N.t(e.code) || e.code));
            code = 1;
          }
        }
      }
      return code;
    }

    _cmdRm(args, io) {
      let r = false, f = false;
      const files = [];
      for (const a of args) {
        if (a === '-r' || a === '-R') r = true;
        else if (a === '-f') f = true;
        else if (a.startsWith('-')) {
          for (const c of a.slice(1)) { if (c === 'r' || c === 'R') r = true; if (c === 'f') f = true; }
        }
        else files.push(a);
      }
      if (files.length === 0) { io.stderr.writeln(I18N.t('rm_usage')); return 1; }
      const expanded = this._expandArgs(files);
      let code = 0;
      for (const fpath of expanded) {
        try {
          this.fs.rm(fpath, { r, f });
        } catch (e) {
          if (e instanceof FSError && !f) {
            io.stderr.writeln('rm: impossible de supprimer \'' + fpath + '\': ' + (I18N.t(e.code) || e.code));
            code = 1;
          }
        }
      }
      return code;
    }

    _cmdMv(args, io) {
      let f = false;
      const items = [];
      for (const a of args) {
        if (a === '-f') f = true;
        else if (a.startsWith('-')) { /* ignore */ }
        else items.push(a);
      }
      if (items.length < 2) { io.stderr.writeln(I18N.t('mv_usage')); return 1; }
      const expanded = this._expandArgs(items);
      const dst = expanded[expanded.length - 1];
      const srcs = expanded.slice(0, -1);
      let code = 0;
      for (const s of srcs) {
        try {
          this.fs.mv(s, dst);
        } catch (e) {
          if (e instanceof FSError && !f) {
            io.stderr.writeln('mv: impossible de déplacer \'' + s + '\' vers \'' + dst + '\': ' + (I18N.t(e.code) || e.code));
            code = 1;
          }
        }
      }
      return code;
    }

    _cmdCp(args, io) {
      let r = false, f = false;
      const items = [];
      for (const a of args) {
        if (a === '-r' || a === '-R') r = true;
        else if (a === '-f') f = true;
        else if (a.startsWith('-')) {
          for (const c of a.slice(1)) { if (c === 'r' || c === 'R') r = true; if (c === 'f') f = true; }
        }
        else items.push(a);
      }
      if (items.length < 2) { io.stderr.writeln(I18N.t('cp_usage')); return 1; }
      const expanded = this._expandArgs(items);
      const dst = expanded[expanded.length - 1];
      const srcs = expanded.slice(0, -1);
      let code = 0;
      for (const s of srcs) {
        try {
          this.fs.cp(s, dst, { r, f });
        } catch (e) {
          if (e instanceof FSError && !f) {
            io.stderr.writeln('cp: impossible de copier \'' + s + '\' vers \'' + dst + '\': ' + (I18N.t(e.code) || e.code));
            code = 1;
          }
        }
      }
      return code;
    }

    _cmdCat(args, io) {
      if (args.length === 0) {
        // read from stdin
        io.stdout.write(io.stdin);
        if (io.stdin && !io.stdin.endsWith('\n')) io.stdout.write('\n');
        return 0;
      }
      const expanded = this._expandArgs(args);
      let code = 0;
      for (const f of expanded) {
        const node = this.fs.getNode(f);
        if (!node || !node.isFile()) {
          io.stderr.writeln('cat: ' + f + ': ' + I18N.t('no_such_file'));
          code = 1;
          continue;
        }
        if (!node.ownerR()) {
          io.stderr.writeln('cat: ' + f + ': ' + I18N.t('permission_denied'));
          code = 1;
          continue;
        }
        io.stdout.write(node.content);
        if (node.content && !node.content.endsWith('\n')) io.stdout.write('\n');
      }
      return code;
    }

    _cmdHead(args, io) {
      let n = 10;
      const files = [];
      let i = 0;
      while (i < args.length) {
        if (args[i] === '-n') {
          n = parseInt(args[i + 1], 10) || 10;
          i += 2;
        } else if (args[i].startsWith('-n')) {
          n = parseInt(args[i].slice(2), 10) || 10;
          i++;
        } else if (args[i].startsWith('-') && /^\-\d+$/.test(args[i])) {
          n = parseInt(args[i].slice(1), 10) || 10;
          i++;
        } else {
          files.push(args[i]);
          i++;
        }
      }
      let content;
      if (files.length === 0) {
        content = io.stdin;
      } else {
        content = '';
        let code = 0;
        const expanded = this._expandArgs(files);
        for (const f of expanded) {
          const node = this.fs.getNode(f);
          if (!node || !node.isFile()) { io.stderr.writeln('head: impossible d’ouvrir \'' + f + '\' for reading: ' + I18N.t('no_such_file')); code = 1; continue; }
          if (!node.ownerR()) { io.stderr.writeln('head: impossible d’ouvrir \'' + f + '\': ' + I18N.t('permission_denied')); code = 1; continue; }
          content += node.content;
        }
        if (code) return code;
      }
      const lines = content.split('\n');
      // if content ends with \n, the last element is empty
      const out = lines.slice(0, n).join('\n');
      io.stdout.write(out);
      if (out && !out.endsWith('\n')) io.stdout.write('\n');
      return 0;
    }

    _cmdTail(args, io) {
      let n = 10;
      const files = [];
      let i = 0;
      while (i < args.length) {
        if (args[i] === '-n') {
          n = parseInt(args[i + 1], 10) || 10;
          i += 2;
        } else if (args[i].startsWith('-n')) {
          n = parseInt(args[i].slice(2), 10) || 10;
          i++;
        } else if (args[i].startsWith('-') && /^\-\d+$/.test(args[i])) {
          n = parseInt(args[i].slice(1), 10) || 10;
          i++;
        } else {
          files.push(args[i]);
          i++;
        }
      }
      let content;
      if (files.length === 0) {
        content = io.stdin;
      } else {
        content = '';
        let code = 0;
        const expanded = this._expandArgs(files);
        for (const f of expanded) {
          const node = this.fs.getNode(f);
          if (!node || !node.isFile()) { io.stderr.writeln('tail: impossible d’ouvrir \'' + f + '\': ' + I18N.t('no_such_file')); code = 1; continue; }
          if (!node.ownerR()) { io.stderr.writeln('tail: impossible d’ouvrir \'' + f + '\': ' + I18N.t('permission_denied')); code = 1; continue; }
          content += node.content;
        }
        if (code) return code;
      }
      const lines = content.split('\n');
      // remove trailing empty line if content ends with \n
      if (lines[lines.length - 1] === '') lines.pop();
      const out = lines.slice(-n).join('\n');
      io.stdout.write(out);
      if (out && !out.endsWith('\n')) io.stdout.write('\n');
      return 0;
    }

    _cmdEcho(args, io) {
      let e = false, n = false;
      const parts = [];
      for (const a of args) {
        if (a === '-e') e = true;
        else if (a === '-n') n = true;
        else if (a === '-ne' || a === '-en') { e = true; n = true; }
        else if (a.startsWith('-') && a !== '-') {
          for (const c of a.slice(1)) { if (c === 'e') e = true; if (c === 'n') n = true; }
        } else {
          parts.push(a);
        }
      }
      let s = parts.join(' ');
      if (e) {
        s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\c/g, '').replace(/\\\\/g, '\\');
      }
      io.stdout.write(s);
      if (!n) io.stdout.write('\n');
      return 0;
    }

    _cmdFind(args, io) {
      // parse: find [path] [expression]
      // supported: -name, -iname, -type, -maxdepth, -print (default)
      let path = '.';
      const expr = { name: null, iname: null, type: null, maxdepth: null };
      let i = 0;
      // first non-option arg is path
      if (i < args.length && !args[i].startsWith('-')) {
        path = args[i];
        i++;
      }
      while (i < args.length) {
        const a = args[i];
        if (a === '-name') { expr.name = args[i + 1]; i += 2; }
        else if (a === '-iname') { expr.iname = args[i + 1]; i += 2; }
        else if (a === '-type') { expr.type = args[i + 1]; i += 2; }
        else if (a === '-maxdepth') { expr.maxdepth = parseInt(args[i + 1], 10); i += 2; }
        else if (a === '-print' || a === '-print0') { i++; }
        else if (a === '-not' || a === '!' ) { i++; } // ignore
        else if (a === '-a' || a === '-o') { i++; } // ignore
        else { i++; }
      }
      const results = this.fs.find(path, expr);
      for (const r of results) io.stdout.writeln(r);
      return 0;
    }

    _cmdTree(args, io) {
      let path = '.';
      const opts = {};
      for (const a of args) {
        if (a.startsWith('-')) {
          for (const c of a.slice(1)) {
            if (c === 'a') opts.all = true;
            else if (c === 'd') opts.dirs = true;
            else if (c === 'L') opts.maxdepth = parseInt(args[args.indexOf(a) + 1], 10);
          }
        } else {
          path = a;
        }
      }
      const node = this.fs.getNode(path);
      if (!node) { io.stderr.writeln('tree: ' + path + ': ' + I18N.t('no_such_file')); return 1; }
      io.stdout.writeln(path === '.' ? this._displayPath(this.fs.cwd) : path);
      let fileCount = 0, dirCount = 0;
      const _walk = (n, prefix, depth) => {
        if (opts.maxdepth !== undefined && depth > opts.maxdepth) return;
        let names = Object.keys(n.children);
        if (!opts.all) names = names.filter(x => !x.startsWith('.'));
        names.sort();
        for (let i = 0; i < names.length; i++) {
          const last = i === names.length - 1;
          const child = n.children[names[i]];
          io.stdout.writeln(prefix + (last ? '└── ' : '├── ') + names[i]);
          if (child.isDir()) {
            dirCount++;
            _walk(child, prefix + (last ? '    ' : '│   '), depth + 1);
          } else {
            fileCount++;
          }
        }
      };
      if (node.isDir()) _walk(node, '', 0);
      io.stdout.writeln('\n' + dirCount + ' directories, ' + fileCount + ' files');
      return 0;
    }

    _cmdMan(args, io) {
      if (args.length === 0) { io.stderr.writeln(I18N.t('man_usage')); return 1; }
      const cmd = args[0];
      const page = this._manPages[cmd];
      if (!page) {
        io.stderr.writeln(I18N.t('man_not_found', { cmd }));
        return 1;
      }
      const title = I18N.t('man_title', { cmd });
      if (window.Game && window.Game.showPager) {
        window.Game.showPager(title, page, () => {});
      } else {
        io.stdout.write(page + '\n');
      }
      return 0;
    }

    _cmdLess(args, io) {
      if (args.length === 0) { io.stderr.writeln(I18N.t('less_usage')); return 1; }
      const expanded = this._expandArgs(args);
      let content = '';
      for (const f of expanded) {
        const node = this.fs.getNode(f);
        if (!node || !node.isFile()) { io.stderr.writeln('less: ' + f + ': ' + I18N.t('no_such_file')); return 1; }
        if (!node.ownerR()) { io.stderr.writeln('less: ' + f + ': ' + I18N.t('permission_denied')); return 1; }
        content += node.content;
      }
      if (window.Game && window.Game.showPager) {
        window.Game.showPager(expanded[0], content, () => {});
      } else {
        io.stdout.write(content + '\n');
      }
      return 0;
    }

});
