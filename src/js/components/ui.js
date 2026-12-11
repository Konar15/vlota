export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function attachRipple(root) {
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest('.btn,.nav-item,.card,.theme');
    if (!el) return;
    const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'ripple';
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.overflow = 'hidden';
    el.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
  });
}
let t;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast glass'; document.body.appendChild(el); }
  el.textContent = msg; requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(t); t = setTimeout(() => el.classList.remove('show'), 2200);
}
export const toggle = (id, on) => `<button class="switch ${on ? 'on' : ''}" data-toggle="${id}" role="switch" aria-checked="${on}"></button>`;

export function attachLight(root) {
  let ev = null, raf = 0; // jedna aktualizacja na klatkę zamiast na każde zdarzenie myszy
  root.addEventListener('pointermove', e => {
    ev = e; if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = ev.target.closest?.('.glass,.btn'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (ev.clientX - r.left) + 'px'); el.style.setProperty('--my', (ev.clientY - r.top) + 'px');
    });
  }, { passive: true });
}
