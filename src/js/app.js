import { getNews } from './components/launcher.js';
import { get, set, subscribe } from './state.js';
import { renderSidebar, moveIndicator } from './components/sidebar.js';
import { logoMark } from './components/logo.js';
import { toast, attachRipple, attachLight } from './components/ui.js';
import { initLauncher, notify, updates, onGame, checkUpdates } from './components/launcher.js';
import { sfx } from './components/sound.js';
import { homeView, homeBind } from './views/home.js';
import { profilesView, profilesBind } from './views/profiles.js';
import { versionsView, versionsBind } from './views/versions.js';
import { settingsView, settingsBind } from './views/settings.js';
import { modsView, modsBind } from './views/mods.js';
import { clipsView, clipsBind, clipSummary } from './views/clips.js';
import { aboutView } from './views/about.js';
import { initClips } from './components/clips.js';

const views = { home: homeView, profiles: profilesView, versions: versionsView, mods: modsView, clips: clipsView, settings: settingsView, about: aboutView };
const $view = document.getElementById('view'), $side = document.getElementById('sidebar');
let current = null, token = 0;
const badge = () => { const b = $side.querySelector('.nav-badge'); if (b) { b.textContent = updates.length; b.hidden = !updates.length; } };
onGame(k => k === 'updates' && badge());

function applyTheme(s) { document.body.dataset.accent = s.accent; document.body.dataset.anim = s.animations ? 'on' : 'off'; }

function show(route) {
  try {
    $view.innerHTML = (views[route] || views.home)();
    if (route === 'home') homeBind($view);
    if (route === 'mods') modsBind($view);
    if (route === 'clips') clipsBind($view);
    if (route === 'profiles') profilesBind($view);
    if (route === 'versions') versionsBind($view);
    $view.scrollTop = 0;
  } catch (err) {
    console.error(err);
    $view.innerHTML = '<div class="view"><h1 class="page-title">Coś poszło nie tak</h1><p class="muted">Nie udało się wyświetlić tej strony. Wróć do Home.</p></div>';
  }
}
function go(route) {
  if (route === current) return;
  const first = current === null; current = route;
  if (first) { renderSidebar($side, route, go); badge(); }
  else { $side.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.route === route)); moveIndicator($side, route); }
  const old = $view.firstElementChild, t = ++token;
  if (!first && old && get().animations) { old.classList.add('out'); setTimeout(() => t === token && show(route), 180); } else show(route);
}
// zmiany ustawień aktualizują widok "w miejscu" - bez przeładowania i migotania
function mark(el, on) {
  if (on && !el.classList.contains('selected') && !el.classList.contains('on')) { el.classList.add('pulse'); el.addEventListener('animationend', () => el.classList.remove('pulse'), { once: true }); }
}
function sync(s) {
  applyTheme(s);
  $view.querySelectorAll('[data-pick]').forEach(c => { const on = c.dataset.pick === s.selectedVersion; mark(c, on); c.classList.toggle('selected', on); });
  notify();
  $view.querySelectorAll('.theme').forEach(t => { const on = t.dataset.accent === s.accent; mark(t, on); t.classList.toggle('on', on); });
  $view.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('on', String(s[b.dataset.opt]) === b.dataset.val));
  const cs = $view.querySelector('#clip-sum'); if (cs) cs.textContent = clipSummary(s);
  const ck = $view.querySelector('#clip-key'); if (ck && ck.value !== s.clipKey) ck.value = s.clipKey;
  $view.querySelectorAll('[data-toggle]').forEach(t => { const on = !!s[t.dataset.toggle]; t.classList.toggle('on', on); t.setAttribute('aria-checked', on); });
}
subscribe(sync);
$view.addEventListener('click', e => { const p = e.target.closest('[data-pick]'); if (p) { const v = p.dataset.pick, t = p.dataset.type || 'release', a = get().activeProfile; set({ selectedVersion: v, profiles: get().profiles.map(x => x.id === a ? { ...x, version: v, type: t } : x) }); } });
settingsBind($view, set);

// podczas przewijania wstrzymujemy animacje tła i efekty hover (perf.css) - to daje płynne 60 fps
let scrollTimer = 0;
$view.addEventListener('scroll', () => {
  document.body.classList.add('scrolling');
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => document.body.classList.remove('scrolling'), 140);
}, { passive: true });

// dźwięki (po obsłudze zdarzeń widoku, więc stan przełączników jest już aktualny)
document.addEventListener('click', e => {
  if (e.target.closest('.btn-play')) return sfx('play');
  if (e.target.closest('.nav-item')) return sfx('nav');
  const sw = e.target.closest('.switch'); if (sw) return sfx(sw.classList.contains('on') ? 'on' : 'off');
  if (e.target.closest('.card[data-pick],.theme,[data-fav]')) return sfx('select');
  if (e.target.closest('.btn,.tb-btns button,[data-expand],.tab,.pill,.pop-item,.icon-btn')) sfx('click');
});
let lastHover = 0;
document.addEventListener('pointerover', e => {
  const el = e.target.closest('.nav-item,.card,.theme,.btn'); const n = performance.now();
  if (!el || el.contains(e.relatedTarget) || n - lastHover < 90) return;
  lastHover = n; sfx('hover');
});
window.addEventListener('resize', () => moveIndicator($side, current));
attachRipple(document.body); attachLight(document.body);
document.querySelectorAll('[data-win]').forEach(b => b.addEventListener('click', () => window.win?.[b.dataset.win]?.()));

document.getElementById('splash').innerHTML = logoMark(true, 'splash-logo') +
  `<div class="splash-name">${[...'VLOTA'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div><div class="splash-bar"><i></i></div>`;
applyTheme(get());
initLauncher();
initClips();
go('home');
sfx('intro');
setTimeout(() => { document.getElementById('app').classList.add('ready'); document.getElementById('splash').classList.add('hide'); }, 2900);

// Po starcie: sprawdź aktualizacje zainstalowanych modów i powiadom
setTimeout(async () => {
  if (get().checkUpdates === false) return;
  const n = await checkUpdates(); if (!n) return;
  const msg = `Aktualizacje modów (${n}): ${updates[0].title}${n > 1 ? ` i ${n - 1} inne` : ''}`;
  toast(msg); sfx('select');
  if (!document.hasFocus()) { try { new Notification('VLOTA', { body: msg }); } catch (e) { /* powiadomienia systemowe są opcjonalne */ } }
}, 4200);

// Nowości Mojang: sprawdzaj co 10 minut i po powrocie do okna; powiadom o nowych wpisach
let lastNewsCheck = Date.now(), lastIds = '';
const announced = new Set();
async function pollNews(force) {
  lastNewsCheck = Date.now();
  const r = await getNews(force); if (!r.ok) return;
  const ids = r.data.map(n => n.id).join('|'); if (ids === lastIds) return;
  const firstRun = !lastIds; lastIds = ids; if (firstRun) return;
  notify('news');
  const seen = new Set(get().seenNews || []); if (!seen.size || get().news === false) return;
  const fresh = r.data.filter(n => !seen.has(n.id) && !announced.has(n.id)); if (!fresh.length) return;
  fresh.forEach(n => announced.add(n.id));
  const msg = `Nowość od Mojang: ${fresh[0].title}${fresh.length > 1 ? ` (+${fresh.length - 1})` : ''}`;
  toast(msg); sfx('select');
  if (!document.hasFocus()) { try { new Notification('VLOTA', { body: msg }); } catch (e) { /* powiadomienia systemowe są opcjonalne */ } }
}
setTimeout(() => pollNews(false), 6000);
setInterval(() => pollNews(true), 10 * 60 * 1000);
window.addEventListener('focus', () => { if (Date.now() - lastNewsCheck > 5 * 60 * 1000) pollNews(true); });
