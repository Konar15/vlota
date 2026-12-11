// Panel "Gotowe paczki" po prawej stronie zakładki Mods.
import { get, set } from '../state.js';
import { esc, toast } from '../components/ui.js';
import { presets } from '../data/presets.js';

const st = { open: null, data: new Map(), sel: new Map(), loading: new Set(), busy: false, prog: '' };
let el = null, api = null;
const okLoader = p => ['fabric', 'quilt'].includes(p.loader);
const key = (pr, p) => `${pr.id}|${p.version}|${p.loader}`;
const usable = r => r.ok && r.available;
const byId = id => presets.find(x => x.id === id);
const thumb = r => r.icon ? `<img class="mod-icon" src="${esc(r.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="mod-icon ph">${esc((r.title || r.name || '?')[0])}</div>`;

function row(pr, p, r, i, sel) {
  const have = (p.mods || []).find(m => m.id === r.id);
  let ctl, sub;
  if (!usable(r)) { ctl = '<span class="na-dot">✕</span>'; sub = r.ok ? `niedostępny dla ${p.version}` : 'nie znaleziono na Modrinth'; }
  else if (have) { const on = have.enabled !== false; ctl = `<button class="switch ${on ? 'on' : ''}" data-modtoggle="${esc(r.id)}" role="switch" aria-checked="${on}" aria-label="Włącz lub wyłącz mod"></button>`; sub = on ? 'zainstalowany' : 'zainstalowany · wyłączony'; }
  else { ctl = `<input type="checkbox" class="chk" data-pre-chk="${pr.id}|${i}" ${sel.has(i) ? 'checked' : ''} aria-label="Zainstaluj">`; sub = r.note || r.description; }
  return `<div class="prow ${usable(r) ? '' : 'na'} ${have && have.enabled === false ? 'off' : ''}">${ctl}${thumb(r)}<div class="prow-info"><b>${esc(r.ok ? r.title : r.name)}${r.fuzzy ? ' <span class="chip">dopasowano</span>' : ''}</b><small class="muted">${esc(sub || '')}</small></div></div>`;
}
function body(pr, p) {
  const k = key(pr, p), rows = st.data.get(k);
  if (!rows) return '<div class="card skel" style="height:34px;margin:6px 0"></div>'.repeat(4);
  const sel = st.sel.get(k) || new Set();
  return `${rows.map((r, i) => row(pr, p, r, i, sel)).join('')}<div class="preset-actions">
    <button class="btn sm primary" data-pre-go="${pr.id}" ${sel.size && !st.busy ? '' : 'disabled'}>${st.busy ? st.prog : `Zainstaluj zaznaczone (${sel.size})`}</button>
    <button class="btn sm" data-pre-all="${pr.id}">Wszystkie</button><button class="btn sm" data-pre-none="${pr.id}">Żadne</button><button class="btn sm" data-pre-save="${pr.id}">Zapisz jako paczkę</button></div>`;
}
export function paint() {
  if (!el?.isConnected) return;
  const p = api.prof(), top = el.scrollTop, open = st.open;
  el.innerHTML = `<h2 class="aside-title">Gotowe paczki</h2><p class="muted aside-sub">Sprawdzone zestawy dla profilu „${esc(p.name)}" (${esc(p.version)}). Odznacz mody, których nie chcesz.</p>
  ${okLoader(p) ? '' : '<div class="notice glass"><span>Instalacja paczek wymaga loadera Fabric lub Quilt.</span><button class="btn sm primary" data-pre-fabric>Ustaw Fabric w tym profilu</button></div>'}
  ${presets.map(pr => `<section class="preset glass ${open === pr.id ? 'open' : ''}"><div class="preset-head" data-pre-toggle="${pr.id}"><span class="preset-ico">${pr.icon}</span><div><h3>${esc(pr.name)}</h3><span class="muted">${pr.mods.length} modów</span></div><span class="chev">▾</span></div>
    <p class="muted preset-desc">${esc(pr.desc)}</p>${open === pr.id && okLoader(p) ? body(pr, p) : ''}</section>`).join('')}`;
  el.scrollTop = top;
}
async function load(pr, p) {
  const k = key(pr, p); if (st.data.has(k) || st.loading.has(k)) return;
  st.loading.add(k);
  const r = await window.modrinth.resolve({ entries: pr.mods.map(m => ({ slug: m.slug, q: m.q })), mc: p.version, loader: p.loader });
  st.loading.delete(k);
  if (!r.ok) { toast(r.error); return; }
  const rows = r.data.map((x, i) => ({ ...x, note: pr.mods[i].note || '', name: pr.mods[i].q }));
  st.data.set(k, rows);
  st.sel.set(k, new Set(rows.map((x, i) => usable(x) && !x.fuzzy && !(p.mods || []).some(m => m.id === x.id) ? i : -1).filter(i => i >= 0)));
  paint();
}
function selectAll(pr, on) {
  const p = api.prof(), k = key(pr, p), rows = st.data.get(k); if (!rows) return;
  st.sel.set(k, new Set(on ? rows.map((r, i) => usable(r) && !(p.mods || []).some(m => m.id === r.id) ? i : -1).filter(i => i >= 0) : []));
  paint();
}
async function installSelected(pr) {
  const p = api.prof(), k = key(pr, p), rows = st.data.get(k), idx = [...(st.sel.get(k) || [])].sort((a, b) => a - b);
  if (!rows || !idx.length || st.busy) return;
  st.busy = true; let done = 0;
  for (const i of idx) { st.prog = `Instaluję ${done + 1}/${idx.length}…`; paint(); if (await api.installMod({ id: rows[i].id, title: rows[i].title })) done++; }
  st.busy = false; st.sel.get(k)?.clear(); toast(`Zainstalowano ${done} z ${idx.length} modów`); paint();
}
function saveAsPack(pr) {
  const p = api.prof(), k = key(pr, p), rows = st.data.get(k); if (!rows) return toast('Poczekaj na wczytanie listy modów');
  const sel = st.sel.get(k) || new Set();
  const mods = rows.filter((r, i) => usable(r) && (sel.has(i) || (p.mods || []).some(m => m.id === r.id)))
    .map(r => ({ id: r.id, slug: r.slug, title: r.title, author: '', description: r.description, icon: r.icon, downloads: r.downloads }));
  if (!mods.length) return toast('Zaznacz przynajmniej jeden mod');
  api.savePack(`${pr.name} (moja)`, mods);
}
function onClick(e) {
  const q = s => e.target.closest(s), p = api.prof(); let b;
  if (q('[data-pre-fabric]')) { set({ profiles: get().profiles.map(x => x.id === p.id ? { ...x, loader: 'fabric' } : x) }); toast('Ustawiono loader Fabric'); return api.refresh(); }
  if ((b = q('[data-pre-toggle]'))) { const id = b.dataset.preToggle; st.open = st.open === id ? null : id; paint(); if (st.open && okLoader(p)) load(byId(id), p); return; }
  if ((b = q('[data-pre-go]'))) return installSelected(byId(b.dataset.preGo));
  if ((b = q('[data-pre-all]'))) return selectAll(byId(b.dataset.preAll), true);
  if ((b = q('[data-pre-none]'))) return selectAll(byId(b.dataset.preNone), false);
  if ((b = q('[data-pre-save]'))) return saveAsPack(byId(b.dataset.preSave));
  if (e.target.matches('[data-pre-chk]')) {
    const [id, i] = e.target.dataset.preChk.split('|'), s = st.sel.get(key(byId(id), p)); if (!s) return;
    e.target.checked ? s.add(+i) : s.delete(+i);
    const go = el.querySelector(`[data-pre-go="${id}"]`); if (go && !st.busy) { go.textContent = `Zainstaluj zaznaczone (${s.size})`; go.disabled = !s.size; }
  }
}
export function initPresets(root, ctx) { el = root; api = ctx; paint(); el.addEventListener('click', onClick); if (st.open && okLoader(api.prof())) load(byId(st.open), api.prof()); }
export const refreshPresets = paint;
