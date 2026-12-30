// The trail: what each unit holds besides lessons, and the banker's career built from it. Pure functions of saved state.
import { mainLessons } from '../ui/units.js';

export const LAB_OF = { core: 'time-value', accounting: 'three-statement', ev: 'ev-bridge', valuation: 'football-field', dcf: 'dcf', merger: 'accretion', lbo: 'lbo', markets: 'bond' };
export const GAME_OF = { lbo: 'bidding-war', markets: 'bookbuild' };
export const HISTORY_OF = { accounting: 'svb', evadvanced: 'bear', merger: 'aol', lbo: 'hilton', markets: 'ipo', sellside: 'rjr' };
export const jobId = (unitId) => `job-${unitId}`;

/** Everything on a unit's path, in order. `done` comes from saved state. kind: lesson|lab|model|game|history|project|job */
export function unitPath(state, u, { builds = [], sims = [] } = {}) {
  const lessons = mainLessons(u).map((l) => ({ kind: 'lesson', id: l.id, lesson: l, title: l.title, href: `#/lesson/${l.id}`, done: !!state.lessons[l.id]?.done }));
  const sim = (id) => sims.find((s) => s.id === id), own = builds.filter((b) => b.unit === u.id && b.kind !== 'capstone');
  const build = (b) => ({ kind: b.kind, id: b.id, title: b.title, blurb: b.blurb, minutes: b.minutes, href: `#/build/${b.id}`, done: !!state.prefs.builds?.[b.id]?.done });
  const simStop = (s, kind) => s && { kind, id: s.id, title: s.title, blurb: s.blurb, minutes: s.minutes, href: `#/sims/${s.id}`, done: !!state.sims[s.id] };
  const lab = LAB_OF[u.id], game = GAME_OF[u.id], half = Math.ceil(lessons.length / 2);
  return [
    ...lessons.slice(0, half),
    lab && { kind: 'lab', id: lab, title: { 'time-value': 'Money over time', 'three-statement': 'Three statement ripple', 'ev-bridge': 'Equity to enterprise value', dcf: 'DCF workbench', 'football-field': 'Football field', accretion: 'Accretion and dilution', lbo: 'LBO returns', bond: 'Bond price and yield' }[lab], blurb: 'Move one input and watch the whole model answer.', href: `#/labs/${lab}`, done: state.prefs.labs?.[lab]?.length > 0 },
    ...lessons.slice(half),
    ...own.filter((b) => b.kind === 'model').map(build),
    game && { kind: 'game', id: game, title: { 'bidding-war': 'Bidding war', bookbuild: 'Build the book' }[game], blurb: game === 'bookbuild' ? 'Price three IPOs and choose who gets shares.' : 'Five auctions against three rival funds.', href: `#/games/${game}`, done: !!state.games[game] },
    simStop(sim(HISTORY_OF[u.id]), 'history'),
    ...own.filter((b) => b.kind === 'project').map(build),
    simStop(sim(jobId(u.id)), 'job'),
  ].filter(Boolean);
}
export const KIND = { lesson: 'Lesson', lab: 'Lab', model: 'Model', game: 'Game', history: 'History sim', project: 'Project', job: 'Day on the desk' };

/** What to do next: the first unfinished lesson, or the day on the desk that closes a finished unit. */
export function nextStep(state, units, sims = []) {
  for (const unit of units) {
    const lesson = mainLessons(unit).find((l) => !state.lessons[l.id]?.done);
    if (lesson) return { unit, lesson };
    const job = sims.find((s) => s.id === jobId(unit.id));
    if (job && !state.sims[job.id]) return { unit, job };
  }
  return null;
}

// ---------- career
export const RANKS = [
  [0, 'Intern', 'You fetch numbers and learn why they matter.'],
  [100, 'Analyst', 'You build the pages everyone else presents.'],
  [240, 'Senior analyst', 'People send you their models to check.'],
  [420, 'Associate', 'You run the model and answer for it.'],
  [640, 'Vice president', 'You run the deal from day to day.'],
  [860, 'Director', 'Clients call you before they call your boss.'],
  [1080, 'Managing director', 'You bring in the business.'],
];
/** Up to 100 points a unit: 30 for lessons, 20 for its models and project, 50 for the day on the desk. */
export function unitPoints(state, u, { builds = [], sims = [] } = {}) {
  const main = mainLessons(u), own = builds.filter((b) => b.unit === u.id && b.kind !== 'capstone');
  const share = (a, ok) => (a.length ? a.filter(ok).length / a.length : 0);
  const lessons = 30 * share(main, (l) => state.lessons[l.id]?.done), built = 20 * share(own, (b) => state.prefs.builds?.[b.id]?.done);
  const job = sims.some((s) => s.id === jobId(u.id)) ? 0.5 * Math.min(100, state.sims[jobId(u.id)]?.best || 0) : 0;
  return { lessons, built, job, total: lessons + built + job };
}
export function career(state, units, extras) {
  const points = Math.round(units.reduce((a, u) => a + unitPoints(state, u, extras).total, 0));
  let level = 0; RANKS.forEach(([p], i) => { if (points >= p) level = i; });
  const next = RANKS[level + 1] || null;
  return { points, level, title: RANKS[level][1], line: RANKS[level][2], next: next && { title: next[1], at: next[0], left: next[0] - points, share: (points - RANKS[level][0]) / (next[0] - RANKS[level][0]) } };
}
/** Banks rank juniors in three buckets each year. */
export const bucket = (score) => (score >= 80 ? 'Top bucket' : score >= 60 ? 'Middle bucket' : 'Bottom bucket');
/** Fee credited to you on a job, in $M: the full fee only for top work. */
export const feeFor = (sim, score) => Math.round((sim.fee || 0) * Math.min(1, score / 90) * 10) / 10;
