// The career page: your title, what moves you up, the deals on your shelf and what you can now do.
import { html } from '../vendor/preact.js';
import { loadUnits, loadBuilds, loadSims } from '../core/content.js';
import { RANKS, bucket, career, feeFor, nextStep, unitPoints, jobId } from '../core/path.js';
import { useStore } from '../core/store.js';
import { Await, PageHead, useLoad } from './bits.js';
import { Icon } from './icons.js';
import { unitStyle } from './units.js';

export function CareerScreen() {
  const load = useLoad(async () => ({ units: await loadUnits(), builds: await loadBuilds().catch(() => []), sims: await loadSims() }), []);
  return html`<${Await} load=${load} what="your career">${(d) => html`<${Career} ...${d} />`}<//>`;
}
function Career({ units, builds, sims }) {
  const state = useStore(), x = { builds, sims }, me = career(state, units, x), step = nextStep(state, units, sims);
  const jobs = units.map((u) => ({ u, sim: sims.find((s) => s.id === jobId(u.id)), best: state.sims[jobId(u.id)]?.best })).filter((j) => j.sim), done = jobs.filter((j) => j.best !== undefined);
  const fees = done.reduce((a, j) => a + feeFor(j.sim, j.best), 0);
  return html`<div class="wrap page career"><${PageHead} title="Your career">You work at Larch & Rowe, an invented bank. Learn, build and take the desk, and you move up.<//>
    <section class="panel-dark titlecard"><p class="small muted2">Larch & Rowe</p><h2>${me.title}</h2><p class="muted2">${me.line}</p>
      ${me.next ? html`<div><span class="barline"><i style=${`width:${me.next.share * 100}%`}></i></span><p class="small muted2">${me.points} career points. ${me.next.left} more to become ${/^[aeiou]/i.test(me.next.title) ? 'an' : 'a'} ${me.next.title.toLowerCase()}.</p></div>` : html`<p class="small muted2">${me.points} career points. There is nobody above you.</p>`}
      <div class="stats"><div class="stat"><span class="v">${done.length}/${jobs.length}</span><span class="l">days on the desk</span></div><div class="stat"><span class="v">$${Math.round(fees * 10) / 10}M</span><span class="l">fees earned</span></div><div class="stat"><span class="v">${done.filter((j) => j.best >= 80).length}</span><span class="l">top bucket reviews</span></div></div>
      ${step && html`<div class="row"><a class="btn bright big" href=${step.job ? `#/sims/${step.job.id}` : `#/lesson/${step.lesson.id}`}>${step.job ? `Take the desk: ${step.job.title}` : `Next lesson: ${step.lesson.title}`}</a></div>`}</section>
    <section><h2>Your deal shelf</h2><p class="muted">Bankers get a small block of clear plastic for every deal they finish. Yours fill up one unit at a time.</p>
      <ul class="plain shelf">${jobs.map((j) => html`<li><a class=${`toy ${j.best === undefined ? 'empty' : ''}`} style=${unitStyle(j.u.id)} href=${`#/sims/${j.sim.id}`}>${j.best === undefined ? html`<span class="small">${j.u.short || j.u.title}</span><b>${j.sim.title}</b><span class="small">Not done yet</span>` : html`<span class="small">${j.sim.toy}</span><b>${j.sim.title}</b><span class="fee mono">$${feeFor(j.sim, j.best)}M</span><span class="small">${bucket(j.best)}, ${Math.round(j.best)}</span>`}</a></li>`)}</ul></section>
    <section><h2>What you can do now</h2>${done.length ? html`<ul class="plain cando">${done.map((j) => html`<li><${Icon} name="check" size=${18} /><span>${j.sim.skill}</span></li>`)}</ul>` : html`<p class="muted">Finish your first day on the desk and this list starts to grow. The first one is <a href=${`#/sims/${jobs[0]?.sim.id}`}>${jobs[0]?.sim.title}</a>.</p>`}</section>
    <section><h2>Where your points come from</h2><p class="muted">Each unit is worth 100: 30 for the lessons, 20 for its models and project, and 50 for the day on the desk.</p>
      <ul class="plain points">${units.map((u) => { const p = unitPoints(state, u, x); return html`<li style=${unitStyle(u.id)}><a href=${`#/unit/${u.id}`}><span>${u.title}</span><span class="ptbar" aria-hidden="true"><i style=${`width:${p.lessons}%`}></i><i class="b" style=${`width:${p.built}%`}></i><i class="c" style=${`width:${p.job}%`}></i></span><span class="mono">${Math.round(p.total)}</span></a></li>`; })}</ul></section>
    <section><h2>The ladder</h2><ol class="plain rungs">${RANKS.map(([p, t, l], i) => html`<li class=${i === me.level ? 'at' : i < me.level ? 'past' : ''}><span class="mono small">${p}</span><span><b>${t}</b>${i === me.level && html` <span class="chip fill">You</span>`}<span class="muted small block">${l}</span></span></li>`)}</ol></section></div>`;
}
