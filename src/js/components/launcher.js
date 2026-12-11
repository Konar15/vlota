// Stan launchera po stronie interfejsu: konta, status gry, konsola i lista wersji.
import { get, set } from '../state.js';
import { versions as mock } from '../data/mock.js';

const api = window.launcher;
export const game = { state: 'idle', pct: 0, task: '', error: '' };
export const accounts = { active: null, list: [] };
export const logs = [];
let cached = null;
const subs = new Set();
export const onGame = fn => (subs.add(fn), () => subs.delete(fn));
export const notify = k => subs.forEach(f => f(k || 'status'));

let runStart = 0, runPid = null, launchPid = null, ticker = null;
const addTime = (id, ms) => ms > 0 && set({ profiles: get().profiles.map(p => p.id === id ? { ...p, playtime: (p.playtime || 0) + ms } : p) });
const commit = () => { const n = Date.now(); addTime(runPid, n - runStart); runStart = n; };
const startClock = () => { runStart = Date.now(); runPid = launchPid; clearInterval(ticker); ticker = setInterval(commit, 60000); };
const stopClock = () => { if (ticker) { commit(); clearInterval(ticker); ticker = null; } };
export const fmtTime = ms => { const m = Math.floor((ms || 0) / 60000), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };

export function initLauncher() {
  api?.onStatus(d => { Object.assign(game, { error: '', pct: 0, task: '' }, d); if (d.state === 'running') startClock(); if (d.state === 'idle' || d.state === 'error') { cached = null; stopClock(); } notify('status'); });
  api?.onLog(l => { logs.push(l); if (logs.length > 200) logs.shift(); notify('log'); });
  loadAccounts();
}
export async function loadAccounts() { const r = await api?.accounts(); if (r?.ok) Object.assign(accounts, r.data); notify('accounts'); }
async function acct(call) { const r = await call(); if (r.ok) { Object.assign(accounts, r.data); notify('accounts'); } return r; }
export const loginMs = () => api ? acct(() => api.login()) : Promise.resolve({ ok: false, error: 'Niedostępne w tym środowisku' });
export const loginOffline = nick => api?.loginOffline ? acct(() => api.loginOffline(nick)) : Promise.resolve({ ok: false, error: 'Niedostępne w tym środowisku' });
export const removeAccount = id => acct(() => api.removeAccount(id));
export const selectAccount = id => acct(() => api.selectAccount(id));

export async function getVersions() {
  if (cached) return cached;
  const r = await api?.versions();
  cached = r?.ok ? r.data : mock.map(v => ({ ...v, type: v.type === 'legacy' ? 'release' : v.type, installed: false }));
  return cached;
}
export const activeProfile = () => { const s = get(); return s.profiles.find(p => p.id === s.activeProfile) || s.profiles[0]; };
export async function play() {
  if (!api) return;
  launchPid = activeProfile().id;
  Object.assign(game, { state: 'auth', error: '', pct: 0, task: '' }); notify();
  const r = await api.launch({ accountId: accounts.active, profile: activeProfile(), javaPath: get().javaPath, badge: false, badgeApi: get().vlotaApi });
  if (!r.ok) { Object.assign(game, { state: 'error', error: r.error }); notify(); }
}
export const updates = [];
export async function checkUpdates() {
  const profiles = get().profiles.filter(p => (p.mods || []).length && ['fabric', 'quilt'].includes(p.loader))
    .map(p => ({ id: p.id, version: p.version, loader: p.loader, mods: p.mods.map(m => ({ id: m.id, title: m.title, versionId: m.versionId })) }));
  if (!profiles.length || !api || !window.modrinth?.checkUpdates) return null;
  const r = await window.modrinth.checkUpdates({ profiles });
  if (!r.ok) return null;
  updates.splice(0, updates.length, ...r.data); notify('updates'); return updates.length;
}
export function dropUpdate(pid, mid) { const i = updates.findIndex(u => u.profileId === pid && u.modId === mid); if (i >= 0) { updates.splice(i, 1); notify('updates'); } }
let newsCache = null;
export async function getNews(force) {
  if (newsCache && !force) return newsCache;
  const r = await api?.news(!!force);
  if (r?.ok) { newsCache = r; return r; }
  return newsCache || r || { ok: false, error: 'Niedostępne w tym środowisku' };
}
export const openLink = u => api?.openLink(u);
export const stop = () => api?.stop();
