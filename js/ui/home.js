import { html } from '../vendor/preact.js';
import { loadUnits, loadBuilds, loadSims, UNIT_ORDER } from '../core/content.js';
import { mastery, streak } from '../core/progress.js';
import { useStore } from '../core/store.js';
import { useLoad, Loading, ErrorCard, plural } from './bits.js';
import { Icon, Rings } from './icons.js';
import { Forest } from './forest.js';
import { nextStep, unitPath, career, KIND } from '../core/path.js';
import { dueCount, reciteDue, lessonsDone, mainLessons, recitedCount, unitStyle, seedOf, lessonMinutes } from './units.js';

const WAYS = [
  ['build', 'Build', 'Build each model in a spreadsheet, one formula at a time, then take on the projects.', 'var(--bay)', '15 min each'],
  ['interview', 'Mock interview', 'Five to fifteen questions on a clock, with follow-ups and a scorecard.', 'var(--ember)', '10 to 30 min'],
  ['recite', 'Recite', 'Every technical question, faded pass by pass until you can say it cold.', 'var(--fern)', '10 min'],
  ['drill', 'Drills', 'New numbers every time, with the working shown. Or three minutes flat out.', 'var(--sun)', 'Endless'],
  ['deals', 'Deals', '33 real deals to learn and tell in 30 seconds, plus a timeline of market history.', 'var(--bay)', '1626 to now'],
  ['sims', 'Simulations', 'Every day on the desk, plus six real moments in history with you in the chair.', 'var(--bloom)', '12 min each'],
  ['labs', 'Labs', 'Move one input and watch the whole model answer.', 'var(--moss)', 'Free play'],
  ['tools', 'Tools', 'A calculator, a TI-84 style TVM Solver and a spreadsheet that works like Excel.', 'var(--sun)', 'Any time'],
  ['games', 'Games', 'Outbid rival funds, or price an IPO without breaking it.', 'var(--ember)', '5 min each'],
];

export function Home() {
  const load = useLoad(loadUnits, []);
  const state = useStore();
  const more = useLoad(async () => ({ builds: await loadBuilds().catch(() => []), sims: await loadSims().catch(() => []) }), []), extras = more.data || { builds: [], sims: [] };
  const units = load.data || [], me = load.data && more.data ? career(state, units, extras) : null;
  const fresh = !state.xp;
  const next = nextStep(state, units, extras.sims), due = dueCount(state, units), say = load.data ? reciteDue(state, units).length : 0;
  const days = streak(state);
  const review = due >= 5 || (due > 0 && !next);
  const main = !load.data ? null : review ? { href: '#/review', label: `Review ${Math.min(due, 15)} due`, title: `${plural(due, 'question')} ready to come back`, sub: 'Mixed from everything you have seen. This is where it sticks.' }
    : next?.job ? { href: `#/sims/${next.job.id}`, label: 'Take the desk', title: next.job.title, sub: `${next.unit.title} is learned. Now do the job. About ${next.job.minutes} minutes.` }
    : next ? { href: `#/lesson/${next.lesson.id}`, label: fresh ? 'Start lesson 1' : 'Start lesson', title: next.lesson.title, sub: `${next.unit.title}. About ${lessonMinutes(next.lesson)} minutes.` }
    : { href: '#/interview', label: 'Run a mock interview', title: 'Every lesson is done', sub: 'Keep it sharp under pressure.' };
  return html`<div class="home"><section class="hero on-dark"><${Forest} /><div class="wrap">
      <h1 tabindex="-1">${fresh ? 'Know it well enough to say it.' : days > 1 ? `${days} days on the trail.` : 'Back on the trail.'}</h1>
      ${fresh && html`<p class="lede">Investment banking technicals, from the time value of money to a leveraged buyout, taught until you can answer out loud with nothing in front of you.</p>`}
      ${main ? html`<div class="nextup"><div><p class="small up">${review ? 'Do this first' : fresh ? 'Start here' : next?.job ? 'Day on the desk' : 'Next lesson'}</p><p class="nt">${main.title}</p><p class="small muted2">${main.sub}</p></div><a class="btn bright big" href=${main.href}>${main.label}<${Icon} name="right" /></a></div>
        <p class="alts">${review && next && html`<a href=${next.job ? `#/sims/${next.job.id}` : `#/lesson/${next.lesson.id}`}>Next: ${next.job ? next.job.title : next.lesson.title}</a>`}${!review && due > 0 && html`<a href="#/review">Review ${due} due</a>`}${say > 0 && html`<a href="#/recite?round=1">Recite ${plural(say, 'answer')}</a>`}${fresh && html`<a href=${`#/checkpoint/${units[0].id}`}>I know some of this already</a>`}</p>` : null}
      ${me && html`<a class="badge" href="#/career"><span class="small">Larch & Rowe</span><b>${me.title}</b>${me.next && html`<span class="barline"><i style=${`width:${me.next.share * 100}%`}></i></span><span class="small">${me.next.left} points to ${me.next.title.toLowerCase()}</span>`}</a>`}
    </div></section>
    <section class="wrap trail" aria-labelledby="trail-h"><div class="trailhead"><h2 id="trail-h">The trail</h2><p class="muted">Twelve units, each building on the last. Everything is open, so start wherever you like. Each unit ends with a project and a day on the desk, and those get you promoted.</p></div>
      ${load.status === 'loading' ? html`<${Loading} what="the trail" />` : load.status === 'error' ? html`<${ErrorCard} what="The lessons" retry=${load.retry} />` : html`<ol class="plain stops">${units.map((u, i) => html`<${Stop} key=${u.id} u=${u} i=${i} last=${i === units.length - 1} state=${state} here=${next?.unit === u} next=${next} extras=${extras} />`)}<li class="stop" style="--unit:var(--sun);--x:50%"><div class="way" aria-hidden="true"></div><div class="stopbody"><p class="small muted">The end of the trail</p><h3><a href="#/build/capstone">The capstone</a></h3><p class="blurb">One company, every unit at once. Then sit a mock interview and hear how you sound.</p><div class="row"><a class="btn" href="#/build/capstone">Open the capstone</a><a class="btn" href="#/interview">Mock interview</a></div></div></li></ol>`}</section>
    <section class="wrap ways" aria-labelledby="ways-h"><h2 id="ways-h">Everything in one place</h2><p class="muted">All of this is on the trail too. Come here when you want more of one kind.</p><ul class="plain records">${WAYS.map(([p, t, b, c, s]) => html`<li><a href=${`#/${p}`}><span class="rt"><span class="dot" style=${`--unit:${c}`}></span>${t}</span><span class="rb">${b}</span><span class="rs">${s}</span></a></li>`)}</ul></section></div>`;
}

function Stop({ u, i, last, state, here, next, extras }) {
  const stops = unitPath(state, u, extras).filter((p) => p.kind !== 'lesson');
  const m = mastery(state, u), n = lessonsDone(state, u), all = mainLessons(u).length, said = recitedCount(state, u);
  const side = i % 2 ? 74 : 26, nx = i % 2 ? 26 : 74; // the trail winds between two columns
  return html`<li class=${`stop ${here ? 'here' : ''} ${n === all ? 'done' : ''}`} style=${`${unitStyle(u.id)};--x:${side}%`}>
    <div class="way" aria-hidden="true">${!last && html`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d=${`M${side} 0C${side} 45 ${nx} 55 ${nx} 100`} vector-effect="non-scaling-stroke" class=${n === all ? 'walked' : ''} /></svg>`}
      <span class="ringat"><${Rings} value=${m} size=${76} seed=${seedOf(u.id)} /></span></div>
    <div class="stopbody"><p class="small muted">Unit ${UNIT_ORDER.indexOf(u.id) + 1}${here ? html` <span class="chip fill">You are here</span>` : ''}</p><h3><a href=${`#/unit/${u.id}`}>${u.title}</a></h3><p class="blurb">${u.blurb}</p>
      <p class="small muted">${n} of ${all} lessons${u.mode === 'understand' ? '' : `, ${said} of ${u.recite.length} answers from memory`}</p>
      ${stops.length > 0 && html`<ul class="plain sidestops">${stops.map((p) => html`<li><a class=${`sidestop ${p.done ? 'on' : ''} k-${p.kind}`} href=${p.href} title=${p.title}>${p.done && html`<${Icon} name="check" size=${14} />`}${KIND[p.kind]}<span class="sr">: ${p.title}${p.done ? ', done' : ''}</span></a></li>`)}</ul>`}
      <div class="row">${here && next ? html`<a class="btn primary" href=${next.job ? `#/sims/${next.job.id}` : `#/lesson/${next.lesson.id}`}>${next.job ? 'Take the desk' : n ? 'Continue' : 'Start'}: ${next.job ? next.job.title : next.lesson.title}</a>` : html`<a class="btn" href=${`#/unit/${u.id}`}>${n === all ? 'Open' : n ? 'Continue' : 'Open unit'}</a>`}
        ${n < all && html`<a class="linkbtn" href=${`#/checkpoint/${u.id}`}>Skip to checkpoint</a>`}</div></div></li>`;
}
