import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { loadSims, loadSim } from '../core/content.js';
import { recordAnswer, addXp } from '../core/progress.js';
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
  return html`<${Await} load=${load} what="the simulations">${(sims) => html`<div class="wrap page"><${PageHead} title="Simulations">Real situations, with you in the chair. Read the exhibit, do the math, make the call, then see what really happened.<//>
    <ul class="plain grid two">${sims.map((s) => html`<li><a class="card simcard" style=${unitStyle(s.units?.[0])} href=${`#/sims/${s.id}`}><span class="small muted">${s.year}, ${s.minutes} minutes</span><h2>${s.title}</h2><p class="role"><span class="dot"></span> Your seat: ${s.role.replace(/^You are /i, '')}</p><p>${inline(s.blurb)}</p>${state.sims[s.id] && html`<span class="told"><${Icon} name="check" size=${15} />Played. Best result ${Math.round(state.sims[s.id].best)} of 100</span>`}</a></li>`)}</ul><p class="muted">More simulations are being written.</p></div>`}<//>`;
}
function SimLoader({ id }) {
  const load = useLoad(() => loadSim(id), [id]);
  const [run, setRun] = useState(0);
  return html`<${Await} load=${load} what="the simulation">${(sim) => html`<${Sim} key=${run} sim=${sim} again=${() => setRun(run + 1)} />`}<//>`;
}

const clamp = (x) => Math.max(0, Math.min(100, x));
const Meters = ({ sim, m, delta }) => html`<div class="meters">${sim.meters.map((x) => { const d = delta?.[x.id] || 0; return html`<div><span class="ml">${x.label}</span><span class="mv mono">${m[x.id]}${d ? html`<em class=${d > 0 ? 'pos' : 'neg'}>${d > 0 ? `+${d}` : `−${-d}`}</em>` : ''}</span><span class="barline"><i style=${`width:${m[x.id]}%`}></i></span></div>`; })}</div>`;

function Sim({ sim, again }) {
  const [at, setAt] = useState(null), [asked, setAsked] = useState(false), [took, setTook] = useState(null), [path, setPath] = useState([]);
  const [m, setM] = useState(() => Object.fromEntries(sim.meters.map((x) => [x.id, x.start])));
  const top = useRef(null), res = useRef(null);
  const node = at && at !== 'end' ? sim.nodes[at] : null, avg = Object.values(m).reduce((a, b) => a + b, 0) / sim.meters.length;
  useEffect(() => { scrollTo(0, 0); top.current?.focus({ preventScroll: true }); if (at === 'end') { addXp(25); update((s) => { s.sims[sim.id] = { best: Math.max(s.sims[sim.id]?.best || 0, Math.round(avg)) }; }); } }, [at]);
  useEffect(() => { if (took) { res.current?.focus({ preventScroll: true }); res.current?.scrollIntoView({ block: 'nearest' }); } }, [took]);
  const choose = (c) => { setTook(c); setPath([...path, { title: node.title, label: c.label }]); setM(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, clamp(v + (c.effects?.[k] || 0))]))); };
  const move = () => { setAt(took.next); setTook(null); setAsked(false); };
  const total = Object.keys(sim.nodes).length;
  if (!at) return html`<div class="player simstart on-dark"><${TopBar} exit="#/sims" value=${0} /><div class="stagewrap"><p class="year">${sim.year}</p><h1 ref=${top} tabindex="-1">${sim.title}</h1><p class="lede">Your seat: ${sim.role.replace(/^You are /i, '')}</p><${Text} text=${sim.intro} />
    <p class="small muted2">You will be judged on ${sim.meters.map((x) => x.label.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Every choice moves them.</p><button type="button" class="btn bright big" onClick=${() => setAt(sim.start)}>Take your seat</button></div></div>`;
  if (at === 'end') return html`<div class="player end"><div class="result"><div class="resulthead"><p class="over">${sim.title}</p><h1 ref=${top} tabindex="-1">How it ended</h1></div><${Text} class="body" text=${sim.ending.text} />
    <div class="card"><${Meters} sim=${sim} m=${m} /></div><section><h2>What really happened</h2><${Text} text=${sim.ending.history} /></section><p class="sayit"><span>The lesson</span>${inline(sim.ending.lesson)}</p>
    <section><h2 class="h3">Your calls</h2><ol class="plain scores">${path.map((p) => html`<li><span>${p.title}</span><span>${inline(p.label)}</span></li>`)}</ol></section><${Sources} sources=${sim.ending.sources} />
    <div class="row"><button type="button" class="btn primary big" onClick=${again}>Play it differently</button><a class="btn big" href="#/sims">All simulations</a></div></div></div>`;
  const open = !node.ask || asked;
  return html`<div class="player sim"><${TopBar} exit="#/sims" value=${path.length / total} /><div class="metersbar"><${Meters} sim=${sim} m=${m} delta=${took?.effects} /></div>
    <div class="stagewrap" key=${at}><h1 class="q" ref=${top} tabindex="-1">${node.title}</h1><${Text} class="body" text=${node.text} />${node.exhibit && html`<${Visual} visual=${node.exhibit} />`}
      ${node.ask && !asked && html`<div class="card"><p class="small muted">Work this out before you decide.</p><${Exercise} inPage step=${node.ask} onChecked=${(r) => recordAnswer(node.ask, r, { review: false })} onDone=${() => setAsked(true)} doneLabel="Now make the call" /></div>`}
      ${open && !took && html`<section class="calls"><h2 class="h3">What do you do?</h2><div class="opts">${node.choices.map((c) => html`<button type="button" class="opt" onClick=${() => choose(c)}><span>${inline(c.label)}</span><${Icon} name="right" /></button>`)}</div></section>`}
      ${took && html`<section class="outcome plainsheet" ref=${res} tabindex="-1"><p class="small muted">You chose: ${inline(took.label)}</p><${Text} text=${took.result} />${node.history && html`<p class="note"><b>In real life.</b> ${inline(node.history)}</p>`}<button type="button" class="btn primary big" onClick=${move}>${took.next === 'end' ? 'See how it ends' : 'Continue'}</button></section>`}</div></div>`;
}
