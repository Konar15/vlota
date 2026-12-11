// Lista wersji Mojang oraz uruchamianie gry (pobieranie plików obsługuje minecraft-launcher-core).
const { Client } = require('minecraft-launcher-core');
const { app } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');
const discord = require('./discord'), badge = require('./badge'), auth = require('./auth'), clips = require('./clips'), { ensureLoader } = require('./loader');
let manifest = null, running = null;

const root = () => { const p = path.join(app.getPath('userData'), 'game'); fs.mkdirSync(p, { recursive: true }); return p; };
async function versions() {
  if (!manifest) {
    const r = await fetch('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json');
    if (!r.ok) throw new Error('Nie udało się pobrać listy wersji (HTTP ' + r.status + ')');
    manifest = await r.json();
  }
  const base = root();
  return manifest.versions.map(v => ({ id: v.id, type: v.type, date: v.releaseTime.slice(0, 10), installed: fs.existsSync(path.join(base, 'versions', v.id, v.id + '.json')) }));
}
async function launch(o, send) {
  if (running) throw new Error('Gra jest już uruchomiona.');
  const p = o.profile || {};
  const ver = String(p.version || ''); if (!/^[\w.\-]+$/.test(ver)) throw new Error('Nieprawidłowa wersja gry.');
  const id = String(p.id || 'default').replace(/[^\w-]/g, '').slice(0, 40) || 'default';
  const mem = Math.min(32768, Math.max(1024, parseInt(p.memory) || 4096));
  const type = ['release', 'snapshot', 'old_beta', 'old_alpha'].includes(p.type) ? p.type : 'release';
  const jvm = String(p.jvm || '').split(/\s+/).filter(a => /^-[\w.:=+\-/]+$/.test(a)).slice(0, 20);
  const javaPath = String(o.javaPath || '').trim() || 'java';

  send('game:status', { state: 'auth' });
  const acc = await auth.session(o.accountId);
  await new Promise((res, rej) => execFile(javaPath, ['-version'], e => e ? rej(new Error('Nie znaleziono Javy. Zainstaluj Javę 21 (adoptium.net) lub wskaż java.exe w Settings.')) : res()));

  if (p.loader && !['vanilla', 'fabric', 'quilt'].includes(p.loader)) throw new Error('Ten loader nie jest jeszcze obsługiwany (dostępne: Fabric, Quilt).');
  let custom = null;
  if (p.loader === 'fabric' || p.loader === 'quilt') { send('game:status', { state: 'loader', task: p.loader }); custom = await ensureLoader(root(), ver, p.loader); }
  const dir = path.join(root(), 'profiles', id); fs.mkdirSync(dir, { recursive: true });
  badge.prepare({ dir, ver, loader: p.loader, enabled: o.badge !== false, api: o.badgeApi, uuid: acc.uuid });
  const l = new Client(); let last = 0;
  const tick = d => { const n = Date.now(); if (n - last > 120) { last = n; send('game:status', d); } };
  l.on('progress', e => tick({ state: 'download', task: e.type, pct: e.total ? Math.round(e.task / e.total * 100) : 0 }));
  l.on('download-status', e => tick({ state: 'download', task: e.type, pct: e.total ? Math.round(e.current / e.total * 100) : 0 }));
  l.on('debug', d => send('game:log', String(d).slice(0, 400)));
  l.on('data', d => send('game:log', String(d).trimEnd().slice(0, 600)));
  l.on('close', code => { running = null; discord.launcher(); badge.stop(); clips.stop(); send('game:status', code ? { state: 'error', error: `Gra zamknęła się z kodem ${code}. Sprawdź konsolę.` } : { state: 'idle' }); });

  const proc = await l.launch({
    authorization: { access_token: acc.token, client_token: acc.uuid, uuid: acc.uuid, name: acc.name, user_properties: '{}', meta: { type: acc.offline ? 'mojang' : 'msa', demo: false } },
    root: root(), javaPath, version: { number: ver, type, ...(custom ? { custom } : {}) },
    memory: { max: mem + 'M', min: '512M' }, overrides: { gameDirectory: dir }, customArgs: [...jvm, ...badge.jvmArgs(o, p.loader)]
  });
  if (!proc) throw new Error('Nie udało się uruchomić gry. Sprawdź konsolę.');
  running = proc; discord.playing(ver, p.loader); clips.start(); send('game:status', { state: 'running' });
}
const stop = () => running?.kill();
module.exports = { versions, launch, stop, root };
