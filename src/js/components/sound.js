import { get } from '../state.js';
let ctx;
const ac = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
function tone(f, dur, { type = 'sine', vol = .05, at = 0, to = f, atk = .01 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
}
// Szklany dzwonek: ton podstawowy + wyższe alikwoty o szybszym zaniku (czyste sinusy, bez szumu i bez "buczenia")
const bell = (f, at, dur, vol) => { tone(f, dur, { vol, at }); tone(f * 2, dur * .55, { vol: vol * .28, at }); tone(f * 3.01, dur * .3, { vol: vol * .1, at }); };
const fx = {
  hover: () => tone(1200, .04, { vol: .012 }),
  click: () => tone(700, .07, { vol: .05, to: 520 }),
  nav: () => { tone(440, .12, { vol: .045, to: 660 }); tone(880, .1, { vol: .02, at: .03, to: 1100 }); },
  select: () => { tone(523, .14, { type: 'triangle', vol: .05 }); tone(784, .2, { type: 'triangle', vol: .05, at: .07 }); },
  on: () => tone(520, .14, { vol: .05, to: 880 }),
  off: () => tone(880, .14, { vol: .05, to: 520 }),
  play: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .3, { type: 'triangle', vol: .06, at: i * .07 })),
  // Start: cichy, narastający pad (kwinta) w trakcie składania logo, potem dzwonki C-E-G-C układające się w akord C-dur
  intro: () => {
    tone(131, 1.5, { vol: .04, to: 196, atk: 1 });
    tone(196, 1.5, { vol: .025, to: 294, atk: 1, at: .05 });
    bell(523.25, .9, 1.6, .05); bell(659.25, 1.12, 1.6, .042); bell(783.99, 1.34, 1.8, .042); bell(1046.5, 1.6, 2.2, .04);
  }
};
export const sfx = n => { if (get().sounds === false) return; try { fx[n]?.(); } catch (e) { /* dźwięk nie jest krytyczny */ } };
