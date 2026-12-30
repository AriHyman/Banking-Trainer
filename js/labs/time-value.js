import { html } from '../vendor/preact.js';
import { makeLab, LineChart, curve, useWidth } from './kit.js';
import { timeValue as lab } from './logic.js';
import { money, pct, mult, num } from './fmt.js';
import { pvFlows } from './math.js';

function Flows({ r }) {
  const [ref, w] = useWidth(), h = 210, n = r.flows.length, L = 6, T = 24, B = 26;
  const hi = Math.max(...r.flows), lo = Math.min(...r.flows), Y = v => T + (hi - v) / (hi - lo || 1) * (h - T - B), bw = (w - 2 * L) / n, few = n <= 8;
  return html`<figure class="lab-chart"><figcaption><b>Cash each year, and what it is worth today</b></figcaption><div ref=${ref}>
    <svg width=${w} height=${h} role="img" aria-label=${`Cash flows by year. ${r.flows.map((f, t) => `Year ${t}: ${money(f)}, worth ${money(r.pvs[t], 1)} today`).join('. ')}`}>
      ${r.flows.map((f, t) => { const x = L + t * bw + 2, b = Math.max(3, bw - 4), pv = r.pvs[t], y = Math.min(Y(0), Y(f)); return html`<g>
        <rect class="bar" x=${x} y=${y} width=${b} height=${Math.abs(Y(f) - Y(0))} rx="2" style=${`fill:${f < 0 ? 'var(--ember)' : 'var(--sheet)'};stroke-dasharray:${f < 0 ? 'none' : '3 3'}`} />
        ${t > 0 && html`<rect class="bar" x=${x} y=${Y(pv)} width=${b} height=${Y(0) - Y(pv)} rx="2" style="fill:var(--fern)" />`}
        ${(few || t === 0) && html`<text class="bl" x=${x + b / 2} y=${t ? Y(pv) + (Y(0) - Y(pv) > 22 ? 16 : -4) : Y(f) - 6} text-anchor=${few ? 'middle' : 'start'} style=${t && Y(0) - Y(pv) > 22 ? 'stroke:none' : ''}>${num(pv, few ? 0 : 0)}</text>`}
        ${(few || t % 5 === 0) && html`<text x=${x + b / 2} y=${h - 6} text-anchor="middle">${t ? (few && w > 420 ? `Year ${t}` : t) : few ? 'Today' : 0}</text>`}</g>`; })}
      <line x1=${L} x2=${w - L} y1=${Y(0)} y2=${Y(0)} stroke="var(--ink)" /></svg></div>
    <div class="lab-legend"><span><i class="lab-key" style="background:var(--ember)"></i>Paid today</span><span><i class="lab-key" style="border-style:dashed"></i>Cash received</span><span><i class="lab-key" style="background:var(--fern)"></i>Worth today, $M</span></div></figure>`;
}

export default makeLab('time-value', lab, ({ s, r }) => {
  const pts = curve(0, 40, x => pvFlows(r.flows, x)), hi = Math.max(20, pts[0][1]), lo = Math.min(-20, pts[pts.length - 1][1]), pad = (hi - lo) * 0.08;
  return {
    stats: [['NPV', money(r.npv, 1), r.npv > 0.3 ? 'Worth more than it costs' : r.npv < -0.3 ? 'Costs more than it is worth' : 'Breakeven'], ['IRR', pct(r.irr)], ['Money back', mult(r.multiple, 2)]],
    main: html`<${LineChart} title="NPV at every discount rate" ylab="NPV, $M" xlab="Discount rate" x=${[0, 40]} y=${[lo - pad, hi + pad]} xf=${v => `${v}%`} yf=${v => num(v)}
        desc=${`NPV falls as the discount rate rises. At ${pct(s.rate)} it is ${money(r.npv, 1)}. It crosses zero at the IRR, ${pct(r.irr)}.`}
        lines=${[{ pts }]} read=${x => `${pct(x)}: NPV ${money(pvFlows(r.flows, x), 1)}`}
        dots=${[{ x: r.irr, y: 0, label: `IRR ${pct(r.irr)}`, fill: 'sun', dy: -12 }, { x: s.rate, y: r.npv, label: Math.abs(s.rate - r.irr) > 4 ? 'You are here' : '' }]} />
      <${Flows} r=${r} />`,
  };
});
