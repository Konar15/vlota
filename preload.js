const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('win', {
  minimize: () => ipcRenderer.send('win:min'),
  maximize: () => ipcRenderer.send('win:max'),
  close: () => ipcRenderer.send('win:close')
});
contextBridge.exposeInMainWorld('modrinth', {
  search: p => ipcRenderer.invoke('modrinth:search', p),
  open: slug => ipcRenderer.send('open:mod', slug),
  install: o => ipcRenderer.invoke('mods:install', o), uninstall: o => ipcRenderer.invoke('mods:remove', o),
  setEnabled: o => ipcRenderer.invoke('mods:enable', o), checkUpdates: o => ipcRenderer.invoke('mods:check', o), update: o => ipcRenderer.invoke('mods:update', o),
  resolve: o => ipcRenderer.invoke('mods:resolve', o)
});
contextBridge.exposeInMainWorld('clips', {
  config: c => ipcRenderer.send('clips:config', c), openFolder: () => ipcRenderer.send('clips:folder'),
  list: () => ipcRenderer.invoke('clips:list'), thumb: n => ipcRenderer.invoke('clips:thumb', n), open: n => ipcRenderer.send('clips:open', n),
  reveal: n => ipcRenderer.send('clips:reveal', n), remove: n => ipcRenderer.invoke('clips:delete', n),
  onEvent: cb => ipcRenderer.on('clips:event', (_e, d) => cb(d))
});
contextBridge.exposeInMainWorld('launcher', {
  accounts: () => ipcRenderer.invoke('auth:list'), login: () => ipcRenderer.invoke('auth:login'), loginOffline: n => ipcRenderer.invoke('auth:offline', n),
  removeAccount: id => ipcRenderer.invoke('auth:remove', id), selectAccount: id => ipcRenderer.invoke('auth:select', id),
  versions: () => ipcRenderer.invoke('mc:versions'), launch: o => ipcRenderer.invoke('mc:launch', o),
  stop: () => ipcRenderer.send('mc:stop'), news: force => ipcRenderer.invoke('news:get', !!force), openLink: u => ipcRenderer.send('news:open', u), openFolder: () => ipcRenderer.send('mc:folder'),
  onStatus: cb => ipcRenderer.on('game:status', (_e, d) => cb(d)), onLog: cb => ipcRenderer.on('game:log', (_e, d) => cb(d))
});
