// Przekazuje ustawienia klipów do procesu głównego i pokazuje jego komunikaty (zapisano klip, błąd skrótu itp.).
import { get, subscribe } from '../state.js';
import { toast } from './ui.js';
import { sfx } from './sound.js';

export function initClips() {
  const api = window.clips; if (!api) return; let last = '';
  const push = s => {
    const c = { enabled: s.clipEnabled, seconds: s.clipSeconds, key: s.clipKey, res: s.clipRes, audio: s.clipAudio, mic: s.clipMic, tray: s.clipTray, source: s.clipSource }, j = JSON.stringify(c);
    if (j !== last) { last = j; api.config(c); }
  };
  subscribe(push); push(get());
  api.onEvent(ev => {
    if (ev.type === 'saved') { window.dispatchEvent(new Event('vlota:clip-saved')); toast(`Zapisano klip (${ev.seconds} s)`); sfx('on'); }
    else if (ev.type === 'recording') toast(`Klipowanie aktywne: ${ev.key} zapisuje ostatnie ${ev.seconds} s`);
    else if (ev.type === 'error') toast(ev.error);
    else if (ev.type === 'note') toast(ev.text);
  });
}
