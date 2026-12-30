// Spaced repetition, loosely SM-2, with the learner's confidence built in.
// Card: {due: epoch ms, ivl: days, ease, reps: correct in a row, lapses}.

const DAY = 86400000, MIN = 60000;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const MAX_INTERVAL = 180;

/** Local midnight `days` calendar days after `now`, so "tomorrow" means tomorrow morning, not 24 hours. */
const dayStart = (now, days) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + Math.round(days)); return d.getTime(); };

// How hard a miss lands. Being sure and wrong is the misconception worth fixing first.
const MISS = {
  sure: { ease: -0.3, ivl: 0, due: (now) => now + 10 * MIN },
  think: { ease: -0.2, ivl: 0.5, due: (now) => now + 4 * 60 * MIN },
  guess: { ease: -0.1, ivl: 1, due: (now) => Math.max(dayStart(now, 1), now + 8 * 60 * MIN) },
};
const HIT = { sure: { first: 3, grow: 1, ease: 0.05 }, think: { first: 2, grow: 0.8, ease: 0 }, guess: { first: 1, grow: 0.5, ease: -0.1 } };

/**
 * @param {object|undefined} card @param {{correct:boolean, confidence?:'sure'|'think'|'guess'}} result @param {number|Date} [now]
 * @returns {{due:number, ivl:number, ease:number, reps:number, lapses:number}} a new card
 */
export function schedule(card, { correct, confidence }, now = Date.now()) {
  now = Number(now);
  const c = { ivl: 0, ease: 2.3, reps: 0, lapses: 0, ...card };
  const conf = MISS[confidence] ? confidence : 'think';
  if (!correct) {
    const m = MISS[conf];
    return { due: m.due(now), ivl: m.ivl, ease: clamp(c.ease + m.ease, 1.3, 2.8), reps: 0, lapses: c.lapses + 1 };
  }
  const h = HIT[conf], ease = clamp(c.ease + h.ease, 1.3, 2.8);
  if (c.reps === 0) {
    const ivl = c.lapses ? clamp(c.ivl * 2, 1, h.first) : h.first;
    return { due: dayStart(now, ivl), ivl, ease, reps: 1, lapses: c.lapses };
  }
  // Reviewing early earns credit only for the time that actually passed, so cramming cannot push an item months out.
  const elapsed = clamp((now - (c.due - c.ivl * DAY)) / DAY, 0, c.ivl * 2);
  if (now < c.due && elapsed < 1) return { due: c.due, ivl: c.ivl, ease: c.ease, reps: c.reps, lapses: c.lapses };
  const grown = Math.round(Math.max(now < c.due ? elapsed : Math.max(c.ivl, elapsed), 1) * ease * h.grow);
  const ivl = clamp(conf === 'guess' ? Math.max(1, grown) : Math.max(c.ivl + (now >= c.due ? 1 : 0), grown), 1, MAX_INTERVAL);
  return { due: dayStart(now, ivl), ivl, ease, reps: c.reps + 1, lapses: c.lapses };
}

/** Ids due now, with the most-missed first and then the most overdue. */
export const dueIds = (state, now = Date.now()) => Object.entries(state.srs || {}).filter(([, c]) => c.due <= Number(now))
  .sort((a, b) => b[1].lapses - a[1].lapses || a[1].due - b[1].due).map(([id]) => id);
