import { html } from '../vendor/preact.js';
import { makeLab, LineChart, HBars, curve } from './kit.js';
import { accretionLab as lab } from './logic.js';
import { money, dollars, pct, mult, num, signed } from './fmt.js';
import { accretion } from './math.js';

export default makeLab('accretion', lab, ({ s, r }, compact) => {
  const at = pe => accretion({ ...s, sellerPE: pe }).accretion, pts = curve(6, 40, at), hi = Math.max(4, ...pts.map(p => p[1])), lo = Math.min(-4, ...pts.map(p => p[1]));
  const be = r.breakevenPE;
  return {
    stats: [['EPS change', signed(r.accretion, pct), Math.abs(r.accretion) < 0.05 ? 'Breakeven' : r.accretion > 0 ? 'Accretive' : 'Dilutive'], ['EPS, before and after', `${num(r.eps0, 2)} to ${num(r.eps, 2)}`], ['Synergies to break even', r.synNeeded <= 0 ? 'None' : money(r.synNeeded)]],
    after: html`<p class="small muted">The rest is paid with debt: <b class="mono">${pct(r.debtPct, 0)}</b></p>`,
    main: html`<${HBars} title="What the seller earns, against what each source costs" desc="After tax, per $100 spent"
        mark=${{ value: r.yieldSyn, label: `Seller's yield ${pct(r.yieldSyn)}${s.synergies ? ', with synergies' : ''}` }}
        rows=${[{ label: 'Debt', tag: `${pct(r.debtPct, 0)} of price`, value: r.cost.debt, text: pct(r.cost.debt), fill: 'bay' }, { label: 'Cash', tag: `${pct(s.cashPct, 0)} of price`, value: r.cost.cash, text: pct(r.cost.cash), fill: 'fern' },
          { label: 'Stock', tag: `${pct(s.stockPct, 0)} of price`, value: r.cost.stock, text: pct(r.cost.stock), fill: 'bloom' }, { label: html`<b>Blended cost</b>`, value: r.blended, text: pct(r.blended), fill: 'sun' }]} />
      <${LineChart} title="EPS change at each price paid" ylab="EPS change" xlab="P/E paid for the seller" x=${[6, 40]} y=${[lo * 1.12, hi * 1.12]} xf=${v => `${v}x`} yf=${v => `${num(v)}%`} h=${240}
        desc=${`EPS change falls as the price rises. At ${mult(s.sellerPE)} it is ${pct(r.accretion)}. Breakeven is ${mult(be)}.`} read=${x => `${mult(x)}: ${signed(at(x), pct)}`}
        lines=${[{ pts }]} dots=${[{ x: be, y: 0, fill: 'sun', label: `Breakeven ${mult(be)}`, dy: -12 }, { x: s.sellerPE, y: r.accretion, label: Math.abs(be - s.sellerPE) > 5 ? 'You are here' : '', dy: 24 }]} />`,
    more: !compact && html`<div class="card stack-sm"><h3>How the new EPS is built</h3><div class="tablebox"><table class="fig"><tbody>
      ${[["Buyer's net income", money(500, 1)], ["Seller's net income", money(100, 1)], ['Synergies after tax', signed(r.syn, v => money(v, 1))], ['Interest on new debt after tax', money(-r.interest, 1)], ['Income lost on cash after tax', money(-r.lost, 1)]].map(([a, b]) => html`<tr><td>${a}</td><td>${b}</td></tr>`)}
      <tr class="total"><td>Combined net income</td><td>${money(r.ni, 1)}</td></tr><tr><td>Buyer's shares, plus new shares at ${dollars(r.price)}</td><td>250.0M + ${num(r.newShares, 1)}M</td></tr><tr class="total"><td>Combined EPS</td><td>${dollars(r.eps, 3)}</td></tr></tbody></table></div>
      <p class="small muted">Tax is 25%. Fees and write-ups are left out.</p></div>`,
  };
});
