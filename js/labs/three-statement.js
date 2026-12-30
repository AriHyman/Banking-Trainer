import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { Challenge, Seg, Slider, WonNote, markSolved, solved } from './kit.js';
import { stmtChallenges as list } from './logic.js';
import { EVENTS, KEY_LINES, runEvent, eventById, dir } from './math.js';
import { money, signed } from './fmt.js';

const CHOICES = [['up', 'Up'], ['down', 'Down'], ['flat', 'No change']], WORD = { up: 'up', down: 'down', flat: 'no change' };
const NAMES = [['IS', 'Income statement'], ['CFS', 'Cash flow statement'], ['BS', 'Balance sheet']];
const show = v => v === 0 ? '0.0' : signed(v, x => x.toFixed(1));
const amt = { label: 'Size of the event', min: 10, max: 100, step: 10, fmt: v => money(v) };

function Statement({ s, name, r, note }) {
  const lines = r.lines.filter(l => l.s === s), last = l => /^Net (income|change in cash)$/.test(l.label);
  const row = l => html`<tr class=${last(l) && !(s === 'CFS' && l.label === 'Net income') ? 'total' : ''}><td>${l.label}</td><td>${show(l.answer)}</td></tr>`;
  const tot = (t, v) => html`<tr class="total"><td>${t}</td><td>${show(v)}</td></tr>`;
  return html`<section class="card stack-sm st-in"><h3>${name}</h3><div class="tablebox"><table class="fig"><caption class="sr">${name}, change in $M</caption><tbody>
    ${s === 'BS' ? html`${lines.filter(l => l.side === 'A').map(row)}${tot('Total assets', r.totalA)}${lines.filter(l => l.side === 'LE').map(row)}${tot('Total liabilities and equity', r.totalLE)}` : lines.map(row)}</tbody></table></div>
    <p class="small">${note}</p>${s === 'BS' && html`<p class="note good"><b>It balances.</b> Both sides moved by ${show(r.totalA)}.</p>`}</section>`;
}

export default function ThreeStatement({ compact }) {
  const first = Math.max(0, list.findIndex(c => !solved('three-statement').includes(c.id)));
  const [at, setAt] = useState(first), [won, setWon] = useState(false), [id, setId] = useState('dep'), [a, setA] = useState(10), [g, setG] = useState({}), [step, setStep] = useState(0);
  const e = eventById(id), r = runEvent(id, a), score = KEY_LINES.filter(([k]) => g[k] === dir(r[k])).length, ready = KEY_LINES.every(([k]) => g[k]);
  const out = useRef(null);
  const clear = () => { setG({}); setStep(0); setWon(false); };
  const pick = i => { setAt(i); clear(); };
  const go = n => {
    setStep(n);
    const c = list[at];
    if (n === 3 && c && !won && c.test({ id, r, score, of: 5 })) { setWon(true); markSolved('three-statement', c.id); }
  };
  useEffect(() => { if (step) out.current?.focus({ preventScroll: true }); if (step === 1) out.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [step]);
  const events = compact ? EVENTS.filter(x => ['dep', 'inv', 'debt', 'sbc', 'accr', 'defrev'].includes(x.id)) : EVENTS;
  return html`<div class="lab"><div class="lab-grid st">
    <div class="lab-top"><${Challenge} id="three-statement" list=${list} at=${at} pick=${pick} won=${won} reset=${clear} /></div>
    <div class="lab-top gm-two">
      <section class="card stack"><h3>1. Choose what happens</h3><div class="lab-evs" role="group" aria-label="Events">${events.map(x => html`<button type="button" class="lab-ev" aria-pressed=${x.id === id} style=${x.id === id ? 'background:var(--ink);color:var(--page)' : ''} onClick=${() => { setId(x.id); clear(); }}>${x.title}</button>`)}</div>
        ${!compact && html`<${Slider} input=${amt} value=${a} onChange=${v => { setA(v); }} />`}</section>
      <section class="card"><h3>2. Call it before you see it</h3><p style="margin:8px 0 12px">${e.q(a)} Tax is 25%.</p>
        ${KEY_LINES.map(([k, name]) => { const hit = g[k] === dir(r[k]); return html`<div class="st-line">
          ${step ? html`<span>${name}</span><span class="mono">${show(r[k])}</span><span class="st-hit" style="grid-column:1/-1"><b class=${hit ? 'pos' : 'neg'}>${hit ? 'Right' : 'Missed'}.</b> ${hit ? `You said ${WORD[g[k]]}.` : `You said ${WORD[g[k]]}. It is ${WORD[dir(r[k])]}.`}</span>`
          : html`<${Seg} label=${name} options=${CHOICES} value=${g[k]} onChange=${v => setG({ ...g, [k]: v })} />`}</div>`; })}
        <div class="row" style="margin-top:14px">${step ? html`<b>${score} of 5 right</b><button type="button" class="btn" onClick=${clear}>Try again</button>` : html`<button type="button" class="btn primary block" disabled=${!ready} onClick=${() => go(1)}>${ready ? 'Check my calls' : 'Call all five lines first'}</button>`}</div></section>
    </div>
    ${step > 0 && html`<div class="lab-top stack" ref=${out} tabindex="-1" style="outline:none"><h2>3. Follow it through</h2>
      <div class="st-grid three">${NAMES.map(([s, name], i) => i < step ? html`<${Statement} key=${s} s=${s} name=${name} r=${r} note=${e.notes[i]} />` : i === step ? html`<div class="st-wait stack-sm"><p>Next: ${name.toLowerCase()}. ${['', 'Where does net income go, and what gets added back?', 'Which lines have to move to make it balance?'][i]}</p><button type="button" class="btn primary" onClick=${() => go(step + 1)}>Show the ${name.toLowerCase()}</button></div>` : '')}</div><${WonNote} id="three-statement" list=${list} at=${at} won=${won} pick=${pick} /></div>`}
  </div></div>`;
}
