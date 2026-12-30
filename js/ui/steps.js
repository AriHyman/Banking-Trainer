// One component per answerable step type. Each takes
//   { step, value, set, result, keys }
// result is null until checked; keys.current is called with 1..9 from the keyboard.
import { html, useMemo, useState, useEffect } from '../vendor/preact.js';
import { inline } from './text.js';
import { Icon } from './icons.js';
import { NumInput, fmt } from './numinput.js';
import { parseNum } from '../core/grade.js';

export const shuffled = (n) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
/** A shuffle that is never already the right order. */
const mixed = (n) => { let a = shuffled(n); if (n > 1 && a.every((x, i) => x === i)) a = [...a.slice(1), a[0]]; return a; };

const Mark = ({ ok }) => html`<span class=${`mark ${ok ? 'ok' : 'no'}`}><${Icon} name=${ok ? 'check' : 'x'} size=${16} />
  <span class="sr">${ok ? 'Correct' : 'Wrong'}</span></span>`;

function Options({ labels, order, isOn, isRight, pick, result, keys, multi, cls = '' }) {
  keys.current = (n) => n <= order.length && pick(order[n - 1]);
  return html`<div class=${`opts ${cls}`} role="group" aria-label=${multi ? 'Pick every one that applies' : 'Answers'}>
    ${order.map((i, n) => {
      const on = isOn(i), right = result && isRight(i), wrong = result && on && !isRight(i);
      return html`<button type="button" key=${i} data-pick class=${`opt ${right ? 'right' : ''} ${wrong ? 'wrong' : ''}`}
        aria-pressed=${on ? 'true' : 'false'} disabled=${!!result} onClick=${() => pick(i)}>
        ${right || wrong ? html`<${Mark} ok=${right} />` : html`<span class="k" aria-hidden="true">${multi && on ? html`<${Icon} name="check" size=${16} />` : n + 1}</span>`}
        <span>${inline(labels[i])}${multi && right && !on ? html` <em class="small">(you missed this)</em>` : ''}</span></button>`;
    })}</div>`;
}

const Mcq = ({ step, value, set, result, keys }) => {
  const order = useMemo(() => shuffled(step.choices.length), [step]);
  return html`<${Options} labels=${step.choices} order=${order} isOn=${(i) => value === i} isRight=${(i) => i === step.answer} pick=${set} result=${result} keys=${keys} />`;
};
const Tf = ({ step, value, set, result, keys }) => html`<${Options} cls="tf" labels=${['True', 'False']} order=${[0, 1]} isOn=${(i) => value === (i === 0)}
  isRight=${(i) => step.answer === (i === 0)} pick=${(i) => set(i === 0)} result=${result} keys=${keys} />`;
const Multi = ({ step, value, set, result, keys }) => {
  const order = useMemo(() => shuffled(step.choices.length), [step]);
  const v = value || [];
  return html`<p class="small muted pre">Pick every one that applies.</p>
    <${Options} multi labels=${step.choices} order=${order} isOn=${(i) => v.includes(i)} isRight=${(i) => step.answers.includes(i)}
      pick=${(i) => set(v.includes(i) ? v.filter((x) => x !== i) : [...v, i].sort((a, b) => a - b))} result=${result} keys=${keys} />`;
};

/** Sam says something half right; your reply is the answer. */
const Intern = ({ step, value, set, result, keys }) => {
  const order = useMemo(() => shuffled(step.choices.length), [step]);
  return html`<div class="chat">
    <div class="who"><span class="ava" aria-hidden="true">S</span><span><b>Sam</b> <span class="muted small">summer analyst</span></span></div>
    <blockquote class="say">${inline(step.claim)}</blockquote>
    ${!result && html`<p class="small muted reply-l">What do you tell Sam?</p>`}
    ${result && value != null
      ? html`<div class="say me ${result.correct ? 'right' : 'wrong'}"><span class="sr">You said: </span>${inline(step.choices[value])}</div>`
      : !result && html`<${Options} cls="replies" labels=${step.choices} order=${order} isOn=${(i) => value === i} isRight=${(i) => i === step.answer} pick=${set} keys=${keys} />`}
    ${result && html`<div class="say late">${result.correct ? 'Oh, that makes sense. Thanks for catching it.' : 'Hm. My associate says the better answer is this one:'}
      ${!result.correct && html`<br /><b>${inline(step.choices[step.answer])}</b>`}</div>`}
  </div>`;
};

const Num = ({ step, value, set, result, submit }) => html`<div class="numwrap">
  <${NumInput} big value=${value ?? ''} onInput=${set} unit=${step.unit} label="Your answer" disabled=${!!result} describedby="stepq" onEnter=${submit}
    tone=${result ? (result.correct ? 'right' : 'wrong') : ''} />
  ${step.unit === '%' && !result && html`<p class="small muted">Enter 12.5 for 12.5%.</p>`}
  ${result && html`<p class="truth">Answer: <b class="mono">${fmt(step.answer, step.unit)}</b></p>`}
</div>`;

const Order = ({ step, value, set, result, keys }) => {
  const v = value || [];
  const pool = useMemo(() => mixed(step.items.length), [step]);
  const left = pool.filter((i) => !v.includes(i));
  keys.current = (n) => left[n - 1] !== undefined && set([...v, left[n - 1]]);
  if (result) return html`<ol class="plain seq">${step.items.map((t, i) => html`<li class=${v[i] === i ? 'right' : 'wrong'}><${Mark} ok=${v[i] === i} />
    <span>${inline(t)}${v.length && v[i] !== i ? html` <em class="small">(you had this ${v.indexOf(i) + 1})</em>` : ''}</span></li>`)}</ol>`;
  return html`<div class="orderer">
    <ol class="plain seq" aria-label="Your order">${step.items.map((_, n) => html`<li class=${v[n] === undefined ? 'empty' : ''}><span class="k">${n + 1}</span>
      ${v[n] === undefined ? html`<span class="muted">${n === v.length ? 'Tap what comes next' : ''}</span>`
        : html`<button type="button" class="placed" onClick=${() => set(v.filter((x) => x !== v[n]))} aria-label=${`Remove ${step.items[v[n]]}`}>${inline(step.items[v[n]])}<${Icon} name="x" size=${16} /></button>`}</li>`)}</ol>
    <div class="pool" role="group" aria-label="Items to place">${left.map((i, n) => html`<button type="button" key=${i} class="tile" onClick=${() => set([...v, i])}><span class="k" aria-hidden="true">${n + 1}</span><span>${inline(step.items[i])}</span></button>`)}</div>
  </div>`;
};

const nextGap = (arr, from) => { for (let k = 0; k < arr.length; k++) { const i = (from + k) % arr.length; if (arr[i] == null) return i; } return -1; };

const Match = ({ step, value, set, result, keys }) => {
  const n = step.pairs.length, v = value || Array(n).fill(null);
  const pool = useMemo(() => shuffled(n), [step]);
  const [at, setAt] = useState(0);
  const put = (r) => { const w = v.map((x) => (x === r ? null : x)); w[at] = r; set(w); const g = nextGap(w, at + 1); if (g >= 0) setAt(g); };
  keys.current = (k) => pool[k - 1] !== undefined && put(pool[k - 1]);
  return html`<div class="matcher">
    <ul class="plain">${step.pairs.map(([l], i) => {
      const got = v[i], ok = result && got === i;
      return html`<li class=${result ? (ok ? 'right' : 'wrong') : at === i ? 'at' : ''}>
        <button type="button" disabled=${!!result} aria-pressed=${!result && at === i ? 'true' : 'false'} onClick=${() => { if (got != null && at === i) { const w = [...v]; w[i] = null; set(w); } setAt(i); }}>
          <span class="l">${inline(l)}</span>
          <span class="slot">${result ? html`<${Mark} ok=${ok} />${!ok && got != null ? html`<s>${inline(step.pairs[got][1])}</s> ` : ''}${inline(step.pairs[i][1])}` : got == null ? html`<span class="muted">${at === i ? 'Choose below' : 'Empty'}</span>` : inline(step.pairs[got][1])}</span>
        </button></li>`;
    })}</ul>
    ${!result && html`<div class="pool" role="group" aria-label=${`Matches for ${step.pairs[at][0]}`}>${pool.map((r, k) => html`<button type="button" key=${r} class=${`tile ${v.includes(r) ? 'used' : ''}`} onClick=${() => put(r)}>
      <span class="k" aria-hidden="true">${k + 1}</span><span>${inline(step.pairs[r][1])}</span></button>`)}</div>`}
  </div>`;
};

/** Cards come one at a time; you drop each in a bucket. */
const Bucket = ({ step, value, set, result, keys }) => {
  const n = step.items.length, v = value || Array(n).fill(null);
  const deck = useMemo(() => shuffled(n), [step]);
  const cur = deck.find((i) => v[i] == null);
  const put = (b) => { if (cur === undefined || result) return; const w = [...v]; w[cur] = b; set(w); };
  keys.current = (k) => k <= step.buckets.length && put(k - 1);
  return html`<div class="sorter">
    ${!result && html`<div class="deck" aria-live="polite">${cur === undefined ? html`<p class="muted">All sorted. Tap a card below to take it back.</p>`
      : html`<p class="cardface" key=${cur}>${inline(step.items[cur][0])}</p><p class="small muted">${v.filter((x) => x == null).length} left</p>`}</div>`}
    <div class=${`bins n${step.buckets.length}`}>${step.buckets.map((b, k) => html`<div class="bin">
      <button type="button" class="binbtn" disabled=${!!result || cur === undefined} onClick=${() => put(k)}>${!result && html`<span class="k" aria-hidden="true">${k + 1}</span>`}${inline(b)}</button>
      <ul class="plain">${step.items.map(([t, right], i) => (result ? right === k : v[i] === k) && html`<li>${result
        ? html`<span class=${v[i] === right ? 'right' : 'wrong'}><${Mark} ok=${v[i] === right} />${inline(t)}</span>`
        : html`<button type="button" onClick=${() => { const w = [...v]; w[i] = null; set(w); }} aria-label=${`Take back ${t}`}>${inline(t)}<${Icon} name="undo" size=${15} /></button>`}</li>`)}</ul></div>`)}</div>
  </div>`;
};

const Fill = ({ step, value, set, result, keys }) => {
  const n = step.answers.length, v = value || Array(n).fill(null);
  const bank = useMemo(() => { const w = [...step.answers, ...(step.distractors || [])]; return shuffled(w.length).map((i) => w[i]); }, [step]);
  const [at, setAt] = useState(0);
  const put = (w) => { const next = v.map((x) => (x === w ? null : x)); next[at] = w; set(next); const g = nextGap(next, at + 1); if (g >= 0) setAt(g); };
  keys.current = (k) => bank[k - 1] !== undefined && put(bank[k - 1]);
  return html`<div class="filler"><p class="filltext">${step.text.split(/(\{\{\d+\}\})/).map((s) => {
      const m = s.match(/^\{\{(\d+)\}\}$/);
      if (!m) return inline(s);
      const i = +m[1], ok = result && v[i] === step.answers[i];
      if (result) return html`<span class=${`gap ${ok ? 'right' : 'wrong'}`}>${!ok && v[i] ? html`<s>${v[i]}</s> ` : ''}${step.answers[i]}<span class="sr">${ok ? ' (correct)' : ' (corrected)'}</span></span>`;
      return html`<button type="button" class="gap" aria-pressed=${at === i ? 'true' : 'false'} aria-label=${`Blank ${i + 1}: ${v[i] || 'empty'}`} onClick=${() => { if (v[i] && at === i) { const w = [...v]; w[i] = null; set(w); } setAt(i); }}>${v[i] || ' '}</button>`;
    })}</p>
    ${!result && html`<div class="pool words" role="group" aria-label="Word bank">${bank.map((w, k) => html`<button type="button" class=${`tile ${v.includes(w) ? 'used' : ''}`} onClick=${() => put(w)}><span class="k" aria-hidden="true">${k + 1}</span><span>${w}</span></button>`)}</div>`}</div>`;
};

const SHEETS = { IS: 'Income statement', CFS: 'Cash flow statement', BS: 'Balance sheet' };
const near = (a, b) => Math.abs(a - b) < 0.051;

const Stmt = ({ step, value, set, result, submit }) => {
  const v = value || step.lines.map(() => '');
  const nums = v.map((x) => parseNum(x));
  const sum = (side) => step.lines.reduce((a, l, i) => (l.side === side ? a + (Number.isFinite(nums[i]) ? nums[i] : 0) : a), 0);
  const bsFilled = step.lines.every((l, i) => l.s !== 'BS' || Number.isFinite(nums[i]));
  const A = sum('A'), LE = sum('LE'), hasBS = step.lines.some((l) => l.s === 'BS');
  const next = (i) => (e) => { const all = [...e.currentTarget.closest('.stmt').querySelectorAll('input')]; const to = all[all.indexOf(e.currentTarget) + 1]; to ? to.focus() : submit(); };
  const groups = ['IS', 'CFS', 'BS'].map((s) => [s, step.lines.map((l, i) => [l, i]).filter(([l]) => l.s === s)]).filter(([, l]) => l.length);
  let last = null;
  return html`<div class="stmt">${!result && html`<p class="small muted">Enter how much each line changes, in $M. Use a minus for a decrease and 0 for no change.</p>`}
    ${groups.map(([s, lines]) => { last = null; return html`<fieldset><legend>${SHEETS[s]}</legend>${lines.map(([l, i]) => {
      const head = l.side && l.side !== last ? html`<p class="side">${l.side === 'A' ? 'Assets' : 'Liabilities and equity'}</p>` : ''; last = l.side;
      const ok = result && near(nums[i], l.answer);
      return html`${head}<div class=${`line ${result ? (ok ? 'right' : 'wrong') : ''}`}><label for=${`st-${i}`}>${inline(l.label)}</label>
        ${result && html`<span class="ans mono">${!ok && html`<s>${Number.isFinite(nums[i]) ? fmt(nums[i], '', true) : 'blank'}</s>`} <b>${fmt(l.answer, '', true)}</b><${Mark} ok=${ok} /></span>`}
        ${!result && html`<${NumInput} id=${`st-${i}`} label=${l.label} value=${v[i]} onInput=${(x) => { const w = [...v]; w[i] = x; set(w); }} onEnter=${next(i)} />`}</div>`; })}</fieldset>`; })}
    ${hasBS && !result && html`<p class=${`balance ${bsFilled ? (near(A, LE) ? 'ok' : 'off') : ''}`} role="status">
      <span>Assets <b class="mono">${fmt(A, '', true)}</b></span><span>Liabilities and equity <b class="mono">${fmt(LE, '', true)}</b></span>
      <span class="verdict">${!bsFilled ? 'Fill in the balance sheet to test it' : near(A, LE) ? 'It balances' : `Off by ${fmt(Math.abs(A - LE))}`}</span></p>`}
    ${result && step.check && html`<p class="note">${inline(step.check)}</p>`}
  </div>`;
};

const Predict = ({ step, value, set, result }) => {
  const span = step.max - step.min || 1, pos = (x) => Math.max(0, Math.min(100, ((x - step.min) / span) * 100));
  const mid = Number((step.min + Math.round(span / 2 / step.step) * step.step).toFixed(6));
  useEffect(() => { if (value == null) set(mid); }, [step]);
  const val = value ?? mid;
  const nudge = (d) => set(Number(Math.max(step.min, Math.min(step.max, val + d * step.step)).toFixed(6)));
  if (result) {
    const g = pos(val), t = pos(step.answer);
    return html`<div class="predict done">
      <div class="track" aria-hidden="true"><i class="gapfill" style=${`left:${Math.min(g, t)}%;width:${Math.abs(g - t)}%`}></i><i class="pin you" style=${`left:${g}%`}></i><i class="pin truth" style=${`left:${t}%;--from:${g}%`}></i></div>
      <div class="versus"><div><span class="dot you"></span><span class="l">Your guess</span><b>${fmt(val, step.unit)}</b></div>
        <div><span class="dot"></span><span class="l">The answer</span><b>${fmt(step.answer, step.unit)}</b></div></div></div>`;
  }
  return html`<div class="predict"><output class="guess" for="predict">${fmt(val, step.unit)}</output>
    <div class="sliderow"><button type="button" class="btn" aria-label="Lower" onClick=${() => nudge(-1)}>−</button>
    <input id="predict" type="range" min=${step.min} max=${step.max} step=${step.step} value=${val} aria-label="Your guess" aria-valuetext=${fmt(val, step.unit)} onInput=${(e) => set(Number(e.currentTarget.value))} />
    <button type="button" class="btn" aria-label="Higher" onClick=${() => nudge(1)}>+</button></div>
    <div class="row between small muted mono"><span>${fmt(step.min, step.unit)}</span><span>${fmt(step.max, step.unit)}</span></div></div>`;
};

const dirIcon = (c) => (/^(no |unch|same|flat)/i.test(c) ? 'flat' : /^(up|incr|high|ris|more)/i.test(c) ? 'up' : /^(down|decr|low|fall|less)/i.test(c) ? 'down' : null);

function Dominoes({ n, picks, links }) {
  const gap = 46, W = n * gap + 74;
  return html`<svg class="dominoes" viewBox=${`0 0 ${W} 104`} role="img" aria-label=${`${picks.length} of ${n} links traced`}>
    <line x1="0" y1="90" x2=${W} y2="90" stroke="rgba(255,255,255,.35)" stroke-width="1.5" />
    ${links.map((l, i) => {
      const fell = i < picks.length, resting = i + 1 < picks.length || i === n - 1;
      const right = fell && picks[i] === l.answer;
      return html`<g class="dom" style=${`transform:rotate(${fell ? (i === n - 1 ? 90 : resting ? 57 : 22) : 0}deg)`}>
        <rect x=${16 + i * gap} y="22" width="13" height="68" rx="2.5" fill=${!fell ? '#F5F1E8' : right ? 'var(--fern)' : 'var(--ember)'} />
        <line x1=${19 + i * gap} x2=${26 + i * gap} y1="56" y2="56" stroke="rgba(14,15,12,.45)" stroke-width="1.5" /></g>`;
    })}</svg>`;
}

const Chain = ({ step, value, set, result, keys, started }) => {
  const picks = value || [], at = picks.length, link = step.links[at], n = step.links.length;
  const pick = (i) => { if (started && link && !result) set([...picks, i]); };
  keys.current = (k) => link && k <= link.choices.length && pick(k - 1);
  return html`<div class="chain"><div class="panel-dark domino-stage"><${Dominoes} n=${n} picks=${picks} links=${step.links} /></div>
    <ol class="plain links" aria-live="polite">${step.links.slice(0, at).map((l, i) => { const ok = picks[i] === l.answer; return html`<li class=${ok ? 'right' : 'wrong'}><${Mark} ok=${ok} />
      <div><p><b>${inline(l.label)}</b> ${!ok && html`<s>${l.choices[picks[i]]}</s> `}<span class="verdict">${dirIcon(l.choices[l.answer]) && html`<${Icon} name=${dirIcon(l.choices[l.answer])} size=${15} />`}${inline(l.choices[l.answer])}</span></p><p class="small">${inline(l.note)}</p></div></li>`; })}</ol>
    ${link && started && !result && html`<div class="link" key=${at}><p class="small muted">Link ${at + 1} of ${n}</p><p class="linkq">${inline(link.label)}</p>
      <div class=${`dirs n${link.choices.length}`}>${link.choices.map((c, i) => html`<button type="button" class="btn" onClick=${() => pick(i)}><span class="k" aria-hidden="true">${i + 1}</span>${dirIcon(c) && html`<${Icon} name=${dirIcon(c)} />`}${inline(c)}</button>`)}</div></div>`}
    ${result && !at && html`<ol class="plain links">${step.links.map((l) => html`<li><${Mark} ok=${true} /><div><p><b>${inline(l.label)}</b> <span class="verdict">${inline(l.choices[l.answer])}</span></p><p class="small">${inline(l.note)}</p></div></li>`)}</ol>`}
  </div>`;
};

const Spot = ({ step, value, set, result, keys }) => {
  const isAns = (r, c) => step.table ? step.answer[0] === r && step.answer[1] === c : step.answer === r;
  if (step.table) {
    const on = (r, c) => value && value[0] === r && value[1] === c;
    return html`${!result && html`<p class="small muted pre">Tap the cell that is wrong.</p>`}<div class="tablebox"><table class="fig spot"><thead><tr>${step.table.head.map((h) => html`<th scope="col">${inline(h)}</th>`)}</tr></thead>
      <tbody>${step.table.rows.map((row, r) => html`<tr>${row.map((c, k) => { const w = result && isAns(r, k), bad = result && on(r, k) && !w;
        return html`<td><button type="button" data-pick disabled=${!!result} aria-pressed=${on(r, k) ? 'true' : 'false'} aria-label=${k ? `${row[0]}, ${step.table.head[k]}: ${c || 'blank'}` : String(c || 'blank')} class=${w ? 'found' : bad ? 'wrong' : ''} onClick=${() => set([r, k])}>${inline(c)}</button></td>`; })}</tr>`)}</tbody></table></div>
      ${result && html`<p class="fix"><${Icon} name="right" /><span><b>The fix:</b> ${inline(step.fix)}</span></p>`}`;
  }
  keys.current = (n) => n <= step.sentences.length && set(n - 1);
  return html`${!result && html`<p class="small muted pre">Tap the sentence that is wrong.</p>`}<ol class="plain sents">${step.sentences.map((s, i) => { const w = result && isAns(i), bad = result && value === i && !w;
    return html`<li><button type="button" data-pick class=${`opt ${w ? 'found' : bad ? 'wrong' : ''}`} disabled=${!!result} aria-pressed=${value === i ? 'true' : 'false'} onClick=${() => set(i)}>${bad ? html`<${Mark} ok=${false} />` : html`<span class="k" aria-hidden="true">${i + 1}</span>`}<span>${inline(s)}</span></button></li>`; })}</ol>
    ${result && html`<p class="fix"><${Icon} name="right" /><span><b>The fix:</b> ${inline(step.fix)}</span></p>`}`;
};

export const STEP = { mcq: Mcq, tf: Tf, multi: Multi, intern: Intern, num: Num, order: Order, match: Match, bucket: Bucket, fill: Fill, stmt: Stmt, predict: Predict, chain: Chain, spot: Spot };

const full = (a, n) => Array.isArray(a) && a.length === n && a.every((x) => x != null);
export function isReady(step, v) {
  switch (step.t) {
    case 'multi': return !!v?.length;
    case 'tf': return typeof v === 'boolean';
    case 'num': return Number.isFinite(parseNum(v ?? ''));
    case 'order': return full(v, step.items.length);
    case 'match': return full(v, step.pairs.length);
    case 'bucket': return full(v, step.items.length);
    case 'fill': return full(v, step.answers.length);
    case 'stmt': return full(v, step.lines.length) && v.every((x) => Number.isFinite(parseNum(x)));
    case 'chain': return full(v, step.links.length);
    default: return v != null;
  }
}
export const toResponse = (step, v) => (step.t === 'num' ? parseNum(v) : step.t === 'stmt' ? v.map((x) => parseNum(x)) : v);
export const NEED = { mcq: 'Pick an answer', tf: 'True or false?', multi: 'Pick at least one', intern: 'Pick a reply', num: 'Type your answer', order: 'Place every item', match: 'Fill every match', bucket: 'Sort every card', fill: 'Fill every blank', stmt: 'Fill every line', spot: 'Tap the mistake' };
