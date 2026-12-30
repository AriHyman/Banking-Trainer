import { html, useState, useRef } from '../vendor/preact.js';
import { makeRng } from '../core/rng.js';
import { Seg, Slider, Stats } from '../labs/kit.js';
import { money, dollars, pct, mult, num, signed } from '../labs/fmt.js';
import { Head, Steps, Facts, record, bestScore } from './common.js';
import { IPOS, SHOE, newIpo, newMoods, wants, demandAt, coverage, setRange, allocate, openTrading, pull, bestPrice, gameScore } from './bookbuild-engine.js';

const TYPE = { long: 'Long-only fund', hedge: 'Hedge fund', retail: 'Individuals' }, FILL = { long: 'fern', hedge: 'ember', retail: 'bay' };
const m = v => `${num(v, 1)}M`;

/* Demand at each price: everyone who would still buy there, stacked by type, against the shares on offer. */
function Book({ ipo, accounts, price }) {
  const top = Math.max(ipo.hi, ...accounts.map(a => a.limit || 0)), low = Math.min(ipo.lo - 1, ...accounts.map(a => a.limit || 99)), prices = []; for (let p = Math.min(top, ipo.hi + 5); p >= Math.max(low, ipo.lo - 3); p--) prices.push(p);
  const max = Math.max(ipo.offered * 1.15, ...prices.map(p => demandAt(accounts, p))), W = v => v / max * 100;
  return html`<figure class="lab-chart"><figcaption><b>Shares wanted at each price</b><span>Line marks the ${ipo.offered}M on offer</span></figcaption>
    <div style="display:grid;gap:6px">${prices.map(p => { const d = demandAt(accounts, p), inR = p >= ipo.lo && p <= ipo.hi; return html`<div style="display:grid;grid-template-columns:44px minmax(0,1fr) 96px;gap:8px;align-items:center;font-size:.875rem">
      <span class="mono" style=${p === price ? 'background:var(--ink);color:var(--page);border-radius:6px;padding:2px 6px' : `padding:2px 6px;${inR ? 'font-weight:600' : 'color:var(--graphite)'}`}>$${p}</span>
      <span aria-hidden="true" style="position:relative;display:flex;height:22px;background:rgba(14,15,12,.05);border-radius:4px">${Object.keys(TYPE).map(t => { const v = demandAt(accounts.filter(a => a.type === t), p); return v > 0 && html`<i style=${`width:${W(v)}%;background:var(--${FILL[t]});border:1px solid var(--ink);margin-right:-1px`}></i>`; })}<i style=${`position:absolute;top:-3px;bottom:-3px;left:${W(ipo.offered)}%;border-left:3px solid var(--ink)`}></i></span>
      <span class="mono" style="text-align:right">${m(d)}, ${mult(d / ipo.offered)}</span></div>`; })}</div>
    <div class="lab-legend">${Object.entries(TYPE).map(([k, v]) => html`<span><i class="lab-key" style=${`background:var(--${FILL[k]})`}></i>${v}</span>`)}</div></figure>`;
}
const Account = ({ a, price, got, children }) => html`<article class=${`gm-acct${price && !wants(a, price) ? ' miss' : ''}`}><header><span><b>${a.name}</b><br /><span class="small muted">${TYPE[a.type]}, ${a.limit ? `up to $${a.limit}` : 'any price'}</span></span><span class="mono small" style="text-align:right">wants ${m(a.order)}${got != null && html`<br /><b>gets ${m(got)}</b>`}</span></header><p class="small">${a.note}</p>${children}</article>`;

export default function Bookbuild() {
  const rng = useRef(null), moods = useRef([]);
  const [phase, setPhase] = useState('intro'), [ipo, setIpo] = useState(null), [res, setRes] = useState([]), [price, setPrice] = useState(0), [w, setW] = useState({}), [out, setOut] = useState(null);
  const best = bestScore('bookbuild');
  const open = list => { setIpo(newIpo(rng.current, moods.current[list.length], list.map(r => r.name))); setW({}); setOut(null); setPhase('early'); };
  const begin = () => { rng.current = makeRng(`${Date.now()}${Math.random()}`); moods.current = newMoods(rng.current); setRes([]); open([]); };
  const range = x => { const n = setRange(ipo, x); setIpo(n); setPrice(n.lo); setPhase('price'); };
  const finish = r => { const list = [...res, { ...r, name: ipo.name }]; setOut(r); setRes(list); setPhase('result'); if (list.length === IPOS) record('bookbuild', gameScore(list)); };
  const n = res.length + (phase === 'result' || phase === 'end' ? 0 : 1);

  if (phase === 'intro') return html`<div class="lab"><div class="gm gm-two"><section class="panel-dark stack"><h2>Three companies want to go public.</h2><p>You run the order book. Set the price range, choose the price and decide who gets shares. Then the market opens and gives its verdict.</p>
      <button type="button" class="btn bright big" onClick=${begin}>Meet the first company</button>${best != null && html`<p class="small muted">Your best score is ${best} out of 100.</p>`}</section>
    <section class="card stack-sm"><h3>What a good job looks like</h3><ul style="padding-left:1.2em" class="stack-sm"><li><b>Price it well.</b> Too high and the stock falls on day one. Too low and the issuer leaves money on the table. A first-day gain of 5% to 15% is the target.</li><li><b>Read the orders.</b> Some investors ask for far more than they want, or plan to sell at once. Their notes give them away.</li><li><b>Give shares to holders.</b> A stock held by patient owners trades better.</li></ul></section></div></div>`;

  const head = html`<${Steps} label="IPO" n=${n} of=${IPOS} />`;
  const facts = ipo && html`<section class="card stack-sm"><h3>${ipo.name}</h3><p>This company ${ipo.does}. It wants to sell ${ipo.offered}M shares.</p><${Facts} rows=${[['EBITDA', money(ipo.ebitda)], ['Where peers trade, EV / EBITDA', mult(ipo.multiple)], ['Net debt', money(ipo.netDebt)], ['Shares before the deal', `${ipo.existing}M`], ['Price range on file', `$${ipo.lo} to $${ipo.hi}`, true]]} />
    <p class="small muted">Peers imply a value of ${dollars(ipo.fair)} a share before any IPO discount: ${money(ipo.ebitda)} times ${mult(ipo.multiple)}, less net debt, over ${ipo.existing}M shares.</p></section>`;

  if (phase === 'early') { const seen = ipo.accounts.filter(a => a.early);
    return html`<div class="lab"><div class="gm">${head}<${Head}>Halfway through the roadshow<//><div class="gm-two">${facts}
      <section class="card stack-sm"><h3>The first five orders</h3><p class="small muted">Half the accounts have not called yet. Together, these five cover ${mult(coverage(ipo, ipo.hi, seen))} of the deal at $${ipo.hi}.</p>${seen.map(a => html`<${Account} a=${a} />`)}</section></div>
      <section class="panel-dark stack"><h3>What do you do with the $${ipo.lo} to $${ipo.hi} range?</h3><p class="muted">You get one change. Where do serious buyers cap their price, compared with the range?</p><div class="row"><button type="button" class="btn bright" onClick=${() => range('raise')}>Raise it</button><button type="button" class="btn bright" onClick=${() => range('keep')}>Keep it</button><button type="button" class="btn bright" onClick=${() => range('cut')}>Cut it</button></div></section></div></div>`; }

  if (phase === 'price' || phase === 'allocate') { const cov = coverage(ipo, price), alloc = allocate(ipo, price, w), short = alloc.unplaced > 0.05;
    const input = { label: 'IPO price', min: ipo.lo, max: ipo.hi, step: 1, fmt: v => `$${v}` };
    if (phase === 'price') return html`<div class="lab"><div class="gm">${head}<${Head}>The book is closed. Set the price.<//><p>Your range is now $${ipo.lo} to $${ipo.hi}. The full book has ten accounts.</p><div class="gm-two">
      <div class="stack-in"><${Book} ipo=${ipo} accounts=${ipo.accounts} price=${price} /><section class="card stack"><${Slider} input=${input} value=${price} onChange=${setPrice} />
        <div class="stats"><div class="stat"><span class="v">${mult(cov)}</span><span class="l">Covered at $${price}</span></div><div class="stat"><span class="v">${money(price * ipo.offered)}</span><span class="l">Raised for the issuer</span></div></div>
        ${cov < 1 && html`<p class="note bad"><b>Not covered.</b> Fewer shares are wanted than you are selling at this price.</p>`}
        <button type="button" class="btn primary big block" disabled=${cov < 1} onClick=${() => { setW(Object.fromEntries(ipo.accounts.map(a => [a.name, 1]))); setPhase('allocate'); }}>Price it at $${price}</button><button type="button" class="linkbtn" onClick=${() => finish(pull(ipo))}>Pull the deal</button></section></div>
      <section class="card"><h3>Who is in the book</h3><p class="small muted" style="margin:6px 0 12px">A book that looks 3x covered can be padded. Ask who would still be there tomorrow.</p>${ipo.accounts.map(a => html`<${Account} a=${a} price=${price} />`)}</section></div></div></div>`;
    return html`<div class="lab"><div class="gm">${head}<${Head}>Who gets the shares?<//><p>You have ${ipo.offered}M shares to place at $${price}. Shares are split by order size. Favor an account to give it three times its usual share, or cut it to give it none.</p>
      <${Stats} sticky items=${[['Placed', `${m(ipo.offered - alloc.unplaced)} of ${m(ipo.offered)}`], ['Orders at this price', mult(cov)]]} />
      <section class="card">${ipo.accounts.filter(a => wants(a, price)).map(a => html`<${Account} a=${a} price=${price} got=${alloc.shares[a.name] || 0}><${Seg} label=${html`<span class="sr">Allocation for ${a.name}</span>`} value=${w[a.name]} options=${[[0, 'None'], [1, 'Usual'], [3, 'Favor']]} onChange=${v => setW({ ...w, [a.name]: v })} /><//>`)}</section>
      <section class="panel-dark stack">${short ? html`<p><b>${m(alloc.unplaced)} shares have no home.</b> Give some to accounts you cut.</p>` : html`<p>Every share is placed. The market opens tomorrow.</p>`}<div class="row"><button type="button" class="btn bright big" disabled=${short} onClick=${() => finish(openTrading(ipo, price, w))}>Open trading</button><button type="button" class="btn big" onClick=${() => setPhase('price')}>Back to price</button></div></section></div></div>`; }

  const last = res.length === IPOS;
  if (phase === 'end') { const sc = gameScore(res), left = res.reduce((t, r) => t + (r.table || 0), 0);
    return html`<div class="lab"><div class="gm"><${Head}>${sc >= 80 ? 'Issuers and investors both call you back.' : sc >= 60 ? 'A fair season in the market.' : 'The phones are quiet this week.'}<//><${Stats} items=${[['Score out of 100', sc], ['Left on the table', money(left)], ['Deals priced', `${res.filter(r => !r.pulled).length} of ${IPOS}`]]} />
      <div class="gm-two"><section class="card"><h3>Deal by deal</h3><div class="tablebox"><table class="fig"><thead><tr><th>Company</th><th>Price</th><th>Day one</th><th>Points</th></tr></thead><tbody>${res.map(r => html`<tr><td>${r.name}</td><td>${r.pulled ? 'pulled' : `$${r.price}`}</td><td>${r.pulled ? 'n/a' : signed(r.pop, pct)}</td><td>${r.points}</td></tr>`)}</tbody></table></div></section>
      <section class="panel-dark stack"><h3>What to say in an interview</h3><p>An IPO price is a trade between the company, which wants to raise more, and investors, who want a reason to buy on day one. The bank aims for a modest gain and a book full of real holders.</p><button type="button" class="btn bright big" onClick=${begin}>Play again with new companies</button></section></div></div></div>`; }

  const r = out, top = bestPrice(ipo), mood = { hot: 'Demand was strong', normal: 'Demand was normal', cold: 'Demand was weak' }[ipo.mood];
  return html`<div class="lab"><div class="gm">${head}<${Head}>${{ broken: 'The deal broke.', tight: 'It held, just.', clean: 'A clean first day.', hot: 'It jumped too far.', pulled: 'You pulled the deal.' }[r.kind]}<//>
    ${r.pulled ? html`<${Stats} items=${[['Points for this deal', r.points], ['Raised', '$0M']]} />` : html`<${Stats} items=${[['Points for this deal', r.points], ['First day', signed(r.pop, pct)], ['Offering price', `$${r.price}`], ['First close', dollars(r.close)]]} />`}
    <div class="gm-two"><section class="card stack-sm"><h3>Why</h3><p>${r.text}</p>
      ${!r.pulled && html`<${Facts} rows=${[['Raised for the issuer', money(r.proceeds)], [`Left on the table, ${ipo.offered}M shares at ${dollars(Math.max(0, r.close - r.price))}`, money(r.table)], ['Shares with real holders', pct(r.quality, 0)], ['Orders without the padding', mult(r.realCover)]]} />
      <p class="small muted">${r.supported ? `The bank had sold ${pct(SHOE * 100, 0)} extra shares. It bought them back in the market to support the price instead of asking the issuer for more.` : `The stock held, so the bank used the greenshoe: the issuer sold ${pct(SHOE * 100, 0)} more shares at the offering price.`}</p>`}
      <button type="button" class="btn primary big block" onClick=${() => last ? setPhase('end') : open(res)}>${last ? 'See my season' : 'Next company'}</button></section>
    <section class="card stack-sm"><h3>What the book was telling you</h3><p>${mood}. Investors saw this company as worth about <b>${dollars(ipo.trueValue)}</b> a share, against ${dollars(ipo.fair)} from peers. ${{ hot: 'Buyers whose limits sit above the range are a sign to raise it.', normal: 'Limits clustered near the range are a sign to leave it alone.', cold: 'Limits below the range are a sign to cut it before the book closes.' }[ipo.mood]}</p>
      ${top ? html`<p>In the range you set, a careful banker could have priced at <b>$${top.price}</b> for ${top.points} points, with a first-day move of ${signed(top.pop, pct)}.</p>` : html`<p>No price in the range you set could fill the book.</p>`}
      <details><summary style="min-height:44px;padding:10px 0;cursor:pointer;font-weight:500">See who was real</summary>${ipo.accounts.map(a => html`<p class="small" style="padding:8px 0;border-top:1px solid var(--line)"><b>${a.name}</b> ${a.type === 'retail' ? 'kept most of its shares.' : a.holder ? 'wanted every share it asked for, and held.' : `really wanted ${m(a.order * a.real)} of the ${m(a.order)} it asked for, and planned to sell fast.`}</p>`)}</details></section></div></div></div>`;
}
