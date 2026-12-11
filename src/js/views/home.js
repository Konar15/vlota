import { versions, recent } from '../data/mock.js';
import { get, set } from '../state.js';
import { esc, toast } from '../components/ui.js';
import { logoMark } from '../components/logo.js';
import { getNews, openLink, game, accounts, logs, onGame, activeProfile, play, stop } from '../components/launcher.js';

const rays = Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
  return `<line x1="${(500 + c * 120).toFixed(1)}" y1="${(170 + n * 120).toFixed(1)}" x2="${(500 + c * 820).toFixed(1)}" y2="${(170 + n * 820).toFixed(1)}" stroke-width="${i % 2 ? 1 : 2.5}"/>`; }).join('');
const cubes = [[110, 60, .9, 0], [860, 50, .7, 1.2], [190, 255, .6, 2.1], [790, 265, 1, .6], [50, 330, .5, 1.7], [935, 185, .55, 2.6]]
  .map(([x, y, k, d]) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="cube-f" style="animation-delay:-${d}s"><use href="#hcube"/></g></g>`).join('');
const art = `<svg class="hero-art" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="hbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb,var(--accent2) 16%,#0b0c11)"/><stop offset="1" style="stop-color:color-mix(in srgb,var(--accent) 22%,#0b0c11)"/></linearGradient>
<radialGradient id="hglow" cx=".5" cy=".42" r=".55"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.55"/><stop offset=".5" style="stop-color:var(--accent2);stop-opacity:.16"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></radialGradient>
<radialGradient id="hfade" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="hmask"><rect width="1000" height="400" fill="url(#hfade)"/></mask>
<pattern id="hdots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="#fff" opacity=".16"/></pattern>
<g id="hcube"><polygon points="20,0 40,11.5 20,23 0,11.5" style="fill:var(--accent2);fill-opacity:.65"/><polygon points="0,11.5 20,23 20,46 0,34.5" style="fill:var(--accent);fill-opacity:.32"/><polygon points="20,23 40,11.5 40,34.5 20,46" style="fill:var(--accent);fill-opacity:.5"/></g>
</defs>
<rect width="1000" height="400" fill="url(#hbg)"/>
<rect width="1000" height="400" fill="url(#hdots)" mask="url(#hmask)"/>
<rect width="1000" height="400" fill="url(#hglow)"/>
<g mask="url(#hmask)" style="stroke:var(--accent2)" opacity=".34">${rays}</g>
<g fill="none" style="stroke:var(--accent)"><circle cx="500" cy="170" r="130" stroke-opacity=".32"/><circle cx="500" cy="170" r="215" stroke-opacity=".2" stroke-dasharray="3 9"/><circle cx="500" cy="170" r="320" stroke-opacity=".12"/></g>
${cubes}
</svg>`;

const cube = t => `<svg class="vico t-${esc(t)}" viewBox="0 0 40 46" aria-hidden="true"><polygon class="ft" points="20,0 40,11.5 20,23 0,11.5"/><polygon class="fl" points="0,11.5 20,23 20,46 0,34.5"/><polygon class="fr" points="20,23 40,11.5 40,34.5 20,46"/></svg>`;

export function homeView() {
  const s = get();
  const rec = recent.map(id => versions.find(v => v.id === id)).filter(Boolean);
  return `<div class="view home">
  <section class="hero glass">${art}
    ${logoMark(false, 'hero-mark')}
    <h1>VLOTA</h1>
    <p>Twój świat Minecrafta w jednym miejscu. Wybierz wersję i bądź gotowy do gry.</p>
    <div class="hero-row"><button class="btn btn-play" data-play>PLAY</button><div class="sel-info" data-info></div></div>
    <div class="play-bar"><i></i></div><div class="play-msg" data-msg></div>
  </section>
  <section class="console glass" data-console hidden><div class="console-head"><span>Konsola gry</span><button class="btn sm" data-stop>Zatrzymaj grę</button></div><pre></pre></section>
  <div class="section-head"><h2>Ostatnio używane</h2></div>
  <div class="grid">${rec.map(v => `<div class="card glass vcard ${v.id === s.selectedVersion ? 'selected' : ''}" data-pick="${v.id}">
    ${cube(v.type)}<h3>${esc(v.id)}</h3><span class="muted">${esc(v.note)}</span><span class="chip rel">${v.type}</span></div>`).join('')}</div>
  ${s.news ? `<div class="section-head"><h2>Nowości o Minecrafcie</h2><span class="muted">źródło: Mojang</span></div><div class="news" id="news-list">${'<div class="card glass skel"></div>'.repeat(5)}</div>` : ''}
  </div>`;
}
let off;
export function homeBind(root) {
  off?.(); const q = x => root.querySelector(x);
  const paint = kind => {
    const btn = q('[data-play]'); if (!btn) return;
    const c = q('[data-console]'), pre = c.querySelector('pre');
    c.hidden = !logs.length; if (logs.length) { pre.textContent = logs.slice(-60).join('\n'); pre.scrollTop = 1e9; }
    if (kind === 'news') { getNews().then(r => renderNews(root, r)); return; }
    if (kind === 'log') return;
    const p = activeProfile(), acc = accounts.list.find(a => a.id === accounts.active);
    const busy = ['auth', 'download', 'loader'].includes(game.state), run = game.state === 'running';
    btn.textContent = !acc ? 'ZALOGUJ SIĘ' : busy ? 'PRZYGOTOWANIE…' : run ? 'W GRZE' : 'PLAY'; btn.disabled = busy || run;
    q('[data-info]').innerHTML = `Profil <b>${esc(p.name)}</b> · Minecraft <b>${esc(p.version)}</b>${acc ? `<br>Konto: <b>${esc(acc.name)}</b>${acc.offline ? ' <span class="chip">offline</span>' : ''}` : ''}`;
    const bar = q('.play-bar'); bar.classList.toggle('on', busy); bar.firstElementChild.style.width = (['auth', 'loader'].includes(game.state) ? 8 : game.pct) + '%';
    const m = q('[data-msg]'); m.classList.toggle('err', game.state === 'error');
    m.textContent = game.state === 'error' ? game.error : game.state === 'auth' ? 'Logowanie do Minecrafta…' : game.state === 'loader' ? `Instalowanie ${game.task}…` : busy ? `Pobieranie plików gry (${game.task}) ${game.pct}%` : run ? 'Gra jest uruchomiona' : '';
  };
  off = onGame(paint); paint('status');
  q('[data-play]').addEventListener('click', async () => {
    if (!accounts.list.length) { toast('Zaloguj się lub wpisz nick offline w zakładce Profile'); document.querySelector('[data-route="profiles"]')?.click(); return; }
    play();
  });
  q('[data-stop]').addEventListener('click', stop);
  const nl = q('#news-list');
  if (nl) {
    nl.addEventListener('click', e => {
      if (e.target.closest('[data-news-retry]')) { nl.innerHTML = '<div class="card glass skel"></div>'.repeat(5); return loadNews(root, true); }
      const c = e.target.closest('[data-link]'); if (c) openLink(c.dataset.link);
    });
    loadNews(root);
  }
}
const fmtDate = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }); };
const newsCard = n => `<article class="card glass ncard" ${n.link ? `data-link="${esc(n.link)}"` : ''}>
  ${n.image ? `<img src="${esc(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ncard-ph">${cube('release')}</div>`}
  <div class="ncard-body"><div class="ncard-meta"><span class="ncard-tags">${n.isNew ? '<span class="chip new">NOWE</span>' : ''}<span class="chip">${esc(n.category)}</span></span><span class="muted">${esc(fmtDate(n.date))}</span></div>
  <h3>${esc(n.title)}</h3><p class="muted">${esc(n.text)}</p>${n.link ? '<span class="ncard-more">Czytaj więcej →</span>' : ''}</div></article>`;
function renderNews(root, r) {
  const box = root.querySelector('#news-list'); if (!box?.isConnected) return;
  const seen = new Set(get().seenNews || []), first = !seen.size;
  box.innerHTML = r.ok && r.data.length ? r.data.map(n => newsCard({ ...n, isNew: !first && !seen.has(n.id) })).join('')
    : `<div class="empty glass" style="grid-column:1/-1"><h3>Nie udało się pobrać nowości</h3><p class="muted">${esc(r.error || 'Brak wiadomości.')}</p><button class="btn" data-news-retry>Spróbuj ponownie</button></div>`;
  if (r.ok && r.data.length) setTimeout(() => {   // po kilku sekundach na Home wpisy uznajemy za przeczytane
    if (!box.isConnected) return;
    const cur = get().seenNews || [], ids = r.data.map(n => n.id);
    if (ids.some(i => !cur.includes(i))) set({ seenNews: [...new Set([...ids, ...cur])].slice(0, 60) });
  }, 4000);
}
async function loadNews(root, force) { renderNews(root, await getNews(force)); }
