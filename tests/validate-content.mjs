// Checks every content file against the shapes in docs/CONTRACT.md.
// Usage: node tests/validate-content.mjs [file ...]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDial, dialDone } from '../js/core/dial.js';
import { KEYS, read, solveSetting } from '../js/core/tvm.js';
const C = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');
export const GENS = 'pv fv npv moic-irr perpetuity dep-flow row-impact nwc-cash ufcf lfcf tsm ev-bridge implied-price ev-multiple if-converted capm wacc relever-beta tv-growth tv-multiple implied-growth mini-dcf comps-median premium pe-accretion mixed-accretion synergies-breakeven goodwill exchange-ratio sources-uses paper-lbo lbo-irr credit-stats max-price ipo-proceeds ipo-dilution bond-price approx-ytm duration-move conversion-premium follow-on'.split(' ');
export const LABS = 'time-value three-statement ev-bridge dcf accretion lbo bond football-field'.split(' ');
export const UNITS = 'core accounting ev evadvanced valuation dcf merger lbo markets pitch sellside levfin'.split(' ');
const UNIT_SYMBOLS = ['$', '$M', '%', 'x', 'shares', 'M shares', 'years', 'bps', ''];
const errs = [], ids = new Map();
let where = '';
const bad = (m) => errs.push(`${where}: ${m}`);
const str = (o, ...ks) => ks.forEach((k) => (typeof o?.[k] === 'string' && o[k].trim()) || bad(`missing text "${k}"`));
const arr = (o, k, lo, hi = 99) => { const a = o?.[k]; if (!Array.isArray(a) || a.length < lo || a.length > hi) { bad(`"${k}" must have ${lo} to ${hi} entries`); return []; } return a; };
const idx = (v, n, k = 'answer') => (Number.isInteger(v) && v >= 0 && v < n) || bad(`"${k}" index out of range`);
const fin = (o, ...ks) => ks.forEach((k) => Number.isFinite(o?.[k]) || bad(`"${k}" must be a number`));
const uniq = (a, k) => new Set(a.map(String)).size === a.length || bad(`duplicate entries in ${k}`);
const id = (v) => { if (ids.has(v)) bad(`duplicate id ${v} (also in ${ids.get(v)})`); ids.set(v, where); };
const sources = (o) => arr(o, 'sources', 1).forEach((s) => { str(s, 'title', 'url'); /^https:\/\//.test(s.url) || bad('source url must be https'); });
function visual(v) {
  const need = { table: () => { arr(v, 'head', 1); arr(v, 'rows', 1).forEach((r) => r.length === v.head.length || bad('visual table row width')); }, bridge: () => arr(v, 'items', 2).forEach((i) => { str(i, 'label'); fin(i, 'value'); i.value >= 0 || bad('bridge values are positive'); ['total', 'add', 'sub'].includes(i.kind) || bad('bridge kind'); }), flow: () => arr(v, 'steps', 2), formula: () => str(v, 'text'), bars: () => arr(v, 'items', 2).forEach((i) => { str(i, 'label'); fin(i, 'value'); }), compare: () => ['left', 'right'].forEach((s) => { str(v[s], 'title'); arr(v[s], 'items', 1); }), timeline: () => arr(v, 'events', 2), tvm: () => str(v, 'n', 'pmt'), statement: () => arr(v, 'rows', 2).forEach((r) => (r[0] && typeof r[1] === 'string' && typeof r[2] === 'string') || bad(`statement row ${r[0]}`)) };
  need[v.type] ? need[v.type]() : bad(`unknown visual ${v.type}`);
  if (v.type === 'bridge') { let run = null; for (const i of v.items) { if (i.kind === 'total') { if (run !== null && Math.abs(run - i.value) > 0.11) bad(`bridge does not foot: ${run} vs ${i.value} (${i.label})`); run = i.value; } else run = (run ?? 0) + (i.kind === 'add' ? i.value : -i.value); } }
}
function balance(s) { const t = (k) => s.lines.filter((l) => l.side === k).reduce((a, l) => a + l.answer, 0); Math.abs(t('A') - t('LE')) < 0.01 || bad(`balance sheet off: assets ${t('A')} vs L+E ${t('LE')}`); }
function step(s) {
  const T = { teach: () => { str(s, 'title', 'body'); if ((s.body || '').split(/\s+/).length > 110) bad(`teach body over 110 words: ${s.title}`); if (s.visual) visual(s.visual); }, event: () => { str(s, 'title', 'body', 'point'); sources(s); },
    mcq: () => { idx(s.answer, arr(s, 'choices', 2, 6).length); uniq(s.choices, 'choices'); }, intern: () => { str(s, 'claim'); idx(s.answer, arr(s, 'choices', 2, 5).length); },
    multi: () => { const c = arr(s, 'choices', 3, 8); arr(s, 'answers', 1).forEach((a) => idx(a, c.length, 'answers')); }, tf: () => typeof s.answer === 'boolean' || bad('tf answer'),
    num: () => { fin(s, 'answer', 'tol'); s.tol >= 0 || bad('tol'); arr(s, 'steps', 1); UNIT_SYMBOLS.includes(s.unit) || bad(`unit "${s.unit}"`); }, order: () => uniq(arr(s, 'items', 3, 8), 'items'),
    match: () => { const p = arr(s, 'pairs', 3, 6); uniq(p.map((x) => x[0]), 'pairs'); uniq(p.map((x) => x[1]), 'pairs'); }, bucket: () => { const b = arr(s, 'buckets', 2, 4); arr(s, 'items', 3, 10).forEach((i) => idx(i[1], b.length, 'items')); },
    fill: () => { const a = arr(s, 'answers', 1); str(s, 'text'); const n = (s.text?.match(/\{\{\d\}\}/g) || []).length; n === a.length || bad('fill blanks do not match answers'); arr(s, 'distractors', 1); uniq([...a, ...(s.distractors || [])], 'word bank'); },
    stmt: () => arr(s, 'lines', 3, 14).forEach((l) => { ['IS', 'CFS', 'BS'].includes(l.s) || bad('stmt s'); str(l, 'label'); fin(l, 'answer'); if (l.s === 'BS') ['A', 'LE'].includes(l.side) || bad('BS lines need side A or LE'); }) || balance(s), predict: () => { fin(s, 'min', 'max', 'step', 'answer', 'close'); str(s, 'reveal'); (s.answer >= s.min && s.answer <= s.max) || bad('predict answer outside range'); UNIT_SYMBOLS.includes(s.unit) || bad(`unit "${s.unit}"`); },
    chain: () => arr(s, 'links', 3, 8).forEach((l) => { str(l, 'label', 'note'); idx(l.answer, l.choices?.length || 0); }), spot: () => { str(s, 'fix'); if (s.table) { const [r, c] = s.answer || []; s.table.rows?.[r]?.[c] !== undefined || bad('spot answer cell'); s.table.rows.forEach((x) => x.length === s.table.head.length || bad('spot row width')); } else idx(s.answer, arr(s, 'sentences', 3, 8).length); },
    dial: () => { arr(s, 'inputs', 1, 4).forEach((x) => { str(x, 'cell', 'label'); fin(x, 'min', 'max', 'step', 'start'); }); arr(s, 'out', 1, 8); arr(s, 'checks', 1, 5).forEach((c) => str(c, 'label', 'f')); const a = readDial(s, s.answer || []); a.out.forEach((o) => typeof o.value === 'number' || bad(`dial output ${o.label} is ${JSON.stringify(o.value)}`)); dialDone(a) || bad(`dial answer fails: ${a.checks.filter((c) => !c.ok).map((c) => c.label)}`); dialDone(readDial(s, s.inputs.map((x) => x.start))) && bad('dial starts solved'); s.inputs.forEach((x, i) => { const v = s.answer[i], n = (v - x.min) / x.step; (v >= x.min && v <= x.max && Math.abs(n - Math.round(n)) < 1e-6) || bad(`dial answer ${x.label} cannot be reached`); }); },
    explain: () => { str(s, 'answer'); arr(s, 'look', 2, 4); },
    gen: () => GENS.includes(s.gen) || bad(`unknown generator ${s.gen}`), lab: () => { LABS.includes(s.lab) || bad(`unknown lab ${s.lab}`); str(s, 'task'); } };
  if (!T[s?.t]) return bad(`unknown step type ${s?.t}`);
  if (s.tvm) { // the solver screen must reach the answer, or a note must say how it differs
    const blank = KEYS.filter((k) => read(s.tvm[k]) === null), { value } = solveSetting(s.tvm);
    if (blank.length !== 1) bad('tvm needs exactly one empty line');
    else if (!Number.isFinite(value) || value === 0) bad('tvm has no solution');
    else if (!s.tvm.note && !(Math.abs(Math.abs(value) - Math.abs(s.answer)) <= (s.t === 'predict' ? s.close : s.tol))) bad(`tvm solves to ${value}, answer is ${s.answer}`);
  }
  const w = where; where = `${w} ${s.id || s.title || s.t}`;
  if (!['teach', 'event'].includes(s.t)) { str(s, 'id'); id(s.id); if (!['gen'].includes(s.t)) str(s, 'q'); if (!['gen', 'lab', 'predict', 'explain'].includes(s.t)) str(s, 'why'); }
  T[s.t](); if (/—/.test(JSON.stringify(s))) bad('em-dash'); where = w;
}
const points = (a) => a.forEach((p) => { str(p, 'p'); arr(p, 'k', 1).forEach((k) => (typeof k === 'string' && k === k.toLowerCase()) || bad(`keyword must be lower-case: ${k}`)); });
function selfTest(r) { // the model answer must hit every point it is graded on
  const n = (t) => ' ' + t.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9%.]+/g, ' ') + ' ';
  const t = n(r.answer); r.points.forEach((p) => p.k.some((k) => t.includes(' ' + n(k).trim())) || bad(`model answer never hits point "${p.p}"`));
}
function unit(u) {
  UNITS.includes(u.id) || bad('unit id'); str(u, 'title', 'short', 'blurb');
  arr(u, 'lessons', 3).forEach((l) => { where = `${u.id} ${l.id}`; id(l.id); str(l, 'title', 'goal'); if (l.story) l.steps.forEach((s) => str(s, 'stage')); arr(l, 'steps', 6, 30).forEach(step); });
  arr(u, 'recite', 8, 90).forEach((r) => { where = `${u.id} ${r.id}`; id(r.id); str(r, 'q', 'answer', 'topic'); ['basic', 'advanced'].includes(r.level) || bad('level'); points(arr(r, 'points', 2, 8)); arr(r, 'follow', 1, 4).forEach((f) => str(f, 'q', 'a')); selfTest(r); if (/—/.test(JSON.stringify(r))) bad('em-dash'); });
  where = `${u.id} reference`; arr(u, 'glossary', 5).forEach((g) => str(g, 'term', 'def')); arr(u, 'formulas', 1).forEach((f) => str(f, 'name', 'formula'));
}
function deals(d) { d.forEach((x) => { where = `deal ${x.id}`; id(x.id); str(x, 'title', 'parties', 'hook', 'lesson'); fin(x, 'year'); arr(x, 'story', 2); arr(x, 'numbers', 2); arr(x, 'units', 1).forEach((u) => UNITS.includes(u) || bad(`unit ${u}`)); ['merger', 'lbo', 'ipo', 'debt', 'restructuring', 'crisis'].includes(x.kind) || bad('kind'); points(arr(x.tell, 'points', 2, 8)); selfTest(x.tell); arr(x, 'questions', 2).forEach(step); sources(x); }); }
function timeline(t) { t.forEach((x) => { where = `timeline ${x.year}`; str(x, 'title', 'text'); fin(x, 'year'); sources(x); }); }
function sim(s) {
  where = `sim ${s.id}`; str(s, 'title', 'role', 'intro'); s.nodes?.[s.start] || bad('start node'); const m = new Set(arr(s, 'meters', 1, 3).map((x) => x.id)), seen = new Set(), q = [s.start];
  while (q.length) { const k = q.pop(); if (k === 'end' || seen.has(k)) continue; seen.add(k); const n = s.nodes[k]; where = `sim ${s.id} ${k}`; if (!n) { bad('missing node'); continue; } str(n, 'title', 'text'); if (n.exhibit) visual(n.exhibit); if (n.ask) step(n.ask); (n.tasks || []).forEach(step); if (s.kind === 'job') { arr(n, 'tasks', 2, 5); arr(n, 'from', 2, 2); } arr(n, 'choices', 1, 5).forEach((c) => { str(c, 'label', 'result', 'next'); Object.keys(c.effects || {}).forEach((e) => m.has(e) || bad(`meter ${e}`)); q.push(c.next); }); }
  where = `sim ${s.id}`; Object.keys(s.nodes).forEach((k) => seen.has(k) || bad(`unreachable node ${k}`)); str(s.ending, 'text', 'lesson', 'history'); if (s.kind === 'job') { str(s, 'skill', 'toy'); fin(s, 'fee'); } else sources(s.ending);
}
const files = process.argv.length > 2 ? process.argv.slice(2) : [...UNITS.map((u) => join(C, 'units', `${u}.json`)), join(C, 'deals.json'), join(C, 'timeline.json'), ...(existsSync(join(C, 'sims')) ? readdirSync(join(C, 'sims')).filter((f) => f !== 'index.json').map((f) => join(C, 'sims', f)) : [])];
for (const f of files) { where = basename(f); try { const d = JSON.parse(readFileSync(f, 'utf8')); basename(f) === 'deals.json' ? deals(d) : basename(f) === 'timeline.json' ? timeline(d) : dirname(f).endsWith('sims') ? sim(d) : unit(d); } catch (e) { bad(e.message); } }
if (errs.length) { console.error(errs.join('\n')); console.error(`\n${errs.length} problems`); process.exit(1); }
console.log(`Content OK: ${files.length} files, ${ids.size} unique ids`);
