import { logoMark } from '../components/logo.js';
export const aboutView = () => `<div class="view"><section class="about glass">
  ${logoMark(false,"big")}<h1 style="font-size:34px">VLOTA</h1><p class="muted">Wersja 0.1.0 (MVP interfejsu)</p>
  <p style="max-width:52ch;margin:18px auto 0;color:#c3cbd8">Nowoczesny launcher Minecrafta tworzony od podstaw. Ta wersja prezentuje interfejs i architekturę, a prawdziwe funkcje launchera zostaną dodane w kolejnych etapach.</p>
</section></div>`;
