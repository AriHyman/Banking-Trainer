// The full-screen player: lessons, checkpoints and reviews all run through it.
import { html, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { advance, sessionProgress, isGraded, lessonSession, checkpointSession, reviewSession } from '../core/session.js';
import { recordAnswer, completeLesson } from '../core/progress.js';
import { getState, useStore } from '../core/store.js';
import { loadUnits, loadDeals } from '../core/content.js';
import { Exercise } from './exercise.js';
import { Explain } from './explain.js';
import { Text, inline } from './text.js';
import { Visual } from './visual.js';
import { Icon, Rings } from './icons.js';
import { Await, NotFound, Sources, useLoad } from './bits.js';
import { findLesson, unitStyle, seedOf, lessonMinutes, mainLessons } from './units.js';
import { fmt } from './numinput.js';
import { jobId } from '../core/path.js';
import { mastery } from '../core/progress.js';

export const TopBar = ({ exit, value, label, right }) => html`<div class="topbar">${typeof exit === 'function' ? html`<button type="button" class="quit" onClick=${exit} aria-label="Leave"><${Icon} name="x" size=${22} /></button>` : html`<a class="quit" href=${exit} aria-label="Leave"><${Icon} name="x" size=${22} /></a>`}
  <div class="pbar" role="progressbar" aria-label=${label || 'Progress'} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(value * 100)}><i style=${`width:${value * 100}%`}></i></div>
  ${right && html`<span class="mono small tright">${right}</span>`}</div>`;

/** A solved problem, uncovered one line at a time. */
function Worked({ step, onDone }) {
  const [n, setN] = useState(0);
  const all = n >= step.steps.length, last = useRef(null);
  const go = () => (all ? onDone() : setN(n + 1));
  useEffect(() => { if (n) last.current?.scrollIntoView({ block: 'nearest' }); }, [n]);
  useLayoutEffect(() => {
    const on = (e) => { if (e.key === 'Enter' && !e.target.closest?.('a,button,summary')) { e.preventDefault(); go(); } };
    addEventListener('keydown', on); return () => removeEventListener('keydown', on);
  });
  return html`<div class="ex teach"><p class="over">Watch one solved</p><h2 class="q" tabindex="-1">${inline(step.q)}</h2>
    <ol class="plain worked solve" aria-live="polite">${step.steps.slice(0, n).map((s, i) => html`<li ref=${i === n - 1 ? last : null}>${inline(s)}</li>`)}</ol>
    ${all && html`<p class="sayit"><span>Answer: ${fmt(step.answer, step.unit)}</span>${inline(step.why)}</p>`}
    <div class="bar"><button type="button" class="btn primary big grow" onClick=${go}>${all ? 'My turn' : n ? 'Next step' : 'Show the first step'}</button></div></div>`;
}

/** The lesson so far, to look back at while practicing. */
function LookBack({ cards, onClose }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return html`<dialog class="sheet" ref=${ref} onClose=${onClose} onClick=${(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-label="The lesson">
    <div class="sheetin"><div class="row between"><h2 class="h3">The lesson</h2><button type="button" class="btn" onClick=${() => ref.current.close()}>Close</button></div>
    ${cards.map((c) => html`<section><h3 class="h4">${inline(c.title)}</h3><${Text} class="body" text=${c.body} />${c.visual && html`<${Visual} visual=${c.visual} />`}</section>`)}</div></dialog>`;
}

export function Teach({ step, onDone }) {
  useLayoutEffect(() => {
    const on = (e) => { if (e.key === 'Enter' && !e.target.closest?.('a,button,summary')) { e.preventDefault(); onDone(); } };
    addEventListener('keydown', on); return () => removeEventListener('keydown', on);
  });
  const event = step.t === 'event';
  return html`<div class=${`ex teach ${event ? 'event' : ''}`}>
    ${event && html`<p class="year">${step.year}</p>`}
    <h2 class="q" tabindex="-1">${inline(step.title)}</h2>
    <${Text} class="body" text=${step.body} />
    ${step.visual && html`<${Visual} visual=${step.visual} />`}
    ${step.say && html`<p class="sayit"><span>${step.stage ? "The idea" : "Say it"}</span>${inline(step.say)}</p>`}
    ${event && html`<p class="sayit"><span>What it teaches</span>${inline(step.point)}</p><details class="src"><summary>Sources</summary><${Sources} sources=${step.sources} /></details>`}
    <div class="bar"><button type="button" class="btn primary big grow" onClick=${() => onDone()}>${event ? 'Continue' : 'Got it'}</button></div>
  </div>`;
}

/** Put focus where the next key press should go: the number box with a real keyboard, otherwise the heading. */
export const focusStep = (el) => ((matchMedia('(pointer: fine)').matches && el?.querySelector('.numinput.big input')) || el?.querySelector('.q, h1'))?.focus({ preventScroll: true });

/** Runs a session object from core/session.js. `result` renders the end screen. */
export function Player({ initial, exit, onFinish, result, unitId }) {
  const [ses, setSes] = useState(initial);
  const [combo, setCombo] = useState(0);
  const [, tick] = useState(0);
  const [back, setBack] = useState(false);
  const main = useRef(null), finished = useRef(false);
  const step = ses.steps[ses.index];
  const xp0 = useRef(getState().xp);
  useEffect(() => {
    if (ses.done && !finished.current) { finished.current = true; onFinish?.(ses); tick(1); }
    scrollTo(0, 0);
    focusStep(main.current);
  }, [ses.index, ses.done]);
  const next = (r) => setSes((s) => advance(s, r));
  const checked = (r) => {
    recordAnswer(step, r, { retry: !!step.retry });
    if (isGraded(step)) setCombo((c) => (r.correct ? c + 1 : 0));
  };
  if (ses.done) return html`<div class="player end" ref=${main} style=${unitStyle(unitId)}>${result({ ses, xp: getState().xp - xp0.current })}</div>`;
  const passive = step.t === 'teach' || step.t === 'event';
  const cards = ses.steps.slice(0, ses.index).filter((s) => s.t === 'teach');
  return html`<div class="player" ref=${main} style=${unitStyle(unitId || step.unitId)}>
    <${TopBar} exit=${exit} value=${sessionProgress(ses)} label=${ses.title} right=${combo >= 3 ? html`<span class="combo" key=${combo}>${combo} in a row</span>` : null} />
    <div class="stagewrap" key=${ses.index}>
      ${step.retry ? html`<p class="chip fill again">Another go at one you missed</p>` : null}
      ${step.stage && !step.retry ? html`<p class="phase">${step.stage}${step.phase === 'practice' && cards.length > 0 && html`<button type="button" class="linkbtn" onClick=${() => setBack(true)}>Look back at the lesson</button>`}</p>` : step.phase === 'learn' ? html`<p class="phase">Lesson${ses.parts > 1 ? ` part ${step.part + 1}` : ''}, ${step.card} of ${step.cards}</p>`
        : step.phase === 'practice' ? html`<p class="phase">Practice${cards.length > 0 && html`<button type="button" class="linkbtn" onClick=${() => setBack(true)}>Look back at the lesson</button>`}</p>` : null}
      ${back && html`<${LookBack} cards=${cards} onClose=${() => setBack(false)} />`}
      ${step.t === 'explain' ? html`<${Explain} step=${step} onDone=${() => { recordAnswer(step, { correct: true, confidence: 'think' }); next(); }} />` : step.t === 'worked' ? html`<${Worked} step=${step} onDone=${next} />` : passive ? html`<${Teach} step=${step} onDone=${next} />`
        : html`<${Exercise} step=${step} onChecked=${step.t === 'lab' ? null : checked} onDone=${(r) => { if (step.t === 'lab') recordAnswer(step, { correct: true, confidence: 'think' }); next(r); }} />`}
    </div></div>`;
}

const missed = (ses) => { const ids = new Set(ses.results.filter((r) => !r.correct).map((r) => r.id)); return ses.steps.filter((s, i, a) => ids.has(s.id) && a.findIndex((x) => x.id === s.id) === i); };

function Score({ ses, xp, title, lead, ring, children }) {
  const first = ses.results.filter((r) => !r.retry), right = first.filter((r) => r.correct).length;
  const sureMiss = first.filter((r) => !r.correct && r.confidence === 'sure').length;
  const miss = missed(ses);
  return html`<div class="result"><div class="resulthead">${ring}<h1 tabindex="-1">${title}</h1>${lead && html`<p class="lede">${lead}</p>`}</div>
    ${first.length > 0 && html`<div class="panel-dark"><div class="stats">
      <div class="stat"><span class="v">${right}/${first.length}</span><span class="l">right first time</span></div>
      <div class="stat"><span class="v">${sureMiss}</span><span class="l">sure but wrong</span></div>
      <div class="stat"><span class="v">+${xp}</span><span class="l">XP</span></div></div></div>`}
    ${children}
    ${miss.length > 0 && html`<section><h2>What to look at again</h2><ul class="plain missed">${miss.map((s) => html`<li><b>${inline(s.q)}</b>${s.why && html`<p class="muted">${inline(s.why)}</p>`}</li>`)}</ul>
      <p class="small muted">These are in your review queue already.</p></section>`}</div>`;
}

export function LessonScreen({ id }) {
  const load = useLoad(loadUnits, []);
  return html`<${Await} load=${load} what="the lesson">${(units) => {
    const hit = findLesson(units, id);
    return hit ? html`<${Lesson} key=${id} ...${hit} />` : html`<${NotFound} what="lesson" />`;
  }}<//>`;
}
function Lesson({ unit, lesson, next }) {
  const [on, setOn] = useState(false);
  const initial = useMemo(() => lessonSession(lesson), [lesson]);
  const store = useStore();
  const idx = unit.lessons.indexOf(lesson), own = unit.mode === 'understand', count = mainLessons(unit).length;
  // Lesson n is followed by the recite items nearest to it in the unit's list.
  const per = Math.max(1, Math.round(unit.recite.length / unit.lessons.length));
  const words = new Set(`${lesson.title} ${lesson.goal}`.toLowerCase().match(/[a-z]{4,}/g) || []);
  const say = useMemo(() => unit.recite.map((r, i) => ({ r, s: (r.topic.toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => words.has(w)).length * 3 - Math.abs(i / per - idx) * 0.4 })).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.r), [lesson]);
  useEffect(() => { if (!on) { const k = (e) => { if (e.key === 'Enter' && !e.target.closest?.('a,button')) setOn(true); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); } }, [on]);
  if (!on) return html`<div class="player" style=${unitStyle(unit.id)}><${TopBar} exit=${`#/unit/${unit.id}`} value=${0} />
    <div class="stagewrap"><div class="ex intro"><p class="over"><span class="dot"></span> ${unit.title} <span class="muted">${lesson.optional ? 'Optional background' : `Lesson ${idx + 1} of ${count}`}</span></p>
      <h1 tabindex="-1">${lesson.title}</h1><p class="lede">${inline(lesson.goal)}</p>
      ${lesson.use && html`<p class="sayit"><span>Why it matters</span>${inline(lesson.use)}</p>`}
      <p class="muted">About ${lessonMinutes(lesson)} minutes. ${lesson.story ? 'A decision to make, the thinking behind it, then situations you have not seen.' : 'First a short lesson, then practice.'} You can look back at the lesson at any time while you practice.</p>
      <p class="small muted keys">On a keyboard: number keys pick, Enter moves on.</p>
      <div class="bar"><button type="button" class="btn primary big grow" onClick=${() => setOn(true)}>Start the lesson</button></div></div></div></div>`;
  return html`<${Player} initial=${initial} unitId=${unit.id} exit=${`#/unit/${unit.id}`} onFinish=${(s) => completeLesson(lesson.id, s.score)}
    result=${(p) => html`<${Score} ...${p} title="Lesson done" lead=${lesson.goal} ring=${html`<${Rings} value=${mastery(store, unit)} size=${112} seed=${seedOf(unit.id)} label=${`${unit.title}: ${Math.round(mastery(store, unit) * 100)}% learned`} />`}>
      ${!own && say.length > 0 && html`<section class="card"><h2>Now say it from memory</h2><p class="muted">Knowing it on a screen is not the same as saying it. Try one of these out loud.</p>
        <ul class="plain linklist">${say.map((r) => html`<li><a href=${`#/recite/${unit.id}?id=${r.id}`}><span>${r.q}</span><${Icon} name="right" /></a></li>`)}</ul></section>`}
      <div class="row">${next ? html`<a class="btn primary big" href=${`#/lesson/${next.id}`}>Next: ${next.title}</a>` : html`<a class="btn primary big" href=${`#/sims/${jobId(unit.id)}`}>Take the desk</a><a class="btn big" href=${`#/checkpoint/${unit.id}`}>Take the checkpoint</a>`}<a class="btn big" href="#/">Back to the trail</a></div><//>`} />`;
}

export function CheckpointScreen({ id }) {
  const load = useLoad(loadUnits, []);
  const [round, setRound] = useState(0);
  return html`<${Await} load=${load} what="the checkpoint">${(units) => {
    const unit = units.find((u) => u.id === id);
    return unit ? html`<${Checkpoint} key=${id + round} unit=${unit} units=${units} again=${() => setRound(round + 1)} />` : html`<${NotFound} what="checkpoint" />`;
  }}<//>`;
}
function Checkpoint({ unit, units, again }) {
  const initial = useMemo(() => ({ ...checkpointSession(unit, 16), requeue: false }), [unit]);
  const after = units[units.indexOf(unit) + 1];
  const finish = (s) => { if (s.score >= 0.8) mainLessons(unit).forEach((l) => { if (!getState().lessons[l.id]?.done) completeLesson(l.id, s.score); }); };
  return html`<${Player} initial=${initial} unitId=${unit.id} exit=${`#/unit/${unit.id}`} onFinish=${finish} result=${({ ses, xp }) => {
    const pass = ses.score >= 0.8;
    const weak = Object.values(ses.results.filter((r) => !r.correct).reduce((m, r) => { const s = ses.steps.find((x) => x.id === r.id); const l = unit.lessons.find((x) => x.id === s?.lessonId); if (l) m[l.id] = l; return m; }, {}));
    return html`<${Score} ses=${ses} xp=${xp} title=${pass ? 'You know this unit' : 'Not there yet'} lead=${pass ? `${unit.title} is marked as learned. ${unit.mode === 'understand' ? 'Saying it smoothly is separate practice for interviews.' : 'The last part is saying it out loud.'}` : 'Eight in ten passes. The lessons below cover what you missed.'}>
      ${!pass && weak.length > 0 && html`<section class="card"><h2>Start with these</h2><ul class="plain linklist">${weak.map((l) => html`<li><a href=${`#/lesson/${l.id}`}><span>${l.title}</span><${Icon} name="right" /></a></li>`)}</ul></section>`}
      <div class="row">${pass ? html`<a class="btn primary big" href=${`#/recite/${unit.id}`}>Recite ${unit.short || unit.title}</a>${after && html`<a class="btn big" href=${`#/unit/${after.id}`}>Next unit: ${after.title}</a>`}` : html`<button type="button" class="btn primary big" onClick=${again}>Try again with new questions</button>`}<a class="btn big" href=${`#/unit/${unit.id}`}>Back to the unit</a></div><//>`;
  }} />`;
}

export function ReviewScreen() {
  const load = useLoad(async () => { const [units, deals] = await Promise.all([loadUnits(), loadDeals().catch(() => [])]); return { units, deals }; }, []);
  const [round, setRound] = useState(0);
  return html`<${Await} load=${load} what="your review">${({ units, deals }) => html`<${Review} key=${round} units=${units} deals=${deals} again=${() => { setRound(round + 1); }} />`}<//>`;
}
function Review({ units, deals, again }) {
  const initial = useMemo(() => reviewSession(getState(), units, 15, { deals }), []);
  const [go, setGo] = useState(initial.dueCount > 0);
  if (!initial.steps.length || !go) return html`<div class="wrap page narrow"><div class="card notyet"><h1 class="h2">${initial.steps.length ? 'Nothing is due' : 'Nothing to review yet'}</h1>
    <p>${initial.steps.length ? 'Your next items come back over the next few days. You can still practice ahead, though waiting works better.' : 'Every exercise you answer joins this queue. Ones you miss come back sooner, and ones you were sure about but missed come back first.'}</p>
    <div class="row">${initial.steps.length ? html`<button type="button" class="btn primary" onClick=${() => setGo(true)}>Practice ahead</button>` : html`<a class="btn primary" href="#/">Start a lesson</a>`}<a class="btn" href="#/recite">Recite an answer</a><a class="btn" href="#/drill">Do a drill</a></div></div></div>`;
  return html`<${Player} initial=${initial} exit="#/" result=${(p) => html`<${Score} ...${p} title="Review done" lead="Mixed review is what moves an answer from this week to next year.">
    <div class="row"><button type="button" class="btn primary big" onClick=${again}>Review more</button><a class="btn big" href="#/recite">Recite an answer</a><a class="btn big" href="#/">Back to the trail</a></div><//>`} />`;
}
