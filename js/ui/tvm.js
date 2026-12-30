// The TVM Solver: a calculator screen with N, I%, PV, PMT, FV, P/Y, C/Y and END or BEGIN.
// Leave the unknown blank and solve, as on a TI-84 Plus.
import { html, useRef, useState } from '../vendor/preact.js';
import { KEYS, NAMES, digits, read, solveSetting, solveTvm } from '../core/tvm.js';
import { flipSign, fmt } from './numinput.js';

const HELP = { n: 'How many payments or periods', i: 'Yearly rate, as a percent', pv: 'Money today', pmt: 'Payment each period', fv: 'Money at the end', py: 'Payments a year', cy: 'Compounding periods a year' };
export const EMPTY = { n: '', i: '', pv: '', pmt: '', fv: '', py: '1', cy: '1', begin: false };

/** A filled-in screen to look at, with the solved line marked. */
export function TvmScreen({ set }) {
  const { key, value } = solveSetting(set), py = set.py || '1';
  const line = (k, v, on) => html`<li class=${on ? 'solved' : ''}><span aria-hidden="true">${on ? '■' : ''}</span><span>${NAMES[k]}=${v}</span></li>`;
  return html`<div class="lcd still" role="group" aria-label=${`TVM Solver, solved for ${NAMES[key]}`}><ol class="plain">${KEYS.map((k) => line(k, k === key ? digits(value).replace('-', '−') : String(set[k]).replace('-', '−'), k === key))}
    ${line('py', py)}${line('cy', set.cy || py)}<li><span></span><span>PMT: <b class=${set.begin ? '' : 'on'}>END</b> <b class=${set.begin ? 'on' : ''}>BEGIN</b></span></li></ol></div>`;
}

export function TvmSolver({ kept, onKeep, onUse }) {
  const [v, setV] = useState(kept || EMPTY), [want, setWant] = useState(null), [got, setGot] = useState(null), [note, setNote] = useState('');
  const root = useRef(null);
  const put = (x) => { setV(x); onKeep?.(x); };
  const type = (k, x) => { put(k === 'py' ? { ...v, py: x, cy: x } : { ...v, [k]: x }); setNote(''); if (got) { setWant(got.k === k ? null : got.k); setGot(null); } }; // as on the real one, C/Y follows P/Y
  const blank = KEYS.filter((k) => !String(v[k]).trim());
  // The line to solve: the one you tapped, else the only blank. PMT and FV left blank together with another count as zero.
  const main = blank.filter((k) => k !== 'pmt');
  const empty = main.length === 1 ? main[0] : null; // a line you just emptied beats the one solved before
  const target = want && (!empty || blank.includes(want)) ? want : (blank.length === 1 ? blank[0] : main.length === 1 ? main[0] : got?.k || null);
  const solve = () => {
    if (!target) { setNote(blank.length ? `Still blank: ${blank.map((k) => NAMES[k]).join(', ')}. Leave only the one you want to find. If there is no payment, PMT is 0.` : 'Tap the name of the line you want to solve for, then press Solve.'); return; }
    const x = {};
    for (const k of [...KEYS, 'py', 'cy']) { if (k === target) continue; const raw = String(v[k]).trim(), n = read(raw); if (n === null && (raw || !['pmt', 'fv', 'pv'].includes(k))) { setNote(raw ? `${NAMES[k]} is not a number yet.` : `${NAMES[k]} is needed to solve for ${NAMES[target]}.`); return; } x[k] = n ?? 0; }
    const out = solveTvm(target, { ...x, begin: v.begin });
    if (!Number.isFinite(out)) { setNote('No answer fits. Check the signs: money you pay out is negative and money you get back is positive.'); setGot(null); return; }
    put({ ...v, ...Object.fromEntries(['pv', 'pmt', 'fv'].filter((k) => k !== target && !String(v[k]).trim()).map((k) => [k, '0'])), [target]: digits(out) });
    setGot({ k: target, x: out }); setWant(null); setNote('');
  };
  const enter = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation();
    const all = [...root.current.querySelectorAll('input')], next = all[all.indexOf(e.currentTarget) + 1];
    if (target && (e.currentTarget.dataset.k === target || !next)) solve(); else next?.focus();
  };
  const pick = (k) => { setWant(want === k ? null : k); setNote(''); };
  const money = got && ['pv', 'pmt', 'fv'].includes(got.k);
  const row = (k) => html`<li class=${`${target === k ? 'want' : ''} ${got?.k === k ? 'solved' : ''}`}>
    ${KEYS.includes(k) ? html`<button type="button" class="nm" aria-pressed=${target === k ? 'true' : 'false'} aria-label=${`Solve for ${NAMES[k]}, ${HELP[k]}`} onClick=${() => pick(k)}><span class="mk" aria-hidden="true">${got?.k === k ? '■' : target === k ? '▸' : ''}</span>${NAMES[k]}=</button>` : html`<span class="nm"><span class="mk"></span>${NAMES[k]}=</span>`}
    <input data-k=${k} type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" value=${v[k]} aria-label=${`${NAMES[k]}, ${HELP[k]}`} placeholder=${target === k ? 'solve' : ''} onInput=${(e) => type(k, e.currentTarget.value)} onKeyDown=${enter} />
    ${['pv', 'pmt', 'fv', 'i'].includes(k) ? html`<button type="button" class="neg" aria-label=${`Change the sign of ${NAMES[k]}`} onClick=${() => type(k, flipSign(v[k]))}>(−)</button>` : html`<span></span>`}</li>`;
  return html`<div class="stack tvmsolver" ref=${root}><p class="small muted">Fill in what you know, leave the one you want blank, and press Solve. Money you pay out is negative. Money you get back is positive.</p>
    <div class="lcd"><ol class="plain">${KEYS.map(row)}${row('py')}${row('cy')}
      <li><span class="nm"><span class="mk"></span>PMT:</span><span class="ends" role="group" aria-label="When payments arrive">${[['END', false], ['BEGIN', true]].map(([l, b]) => html`<button type="button" class=${v.begin === b ? 'on' : ''} aria-pressed=${v.begin === b ? 'true' : 'false'} onClick=${() => { put({ ...v, begin: b }); if (got) setWant(got.k); setGot(null); }}>${l}</button>`)}</span><span></span></li></ol></div>
    <div aria-live="polite">${note ? html`<p class="note bad">${note}</p>` : got ? html`<p class="note good"><b>${NAMES[got.k]} = ${got.k === 'i' ? `${fmt(got.x, '%')} a year` : got.k === 'n' ? fmt(got.x) : fmt(got.x, '$')}</b>${money && got.x < 0 ? html`<br />The minus means this is money you pay out.` : ''}</p>` : null}</div>
    <div class="row"><button type="button" class="btn primary" onClick=${solve}>${target ? `Solve for ${NAMES[target]}` : 'Solve'}</button>
      <button type="button" class="btn" onClick=${() => { put(EMPTY); setGot(null); setWant(null); setNote(''); }}>Clear</button>
      ${onUse && got && html`<button type="button" class="btn" onClick=${() => onUse(money ? Math.abs(got.x) : got.x)}>Use as my answer</button>`}</div>
    <details><summary>What each line means</summary><dl class="gloss2">${Object.entries(HELP).map(([k, h]) => html`<div><dt class="mono">${NAMES[k]}</dt><dd>${h}</dd></div>`)}<div><dt class="mono">END</dt><dd>Payments come at the end of each period. BEGIN is for rent and leases paid up front.</dd></div></dl></details></div>`;
}
