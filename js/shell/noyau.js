// Analyseur et cœur du shell.
// Shell engine for GameShell web edition.
// Parses and executes commands, supports pipes, redirections, background
// jobs, aliases, globbing, and a simulated process table.


  // ------------------------------------------------------------------
  // Tokenizer
  // ------------------------------------------------------------------

  // Split a line into top-level segments by the given separator chars,
  // respecting single and double quotes.
  function splitTopLevel(line, seps) {
    const out = [];
    let cur = '';
    let i = 0;
    let sq = false, dq = false;
    while (i < line.length) {
      const c = line[i];
      if (c === '\\' && i + 1 < line.length) {
        cur += c + line[i + 1];
        i += 2;
        continue;
      }
      if (c === "'" && !dq) { sq = !sq; cur += c; i++; continue; }
      if (c === '"' && !sq) { dq = !dq; cur += c; i++; continue; }
      if (!sq && !dq && seps.includes(c)) {
        out.push(cur);
        cur = '';
        i++;
        continue;
      }
      cur += c;
      i++;
    }
    out.push(cur);
    return out;
  }

  // Tokenize a single pipeline stage into words + redirections + bg flag.
  // Returns { words: [..], redirs: [{type, file}], bg: bool }
  function tokenizeStage(stage) {
    const words = [];
    const redirs = [];
    let bg = false;
    let cur = '';
    let i = 0;
    let sq = false, dq = false;
    let hasWord = false;

    const pushWord = () => {
      if (hasWord || cur.length > 0) {
        words.push(cur);
        cur = '';
        hasWord = false;
      }
    };

    while (i < stage.length) {
      const c = stage[i];
      if (c === '\\' && i + 1 < stage.length) {
        cur += stage[i + 1];
        hasWord = true;
        i += 2;
        continue;
      }
      if (c === "'" && !dq) {
        // single quote: copy until closing quote literally
        sq = true;
        i++;
        while (i < stage.length && stage[i] !== "'") {
          cur += stage[i];
          i++;
        }
        if (i < stage.length) i++; // skip closing '
        sq = false;
        hasWord = true;
        continue;
      }
      if (c === '"' && !sq) {
        dq = true;
        i++;
        while (i < stage.length && stage[i] !== '"') {
          if (stage[i] === '\\' && i + 1 < stage.length && (stage[i+1] === '"' || stage[i+1] === '$' || stage[i+1] === '\\')) {
            cur += stage[i+1];
            i += 2;
            continue;
          }
          cur += stage[i];
          i++;
        }
        if (i < stage.length) i++; // skip closing "
        dq = false;
        hasWord = true;
        continue;
      }
      // whitespace separates words (outside quotes)
      if (!sq && !dq && (c === ' ' || c === '\t')) {
        pushWord();
        i++;
        continue;
      }
      // redirections (only outside quotes)
      if (!sq && !dq) {
        if (c === '<') {
          pushWord();
          i++;
          // skip spaces
          while (i < stage.length && (stage[i] === ' ' || stage[i] === '\t')) i++;
          let file = '';
          while (i < stage.length && !' \t|&;'.includes(stage[i])) { file += stage[i]; i++; }
          redirs.push({ type: 'in', file });
          continue;
        }
        if (c === '>') {
          pushWord();
          i++;
          let type = 'out';
          if (i < stage.length && stage[i] === '>') { type = 'append'; i++; }
          while (i < stage.length && (stage[i] === ' ' || stage[i] === '\t')) i++;
          let file = '';
          while (i < stage.length && !' \t|&;'.includes(stage[i])) { file += stage[i]; i++; }
          redirs.push({ type, file });
          continue;
        }
        if (c === '2' && i + 1 < stage.length && stage[i + 1] === '>') {
          pushWord();
          i += 2;
          let type = 'err';
          if (i < stage.length && stage[i] === '>') { type = 'errappend'; i++; }
          while (i < stage.length && (stage[i] === ' ' || stage[i] === '\t')) i++;
          let file = '';
          while (i < stage.length && !' \t|&;'.includes(stage[i])) { file += stage[i]; i++; }
          redirs.push({ type, file });
          continue;
        }
        if (c === '&' && i + 1 < stage.length && stage[i + 1] === '&') {
          // && - treat as literal word char (not supported, keep simple)
          cur += '&&';
          hasWord = true;
          i += 2;
          continue;
        }
        if (c === '&') {
          pushWord();
          bg = true;
          i++;
          continue;
        }
      }
      cur += c;
      hasWord = true;
      i++;
    }
    pushWord();
    return { words, redirs, bg };
  }

  // ------------------------------------------------------------------
  // Sink helpers
  // ------------------------------------------------------------------

  class StringSink {
    constructor() { this.str = ''; }
    write(s) { this.str += s; }
    writeln(s) { this.str += s + '\n'; }
    get() { return this.str; }
  }

  // ------------------------------------------------------------------
  // Shell
  // ------------------------------------------------------------------

  class Shell {
    constructor(fs) {
      this.fs = fs;
      this.aliases = {};
      this.history = [];
      this.processes = [];
      this.env = {
        HOME: fs.home,
        USER: 'player',
        EDITOR: 'nano',
        PS1: '$ ',
      };
      this.pidCounter = 1000;
      this.lastCommandLine = null;
      this.sink = new StringSink();
      this.tickTimer = null;
      this.noglobal = false;
      this.onCommand = null; // hook: called with each executed line
      this.bgPrograms = {}; // name -> function(args, shell) returning a process
      this._setupCommands();
    }

    setSink(sink) { this.sink = sink; }
    out() { return this.sink; }

    // Execute a line in "capture" mode: returns {stdout, stderr, exitCode}.
    // Used by missions that re-run the player's previous command.
    replay(line) {
      const so = new StringSink();
      const se = new StringSink();
      // We need stdout and stderr captured separately. Build a combined sink
      // that routes based on a flag. Simplest: run with a sink that captures
      // everything, but we need them separate. So we temporarily wrap.
      const code = this.execLine(line, {
        sink: {
          write: (s) => { so.write(s); },
          writeln: (s) => { so.writeln(s); },
        },
        errSink: se,
        noHistory: true,
      });
      return { stdout: so.get(), stderr: se.get(), exitCode: code };
    }

    isDevNull(path) {
      return this.fs.resolve(path) === '/dev/null';
    }

    _nextPid() { return ++this.pidCounter; }

    // ----------------------------------------------------------------
    // Main entry: execute a full line
    // ----------------------------------------------------------------
    execLine(line, opts) {
      opts = opts || {};
      const sink = opts.sink || this.sink;
      line = line.trim();
      if (line === '') return 0;

      // record history (for fc / previous-command checks)
      if (!opts.noHistory) {
        this.history.push(line);
        if (this.history.length > 500) this.history.shift();
        if (this.onCommand) this.onCommand(line);
      }

      // alias expansion (first word only)
      line = this._expandAlias(line);

      // split into segments by ';'
      const segments = splitTopLevel(line, [';']).map(s => s.trim()).filter(s => s !== '');

      let exitCode = 0;
      for (const seg of segments) {
        exitCode = this._execSegment(seg, sink, opts);
      }
      return exitCode;
    }

    _expandAlias(line) {
      const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)/);
      if (m && this.aliases[m[1]] !== undefined) {
        return this.aliases[m[1]] + line.slice(m[1].length);
      }
      return line;
    }

    _execSegment(seg, sink, opts) {
      // split by '|' into stages
      const stages = splitTopLevel(seg, ['|']).map(s => s.trim());
      // tokenize each stage
      const tokenized = stages.map(s => tokenizeStage(s));

      // background?
      const bg = tokenized[tokenized.length - 1].bg;

      // set up pipes: stage i's stdout -> stage i+1's stdin
      // We execute synchronously, capturing intermediate output.
      let input = (opts.stdin !== undefined) ? opts.stdin : '';

      let exitCode = 0;
      for (let i = 0; i < tokenized.length; i++) {
        const { words, redirs } = tokenized[i];
        if (words.length === 0) continue;

        // apply redirections to determine stdin/stdout/stderr
        let stdin = input;
        let stdout = (i < tokenized.length - 1) ? new StringSink() : sink;
        let stderr = (opts.errSink) ? opts.errSink : sink;

        for (const r of redirs) {
          const target = this.fs.resolve(r.file);
          if (r.type === 'in') {
            const node = this.fs.getNode(r.file);
            if (node && node.isFile()) {
              if (!node.ownerR()) { sink.writeln(I18N.t('permission_denied') + ': ' + r.file); return 1; }
              stdin = node.content;
            } else {
              sink.writeln(I18N.t('no_such_file') + ': ' + r.file);
              return 1;
            }
          } else if (r.type === 'out' || r.type === 'append') {
            const s = new StringSink();
            if (r.type === 'append') {
              const node = this.fs.getNode(r.file);
              if (node && node.isFile()) s.write(node.content);
            }
            stdout = s;
            // write to file after execution
            this._pendingWrites = this._pendingWrites || [];
            this._pendingWrites.push({ file: r.file, sink: s, append: r.type === 'append' });
          } else if (r.type === 'err' || r.type === 'errappend') {
            const s = new StringSink();
            if (r.type === 'errappend') {
              const node = this.fs.getNode(r.file);
              if (node && node.isFile()) s.write(node.content);
            }
            stderr = s;
            this._pendingWrites = this._pendingWrites || [];
            this._pendingWrites.push({ file: r.file, sink: s, append: r.type === 'errappend', isErr: true });
          }
        }

        // execute the command
        const cmdName = words[0];
        const args = words.slice(1);
        try {
          exitCode = this._execCommand(cmdName, args, { stdin, stdout, stderr, sink, opts });
        } catch (e) {
          if (e instanceof FSError) {
            stderr.writeln(this._fmtError(e, cmdName));
            exitCode = 1;
          } else {
            stderr.writeln('Erreur : ' + e.message);
            exitCode = 1;
          }
        }

        // flush pending writes
        if (this._pendingWrites) {
          for (const pw of this._pendingWrites) {
            if (this.isDevNull(pw.file)) continue;
            try {
              if (pw.isErr) {
                // write stderr to file
                const node = this.fs.getNode(pw.file);
                if (node && node.isFile() && pw.append) {
                  this.fs.write(pw.file, node.content + pw.sink.get(), { append: true });
                } else {
                  this.fs.write(pw.file, pw.sink.get());
                }
              } else {
                if (pw.append) {
                  const node = this.fs.getNode(pw.file);
                  if (node && node.isFile()) {
                    this.fs.write(pw.file, node.content + pw.sink.get(), { append: true });
                  } else {
                    this.fs.write(pw.file, pw.sink.get());
                  }
                } else {
                  this.fs.write(pw.file, pw.sink.get());
                }
              }
            } catch (e) {
              sink.writeln(this._fmtError(e, cmdName));
            }
          }
          this._pendingWrites = [];
        }

        // pass stdout to next stage
        if (stdout instanceof StringSink) {
          input = stdout.get();
        } else {
          input = '';
        }
      }

      // background job
      if (bg && tokenized.length > 0 && tokenized[0].words.length > 0) {
        this._startBackground(tokenized[0].words, sink);
      }

      // remember last command line (for previous-command missions)
      if (!opts.noHistory) {
        const firstWord = seg.trim().split(/\s+/)[0];
        if (!firstWord.startsWith('gsh')) {
          this.lastCommandLine = seg;
        }
      }

      return exitCode;
    }

    _fmtError(e, cmdName) {
      const msg = I18N.t(e.code) || e.code;
      return cmdName + ': ' + msg + (e.arg ? ' ' + e.arg : '');
    }

    // ----------------------------------------------------------------
    // Command dispatch
    // ----------------------------------------------------------------
    _execCommand(cmdName, args, io) {
      // handle ./executable and absolute paths
      if (cmdName.startsWith('./') || cmdName.startsWith('/') || cmdName.includes('/')) {
        return this._execProgram(cmdName, args, io);
      }
      const fn = this.commands[cmdName];
      if (!fn) {
        io.stderr.writeln(I18N.t('cmd_not_found', { cmd: cmdName }));
        return 127;
      }
      return fn.call(this, args, io);
    }

    // execute a "program" from the filesystem (./merlin, etc.)
    _execProgram(path, args, io) {
      const node = this.fs.getNode(path);
      if (!node || !node.isFile()) {
        io.stderr.writeln(I18N.t('no_such_file') + ': ' + path);
        return 127;
      }
      if (!node.ownerX()) {
        io.stderr.writeln(I18N.t('permission_denied') + ': ' + path);
        return 126;
      }
      const name = node.name;
      if (name === 'merlin') {
        return this._cmdMerlin(args, io);
      }
      // generic: treat content as a script? For now, unknown program.
      io.stderr.writeln(I18N.t('cmd_not_found', { cmd: name }));
      return 127;
    }

    // ----------------------------------------------------------------
    // Globbing
    // ----------------------------------------------------------------
    _glob(word) {
      if (this.noglobal) return [word];
      if (!word.includes('*') && !word.includes('?')) return [word];
      // split into dir part and base part
      const lastSlash = word.lastIndexOf('/');
      let dirPart, basePart;
      if (lastSlash === -1) {
        dirPart = this.fs.cwd;
        basePart = word;
      } else {
        dirPart = word.slice(0, lastSlash);
        basePart = word.slice(lastSlash + 1);
      }
      const dirNode = this.fs.getNode(dirPart);
      if (!dirNode || !dirNode.isDir()) return [word];
      const names = Object.keys(dirNode.children);
      const matched = names.filter(n => this.fs._globMatch(n, basePart));
      matched.sort();
      if (matched.length === 0) return [word]; // no match: keep literal
      return matched.map(n => (dirPart === this.fs.cwd ? n : dirPart + '/' + n));
    }

    _expandArgs(args) {
      const out = [];
      for (const a of args) {
        const expanded = this._glob(a);
        for (const e of expanded) out.push(e);
      }
      return out;
    }

    // ----------------------------------------------------------------
    // Variable expansion
    // ----------------------------------------------------------------
    _expandVars(s) {
      return s.replace(/\$([A-Za-z_][A-Za-z0-9_]*|\$)/g, (m, name) => {
        if (name === '$') return String(this._shellPid());
        return (this.env[name] !== undefined) ? this.env[name] : '';
      });
    }

    _shellPid() {
      // the shell's own pid
      if (!this._shellPidVal) {
        this._shellPidVal = this._nextPid();
      }
      return this._shellPidVal;
    }

    // ----------------------------------------------------------------
    // Process system
    // ----------------------------------------------------------------
    _startProcess(opts) {
      const proc = {
        pid: this._nextPid(),
        name: opts.name,
        cmd: opts.cmd,
        status: 'running',
        parent: opts.parent || null,
        children: [],
        onSignal: opts.onSignal || {},
        tick: opts.tick || null,
        interval: opts.interval || 2000,
        timer: null,
        data: opts.data || {},
      };
      if (proc.parent !== null) {
        const p = this._findProc(proc.parent);
        if (p) p.children.push(proc.pid);
      }
      this.processes.push(proc);
      if (proc.tick) {
        proc.timer = setInterval(() => {
          if (proc.status === 'running') {
            try { proc.tick(proc, this); } catch (e) {}
          }
        }, proc.interval);
      }
      return proc;
    }

    _findProc(pid) {
      return this.processes.find(p => p.pid === pid);
    }

    _killProc(pid, signal) {
      const proc = this._findProc(pid);
      if (!proc || proc.status === 'done') return false;
      signal = signal || 'TERM';
      const handler = proc.onSignal[signal];
      if (handler) {
        handler(proc, this);
        return true;
      }
      // default: TERM and KILL kill the process; INT kills too
      if (signal === 'KILL' || signal === 'TERM' || signal === 'INT') {
        this._terminateProc(proc);
        return true;
      }
      return true;
    }

    _terminateProc(proc) {
      proc.status = 'done';
      if (proc.timer) { clearInterval(proc.timer); proc.timer = null; }
      // terminate children
      for (const cpid of proc.children) {
        const c = this._findProc(cpid);
        if (c && c.status !== 'done') this._terminateProc(c);
      }
    }

    _startBackground(words, sink) {
      const cmdName = words[0];
      const args = words.slice(1);
      // special background programs
      if (this.bgPrograms[cmdName]) {
        const proc = this.bgPrograms[cmdName](args, this);
        if (proc) {
          sink.writeln(I18N.t('bg_started', { pid: proc.pid }));
        }
        return proc;
      }
      // generic: run the command once in background (simulate)
      const proc = this._startProcess({
        name: cmdName,
        cmd: words.join(' '),
        tick: (p, shell) => {
          // run the command, then finish
          const s = new StringSink();
          try { shell._execCommand(cmdName, args, { stdin: '', stdout: s, stderr: s, sink: s }); } catch (e) {}
          shell._terminateProc(p);
        },
        interval: 100,
      });
      sink.writeln(I18N.t('bg_started', { pid: proc.pid }));
      return proc;
    }

    // ----------------------------------------------------------------
    // Built-in commands
    // ----------------------------------------------------------------
    _setupCommands() {
      const C = this.commands = {};

      C.cd = (args, io) => this._cmdCd(args, io);
      C.pwd = (args, io) => this._cmdPwd(args, io);
      C.ls = (args, io) => this._cmdLs(args, io);
      C.mkdir = (args, io) => this._cmdMkdir(args, io);
      C.rm = (args, io) => this._cmdRm(args, io);
      C.mv = (args, io) => this._cmdMv(args, io);
      C.cp = (args, io) => this._cmdCp(args, io);
      C.cat = (args, io) => this._cmdCat(args, io);
      C.head = (args, io) => this._cmdHead(args, io);
      C.tail = (args, io) => this._cmdTail(args, io);
      C.echo = (args, io) => this._cmdEcho(args, io);
      C.find = (args, io) => this._cmdFind(args, io);
      C.tree = (args, io) => this._cmdTree(args, io);
      C.man = (args, io) => this._cmdMan(args, io);
      C.less = (args, io) => this._cmdLess(args, io);
      C.sort = (args, io) => this._cmdSort(args, io);
      C.wc = (args, io) => this._cmdWc(args, io);
      C.grep = (args, io) => this._cmdGrep(args, io);
      C.xargs = (args, io) => this._cmdXargs(args, io);
      C.tr = (args, io) => this._cmdTr(args, io);
      C.cal = (args, io) => this._cmdCal(args, io);
      C.nano = (args, io) => this._cmdNano(args, io);
      C.alias = (args, io) => this._cmdAlias(args, io);
      C.unalias = (args, io) => this._cmdUnalias(args, io);
      C.chmod = (args, io) => this._cmdChmod(args, io);
      C.ps = (args, io) => this._cmdPs(args, io);
      C.kill = (args, io) => this._cmdKill(args, io);
      C.pstree = (args, io) => this._cmdPstree(args, io);
      C.clear = (args, io) => this._cmdClear(args, io);
      C.history = (args, io) => this._cmdHistory(args, io);
      C.fc = (args, io) => this._cmdFc(args, io);
      C.jobs = (args, io) => this._cmdJobs(args, io);
      C.date = (args, io) => this._cmdDate(args, io);
      C.touch = (args, io) => this._cmdTouch(args, io);
      C.gsh = (args, io) => this._cmdGsh(args, io);
      C.exit = (args, io) => this._cmdExit(args, io);
      C.flarigo = (args, io) => this._cmdFlarigo(args, io);
      C.charmiglio = (args, io) => this._cmdCharmiglio(args, io);
      C.xeyes = (args, io) => this._cmdXeyes(args, io);
      C.set = (args, io) => this._cmdSet(args, io);
      C.true = (args, io) => 0;
      C.false = (args, io) => 1;
      C.which = (args, io) => {
        for (const a of args) {
          if (this.commands[a] || this.aliases[a] !== undefined) io.stdout.writeln('/usr/bin/' + a);
        }
        return 0;
      };
      C.env = (args, io) => {
        for (const k in this.env) io.stdout.writeln(k + '=' + this.env[k]);
        return 0;
      };
      C.printenv = (args, io) => {
        if (args.length === 0) {
          for (const k in this.env) io.stdout.writeln(k + '=' + this.env[k]);
        } else {
          for (const a of args) if (this.env[a] !== undefined) io.stdout.writeln(this.env[a]);
        }
        return 0;
      };
      C.export = (args, io) => {
        for (const a of args) {
          const m = a.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
          if (m) this.env[m[1]] = m[2];
        }
        return 0;
      };
      C.source = (args, io) => {
        // . or source: read a file and execute lines
        if (args.length === 0) return 0;
        const node = this.fs.getNode(args[0]);
        if (!node || !node.isFile()) { io.stderr.writeln(I18N.t('no_such_file') + ': ' + args[0]); return 1; }
        const lines = node.content.split('\n');
        for (const ln of lines) {
          if (ln.trim() === '') continue;
          this.execLine(ln, { sink: io.sink });
        }
        return 0;
      };
      C['.'] = C.source;
      C.bash = (args, io) => {
        // simulate: just return 0
        return 0;
      };
      C.sh = C.bash;
    }

    // ---------- individual commands ----------

  }
  window.Shell = Shell;
  function etendre(partie) {
    for (const n of Object.getOwnPropertyNames(partie.prototype))
      if (n !== 'constructor') Object.defineProperty(Shell.prototype, n, Object.getOwnPropertyDescriptor(partie.prototype, n));
  }
  window.StringSink = StringSink;
