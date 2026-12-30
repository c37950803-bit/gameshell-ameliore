// Commandes : systeme.
etendre(class {
    _cmdPs(args, io) {
      // ps: list processes
      const procs = this.processes.filter(p => p.status !== 'done');
      // include the shell itself
      const all = [{ pid: this._shellPid(), name: 'shell', status: 'running' }].concat(procs);
      io.stdout.writeln(I18N.t('ps_header'));
      for (const p of all) {
        io.stdout.writeln(String(p.pid).padStart(6) + ' pts/0    00:00:00 ' + p.name);
      }
      return 0;
    }

    _cmdKill(args, io) {
      if (args.length === 0) { io.stderr.writeln(I18N.t('kill_usage')); return 1; }
      let signal = 'TERM';
      const pids = [];
      let i = 0;
      while (i < args.length) {
        if (args[i] === '-s' && i + 2 < args.length) {
          signal = args[i + 1];
          i += 2;
        } else if (args[i].startsWith('-') && args[i] !== '-' && !/^\-\d+$/.test(args[i])) {
          // -SIGNAME
          signal = args[i].slice(1);
          i++;
        } else if (/^\-\d+$/.test(args[i])) {
          // -NUMBER
          signal = String(parseInt(args[i].slice(1), 10));
          i++;
        } else if (args[i] === '-l') {
          io.stdout.writeln('HUP INT QABT ILL TRAP BUS FNT KILL USR1 SEGV USR2 PIPE ALRM TERM STKFLT CHLD CONT STOP TSTP TTIN TTOU URG XCPU XFSZ VTALRM PROF IO WINCH CUP');
          i++;
        } else {
          pids.push(args[i]);
          i++;
        }
      }
      // convert signal number to name
      const sigMap = { '9': 'KILL', '15': 'TERM', '2': 'INT', '1': 'HUP', '17': 'CHLD', '18': 'CONT', '19': 'STOP', '20': 'TSTP' };
      if (sigMap[signal]) signal = sigMap[signal];
      let code = 0;
      for (const pidStr of pids) {
        const pid = parseInt(pidStr, 10);
        if (isNaN(pid)) { io.stderr.writeln('kill: PID invalide : ' + pidStr); code = 1; continue; }
        const ok = this._killProc(pid, signal);
        if (!ok) {
          io.stderr.writeln('kill: (' + pid + ') ' + I18N.t('kill_no_proc'));
          code = 1;
        }
      }
      return code;
    }

    _cmdPstree(args, io) {
      let showPid = false;
      let rootPid = null;
      for (const a of args) {
        if (a === '-p') showPid = true;
        else if (/^\d+$/.test(a)) rootPid = parseInt(a, 10);
        else if (a === '$$') rootPid = this._shellPid();
      }
      // build tree from the shell
      const shellPid = this._shellPid();
      const _print = (pid, prefix, isLast) => {
        const proc = this._findProc(pid);
        if (!proc) return;
        const label = proc.name + (showPid ? '(' + proc.pid + ')' : '');
        io.stdout.writeln(prefix + (isLast ? '└── ' : '├── ') + label);
        const kids = proc.children;
        for (let i = 0; i < kids.length; i++) {
          _print(kids[i], prefix + (isLast ? '    ' : '│   '), i === kids.length - 1);
        }
      };
      if (rootPid !== null) {
        const proc = this._findProc(rootPid);
        if (!proc) { io.stderr.writeln('pstree: ' + rootPid + ': ' + I18N.t('pstree_no_proc')); return 1; }
        io.stdout.writeln(proc.name + (showPid ? '(' + proc.pid + ')' : ''));
        const kids = proc.children;
        for (let i = 0; i < kids.length; i++) {
          _print(kids[i], '', i === kids.length - 1);
        }
      } else {
        io.stdout.writeln('shell' + (showPid ? '(' + shellPid + ')' : ''));
        const kids = this.processes.filter(p => p.parent === shellPid && p.status !== 'done');
        for (let i = 0; i < kids.length; i++) {
          _print(kids[i].pid, '', i === kids.length - 1);
        }
      }
      return 0;
    }

    _cmdClear(args, io) {
      if (window.Game && window.Game.clearScreen) {
        window.Game.clearScreen();
      }
      return 0;
    }

    _cmdHistory(args, io) {
      const n = args.length > 0 ? parseInt(args[0], 10) : this.history.length;
      const start = Math.max(0, this.history.length - n);
      for (let i = start; i < this.history.length; i++) {
        io.stdout.writeln(String(i + 1).padStart(4) + '  ' + this.history[i]);
      }
      return 0;
    }

    _cmdFc(args, io) {
      // fc -l: show history with line numbers
      for (let i = 0; i < this.history.length; i++) {
        io.stdout.writeln(String(i + 1) + '  ' + this.history[i]);
      }
      return 0;
    }

    _cmdJobs(args, io) {
      const procs = this.processes.filter(p => p.status !== 'done' && p.parent === this._shellPid());
      if (procs.length === 0) {
        // no output (like real jobs)
        return 0;
      }
      for (let i = 0; i < procs.length; i++) {
        const p = procs[i];
        const status = p.status === 'running' ? 'Running' : (p.status === 'stopped' ? 'Stopped' : 'Done');
        io.stdout.writeln('[' + (i + 1) + ']' + (p.status === 'stopped' ? '+' : ' ') + '  ' + status.padEnd(12) + ' ' + p.cmd);
      }
      return 0;
    }

    _cmdDate(args, io) {
      const now = new Date();
      io.stdout.writeln(now.toString());
      return 0;
    }

    _cmdTouch(args, io) {
      const expanded = this._expandArgs(args);
      let code = 0;
      for (const f of expanded) {
        try {
          this.fs.touch(f);
        } catch (e) {
          io.stderr.writeln('touch: impossible de modifier \'' + f + '\': ' + (I18N.t(e.code) || e.code));
          code = 1;
        }
      }
      return code;
    }

    _cmdGsh(args, io) {
      if (window.Game && window.Game.gshCommand) {
        return window.Game.gshCommand(args, io);
      }
      io.stderr.writeln(I18N.t('gsh_usage'));
      return 1;
    }

    _cmdExit(args, io) {
      if (window.Game && window.Game.exitGame) {
        window.Game.exitGame();
      }
      return 0;
    }

    _cmdFlarigo(args, io) {
      // a simple fireworks launcher (runs in foreground, prints then exits)
      io.stdout.writeln(I18N.t('flarigo_msg'));
      return 0;
    }

    _cmdCharmiglio(args, io) {
      // the incantation command for the control-C mission
      if (window.Game && window.Game.charmiglio) {
        return window.Game.charmiglio(args, io);
      }
      io.stdout.writeln(I18N.t('charmiglio_msg'));
      return 0;
    }

    _cmdXeyes(args, io) {
      io.stdout.writeln(I18N.t('xeyes_msg'));
      return 0;
    }

    _cmdSet(args, io) {
      for (const a of args) {
        if (a === '-o' && args[args.indexOf(a) + 1] === 'noglob') this.noglobal = true;
        if (a === '+o' && args[args.indexOf(a) + 1] === 'noglob') this.noglobal = false;
        if (a === '-noglob') this.noglobal = true;
        if (a === '+noglob') this.noglobal = false;
      }
      return 0;
    }

    _cmdMerlin(args, io) {
      // the merlin program: prints a message with the secret key interleaved
      // on stdout and stderr
      if (args.length > 0) {
        io.stderr.writeln(I18N.t('Error: %s takes no argument.', { 0: 'merlin' }));
        return 1;
      }
      const key = (window.Game && window.Game.getSecretKey) ? window.Game.getSecretKey() : '';
      const msg = I18N.getLang() === 'fr' ? 'LACLESECRETEESTSURSTDERR' : 'THESECRETKEYISONSTDERR';
      const I = msg.length;
      const J = key.length;
      const L = I + J;
      let i = 0, j = 0;
      while (i + j < L) {
        const r = Math.floor(Math.random() * (L - i - j));
        if (r < (I - i)) {
          i++;
          io.stdout.write(msg[i - 1]);
        } else {
          j++;
          io.stderr.write(key[j - 1]);
        }
      }
      io.stdout.write('\n');
      io.stderr.write('\n');
      return 0;
    }
});
