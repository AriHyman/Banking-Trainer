import { html } from '../vendor/preact.js';
import { makeLab, useWidth, ticks } from './kit.js';
import { footballLab as lab } from './logic.js';
import { money, dollars, pct, mult, signed } from './fmt.js';

const FILL = ['sun', 'bay', 'bloom', 'fern', 'ember'];
function Field({ s, r }) {
  const [ref, w] = useWidth(), P = 14, row = 56, T = 34, h = T + row * 5 + 28, lo = Math.min(8, ...r.bars.map(b => b.lo)), hi = Math.max(42, ...r.bars.map(b => b.hi)), X = v => P + (v - lo) / (hi - lo) * (w - 2 * P);
  const ox = X(s.offer);
  return html`<figure class="lab-chart"><figcaption><b>Value per share by method</b><span>$ per share</span></figcaption><div ref=${ref}>
    <svg width=${w} height=${h} role="img" aria-label=${`Your offer is ${dollars(s.offer)}. ${r.bars.map(b => `${b.label}: ${dollars(b.lo)} to ${dollars(b.hi)}${b.inside ? ', offer inside' : b.below ? ', offer below' : ', offer above'}`).join('. ')}`}>
      ${ticks(lo, hi, w < 420 ? 4 : 7).map(v => html`<g class="ax"><line x1=${X(v)} x2=${X(v)} y1=${T} y2=${h - 24} /><text x=${X(v)} y=${h - 6} text-anchor="middle">$${v}</text></g>`)}
      <line x1=${ox} x2=${ox} y1=${T - 6} y2=${h - 24} stroke="var(--ink)" stroke-width="2.5" />
      ${r.bars.map((b, i) => { const y = T + i * row; return html`<g><text class="bl" x=${P} y=${y + 16}>${b.label}</text><text class="dl" x=${w - P} y=${y + 16} text-anchor="end" style="font-weight:400">${dollars(b.lo)} to ${dollars(b.hi)}</text>
        <rect class="bar" x=${X(b.lo)} y=${y + 23} width=${Math.max(2, X(b.hi) - X(b.lo))} height="20" rx="4" style=${`fill:var(--${FILL[i]})`} />
        <line x1=${ox} x2=${ox} y1=${y + 23} y2=${y + 43} stroke="var(--ink)" stroke-width="2.5" /></g>`; })}
      <g><rect x=${Math.min(w - 96, Math.max(0, ox - 48))} y="2" width="96" height="24" rx="12" fill="var(--ink)" /><text x=${Math.min(w - 48, Math.max(48, ox))} y="19" text-anchor="middle" style="fill:var(--page);font-weight:600;font-size:13px">Offer ${dollars(s.offer)}</text></g>
    </svg></div></figure>`;
}
export default makeLab('football-field', lab, ({ s, r }, compact) => ({
  stats: [['Premium to $20.00', signed(r.premium, v => pct(v, 0))], ['EV / EBITDA', mult(r.multiple)], ['Inside', `${r.inside} of 5`]],
  main: html`<${Field} s=${s} r=${r} />`,
  more: !compact && html`<div class="card stack-sm"><h3>What each bar rests on</h3><div class="tablebox"><table class="fig words"><thead><tr><th scope="col">Method</th><th scope="col">Built from</th><th scope="col">Your offer is</th></tr></thead><tbody>
    ${r.bars.map(b => html`<tr><td>${b.label}</td><td style="font-family:var(--sans)">${b.note}</td><td style="font-family:var(--sans)">${b.inside ? 'inside' : b.below ? 'below' : 'above'}</td></tr>`)}</tbody></table></div>
    <p class="small muted">Your offer values the equity at ${money(r.equity)} and the whole company at ${money(r.ev)}. There are 50M shares and revenue is $1,000M.</p></div>`,
}));
