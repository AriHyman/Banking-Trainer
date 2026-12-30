// The redwood scenery, drawn in code: rows of trunks fading into fog, with a
// trail climbing between them. Decoration only.
import { html } from '../vendor/preact.js';

const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const W = 1440, H = 620;

function trunk(x, w, top, base, flare) {
  const l = x - w / 2, r = x + w / 2, t = w * 0.36;
  return `M${x - t} ${top}L${l} ${base - 150}Q${l - 1} ${base - 40} ${l - flare} ${base}L${r + flare} ${base}Q${r + 1} ${base - 40} ${r} ${base - 150}L${x + t} ${top}Z`;
}
function row(n, seed, w0, w1, base, skip) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5 + (rnd(seed + i) - 0.5) * 0.7) / n) * W, w = w0 + rnd(seed + i * 3 + 1) * (w1 - w0);
    if (skip && x > skip[0] && x < skip[1]) continue;
    out.push({ x, w, d: trunk(x, w, -20, base + rnd(seed + i * 7) * 24, w * 0.35) });
  }
  return out;
}
const FAR = row(30, 5, 7, 16, 470), MID = row(15, 40, 20, 38, 520, [600, 780]), NEAR = [[1010, 74], [1236, 118], [1400, 66], [30, 60]];

export const Forest = () => html`<svg class="forest" viewBox=${`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A5140" /><stop offset=".62" stop-color="#5E8A70" /><stop offset="1" stop-color="#1B3A2C" /></linearGradient>
    <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1D1512" /><stop offset=".55" stop-color="#5A2C1D" /><stop offset=".85" stop-color="#A3502F" /><stop offset="1" stop-color="#6E3521" /></linearGradient>
    <linearGradient id="midb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1A3528" /><stop offset="1" stop-color="#3B5A41" /></linearGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3F6D8" stop-opacity=".42" /><stop offset="1" stop-color="#F3F6D8" stop-opacity="0" /></linearGradient>
  </defs>
  <rect width=${W} height=${H} fill="url(#fog)" />
  ${FAR.map((t) => html`<path d=${t.d} fill="#3D6B53" opacity=".55" />`)}
  <g class="rays"><path d="M980 -20L1070 -20L880 520L640 520Z" fill="url(#ray)" /><path d="M1150 -20L1190 -20L1080 520L960 520Z" fill="url(#ray)" /><path d="M760 -20L800 -20L600 480L480 480Z" fill="url(#ray)" opacity=".7" /></g>
  <path d=${`M0 470Q300 430 640 462T${W} 440V${H}H0Z`} fill="#24483A" />
  ${MID.map((t) => html`<path d=${t.d} fill="url(#midb)" />`)}
  <path d=${`M0 520Q380 470 760 512T${W} 490V${H}H0Z`} fill="#17342A" />
  <path class="trailpath" d="M560 640C640 590 880 588 890 552S720 520 728 498S812 478 806 462" fill="none" stroke="#D9C9A4" stroke-width="13" stroke-linecap="round" opacity=".5" />
  <path d="M560 640C640 590 880 588 890 552" fill="none" stroke="#E6D9BA" stroke-width="26" stroke-linecap="round" opacity=".32" />
  ${NEAR.map(([x, w]) => html`<g><path d=${trunk(x, w, -20, 590, w * 0.5)} fill="url(#bark)" />
    ${[0.24, 0.42, 0.6, 0.76].map((f, i) => html`<path d=${`M${x - w * 0.36 + w * 0.72 * f} -20L${x - w / 2 + w * f + (i - 1.5) * 2} 560`} stroke="#160E0B" stroke-width=${1.5 + rnd(x + i) * 2.5} opacity=".5" fill="none" />`)}</g>`)}
  <path d=${`M0 584Q200 548 480 588T980 580T${W} 566V${H}H0Z`} fill="#0B1A14" />
  ${[...Array(26)].map((_, i) => { const x = i < 10 ? i * 46 - 6 : 960 + (i - 10) * 31, y = 604 - rnd(i) * 14, s = 0.7 + rnd(i + 50) * 0.7; return html`<path transform=${`translate(${x} ${y}) scale(${s})`} d="M0 10C-6-10-22-22-40-22C-28-14-14-4-5 10C-10-16-16-34-24-46C-8-36-2-16 0 6C2-16 10-38 26-48C18-32 12-14 6 10C14-6 30-16 42-16C26-8 14 0 8 10Z" fill=${i % 3 ? '#12291F' : '#1D4030'} />`; })}
</svg>`;
