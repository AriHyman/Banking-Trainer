// Practice sessions. A session is a plain immutable object, so it drops straight into useState:
//   const [ses, setSes] = useState(() => lessonSession(lesson));
//   const step = ses.steps[ses.index];                       // undefined once ses.done
//   onDone=${(r) => setSes(advance(ses, r))}                  // r = {correct, confidence} or nothing for teach steps
// Shape: {kind, title, steps, index, results:[{id,correct,confidence,retry}], done, score, ...meta}
// `gen` steps are already resolved to `num` steps (keeping the content id, with the generator id in `gen`).
import { makeGen } from './generators.js';
import { dueIds } from './srs.js';
import { makeRng, shuffle } from './rng.js';

const PASSIVE = new Set(['teach', 'worked', 'event', 'lab', 'predict', 'explain']); // never scored, never requeued
export const isGraded = (step) => !PASSIVE.has(step?.t);
const MAX_RETRIES = 2;
const freshSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Turn a `gen` step into a concrete numeric step. Other steps pass through. */
export const resolveStep = (step, seed = freshSeed()) => {
  if (step.t !== 'gen') return step;
  const made = makeGen(step.gen, seed);
  return { ...made, id: step.id || made.id, ...(step.unitId && { unitId: step.unitId }) };
};

const build = (kind, title, steps, meta = {}) => ({ kind, title, index: 0, results: [], done: steps.length === 0, score: 0, requeue: true, ...meta, planned: steps.length, steps });

/**
 * Record the result of the current step and move on. A missed exercise goes to the back of the queue with `retry: n`
 * (numbers change if it came from a generator). After two failed retries it is left for spaced review.
 */
export function advance(session, result) {
  const step = session.steps[session.index];
  if (!step) return session;
  let { steps, results } = session;
  if (isGraded(step) && result) {
    const correct = result.correct === true, retry = step.retry || 0;
    results = [...results, { id: step.id, correct, confidence: result.confidence, retry }];
    if (!correct && session.requeue && retry < MAX_RETRIES) {
      const again = step.gen ? { ...makeGen(step.gen, freshSeed()), id: step.id, ...(step.unitId && { unitId: step.unitId }) } : step;
      steps = [...steps, { ...again, retry: retry + 1 }];
    }
  }
  const first = results.filter((r) => !r.retry), index = session.index + 1;
  return { ...session, steps, results, index, done: index >= steps.length, score: first.length ? first.filter((r) => r.correct).length / first.length : 1 };
}
/** 0..1 for the progress bar. */
export const sessionProgress = (s) => (s.steps.length ? s.index / s.steps.length : 1);

/** Map id -> step, tagged with `unitId` and `lessonId`. Pass deals to include their questions. */
export function indexSteps(units, deals = []) {
  const map = new Map();
  for (const u of units) for (const l of u.lessons || []) for (const s of l.steps) if (s.id) map.set(s.id, { ...s, unitId: u.id, lessonId: l.id });
  for (const d of deals) for (const s of d.questions || []) if (s.id) map.set(s.id, { ...s, unitId: d.units?.[0], dealId: d.id });
  return map;
}

/** Take turns between groups, so units mix instead of clumping. */
function interleave(groups) {
  const out = [], q = groups.filter((g) => g.length).map((g) => [...g]);
  while (q.some((g) => g.length)) for (const g of q) if (g.length) out.push(g.shift());
  return out;
}
const groupBy = (list, key) => [...list.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) || []), x]), new Map()).values()];

const MAX_CARDS = 5; // a lesson with more teaching than this is split into two parts

/** One solved problem to watch before practicing: a drill with other numbers, or else the lesson's first number question. */
function workedExample(steps) {
  const g = steps.find((s) => s.t === 'gen');
  if (g) { const m = makeGen(g.gen, freshSeed()); return { step: { t: 'worked', q: m.q, steps: m.steps, answer: m.answer, unit: m.unit, why: m.why } }; }
  const nums = steps.filter((s) => s.t === 'num' && s.steps?.length > 1);
  if (nums.length < 2 || nums.length > 5) return null; // long runs of number questions build one model, so leave them whole
  const { q, steps: lines, answer, unit, why } = nums[0];
  return { step: { t: 'worked', q, steps: lines, answer, unit, why }, used: nums[0] };
}

/** Teaching first, then practice. Order inside each group is kept, so nothing is asked before the card it depends on. */
export function lessonParts(lesson) {
  const cards = lesson.steps.flatMap((s, i) => (s.t === 'teach' ? [i] : []));
  const cut = cards.length > MAX_CARDS ? cards[Math.ceil(cards.length / 2)] : lesson.steps.length;
  return [lesson.steps.slice(0, cut), lesson.steps.slice(cut)].filter((p) => p.length).map((p) => {
    const learn = p.filter((s) => s.t === 'teach'), practice = p.filter((s) => s.t !== 'teach');
    const ex = workedExample(practice);
    return { learn: ex ? [...learn, ex.step] : learn, practice: practice.filter((s) => s !== ex?.used) };
  });
}
export function lessonSession(lesson) {
  if (lesson.story) { // a written story keeps its own order; each step names its stage
    return build('lesson', lesson.title, lesson.steps.map((s) => ({ ...resolveStep(s), stage: s.stage, phase: s.t === 'teach' ? 'learn' : 'practice', part: 0 })), { lessonId: lesson.id, parts: 1 });
  }
  const parts = lessonParts(lesson);
  const steps = parts.flatMap(({ learn, practice }, i) => [
    ...learn.map((s, n) => ({ ...s, phase: 'learn', part: i, card: n + 1, cards: learn.length })),
    ...practice.map((s) => ({ ...resolveStep(s), phase: 'practice', part: i }))]);
  return build('lesson', lesson.title, steps, { lessonId: lesson.id, parts: parts.length });
}

/**
 * Due items from every unit, mixed. If fewer than n are due, tops up with seen items that are due soonest.
 * `dueCount` on the result says how many were really due.
 */
export function reviewSession(state, units, n = 15, { deals = [], now = Date.now() } = {}) {
  const index = indexSteps(units, deals);
  const find = (id) => index.get(id) || (id.startsWith('gen:') ? { t: 'gen', id, gen: id.slice(4) } : null);
  const usable = (ids) => ids.flatMap((id) => { const s = find(id); if (!s || !isGraded(s)) return []; try { return [resolveStep(s)]; } catch { return []; } });
  const due = dueIds(state, now), dueSet = new Set(due);
  const dueSteps = usable(due);
  const picked = dueSteps.slice(0, n);
  if (picked.length < n) picked.push(...usable(Object.entries(state.srs || {}).filter(([id]) => !dueSet.has(id)).sort((a, b) => a[1].due - b[1].due).map(([id]) => id)).slice(0, n - picked.length));
  return build('review', 'Mixed review', interleave(groupBy(picked, (s) => s.unitId || 'drill')), { dueCount: dueSteps.length });
}

/** A test across all of a unit's lessons. */
export function checkpointSession(unit, n = 16, seed = freshSeed()) {
  const rng = makeRng(seed);
  const pools = shuffle(unit.lessons.filter((l) => !l.optional), rng).map((l) => shuffle(l.steps.filter(isGraded).map((s) => ({ ...s, unitId: unit.id, lessonId: l.id })), rng));
  return build('checkpoint', `${unit.title}: checkpoint`, interleave(pools).slice(0, n).map((s, i) => resolveStep(s, `${seed}:${i}`)), { unitId: unit.id, seed });
}

/**
 * A mock interview. Steps are recite items with `t: 'recite'` and `unitId` added; nothing is requeued.
 * @param {object[]} units @param {{count?:number, unitIds?:string[], level?:'basic'|'advanced'|'mixed'}} [opts]
 */
export function interviewSession(units, { count = 8, unitIds, level } = {}, seed = freshSeed()) {
  const rng = makeRng(seed);
  const pools = shuffle(units.filter((u) => !unitIds?.length || unitIds.includes(u.id)), rng)
    .map((u) => shuffle((u.recite || []).filter((r) => !['basic', 'advanced'].includes(level) || r.level === level).map((r) => ({ ...r, t: 'recite', unitId: u.id })), rng));
  const steps = interleave(pools).slice(0, count);
  steps.sort((a, b) => (a.level === 'advanced') - (b.level === 'advanced')); // warm up, then push
  return build('interview', 'Mock interview', steps, { requeue: false, seed });
}
