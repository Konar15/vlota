import { logoMark } from './logo.js';
const icons = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  profiles: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  versions: '<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/>',
  mods: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  clips: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'
};
export const routes = [['home', 'Home'], ['profiles', 'Profile'], ['versions', 'Versions'], ['mods', 'Mods'], ['clips', 'Klipy'], ['settings', 'Settings'], ['about', 'About']];
export function renderSidebar(el, active, onNav) {
  el.innerHTML = `<div class="brand">${logoMark(false,"mini")}<span class="brand-name">VLOTA</span></div>` +
    routes.map(([id, label]) => `<button class="nav-item ${id === active ? 'active' : ''}" data-route="${id}"><svg viewBox="0 0 24 24">${icons[id]}</svg><span class="nav-label">${label}</span>${id === 'mods' ? '<span class="nav-badge" hidden></span>' : ''}</button>`).join('') +
    `<div class="sidebar-foot nav-label">v0.1.0 MVP</div><i class="nav-ind"></i>`;
  requestAnimationFrame(() => moveIndicator(el, active));
  el.onclick = e => { const b = e.target.closest('[data-route]'); if (b) onNav(b.dataset.route); };
}

export function moveIndicator(el, route) {
  const b = el.querySelector(`[data-route="${route}"]`), i = el.querySelector('.nav-ind');
  if (b && i) { i.style.height = b.offsetHeight * .56 + 'px'; i.style.transform = `translateY(${b.offsetTop + b.offsetHeight * .22}px)`; }
}
