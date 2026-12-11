const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rec', {
  onStart: cb => ipcRenderer.on('rec:start', (_e, d) => cb(d)),
  onRotate: cb => ipcRenderer.on('rec:rotate', (_e, id) => cb(id)),
  segment: (buf, ms, flushId, mime) => ipcRenderer.send('rec:segment', { buf, ms, flushId, mime }),
  ready: mime => ipcRenderer.send('rec:ready', mime), note: t => ipcRenderer.send('rec:note', t),
  fail: m => ipcRenderer.send('rec:fail', String(m)), ended: () => ipcRenderer.send('rec:ended')
});
