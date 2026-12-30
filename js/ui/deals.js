import { html, useMemo, useState } from '../vendor/preact.js';
import { loadDeals, loadTimeline } from '../core/content.js';
import { recordAnswer, addXp } from '../core/progress.js';
import { useStore, update } from '../core/store.js';
import { Await, NotFound, PageHead, Pick, Sources, useLoad, Loading, ErrorCard } from './bits.js';
import { Exercise } from './exercise.js';
import { Speak, PointCheck } from './speak.js';
import { Icon } from './icons.js';
import { Text, inline } from './text.js';
import { replace } from './router.js';

const KINDS = { merger: ['Mergers', 'var(--bay)'], lbo: ['Buyouts', 'var(--ember)'], ipo: ['IPOs', 'var(--fern)'], debt: ['Debt', 'var(--sun)'], restructuring: ['Restructurings', 'var(--bloom)'], crisis: ['Crises', 'var(--moss)'] };
const ONE = { merger: 'Merger', lbo: 'Buyout', ipo: 'IPO', debt: 'Debt', restructuring: 'Restructuring', crisis: 'Crisis' };

export function DealsScreen({ id, query }) {
  const load = useLoad(loadDeals, []);
  return html`<${Await} load=${load} what="the deals">${(deals) => {
    if (!id && !deals.length) return html`<div class="wrap page"><${PageHead} title="History">The real events behind the technicals, oldest first. Each one is taught in a lesson. A library of full deal stories is being written.<//><${TimelineView} deals=${deals} /></div>`;
    if (!id) return html`<${Library} deals=${deals} view=${query.view === 'timeline' ? 'timeline' : 'deals'} />`;
    const d = deals.find((x) => x.id === id);
    return d ? html`<${Deal} key=${id} d=${d} next=${deals[(deals.indexOf(d) + 1) % deals.length]} />` : html`<${NotFound} what="deal" />`;
  }}<//>`;
}

function Library({ deals, view }) {
  const [kind, setKind] = useState(''), state = useStore();
  const list = deals.filter((d) => !kind || d.kind === kind);
  return html`<div class="wrap page"><${PageHead} title="Deals">What happened, what the numbers were, and what it teaches. Interviewers love asking for a deal you know well. Pick two and learn to tell them.<//>
    <div class="tabs" role="group" aria-label="View"><a class="chip" href="#/deals" aria-current=${view === 'deals' ? 'true' : null}>Deals</a><a class="chip" href="#/deals?view=timeline" aria-current=${view === 'timeline' ? 'true' : null}>Timeline</a></div>
    ${view === 'timeline' ? html`<${TimelineView} deals=${deals} />` : html`<div class="filters"><${Pick} label="Type" value=${kind} onPick=${setKind} options=${[['', 'All'], ...Object.entries(KINDS).filter(([k]) => deals.some((d) => d.kind === k)).map(([k, [l, c]]) => [k, l, c])]} /></div>
    <ul class="plain grid three">${list.map((d) => html`<li><a class="card dealcard" href=${`#/deals/${d.id}`} style=${`--unit:${KINDS[d.kind]?.[1]}`}><span class="small muted row between"><span><span class="dot"></span> ${ONE[d.kind]}, ${d.year}</span>${state.deals[d.id] && html`<span class="told"><${Icon} name="check" size=${15} />Told</span>`}</span>
      <h2 class="h3">${d.title}</h2><p>${inline(d.hook)}</p>${d.numbers?.[0] && html`<span class="stat"><span class="v">${d.numbers[0].value}</span><span class="l">${d.numbers[0].label}</span></span>`}</a></li>`)}</ul>`}</div>`;
}

function TimelineView({ deals }) {
  const load = useLoad(loadTimeline, []);
  if (load.status === 'loading') return html`<${Loading} what="the timeline" />`;
  if (load.status === 'error') return html`<${ErrorCard} what="The timeline" retry=${load.retry} />`;
  const have = new Set(deals.map((d) => d.id));
  let last = null;
  return html`<ol class="plain history">${[...load.data].sort((a, b) => a.year - b.year).map((e) => { const y = e.year !== last; last = e.year; return html`<li><span class="yr">${y ? e.year : ''}</span><div><h2 class="h4">${e.title}</h2>${e.date && html`<p class="small muted">${e.date}</p>`}<p>${inline(e.text)}</p>
    <p class="row small">${e.point && html`<b>${inline(e.point)}</b>`}</p><p class="row small">${e.lesson && html`<a href=${`#/lesson/${e.lesson}`}>Lesson: ${e.lessonTitle}</a>`}${e.deal && have.has(e.deal) && html`<a href=${`#/deals/${e.deal}`}>Read the deal</a>`}${(e.sources || []).map((s) => html`<a class="muted" href=${s.url} target="_blank" rel="noopener noreferrer">${s.title}</a>`)}</p></div></li>`; })}</ol>`;
}

function Deal({ d, next }) {
  const [tell, setTell] = useState('idle'), [said, setSaid] = useState(null), [q, setQ] = useState(0), [score, setScore] = useState(null);
  const item = useMemo(() => ({ points: d.tell.points, answer: d.tell.answer, follow: [] }), [d]);
  const finish = (r) => { setScore(r); setTell('done'); addXp(10); if (r.ratio >= 0.7) update((s) => { s.deals[d.id] = true; }); };
  return html`<article class="wrap page dealpage" style=${`--unit:${KINDS[d.kind]?.[1]}`}><${PageHead} title=${d.title} back=${['#/deals', 'Deals']} over=${html`<span class="dot"></span> ${ONE[d.kind]}, ${d.year}. ${d.parties}`}>${inline(d.hook)}<//>
    <div class="cols"><div class="story">${d.story.map((p) => html`<${Text} text=${p} />`)}<div class="sayit"><span>The lesson</span>${inline(d.lesson)}</div></div>
      <aside class="panel-dark"><h2 class="h3">The numbers</h2><dl class="nums">${d.numbers.map((n) => html`<div><dt>${n.label}</dt><dd>${n.value}</dd></div>`)}</dl></aside></div>
    <section class="card tell"><h2>Tell it in 30 seconds</h2>
      ${tell === 'idle' ? html`<p>Scroll the story out of sight. What happened, why, and what it teaches, with nothing in front of you.</p><button type="button" class="btn primary big" onClick=${() => setTell('on')}>I am ready</button>`
        : tell === 'on' ? (said ? html`<${PointCheck} item=${item} text=${said.text} onDone=${finish} doneLabel="Done" />` : html`<${Speak} limit=${30} outLoud onDone=${setSaid} />`)
        : html`<p>${score.ratio >= 0.7 ? `${score.hits} of ${score.total} points. You can tell this one.` : `${score.hits} of ${score.total} points. Reread the story and go again.`}</p><button type="button" class="btn" onClick=${() => { setSaid(null); setTell('on'); }}>Tell it again</button>`}</section>
    ${d.questions?.length > 0 && html`<section class="card"><h2>Work it through</h2>${q < d.questions.length ? html`<p class="small muted">Question ${q + 1} of ${d.questions.length}</p><${Exercise} key=${q} inPage step=${d.questions[q]} onChecked=${(r) => recordAnswer(d.questions[q], r)} onDone=${() => setQ(q + 1)} doneLabel=${q === d.questions.length - 1 ? 'Finish' : 'Next question'} />` : html`<p>Done. These come back in your mixed review.</p>`}</section>`}
    <${Sources} sources=${d.sources} />
    ${next && next !== d && html`<p class="after"><a class="linkbtn" href=${`#/deals/${next.id}`}>Next deal: ${next.title}<${Icon} name="right" /></a></p>`}</article>`;
}
