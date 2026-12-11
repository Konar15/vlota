// Instalacja modów z Modrinth do folderu mods profilu (z wymaganymi zależnościami i weryfikacją sha1).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const game = require('./game');
const API = 'https://api.modrinth.com/v2', CDN = 'https://cdn.modrinth.com/', UA = { 'User-Agent': 'vlota-launcher/0.3.0' };
const safeId = s => String(s || 'default').replace(/[^\w-]/g, '').slice(0, 40) || 'default';
const modsDir = id => { const d = path.join(game.root(), 'profiles', safeId(id), 'mods'); fs.mkdirSync(d, { recursive: true }); return d; };
async function api(p) { const r = await fetch(API + p, { headers: UA }); if (!r.ok) throw new Error('Modrinth: błąd ' + r.status); return r.json(); }

async function pickVersion(project, mc, loader) {
  const q = new URLSearchParams({ loaders: JSON.stringify([loader]), game_versions: JSON.stringify([mc]) });
  const vs = await api(`/project/${encodeURIComponent(project)}/version?${q}`);
  return vs.find(v => v.version_type === 'release') || vs[0] || null;
}
async function download(file, dir) {
  const name = path.basename(String(file.filename));
  if (!String(file.url).startsWith(CDN)) throw new Error('Nieprawidłowy adres pliku moda.');
  if (!/^[\w.+\-() ]+\.jar$/.test(name)) throw new Error('Nieprawidłowa nazwa pliku moda.');
  const r = await fetch(file.url, { headers: UA }); if (!r.ok) throw new Error('Nie udało się pobrać moda (HTTP ' + r.status + ')');
  const buf = Buffer.from(await r.arrayBuffer());
  if (file.hashes?.sha1 && crypto.createHash('sha1').update(buf).digest('hex') !== file.hashes.sha1) throw new Error('Pobrany plik jest uszkodzony (zła suma kontrolna).');
  fs.writeFileSync(path.join(dir, name), buf); return name;
}
async function install({ profileId, projectId, mc, loader }, ctx = { seen: new Set(), items: [], warnings: [] }, top = true) {
  if (!['fabric', 'quilt'].includes(loader)) throw new Error('Ustaw w profilu loader Fabric lub Quilt.');
  if (!/^[\w-]+$/.test(projectId || '') || !/^[\w.\-]+$/.test(mc || '')) throw new Error('Nieprawidłowe dane moda.');
  const proj = await api('/project/' + encodeURIComponent(projectId)); // slug lub id -> prawdziwe id
  if (ctx.seen.has(proj.id)) return ctx; ctx.seen.add(proj.id);
  const v = await pickVersion(proj.id, mc, loader);
  if (!v) throw new Error(`Brak wersji tego moda dla ${loader} ${mc}.`);
  const file = v.files.find(f => f.primary) || v.files[0];
  const name = await download(file, modsDir(profileId));
  ctx.items.push({ id: proj.id, title: proj.title, author: '', description: proj.description || '', slug: proj.slug, icon: (proj.icon_url || '').startsWith(CDN) ? proj.icon_url : '', downloads: proj.downloads || 0, file: name, versionId: v.id, enabled: true });
  for (const d of v.dependencies || []) {
    if (d.dependency_type !== 'required' || !d.project_id) continue;
    try { await install({ profileId, projectId: d.project_id, mc, loader }, ctx, false); }
    catch (e) { ctx.warnings.push(`Zależność ${d.project_id}: ${e.message}`); }
  }
  return ctx;
}
const jarName = f => { const n = path.basename(String(f)); if (!/^[\w.+\-() ]+\.jar$/.test(n)) throw new Error('Nieprawidłowa nazwa pliku moda.'); return n; };
function remove({ profileId, file }) {
  const d = modsDir(profileId), n = jarName(file);
  fs.rmSync(path.join(d, n), { force: true }); fs.rmSync(path.join(d, n + '.disabled'), { force: true }); return true;
}
// Wyłączony mod = plik .jar.disabled (Minecraft i loadery go ignorują)
function setEnabled({ profileId, file, enabled }) {
  const d = modsDir(profileId), n = jarName(file), on = path.join(d, n), off = on + '.disabled';
  if (enabled) { if (fs.existsSync(off)) fs.renameSync(off, on); } else if (fs.existsSync(on)) fs.renameSync(on, off);
  return true;
}
async function checkUpdates({ profiles = [] }) {
  const jobs = [], out = [];
  for (const p of profiles.slice(0, 20)) {
    if (!['fabric', 'quilt'].includes(p.loader) || !/^[\w.\-]+$/.test(p.version || '')) continue;
    for (const m of (p.mods || []).slice(0, 200)) if (/^[\w-]+$/.test(m.id || '') && m.versionId) jobs.push({ p, m });
  }
  for (let i = 0; i < jobs.length; i += 6) {
    await Promise.all(jobs.slice(i, i + 6).map(async ({ p, m }) => {
      try { const v = await pickVersion(m.id, p.version, p.loader); if (v && v.id !== m.versionId) out.push({ profileId: String(p.id), modId: m.id, title: String(m.title || ''), latestId: v.id, latest: v.version_number }); } catch { /* pojedynczy błąd nie przerywa sprawdzania */ }
    }));
  }
  return out;
}
async function update(o) {
  const skip = new Set((o.installed || []).map(String).filter(x => x !== o.projectId));
  const ctx = { seen: skip, items: [], warnings: [] };
  await install(o, ctx);
  const main = ctx.items.find(i => i.id === o.projectId);
  if (main && o.oldFile && jarName(o.oldFile) !== main.file) remove({ profileId: o.profileId, file: o.oldFile });
  if (main && o.enabled === false) { setEnabled({ profileId: o.profileId, file: main.file, enabled: false }); main.enabled = false; }
  return { items: ctx.items, warnings: ctx.warnings };
}
// Sprawdza, które mody z gotowej paczki istnieją na Modrinth dla danej wersji gry i loadera.
async function resolve({ entries = [], mc, loader }) {
  if (!['fabric', 'quilt'].includes(loader) || !/^[\w.\-]+$/.test(mc || '')) throw new Error('Wybierz loader Fabric lub Quilt w profilu.');
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, ''), list = entries.slice(0, 60), out = [];
  for (let i = 0; i < list.length; i += 6) {
    out.push(...await Promise.all(list.slice(i, i + 6).map(async e => {
      let proj = null, fuzzy = false;
      if (/^[\w-]+$/.test(e.slug || '')) { try { proj = await api('/project/' + e.slug); } catch { /* spróbujemy wyszukiwania */ } }
      if (!proj && e.q) {
        try {
          const facets = JSON.stringify([['project_type:mod'], [`versions:${mc}`], [`categories:${loader}`]]);
          const r = await api(`/search?query=${encodeURIComponent(String(e.q).slice(0, 60))}&facets=${encodeURIComponent(facets)}&limit=5`);
          const hit = r.hits.find(h => norm(h.title).includes(norm(e.q)) || norm(e.q).includes(norm(h.title)));
          if (hit) { proj = await api('/project/' + hit.project_id); fuzzy = true; }
        } catch { /* brak dopasowania */ }
      }
      if (!proj || proj.project_type !== 'mod') return { ok: false };
      let v = null; try { v = await pickVersion(proj.id, mc, loader); } catch { /* niedostępny */ }
      return { ok: true, id: proj.id, slug: proj.slug, title: proj.title, description: proj.description || '', icon: (proj.icon_url || '').startsWith(CDN) ? proj.icon_url : '', downloads: proj.downloads || 0, available: !!v, fuzzy };
    })));
  }
  return out;
}
module.exports = {
  resolve,
  install: async o => { const c = await install(o, { seen: new Set((o.skip || []).map(String).slice(0, 500)), items: [], warnings: [] }); return { items: c.items, warnings: c.warnings }; },
  remove, setEnabled, checkUpdates, update
};
