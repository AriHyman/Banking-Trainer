import { html } from '../vendor/preact.js';
import { makeLab, Seg } from './kit.js';
import { dcfLab as lab } from './logic.js';
import { money, dollars, pct, mult, num } from './fmt.js';
import { dcfGrid } from './math.js';

const ROWS = [['Revenue', 'revenue'], ['EBIT', 'ebit'], ['Tax at 25%', 'taxes', -1], ['Depreciation', 'da'], ['Capex', 'capex', -1], ['Added working capital', 'nwcIncrease', -1], ['Free cash flow', 'fcf', 1, true], ['Worth today', 'pv', 1, true]];

export default makeLab('dcf', lab, (L, compact) => {
  const { s, r } = L, m = s.method === 'multiple', g = dcfGrid(s), f = v => Number.isFinite(v) ? num(v, 1) : 'n/a';
  return {
    stats: [['Price per share', r.valid ? dollars(r.price) : 'n/a'], ['Enterprise value', r.valid ? money(r.ev) : 'n/a'], ['From terminal value', r.valid ? pct(r.tvShare, 0) : 'n/a']],
    controls: html`<${Seg} label="Terminal value method" value=${s.method} disabled=${L.locked('method')} options=${[['growth', 'Growth forever'], ['multiple', 'Terminal multiple']]} onChange=${v => L.set('method', v)} />`,
    main: html`<div class="card stack-sm"><h3>Where the value comes from</h3>
        <div class="tv-split" role="img" aria-label=${`Forecast years ${money(r.pvFcf)}, terminal value ${money(r.pvTv)}`} style="display:flex;height:44px;border:1px solid var(--ink);border-radius:8px;overflow:hidden">
          <i style=${`width:${100 - (r.tvShare || 0)}%;background:var(--fern);border-right:1px solid var(--ink)`}></i><i style="flex:1;background:var(--bay)"></i></div>
        <div class="lab-legend"><span><i class="lab-key" style="background:var(--fern)"></i>Five forecast years, ${money(r.pvFcf)}</span><span><i class="lab-key" style="background:var(--bay)"></i>Terminal value, ${money(r.pvTv)}</span></div>
        <p class="small">${m ? html`This multiple implies cash flow growing <b>${pct(r.impliedG)}</b> a year forever.` : html`This growth rate implies an exit at <b>${mult(r.impliedMult)}</b> EBITDA.`} Always check one method against the other.</p></div>
      <div class="card stack-sm"><h3>Price per share as two inputs move</h3><p class="small muted">WACC down the side, ${m ? 'terminal multiple' : 'terminal FCF growth'} across. The dark cell is your model.</p>
        <div class="tablebox" tabindex="0" role="region" aria-label="Sensitivity table"><table class="fig"><thead><tr><th scope="col">WACC</th>${g.cols.map(c => html`<th scope="col">${m ? mult(c.exitMult) : pct(c.tg)}</th>`)}</tr></thead><tbody>
          ${g.rows.map((w, i) => html`<tr><th scope="row">${pct(w, 2)}</th>${g.cells[i].map((v, j) => html`<td>${i === 2 && j === 2 ? html`<span class="live">${f(v)}<span class="sr"> your model</span></span>` : f(v)}</td>`)}</tr>`)}</tbody></table></div></div>`,
    more: !compact && html`<div class="card stack-sm"><h3>The forecast, $M</h3><div class="tablebox" tabindex="0" role="region" aria-label="Yearly forecast"><table class="fig"><thead><tr><th scope="col">Year</th>${r.rows.map(y => html`<th scope="col">${y.year}</th>`)}</tr></thead><tbody>
      ${ROWS.map(([l, k, sign = 1, tot]) => html`<tr class=${tot ? 'total' : ''}><th scope="row">${l}</th>${r.rows.map(y => html`<td>${num(y[k] * sign)}</td>`)}</tr>`)}</tbody></table></div>
      <p class="small muted">Depreciation is 4% of revenue and working capital takes 10% of each year's sales growth. Cash arrives at year end.</p></div>`,
  };
});
