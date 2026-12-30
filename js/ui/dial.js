// A live model with goals. Move the sliders, watch the results, and stop when every goal is met.
import { html, useRef, useState } from '../vendor/preact.js';
import { readDial, dialDone } from '../core/dial.js';
import { Text, inline } from './text.js';
import { Icon } from './icons.js';
import { fmt } from './numinput.js';

const say = (v, unit) => (v && typeof v === 'object' ? 'n/a' : fmt(unit === '%' ? Math.round(v * 10) / 10 : unit === 'x' ? Math.round(v * 100) / 100 : unit === '$M' ? (Math.abs(v) < 20 ? Math.round(v * 10) / 10 : Math.round(v)) : Math.round(v * 100) / 100, unit));
export function Dial({ step, onDone, onChecked, inPage, doneLabel }) {
  const [v, setV] = useState(() => step.inputs.map((x) => x.start)), [end, setEnd] = useState(null), next = useRef(null);
  const r = readDial(step, v), ok = dialDone(r);
  const set = (i, n) => { if (!end) { const x = step.inputs[i]; setV(v.map((o, k) => (k === i ? Math.min(x.max, Math.max(x.min, Number(n.toFixed(4)))) : o))); } };
  const finish = (gaveUp) => { if (gaveUp) setV(step.answer); const out = { correct: !gaveUp, score: gaveUp ? 0 : 1, confidence: 'think', id: step.id, gaveUp }; setEnd(out); onChecked?.(out); setTimeout(() => next.current?.focus(), 0); };
  return html`<div class=${`ex t-dial ${end ? 'checked' : ''}`}><h2 class="q" tabindex="-1">${inline(step.q)}</h2>
    <div class="dial"><div class="dialin">${step.inputs.map((x, i) => html`<div class="dialrow"><label for=${`${step.id}-${i}`}>${x.label}</label><output class="mono">${say(v[i], x.unit)}</output>
        <div class="sl"><button type="button" class="nudge" aria-label=${`Lower ${x.label}`} disabled=${!!end || v[i] <= x.min} onClick=${() => set(i, v[i] - x.step)}>−</button>
        <input id=${`${step.id}-${i}`} type="range" min=${x.min} max=${x.max} step=${x.step} value=${v[i]} disabled=${!!end} aria-valuetext=${say(v[i], x.unit)} onInput=${(e) => set(i, +e.currentTarget.value)} />
        <button type="button" class="nudge" aria-label=${`Raise ${x.label}`} disabled=${!!end || v[i] >= x.max} onClick=${() => set(i, v[i] + x.step)}>+</button></div></div>`)}</div>
      <dl class="dialout">${r.out.map((o) => html`<div><dt>${o.label}</dt><dd class="mono">${say(o.value, o.unit)}</dd></div>`)}</dl></div>
    <ul class="plain goals" aria-live="polite">${r.checks.map((c) => html`<li class=${c.ok ? 'on' : ''}><span class="box"><${Icon} name=${c.ok ? 'check' : 'x'} size=${16} /></span><span>${inline(c.label)}<span class="sr">${c.ok ? ', done' : ', not yet'}</span></span></li>`)}</ul>
    ${end && html`<section class=${`feedback ${end.correct ? 'good' : 'bad'}`}><h3>${end.correct ? 'That works.' : 'Here is one that works.'}</h3><${Text} text=${step.why} /></section>`}
    <div class=${`bar ${inPage ? 'inpage' : ''}`}>${end ? html`<button type="button" ref=${next} class="btn primary big grow" onClick=${() => onDone?.(end)}>${doneLabel || 'Continue'}</button>`
      : html`<div class="askrow"><span class="ask" role="status">${ok ? 'Every goal is met.' : 'Move the inputs until every goal is met.'}</span><button type="button" class="linkbtn" onClick=${() => finish(true)}>Show me</button></div><button type="button" class="btn primary big grow" disabled=${!ok} onClick=${() => finish(false)}>Lock it in</button>`}</div></div>`;
}
