// Odznaka VLOTA: launcher tylko dokłada do profilu mod; mod sam zgłasza nick serwerowi i rysuje "V" przy nickach.
const fs = require('fs'), path = require('path'), { app } = require('electron');
const validApi = u => typeof u === 'string' && /^https?:\/\/[^\s]+$/.test(u) && u.length < 200;
const modLoader = l => ['fabric', 'quilt'].includes(l);
// Mod jest budowany osobno (folder mod/vlota-badge) i trafia do assets/mod jako vlota-badge-mc<wersja>.jar
function bundled(ver) {
  for (const d of [path.join(process.resourcesPath || '', 'mod'), path.join(app.getAppPath(), 'assets', 'mod')]) {
    try { const f = fs.readdirSync(d).find(n => n.startsWith(`vlota-badge-mc${ver}`) && n.endsWith('.jar')); if (f) return path.join(d, f); } catch { /* brak folderu */ }
  }
  return null;
}
function stop() {}
function prepare({ dir, ver, loader, enabled }) {
  const mods = path.join(dir, 'mods'); fs.mkdirSync(mods, { recursive: true });
  for (const n of fs.readdirSync(mods)) if (n.startsWith('vlota-badge-mc') && n.endsWith('.jar')) fs.rmSync(path.join(mods, n), { force: true });
  if (enabled && modLoader(loader)) { const src = bundled(ver); if (src) fs.copyFileSync(src, path.join(mods, path.basename(src))); }
}
const jvmArgs = (o, loader) => o.badge !== false && validApi(o.badgeApi) && modLoader(loader) ? ['-Dvlota.api=' + o.badgeApi.replace(/\/$/, '')] : [];
module.exports = { prepare, stop, jvmArgs };
