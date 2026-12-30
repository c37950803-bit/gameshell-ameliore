#!/usr/bin/env node
// Test de bout en bout dans un vrai navigateur, sans Playwright :
// Node pilote le Chrome déjà installé via le protocole CDP (WebSocket natif de Node 22+).
// Usage : node parcours_fr.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = __dirname;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

function trouverChrome() {
  const candidats = [
    process.env.CHROME_PATH,
    process.platform === 'win32' && path.join(process.env.PROGRAMFILES || '', 'Google/Chrome/Application/chrome.exe'),
    process.platform === 'win32' && path.join(process.env['PROGRAMFILES(X86)'] || '', 'Google/Chrome/Application/chrome.exe'),
    process.platform === 'win32' && path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    process.platform === 'win32' && path.join(process.env.PROGRAMFILES || '', 'Microsoft/Edge/Application/msedge.exe'),
    process.platform === 'darwin' && '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    process.platform === 'linux' && '/usr/bin/google-chrome',
    process.platform === 'linux' && '/usr/bin/chromium',
    process.platform === 'linux' && '/usr/bin/chromium-browser',
  ].filter(Boolean);
  // PATH (linux / mac)
  for (const nom of ['google-chrome', 'chromium', 'chromium-browser']) {
    for (const dossier of (process.env.PATH || '').split(path.delimiter)) {
      candidats.push(path.join(dossier, nom));
    }
  }
  return candidats.find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } });
}

function preparerCorps() {
  const src = fs.readFileSync(path.join(ROOT, 'playthrough.js'), 'utf8').replace(/\r/g, '');
  const debut = src.indexOf('function cmd(line)');
  const marque = "console.log('\\n====";
  const fin = src.includes(marque) ? src.indexOf(marque) : src.lastIndexOf("console.log('");
  if (debut < 0 || fin < 0) throw new Error('playthrough.js : repère introuvable.');
  let body = src.slice(debut, fin);
  body = body
    .replaceAll("function cmd(line){ G.executeLine(line); }",
      "function cmd(line){ G.executeLine(line.includes(G.tmp.lair||'#')?line:T(line)); }")
    .replaceAll(".startsWith('", ".startsWith(TT+'")
    .replaceAll(".includes('", ".includes(TT+'");
  return body.replace(/(startsWith|includes)\(TT\+('[^']*')\)/g, '$1(T($2))');
}

async function main() {
  const exe = trouverChrome();
  if (!exe) throw new Error('Chrome introuvable. Définissez CHROME_PATH.');
  const body = preparerCorps();

  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gsh-parcours-'));
  const chrome = spawn(exe, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + userDir, 'about:blank',
  ], { stdio: 'ignore' });
  const fini = () => { try { chrome.kill(); } catch (e) {} try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) {} };
  process.on('exit', fini);

  try {
    // Port de débogage choisi par Chrome.
    const portFile = path.join(userDir, 'DevToolsActivePort');
    let port = 0;
    for (let i = 0; i < 150 && !port; i++) {
      if (fs.existsSync(portFile)) {
        const l = fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0];
        if (l) port = Number(l);
      }
      if (!port) await attendre(100);
    }
    if (!port) throw new Error('Chrome ne répond pas (pas de port de débogage).');

    const cibles = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    const page = cibles.find((t) => t.type === 'page');
    if (!page) throw new Error('Aucun onglet Chrome.');

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', () => rej(new Error('Connexion CDP impossible.')), { once: true });
    });
    const err = [];
    let seq = 0;
    const attente = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && attente.has(m.id)) {
        const { res, rej } = attente.get(m.id);
        attente.delete(m.id);
        if (m.error) rej(new Error(m.error.message)); else res(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        err.push((d.exception && d.exception.description) || d.text);
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        err.push(m.params.args.map((a) => (a.value !== undefined ? a.value : a.description)).join(' '));
      }
    });
    const envoyer = (method, params = {}) => new Promise((res, rej) => {
      const id = ++seq;
      attente.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await envoyer('Page.enable');
    await envoyer('Runtime.enable');
    await envoyer('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'index.html')).href });
    for (let i = 0; i < 150; i++) {
      const r = await envoyer('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
      if (r.result && r.result.value === 'complete') break;
      await attendre(100);
    }
    await attendre(200);

    const expr = `(function () {
      const G = window.Game;
      const body = ${JSON.stringify(body)};
      const T = (s) => s.replace(/inventory\\.txt/g, 'inventaire.txt')
        .replace(/gold_coin/g, 'piece_d_or').replace(/GolD_CoiN/g, 'PieCe_D_oR')
        .replace(/[A-Za-z_]+/g, (w) => I18N.obj(w) !== w ? I18N.obj(w) : w.split('_').map((x) => x && I18N.obj(x)).join('_'));
      const garde = MISSIONS.order.filter((i) => !/^(revision|tresorerie)|xeyes/.test(i));
      MISSIONS.order.length = 0;
      MISSIONS.order.push(...garde);
      G.demarrer({ id: 'fr', graine: '7', prenom: 't' });
      const F = {
        home: G.fs.home,
        getNode: (a) => G.fs.getNode(a) || G.fs.getNode(T(a)),
        write: (a, c) => G.fs.write(T(a), c),
        find: (a, o) => G.fs.find(T(a), { name: T(o.name) }),
      };
      const corps = body.replace(/G\\.fs\\./g, 'F.');
      let ok = 0;
      const ko = [];
      const console = { log() {}, error: (m) => ko.push(m) };
      const expectMission = (g, i, l) => {
        if (G.missionIndex === i) ok++;
        else {
          ko.push(l + ' | ' + G.shell.history.slice(-2).join(' ; ') + ' | cwd ' + G.fs.cwd + ' | '
            + document.getElementById('output').textContent.slice(-200));
          throw 'stop';
        }
      };
      const assert = (c, m) => { if (!c) ko.push(m); };
      try { eval(corps); } catch (e) { ko.push(String(e)); }
      const texte = [];
      for (const id of MISSIONS.order) {
        let t = '';
        try { G.tmp.calAnswer; t = G.getGoalText(id); } catch (e) {}
        const m = t.match(/\\$[A-Za-z_]+|Mission goal|Useful commands/g);
        if (m && !/\\$\\$/.test(t)) texte.push(id + ':' + [...new Set(m)]);
      }
      return { ok, ko: ko.slice(0, 6), texte };
    })()`;

    const r = await envoyer('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      err.push((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    } else {
      const out = r.result.value;
      console.log(JSON.stringify(out));
      console.log('Missions réussies : ' + out.ok);
      if (out.ko.length) console.log('Échecs : ' + out.ko.join(' | '));
    }
    if (err.length) console.log('Erreurs page :', err.slice(0, 3));
    const echec = err.length > 0 || !r.result || !r.result.value || r.result.value.ko.length > 0;
    ws.close();
    fini();
    process.exitCode = echec ? 1 : 0;
  } catch (e) {
    console.error('ERREUR : ' + e.message);
    fini();
    process.exitCode = 1;
  }
}

main();
