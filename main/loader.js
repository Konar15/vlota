// Instalacja loaderów Fabric / Quilt: pobiera profil wersji i biblioteki, przygotowuje je dla minecraft-launcher-core.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const META = { fabric: 'https://meta.fabricmc.net/v2', quilt: 'https://meta.quiltmc.org/v3' };
const mavenPath = n => { const [g, a, v, c] = n.split(':'); return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}${c ? '-' + c : ''}.jar`; };
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(`Błąd pobierania loadera (HTTP ${r.status})`); return r; }

async function ensureLoader(root, mc, loader) {
  const base = `${META[loader]}/versions/loader/${encodeURIComponent(mc)}`;
  const list = await (await get(base)).json();
  if (!Array.isArray(list) || !list.length) throw new Error(`${loader} nie wspiera Minecrafta ${mc}.`);
  const lv = (list.find(x => x.loader.stable !== false) || list[0]).loader.version;
  const json = await (await get(`${base}/${encodeURIComponent(lv)}/profile/json`)).json();
  const dir = path.join(root, 'versions', json.id), file = path.join(dir, json.id + '.json');
  if (fs.existsSync(file)) return json.id;
  for (const lib of json.libraries) {
    if (lib.downloads) continue;
    const rel = mavenPath(lib.name), dest = path.join(root, 'libraries', rel), repo = lib.url || 'https://repo1.maven.org/maven2/';
    if (!repo.startsWith('https://')) throw new Error('Niebezpieczny adres biblioteki loadera');
    if (!fs.existsSync(dest)) { const data = Buffer.from(await (await get(repo + rel)).arrayBuffer()); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, data); }
    const buf = fs.readFileSync(dest);
    lib.downloads = { artifact: { path: rel, url: repo + rel, sha1: crypto.createHash('sha1').update(buf).digest('hex'), size: buf.length } };
    delete lib.url;
  }
  delete json.arguments; // argumenty gry zostają z wersji bazowej
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(json));
  return json.id;
}
module.exports = { ensureLoader };
