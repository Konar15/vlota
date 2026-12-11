const { app, BrowserWindow, ipcMain, shell, globalShortcut, Tray, Menu, nativeImage, Notification } = require('electron');
const path = require('path');
const auth = require('./main/auth'), game = require('./main/game'), mods = require('./main/mods'), news = require('./main/news'), clips = require('./main/clips');
let win, tray = null, quitting = false, inTray = false;
const ICON = path.join(__dirname, 'build', 'icon.png');
app.setAppUserModelId('com.vlota.app');
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); showWin(); } });

// Gdy klipowanie trwa, zamknięcie okna chowa launcher do zasobnika (nagrywanie działa dalej). Po zakończeniu gry launcher sam się zamyka.
function showWin() { inTray = false; tray?.destroy(); tray = null; if (win) { win.show(); win.focus(); } }
function toTray() {
  inTray = true; win.hide();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png')));
  const st = clips.status(); tray.setToolTip(`VLOTA: klipowanie w tle (${st.key})`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Otwórz VLOTA', click: showWin }, { label: 'Zapisz klip teraz', click: () => clips.saveNow() }, { type: 'separator' },
    { label: 'Zakończ', click: () => { quitting = true; app.quit(); } }]));
  tray.on('click', showWin);
  try { new Notification({ title: 'VLOTA działa w tle', body: `Klipowanie jest aktywne (${st.key}). Launcher zamknie się razem z grą.` }).show(); } catch { /* brak powiadomień */ }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 760, minWidth: 920, minHeight: 600,
    frame: false, show: false, backgroundColor: '#141414', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, autoplayPolicy: 'no-user-gesture-required', nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('close', e => { if (!quitting && clips.keepAlive()) { e.preventDefault(); toTray(); } });
  win.on('closed', () => clips.stop());
  clips.init(ev => win?.webContents.send('clips:event', ev));
  clips.onIdle(() => { if (inTray) { quitting = true; app.quit(); } });
  ipcMain.on('win:min', () => win.minimize());
  ipcMain.on('win:max', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
  ipcMain.on('win:close', () => win.close());
}
// Wyszukiwarka modów Modrinth (zapytania idą z procesu głównego, renderer ma ścisłe CSP)
ipcMain.handle('modrinth:search', async (_e, p = {}) => {
  const timer = setTimeout(() => ctl.abort(), 12000), ctl = new AbortController();
  try {
    const facets = [['project_type:mod']];
    if (/^[\w.\-]+$/.test(p.version || '')) facets.push([`versions:${p.version}`]);
    if (['fabric', 'forge', 'neoforge', 'quilt'].includes(p.loader)) facets.push([`categories:${p.loader}`]);
    const url = new URL('https://api.modrinth.com/v2/search');
    url.searchParams.set('query', String(p.query || '').slice(0, 100));
    url.searchParams.set('facets', JSON.stringify(facets));
    url.searchParams.set('index', ['relevance', 'downloads', 'follows', 'updated'].includes(p.sort) ? p.sort : 'relevance');
    url.searchParams.set('limit', '20');
    url.searchParams.set('offset', String(Math.max(0, parseInt(p.offset) || 0)));
    const res = await fetch(url, { headers: { 'User-Agent': 'vlota-launcher/0.2.0' }, signal: ctl.signal });
    if (!res.ok) throw new Error('Modrinth odpowiedział błędem ' + res.status);
    const d = await res.json();
    return { ok: true, total: d.total_hits, hits: d.hits.map(h => ({
      id: h.project_id, slug: h.slug, title: h.title, author: h.author, description: h.description, downloads: h.downloads,
      icon: (h.icon_url || '').startsWith('https://cdn.modrinth.com/') ? h.icon_url : ''
    })) };
  } catch (err) {
    return { ok: false, error: err.name === 'AbortError' ? 'Przekroczono czas oczekiwania' : String(err.message || err) };
  } finally { clearTimeout(timer); }
});
ipcMain.on('open:mod', (_e, slug) => { if (/^[\w\-]+$/.test(slug || '')) shell.openExternal('https://modrinth.com/mod/' + slug); });

const wrap = fn => async (_e, ...a) => { try { return { ok: true, data: await fn(...a) }; } catch (err) { return { ok: false, error: String(err.message || err) }; } };
ipcMain.handle('auth:list', wrap(() => auth.list()));
ipcMain.handle('auth:login', wrap(() => auth.login(win)));
ipcMain.handle('auth:offline', wrap(n => auth.addOffline(n)));
ipcMain.handle('auth:remove', wrap(id => auth.remove(id)));
ipcMain.handle('auth:select', wrap(id => auth.select(id)));
ipcMain.handle('mc:versions', wrap(() => game.versions()));
ipcMain.handle('mc:launch', wrap(o => game.launch(o, (ch, d) => win?.webContents.send(ch, d))));
ipcMain.handle('mods:install', wrap(o => mods.install(o)));
ipcMain.handle('mods:remove', wrap(o => mods.remove(o)));
ipcMain.handle('mods:enable', wrap(o => mods.setEnabled(o)));
ipcMain.handle('mods:check', wrap(o => mods.checkUpdates(o)));
ipcMain.handle('mods:update', wrap(o => mods.update(o)));
ipcMain.handle('mods:resolve', wrap(o => mods.resolve(o)));
ipcMain.handle('news:get', wrap(f => news.get(!!f)));
ipcMain.on('news:open', (_e, u) => news.open(u));
ipcMain.on('clips:config', (_e, c) => clips.config(c));
ipcMain.on('clips:folder', () => clips.openFolder());
ipcMain.handle('clips:list', () => clips.list());
ipcMain.handle('clips:thumb', (_e, n) => clips.thumb(n));
ipcMain.on('clips:open', (_e, n) => clips.open(n));
ipcMain.on('clips:reveal', (_e, n) => clips.reveal(n));
ipcMain.handle('clips:delete', (_e, n) => clips.remove(n));
ipcMain.on('mc:stop', () => game.stop());
ipcMain.on('mc:folder', () => shell.openPath(game.root()));

app.whenReady().then(() => { createWindow(); require('./main/discord').start(); });
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); try { require('./main/discord').stop(); } catch { /* ignoruj */ } });
app.on('window-all-closed', () => app.quit());
