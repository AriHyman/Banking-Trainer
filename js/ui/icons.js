import { html } from '../vendor/preact.js';

/** The AH mark from aribhyman.com. */
export const AHLogo = ({ size = 28, color = '#121212' }) => html`
  <svg width=${size} height=${(size * 160) / 210} viewBox="23 48 210 160" role="img" aria-label="AH">
    <defs><clipPath id="ah-cap"><rect x="0" y="48" width="300" height="160" /></clipPath></defs>
    <g fill="none" stroke=${color} stroke-width="20" stroke-linejoin="miter" stroke-miterlimit="10" clip-path="url(#ah-cap)">
      <polyline points="29.3,219 102,48 119.1,219" />
      <line x1="149.3" y1="37" x2="226.7" y2="219" /><line x1="58.2" y1="151" x2="191.3" y2="131" />
    </g>
  </svg>`;

const PATHS = {
  check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', right: 'M5 12h14M13 6l6 6-6 6', left: 'M19 12H5M11 6l-6 6 6 6',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', flat: 'M5 12h14', mic: 'M12 4a2.5 2.5 0 0 0-2.5 2.5v5a2.5 2.5 0 0 0 5 0v-5A2.5 2.5 0 0 0 12 4zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5',
  stop: 'M7 7h10v10H7z', search: 'M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM15 15l5 5', undo: 'M8 6L4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3',
};
export const Icon = ({ name, size = 20 }) => html`
  <svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${PATHS[name]} /></svg>`;

// A redwood adds a ring a year. A unit's rings fill outward from the center as
// it is learned, so progress reads as growth instead of a percentage badge.
function ringPath(r, seed) {
  const n = 28, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = r * (1 + 0.035 * Math.sin(3 * a + seed) + 0.022 * Math.cos(5 * a - seed * 2));
    pts.push([50 + k * Math.cos(a), 50 + k * Math.sin(a)]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  let d = `M${f(mid(pts[n - 1], pts[0]))}`;
  pts.forEach((p, i) => { d += `Q${f(p)} ${f(mid(p, pts[(i + 1) % n]))}`; });
  return d + 'Z';
}
export function Rings({ value = 0, size = 72, color = 'var(--unit)', seed = 1, dark = false, label }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const line = dark ? 'rgba(255,255,255,.32)' : 'rgba(14,15,12,.3)';
  return html`<svg class="rings" width=${size} height=${size} viewBox="0 0 100 100" role=${label ? 'img' : null}
    aria-label=${label || null} aria-hidden=${label ? null : 'true'}>
    <path d=${ringPath(45, seed)} fill=${dark ? 'rgba(255,255,255,.06)' : '#fff'} stroke=${dark ? 'rgba(255,255,255,.6)' : 'rgba(14,15,12,.75)'} stroke-width="2.5" />
    <path class="ringfill" d=${ringPath(9 + 34 * v, seed)} fill=${color} />
    ${[36, 28, 20, 12].map((r) => html`<path d=${ringPath(r, seed)} fill="none" stroke=${line} stroke-width="1.6" />`)}
    <circle cx="50" cy="50" r="2.8" fill=${dark ? '#fff' : '#0E0F0C'} />
  </svg>`;
}
