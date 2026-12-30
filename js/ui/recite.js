// Recite: five passes over one answer, each with less on the page, until it is
// yours. Stored level = passes completed (0..4); the timed pass is kept in prefs.
import { html, useEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { loadUnits } from '../core/content.js';
import { setReciteLevel } from '../core/progress.js';
import { getState, update, useStore } from '../core/store.js';
import { Await, NotFound, PageHead, Pick, useLoad, plural } from './bits.js';
import { Icon } from './icons.js';
import { Text, inline } from './text.js';
import { Speak, PointCheck, Ladder } from './speak.js';
import { TopBar } from './player.js';
import { reciteDue, unitColor, unitStyle } from './units.js';
import { replace } from './router.js';

export const STAGES = ['Read it', 'Key words gone', 'First letters', 'Blank page', 'Against the clock'];
const PASS = 0.8;
export const levelOf = (state, id) => state.recite[id]?.level || 0;
export const timedOf = (state, id) => !!state.prefs.timed?.[id];
const done = (state, id) => levelOf(state, id) + (timedOf(state, id) ? 1 : 0);

export const Pips = ({ n }) => html`<span class="pips" role="img" aria-label=${`${n} of 5 passes done`}>${STAGES.map((_, i) => html`<i class=${i < n ? 'on' : ''}></i>`)}</span>`;

export function ReciteScreen({ unitId, query }) {
  const load = useLoad(loadUnits, []);
  return html`<${Await} load=${load} what="the questions">${(units) => {
    if (unitId && !units.some((u) => u.id === unitId)) return html`<${NotFound} what="unit" />`;
    const all = units.flatMap((u) => u.recite.map((r) => ({ ...r, unitId: u.id, unitTitle: u.title })));
    const one = query.id && all.find((r) => r.id === query.id);
    if (query.round) return html`<${Round} key=${`${unitId}${query.round}`} units=${units} pool=${unitId ? all.filter((r) => r.unitId === unitId) : all} unitId=${unitId} />`;
    if (one) return html`<${Round} key=${one.id} units=${units} pool=${[one]} single unitId=${unitId} />`;
    return html`<${List} units=${units} all=${all} unitId=${unitId} />`;
  }}<//>`;
}

function List({ units, all, unitId }) {
  const state = useStore();
  const [level, setLevel] = useState('any');
  const list = all.filter((r) => (!unitId || r.unitId === unitId) && (level === 'any' || r.level === level));
  const mastered = list.filter((r) => levelOf(state, r.id) >= 4).length;
  const topics = new Map();
  for (const r of list) { const k = unitId ? r.topic : r.unitTitle; topics.set(k, [...(topics.get(k) || []), r]); }
  const due = reciteDue(state, units).filter((r) => !unitId || r.unitId === unitId).length;
  return html`<div class="wrap page"><${PageHead} title="Recite">This is the part that gets you through the interview. Each answer comes back five times with less on the page: read it, key words gone, first letters only, a blank page, then sixty seconds out loud.<//>
    <div class="panel-dark startround"><div><h2>Five answers, about ten minutes</h2><p class="muted">${due ? `${plural(due, 'answer')} started earlier and ready for the next pass. We begin there.` : 'We pick the ones you are part way through, then new ones.'}</p></div>
      <a class="btn bright big" href=${`#/recite/${unitId || ''}?round=${Date.now() % 1e6}`}>Start a round</a></div>
    <div class="filters"><${Pick} label="Unit" value=${unitId || ''} onPick=${(v) => replace(`#/recite${v ? `/${v}` : ''}`)} options=${[['', 'All units'], ...units.map((u) => [u.id, u.short || u.title, unitColor(u.id)])]} />
      <${Pick} label="Level" value=${level} onPick=${setLevel} options=${[['any', 'Any'], ['basic', 'Basic'], ['advanced', 'Advanced']]} /></div>
    <p class="muted" role="status">${mastered} of ${plural(list.length, 'answer')} known from a blank page.</p>
    ${[...topics].map(([t, rs]) => html`<section class="topic" key=${t}><h2 class="h3">${t}</h2><ul class="plain qlist">${rs.map((r) => html`<li><a href=${`#/recite/${r.unitId}?id=${r.id}`}><span class="qt">${inline(r.q)}${r.level === 'advanced' && html`<span class="lv">Advanced</span>`}</span><${Pips} n=${done(state, r.id)} /></a></li>`)}</ul></section>`)}
    ${!list.length && html`<p class="note">No questions match that filter.</p>`}</div>`;
}

function Round({ units, pool, single, unitId }) {
  const items = useMemo(() => {
    if (single) return pool;
    const st = getState(), due = new Set(reciteDue(st, units).map((r) => r.id));
    const rank = (r) => { const l = levelOf(st, r.id); return due.has(r.id) ? 0 : l === 0 ? 2 : l < 4 ? 1 : timedOf(st, r.id) ? 4 : 3; };
    return pool.map((r, i) => [rank(r), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 5).map((x) => x[2]);
  }, []);
  const [i, setI] = useState(0), [log, setLog] = useState([]);
  const exit = `#/recite${unitId ? `/${unitId}` : ''}`;
  if (!items.length) return html`<${NotFound} what="question" />`;
  if (i >= items.length) return html`<div class="player end"><div class="result"><div class="resulthead"><h1 tabindex="-1">Round done</h1><p class="lede">Come back tomorrow for the next pass. Leaving a night between passes is what makes it stay.</p></div>
    <ul class="plain qlist">${log.map(({ item, passed, stage }) => html`<li><a href=${`#/recite/${item.unitId}?id=${item.id}`}><span class="qt">${inline(item.q)}<span class="small muted block">${passed ? `Passed: ${STAGES[stage]}` : `Stay on: ${STAGES[stage]}`}</span></span><${Pips} n=${done(getState(), item.id)} /></a></li>`)}</ul>
    <div class="row"><a class="btn primary big" href=${`${exit}?round=${Date.now() % 1e6}`}>Another round</a><a class="btn big" href="#/interview">Try a mock interview</a><a class="btn big" href=${exit}>All questions</a></div></div></div>`;
  return html`<div class="player" style=${unitStyle(items[i].unitId)}><${TopBar} exit=${exit} value=${i / items.length} right=${items.length > 1 ? `${i + 1}/${items.length}` : null} />
    <div class="stagewrap" key=${items[i].id}><${Recital} item=${items[i]} single=${single} exit=${exit} onNext=${(r) => { setLog([...log, { item: items[i], ...r }]); setI(i + 1); scrollTo(0, 0); }} /></div></div>`;
}

function Recital({ item, onNext, single }) {
  const store = useStore();
  const [stage, setStage] = useState(() => Math.min(4, levelOf(getState(), item.id)));
  const [out, setOut] = useState(null);
  const head = useRef(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [stage]);
  const score = (passed) => {
    const lv = levelOf(getState(), item.id);
    // A miss on the blank page or the clock sends you back one pass; early passes just repeat.
    setReciteLevel(item.id, passed ? Math.max(lv, Math.min(4, stage + 1)) : stage >= 3 ? Math.max(1, Math.min(lv, stage) - 1) : lv);
    if (stage === 4) update((s) => { s.prefs.timed = { ...s.prefs.timed }; if (passed) s.prefs.timed[item.id] = Date.now(); else delete s.prefs.timed[item.id]; });
    setOut({ passed, stage });
  };
  const move = (s) => { setOut(null); setStage(s); };
  const canJump = stage;
  return html`<div class="recital">
    <ol class="plain stages" aria-label="Passes">${STAGES.map((s, i) => html`<li><button type="button" class=${`${i === canJump ? 'at' : ''} ${i < done(store, item.id) ? 'done' : ''}`} aria-current=${i === stage ? 'step' : null} onClick=${() => move(i)}><i></i><span>${s}</span></button></li>`)}</ol>
    <p class="over">${item.topic}</p><h1 class="reciteq" ref=${head} tabindex="-1">${inline(item.q)}</h1>
    ${out ? html`<${Outcome} out=${out} single=${single} next=${() => onNext(out)} again=${() => move(out.stage)} push=${() => move(Math.min(4, out.stage + 1))} />`
      : html`<div key=${stage}>${stage === 0 ? html`<${ReadIt} item=${item} onDone=${() => score(true)} />`
        : stage === 1 || stage === 2 ? html`<${Faded} key=${stage} item=${item} letters=${stage === 2} onDone=${score} />`
        : html`<${Blank} key=${stage} item=${item} timed=${stage === 4} onDone=${(r) => score(r.ratio >= PASS)} />`}</div>`}
  </div>`;
}

const Outcome = ({ out, next, again, push, single }) => html`<div class=${`outcome ${out.passed ? 'good' : 'bad'}`} role="status">
  <h2>${out.passed ? (out.stage === 4 ? 'That one is yours' : `Passed: ${STAGES[out.stage].toLowerCase()}`) : 'Not yet'}</h2>
  <p>${out.passed ? (out.stage === 4 ? 'You said it cold, on the clock. It comes back in about two weeks to make sure it stayed.' : `Next time there is less on the page. Pass ${out.stage + 2} of 5 is "${STAGES[out.stage + 1].toLowerCase()}".`)
    : 'Read the points you missed once more, then try the same pass again. Four in five points gets you through.'}</p>
  <div class="row">${out.passed ? html`<button type="button" class="btn primary big" onClick=${out.stage < 2 || single ? (out.stage < 4 ? push : next) : next}>${(out.stage < 2 || single) && out.stage < 4 ? 'Go to the next pass' : single ? 'Finish' : 'Next question'}</button>`
    : html`<button type="button" class="btn primary big" onClick=${again}>Try this pass again</button>`}
    ${(!out.passed || (out.stage < 4 && (out.stage < 2 || single))) && html`<button type="button" class="btn big" onClick=${next}>${single ? 'Stop here' : 'Next question'}</button>`}
    ${out.passed && !single && out.stage >= 2 && out.stage < 4 && html`<button type="button" class="btn big" onClick=${push}>Push on with this one</button>`}</div></div>`;

const ReadIt = ({ item, onDone }) => html`<div class="stack">
  <div class="model"><${Text} text=${item.answer} /></div>
  <div><h3>The points to hit</h3><ol class="pts">${item.points.map((p) => html`<li>${inline(p.p)}</li>`)}</ol></div>
  ${item.follow?.length > 0 && html`<${Ladder} follow=${item.follow} />`}
  <p>Read it out loud twice. Use your own words if they come more naturally, as long as every point is in there.</p>
  <div class="bar"><button type="button" class="btn primary big grow" onClick=${onDone}>I read it out loud</button></div></div>`;

// Split the answer into words, marking the ones that carry a graded point.
function tokens(item) {
  const words = item.answer.split(/(\s+)/), clean = (w) => w.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9%.]+/g, ' ').replace(/\.(?!\d)/g, ' ').trim();
  const idx = words.map((w, i) => (w.trim() ? i : -1)).filter((i) => i >= 0), key = new Set();
  for (const p of item.points) for (const k of p.k) {
    const ks = k.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9%.]+/).filter(Boolean);
    if (!ks.length) continue;
    for (let a = 0; a + ks.length <= idx.length; a++) if (ks.every((x, j) => { const w = clean(words[idx[a + j]]); return j === ks.length - 1 ? w.startsWith(x) : w === x; })) ks.forEach((x, j) => { if (ks.length === 1 || x.length > 3) key.add(idx[a + j]); });
  }
  return words.map((w, i) => ({ w, key: key.has(i), space: !w.trim() }));
}

function Faded({ item, letters, onDone }) {
  const toks = useMemo(() => tokens(item), [item]);
  const [shown, setShown] = useState([]);
  const hidden = toks.map((t, i) => (t.space ? false : letters ? true : t.key)).reduce((n, x) => n + x, 0);
  const peeks = shown.length, allowed = Math.max(1, Math.floor(hidden * (letters ? 0.12 : 0.25)));
  const plain = (w) => w.replace(/\*+|`/g, '');
  return html`<div class="stack"><p>${letters ? 'Only first letters now. Say the whole answer out loud.' : 'The words that matter are gone. Say the answer out loud and fill them in as you go.'} Tap a gap if you are stuck.</p>
    <div class=${`model faded ${letters ? 'letters' : ''}`}><p>${toks.map((t, i) => {
      if (t.space) return /\n\s*\n/.test(t.w) ? html`<span class="para"></span>` : ' ';
      const w = plain(t.w);
      if (!(letters || t.key)) return w;
      if (shown.includes(i)) return html`<mark>${w}</mark>`;
      const m = w.match(/^([^A-Za-z0-9$]*)([$]?[A-Za-z0-9])(.*?)([^A-Za-z0-9%]*)$/) || ['', '', w[0], w.slice(1), ''];
      return html`${m[1]}<button type="button" class="hole" style=${`--w:${Math.max(letters ? 1 : 3, m[3].length)}`} aria-label=${letters ? `Word starting with ${m[2]}. Tap to see it.` : 'Missing word. Tap to see it.'} onClick=${() => setShown([...shown, i])}>${letters ? m[2] : ''}</button>${m[4]}`;
    })}</p></div>
    <p class="small muted" role="status">${peeks ? `${plural(peeks, 'peek')}. Up to ${allowed} still counts as a pass.` : 'No peeks yet.'}</p>
    <div class="bar"><button type="button" class="btn big" onClick=${() => onDone(false)}>I got lost</button><button type="button" class="btn primary big grow" onClick=${() => onDone(peeks <= allowed)}>I said it all</button></div></div>`;
}

function Blank({ item, timed, onDone }) {
  const [said, setSaid] = useState(null);
  return said ? html`<${PointCheck} item=${item} text=${said.text} onDone=${onDone} doneLabel="Save this result" />` : html`<${Speak} limit=${timed ? 60 : 0} points=${item.points.length} onDone=${setSaid} />`;
}
