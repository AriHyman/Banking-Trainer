import { html, useMemo, useState, useEffect, useRef } from '../vendor/preact.js';
import { loadUnits } from '../core/content.js';
import { interviewSession } from '../core/session.js';
import { GENERATORS, makeGen } from '../core/generators.js';
import { recordAnswer, setReciteLevel, addXp } from '../core/progress.js';
import { getState, update } from '../core/store.js';
import { shuffle, makeRng } from '../core/rng.js';
import { Await, PageHead, Pick, useLoad, plural } from './bits.js';
import { Exercise } from './exercise.js';
import { Speak, PointCheck, useTimer } from './speak.js';
import { TopBar, focusStep } from './player.js';
import { inline } from './text.js';
import { unitColor, unitStyle } from './units.js';

export const numericFor = (unitIds, n, seed) => {
  const rng = makeRng(seed);
  const ids = Object.keys(GENERATORS).filter((g) => !unitIds?.length || unitIds.includes(GENERATORS[g].unit));
  return shuffle(ids, rng).slice(0, n).map((g, i) => ({ ...makeGen(g, `${seed}:${i}`), t: 'num', gen: g, title: GENERATORS[g].title, unitId: GENERATORS[g].unit }));
};
/** Two spoken questions, then a number, and so on. */
export function buildInterview(units, { count, unitIds, level, numbers }, seed) {
  const nums = numbers ? numericFor(unitIds, Math.floor(count / 3), seed) : [];
  const talk = interviewSession(units, { count: count - nums.length, unitIds, level }, seed).steps;
  const out = [];
  while (talk.length || nums.length) { out.push(...talk.splice(0, 2)); if (nums.length) out.push(nums.shift()); }
  return out;
}

export function InterviewScreen() {
  const load = useLoad(loadUnits, []);
  const [cfg, setCfg] = useState(null);
  return html`<${Await} load=${load} what="the questions">${(units) => (cfg ? html`<${Live} key=${cfg.seed} units=${units} cfg=${cfg} again=${() => setCfg({ ...cfg, seed: Date.now() })} setup=${() => setCfg(null)} />` : html`<${Setup} units=${units} start=${(c) => setCfg({ ...c, seed: Date.now() })} />`)}<//>`;
}

function Setup({ units, start }) {
  const [count, setCount] = useState(5), [level, setLevel] = useState('mixed'), [picked, setPicked] = useState([]), [numbers, setNumbers] = useState(true);
  const past = getState().prefs.interviews || [];
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  return html`<div class="wrap page narrow"><${PageHead} title="Mock interview">One question at a time, on a clock, with nothing on the page. Answer out loud, then mark yourself against the points an interviewer listens for.<//>
    <div class="card stack-lg"><${Pick} label="How many questions" value=${count} onPick=${setCount} options=${[[5, '5, about 10 min'], [10, '10, about 20 min'], [15, '15, about 30 min']]} />
      <${Pick} label="Level" value=${level} onPick=${setLevel} options=${[['mixed', 'Mixed'], ['basic', 'Basic'], ['advanced', 'Advanced']]} />
      <div class="pickgroup"><span class="label" id="iu">Topics</span><div class="row chips" role="group" aria-labelledby="iu"><button type="button" class="chip" aria-pressed=${picked.length ? 'false' : 'true'} onClick=${() => setPicked([])}>Everything</button>${units.map((u) => html`<button type="button" class="chip" aria-pressed=${picked.includes(u.id) ? 'true' : 'false'} onClick=${() => toggle(u.id)}><span class="dot" style=${`--unit:${unitColor(u.id)}`}></span>${u.short || u.title}</button>`)}</div></div>
      <label class="checkrow"><input type="checkbox" checked=${numbers} onChange=${(e) => setNumbers(e.currentTarget.checked)} /> Include numbers to work out (about one in three)</label>
      <button type="button" class="btn primary big block" onClick=${() => start({ count, level, unitIds: picked, numbers })}>Start the interview</button></div>
    ${past.length > 0 && html`<p class="muted">Last time: ${Math.round(past[past.length - 1].score * 100)}% over ${plural(past[past.length - 1].n, 'question')}.</p>`}</div>`;
}

function Live({ units, cfg, again, setup }) {
  const qs = useMemo(() => buildInterview(units, cfg, cfg.seed), []);
  const [i, setI] = useState(0), [log, setLog] = useState([]);
  const q = qs[i];
  useEffect(() => { scrollTo(0, 0); focusStep(document.querySelector('.player')); }, [i]);
  const save = (r) => {
    const next = [...log, { q, ...r }];
    setLog(next); setI(i + 1); addXp(q.t === 'recite' ? 10 : 0);
    if (q.t === 'recite' && r.score >= 0.8) setReciteLevel(q.id, 4);
    if (next.length === qs.length) update((s) => { s.prefs.interviews = [...(s.prefs.interviews || []), { at: Date.now(), n: next.length, score: next.reduce((a, x) => a + x.score, 0) / next.length }].slice(-20); });
  };
  if (!qs.length) return html`<div class="wrap page narrow"><div class="card notyet"><h1 class="h2">No questions match</h1><p>Pick more topics or another level.</p><button type="button" class="btn primary" onClick=${setup}>Change the setup</button></div></div>`;
  if (!q) return html`<${Scorecard} log=${log} units=${units} again=${again} setup=${setup} />`;
  return html`<div class="player" style=${unitStyle(q.unitId)}><${TopBar} exit=${setup} value=${i / qs.length} right=${`${i + 1}/${qs.length}`} />
    <div class="stagewrap" key=${i}><${Question} q=${q} onDone=${save} last=${i === qs.length - 1} /></div></div>`;
}

function Question({ q, onDone, last }) {
  const [said, setSaid] = useState(null), [res, setRes] = useState(null);
  const [secs] = useTimer(q.t === 'num' && !res);
  const label = last ? 'See the scorecard' : 'Next question';
  if (q.t === 'num') return html`<p class="small muted between row"><span>On paper, then type it</span><span class="mono">${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}</span></p>
    <${Exercise} step=${q} onChecked=${(r) => { setRes(r); recordAnswer(q, r); }} doneLabel=${label} onDone=${(r) => onDone({ score: r.correct ? 1 : 0, seconds: secs })} />`;
  return html`<div class="recital"><h1 class="reciteq q" tabindex="-1">${inline(q.q)}</h1>
    ${said ? html`<${PointCheck} item=${q} text=${said.text} doneLabel=${label} onDone=${(r) => onDone({ score: r.ratio, hits: r.hits, total: r.total, seconds: said.seconds })} />` : html`<${Speak} target=${75} onDone=${setSaid} />`}</div>`;
}

function Scorecard({ log, units, again, setup }) {
  const avg = log.reduce((a, x) => a + x.score, 0) / log.length, head = useRef(null);
  useEffect(() => head.current?.focus(), []);
  const talk = log.filter((x) => x.q.t === 'recite'), slow = talk.filter((x) => x.seconds > 90).length;
  const by = {};
  log.forEach((x) => { (by[x.q.unitId] ||= []).push(x); });
  const weak = Object.entries(by).map(([id, xs]) => [id, xs.reduce((a, x) => a + x.score, 0) / xs.length, xs]).filter(([, s]) => s < 0.8).sort((a, b) => a[1] - b[1]);
  const title = (id) => units.find((u) => u.id === id)?.title || id;
  return html`<div class="player end"><div class="result"><div class="resulthead"><h1 ref=${head} tabindex="-1">${avg >= 0.85 ? 'You would move on' : avg >= 0.65 ? 'Close. Tighten a few answers' : 'Good practice. Not ready yet'}</h1></div>
    <div class="panel-dark"><div class="stats"><div class="stat"><span class="v">${Math.round(avg * 100)}%</span><span class="l">of points made</span></div><div class="stat"><span class="v">${log.filter((x) => x.score >= 0.8).length}/${log.length}</span><span class="l">strong answers</span></div>
      ${talk.length > 0 && html`<div class="stat"><span class="v">${Math.round(talk.reduce((a, x) => a + x.seconds, 0) / talk.length)}s</span><span class="l">average spoken answer</span></div>`}</div></div>
    ${slow > 0 && html`<p class="note">${plural(slow, 'answer')} ran past 90 seconds. Lead with the conclusion, then give two or three reasons and stop.</p>`}
    ${weak.length > 0 ? html`<section class="card"><h2>Work on these</h2><ul class="plain weak">${weak.map(([id, s, xs]) => html`<li style=${unitStyle(id)}><p class="row"><span class="dot"></span><b>${title(id)}</b><span class="mono small">${Math.round(s * 100)}%</span></p>
        <ul class="plain">${xs.filter((x) => x.score < 0.8).map((x) => html`<li>${x.q.t === 'recite' ? html`<a href=${`#/recite/${id}?id=${x.q.id}`}>${inline(x.q.q)}</a>` : html`<a href=${`#/drill/${x.q.gen}`}>Drill: ${x.q.title}</a>`}</li>`)}</ul><a class="btn" href=${`#/unit/${id}`}>Lessons in this unit</a></li>`)}</ul></section>` : html`<p class="note good">No weak topics in this set. Try more questions, or advanced only.</p>`}
    <section><h2>Question by question</h2><ol class="plain scores">${log.map((x) => html`<li><span>${inline(x.q.q)}</span><span class="mono">${x.q.t === 'recite' ? `${x.hits}/${x.total}` : x.score ? 'Right' : 'Wrong'}</span><span class="mono muted">${Math.round(x.seconds)}s</span></li>`)}</ol></section>
    <div class="row"><button type="button" class="btn primary big" onClick=${again}>Run it again</button><button type="button" class="btn big" onClick=${setup}>Change the setup</button><a class="btn big" href="#/">Back to the trail</a></div></div></div>`;
}
