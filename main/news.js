// Nowości o Minecrafcie z oficjalnego kanału Mojang (ten sam, z którego korzysta launcher Mojang).
const BASE = 'https://launchercontent.mojang.com', TTL = 15 * 60 * 1000;
let cache = { t: 0, data: null };
const okHost = h => /(^|\.)(minecraft\.net|mojang\.com)$/.test(h);
function safeUrl(u, imageOnly) {
  if (!u) return '';
  try { const x = new URL(String(u || ''), BASE); return x.protocol === 'https:' && (imageOnly ? x.hostname === 'launchercontent.mojang.com' : okHost(x.hostname)) ? x.href : ''; } catch { return ''; }
}
function normalize(json) {
  if (!json || !Array.isArray(json.entries)) throw new Error('Nieoczekiwany format newsów Mojang');
  return json.entries.filter(e => e && e.title).map(e => ({
    id: String(e.id || e.title), title: String(e.title).slice(0, 140), text: String(e.text || '').slice(0, 400),
    category: String(e.category || 'Minecraft').slice(0, 40), date: String(e.date || '').slice(0, 10),
    image: safeUrl((e.newsPageImage || e.playPageImage || {}).url, true), link: safeUrl(e.readMoreLink, false)
  })).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
}
async function get(force) {
  if (!force && cache.data && Date.now() - cache.t < TTL) return cache.data;
  let json = null;
  for (const p of ['/v2/news.json', '/news.json']) {
    try { const r = await fetch(BASE + p, { headers: { 'User-Agent': 'vlota-launcher/0.3.0' }, signal: AbortSignal.timeout(10000) }); if (r.ok) { json = await r.json(); break; } } catch { /* następny adres */ }
  }
  if (!json && cache.data) return cache.data;
  if (!json) throw new Error('Nie udało się pobrać nowości (sprawdź połączenie).');
  cache = { t: Date.now(), data: normalize(json) }; return cache.data;
}
function open(u) { const url = safeUrl(u, false); if (url) require('electron').shell.openExternal(url); }
module.exports = { get, open, normalize };
