// Discord Rich Presence (lokalne IPC z aplikacją Discord – bez dodatkowych pakietów).
// Jeśli Discord nie jest włączony, nic się nie dzieje.
const net = require('net');
const CLIENT_ID = '1580991099823067352';
const LARGE_IMAGE = 'vlota'; // nazwa grafiki wgranej w Discord Developer Portal → Rich Presence → Art Assets
let sock = null, ready = false, buf = Buffer.alloc(0), nonce = 0, pending = null, retry = null, enabled = true, startedAt = Date.now();

const pipePath = i => process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${i}`
  : `${process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp'}/discord-ipc-${i}`;

function frame(op, data) {
  const json = Buffer.from(JSON.stringify(data));
  const h = Buffer.alloc(8); h.writeInt32LE(op, 0); h.writeInt32LE(json.length, 4);
  return Buffer.concat([h, json]);
}
function send(op, data) { try { sock?.write(frame(op, data)); } catch { /* ignoruj */ } }

function onData(chunk) {
  buf = Buffer.concat([buf, chunk]);
  while (buf.length >= 8) {
    const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
    if (buf.length < 8 + len) return;
    let msg = {}; try { msg = JSON.parse(buf.slice(8, 8 + len).toString()); } catch { /* ignoruj */ }
    buf = buf.slice(8 + len);
    if (op === 1 && msg.evt === 'READY') { ready = true; flush(); }
    if (op === 2) cleanup();                  // Discord zamknął połączenie
    if (op === 3) send(4, msg);               // ping → pong
  }
}
function cleanup() { ready = false; try { sock?.destroy(); } catch { /* ignoruj */ } sock = null; buf = Buffer.alloc(0); schedule(); }
function schedule() { if (!enabled || retry) return; retry = setTimeout(() => { retry = null; connect(); }, 15000); }

function tryPipe(i) {
  if (i > 9) return schedule();
  const s = net.createConnection(pipePath(i));
  let ok = false;
  s.once('connect', () => { ok = true; sock = s; s.on('data', onData); s.on('close', () => { if (sock === s) cleanup(); }); send(0, { v: 1, client_id: CLIENT_ID }); });
  s.once('error', () => { if (!ok) tryPipe(i + 1); });
}
function connect() { if (!enabled || sock) return; tryPipe(0); }

function flush() {
  if (!ready || !pending) return;
  send(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: pending === 'clear' ? null : pending }, nonce: String(++nonce) });
}
function set(activity) { pending = activity; flush(); }

const base = () => ({ assets: { large_image: LARGE_IMAGE, large_text: 'VLOTA – launcher Minecrafta' }, instance: false });
const launcher = () => set({ ...base(), details: 'W launcherze', state: 'Wybiera wersję gry', timestamps: { start: startedAt } });
const playing = (ver, loader) => set({ ...base(), details: 'Gra w Minecrafta ' + ver,
  state: loader && loader !== 'vanilla' ? 'Loader: ' + loader[0].toUpperCase() + loader.slice(1) : 'Vanilla', timestamps: { start: Date.now() } });

function start() { enabled = true; connect(); launcher(); }
function stop() { enabled = false; clearTimeout(retry); retry = null; if (ready) send(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: null }, nonce: String(++nonce) }); setTimeout(() => { try { sock?.destroy(); } catch { /* ignoruj */ } sock = null; ready = false; }, 150); }
function setEnabled(on) { if (on && !enabled) start(); else if (!on && enabled) stop(); }
module.exports = { start, stop, setEnabled, launcher, playing, _frame: frame };
