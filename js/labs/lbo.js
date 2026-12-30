import { html } from '../vendor/preact.js';
import { makeLab } from './kit.js';
import { lboLab as lab } from './logic.js';
import { money, pct, mult, num } from './fmt.js';
import { Visual } from '../ui/visual.js';

const step = (label, v) => ({ label, value: Math.abs(v), kind: v < 0 ? 'sub' : 'add' });
export default makeLab('lbo', lab, ({ r }, compact) => {
  const max = Math.max(r.debt0, ...r.rows.map(y => y.closingDebt), 1);
  return {
    stats: [['IRR over 5 years', pct(r.irr), r.wiped ? 'Equity wiped out' : ''], ['Money multiple', mult(r.moic, 2)], ['Year 1 interest cover', r.debt0 ? mult(r.coverage) : 'No debt']],
    main: html`<div class="card stack-sm"><h3>Where the return came from</h3>
        ${r.wiped ? html`<p class="note bad">The company sells for ${money(r.ev1)} but owes ${money(r.net1)}. The sponsor's ${money(r.eq0)} is gone.</p>` : html`<${Visual} type="bridge" unit="$M" items=${[{ label: 'Equity paid in', value: r.eq0, kind: 'total' }, step('EBITDA growth', r.parts.growth), step('Exit multiple', r.parts.multiple), step('Debt paid down', r.parts.paydown), { label: 'Equity at exit', value: r.eq1, kind: 'total' }]} />`}</div>
      <figure class="lab-chart"><figcaption><b>Debt left at the end of each year</b><span>$M, and as a multiple of EBITDA</span></figcaption><div class="hb">
        ${[{ year: 0, closingDebt: r.debt0, lev: r.debt0 / r.e0 }, ...r.rows.map(y => ({ ...y, lev: y.debtToEbitda }))].map(y => html`<div class="hb-r"><span>${y.year ? `Year ${y.year}` : 'At close'}</span><b class="mono">${money(y.closingDebt)}, ${mult(y.lev)}</b><i aria-hidden="true"><u style=${`width:${y.closingDebt / max * 100}%;background:var(--bay)`}></u></i></div>`)}</div></figure>`,
    more: !compact && html`<div class="card stack-sm"><h3>Debt schedule, $M</h3><div class="tablebox" tabindex="0" role="region" aria-label="Debt schedule"><table class="fig"><thead><tr><th scope="col">Year</th>${r.rows.map(y => html`<th scope="col">${y.year}</th>`)}</tr></thead><tbody>
      ${[['Opening debt', y => y.openingDebt], ['EBITDA', y => y.ebitda], ['Interest', y => -y.interest], ['Tax at 25%', y => -y.taxes], ['Capex', y => -y.capex], ['Added working capital', y => -y.nwcIncrease], ['Cash to repay debt', y => y.fcf, 1], ['Closing debt', y => y.closingDebt, 1]]
        .map(([l, f, t]) => html`<tr class=${t ? 'total' : ''}><th scope="row">${l}</th>${r.rows.map(y => html`<td>${num(f(y))}</td>`)}</tr>`)}</tbody></table></div>
      <p class="small muted">Revenue starts at $500M. Capex and depreciation are each 3% of revenue. Interest is charged on opening debt, and all spare cash repays debt. Fees are left out.</p></div>`,
  };
});
