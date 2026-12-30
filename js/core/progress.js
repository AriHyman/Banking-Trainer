// XP, streaks, mastery, and the one-call recorders the UI uses after an answer.
import { update } from './store.js';
import { schedule } from './srs.js';

const pad = (n) => String(n).padStart(2, '0');
/** "YYYY-MM-DD" in the learner's own time zone. A string that is already a day passes through. */
export function dayKey(d = new Date()) {
  if (typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)) return d;
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
/** The day before a day key. Uses noon, so clock changes cannot skip or repeat a day. */
function dayBefore(key) { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1, 12)); }

const grant = (s, n, now) => { const k = dayKey(now); s.xp += n; s.days[k] = (s.days[k] || 0) + n; };
export function addXp(n, now = new Date()) {
  const amount = Math.max(0, Math.round(Number(n) || 0));
  return amount ? update((s) => { grant(s, amount, now); }) : undefined;
}
/** Days in a row with XP. Today not done yet does not break it. @param {object} state @param {Date|number|string} [today] */
export function streak(state, today = new Date()) {
  const days = state.days || {};
  let k = dayKey(today), n = 0;
  if (!(days[k] > 0)) k = dayBefore(k);
  while (days[k] > 0) { n++; k = dayBefore(k); }
  return n;
}
/** 0..1. Finishing lessons is worth 60%, being able to recite the answers 40%. @param {object} unit a loaded unit */
export function mastery(state, unit) {
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const l = avg((unit?.lessons || []).filter((x) => !x.optional).map((x) => (state.lessons?.[x.id]?.done ? 1 : 0)));
  const r = avg((unit?.recite || []).map((x) => Math.min(4, state.recite?.[x.id]?.level || 0) / 4));
  if (l === null) return r ?? 0;
  if (unit.mode === 'understand') return l; // reciting is separate interview prep
  return r === null ? l : 0.6 * l + 0.4 * r;
}
/** Everything is open. There are no gates. */
export const unlocked = () => true;

/** XP for one exercise. Effort counts; honest confidence pays a little extra. */
export const xpFor = ({ correct, confidence }) => (correct ? (confidence === 'sure' ? 12 : 10) : 2);
/**
 * Save one graded answer: review schedule, calibration and XP. Pass `retry` for a requeued step (no calibration, less XP).
 * Predict and lab steps earn XP only. Pass `review: false` for questions review cannot find again, such as those inside simulations.
 */
export function recordAnswer(step, { correct, confidence }, { now = new Date(), retry = false, review = true } = {}) {
  return update((s) => {
    const graded = !['predict', 'explain', 'lab', 'teach', 'event'].includes(step.t);
    if (graded && review && step.id) s.srs[step.id] = schedule(s.srs[step.id], { correct, confidence }, now);
    if (graded && !retry && s.calib[confidence]) { s.calib[confidence][0]++; if (correct) s.calib[confidence][1]++; }
    grant(s, graded ? (retry ? (correct ? 5 : 1) : xpFor({ correct, confidence })) : 5, now);
  });
}
/** @param {string} id @param {number} score 0..1, first tries only */
export function completeLesson(id, score, now = new Date()) {
  return update((s) => {
    const old = s.lessons[id];
    s.lessons[id] = { done: true, best: Math.max(old?.best || 0, score || 0), at: Number(now) };
    grant(s, old?.done ? 5 : 20, now);
  });
}
/** Recital level reached: 0 none, 1 read, 2 key words blanked, 3 first letters, 4 blank page. Drops when a recital fails. */
export function setReciteLevel(id, level, now = new Date()) {
  return update((s) => {
    const up = level > (s.recite[id]?.level || 0);
    s.recite[id] = { level: Math.min(4, Math.max(0, Math.round(level))), last: Number(now) };
    grant(s, up ? 15 : 5, now);
  });
}
