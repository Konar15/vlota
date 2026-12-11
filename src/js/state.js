const KEY = 'vlota.settings.v2';
const defaults = { accent: 'vlota', animations: true, autoClose: false, news: true, sounds: true, favorites: [], packs: [], checkUpdates: true, seenNews: [], badge: false, clipEnabled: false, clipSeconds: 30, clipKey: 'F8', clipRes: 720, clipAudio: true, clipMic: true, clipTray: true, clipSource: 'screen', vlotaApi: '', javaPath: '', activeProfile: 'default', profiles: [{ id: 'default', name: 'Domyślny', version: '1.21.4', type: 'release', memory: 4096, jvm: '', loader: 'vanilla', mods: [] }] };
let state = { ...defaults, selectedVersion: '1.21.4' };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { console.warn('Settings load failed', e); }
const subs = new Set();
if (!Array.isArray(state.favorites)) state.favorites = [];
if (!Array.isArray(state.packs)) state.packs = [];
if (!Array.isArray(state.profiles) || !state.profiles.length) state.profiles = defaults.profiles;
if (!['vlota','city','aurora','emerald','violet'].includes(state.accent)) state.accent = 'vlota';
export const get = () => state;
export function set(patch) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Settings save failed', e); }
  subs.forEach(fn => fn(state));
}
export const subscribe = fn => (subs.add(fn), () => subs.delete(fn));
