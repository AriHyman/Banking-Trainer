// <Exercise step onDone=${({correct, confidence, score}) => ...} />
// Answer -> say how sure you are (that tap is the check) -> feedback -> continue.
//   onChecked  same payload, called at the moment of checking (scoring, XP)
//   inPage     true when it sits inside a longer page: no sticky action bar
//   doneLabel  text of the last button
import { html, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { grade } from '../core/grade.js';
import { makeGen } from '../core/generators.js';
import { Text, inline } from './text.js';
import { Icon } from './icons.js';
import { STEP, isReady, toResponse, NEED } from './steps.js';
import { ToolSheet } from './tools.js';
import { TvmScreen } from './tvm.js';
import { Loading, ErrorCard, useLoad } from './bits.js';
import { Dial } from './dial.js';

const BETS = [['sure', 'Sure'], ['think', 'Think so'], ['guess', 'Guessing']];

export function Exercise({ step: raw, seed, ...rest }) {
  const step = useMemo(() => {
    if (raw.t !== 'gen') return raw;
    try { return { ...makeGen(raw.gen, seed ?? Math.floor(Math.random() * 1e9)), t: 'num' }; } catch { return null; }
  }, [raw, seed]);
  if (raw.t === 'dial') return html`<${Dial} step=${raw} ...${rest} />`;
  if (raw.t === 'lab') return html`<${LabStep} step=${raw} ...${rest} />`;
  if (!step || !STEP[step.t]) return html`<${Unavailable} ...${rest} />`;
  return html`<${Graded} step=${step} ...${rest} />`;
}

const Unavailable = ({ onDone, doneLabel }) => html`<div class="ex"><p class="note">This question is not available right now.</p>
  <div class="bar"><button type="button" class="btn primary big" onClick=${() => onDone?.({ correct: null })}>${doneLabel || 'Continue'}</button></div></div>`;

function LabStep({ step, onDone, inPage, doneLabel }) {
  const lab = useLoad(async () => {
    const { LABS } = await import('../labs/index.js');
    return (await LABS[step.lab].load());
  }, [step.lab]);
  const Lab = lab.data?.default || lab.data;
  return html`<div class="ex"><h2 class="q" tabindex="-1">${inline(step.q)}</h2><p class="task"><b>Try this.</b> ${inline(step.task)}</p>
    ${lab.status === 'loading' ? html`<${Loading} what="the lab" />` : lab.status === 'error' ? html`<${ErrorCard} what="This lab" retry=${lab.retry} />` : html`<div class="labhost"><${Lab} compact=${true} /></div>`}
    <div class=${`bar ${inPage ? 'inpage' : ''}`}><span class="small muted grow wideonly">Play with it until you can say what moves and why.</span>
      <button type="button" class="btn primary big" onClick=${() => onDone?.({ correct: null })}>${doneLabel || 'Done, continue'}</button></div></div>`;
}


function Graded({ step, onDone, onChecked, inPage, doneLabel, noBet }) {
  const [value, set] = useState(null);
  const [result, setResult] = useState(null);
  const [started, setStarted] = useState(null);   // chain: the bet comes first
  const [hint, setHint] = useState(false);
  const [tools, setTools] = useState(false);
  const keys = useRef(null), root = useRef(null), next = useRef(null), betBox = useRef(null);
  const Body = STEP[step.t];
  const predict = step.t === 'predict', chain = step.t === 'chain';
  const canHint = step.t === 'num' && step.steps?.length > 1;
  const ready = predict || isReady(step, value);
  const simple = predict || noBet || hint;

  const check = (confidence, giveUp) => {
    if (result || (!ready && !giveUp)) return;
    const g = giveUp ? { correct: false, score: 0 } : grade(step, toResponse(step, value));
    const out = { ...g, confidence, id: step.id, gaveUp: !!giveUp };
    if (giveUp && step.t !== 'chain') set(null);
    setResult(out);
    onChecked?.(out);
  };
  const toCheck = () => {
    if (!ready || result) return;
    if (simple) return check(hint ? 'guess' : 'think');
    betBox.current?.querySelector('[data-bet=think]')?.focus();
  };
  useEffect(() => { if (chain && started && !result && isReady(step, value)) check(started); }, [value]);
  useEffect(() => {
    if (!result) return;
    next.current?.focus({ preventScroll: true });
    const fb = root.current?.querySelector('.feedback');
    fb?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [result]);

  useLayoutEffect(() => {
    const on = (e) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey || !root.current) return;
      const t = e.target, typing = t.matches?.('input:not([type=range]), textarea, select');
      if (inPage && !root.current.contains(t)) return;
      if (!typing && /^[1-9]$/.test(e.key) && !result && (!chain || started)) { keys.current?.(+e.key); return; }
      if (e.key !== 'Enter' || typing) return;
      const btn = t.closest?.('button, a, summary');
      if (btn && !(btn.matches('[data-pick]') && btn.getAttribute('aria-pressed') === 'true')) return;
      if (result) { e.preventDefault(); next.current?.click(); } else if (ready) { e.preventDefault(); toCheck(); }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  });
  const betKeys = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    const all = [...betBox.current.querySelectorAll('[data-bet]')];
    all[(all.indexOf(document.activeElement) + d + all.length) % all.length]?.focus();
  };
  const bets = (onPick, disabled) => html`<div class="bets" ref=${betBox} role="group" aria-label="How sure are you?" onKeyDown=${betKeys}>
    ${BETS.map(([id, label]) => html`<button type="button" class="btn" data-bet=${id} disabled=${disabled} onClick=${() => onPick(id)}>${label}</button>`)}</div>`;

  const ok = result?.correct, lowStakes = predict;
  const title = !result ? '' : predict ? (ok ? 'Close enough. Good instinct.' : 'Now you know the gap.') : ok ? (result.confidence === 'guess' && !hint ? 'Right, though you were guessing.' : 'Right.') : result.gaveUp ? 'Here is how it works.' : result.score > 0 ? 'Partly right.' : 'Not quite.';
  return html`<div class=${`ex t-${step.t} ${result ? 'checked' : ''}`} ref=${root}>
    <h2 class="q" id="stepq" tabindex="-1">${inline(step.q)}</h2>
    <${Body} step=${step} value=${value} set=${(v) => !result && set(v)} result=${result} keys=${keys} submit=${toCheck} started=${!!started} />
    ${hint && !result && html`<p class="note"><b>First step:</b> ${inline(step.steps[0])}</p>`}
    ${tools && html`<${ToolSheet} tab=${tools === 'tvm' ? 'tvm' : null} q=${step.q} onUse=${step.t === 'num' ? (n) => set(String(Number(n.toFixed(4)))) : null} onClose=${() => setTools(false)} />`}
    <div aria-live="polite" class="fbwrap">${result && html`<section class=${`feedback ${ok || lowStakes ? 'good' : 'bad'}`}>
      <h3>${!lowStakes && html`<span class=${`mark ${ok ? 'ok' : 'no'}`}><${Icon} name=${ok ? 'check' : 'x'} size=${18} /></span>`}${title}</h3>
      ${predict && html`<${Text} text=${step.reveal} />`}
      ${!ok && !predict && result.detail?.hint && html`<p><b>${result.detail.hint}</b></p>`}
      ${step.why && html`<${Text} text=${step.why} />`}
      ${step.t === 'num' && step.steps?.length > 0 && html`<details open=${!ok}><summary>Worked solution</summary><ol class="plain worked">${step.steps.map((s) => html`<li>${inline(s)}</li>`)}</ol></details>`}
      ${step.tvm?.n && html`<details><summary>On the TVM Solver</summary><${TvmScreen} set=${step.tvm} />${step.tvm.note && html`<p class="small muted">${step.tvm.note}</p>`}</details>`}
      ${!ok && !lowStakes && result.confidence === 'sure' && html`<p class="small"><b>You were sure of this one.</b> It will come back sooner than the rest.</p>`}
    </section>`}</div>
    <div class=${`bar ${inPage ? 'inpage' : ''}`}>
      ${result ? html`<button type="button" ref=${next} class="btn primary big grow" onClick=${() => onDone?.(result)}>${doneLabel || 'Continue'}</button>`
        : chain && !started ? html`<span class="ask">${`Can you trace all ${step.links.length} links? How sure are you?`}</span>${bets(setStarted, false)}`
        : chain ? html`<span class="small muted grow">Call each link before it falls.</span>`
        : html`<div class="askrow"><span class="ask" role="status">${simple ? (ready ? '' : NEED[step.t]) : ready ? 'How sure are you? Your pick checks it.' : NEED[step.t]}</span>
            ${step.t === 'num' && step.tvm && html`<button type="button" class="linkbtn" onClick=${() => setTools('tvm')}>TVM Solver</button>`}
            ${['num', 'stmt', 'spot'].includes(step.t) && html`<button type="button" class="linkbtn" onClick=${() => setTools(true)}>Calculator</button>`}
            ${canHint && !hint && html`<button type="button" class="linkbtn" onClick=${() => setHint(true)}>First step</button>`}
            ${!predict && html`<button type="button" class="linkbtn" onClick=${() => check('guess', true)}>Show me</button>`}</div>
          ${simple ? html`<button type="button" class="btn primary big grow" disabled=${!ready} onClick=${() => check(hint ? 'guess' : 'think')}>${predict ? 'Lock in my guess' : 'Check'}</button>`
            : ready && bets(check, false)}`}
    </div>
  </div>`;
}
