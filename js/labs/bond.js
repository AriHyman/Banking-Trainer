import { html } from '../vendor/preact.js';
import { makeLab, LineChart, curve } from './kit.js';
import { bondLab as lab } from './logic.js';
import { pct, num, bps, signed } from './fmt.js';
import { bondPrice } from './math.js';

export default makeLab('bond', lab, ({ s, r }) => {
  const lo = 0, hi = 16, pts = curve(0.05, hi, y => bondPrice(s.coupon, s.years, y)), slope = -r.price * r.mod / 100;
  const top = Math.max(120, Math.min(pts[0][1], r.price * 1.6, 400)), tan = [[lo, r.price + slope * (lo - s.yield)], [hi, r.price + slope * (hi - s.yield)]];
  return {
    stats: [['Price, per 100 face', num(r.price, 2), r.price > 100.05 ? 'Premium' : r.price < 99.95 ? 'Discount' : 'At par'], ['Modified duration', num(r.mod, 1)], ['Convexity', num(r.convexity, 0)]],
    main: html`<${LineChart} title="Price against yield" ylab="Price per 100 face" xlab="Market yield" x=${[lo, hi]} y=${[0, top]} xf=${v => `${v}%`} yf=${v => num(v)} h=${290}
        desc=${`Price falls as yield rises, along a curve. At ${pct(s.yield)} the price is ${num(r.price, 2)}. After a move of ${bps(s.shock)} the true price is ${num(r.actual, 2)} and the duration estimate is ${num(r.estimate, 2)}.`}
        lines=${[{ pts, label: 'True price' }, { pts: tan, dash: true, label: 'Duration estimate' }]} read=${y => y > 0.05 ? `${pct(y)}: price ${num(bondPrice(s.coupon, s.years, y), 1)}` : ''}
        dots=${[...(s.shock ? [{ x: r.y2, y: r.actual, fill: 'sun', label: `After ${bps(s.shock)}` }] : []), { x: s.yield, y: r.price, label: Math.abs(s.shock) < 200 && s.shock ? '' : 'Now', dy: s.shock > 0 ? -12 : 22 }]} />
      <div class="card"><div class="tablebox"><table class="fig"><thead><tr><th>If yields move ${bps(s.shock)}</th><th>Price</th><th>Change</th></tr></thead><tbody>
        <tr><td>Duration estimate</td><td>${num(r.estimate, 2)}</td><td>${pct(r.estChange)}</td></tr>
        <tr><td>True price</td><td>${num(r.actual, 2)}</td><td>${pct(r.change)}</td></tr>
        <tr class="total"><td>Gap from convexity</td><td>${signed(r.gap, v => num(v, 2))}</td><td>${signed(r.change - r.estChange, v => num(v, 1))} pts</td></tr></tbody></table></div></div>`,
  };
});
