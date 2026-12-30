// Commandes : texte.
etendre(class {
    _cmdSort(args, io) {
      let content;
      const files = args.filter(a => !a.startsWith('-'));
      if (files.length === 0) {
        content = io.stdin;
      } else {
        content = '';
        const expanded = this._expandArgs(files);
        for (const f of expanded) {
          const node = this.fs.getNode(f);
          if (node && node.isFile()) content += node.content;
        }
      }
      const lines = content.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      lines.sort();
      io.stdout.write(lines.join('\n') + (lines.length ? '\n' : ''));
      return 0;
    }

    _cmdWc(args, io) {
      let content;
      const files = args.filter(a => !a.startsWith('-'));
      if (files.length === 0) {
        content = io.stdin;
      } else {
        content = '';
        const expanded = this._expandArgs(files);
        for (const f of expanded) {
          const node = this.fs.getNode(f);
          if (node && node.isFile()) content += node.content;
        }
      }
      const lines = content.split('\n');
      if (content.endsWith('\n') && lines.length > 1) lines.pop();
      const nbLines = content === '' ? 0 : lines.length;
      const words = content.split(/\s+/).filter(w => w !== '').length;
      const chars = content.length;
      io.stdout.writeln(String(nbLines).padStart(7) + ' ' + String(words).padStart(7) + ' ' + String(chars).padStart(7) + (files.length ? ' ' + files[0] : ''));
      return 0;
    }

    _cmdGrep(args, io) {
      const opts2 = { l: false, i: false, v: false };
      const args2 = [];
      for (const a of args) {
        if (a === '--') continue;
        if (a.startsWith('-') && a !== '-') {
          for (const c of a.slice(1)) {
            if (c === 'l') opts2.l = true;
            else if (c === 'i') opts2.i = true;
            else if (c === 'v') opts2.v = true;
            else if (c === 'n') {}
          }
        } else {
          args2.push(a);
        }
      }
      if (args2.length === 0) { io.stderr.writeln(I18N.t('grep_usage')); return 2; }
      const pattern = args2[0];
      const files = args2.slice(1);
      let regex;
      try {
        regex = new RegExp(pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&'), opts2.i ? 'i' : '');
      } catch (e) {
        io.stderr.writeln('grep: motif invalide');
        return 2;
      }

      const processStream = (content, label, multi) => {
        const lines = content.split('\n');
        let fileMatched = false;
        for (const line of lines) {
          const match = regex.test(line);
          if (opts2.v ? !match : match) {
            if (line === '' && content === '') continue;
            if (opts2.l) {
              if (!fileMatched) {
                io.stdout.writeln(label);
                fileMatched = true;
              }
            } else {
              if (multi && label) io.stdout.writeln(label + ':');
              io.stdout.writeln(line);
            }
          }
        }
        return fileMatched;
      };

      let found = false;
      if (files.length === 0) {
        found = processStream(io.stdin, '', false);
      } else {
        const expanded = this._expandArgs(files);
        const multi = expanded.length > 1;
        let errCode = 0;
        for (const f of expanded) {
          const node = this.fs.getNode(f);
          if (!node || !node.isFile()) {
            io.stderr.writeln('grep: ' + f + ': ' + I18N.t('no_such_file'));
            errCode = 2;
            continue;
          }
          if (!node.ownerR()) {
            io.stderr.writeln('grep: ' + f + ': ' + I18N.t('permission_denied'));
            errCode = 2;
            continue;
          }
          const m = processStream(node.content, f, multi);
          if (m) found = true;
        }
        if (errCode === 2 && !found) return 2;
      }
      return found ? 0 : 1;
    }

    _cmdXargs(args, io) {
      if (args.length === 0) { io.stderr.writeln(I18N.t('xargs_usage')); return 1; }
      const cmdName = args[0];
      const baseArgs = args.slice(1);
      const inputLines = io.stdin.split('\n').map(l => l.trim()).filter(l => l !== '');
      if (inputLines.length === 0) return 0;
      let code = 0;
      // run command with all lines as args
      const allArgs = baseArgs.concat(inputLines);
      try {
        code = this._execCommand(cmdName, allArgs, { stdin: '', stdout: io.stdout, stderr: io.stderr, sink: io.sink });
      } catch (e) {
        io.stderr.writeln(this._fmtError(e, cmdName));
        code = 1;
      }
      return code;
    }

    _cmdTr(args, io) {
      // tr SET1 SET2  (supports a-z ranges and complements)
      if (args.length < 1) { io.stderr.writeln(I18N.t('tr_usage')); return 1; }
      let set1 = args[0];
      let set2 = (args.length >= 2) ? args[1] : '';
      // expand ranges like a-z
      const expandSet = (s) => {
        let out = '';
        let comp = false;
        if (s.startsWith('^')) { comp = true; s = s.slice(1); }
        for (let i = 0; i < s.length; i++) {
          if (i + 2 < s.length && s[i + 1] === '-') {
            const a = s.charCodeAt(i);
            const b = s.charCodeAt(i + 2);
            for (let c = a; c <= b; c++) out += String.fromCharCode(c);
            i += 2;
          } else {
            out += s[i];
          }
        }
        if (comp) {
          // complement: all printable ASCII not in out
          let all = '';
          for (let c = 32; c < 127; c++) all += String.fromCharCode(c);
          out = all.split('').filter(ch => !out.includes(ch)).join('');
        }
        return out;
      };
      set1 = expandSet(set1);
      set2 = expandSet(set2);
      const map = {};
      for (let i = 0; i < set1.length; i++) {
        map[set1[i]] = (i < set2.length) ? set2[i] : '';
      }
      let content = io.stdin;
      if (content === '' && args.length >= 3) {
        // maybe reading from a file arg? not standard; ignore
      }
      let result = '';
      for (const ch of content) {
        result += (map[ch] !== undefined) ? map[ch] : ch;
      }
      io.stdout.write(result);
      if (result && !result.endsWith('\n')) io.stdout.write('\n');
      return 0;
    }

    _cmdCal(args, io) {
      // cal [MONTH [YEAR]]
      const now = new Date();
      let month, year;
      if (args.length === 0) {
        month = now.getMonth() + 1;
        year = now.getFullYear();
      } else if (args.length === 1) {
        year = parseInt(args[0], 10);
        month = now.getMonth() + 1;
      } else {
        month = parseInt(args[0], 10);
        year = parseInt(args[1], 10);
      }
      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        io.stderr.writeln(I18N.t('cal_usage'));
        return 1;
      }
      const monthsEn = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      const monthsFr = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
      const lang = I18N.getLang();
      const monthName = (lang === 'fr' ? monthsFr : monthsEn)[month - 1];
      const daysInMonth = new Date(year, month, 0).getDate();
      // day of week for the 1st (0=Sunday)
      const firstDow = new Date(year, month - 1, 1).getDay();
      const daysEn = ['Su','Mo','Tu','We','Th','Fr','Sa'];
      const daysFr = ['Di','Lu','Ma','Me','Je','Ve','Sa'];
      const dayNames = (lang === 'fr' ? daysFr : daysEn);

      let out = '';
      out += monthName.padStart(20) + ' ' + year + '\n';
      out += dayNames.join('  ') + '\n';
      let line = '';
      for (let d = 0; d < firstDow; d++) line += '   ';
      for (let d = 1; d <= daysInMonth; d++) {
        line += String(d).padStart(3);
        const dow = (firstDow + d - 1) % 7;
        if (dow === 6) {
          out += line + '\n';
          line = '';
        }
      }
      if (line) out += line + '\n';
      io.stdout.write(out);
      return 0;
    }

    _cmdNano(args, io) {
      if (args.length === 0) { io.stderr.writeln(I18N.t('nano_usage')); return 1; }
      const file = args[0];
      const node = this.fs.getNode(file);
      const existing = (node && node.isFile()) ? node.content : '';
      if (window.Game && window.Game.showNano) {
        window.Game.showNano(file, existing, (savedContent, saved) => {
          if (saved) {
            try {
              this.fs.write(file, savedContent);
              io.sink.writeln(I18N.t('nano_wrote', { n: savedContent.length }));
            } catch (e) {
              io.sink.writeln('nano: ' + this._fmtError(e, file));
            }
          }
        });
      } else {
        io.stderr.writeln('nano: éditeur indisponible');
        return 1;
      }
      return 0;
    }

    _cmdAlias(args, io) {
      if (args.length === 0) {
        for (const k in this.aliases) {
          io.stdout.writeln('alias ' + k + "='" + this.aliases[k] + "'");
        }
        return 0;
      }
      for (const a of args) {
        const m = a.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
        if (m) {
          let val = m[2];
          // strip surrounding quotes
          if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
            val = val.slice(1, -1);
          }
          this.aliases[m[1]] = val;
        } else {
          // show a single alias
          if (this.aliases[a] !== undefined) {
            io.stdout.writeln('alias ' + a + "='" + this.aliases[a] + "'");
          } else {
            io.stderr.writeln('alias: ' + a + ': introuvable');
            return 1;
          }
        }
      }
      return 0;
    }

    _cmdUnalias(args, io) {
      for (const a of args) {
        delete this.aliases[a];
      }
      return 0;
    }

    _cmdChmod(args, io) {
      let recursive = false;
      const rest = [];
      for (const a of args) {
        if (a === '-R') recursive = true;
        else if (a.startsWith('-')) {
          for (const c of a.slice(1)) if (c === 'R') recursive = true;
        } else rest.push(a);
      }
      if (rest.length < 2) { io.stderr.writeln(I18N.t('chmod_usage')); return 1; }
      const mode = rest[0];
      const files = rest.slice(1);
      let code = 0;
      const expanded = this._expandArgs(files);
      for (const f of expanded) {
        try {
          if (recursive) {
            const node = this.fs.getNode(f);
            if (node && node.isDir()) {
              const _rec = (n) => {
                this.fs.chmod(this._nodePath(n), mode);
                for (const k in n.children) _rec(n.children[k]);
              };
              _rec(node);
            } else {
              this.fs.chmod(f, mode);
            }
          } else {
            this.fs.chmod(f, mode);
          }
        } catch (e) {
          io.stderr.writeln('chmod: impossible d’accéder à \'' + f + '\': ' + (I18N.t(e.code) || e.code));
          code = 1;
        }
      }
      return code;
    }

    _nodePath(node) {
      // reconstruct path - not fully robust; used only for recursive chmod
      return node.name;
    }

});
