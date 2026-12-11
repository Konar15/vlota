// Logowanie Microsoft -> Xbox Live -> XSTS -> Minecraft Services. Tokeny odświeżania są szyfrowane (safeStorage).
const { BrowserWindow, safeStorage, app } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
// UWAGA: domyślny CLIENT_ID to publiczny identyfikator używany przez launchery open-source.
// Przed publicznym wydaniem zarejestruj własną aplikację Azure i ustaw VLOTA_CLIENT_ID.
const CLIENT_ID = process.env.VLOTA_CLIENT_ID || '00000000402b5328';
const REDIRECT = 'https://login.live.com/oauth20_desktop.srf', SCOPE = 'XboxLive.signin offline_access';
const TOKEN = 'https://login.live.com/oauth20_token.srf';
const XERR = { 2148916233: 'To konto Microsoft nie ma profilu Xbox. Utwórz go na xbox.com.', 2148916238: 'To konto dziecka: dodaj je do rodziny Microsoft, aby grać.' };
const cache = new Map();

const file = () => path.join(app.getPath('userData'), 'accounts.json');
const read = () => { try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return { active: null, accounts: [] }; } };
const write = d => fs.writeFileSync(file(), JSON.stringify(d, null, 2));
const enc = t => safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(t).toString('base64') : 'p:' + Buffer.from(t).toString('base64');
const dec = s => s.startsWith('e:') ? safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')) : Buffer.from(s.slice(2), 'base64').toString();

async function post(url, body, json = true) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': json ? 'application/json' : 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: json ? JSON.stringify(body) : new URLSearchParams(body).toString() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(XERR[d.XErr] || d.error_description || (d.XErr ? 'Błąd Xbox ' + d.XErr : 'Błąd logowania (HTTP ' + r.status + ')'));
  return d;
}
function authCode(parent) {
  return new Promise((resolve, reject) => {
    const url = 'https://login.live.com/oauth20_authorize.srf?' + new URLSearchParams({ client_id: CLIENT_ID, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPE, prompt: 'select_account' });
    const w = new BrowserWindow({ width: 500, height: 680, parent, modal: !!parent, autoHideMenuBar: true, title: 'Logowanie Microsoft', webPreferences: { partition: 'login-' + Date.now(), nodeIntegration: false, contextIsolation: true } });
    let done = false;
    const check = (e, u) => {
      if (!u.startsWith(REDIRECT)) return;
      e?.preventDefault?.(); done = true;
      const q = new URL(u).searchParams; w.close();
      q.get('code') ? resolve(q.get('code')) : reject(new Error(q.get('error_description') || 'Logowanie nie powiodło się'));
    };
    w.webContents.on('will-redirect', check); w.webContents.on('will-navigate', check); w.webContents.on('did-navigate', (e, u) => check(null, u));
    w.on('closed', () => { if (!done) reject(new Error('Anulowano logowanie')); });
    w.loadURL(url);
  });
}
async function chain(msToken) {
  const xbl = await post('https://user.auth.xboxlive.com/user/authenticate', { Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + msToken }, RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT' });
  const xsts = await post('https://xsts.auth.xboxlive.com/xsts/authorize', { Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.Token] }, RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT' });
  const mc = await post('https://api.minecraftservices.com/authentication/login_with_xbox', { identityToken: `XBL3.0 x=${xsts.DisplayClaims.xui[0].uhs};${xsts.Token}` });
  const pr = await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: { Authorization: 'Bearer ' + mc.access_token } });
  if (pr.status === 404) throw new Error('To konto Microsoft nie posiada Minecrafta: Java Edition.');
  if (!pr.ok) throw new Error('Nie udało się pobrać profilu Minecraft (HTTP ' + pr.status + ')');
  const p = await pr.json();
  return { token: mc.access_token, expires: Date.now() + (mc.expires_in - 120) * 1000, uuid: p.id, name: p.name };
}
function save(uuid, name, refresh) {
  const d = read(), i = d.accounts.findIndex(a => a.id === uuid), a = { id: uuid, name, refresh: enc(refresh) };
  i >= 0 ? d.accounts[i] = a : d.accounts.push(a);
  if (!d.active) d.active = uuid; write(d);
}
const list = () => { const d = read(); return { active: d.active, list: d.accounts.map(({ id, name, offline }) => ({ id, name, offline: !!offline })) }; };

// Konto offline (non-premium): sam nick, bez tokenów. UUID liczony jak w trybie offline serwera/gry (MD5 z "OfflinePlayer:<nick>"),
// dzięki czemu ten sam nick zawsze daje tego samego gracza (ekwipunek, światy).
function offlineUuid(name) {
  const h = crypto.createHash('md5').update('OfflinePlayer:' + name, 'utf8').digest();
  h[6] = (h[6] & 0x0f) | 0x30; h[8] = (h[8] & 0x3f) | 0x80;
  return h.toString('hex');
}
function addOffline(name) {
  name = String(name || '').trim();
  if (!/^\w{3,16}$/.test(name)) throw new Error('Nick: 3–16 znaków (litery, cyfry, _).');
  const d = read(), id = offlineUuid(name), a = { id, name, offline: true }, i = d.accounts.findIndex(x => x.id === id);
  i >= 0 ? d.accounts[i] = a : d.accounts.push(a);
  d.active = id; write(d); return list();
}

async function login(parent) {
  const tok = await post(TOKEN, { client_id: CLIENT_ID, code: await authCode(parent), grant_type: 'authorization_code', redirect_uri: REDIRECT }, false);
  const s = await chain(tok.access_token);
  save(s.uuid, s.name, tok.refresh_token); cache.set(s.uuid, s);
  const d = read(); d.active = s.uuid; write(d); return list();
}
async function session(id) {
  const d = read(); id = id || d.active;
  const acc = d.accounts.find(a => a.id === id);
  if (acc?.offline) return { offline: true, token: acc.id, uuid: acc.id, name: acc.name, expires: Infinity };
  const c = cache.get(id); if (c && c.expires > Date.now()) return c;
  if (!acc) throw new Error('Zaloguj się kontem Microsoft albo dodaj konto offline w zakładce Profile.');
  const tok = await post(TOKEN, { client_id: CLIENT_ID, refresh_token: dec(acc.refresh), grant_type: 'refresh_token', redirect_uri: REDIRECT, scope: SCOPE }, false)
    .catch(() => { throw new Error('Sesja wygasła. Zaloguj się ponownie.'); });
  const s = await chain(tok.access_token);
  if (tok.refresh_token) save(s.uuid, s.name, tok.refresh_token);
  cache.set(id, s); return s;
}
function remove(id) { const d = read(); d.accounts = d.accounts.filter(a => a.id !== id); if (d.active === id) d.active = d.accounts[0]?.id || null; write(d); cache.delete(id); return list(); }
function select(id) { const d = read(); if (d.accounts.some(a => a.id === id)) { d.active = id; write(d); } return list(); }
module.exports = { login, addOffline, session, list, remove, select };
