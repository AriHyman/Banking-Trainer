// Endless generated numbers: mixed, one generator, or a three-minute blitz.
import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { GENERATORS, makeGen } from '../core/generators.js';
import { UNIT_ORDER } from '../core/content.js';
import { recordAnswer } from '../core/progress.js';
import { getState, update, useStore } from '../core/store.js';
import { PageHead, Pick, NotFound } from './bits.js';
import { Exercise } from './exercise.js';
import { TopBar, focusStep } from './player.js';
import { fmt } from './numinput.js';
import { inline } from './text.js';
import { Icon } from './icons.js';
import { unitColor, unitStyle } from './units.js';

const UNIT_NAMES = { core: 'Core ideas', accounting: 'Accounting', ev: 'Enterprise value', evadvanced: 'Advanced EV', valuation: 'Valuation', dcf: 'DCF', merger: 'Mergers', lbo: 'LBO', markets: 'Capital markets' };
const all = () => Object.entries(GENERATORS);
const fresh = (gen) => ({ ...makeGen(gen, Math.floor(Math.random() * 2 ** 32)), t: 'num', gen, unitId: GENERATORS[gen].unit });

export function DrillScreen({ arg, query }) {
  const unit = query.unit || '';
  if (!arg) return html`<${Menu} />`;
  if (arg === 'blitz') return html`<${Blitz} key=${unit} unit=${unit} />`;
  if (arg === 'mixed') return html`<${Endless} key=${`m${unit}`} ids=${all().filter(([, g]) => !unit || g.unit === unit).map(([id]) => id)} title=${unit ? UNIT_NAMES[unit] : 'Mixed drill'} />`;
  return GENERATORS[arg] ? html`<${Endless} key=${arg} ids=${[arg]} title=${GENERATORS[arg].title} />` : html`<${NotFound} what="drill" />`;
}

function Menu() {
  const [unit, setUnit] = useState(''), state = useStore();
  const units = UNIT_ORDER.filter((u) => all().some(([, g]) => g.unit === u));
  const best = state.prefs.blitz?.[unit || 'all'];
  return html`<div class="wrap page"><${PageHead} title="Drills">The numbers change every time, so you learn the method and not the answer. Get paper. Every one comes with worked steps.<//>
    <div class="filters"><${Pick} label="Unit" value=${unit} onPick=${setUnit} options=${[['', 'All units'], ...units.map((u) => [u, UNIT_NAMES[u], unitColor(u)])]} /></div>
    <div class="grid two"><div class="card stack"><h2>Endless</h2><p class="muted">No clock. Keep going until the method is automatic.</p><a class="btn primary big" href=${`#/drill/mixed${unit ? `?unit=${unit}` : ''}`}>Start a mixed drill</a></div>
      <div class="panel-dark stack"><h2>Three-minute blitz</h2><p class="muted">As many as you can. ${best ? `Your best is ${best}.` : 'Set a first score.'}</p><a class="btn bright big" href=${`#/drill/blitz${unit ? `?unit=${unit}` : ''}`}>Start the blitz</a></div></div>
    ${units.filter((u) => !unit || u === unit).map((u) => html`<section class="topic" style=${unitStyle(u)}><h2 class="h3"><span class="dot"></span> ${UNIT_NAMES[u]}</h2><ul class="plain tiles">${all().filter(([, g]) => g.unit === u).map(([id, g]) => html`<li><a href=${`#/drill/${id}`}><span>${g.title}</span><${Icon} name="right" size=${18} /></a></li>`)}</ul></section>`)}</div>`;
}

function Endless({ ids, title }) {
  const deal = (last) => { const pool = ids.length > 1 ? ids.filter((x) => x !== last) : ids; return fresh(pool[Math.floor(Math.random() * pool.length)]); };
  const [n, setN] = useState(0), [step, setStep] = useState(() => deal()), [tally, setTally] = useState([0, 0]);
  useEffect(() => { scrollTo(0, 0); focusStep(document.querySelector('.player')); }, [n]);
  return html`<div class="player" style=${unitStyle(step.unitId)}><${TopBar} exit="#/drill" value=${(tally[1] % 10) / 10} label="Progress to the next ten" right=${`${tally[0]}/${tally[1]} right`} />
    <div class="stagewrap" key=${n}><p class="over"><span class="dot"></span> ${ids.length > 1 ? GENERATORS[step.gen].title : title}</p>
      <${Exercise} step=${step} doneLabel="Next one" onChecked=${(r) => { recordAnswer(step, r); setTally(([a, b]) => [a + (r.correct ? 1 : 0), b + 1]); }} onDone=${() => { setStep(deal(step.gen)); setN(n + 1); }} /></div></div>`;
}

function Blitz({ unit }) {
  const ids = all().filter(([, g]) => !unit || g.unit === unit).map(([id]) => id);
  const deal = () => fresh(ids[Math.floor(Math.random() * ids.length)]);
  const LEN = 180;
  const [phase, setPhase] = useState('ready'), [left, setLeft] = useState(LEN), [n, setN] = useState(0), [step, setStep] = useState(deal), [log, setLog] = useState([]);
  const end = useRef(0), old = useRef(0), key = unit || 'all';
  useEffect(() => { if (phase !== 'on') return; const t = setInterval(() => { const l = (end.current - Date.now()) / 1000; setLeft(Math.max(0, l)); if (l <= 0) setPhase('done'); }, 200); return () => clearInterval(t); }, [phase]);
  useEffect(() => { if (phase === 'on') focusStep(document.querySelector('.player')); scrollTo(0, 0); }, [n, phase]);
  const right = log.filter((x) => x.ok).length;
  useEffect(() => { if (phase === 'done') update((s) => { old.current = s.prefs.blitz?.[key] || 0; s.prefs.blitz = { ...s.prefs.blitz, [key]: Math.max(old.current, right) }; }); }, [phase]);
  const start = () => { end.current = Date.now() + LEN * 1000; setLog([]); setLeft(LEN); setN(0); setStep(deal()); setPhase('on'); };
  const next = () => { setStep(deal()); setN((x) => x + 1); };
  if (phase === 'ready') return html`<div class="wrap page narrow"><${PageHead} title="Three-minute blitz" back=${['#/drill', 'Drills']}>${unit ? UNIT_NAMES[unit] : 'Every unit'}. A right answer moves on by itself. A miss shows the working, and the clock keeps running.<//><button type="button" class="btn primary big" onClick=${start}>Start the clock</button></div>`;
  if (phase === 'done') return html`<div class="player end"><div class="result"><div class="resulthead"><h1 tabindex="-1">${right} right in three minutes</h1><p class="lede">${right > old.current ? 'That is a new best.' : `Your best is ${Math.max(old.current, right)}.`}</p></div>
    ${log.length > 0 && html`<ol class="plain scores">${log.map((x) => html`<li><span>${inline(x.step.q)}</span><span class="mono">${fmt(x.step.answer, x.step.unit)}</span><span class="mono">${x.ok ? 'Right' : html`<a href=${`#/drill/${x.step.gen}`}>Drill it</a>`}</span></li>`)}</ol>`}
    <div class="row"><button type="button" class="btn primary big" onClick=${start}>Go again</button><a class="btn big" href="#/drill">All drills</a></div></div></div>`;
  return html`<div class="player" style=${unitStyle(step.unitId)}><${TopBar} exit="#/drill" value=${left / LEN} label="Time left" right=${`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`} />
    <div class="stagewrap" key=${n}><p class="over row between"><span>${GENERATORS[step.gen].title}</span><span class="mono">${right} right</span></p>
      <${Exercise} noBet step=${step} doneLabel="Next one" onChecked=${(r) => { recordAnswer(step, r); setLog((l) => [...l, { step, ok: r.correct }]); if (r.correct) setTimeout(next, 650); }} onDone=${(r) => { if (!r.correct) next(); }} /></div></div>`;
}
