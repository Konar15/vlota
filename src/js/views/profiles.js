import { fmtTime } from '../components/launcher.js';
import { get, set } from '../state.js';
import { esc, toast } from '../components/ui.js';
import { accounts, loginMs, loginOffline, removeAccount, selectAccount, getVersions } from '../components/launcher.js';

let el = null, editing = null, releases = [];
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const gb = mb => (mb / 1024).toFixed(mb % 1024 ? 1 : 0) + ' GB';

const offlineHtml = `<div class="offline glass"><div><b>Gra offline (non-premium)</b><br><span class="muted">Wpisz nick i graj bez konta Microsoft. Działa w grze jednoosobowej i na serwerach bez weryfikacji (online-mode=false).</span></div>
  <div class="off-row"><input class="input" id="off-nick" maxlength="16" placeholder="Nick, np. Steve" autocomplete="off" spellcheck="false"><button class="btn" data-offline>Dodaj konto offline</button></div></div>`;
const statsHtml = () => {
  const ps = get().profiles, total = ps.reduce((t, p) => t + (p.playtime || 0), 0), top = [...ps].sort((a, b) => (b.playtime || 0) - (a.playtime || 0))[0];
  return `<div class="pstat main glass"><span class="pstat-ico">⏱</span><div><span class="muted">Łączny czas gry</span><b class="pstat-val">${fmtTime(total)}</b></div></div>
  <div class="pstat glass"><div><span class="muted">Profile</span><b>${ps.length}</b></div></div>
  <div class="pstat glass"><div><span class="muted">Najczęściej grany</span><b>${top && top.playtime ? esc(top.name) : '—'}</b></div></div>`;
};
const accHtml = () => accounts.list.map(a => `<div class="acc glass ${a.id === accounts.active ? 'sel' : ''}">
  ${a.offline ? `<div class="head ph">${esc((a.name || '?')[0].toUpperCase())}</div>` : `<img class="head" src="https://mc-heads.net/avatar/${esc(a.id)}/64" alt="" referrerpolicy="no-referrer">`}
  <div class="acc-info"><b>${esc(a.name)}</b><br><span class="muted">${a.id === accounts.active ? 'Aktywne konto' : 'Konto'} · ${a.offline ? 'offline (non-premium)' : 'Microsoft'}</span></div>
  <div class="mod-actions">${a.id !== accounts.active ? `<button class="btn sm" data-sel="${esc(a.id)}">Użyj</button>` : ''}<button class="btn sm danger" data-logout="${esc(a.id)}">${a.offline ? 'Usuń' : 'Wyloguj'}</button></div></div>`).join('')
  + `<button class="btn" data-login>+ Zaloguj kontem Microsoft</button>` + offlineHtml;
const profHtml = () => get().profiles.map(p => `<div class="card glass pcard ${p.id === get().activeProfile ? 'selected' : ''}" data-activate="${p.id}">
  <h3>${esc(p.name)}</h3><span class="chip rel">${esc(p.version)}</span> <span class="chip">${gb(p.memory)} RAM</span> <span class="chip">⏱ ${fmtTime(p.playtime)}</span> ${p.loader && p.loader !== 'vanilla' ? `<span class="chip rel">${esc(p.loader)}</span>` : ''} ${(p.mods || []).length ? `<span class="chip">${p.mods.length} modów</span>` : ''}
  <div class="mod-actions" style="margin-top:12px"><button class="btn sm" data-edit="${p.id}">Edytuj</button><button class="btn sm danger" data-del="${p.id}">Usuń</button></div></div>`).join('')
  + `<button class="card glass pcard add" data-new>+ Nowy profil</button>`;
const formHtml = () => { const p = editing; return `<section class="glass pform"><h3>${p.isNew ? 'Nowy profil' : 'Edycja profilu'}</h3>
  <label>Nazwa<input class="input" id="pf-name" maxlength="30" value="${esc(p.name)}"></label>
  <label>Wersja Minecrafta<select class="select" id="pf-ver">${[...new Set([p.version, ...releases])].map(v => `<option ${v === p.version ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
  <label>Loader modów<select class="select" id="pf-loader">${[['vanilla', 'Vanilla (bez modów)'], ['fabric', 'Fabric'], ['quilt', 'Quilt']].map(([v, l]) => `<option value="${v}" ${(p.loader || 'vanilla') === v ? 'selected' : ''}>${l}</option>`).join('')}<option disabled>Forge / NeoForge (wkrótce)</option></select></label>
  <label>Pamięć RAM: <b id="pf-memv">${gb(p.memory)}</b><input type="range" id="pf-mem" min="1024" max="16384" step="512" value="${p.memory}"></label>
  <label>Argumenty JVM (opcjonalnie)<input class="input" id="pf-jvm" value="${esc(p.jvm)}" placeholder="-XX:+UseG1GC"></label>
  <div class="mod-actions"><button class="btn" data-save>Zapisz</button><button class="btn" data-cancel>Anuluj</button></div></section>`; };

export const profilesView = () => `<div class="view" id="profiles"><h1 class="page-title">Profile</h1>
  <p class="page-sub">Konta Microsoft oraz profile gry z własną wersją, pamięcią i osobnym folderem.</p>
  <div id="play-stats" class="pstats"></div>
  <div class="section-head"><h2>Konta</h2></div><div id="acc-list" class="accs"></div>
  <div class="section-head"><h2>Profile gry</h2></div><div id="prof-list" class="grid"></div><div id="prof-form"></div></div>`;

function paint(part) {
  if (!el) return;
  if (!part || part === 'acc') el.querySelector('#acc-list').innerHTML = accHtml();
  if (!part || part === 'prof') { el.querySelector('#play-stats').innerHTML = statsHtml(); el.querySelector('#prof-list').innerHTML = profHtml(); el.querySelector('#prof-form').innerHTML = editing ? formHtml() : ''; }
}
const done = r => r.ok ? paint('acc') : toast(r.error);

export async function profilesBind(root) {
  el = root.querySelector('#profiles'); if (!el) return;
  editing = null; paint();
  getVersions().then(v => { releases = v.filter(x => x.type === 'release').map(x => x.id); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'off-nick') el.querySelector('[data-offline]').click(); });
  el.addEventListener('input', e => { if (e.target.id === 'pf-mem') el.querySelector('#pf-memv').textContent = gb(+e.target.value); });
  el.addEventListener('click', async e => {
    const q = s => e.target.closest(s); let b;
    if (q('[data-login]')) { const btn = q('[data-login]'); btn.disabled = true; const r = await loginMs(); btn.disabled = false; if (r.ok) toast('Zalogowano'); done(r); }
    else if (q('[data-offline]')) {
      const nick = el.querySelector('#off-nick').value.trim();
      if (!/^\w{3,16}$/.test(nick)) return toast('Nick: 3–16 znaków (litery, cyfry, _)');
      const r = await loginOffline(nick); if (r.ok) toast(`Dodano konto offline: ${nick}`); done(r);
    }
    else if ((b = q('[data-sel]'))) done(await selectAccount(b.dataset.sel));
    else if ((b = q('[data-logout]'))) done(await removeAccount(b.dataset.logout));
    else if ((b = q('[data-edit]'))) { editing = { ...get().profiles.find(p => p.id === b.dataset.edit) }; paint('prof'); }
    else if (q('[data-new]')) { editing = { id: uid(), isNew: true, name: '', version: get().selectedVersion, type: 'release', memory: 4096, jvm: '', loader: 'vanilla', mods: [] }; paint('prof'); el.querySelector('#pf-name').focus(); }
    else if ((b = q('[data-del]'))) {
      const ps = get().profiles; if (ps.length < 2) return toast('Musisz mieć przynajmniej jeden profil');
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Na pewno?'; return void setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Usuń'; } }, 3000); }
      const rest = ps.filter(p => p.id !== b.dataset.del);
      set({ profiles: rest, activeProfile: rest.some(p => p.id === get().activeProfile) ? get().activeProfile : rest[0].id }); paint('prof');
    }
    else if (q('[data-cancel]')) { editing = null; paint('prof'); }
    else if (q('[data-save]')) {
      const name = el.querySelector('#pf-name').value.trim(); if (!name) return toast('Podaj nazwę profilu');
      const p = { id: editing.id, name, version: el.querySelector('#pf-ver').value, type: 'release', loader: el.querySelector('#pf-loader').value, memory: +el.querySelector('#pf-mem').value, jvm: el.querySelector('#pf-jvm').value.trim() };
      const ps = get().profiles, old = ps.find(x => x.id === p.id), exists = !!old;
      if (old && (old.mods || []).length && (old.loader || 'vanilla') !== p.loader) toast('Zmieniono loader: zainstalowane mody mogą nie działać');
      set({ profiles: exists ? ps.map(x => x.id === p.id ? { ...x, ...p } : x) : [...ps, p], activeProfile: exists ? get().activeProfile : p.id });
      if (p.id === get().activeProfile) set({ selectedVersion: p.version });
      editing = null; paint('prof'); toast('Zapisano profil');
    }
    else if ((b = q('[data-activate]'))) { const p = get().profiles.find(x => x.id === b.dataset.activate); set({ activeProfile: p.id, selectedVersion: p.version }); paint('prof'); }
  });
}
