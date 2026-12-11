import { get, set } from '../state.js';
import { toggle, toast, esc } from '../components/ui.js';
export const clipSummary = s => [s.clipEnabled ? 'Włączone' : 'Wyłączone', s.clipSeconds >= 60 ? '1 min' : s.clipSeconds + ' s', s.clipKey, s.clipRes + 'p'].join(' · ');
export const clipsView = () => { const s = get(), open = s.clipSetOpen === true; return `<div class="view">
  <h1 class="page-title">Klipy</h1><p class="page-sub">Launcher w tle nagrywa grę w pętli, a skrót zapisuje ostatnie sekundy jako plik wideo. Launcher musi zostać otwarty (może być zminimalizowany).</p>
  <section class="glass">
    <div class="row exp-head ${open ? 'open' : ''}" data-clip-toggle role="button" tabindex="0" aria-expanded="${open}" aria-controls="clip-set"><div>Ustawienia klipów<small>Kliknij, aby zwinąć lub rozwinąć</small></div><span class="clip-sum" id="clip-sum">${esc(clipSummary(s))}</span><svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></div>
    <div class="collapse fx ${open ? 'open' : ''}" id="clip-set"><div>
    <div class="row"><div>Klipowanie w grze<small>Nagrywanie działa tylko, gdy gra jest uruchomiona z VLOTA</small></div>${toggle('clipEnabled', s.clipEnabled)}</div>
    <div class="row"><div>Długość klipu<small>Ile ostatnich sekund trafia do pliku (z dokładnością do ok. 3 s)</small></div><div class="seg"><button data-opt="clipSeconds" data-val="15" class="${String(s.clipSeconds) === '15' ? 'on' : ''}">15 s</button><button data-opt="clipSeconds" data-val="30" class="${String(s.clipSeconds) === '30' ? 'on' : ''}">30 s</button><button data-opt="clipSeconds" data-val="60" class="${String(s.clipSeconds) === '60' ? 'on' : ''}">1 min</button></div></div>
    <div class="row"><div>Skrót klawiszowy<small>Kliknij pole i naciśnij kombinację (np. F8 albo Ctrl+Shift+K)</small></div><input class="input" id="clip-key" style="max-width:160px;text-align:center" readonly value="${s.clipKey}"></div>
    <div class="row"><div>Jakość<small>Wyższa jakość mocniej obciąża komputer</small></div><div class="seg"><button data-opt="clipRes" data-val="720" class="${String(s.clipRes) === '720' ? 'on' : ''}">720p</button><button data-opt="clipRes" data-val="1080" class="${String(s.clipRes) === '1080' ? 'on' : ''}">1080p</button></div></div>
    <div class="row"><div>Dźwięk gry i systemu<small>Gra, muzyka i rozmowy innych osób (np. Discord)</small></div>${toggle('clipAudio', s.clipAudio)}</div>
    <div class="row"><div>Mikrofon<small>Twój głos w klipach (domyślny mikrofon Windows). Przy głośnikach mikrofon może łapać dźwięk gry</small></div>${toggle('clipMic', s.clipMic)}</div>
    <div class="row"><div>Działaj po zamknięciu launchera<small>Zamiast się wyłączyć, launcher chowa się do zasobnika i kończy razem z grą</small></div>${toggle('clipTray', s.clipTray)}</div>
    <div class="row"><div>Źródło obrazu<small>Jeśli klipy są czarne, wybierz „Cały ekran"</small></div><div class="seg"><button data-opt="clipSource" data-val="window" class="${String(s.clipSource) === 'window' ? 'on' : ''}">Okno gry</button><button data-opt="clipSource" data-val="screen" class="${String(s.clipSource) === 'screen' ? 'on' : ''}">Cały ekran</button></div></div>
    <div class="row"><div>Folder z klipami<small>Moje wideo\\VLOTA Clips</small></div><button class="btn" data-clipfolder>Otwórz folder</button></div>
    </div></div>
  </section>
  <div class="clips-head"><h2>Nagrane klipy <span class="muted" id="clip-count"></span></h2><div style="display:flex;gap:8px"><button class="btn" data-clips-refresh>Odśwież</button><button class="btn" data-clipfolder>Otwórz folder</button></div></div>
  <div id="clip-grid" class="grid clip-grid">${'<div class="card glass skel"></div>'.repeat(3)}</div>
</div>`; };

const fmtDur = s => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');
const fmtSize = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';
const fmtDate = t => new Date(t).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const card = (c, i) => `<div class="card glass clip-card" data-name="${esc(c.name)}" style="animation-delay:${Math.min(i, 12) * 45}ms">
  <div class="clip-th ${c.thumb ? 'has' : ''}" data-play ${c.thumb ? `style="background-image:url('${c.thumb}')"` : ''}><span class="clip-play"><svg viewBox="0 0 24 24" width="22" height="22" fill="#fff"><path d="M8 5v14l11-7z"/></svg></span>${c.seconds ? `<span class="clip-dur">${fmtDur(c.seconds)}</span>` : ''}</div>
  <div class="clip-info"><b>${fmtDate(c.mtime)}</b><span class="muted">${fmtSize(c.size)} · ${esc(c.name.split('.').pop().toUpperCase())}</span>
    <div class="clip-actions"><button class="btn" data-reveal>W folderze</button><button class="btn" data-del>Usuń</button></div></div></div>`;
let reload = null;
window.addEventListener('vlota:clip-saved', () => reload?.());
export function clipsBind(root) {
  const grid = root.querySelector('#clip-grid'), count = root.querySelector('#clip-count'), api = window.clips;
  if (!grid) return;
  const head = root.querySelector('[data-clip-toggle]'), body = root.querySelector('#clip-set');
  const flip = () => { const on = !body.classList.contains('open'); body.classList.toggle('open', on); head.classList.toggle('open', on); head.setAttribute('aria-expanded', on); set({ clipSetOpen: on }); };
  head.addEventListener('click', flip);
  head.addEventListener('keydown', e => { if (e.target === head && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(); } });
  if (!api?.list) { grid.className = ''; grid.innerHTML = '<div class="empty glass"><h3>Podgląd klipów działa tylko w aplikacji</h3></div>'; return; }
  const load = async () => {
    let list = []; try { list = await api.list(); } catch { /* pusta lista */ }
    if (!root.contains(grid)) return;
    count.textContent = list.length ? `(${list.length})` : '';
    if (!list.length) { grid.className = ''; grid.innerHTML = `<div class="empty glass"><h3>Brak klipów</h3><p class="muted">Włącz klipowanie, uruchom grę z VLOTA i naciśnij ${esc(get().clipKey)}, aby zapisać ostatnie sekundy.</p></div>`; return; }
    grid.className = 'grid clip-grid'; grid.innerHTML = list.map(card).join('');
    for (const c of list.filter(x => !x.thumb)) { // brakujące miniaturki generują się po kolei
      const t = await api.thumb(c.name); if (!root.contains(grid)) return;
      const el = grid.querySelector(`[data-name="${CSS.escape(c.name)}"] .clip-th`);
      if (el && t) { el.style.backgroundImage = `url('${t}')`; el.classList.add('has'); }
    }
  };
  reload = load; load();
  root.querySelector('[data-clips-refresh]').addEventListener('click', load);
  grid.addEventListener('click', async e => {
    const el = e.target.closest('.clip-card'); if (!el) return; const name = el.dataset.name;
    if (e.target.closest('[data-reveal]')) return api.reveal(name);
    const del = e.target.closest('[data-del]');
    if (del) {
      if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Na pewno?'; setTimeout(() => { del.classList.remove('armed'); del.textContent = 'Usuń'; }, 3000); return; }
      if (await api.remove(name)) {
        el.classList.add('gone'); setTimeout(() => { el.remove(); const n = grid.querySelectorAll('.clip-card').length; count.textContent = n ? `(${n})` : ''; if (!n) load(); }, 350);
        toast('Klip przeniesiono do kosza');
      } else toast('Nie udało się usunąć klipu');
      return;
    }
    api.open(name);
  });
}

