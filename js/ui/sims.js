import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { loadSims, loadSim } from '../core/content.js';
import { recordAnswer, addXp } from '../core/progress.js';
import { loadUnits, loadBuilds } from '../core/content.js';
import { career, bucket, feeFor } from '../core/path.js';
import { getState } from '../core/store.js';
import { useStore, update } from '../core/store.js';
import { Await, PageHead, Sources, useLoad } from './bits.js';
import { Exercise } from './exercise.js';
import { Icon } from './icons.js';
import { Text, inline } from './text.js';
import { Visual } from './visual.js';
import { TopBar } from './player.js';
import { unitStyle } from './units.js';

export function SimsScreen({ id }) { return id ? html`<${SimLoader} key=${id} id=${id} />` : html`<${SimList} />`; }

function SimList() {
  const load = useLoad(loadSims, []), state = useStore();
  return html`<${Await} load=${load} what="the simulations">${(sims) => html`<div class="wrap page"><${PageHead} title="Simulations">Do the work, then make the call. Every choice has a cost.<//>
    ${[['job', 'Days on the desk', 'One for each unit. You work at a bank, messages arrive, and you do the job.'], [undefined, 'History, with you in the chair', 'Real situations. Run the numbers, make the call, then see what really happened.']].map(([kind, h, l]) => html`<section class="buildlist"><h2>${h}</h2><p class="muted">${l}</p><ul class="plain grid two">${sims.filter((s) => s.kind === kind).map((s) => html`<li><a class="card simcard" style=${unitStyle(s.units?.[0])} href=${`#/sims/${s.id}`}><span class="small muted">${s.kind === 'job' ? `Unit ${sims.filter((x) => x.kind === 'job').indexOf(s) + 1}` : s.year}, ${s.minutes} minutes</span><h2>${s.title}</h2><p class="role"><span class="dot"></span> Your seat: ${s.role.replace(/^You are /i, '')}</p><p>${inline(s.blurb)}</p>${state.sims[s.id] && html`<span class="told"><${Icon} name="check" size=${15} />Played. Best result ${Math.round(state.sims[s.id].best)} of 100</span>`}</a></li>`)}</ul></section>`)}</div>`}<//>`;
}
function SimLoader({ id }) {
  const load = useLoad(() => loadSim(id), [id]);
  const [run, setRun] = useState(0);
  return html`<${Await} load=${load} what="the simulation">${(sim) => html`<${Sim} key=${run} sim=${sim} again=${() => setRun(run + 1)} />`}<//>`;
}

const clamp = (x) => Math.max(0, Math.min(100, x));
const Meters = ({ sim, m, delta }) => html`<div class="meters">${sim.meters.map((x) => { const d = delta?.[x.id] || 0; return html`<div><span class="ml">${x.label}</span><span class="mv mono">${m[x.id]}${d ? html`<em class=${d > 0 ? 'pos' : 'neg'}>${d > 0 ? `+${d}` : `−${-d}`}</em>` : ''}</span><span class="barline"><i style=${`width:${m[x.id]}%`}></i></span></div>`; })}</div>`;


/** Final score: how the room judged your calls, and for a day on the desk, how much of the work you got right. */
export const simScore = (sim, m, work) => {
  const calls = Object.values(m).reduce((a, b) => a + b, 0) / sim.meters.length;
  return Math.round(sim.kind === 'job' && work.length ? 0.5 * calls + 50 * (work.filter(Boolean).length / work.length) : calls);
};
const REVIEW = { 'Top bucket': 'You did the work, and people trusted your calls. Expect harder deals.', 'Middle bucket': 'Solid. Look at the tasks you missed, then play it again. The numbers stay the same, and your calls can be better.', 'Bottom bucket': 'The work was not ready. Go back to the lessons in this unit, then take the desk again.' };

function Sim({ sim, again }) {
  const [at, setAt] = useState(null), [k, setK] = useState(0), [took, setTook] = useState(null), [path, setPath] = useState([]), [work, setWork] = useState([]), [rise, setRise] = useState(null);
  const [m, setM] = useState(() => Object.fromEntries(sim.meters.map((x) => [x.id, x.start])));
  const top = useRef(null), res = useRef(null), taskBox = useRef(null);
  const job = sim.kind === 'job', node = at && at !== 'end' ? sim.nodes[at] : null, tasks = node ? node.tasks || (node.ask ? [node.ask] : []) : [], score = simScore(sim, m, work);
  useEffect(() => {
    scrollTo(0, 0); top.current?.focus({ preventScroll: true });
    if (at !== 'end') return;
    const before = getState(); addXp(job ? 60 : 25); update((s) => { s.sims[sim.id] = { best: Math.max(s.sims[sim.id]?.best || 0, score) }; });
    Promise.all([loadUnits(), loadBuilds().catch(() => []), loadSims()]).then(([units, builds, sims]) => { const x = { builds, sims }, a = career(before, units, x), b = career(getState(), units, x); setRise({ ...b, gained: b.points - a.points, up: b.level > a.level }); }).catch(() => {});
  }, [at]);
  useEffect(() => { if (took) { res.current?.focus({ preventScroll: true }); res.current?.scrollIntoView({ block: 'nearest' }); } }, [took]);
  useEffect(() => { if (k) { taskBox.current?.scrollIntoView({ block: 'start' }); taskBox.current?.querySelector('.q')?.focus({ preventScroll: true }); } }, [k]);
  const choose = (c) => { setTook(c); setPath([...path, { title: node.title, label: c.label }]); setM(Object.fromEntries(Object.entries(m).map(([id, v]) => [id, clamp(v + (c.effects?.[id] || 0))]))); };
  const move = () => { setAt(took.next); setTook(null); setK(0); };
  const total = Object.keys(sim.nodes).length, exit = job ? `#/unit/${sim.units[0]}` : '#/sims';
  if (!at) return html`<div class="player simstart on-dark"><${TopBar} exit=${exit} value=${0} /><div class="stagewrap"><p class="year">${job ? 'A day on the desk' : sim.year}</p><h1 ref=${top} tabindex="-1">${sim.title}</h1><p class="lede">Your seat: ${sim.role.replace(/^You are /i, '')}</p><${Text} text=${sim.intro} />
    <p class="small muted2">You will be judged on ${sim.meters.map((x) => x.label.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Every choice moves them.${job ? ' Half of your review comes from getting the work right.' : ''}</p><button type="button" class="btn bright big" onClick=${() => setAt(sim.start)}>${job ? 'Start the day' : 'Take your seat'}</button></div></div>`;
  if (at === 'end') { const grade = bucket(score), fee = job ? feeFor(sim, score) : 0; return html`<div class="player end"><div class="result"><div class="resulthead"><p class="over">${sim.title}</p><h1 ref=${top} tabindex="-1">${job ? grade : 'How it ended'}</h1></div><${Text} class="body" text=${sim.ending.text} />
    ${job && html`<div class="panel-dark"><div class="stats"><div class="stat"><span class="v">${score}</span><span class="l">your review, of 100</span></div><div class="stat"><span class="v">${work.filter(Boolean).length}/${work.length}</span><span class="l">tasks right first time</span></div><div class="stat"><span class="v">$${fee}M</span><span class="l">fee credited to you</span></div></div><p class="muted2 reviewline">${REVIEW[grade]}</p></div>`}
    ${job && rise && html`<section class=${`card promo ${rise.up ? 'up' : ''}`}><p class="small muted">${rise.up ? 'Promoted' : 'Your title'}</p><h2>${rise.title}</h2><p>${rise.line}</p>${rise.next && html`<span class="barline"><i style=${`width:${rise.next.share * 100}%`}></i></span><p class="small muted">${rise.gained > 0 ? `+${rise.gained} career points. ` : ''}${rise.next.left} more to ${rise.next.title.toLowerCase()}.</p>`}</section>`}
    <div class="card"><${Meters} sim=${sim} m=${m} /></div>${sim.ending.history && html`<section><h2>${job ? 'How this works in real life' : 'What really happened'}</h2><${Text} text=${sim.ending.history} /></section>`}<p class="sayit"><span>The lesson</span>${inline(sim.ending.lesson)}</p>
    <section><h2 class="h3">Your calls</h2><ol class="plain scores">${path.map((p) => html`<li><span>${p.title}</span><span>${inline(p.label)}</span></li>`)}</ol></section><${Sources} sources=${sim.ending.sources} />
    <div class="row">${job && html`<a class="btn primary big" href="#/career">See your career</a>`}<button type="button" class=${`btn big ${job ? '' : 'primary'}`} onClick=${again}>Play it differently</button><a class="btn big" href=${job ? '#/' : '#/sims'}>${job ? 'Back to the trail' : 'All simulations'}</a></div></div></div>`; }
  const task = tasks[k];
  return html`<div class="player sim"><${TopBar} exit=${exit} value=${(path.length + (took ? 0 : k / (tasks.length + 1))) / total} /><div class="metersbar"><${Meters} sim=${sim} m=${m} delta=${took?.effects} /></div>
    <div class="stagewrap" key=${at}><h1 class="q" ref=${top} tabindex="-1">${node.title}</h1>${node.from ? html`<div class="mail"><p class="small"><b>${node.from[0]}</b><span class="muted"> ${node.from[1]}</span></p><${Text} class="body" text=${node.text} /></div>` : html`<${Text} class="body" text=${node.text} />`}${node.exhibit && html`<${Visual} visual=${node.exhibit} />`}
      ${task && html`<div class="card taskcard" ref=${taskBox} key=${k}><p class="small muted">${tasks.length > 1 ? `Task ${k + 1} of ${tasks.length}` : 'Work this out before you decide.'}</p><${Exercise} inPage step=${task} onChecked=${(r) => { setWork((w) => [...w, !!r.correct]); recordAnswer(task, r, { review: false }); }} onDone=${() => setK(k + 1)} doneLabel=${k + 1 < tasks.length ? 'Next task' : 'Now make the call'} /></div>`}
      ${!task && !took && html`<section class="calls" ref=${taskBox}><h2 class="h3">${node.asks || 'What do you do?'}</h2><div class="opts">${node.choices.map((c) => html`<button type="button" class="opt" onClick=${() => choose(c)}><span>${inline(c.label)}</span><${Icon} name="right" /></button>`)}</div></section>`}
      ${took && html`<section class="outcome plainsheet" ref=${res} tabindex="-1"><p class="small muted">You chose: ${inline(took.label)}</p><${Text} text=${took.result} />${node.history && html`<p class="note"><b>In real life.</b> ${inline(node.history)}</p>`}<button type="button" class="btn primary big" onClick=${move}>${took.next === 'end' ? (job ? 'Get your review' : 'See how it ends') : 'Continue'}</button></section>`}</div></div>`;
}
