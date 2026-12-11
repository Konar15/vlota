// Ukryte okno nagrywające: ciągłe segmenty po 3 s. Każdy segment to samodzielny plik, więc później da się je skleić bez ponownego kodowania.
const SEG = 3000; let stream = null, mic = null, ctx = null, cur = null, timer = 0, mime = '', cfg = null;
const gum = audio => navigator.mediaDevices.getUserMedia({
  audio: audio ? { mandatory: { chromeMediaSource: 'desktop' } } : false,
  video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: cfg.sourceId, maxWidth: cfg.w, maxHeight: cfg.h, maxFrameRate: 30 } }
});
const pick = audio => (audio ? ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'] : ['video/webm;codecs=h264', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8']).find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';
function make() {
  const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: cfg.bps, audioBitsPerSecond: 128000 });
  const parts = [], t0 = performance.now(); r.flushId = 0;
  r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  r.onstop = async () => {
    const ms = Math.round(performance.now() - t0);
    const buf = parts.length ? new Uint8Array(await new Blob(parts).arrayBuffer()) : new Uint8Array(0);
    window.rec.segment(buf, ms, r.flushId, mime);
  };
  r.start(); return r;
}
function rotate(id) { if (!cur) return; const old = cur; cur = make(); old.flushId = id || 0; old.stop(); } // nowy nagrywa już zanim stary się zatrzyma, więc bez dziur
function stop() { clearInterval(timer); try { cur && cur.state !== 'inactive' && cur.stop(); } catch { /* ignoruj */ } [stream, mic].forEach(x => x && x.getTracks().forEach(t => t.stop())); ctx && ctx.close().catch(() => {}); cur = null; }
window.rec.onRotate(rotate);
window.rec.onStart(async d => {
  cfg = d;
  try { stream = await gum(d.audio); }
  catch (e) {
    if (!d.audio) return window.rec.fail(e.message || e);
    try { stream = await gum(false); window.rec.note('Nie udało się nagrać dźwięku. Klipy będą bez dźwięku.'); } catch (e2) { return window.rec.fail(e2.message || e2); }
  }
  stream.getVideoTracks()[0].addEventListener('ended', () => { stop(); window.rec.ended(); });
  if (d.mic) { // mikrofon: osobne źródło, miksowane z dźwiękiem systemu do jednej ścieżki
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false }, video: false }); }
    catch { window.rec.note('Brak dostępu do mikrofonu. W Windows: Ustawienia → Prywatność → Mikrofon → zezwól aplikacjom klasycznym.'); }
  }
  if (mic) {
    ctx = new AudioContext(); const dest = ctx.createMediaStreamDestination();
    if (stream.getAudioTracks().length) ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(dest);
    ctx.createMediaStreamSource(mic).connect(dest); await ctx.resume();
    stream = new MediaStream([...stream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
  }
  mime = pick(stream.getAudioTracks().length > 0); cur = make(); timer = setInterval(() => rotate(0), SEG); window.rec.ready(mime);
});
