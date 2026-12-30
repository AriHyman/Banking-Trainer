// Unit helpers shared by screens: colors, progress counts, what to do next.
import { UNIT_ORDER } from '../core/content.js';
import { dueIds } from '../core/srs.js';

// The site's bright fills, cycled so neighbours always differ. Fills only.
const FILLS = ['var(--fern)', 'var(--bay)', 'var(--sun)', 'var(--bloom)', 'var(--ember)'];
export const unitColor = (id) => FILLS[Math.max(0, UNIT_ORDER.indexOf(id)) % FILLS.length];
export const unitStyle = (id) => `--unit:${unitColor(id)}`;
export const seedOf = (id) => UNIT_ORDER.indexOf(id) * 1.7 + 0.6;

/** Lessons that count. Optional background is left out of progress. */
export const mainLessons = (u) => u.lessons.filter((l) => !l.optional);
export const lessonsDone = (state, u) => mainLessons(u).filter((l) => state.lessons[l.id]?.done).length;
export const recitedCount = (state, u) => u.recite.filter((r) => (state.recite[r.id]?.level || 0) >= 4).length;
export const nextLesson = (state, units) => {
  for (const unit of units) for (const lesson of mainLessons(unit)) if (!state.lessons[lesson.id]?.done) return { unit, lesson };
  return null;
};
export const findLesson = (units, id) => {
  for (const unit of units) { const i = unit.lessons.findIndex((l) => l.id === id); if (i >= 0) return { unit, lesson: unit.lessons[i], next: unit.lessons.slice(i + 1).find((l) => !l.optional) || null }; }
  return null;
};
export const lessonMinutes = (l) => Math.max(2, Math.round(l.steps.length * 0.5));

const DAY = 864e5;
/** Recitals worth doing now: started but not finished, or finished long enough ago to fade. */
export const reciteDue = (state, units, now = Date.now()) => units.flatMap((u) => u.recite.filter((r) => {
  const c = state.recite[r.id];
  return c?.level && now - c.last > (c.level >= 4 ? 14 : 0.75) * DAY;
}).map((r) => ({ ...r, unitId: u.id })));
/** Questions due. Pass units to skip ones whose lesson has since been rewritten. */
export const dueCount = (state, units = []) => {
  const known = new Set(units.flatMap((u) => u.lessons.flatMap((l) => l.steps.map((s) => s.id))));
  const own = units.map((u) => new RegExp(`^${u.id}-n?\\d+-`));
  return dueIds(state).filter((id) => known.has(id) || !own.some((r) => r.test(id))).length;
};
