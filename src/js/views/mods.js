import { get, set } from '../state.js';
import { esc, toast } from '../components/ui.js';
import { activeProfile, updates, checkUpdates, dropUpdate, onGame } from '../components/launcher.js';
import { versions } from '../data/mock.js';
import { initPresets, refreshPresets } from './presets.js';

const ui = { tab: 'browse', query: '', loader: '', version: null, sort: 'relevance', hits: [], total: 0, loading: false, error: '', offset: 0, busy: new Set(), key: '' };
const LOADERS = [['', 'Wszystkie'], ['fabric', 'Fabric'], ['forge', 'Forge'], ['neoforge', 'NeoForge'], ['quilt', 'Quilt']];
const SORTS = [['relevance', 'Trafność'], ['downloads', 'Pobrania'], ['follows', 'Obserwujący'], ['updated', 'Najnowsze']];
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-9.3-9A5.3 5.3 0 0112 6a5.3 5.3 0 019.3 6c-2.3 4.4-9.3 9-9.3 9z"/></svg>';
let offUpd = null;
let el = null, seq = 0, timer = null, pop = null;

const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n || 0);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const slim = m => ({ id: m.id, slug: m.slug, title: m.title, author: m.author, description: m.description, icon: m.icon, downloads: m.downloads });
const isFav = id => get().favorites.some(m => m.id === id);
const prof = () => activeProfile();
const instOf = id => (prof().mods || []).some(x => x.id === id);
const instBtn = id => { const done = instOf(id), busy = ui.busy.has(id); return `<button class="btn sm primary ${done ? 'ok' : ''}" data-install="${esc(id)}" ${done || busy ? 'disabled' : ''}>${done ? '✓ W profilu' : busy ? 'Instalowanie…' : 'Zainstaluj'}</button>`; };
const find = id => [...ui.hits, ...get().favorites, ...get().packs.flatMap(p => p.mods)].find(m => m.id === id);
const thumb = m => m.icon ? `<img class="mod-icon" src="${esc(m.icon)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<div class="mod-icon ph">${esc((m.title || '?')[0])}</div>`;
const empty = (t, d) => `<div class="empty glass"><h3>${t}</h3><p class="muted">${d}</p></div>`;

const card = m => `<article class="card glass mod">
  <div class="mod-head">${thumb(m)}<div class="mod-meta"><h3>${esc(m.title)}</h3><span class="muted">${esc(m.author)}</span></div>
    <button class="icon-btn heart ${isFav(m.id) ? 'on' : ''}" data-fav="${esc(m.id)}" aria-label="Zapisz mod" title="Zapisz">${HEART}</button></div>
  <p class="muted mod-desc">${esc(m.description)}</p>
  <div class="mod-foot"><span class="chip">↓ ${fmt(m.downloads)}</span>
    <div class="mod-actions"><button class="btn sm" data-open="${esc(m.slug)}">Modrinth</button><button class="btn sm" data-addpack="${esc(m.id)}">+ Paczka</button>${instBtn(m.id)}</div></div></article>`;

const packCard = p => `<section class="pack glass"><div class="pack-head"><div><h3>${esc(p.name)}</h3><span class="muted">${p.mods.length} ${p.mods.length === 1 ? 'mod' : 'modów'}</span></div>
  <div class="mod-actions"><button class="btn sm primary" data-installpack="${p.id}">Zainstaluj w profilu</button><button class="btn sm" data-copy="${p.id}">Kopiuj listę</button><button class="btn sm danger" data-delpack="${p.id}">Usuń</button></div></div>
  ${p.mods.length ? `<div class="pack-mods">${p.mods.map(m => `<div class="pm">${thumb(m)}<span>${esc(m.title)}</span><button class="icon-btn" data-rm="${p.id}|${esc(m.id)}" aria-label="Usuń z paczki">✕</button></div>`).join('')}</div>` : '<p class="muted">Pusta paczka. Dodaj mody przyciskiem „+ Paczka".</p>'}</section>`;

const browse = () => `<div class="filters"><input class="input" id="mods-q" type="search" placeholder="Szukaj modów…" value="${esc(ui.query)}">
  <select class="select" id="mods-v"><option value="">Każda wersja</option>${versions.filter(v => v.type !== 'snapshot').map(v => `<option value="${v.id}" ${v.id === ui.version ? 'selected' : ''}>${v.id}</option>`).join('')}</select>
  <select class="select" id="mods-s">${SORTS.map(([id, l]) => `<option value="${id}" ${id === ui.sort ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="pills">${LOADERS.map(([id, l]) => `<button class="pill ${ui.loader === id ? 'on' : ''}" data-loader="${id}">${l}</button>`).join('')}</div>
  <div id="mods-results"></div><p class="muted credit">Dane z Modrinth</p>`;
const saved = () => get().favorites.length ? `<div class="grid mods-grid">${get().favorites.map(card).join('')}</div>` : empty('Brak zapisanych modów', 'Kliknij serce przy modzie, aby zapisać go na później.');
const packs = () => `<div class="pack-new"><input class="input" id="pack-name" maxlength="40" placeholder="Nazwa nowej paczki, np. Survival 1.21"><button class="btn" data-newpack>Utwórz paczkę</button></div>` +
  (get().packs.length ? get().packs.map(packCard).join('') : empty('Brak paczek', 'Utwórz pierwszą paczkę i dodawaj do niej mody.'));

const setMods = (pid, fn) => set({ profiles: get().profiles.map(x => x.id === pid ? { ...x, mods: fn(x.mods || []) } : x) });
const installed = () => {
  const p = prof(), ms = p.mods || [], ups = updates.filter(u => u.profileId === p.id);
  if (!ms.length) return empty('Brak modów w profilu', 'Zainstaluj mody z zakładki Przeglądaj albo z własnej paczki.');
  return `<section class="pack glass"><div class="pack-head"><div><h3>Mody w profilu „${esc(p.name)}"</h3><span class="muted">${ms.length} · ${esc(p.loader || 'vanilla')} ${esc(p.version)}${ups.length ? ` · <b class="accent">${ups.length} aktualizacji</b>` : ''}</span></div>
    <div class="mod-actions">${ups.length ? '<button class="btn sm primary" data-updateall>Aktualizuj wszystko</button>' : ''}<button class="btn sm" data-checkupd>Sprawdź aktualizacje</button></div></div>
    <div class="pack-mods wide">${ms.map(m => { const u = ups.find(x => x.modId === m.id), off = m.enabled === false, busy = ui.busy.has(m.id);
      return `<div class="pm ${off ? 'off' : ''}">${thumb(m)}<span>${esc(m.title)}${u || busy ? ` <button class="chip upd" data-update="${esc(m.id)}" ${busy ? 'disabled' : ''}>${busy ? 'Aktualizuję…' : '↑ ' + esc(u.latest)}</button>` : ''}</span>
      <button class="switch ${off ? '' : 'on'}" data-modtoggle="${esc(m.id)}" role="switch" aria-checked="${!off}" aria-label="Włącz lub wyłącz mod"></button>
      <button class="icon-btn" data-uninstall="${esc(m.id)}" aria-label="Usuń z profilu">✕</button></div>`; }).join('')}</div></section>`;
};
async function toggleMod(id) {
  const p = prof(), m = (p.mods || []).find(x => x.id === id); if (!m) return;
  const enabled = m.enabled === false;
  const r = await window.modrinth.setEnabled({ profileId: p.id, file: m.file, enabled });
  if (!r.ok) { toast(r.error); return refresh(); }
  setMods(p.id, ms => ms.map(x => x.id === id ? { ...x, enabled } : x));
  toast(`${m.title}: ${enabled ? 'włączony' : 'wyłączony'}`);
}
async function updateMod(id, quiet) {
  const p = prof(), m = (p.mods || []).find(x => x.id === id); if (!m || ui.busy.has(id)) return false;
  ui.busy.add(id); if (ui.tab === 'installed') paint();
  const r = await window.modrinth.update({ profileId: p.id, projectId: id, mc: p.version, loader: p.loader, oldFile: m.file, enabled: m.enabled !== false, installed: (p.mods || []).map(x => x.id) });
  ui.busy.delete(id);
  if (!r.ok) { toast(r.error); if (ui.tab === 'installed') paint(); return false; }
  const items = r.data.items;
  setMods(p.id, ms => { const next = ms.map(x => x.id === id ? { ...x, ...items.find(i => i.id === id) } : x); return [...next, ...items.filter(i => !next.some(x => x.id === i.id))]; });
  dropUpdate(p.id, id); if (!quiet) toast(`Zaktualizowano ${m.title}`);
  refresh(); return true;
}
async function updateAll() {
  const ids = updates.filter(u => u.profileId === prof().id).map(u => u.modId); let ok = 0;
  for (const id of ids) if (await updateMod(id, true)) ok++;
  toast(`Zaktualizowano ${ok} z ${ids.length} modów`);
}
async function manualCheck() {
  toast('Sprawdzam aktualizacje…');
  const n = await checkUpdates();
  toast(n === null ? 'Brak modów do sprawdzenia lub brak połączenia' : n ? `Dostępne aktualizacje: ${n}` : 'Wszystkie mody są aktualne');
  if (ui.tab === 'installed') paint();
}
function syncInst() { el?.querySelectorAll('[data-install]').forEach(b => { const id = b.dataset.install, done = instOf(id), busy = ui.busy.has(id); b.disabled = done || busy; b.textContent = done ? '✓ W profilu' : busy ? 'Instalowanie…' : 'Zainstaluj'; b.classList.toggle('ok', done); }); }
async function installMod(m, quiet) {
  const p = prof();
  if (!['fabric', 'quilt'].includes(p.loader)) { toast(`Wybierz loader Fabric lub Quilt w profilu „${p.name}"`); return false; }
  if (ui.busy.has(m.id)) return false;
  ui.busy.add(m.id); syncInst();
  const r = await window.modrinth.install({ profileId: p.id, projectId: m.id, mc: p.version, loader: p.loader, skip: (p.mods || []).map(x => x.id) });
  ui.busy.delete(m.id);
  if (!r.ok) { toast(r.error); syncInst(); return false; }
  const have = prof().mods || [], items = r.data.items.filter(i => !have.some(h => h.id === i.id));
  set({ profiles: get().profiles.map(x => x.id === p.id ? { ...x, mods: [...(x.mods || []), ...items] } : x) });
  if (!quiet) { toast(`Zainstalowano ${m.title}` + (r.data.items.length > 1 ? ` i ${r.data.items.length - 1} zależn.` : '')); if (r.data.warnings[0]) setTimeout(() => toast(r.data.warnings[0]), 2600); }
  refresh(); return true;
}
async function installPack(pid) {
  const pk = get().packs.find(x => x.id === pid); if (!pk) return;
  const p = prof(); if (!['fabric', 'quilt'].includes(p.loader)) return toast(`Wybierz loader Fabric lub Quilt w profilu „${p.name}"`);
  let ok = 0;
  for (const m of pk.mods) { if (instOf(m.id)) { ok++; continue; } toast(`Instaluję ${m.title} (${ok + 1}/${pk.mods.length})…`); if (await installMod(m, true)) ok++; }
  toast(`Zainstalowano ${ok} z ${pk.mods.length} modów`);
}
async function uninstall(id) {
  const p = prof(), m = (p.mods || []).find(x => x.id === id); if (!m) return;
  const r = await window.modrinth.uninstall({ profileId: p.id, file: m.file }); if (!r.ok) return toast(r.error);
  setMods(p.id, ms => ms.filter(y => y.id !== id));
  toast(`Usunięto ${m.title}`); refresh();
}
function paint() { const b = el?.querySelector('#mods-body'); if (!b) return; b.innerHTML = { browse, saved, packs, installed }[ui.tab](); if (ui.tab === 'browse') paintResults(); }
function syncMore() { const b = el?.querySelector('[data-more]'); if (b) { b.textContent = ui.loading ? 'Ładowanie…' : 'Załaduj więcej'; b.disabled = ui.loading; } }
function paintResults(from = 0) {
  const r = el?.querySelector('#mods-results'); if (!r) return;
  const grid = r.querySelector('.mods-grid');
  if (from > 0 && grid) { // "Załaduj więcej": dokładamy tylko nowe karty, bez przerysowania i ponownego animowania całej listy
    if (ui.hits.length > from) grid.insertAdjacentHTML('beforeend', ui.hits.slice(from).map(card).join(''));
    if (ui.hits.length >= ui.total) r.querySelector('.more')?.remove(); else syncMore();
    return;
  }
  if (ui.error && !ui.hits.length) r.innerHTML = `<div class="empty glass"><h3>Brak połączenia z Modrinth</h3><p class="muted">${esc(ui.error)}</p><button class="btn" data-retry>Spróbuj ponownie</button></div>`;
  else if (ui.loading && !ui.hits.length) r.innerHTML = `<div class="grid mods-grid">${'<div class="card glass skel"></div>'.repeat(6)}</div>`;
  else if (!ui.hits.length) r.innerHTML = empty('Nic nie znaleziono', 'Zmień frazę lub filtry.');
  else r.innerHTML = `<div class="grid mods-grid">${ui.hits.map(card).join('')}</div>${ui.hits.length < ui.total ? `<div class="more"><button class="btn" data-more>${ui.loading ? 'Ładowanie…' : 'Załaduj więcej'}</button></div>` : ''}`;
}
async function search(append = false) {
  const id = ++seq, from = append ? ui.hits.length : 0; ui.loading = true; ui.error = '';
  if (!append) { ui.offset = 0; ui.hits = []; }
  append && from ? syncMore() : paintResults();
  const res = (await window.modrinth?.search({ query: ui.query, loader: ui.loader, version: ui.version, sort: ui.sort, offset: ui.offset })) ?? { ok: false, error: 'Modrinth jest niedostępny w tym środowisku' };
  if (id !== seq) return;
  ui.loading = false;
  if (res.ok) { ui.hits = append ? ui.hits.concat(res.hits) : res.hits; ui.total = res.total; ui.offset = ui.hits.length; }
  else if (ui.hits.length) toast('Nie udało się wczytać kolejnych modów'); else ui.error = res.error;
  append && from ? paintResults(from) : paintResults();
}
function refresh() {
  const s = get();
  el.querySelector('[data-count=saved]').textContent = s.favorites.length;
  el.querySelector('[data-count=packs]').textContent = s.packs.length;
  el.querySelectorAll('[data-fav]').forEach(b => b.classList.toggle('on', isFav(b.dataset.fav)));
  el.querySelector('[data-count=installed]').textContent = (prof().mods || []).length;
  syncInst();
  if (ui.tab !== 'browse') paint();
  if (pop) fillPop();
  refreshPresets();
}
// Operacje na zapisanych modach i paczkach
const toggleFav = m => set({ favorites: isFav(m.id) ? get().favorites.filter(x => x.id !== m.id) : [...get().favorites, slim(m)] });
const toggleInPack = (pid, m) => set({ packs: get().packs.map(p => p.id !== pid ? p : { ...p, mods: p.mods.some(x => x.id === m.id) ? p.mods.filter(x => x.id !== m.id) : [...p.mods, slim(m)] }) });
function createPack(name, mod) {
  name = (name || '').trim().slice(0, 40);
  if (!name) { toast('Podaj nazwę paczki'); return null; }
  const p = { id: uid(), name, mods: mod ? [slim(mod)] : [] };
  set({ packs: [...get().packs, p] }); return p;
}
// Menu "+ Paczka"
const closePop = () => { pop?.remove(); pop = null; };
function fillPop() {
  const id = pop.dataset.mod, ps = get().packs;
  pop.innerHTML = `<div class="pop-title">Dodaj do paczki</div>${ps.map(p => `<button class="pop-item ${p.mods.some(m => m.id === id) ? 'on' : ''}" data-tp="${p.id}"><span class="tick">✓</span>${esc(p.name)}<small>${p.mods.length}</small></button>`).join('') || '<p class="muted" style="padding:6px 10px">Nie masz jeszcze paczek.</p>'}<div class="pop-new"><input class="input" id="pop-name" maxlength="40" placeholder="Nowa paczka"><button class="btn sm" data-pc>Utwórz</button></div>`;
}
function openPop(btn, id) {
  const same = pop?.dataset.mod === id; closePop(); if (same) return;
  pop = document.createElement('div'); pop.className = 'popover glass'; pop.dataset.mod = id; fillPop();
  pop.addEventListener('click', e => {
    const m = find(id); if (!m) return;
    const t = e.target.closest('[data-tp]'); if (t) { toggleInPack(t.dataset.tp, m); refresh(); }
    if (e.target.closest('[data-pc]')) { const p = createPack(pop.querySelector('#pop-name').value, m); if (p) { toast(`Dodano do paczki „${p.name}"`); refresh(); } }
  });
  pop.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pop-name') { e.preventDefault(); pop.querySelector('[data-pc]').click(); } });
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(innerWidth - 248, r.right - 240)) + 'px';
  pop.style.top = Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.bottom + 8)) + 'px';
}
document.addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && !e.target.closest('[data-addpack]')) closePop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
document.addEventListener('scroll', () => closePop(), true);

function savePack(name, mods) { set({ packs: [...get().packs, { id: uid(), name, mods: mods.map(slim) }] }); refresh(); toast(`Zapisano paczkę „${name}"`); }
export function modsView() {
  closePop();
  const pr = prof(), key = pr.id + pr.version + (pr.loader || '');
  if (ui.key !== key) { ui.key = key; ui.version = pr.version; ui.loader = ['fabric', 'quilt'].includes(pr.loader) ? pr.loader : ''; ui.hits = []; ui.error = ''; }
  const s = get(), tab = (id, l, n) => `<button class="tab ${ui.tab === id ? 'on' : ''}" data-tab="${id}" role="tab">${l}<span class="count" data-count="${id}">${n}</span></button>`;
  return `<div class="view" id="mods"><h1 class="page-title">Mods</h1><p class="page-sub">Przeglądaj mody z Modrinth, zapisuj ulubione i składaj własne paczki.</p>
  <div class="mods-layout"><div class="mods-main"><div class="target"><span class="chip rel">Profil: ${esc(pr.name)}</span> <span class="chip">${(pr.loader && pr.loader !== 'vanilla') ? esc(pr.loader) : 'vanilla: wybierz loader w profilu'} · ${esc(pr.version)}</span></div>
  <div class="tabs" role="tablist">${tab('browse', 'Przeglądaj', '∞').replace('<span class="count" data-count="browse">∞</span>', '')}${tab('saved', 'Zapisane', s.favorites.length)}${tab('packs', 'Moje paczki', s.packs.length)}${tab('installed', 'W profilu', (pr.mods || []).length)}</div><div id="mods-body"></div></div><aside class="mods-aside" id="presets"></aside></div></div>`;
}
export function modsBind(root) {
  el = root.querySelector('#mods'); if (!el) return;
  offUpd?.(); offUpd = onGame(k => { if (k === 'updates' && el?.isConnected && ui.tab === 'installed') paint(); });
  paint(); if (!ui.hits.length && !ui.loading && !ui.error) search();
  initPresets(el.querySelector('#presets'), { prof, installMod: m => installMod(m, true), savePack, refresh });
  el.addEventListener('error', e => { if (e.target.tagName === 'IMG') { const d = document.createElement('div'); d.className = 'mod-icon ph'; d.textContent = '?'; e.target.replaceWith(d); } }, true);
  el.addEventListener('input', e => { if (e.target.id === 'mods-q') { clearTimeout(timer); timer = setTimeout(() => { ui.query = e.target.value.trim(); search(); }, 350); } });
  el.addEventListener('change', e => { if (e.target.id === 'mods-v') { ui.version = e.target.value; search(); } if (e.target.id === 'mods-s') { ui.sort = e.target.value; search(); } });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pack-name') el.querySelector('[data-newpack]').click(); });
  el.addEventListener('click', e => {
    const q = s => e.target.closest(s);
    let b;
    if ((b = q('[data-tab]'))) { ui.tab = b.dataset.tab; el.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === b)); closePop(); paint(); if (ui.tab === 'browse' && !ui.hits.length && !ui.loading) search(); }
    else if ((b = q('[data-loader]'))) { ui.loader = b.dataset.loader; el.querySelectorAll('.pill').forEach(p => p.classList.toggle('on', p === b)); search(); }
    else if ((b = q('[data-fav]'))) { const m = find(b.dataset.fav); if (m) { toggleFav(m); refresh(); } }
    else if ((b = q('[data-modtoggle]'))) { b.classList.toggle('on'); toggleMod(b.dataset.modtoggle); }
    else if (q('[data-updateall]')) updateAll();
    else if ((b = q('[data-update]'))) updateMod(b.dataset.update);
    else if (q('[data-checkupd]')) manualCheck();
    else if ((b = q('[data-install]'))) { const m = find(b.dataset.install); if (m) installMod(m); }
    else if ((b = q('[data-installpack]'))) installPack(b.dataset.installpack);
    else if ((b = q('[data-uninstall]'))) uninstall(b.dataset.uninstall);
    else if ((b = q('[data-open]'))) window.modrinth?.open(b.dataset.open);
    else if ((b = q('[data-addpack]'))) openPop(b, b.dataset.addpack);
    else if (q('[data-more]')) search(true);
    else if (q('[data-retry]')) search();
    else if (q('[data-newpack]')) { const i = el.querySelector('#pack-name'); if (createPack(i.value)) refresh(); }
    else if ((b = q('[data-copy]'))) {
      const p = get().packs.find(x => x.id === b.dataset.copy); if (!p) return;
      navigator.clipboard?.writeText(JSON.stringify({ pack: p.name, mods: p.mods.map(m => ({ id: m.id, name: m.title })) }, null, 2)).then(() => toast('Skopiowano listę modów'), () => toast('Nie udało się skopiować'));
    }
    else if ((b = q('[data-delpack]'))) {
      if (b.dataset.armed) { set({ packs: get().packs.filter(p => p.id !== b.dataset.delpack) }); refresh(); }
      else { b.dataset.armed = '1'; b.textContent = 'Na pewno?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Usuń'; } }, 3000); }
    }
    else if ((b = q('[data-rm]'))) { const [pid, mid] = b.dataset.rm.split('|'); set({ packs: get().packs.map(p => p.id === pid ? { ...p, mods: p.mods.filter(m => m.id !== mid) } : p) }); refresh(); }
  });
}
