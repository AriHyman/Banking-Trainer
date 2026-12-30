// Model building and projects: a real spreadsheet, one formula at a time, with decisions and a spoken defense mixed in.
import { html, useEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { loadBuilds, loadBuild } from '../core/content.js';
import { check, fillFrom, mark, solved, span, targets } from '../core/model.js';
import { addXp, recordAnswer } from '../core/progress.js';
import { getState, update, useStore } from '../core/store.js';
import { Await, PageHead, useLoad } from './bits.js';
import { Exercise } from './exercise.js';
import { Icon } from './icons.js';
import { TopBar } from './player.js';
import { Sheet } from './sheet.js';
import { PointCheck, Speak } from './speak.js';
import { Text, inline } from './text.js';
import { unitStyle } from './units.js';
import { Visual } from './visual.js';

const saved = (id) => getState().prefs.builds?.[id] || {};
const save = (id, patch) => update((s) => { s.prefs.builds = { ...s.prefs.builds, [id]: { ...s.prefs.builds?.[id], ...patch } }; });
const KIND = { model: 'Model', project: 'Project', capstone: 'Capstone' };

export function BuildCard({ b, state }) {
  const p = state.prefs.builds?.[b.id];
  return html`<a class="card simcard" style=${unitStyle(b.unit)} href=${`#/build/${b.id}`}><span class="small muted">${KIND[b.kind]}, about ${b.minutes} minutes</span><h3 class="h3">${b.title}</h3><p>${inline(b.blurb)}</p>
    ${p?.alone ? html`<span class="told"><${Icon} name="check" size=${15} />Built from a blank sheet</span>` : p?.done ? html`<span class="told"><${Icon} name="check" size=${15} />Built${b.kind === 'model' ? '. Next: the blank sheet' : ''}</span>` : p?.n ? html`<span class="small">Step ${p.n + 1} of ${b.steps}. Continue</span>` : null}</a>`;
}
export function BuildScreen({ id }) {
  const load = useLoad(id ? () => loadBuild(id) : loadBuilds, [id]), state = useStore(), [run, setRun] = useState(0);
  if (id) return html`<${Await} load=${load} what="the model">${(b) => html`<${Runner} key=${b.id + run} b=${b} again=${() => { save(b.id, { n: 0 }); setRun(run + 1); }} />`}<//>`;
  return html`<${Await} load=${load} what="the models">${(all) => html`<div class="wrap page"><${PageHead} title="Build">Learn each model by building it in a spreadsheet, one formula at a time. Build it again from a blank sheet, with no help. Then take on a project where nobody tells you the formula, and defend your answer out loud.<//>
    ${[['model', 'Build the models', 'Each step says what the row means, where the numbers come from and what to type.'], ['project', 'Unit projects', 'A brief, a company and an empty sheet. You make the call at the end.'], ['capstone', 'Capstone', 'One company, every unit at once.']].map(([k, h, l]) => { const list = all.filter((b) => b.kind === k); return list.length > 0 && html`<section class="buildlist"><h2>${h}</h2><p class="muted">${l}</p><ul class="plain grid two">${list.map((b) => html`<li><${BuildCard} b=${b} state=${state} /></li>`)}</ul></section>`; })}</div>`}<//>`;
}

function Runner({ b, again }) {
  const total = b.steps.length, was = saved(b.id), start = was.done ? 0 : Math.min(was.n || 0, total);
  const [n, setN] = useState(start), [on, setOn] = useState(start > 0), [alone, setAlone] = useState(false);
  const top = useRef(null), s = b.steps[n];
  useEffect(() => { scrollTo(0, 0); top.current?.focus({ preventScroll: true }); }, [n, on, alone]);
  const next = () => { const m = n + 1; save(b.id, m === total ? { n: 0, done: true } : { n: m }); if (m === total && !was.done) addXp(b.kind === 'model' ? 40 : 80); setN(m); };
  const fmts = useMemo(() => { const f = { ...b.fmt }; for (const x of b.steps) if (x.at && x.fmt) for (const r of [x.at, ...span(x.fill)]) f[r] = x.fmt; return f; }, [b]);
  const frame = (body, v) => html`<div class="player build" style=${unitStyle(b.unit)}><${TopBar} exit="#/build" value=${v} label=${b.title} /><div class="stagewrap">${body}</div></div>`;
  if (alone) return frame(html`<${Blank} b=${b} fmts=${fmts} top=${top} back=${() => setAlone(false)} />`, 0);
  if (!on) return frame(html`<div class="ex intro"><p class="over"><span class="dot"></span> ${KIND[b.kind]}</p><h1 ref=${top} tabindex="-1">${b.title}</h1><${Text} class="lede" text=${b.intro} />${b.visual && html`<${Visual} visual=${b.visual} />`}
    <p class="small muted">About ${b.minutes} minutes. It saves after every step, so you can stop and come back.</p><div class="bar">${b.kind === 'model' && html`<button type="button" class="btn big" onClick=${() => setAlone(true)}>Blank sheet</button>`}<button type="button" class="btn primary big grow" onClick=${() => setOn(true)}>${b.kind === 'model' ? 'Build it step by step' : 'Open the sheet'}</button></div></div>`, 0);
  if (!s) return frame(html`<${Finished} b=${b} fmts=${fmts} top=${top} again=${again} blank=${() => setAlone(true)} />`, 1);
  return frame(html`<p class="phase">Step ${n + 1} of ${total}</p>
    ${s.at ? html`<${CellStep} key=${n} b=${b} i=${n} s=${s} fmts=${fmts} top=${top} next=${next} />` : s.ex ? html`<div key=${n}><${Exercise} step=${s.ex} onChecked=${(r) => recordAnswer(s.ex, r, { review: false })} onDone=${next} /><${Behind} b=${b} n=${n} fmts=${fmts} /></div>`
      : s.say ? html`<${Say} key=${n} item=${s.say} b=${b} n=${n} fmts=${fmts} top=${top} next=${next} />`
      : html`<div key=${n} class="ex teach"><h1 class="q" ref=${top} tabindex="-1">${inline(s.title)}</h1><${Text} class="body" text=${s.teach} />${s.visual && html`<${Visual} visual=${s.visual} />`}<${Behind} b=${b} n=${n} fmts=${fmts} /><div class="bar"><button type="button" class="btn primary big grow" onClick=${next}>Continue</button></div></div>`}`, n / total);
}
/** The sheet so far, for steps that ask about it. */
const Behind = ({ b, n, fmts }) => { const [at, setAt] = useState('A1'), cells = useMemo(() => solved(b, n), [b, n]); return html`<section class="behind"><h2 class="h4">Your sheet so far</h2><${Sheet} rows=${b.rows} cols=${b.cols} cells=${cells} fmt=${(r) => fmts[r]} locked=${() => true} sel=${at} onSel=${setAt} /></section>`; };

const WRONG = {
  empty: 'Type a formula first.', error: 'That formula has an error in it. Check the brackets, and that every cell it points to has a number.',
  value: 'Not the right number yet. Read the step again and check which cells you point to, and the sign.',
  typed: 'The number is right, but it is typed in. Start with = and point to the cells, so the model updates when an input changes.',
  fixed: 'Right for these numbers, but it would break if an input changed. Look for a typed number, or a cell that only happens to match.',
  copy: 'Right in this cell, but it goes wrong when copied across. An input that sits in one cell needs dollar signs, like $B$4.',
};
function CellStep({ b, i, s, fmts, top, next }) {
  const base = useMemo(() => solved(b, i), [b, i]);
  const [cells, setCells] = useState(base), [at, setAt] = useState(s.at), [msg, setMsg] = useState(null), [ok, setOk] = useState(false), [help, setHelp] = useState(0), [filled, setFilled] = useState(false);
  const last = useRef(null);
  const set = (ref, raw) => {
    if (ref !== s.at || ok) return;
    const c = { ...base, [ref]: raw }; setCells(c);
    const r = check(b, i, raw);
    if (r.ok) { setOk(true); setMsg(null); addXp(help > 1 ? 1 : 3); if (!s.fill) setCells({ ...base, [s.at]: raw }); } else { setMsg(WRONG[r.why]); setHelp((h) => Math.max(h, 0)); }
  };
  useEffect(() => { if (ok || msg) last.current?.scrollIntoView({ block: 'nearest' }); if (ok) last.current?.querySelector('button')?.focus({ preventScroll: true }); }, [ok, msg, filled]);
  const copy = () => { setCells(fillFrom(cells, s.at, s.fill)); setFilled(true); };
  const many = s.fill && span(s.fill).at(-1);
  return html`<div class="ex"><h1 class="q" ref=${top} tabindex="-1">${inline(s.title)}</h1>${s.teach && html`<${Text} class="body" text=${s.teach} />`}
    <p class="task"><b>In ${s.at}:</b> ${inline(s.do)}</p>
    <${Sheet} rows=${b.rows} cols=${b.cols} cells=${cells} onSet=${set} fmt=${(r) => fmts[r]} locked=${(r) => ok || r !== s.at} target=${new Set([s.at])} sel=${at} onSel=${setAt} after />
    <div ref=${last} aria-live="polite">${ok ? html`<section class="feedback good"><h3>Right.</h3>${s.why && html`<${Text} text=${s.why} />`}
        ${s.fill && !filled ? html`<button type="button" class="btn primary big" onClick=${copy}>Copy it across to ${many}</button>` : html`<button type="button" class="btn primary big" onClick=${next}>${i === b.steps.length - 1 ? 'Finish' : 'Next step'}</button>`}</section>`
      : html`${msg && html`<p class="note bad">${msg}</p>`}${help > 0 && s.hint && html`<p class="note"><b>Hint:</b> ${inline(s.hint)}</p>`}${help > 1 && html`<p class="note"><b>One way to write it:</b> <code>${s.f}</code></p>`}
        <div class="row">${help < 2 && html`<button type="button" class="linkbtn" onClick=${() => setHelp(s.hint ? help + 1 : 2)}>${help || !s.hint ? 'Show the formula' : 'Hint'}</button>`}${at !== s.at && html`<button type="button" class="linkbtn" onClick=${() => setAt(s.at)}>Back to ${s.at}</button>`}</div>`}</div></div>`;
}
/** The same model with only the inputs and row names. Any order, checked on request, with help one cell at a time. */
function Blank({ b, fmts, top, back }) {
  const todo = useMemo(() => targets(b), [b]), mine = useMemo(() => new Set(todo.map((t) => t.ref)), [todo]);
  const [typed, setTyped] = useState(() => saved(b.id).blank || {}), [at, setAt] = useState(todo[0].ref), [marks, setMarks] = useState(null), [help, setHelp] = useState(0);
  const out = useRef(null), cells = useMemo(() => ({ ...b.cells, ...typed }), [typed]);
  const keep = (t) => { setTyped(t); setMarks(null); save(b.id, { blank: t }); };
  const set = (ref, raw) => { if (mine.has(ref)) { const t = { ...typed }; if (raw) t[ref] = raw; else delete t[ref]; keep(t); } };
  const go = (ref) => { setAt(ref); setHelp(0); };
  const here = todo.find((t) => t.ref === at), s = here && b.steps[here.step], start = s?.at, full = useMemo(() => solved(b), [b]);
  const filled = Object.keys(typed).length, right = marks?.filter((m) => m.state === 'right').length, done = right === todo.length, bad = marks?.filter((m) => m.state === 'wrong') || [];
  const name = (ref) => b.cells['A' + ref.replace(/^[A-Z]+/, '')] || ref;
  const look = () => {
    const m = mark(b, cells); setMarks(m);
    if (m.every((x) => x.state === 'right')) { if (!saved(b.id).alone) addXp(80); save(b.id, { alone: true, done: true }); } else { const w = m.find((x) => x.state === 'wrong'); if (w) go(w.ref); }
    setTimeout(() => out.current?.scrollIntoView({ block: 'nearest' }), 0);
  };
  return html`<div class="ex"><h1 class="q" ref=${top} tabindex="-1">Blank sheet: ${b.title}</h1>
    <p>You have the inputs and the row names. Write every formula yourself, in any order. It saves as you go.</p>
    <${Sheet} rows=${b.rows} cols=${b.cols} cells=${cells} onSet=${set} fmt=${(r) => fmts[r]} locked=${(r) => !mine.has(r)} target=${new Set(marks ? bad.map((m) => m.ref) : todo.filter((t) => !typed[t.ref]).map((t) => t.ref))} sel=${at} onSel=${go} after />
    <div ref=${out} aria-live="polite">${done ? html`<section class="feedback good"><h3>You built it alone.</h3><p>All ${todo.length} cells are right, and they still work when the inputs change. Change an input in the guided version to see how the answer moves, or clear this and see how fast you can do it.</p></section>`
      : marks ? html`<p class=${`note ${bad.length ? 'bad' : ''}`}><b>${right} of ${todo.length} cells are right.</b>${bad.length ? html` ${bad.length} ${bad.length === 1 ? 'needs' : 'need'} another look, marked in yellow. Start with ${bad[0].ref}, ${name(bad[0].ref)}. ${bad[0].why === 'value' ? 'The number is off. Check which cells it points to, the sign, and whether an input needs dollar signs, like $B$2.' : WRONG[bad[0].why]}` : ' The rest are still empty.'}</p>` : html`<p class="small muted">${filled} of ${todo.length} cells filled in.</p>`}
      ${s && help > 0 && html`<p class="note"><b>${inline(s.title)}.</b> ${inline(s.hint || s.do)}</p>`}${s && help > 1 && html`<p class="note"><b>One way to write ${at}:</b> <code>${full[at]}</code></p>`}</div>
    <div class="row">${s?.fill && typed[start] && html`<button type="button" class="btn" onClick=${() => { const c = fillFrom(cells, start, s.fill); keep({ ...typed, ...Object.fromEntries(span(s.fill).map((r) => [r, c[r]])) }); }}>Copy ${start} across</button>`}
      ${s && help < 2 && html`<button type="button" class="linkbtn" onClick=${() => setHelp(help + 1)}>${help ? 'Show the formula' : `Hint for ${at}`}</button>`}
      ${filled > 0 && html`<button type="button" class="linkbtn" onClick=${() => { keep({}); setHelp(0); }}>Clear my work</button>`}</div>
    <div class="bar"><button type="button" class="btn big" onClick=${back}>Back</button><button type="button" class="btn primary big grow" disabled=${!filled} onClick=${look}>Check my sheet</button></div></div>`;
}
function Say({ item, b, n, fmts, top, next }) {
  const [said, setSaid] = useState(null);
  return html`<div class="ex"><h1 class="q" ref=${top} tabindex="-1">${inline(item.q)}</h1>${!said && html`<p class="muted">Answer as if the person asking is across the table. Say it out loud or type it.</p>`}
    ${said ? html`<${PointCheck} item=${item} text=${said.text} onDone=${next} />` : html`<${Speak} target=${90} outLoud onDone=${setSaid} />`}
    ${!said && html`<${Behind} b=${b} n=${n} fmts=${fmts} />`}</div>`;
}
function Finished({ b, fmts, top, again, blank }) {
  const full = useMemo(() => solved(b), [b]), [cells, setCells] = useState(full), [at, setAt] = useState(b.end.start || 'B2');
  return html`<div class="result"><div class="resulthead"><h1 ref=${top} tabindex="-1">${b.kind === 'model' ? 'You built it' : 'Project done'}</h1><p class="lede">${inline(b.end.text)}</p></div>
    ${b.kind === 'model' && html`<section class="card"><h2 class="h3">Can you do it alone?</h2><p>Same company, same inputs, no instructions. Fill in the sheet in any order and check it when you like. If you can do this, you can build the model.</p><button type="button" class="btn primary" onClick=${blank}>Open a blank sheet</button></section>`}
    ${b.end.say && html`<p class="sayit"><span>Say it</span>${inline(b.end.say)}</p>`}
    <section class="card"><h2 class="h3">Now push on it</h2><p>Every cell is open. Change an input and guess what happens to the answer before you press Enter.</p><ul>${b.end.play.map((p) => html`<li>${inline(p)}</li>`)}</ul>
      <${Sheet} rows=${b.rows} cols=${b.cols} cells=${cells} onSet=${(r, x) => setCells({ ...cells, [r]: x })} fmt=${(r) => fmts[r]} sel=${at} onSel=${setAt} />
      <button type="button" class="btn" onClick=${() => setCells(full)}>Reset the sheet</button></section>
    <div class="row"><a class="btn primary big" href="#/build">All models and projects</a><a class="btn big" href=${`#/unit/${b.unit}`}>Back to the unit</a><button type="button" class="btn big" onClick=${again}>Build it again</button></div></div>`;
}
