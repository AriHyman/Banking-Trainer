// Guided spreadsheets. A build is {cells: given inputs, steps:[{at:'B5', f:'=B3*(1+B4)', fill:'C5:F5', ...} | {ex: Step} | {say: ReciteItem}]}.
import { calc, shift, parseLiteral, colIndex, addr } from './sheet.js';

const parts = (ref) => { const m = /^([A-Z]+)(\d+)$/.exec(ref); return [colIndex(m[1]), +m[2]]; };
/** 'C5:F5' -> ['C5','D5','E5','F5'] */
export const span = (r) => { if (!r) return []; const [a, b = a] = r.split(':').map(parts), out = []; for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) out.push(addr(x, y)); return out; };
/** Copy one cell's formula over a range, shifting its references. */
export const fillFrom = (cells, from, range) => { const [c, r] = parts(from), out = { ...cells }; for (const to of span(range)) { const [x, y] = parts(to); out[to] = shift(cells[from], x - c, y - r); } return out; };
/** The sheet after steps 0..n-1 are done correctly. */
export function solved(build, n = build.steps.length) {
  let cells = { ...build.cells };
  for (const s of build.steps.slice(0, n)) if (s.at) { cells = { ...cells, [s.at]: s.f }; if (s.fill) cells = fillFrom(cells, s.at, s.fill); }
  return cells;
}
/** Nudge every typed number, each by a different amount, to see whether a formula follows its inputs. */
const nudge = (cells, k) => Object.fromEntries(Object.entries(cells).map(([ref, raw], i) => {
  const n = String(raw).startsWith('=') ? null : parseLiteral(raw);
  return [ref, n === null || (Number.isInteger(n) && n > 0 && n < 11 && !/[%x$]/.test(raw)) ? raw : String(n * (1 + (((i * 7 + k * 5) % 11) + 1) / 90))]; // small whole numbers are years and counts
}));
const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) : typeof a === typeof b && !a?.error && !b?.error && a === b);

/** Is the learner's formula right? -> {ok, why?: 'empty'|'error'|'value'|'typed'|'fixed', got} */
export function check(build, i, raw) {
  const s = build.steps[i], before = solved(build, i), mine = String(raw ?? '').trim();
  if (!mine) return { ok: false, why: 'empty' };
  const got = calc({ ...before, [s.at]: mine })(s.at), want = calc({ ...before, [s.at]: s.f })(s.at);
  if (got?.error) return { ok: false, why: 'error', got };
  if (!same(got, want)) return { ok: false, why: 'value', got };
  if (!String(s.f).startsWith('=')) return { ok: true, got };
  if (!mine.startsWith('=') || !/[A-Z]\$?\d/i.test(mine)) return { ok: false, why: 'typed', got };
  for (const k of [1, 2, 3]) { const c = nudge(before, k); if (!same(calc({ ...c, [s.at]: mine })(s.at), calc({ ...c, [s.at]: s.f })(s.at))) return { ok: false, why: 'fixed', got }; }
  if (s.fill) for (const to of span(s.fill)) if (!same(calc(fillFrom({ ...before, [s.at]: mine }, s.at, s.fill))(to), calc(fillFrom({ ...before, [s.at]: s.f }, s.at, s.fill))(to))) return { ok: false, why: 'copy', got };
  return { ok: true, got };
}

/** The cells a learner must fill on a blank sheet, in build order: [{ref, step}]. Copied cells belong to the step they came from. */
export const targets = (build) => { const seen = new Set(), out = []; build.steps.forEach((s, step) => { for (const ref of s.at ? [s.at, ...span(s.fill)] : []) if (!seen.has(ref)) { seen.add(ref); out.push({ ref, step }); } }); return out; };
/**
 * Mark a sheet built with no guidance. Each cell is judged on a sheet where the others are right,
 * so one early slip does not turn everything after it wrong. -> [{ref, step, state:'empty'|'right'|'wrong', why?}]
 */
export function mark(build, cells) {
  const full = solved(build), sets = [full, ...[1, 2, 3].map((k) => nudge(full, k))], wants = sets.map((c) => calc(c));
  return targets(build).map((t) => {
    const mine = String(cells[t.ref] ?? '').trim(), no = (why) => ({ ...t, state: 'wrong', why });
    if (!mine) return { ...t, state: 'empty' };
    const got = calc({ ...full, [t.ref]: mine })(t.ref);
    if (got?.error) return no('error');
    if (!same(got, wants[0](t.ref))) return no('value');
    if (!mine.startsWith('=') || !/[A-Z]\$?\d/i.test(mine)) return no('typed');
    return sets.slice(1).every((c, k) => same(calc({ ...c, [t.ref]: mine })(t.ref), wants[k + 1](t.ref))) ? { ...t, state: 'right' } : no('fixed');
  });
}
