import { html, useMemo, useState } from '../vendor/preact.js';
import { loadUnits } from '../core/content.js';
import { Await, PageHead, Pick, useLoad, plural } from './bits.js';
import { Icon } from './icons.js';
import { inline } from './text.js';
import { unitColor, unitStyle } from './units.js';

export function ReferenceScreen({ query }) {
  const load = useLoad(loadUnits, []);
  return html`<${Await} load=${load} what="the reference">${(units) => html`<${Reference} units=${units} start=${query.q || ''} />`}<//>`;
}
function Reference({ units, start }) {
  const [q, setQ] = useState(start), [kind, setKind] = useState('all'), [unit, setUnit] = useState('');
  const items = useMemo(() => units.flatMap((u) => [
    ...u.formulas.map((f) => ({ kind: 'formula', u, head: f.name, code: f.formula, body: f.note || '' })),
    ...u.glossary.map((g) => ({ kind: 'term', u, head: g.term, body: g.def })),
    ...u.recite.map((r) => ({ kind: 'question', u, head: r.q, body: r.answer, id: r.id }))]).map((x) => ({ ...x, hay: `${x.head} ${x.code || ''} ${x.body}`.toLowerCase(), h: x.head.toLowerCase() })), [units]);
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const hits = items.filter((x) => (kind === 'all' ? words.length || x.kind !== 'question' : x.kind === kind) && (!unit || x.u.id === unit) && words.every((w) => x.hay.includes(w)));
  if (words.length) { const s = (x) => (x.h.startsWith(words.join(' ')) ? 0 : words.every((w) => x.h.includes(w)) ? 1 : 2); hits.sort((a, b) => s(a) - s(b)); } else hits.sort((a, b) => (a.kind === b.kind ? a.h.localeCompare(b.h) : a.kind === 'formula' ? -1 : 1));
  const [max, setMax] = useState(60);
  return html`<div class="wrap page"><${PageHead} title="Reference">Every formula, term and model answer in one place. Look it up, then close it and say it.<//>
    <div class="searchbox"><${Icon} name="search" /><label class="sr" for="q">Search</label><input id="q" type="search" placeholder="Try WACC, goodwill or treasury stock" value=${q} onInput=${(e) => { setQ(e.currentTarget.value); setMax(60); }} /></div>
    <div class="filters"><${Pick} label="Show" value=${kind} onPick=${setKind} options=${[['all', 'Everything'], ['formula', 'Formulas'], ['term', 'Terms'], ['question', 'Interview answers']]} />
      <div class="field unitsel"><label for="ru">Unit</label><select id="ru" value=${unit} onChange=${(e) => setUnit(e.currentTarget.value)}><option value="">All units</option>${units.map((u) => html`<option value=${u.id}>${u.title}</option>`)}</select></div></div>
    <p class="small muted" role="status">${plural(hits.length, 'result')}</p>
    <ul class="plain refs">${hits.slice(0, max).map((x) => html`<li key=${x.kind + x.head + x.u.id} style=${unitStyle(x.u.id)}><div class="rh"><h2 class="h4">${inline(x.head)}</h2><span class="small muted"><span class="dot"></span> ${x.u.short || x.u.title}</span></div>${x.code && html`<p><code class="bigcode">${x.code}</code></p>`}
      ${x.kind === 'question' ? html`<details open=${words.length > 0 && hits.length < 4}><summary>Model answer</summary><p>${inline(x.body)}</p><p><a href=${`#/recite/${x.u.id}?id=${x.id}`}>Recite it</a></p></details>` : x.body && html`<p>${inline(x.body)}</p>`}</li>`)}</ul>
    ${hits.length > max && html`<button type="button" class="btn" onClick=${() => setMax(max + 100)}>Show more</button>`}
    ${!hits.length && html`<p class="note">Nothing matches. Try one word, or the abbreviation.</p>`}</div>`;
}
