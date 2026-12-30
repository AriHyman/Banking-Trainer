import { html, useState } from '../vendor/preact.js';
import { loadUnits, loadDeals, loadBuilds, loadSims } from '../core/content.js';
import { mastery } from '../core/progress.js';
import { useStore } from '../core/store.js';
import { Await, NotFound, useLoad } from './bits.js';
import { Icon, Rings } from './icons.js';
import { inline } from './text.js';
import { unitPath, KIND } from '../core/path.js';
import { Pips, levelOf, timedOf } from './recite.js';
import { unitStyle, seedOf, lessonsDone, mainLessons, recitedCount, lessonMinutes } from './units.js';

export function UnitScreen({ id }) {
  const load = useLoad(async () => ({ units: await loadUnits(), deals: await loadDeals().catch(() => []), builds: await loadBuilds().catch(() => []), sims: await loadSims().catch(() => []) }), []);
  return html`<${Await} load=${load} what="the unit">${({ units, deals, builds, sims }) => { const u = units.find((x) => x.id === id); return u ? html`<${Unit} key=${id} u=${u} units=${units} deals=${deals.filter((d) => d.units?.includes(id))} builds=${builds} sims=${sims} />` : html`<${NotFound} what="unit" />`; }}<//>`;
}
function Unit({ u, units, deals, builds, sims }) {
  const state = useStore(), [all, setAll] = useState(false);
  const m = mastery(state, u), n = lessonsDone(state, u), main = mainLessons(u), extra = u.lessons.filter((l) => l.optional), own = u.mode === 'understand', next = main.find((l) => !state.lessons[l.id]?.done);
  const path = unitPath(state, u, { builds, sims }), job = path.find((p) => p.kind === 'job'), doneAll = path.filter((p) => p.done).length;
  let k = 0;
  const stop = (p) => (p.kind === 'lesson' ? row(p.lesson, k++) : html`<li class=${`extra k-${p.kind}`}><a href=${p.href} class=${!next && p === job && !p.done ? 'at' : ''}><span class=${`num ${p.done ? 'done' : ''}`}>${p.done ? html`<${Icon} name="check" size=${18} /><span class="sr">Done</span>` : html`<span class="dot"></span>`}</span><span class="lt"><b>${p.title}</b><span class="muted small">${p.blurb}</span></span><span class="chip">${KIND[p.kind]}</span></a></li>`);
  const after = units[units.indexOf(u) + 1], recite = all ? u.recite : u.recite.slice(0, 6);
  const row = (l, i) => { const d = state.lessons[l.id]?.done; return html`<li><a href=${`#/lesson/${l.id}`} class=${l === next ? 'at' : ''}><span class=${`num ${d ? 'done' : ''}`}>${d ? html`<${Icon} name="check" size=${18} /><span class="sr">Done</span>` : l.optional ? '+' : i + 1}</span><span class="lt"><b>${l.title}</b><span class="muted small">${inline(l.goal)}</span></span><span class="small muted mono">${lessonMinutes(l)} min</span></a></li>`; };
  return html`<div class="wrap page unitpage" style=${unitStyle(u.id)}>
    <a class="back" href="#/"><${Icon} name="left" size=${18} />The trail</a>
    <header class="unithead"><${Rings} value=${m} size=${132} seed=${seedOf(u.id)} label=${`${Math.round(m * 100)}% learned`} /><div><h1 tabindex="-1">${u.title}</h1><p class="lede">${u.blurb}</p>
      <p class="muted small">${n} of ${main.length} lessons${own ? '' : `, ${recitedCount(state, u)} of ${u.recite.length} answers from memory`}</p></div></header>
    <div class="row">${next ? html`<a class="btn primary big" href=${`#/lesson/${next.id}`}>${n ? 'Continue' : 'Start'}: ${next.title}</a>` : job && !job.done ? html`<a class="btn primary big" href=${job.href}>Take the desk: ${job.title}</a>` : own ? null : html`<a class="btn primary big" href=${`#/recite/${u.id}?round=1`}>Recite this unit</a>`}<a class=${`btn big ${own && !next ? 'primary' : ''}`} href=${`#/checkpoint/${u.id}`}>${next ? 'Skip to checkpoint' : 'Take the checkpoint'}</a></div>
    <div class="cols"><div class="stack-lg">
      <section><h2>The path</h2><p class="muted">${doneAll} of ${path.length} done. It ends with a day on the desk, where you use all of it.</p><ol class="plain lessons path">${path.map(stop)}</ol></section>
      ${extra.length > 0 && html`<section><h2>Optional background</h2><p class="muted">Not something interviewers usually ask. It does not count toward the unit.</p><ol class="plain lessons">${extra.map(row)}</ol></section>`}
      <section><h2>${own ? 'Interview prep' : 'Say it from memory'}</h2>${own && html`<p class="muted">${next ? 'Best left until the lessons are done. ' : ''}You are rarely asked these directly, but they sit under the questions you will get. Practice saying them in your own words.</p>`}<ul class="plain qlist">${recite.map((r) => html`<li><a href=${`#/recite/${u.id}?id=${r.id}`}><span class="qt">${inline(r.q)}</span><${Pips} n=${levelOf(state, r.id) + (timedOf(state, r.id) ? 1 : 0)} /></a></li>`)}</ul>
        <div class="row">${!all && u.recite.length > 6 && html`<button type="button" class="btn" onClick=${() => setAll(true)}>Show all ${u.recite.length}</button>`}<a class="btn" href=${`#/recite/${u.id}?round=1`}>Start a round of five</a></div></section></div>
      <aside class="stack-lg"><section class="card"><h2 class="h3">Formulas</h2><dl class="formulas">${u.formulas.map((f) => html`<div><dt>${f.name}</dt><dd><code>${f.formula}</code>${f.note && html`<span class="small muted">${inline(f.note)}</span>`}</dd></div>`)}</dl></section>
        <section class="card"><h2 class="h3">Words to know</h2><dl class="gloss">${u.glossary.map((g) => html`<details><summary>${g.term}</summary><p>${inline(g.def)}</p></details>`)}</dl></section>
        ${deals.length > 0 && html`<section class="card"><h2 class="h3">Seen in real deals</h2><ul class="plain linklist">${deals.slice(0, 5).map((d) => html`<li><a href=${`#/deals/${d.id}`}><span>${d.title} <span class="muted small">${d.year}</span></span><${Icon} name="right" /></a></li>`)}</ul></section>`}
        <p><a class="btn block" href=${`#/drill/mixed?unit=${u.id}`}>Drill this unit's numbers</a></p></aside></div>
    ${after && html`<p class="after"><a class="linkbtn" href=${`#/unit/${after.id}`}>Next unit: ${after.title}<${Icon} name="right" /></a></p>`}</div>`;
}
