import { html, useState, useRef } from '../vendor/preact.js';
import { makeRng } from '../core/rng.js';
import { parseNum } from '../core/grade.js';
import { NumInput } from '../ui/numinput.js';
import { Stats } from '../labs/kit.js';
import { money, pct, mult, signed } from '../labs/fmt.js';
import { Head, Steps, Facts, record, bestScore } from './common.js';
import { STYLES, HURDLE, DEALS, DILIGENCE, newSeason, newAuction, dealCase, irrAt, minBid, act, buyDiligence, settle, seasonScore } from './bidding-engine.js';

const FAC = (1 + HURDLE / 100) ** 5;

export default function BiddingWar() {
  const rng = useRef(null);
  const [phase, setPhase] = useState('intro'), [season, setSeason] = useState(null), [a, setA] = useState(null), [bid, setBid] = useState(0), [ceil, setCeil] = useState(''), [guess, setGuess] = useState({}), [out, setOut] = useState(null);
  const best = bestScore('bidding-war');
  const open = s => { const n = newAuction(s, rng.current); setA(n); setBid(minBid(n)); setCeil(''); setOut(null); setPhase('case'); };
  const begin = () => { rng.current = makeRng(`${Date.now()}${Math.random()}`); const s = newSeason(rng.current); setSeason(s); setGuess({}); open(s); };
  const move = m => { const n = act(a, m, rng.current); setA(n); if (n.done) { const r = settle(n); setOut(r); setSeason({ ...season, results: [...season.results, { ...r, name: n.name }] }); setPhase('result'); } else setBid(minBid(n)); };
  const n = season ? season.results.length + (phase === 'result' || phase === 'end' || phase === 'score' ? 0 : 1) : 0;

  if (phase === 'intro') return html`<div class="lab"><div class="gm gm-two">
    <section class="panel-dark stack"><h2>Five companies are for sale.</h2><p>You run a private equity firm that must earn <b>${HURDLE}% a year</b> over five years. In each auction, work out the most you can pay, then bid against three rivals in rising rounds.</p>
      <button type="button" class="btn bright big" onClick=${begin}>Start the first auction</button>${best != null && html`<p class="small muted">Your best score is ${best} out of 100.</p>`}</section>
    <section class="card stack-sm"><h3>How it works</h3><ul style="padding-left:1.2em" class="stack-sm"><li>Your team's forecast is an estimate. It can be too hopeful, and so can everyone else's.</li><li>The same three rivals turn up every time. Each has a hidden way of bidding. Watch for patterns, because you will name them at the end.</li><li>You score for buying below what the company is really worth, and for walking away when the price runs past it.</li></ul></section></div></div>`;

  if (phase === 'end' || phase === 'score') return html`<${End} season=${season} guess=${guess} setGuess=${setGuess} scored=${phase === 'score'} finish=${sc => { record('bidding-war', sc); setPhase('score'); }} again=${begin} />`;

  const d = dealCase(a), my = parseNum(ceil), known = phase !== 'case', off = known && my ? my / d.ceiling - 1 : 0;
  const facts = html`<section class="card stack-sm"><h3>${a.name}</h3><p>This company ${a.does}. EBITDA is ${money(a.ebitda)} on ${money(a.truth.revenue)} of revenue.</p>
    <${Facts} head=${["Your team's forecast", 'Amount']} rows=${[['EBITDA at exit, year 5', money(d.exitEbitda)], ['Exit multiple', mult(d.exitMultiple)], ['Net debt left at exit', money(d.exitNetDebt)], [`Debt you can raise today, ${mult(a.truth.leverage)} at ${pct(a.truth.rate)}`, money(d.debt)]]} />
    <p class="small muted">Built on ${pct(a.est.growth)} sales growth a year. Growth could be off by ${a.spread.growth} points and the exit multiple by ${mult(a.spread.exit)}, either way.</p>
    ${phase === 'case' && html`<button type="button" class="btn" disabled=${!!a.diligence} onClick=${() => setA(buyDiligence(a))}>${a.diligence ? 'Extra diligence done' : `Pay $${DILIGENCE}M for extra diligence`}</button><p class="small muted">${a.diligence ? 'The forecast above is updated, and its margin of error is a third of what it was.' : 'It cuts the margin of error to a third, win or lose.'}</p>`}</section>`;

  if (phase === 'case') return html`<div class="lab"><div class="gm"><${Steps} label="Auction" n=${n} of=${DEALS} /><${Head}>What is the most you can pay?<//><div class="gm-two">${facts}
    <section class="card stack"><h3>Set your ceiling</h3><p>At this price you earn exactly ${HURDLE}% a year. Work it out before you see the other bids.</p>
      <ol style="padding-left:1.3em" class="stack-sm small"><li>Exit EBITDA times the exit multiple, less net debt, is your equity at exit.</li><li>Divide by ${FAC.toFixed(2)}, which is 1.20 to the fifth power. That is the equity you can put in today.</li><li>Add the debt you can raise.</li></ol>
      <form class="stack" onSubmit=${e => { e.preventDefault(); if (my > 0) setPhase('check'); }}><${NumInput} id="ceil" value=${ceil} onInput=${setCeil} unit="$M" label="Your ceiling" /><button class="btn primary block" disabled=${!(my > 0)}>Lock it in</button></form></section></div></div></div>`;

  if (phase === 'check') return html`<div class="lab"><div class="gm"><${Steps} label="Auction" n=${n} of=${DEALS} /><${Head}>${Math.abs(off) <= 0.03 ? 'Your ceiling is right.' : off > 0 ? 'Your ceiling is too high.' : 'Your ceiling is too low.'}<//><div class="gm-two">
    <section class="card stack-sm"><h3>The math</h3><${Facts} rows=${[[`${money(d.exitEbitda)} at ${mult(d.exitMultiple)}, less ${money(d.exitNetDebt)} net debt`, money(d.exitEquity)], [`Divided by ${FAC.toFixed(2)}`, money(d.equityToday)], ['Plus debt raised today', money(d.debt)], ['Ceiling at a 20% return', money(d.ceiling), true]]} /><p>You said ${money(my)}${Math.abs(off) <= 0.03 ? '. Close enough to bid with.' : `, which is ${pct(Math.abs(off) * 100, 0)} ${off > 0 ? 'above' : 'below'} the answer.`}</p></section>
    <section class="panel-dark stack"><h3>Your forecast could be wrong</h3><p>If things go halfway to the bad end of the range, the ceiling is <b>${money(d.low)}</b>. Halfway to the good end, it is <b>${money(d.high)}</b>.</p><p class="muted">Winning means nobody else thought it was worth more. Smart bidders stop a little short of their ceiling for that reason.</p><button type="button" class="btn bright big" onClick=${() => setPhase('bid')}>Enter the auction</button></section></div></div></div>`;

  if (phase === 'bid') { const irr = irrAt(a, bid), low = minBid(a), ok = irr >= HURDLE;
    return html`<div class="lab"><div class="gm"><${Steps} label="Auction" n=${n} of=${DEALS} /><${Head}>${a.name}, round ${a.round}<//><div class="gm-two wide">
      <section class="panel-dark stack"><div aria-live="polite"><p class="muted">${a.high.who ? `${a.high.who} leads with` : 'Opening price'}</p><p class="gm-high">${money(a.high.price)}</p><p class="muted">${mult(a.high.price / a.ebitda)} EBITDA. ${a.rivals.filter(r => r.in).length} of 3 rivals still in.</p></div>
        <div><p class="small" id="bl" style="margin-bottom:6px">Your next bid. Your ceiling is <b class="mono">${money(d.ceiling)}</b>.</p><div class="gm-bid" role="group" aria-labelledby="bl"><button type="button" class="lab-step" aria-label=${`Lower bid by $${a.step}M`} disabled=${bid <= low} onClick=${() => setBid(Math.max(low, bid - a.step))}><span aria-hidden="true">-</span></button><output aria-live="polite">${money(bid)}</output><button type="button" class="lab-step" aria-label=${`Raise bid by $${a.step}M`} onClick=${() => setBid(bid + a.step)}><span aria-hidden="true">+</span></button></div></div>
        <div class="stats"><div class="stat"><span class="v">${pct(irr)}</span><span class="l">Forecast IRR at this bid</span></div><div class="stat"><span class="v">${mult(bid / a.ebitda)}</span><span class="l">EV / EBITDA</span></div></div>
        <p class=${ok ? 'pos' : 'neg'}><b>${ok ? `Clears your ${HURDLE}% hurdle.` : `Misses your ${HURDLE}% hurdle.`}</b></p>
        <div class="row"><button type="button" class="btn bright big" onClick=${() => move({ type: 'bid', price: bid })}>Bid ${money(bid)}</button><button type="button" class="btn big" onClick=${() => move({ type: 'walk' })}>Walk away</button></div></section>
      <section class="card stack-sm"><h3>Bids so far</h3><${Log} a=${a} /></section></div></div></div>`; }

  const last = season.results.length === DEALS, r = out;
  return html`<div class="lab"><div class="gm"><${Steps} label="Auction" n=${n} of=${DEALS} /><${Head}>${{ 'good-buy': 'You bought it well.', curse: 'You won, and you overpaid.', missed: 'You left too early.', 'good-walk': 'Good walk.' }[r.kind]}<//>
    <${Stats} items=${[['Points for this auction', r.points], ['Real worth at 20%', money(r.worth)], [r.won ? 'You paid' : r.winner ? `${r.winner} paid` : 'No sale. Last price', money(r.price)], [r.won ? 'Real IRR' : 'IRR at that price', pct(r.irr)]]} />
    <div class="gm-two"><section class="card stack-sm"><h3>Why</h3><p>${r.text}</p>
      <${Facts} rows=${[...(r.won ? [['Real worth less price paid', signed(r.worth - r.price, money)]] : r.missed ? [['Value you could still have captured', money(r.missed)]] : []), ...(a.diligence ? [['Diligence', money(-a.diligence)]] : []), ['Value created for your fund', signed(r.created, money), true]]} />
      <button type="button" class="btn primary big block" onClick=${() => last ? setPhase('end') : open(season)}>${last ? 'Name your rivals' : 'Next auction'}</button></section>
    <section class="card stack-sm"><h3>Forecast against real life</h3><div class="tablebox"><table class="fig"><thead><tr><th></th><th>Your team</th><th>Real</th></tr></thead><tbody>
      <tr><td>Sales growth</td><td>${pct(a.est.growth)}</td><td>${pct(a.truth.growth)}</td></tr><tr><td>Exit multiple</td><td>${mult(a.est.exit)}</td><td>${mult(a.truth.exit)}</td></tr><tr class="total"><td>Ceiling at 20%</td><td>${money(d.ceiling)}</td><td>${money(r.worth)}</td></tr></tbody></table></div>
      <details><summary style="min-height:44px;padding:10px 0;cursor:pointer;font-weight:500">See every bid</summary><${Log} a=${a} /></details></section></div></div></div>`;
}

const Log = ({ a }) => html`<ol class="gm-log">${[...a.log].reverse().map(l => html`<li class=${l.out ? 'out' : ''}><span>${l.who === 'You' ? html`<b>You</b>` : l.who}</span><span class="mono">${l.out ? 'out' : money(l.price)}</span>${l.text && l.who !== 'You' && html`<small>${l.text}</small>`}</li>`)}</ol>`;

function End({ season, guess, setGuess, scored, finish, again }) {
  const res = season.results, hits = season.rivals.filter(r => guess[r.name] === r.style).length, score = seasonScore(res, scored ? hits * 3 : 0), all = season.rivals.every(r => guess[r.name]);
  const made = res.reduce((t, r) => t + r.created, 0), won = res.filter(r => r.won), cursed = won.filter(r => r.kind === 'curse').length;
  if (!scored) return html`<div class="lab"><div class="gm"><${Head}>Who were you up against?<//><p>Match each rival to the way it bids. Each right answer adds 3 points.</p><div class="gm-two">
    <section class="card stack">${season.rivals.map((r, i) => html`<div class="field"><label for=${`g${i}`}>${r.name}</label><select id=${`g${i}`} value=${guess[r.name] || ''} onChange=${e => setGuess({ ...guess, [r.name]: e.currentTarget.value })}><option value="" disabled>Choose a style</option>${Object.entries(STYLES).map(([k, s]) => html`<option value=${k}>${s.name}</option>`)}</select></div>`)}
      <button type="button" class="btn primary big block" disabled=${!all} onClick=${() => finish(seasonScore(res, hits * 3))}>See my score</button></section>
    <section class="card stack-sm"><h3>The five styles</h3>${Object.values(STYLES).map(s => html`<p class="small"><b>${s.name}.</b> ${s.how}</p>`)}</section></div></div></div>`;
  return html`<div class="lab"><div class="gm"><${Head}>${score >= 80 ? 'Your investors want more of this.' : score >= 60 ? 'A solid fund, with some lessons.' : 'Your investors have questions.'}<//>
    <${Stats} items=${[['Score out of 100', score], ['Value created', signed(made, money)], ['Auctions won', `${won.length} of ${DEALS}`], ['Rivals named', `${hits} of 3`]]} />
    <div class="gm-two"><section class="card stack-sm"><h3>Auction by auction</h3><div class="tablebox"><table class="fig"><thead><tr><th>Company</th><th>Real worth</th><th>Sold for</th><th>Points</th></tr></thead><tbody>${res.map(r => html`<tr><td>${r.name}${r.won ? html` <span class="small muted">yours</span>` : ''}</td><td>${money(r.worth)}</td><td>${money(r.price)}</td><td>${r.points}</td></tr>`)}</tbody></table></div>
      ${season.rivals.map(r => html`<p class="small"><b>${r.name}</b> was the ${STYLES[r.style].name.toLowerCase()}${guess[r.name] === r.style ? '. You spotted it.' : `. You said ${STYLES[guess[r.name]].name.toLowerCase()}.`}</p>`)}</section>
    <section class="panel-dark stack"><h3>What to say in an interview</h3><p>The most a sponsor can pay is the exit equity discounted at its target return, plus the debt it can raise. Everything else in an auction is noise around that number.</p>
      <p class="muted">${cursed ? `You overpaid ${cursed === 1 ? 'once' : `${cursed} times`}. Bid below your ceiling when your forecast is shaky, because you tend to win when you are too hopeful.` : won.length ? 'You never overpaid. Now try to win one more by going closer to your ceiling when your diligence is strong.' : 'You won nothing. Check whether your ceilings were too low, and stay in while the forecast IRR clears 20%.'}</p>
      <button type="button" class="btn bright big" onClick=${again}>Play again with new rivals</button></section></div></div></div>`;
}
