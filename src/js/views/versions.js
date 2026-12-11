import { get } from '../state.js';
import { esc } from '../components/ui.js';
import { getVersions } from '../components/launcher.js';

const FILTERS = [['release', 'Release'], ['snapshot', 'Snapshot'], ['old', 'Stare'], ['installed', 'Zainstalowane']];
const match = (v, f) => f === 'installed' ? v.installed : f === 'old' ? v.type.startsWith('old_') : v.type === f;

export const versionsView = () => `<div class="view" id="vers"><h1 class="page-title">Versions</h1>
  <p class="page-sub">Wybierz wersję dla aktywnego profilu. Pliki gry pobiorą się przy pierwszym uruchomieniu.</p>
  <div class="pills">${FILTERS.map(([id, l], i) => `<button class="pill ${i ? '' : 'on'}" data-f="${id}">${l}</button>`).join('')}</div>
  <div id="vers-list"><div class="grid">${'<div class="card glass skel"></div>'.repeat(6)}</div></div></div>`;

export async function versionsBind(root) {
  const el = root.querySelector('#vers'); if (!el) return;
  let filter = 'release', limit = 40; const all = await getVersions();
  if (!el.isConnected) return;
  const paint = () => {
    const list = all.filter(v => match(v, filter)), sel = get().selectedVersion;
    el.querySelector('#vers-list').innerHTML = list.length ? `<div class="grid">${list.slice(0, limit).map(v => `<div class="card glass vcard ${v.id === sel ? 'selected' : ''}" data-pick="${esc(v.id)}" data-type="${esc(v.type)}">
      <span class="chip ${v.type === 'release' ? 'rel' : ''}">${esc(v.type)}</span> ${v.installed ? '<span class="chip rel">zainstalowana</span>' : ''}
      <h3>${esc(v.id)}</h3><span class="muted" style="font-size:12px">${esc(v.date)}</span></div>`).join('')}</div>
      ${list.length > limit ? '<div class="more"><button class="btn" data-more>Pokaż więcej</button></div>' : ''}` : '<div class="empty glass"><h3>Brak wersji</h3><p class="muted">Nic nie pasuje do tego filtru.</p></div>';
  };
  el.addEventListener('click', e => {
    const f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; limit = 40; el.querySelectorAll('.pill').forEach(p => p.classList.toggle('on', p === f)); paint(); }
    if (e.target.closest('[data-more]')) { limit += 40; paint(); }
  });
  paint();
}
