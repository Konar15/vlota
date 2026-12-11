// Klipy "instant replay": gdy gra działa, ukryte okno nagrywa ją w pętli (krótkie segmenty), a skrót klawiszowy skleja ostatnie N sekund w plik.
const { BrowserWindow, desktopCapturer, globalShortcut, Notification, shell, app, screen, ipcMain } = require('electron');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
let ffmpeg = null;
try { ffmpeg = require('ffmpeg-static'); if (ffmpeg) ffmpeg = ffmpeg.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep); } catch { /* brak ffmpeg-static */ }

const KEEP_MS = 65000;
const KEY = /^((Ctrl|Alt|Shift)\+){0,3}(F([1-9]|1\d|2[0-4])|[A-Z0-9]|Insert|Home|End|PageUp|PageDown|Delete)$/;
let cfg = { enabled: false, seconds: 30, key: 'F8', res: 720, audio: true, mic: true, tray: true, source: 'screen' };
let emit = () => {}, gameOn = false, win = null, ready = false, segs = [], seq = 0, saving = false, pollT = 0, waiter = null, mime = '', regKey = '';
const tmp = () => path.join(app.getPath('temp'), 'vlota-clips');
const outDir = () => path.join(app.getPath('videos'), 'VLOTA Clips');

function clean(c = {}) {
  const k = String(c.key || ''), last = k.split('+').pop();
  const ok = KEY.test(k) && (/^F\d/.test(last) || k.includes('+') || /^(Insert|Home|End|PageUp|PageDown|Delete)$/.test(last)); // gołe litery i cyfry przeszkadzałyby w pisaniu
  return { enabled: !!c.enabled, seconds: [15, 30, 60].includes(+c.seconds) ? +c.seconds : 30, key: ok ? k : 'F8', res: +c.res === 1080 ? 1080 : 720, audio: c.audio !== false, mic: c.mic !== false, tray: c.tray !== false, source: c.source === 'screen' ? 'screen' : 'window' };
}
async function findSource() {
  const type = cfg.source === 'screen' ? 'screen' : 'window';
  const list = await desktopCapturer.getSources({ types: [type], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false });
  if (type === 'screen') return list.find(s => s.display_id === String(screen.getPrimaryDisplay().id)) || list[0] || null;
  return list.find(s => /^Minecraft\*?\s+\d/i.test(s.name) && !/chrome|firefox|edge|opera|brave|wiki/i.test(s.name)) || null;
}
function poll() {
  clearTimeout(pollT);
  if (!gameOn || !cfg.enabled || win) return;
  findSource().then(src => { if (!gameOn || win) return; if (src) launch(src); else pollT = setTimeout(poll, 3000); }).catch(() => { pollT = setTimeout(poll, 5000); });
}
function launch(src) {
  fs.rmSync(tmp(), { recursive: true, force: true }); fs.mkdirSync(tmp(), { recursive: true }); segs = [];
  const w = new BrowserWindow({ show: false, width: 320, height: 240, webPreferences: { preload: path.join(__dirname, '..', 'src', 'recorder-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  win = w; ready = false;
  w.loadFile(path.join(__dirname, '..', 'src', 'recorder.html'));
  const [W, H] = cfg.res === 1080 ? [1920, 1080] : [1280, 720];
  w.webContents.once('did-finish-load', () => w.webContents.send('rec:start', { sourceId: src.id, audio: cfg.audio, mic: cfg.mic, w: W, h: H, bps: cfg.res === 1080 ? 8e6 : 4e6 }));
  w.on('closed', () => { if (win === w) { win = null; ready = false; } });
}
function destroyRecorder() { clearTimeout(pollT); if (win) { const w = win; win = null; ready = false; w.destroy(); } }

const trim = () => {
  if (saving) return; let total = segs.reduce((a, s) => a + s.ms, 0);
  while (segs.length > 1 && total - segs[0].ms >= KEEP_MS) { const s = segs.shift(); total -= s.ms; fs.unlink(path.join(tmp(), s.file), () => {}); }
};
const run = args => new Promise(res => { let err = ''; const p = spawn(ffmpeg, args, { cwd: tmp(), windowsHide: true }); p.stderr.on('data', d => { err = (err + d).slice(-600); }); p.on('error', e => res({ code: -1, err: String(e.message) })); p.on('close', code => res({ code, err })); });
const stamp = () => new Date().toISOString().replace('T', '_').replace(/:/g, '-').slice(0, 19);

async function save() {
  if (saving) return;
  if (!win || !ready) return fail('Klipowanie jeszcze nie działa. Czekam na okno gry lub nagrywanie jest wyłączone.');
  if (!ffmpeg) return fail('Brak ffmpeg. Uruchom w folderze launchera: npm install');
  saving = true;
  try {
    const id = Date.now();
    await new Promise(res => { waiter = { id, done: res }; win.webContents.send('rec:rotate', id); setTimeout(res, 3000); }); // domknij bieżący segment
    waiter = null;
    const want = cfg.seconds * 1000; const pick = []; let total = 0;
    for (let i = segs.length - 1; i >= 0 && total < want; i--) { pick.unshift(segs[i]); total += segs[i].ms; }
    if (!pick.length) throw new Error('Brak nagranego materiału. Spróbuj za kilka sekund.');
    fs.writeFileSync(path.join(tmp(), 'list.txt'), ['ffconcat version 1.0', ...pick.flatMap(s => [`file '${s.file}'`, `duration ${(s.ms / 1000).toFixed(3)}`])].join('\n'));
    fs.mkdirSync(outDir(), { recursive: true });
    const h264 = /h264/i.test(mime), base = `Clip_${stamp()}_${cfg.seconds}s`;
    let out = path.join(outDir(), base + (h264 ? '.mp4' : '.webm'));
    const inp = ['-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt'];
    let r = await run(h264 ? [...inp, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out] : [...inp, '-c', 'copy', out]);
    if (r.code !== 0) { // plan B: pełne kodowanie do mp4
      out = path.join(outDir(), base + '.mp4');
      r = await run([...inp, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]);
    }
    if (r.code !== 0) throw new Error('Nie udało się złożyć klipu (ffmpeg): ' + r.err.split('\n').filter(Boolean).pop());
    const secs = Math.round(total / 1000);
    emit({ type: 'saved', file: out, seconds: secs });
    try { const n = new Notification({ title: 'VLOTA: klip zapisany', body: `Ostatnie ${secs} s zapisane w folderze VLOTA Clips.` }); n.on('click', () => shell.showItemInFolder(out)); n.show(); } catch { /* brak powiadomień */ }
  } catch (e) { fail(String(e.message || e)); } finally { saving = false; waiter = null; trim(); }
}
function fail(error) {
  emit({ type: 'error', error });
  try { new Notification({ title: 'VLOTA: klip', body: error }).show(); } catch { /* ignoruj */ }
}

ipcMain.on('rec:segment', (e, d) => {
  if (!win || e.sender !== win.webContents) return;
  mime = String(d.mime || mime); const buf = Buffer.from(d.buf || []);
  if (buf.length && d.ms > 300) { const file = `seg-${++seq}.webm`; try { fs.writeFileSync(path.join(tmp(), file), buf); segs.push({ file, ms: d.ms }); } catch (err) { emit({ type: 'error', error: 'Nie można zapisać bufora klipów: ' + err.message }); } }
  if (waiter && d.flushId === waiter.id) waiter.done();
  trim();
});
ipcMain.on('rec:ready', (e, m) => { if (!win || e.sender !== win.webContents) return; ready = true; mime = String(m || ''); emit({ type: 'recording', key: cfg.key, seconds: cfg.seconds }); });
ipcMain.on('rec:note', (e, t) => { if (win && e.sender === win.webContents) emit({ type: 'note', text: String(t).slice(0, 200) }); });
ipcMain.on('rec:fail', (e, m) => { if (!win || e.sender !== win.webContents) return; destroyRecorder(); emit({ type: 'error', error: 'Nagrywanie nie wystartowało: ' + String(m).slice(0, 200) }); pollT = setTimeout(poll, 15000); });
ipcMain.on('rec:ended', e => { if (!win || e.sender !== win.webContents) return; destroyRecorder(); pollT = setTimeout(poll, 3000); }); // okno gry zniknęło

function bind() {
  unbind(); if (!gameOn || !cfg.enabled) return;
  try { if (globalShortcut.register(cfg.key, save)) regKey = cfg.key; else emit({ type: 'error', error: `Skrót ${cfg.key} jest zajęty. Wybierz inny w Settings.` }); }
  catch { emit({ type: 'error', error: 'Nieprawidłowy skrót klipowania.' }); }
}
function unbind() { if (regKey) { globalShortcut.unregister(regKey); regKey = ''; } }

function config(c) {
  const prev = cfg; cfg = clean(c); if (!gameOn) return;
  if (['enabled', 'res', 'audio', 'mic', 'source'].some(k => prev[k] !== cfg[k])) { destroyRecorder(); if (cfg.enabled) poll(); }
  bind();
}
const start = () => { gameOn = true; bind(); poll(); };
let idleCb = () => {};
function stop() { const was = gameOn; gameOn = false; unbind(); destroyRecorder(); segs = []; fs.rm(tmp(), { recursive: true, force: true }, () => {}); if (was) idleCb(); }
module.exports = { init: fn => { emit = fn; }, onIdle: fn => { idleCb = fn; }, keepAlive: () => gameOn && cfg.enabled && cfg.tray, saveNow: save, status: () => ({ on: gameOn && cfg.enabled, key: cfg.key }), config, start, stop, openFolder: () => { fs.mkdirSync(outDir(), { recursive: true }); shell.openPath(outDir()); } };

// ---- Lista zapisanych klipów z miniaturkami (ffmpeg robi klatkę, wynik jest w cache)
const VIDEO = /\.(mp4|webm)$/i;
const thumbDir = () => path.join(app.getPath('userData'), 'clip-thumbs');
const safe = n => { const b = path.basename(String(n || '')); return VIDEO.test(b) ? b : null; };
const thumbFile = n => path.join(thumbDir(), n + '.jpg');
const toUrl = f => { try { return 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'); } catch { return null; } };
function list() {
  try {
    return fs.readdirSync(outDir()).filter(n => VIDEO.test(n)).map(n => {
      const st = fs.statSync(path.join(outDir(), n)), m = /_(\d+)s\.\w+$/.exec(n);
      return { name: n, size: st.size, mtime: st.mtimeMs, seconds: m ? +m[1] : 0, thumb: toUrl(thumbFile(n)) };
    }).sort((a, b) => b.mtime - a.mtime).slice(0, 60);
  } catch { return []; }
}
const grab = (src, out, ss) => new Promise(res => {
  const p = spawn(ffmpeg, ['-y', '-ss', ss, '-i', src, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', out], { windowsHide: true });
  p.on('error', () => res(false)); p.on('close', c => res(c === 0 && fs.existsSync(out)));
});
let thumbQ = Promise.resolve();
const thumb = name => (thumbQ = thumbQ.then(async () => {
  const n = safe(name); if (!n || !ffmpeg) return null;
  const src = path.join(outDir(), n), out = thumbFile(n); if (!fs.existsSync(src)) return null;
  fs.mkdirSync(thumbDir(), { recursive: true });
  if (!fs.existsSync(out) && !(await grab(src, out, '1'))) await grab(src, out, '0');
  return toUrl(out);
}).catch(() => null));
const openClip = n => { n = safe(n); if (n) shell.openPath(path.join(outDir(), n)); };
const reveal = n => { n = safe(n); if (n) shell.showItemInFolder(path.join(outDir(), n)); };
async function remove(name) {
  const n = safe(name); if (!n) return false; const f = path.join(outDir(), n);
  try { await shell.trashItem(f); } catch { try { fs.rmSync(f, { force: true }); } catch { return false; } } // kosz, a gdy się nie da - usunięcie
  fs.rmSync(thumbFile(n), { force: true }); return true;
}
Object.assign(module.exports, { list, thumb, open: openClip, reveal, remove });
