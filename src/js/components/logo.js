let n = 0;
const R = 283, rad = d => d * Math.PI / 180;
const pt = d => `${(R * Math.cos(rad(d))).toFixed(1)} ${(R * Math.sin(rad(d))).toFixed(1)}`;
const sector = a => `M0 0L${pt(a)}A${R} ${R} 0 0 1 ${pt(a + 90)}Z`;
// płatki (ćwiartki koła): [x wierzchołka, y wierzchołka, kąt początkowy]
const PETALS = [[450, 240, 135], [655, 445, 225], [453, 657, 315], [246, 449, 45]];

/** Logo VLOTA: cztery płatki, słońce i dwie skrzyżowane belki (X). animate=true uruchamia animację startową. */
export function logoMark(animate = false, cls = '') {
  const id = ++n;
  return `<svg class="logo ${animate ? 'anim' : ''} ${cls}" viewBox="40 35 830 1010" aria-label="VLOTA" role="img">
  <defs>
    <linearGradient id="vp${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a46"/><stop offset="1" stop-color="#ff5f3f"/></linearGradient>
    <linearGradient id="vs${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3030"/><stop offset=".35" stop-color="#ff503a"/><stop offset=".7" stop-color="#ff7043"/><stop offset="1" stop-color="#ff7a46"/></linearGradient>
    <linearGradient id="vb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8c4c"/><stop offset=".5" stop-color="#ff3331"/><stop offset="1" stop-color="#ff8a4b"/></linearGradient>
    <radialGradient id="vf${id}"><stop offset="0" stop-color="#fff3df" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb070" stop-opacity=".45"/><stop offset="1" stop-color="#ff5a3c" stop-opacity="0"/></radialGradient>
  </defs>
  ${PETALS.map(([x, y, a], i) => `<g transform="translate(${x} ${y})"><path class="petal" style="--d:${(i * .12).toFixed(2)}s" d="${sector(a)}" fill="url(#vp${id})"/></g>`).join('')}
  <g transform="translate(450 505)"><circle class="sun" r="255" fill="url(#vs${id})"/></g>
  <g transform="translate(361 690) rotate(-36.4)"><rect class="bar" style="--d:1.1s" x="-78.5" y="-371" width="157" height="742" fill="url(#vb${id})"/></g>
  <g transform="translate(541 691) rotate(36.4)"><rect class="bar" style="--d:1.3s" x="-78.5" y="-371" width="157" height="742" fill="url(#vb${id})"/></g>
  <circle class="flare" cx="451" cy="690" r="90" fill="url(#vf${id})"/>
</svg>`;
}
