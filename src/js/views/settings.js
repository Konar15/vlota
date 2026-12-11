import { get } from '../state.js';
import { toggle, toast } from '../components/ui.js';
const themes = [['vlota', 'VLOTA', 'linear-gradient(135deg,#ff3131,#ff8a4c)'], ['city', 'Miasto wieczorem', 'linear-gradient(180deg,#2a1748,#d6607a 70%,#ff9e5e)'], ['aurora', 'Zorza polarna', 'linear-gradient(135deg,#06101f,#4ff0b0 60%,#7a6bff)'], ['emerald', 'Szmaragd', 'linear-gradient(135deg,#3ddc84,#12b3a6)'], ['violet', 'Fiolet', 'linear-gradient(135deg,#a78bfa,#6366f1)']];
const theme = ([id, name, bg]) => `<button class="theme ${get().accent === id ? 'on' : ''}" data-accent="${id}"><i style="background:${bg}"></i><span>${name}</span></button>`;
export const settingsView = () => { const s = get(); return `<div class="view">
  <h1 class="page-title">Settings</h1><p class="page-sub">Dostosuj wygląd i zachowanie launchera.</p>
  <section class="glass">
    <div class="row" style="display:block"><div>Motyw<small>Kolory i tło całego launchera</small></div><div class="themes">${themes.map(theme).join('')}</div></div>
    <div class="row"><div>Animacje<small>Wyłącz, jeśli wolisz statyczny interfejs</small></div>${toggle('animations', s.animations)}</div>
    <div class="row"><div>Dźwięki<small>Delikatne dźwięki kliknięć i animacji</small></div>${toggle('sounds', s.sounds)}</div>
    <div class="row"><div>Aktualizacje modów<small>Sprawdzaj przy starcie launchera</small></div>${toggle('checkUpdates', s.checkUpdates)}</div>
    <div class="row" style="opacity:.6"><div>Odznaka VLOTA w grze<small>Litera V przy nickach graczy z VLOTA</small></div><span class="muted" style="font-weight:600">Wkrótce</span></div>
    <div class="row"><div>Ścieżka Javy<small>Puste = java z systemu (dla 1.20.5+ potrzebna Java 21)</small></div><input class="input" id="java-path" style="max-width:300px" value="${(s.javaPath || '').replace(/"/g, '&quot;')}" placeholder="C:\\...\\bin\\java.exe"></div>
    <div class="row"><div>Folder gry<small>Wersje, biblioteki i profile</small></div><button class="btn" data-openfolder>Otwórz folder</button></div>
    <div class="row"><div>Pokaż sekcję News<small>Na stronie głównej</small></div>${toggle('news', s.news)}</div>
    <div class="row" data-expand style="cursor:pointer"><div>Ustawienia zaawansowane<small>Kliknij, aby rozwinąć</small></div><span class="muted chev">▾</span></div>
    <div class="collapse" id="adv"><div><div class="row"><div>Zamknij launcher po starcie gry<small>Przykładowa opcja</small></div>${toggle('autoClose', s.autoClose)}</div></div></div>
  </section></div>`; };
export function settingsBind(root, set) {
  root.addEventListener('change', e => { if (e.target.id === 'java-path') set({ javaPath: e.target.value.trim() });
    if (e.target.id === 'vlota-api') set({ vlotaApi: e.target.value.trim() }); });
  const NAMED = { Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Delete: 'Delete' };
  root.addEventListener('keydown', e => {
    if (e.target.id !== 'clip-key') return;
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; e.preventDefault();
    let k = /^F([1-9]|1\d|2[0-4])$/.test(e.key) ? e.key : NAMED[e.key] || (/^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : '');
    if (!k) return toast('Ten klawisz nie może być skrótem');
    const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
    if (/^[A-Z0-9]$/.test(k) && !mods.length) return toast('Do litery lub cyfry dodaj Ctrl, Alt lub Shift');
    set({ clipKey: [...mods, k].join('+') }); e.target.blur();
  });
  root.addEventListener('click', e => {
    if (e.target.closest('[data-openfolder]')) window.launcher?.openFolder();
    if (e.target.closest('[data-clipfolder]')) window.clips?.openFolder();
    const o = e.target.closest('[data-opt]'); if (o) set({ [o.dataset.opt]: /^\d+$/.test(o.dataset.val) ? +o.dataset.val : o.dataset.val });
    const a = e.target.closest('[data-accent]'); if (a) set({ accent: a.dataset.accent });
    const t = e.target.closest('[data-toggle]'); if (t) set({ [t.dataset.toggle]: !get()[t.dataset.toggle] });
    const x = e.target.closest('[data-expand]'); if (x) expand(x);
  });
  root.addEventListener('keydown', e => { const x = e.target.closest?.('[data-expand][role=button]'); if (x && x === e.target && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); expand(x); } });
  function expand(x) {
    const t = root.querySelector(x.dataset.expand || '#adv'), on = t.classList.toggle('open');
    x.classList.toggle('open', on); x.setAttribute('aria-expanded', on);
    if (t.id === 'clip-set') set({ clipSetOpen: on });
  }
}
