import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'America/Los_Angeles'; // far from UTC, with clock changes, to catch date bugs
const S = await import('../js/core/store.js');
const { schedule, dueIds, MAX_INTERVAL } = await import('../js/core/srs.js');
const P = await import('../js/core/progress.js');
const { lessonSession, reviewSession, checkpointSession, interviewSession, advance, indexSteps } = await import('../js/core/session.js');
beforeEach(() => { delete globalThis.localStorage; S.resetState(); });
const MIN = 60000, DAY = 86400000, NOON = new Date(2026, 2, 3, 12).getTime();

test('store works in memory, in place or by return value', () => {
  S.update((s) => { s.xp = 5; }); S.update((s) => s.xp += 5); S.update((s) => ({ ...s, goal: 80 })); S.update((s) => s.lessons['core-1'] = { done: true, best: 1, at: 1 });
  assert.equal(S.getState().xp, 10); assert.equal(S.getState().goal, 80); assert.ok(S.getState().lessons['core-1'].done);
  assert.equal(S.isPersistent(), false);
  const before = S.getState();
  assert.throws(() => S.update((s) => { s.xp = 99; throw new Error('x'); })); assert.equal(S.getState(), before);
  let n = 0; const off = S.subscribe(() => n++); S.update((s) => { s.xp++; }); off(); S.update((s) => { s.xp++; }); assert.equal(n, 1);
});
test('store survives storage that throws or holds rubbish', async () => {
  const boom = () => { throw new Error('blocked'); };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: boom });
  S.update((s) => { s.xp = 3; }); assert.equal(S.getState().xp, 3); assert.equal(S.isPersistent(), false);
  delete globalThis.localStorage;
  globalThis.localStorage = { getItem: boom, setItem: boom };
  const a = await import('../js/core/store.js?throws'); a.update((s) => { s.xp = 4; }); assert.equal(a.getState().xp, 4);
  const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  for (const junk of ['{bad', 'null', '[]', '"x"', '{"xp":"9","days":5,"srs":[1],"calib":null}']) { mem[S.KEY] = junk; const b = await import(`../js/core/store.js?junk=${encodeURIComponent(junk)}`); assert.deepEqual(b.getState(), S.emptyState()); }
  S.update((s) => { s.xp = 42; }); const c = await import('../js/core/store.js?reload'); assert.equal(c.getState().xp, 42); assert.equal(S.isPersistent(), true);
});
test('export then import round-trips', () => {
  P.recordAnswer({ t: 'mcq', id: 'core-1-e1' }, { correct: false, confidence: 'sure' }, { now: NOON }); P.setReciteLevel('core-r1', 3, NOON); P.completeLesson('core-1', 0.8, NOON);
  S.update((s) => { s.deals.x = true; s.sims.y = { best: 70 }; s.games.g = { best: 1.5, log: [1, 2] }; s.prefs.sound = false; });
  const text = S.exportState(), was = S.getState(); S.resetState(); assert.equal(S.getState().xp, 0);
  assert.deepEqual(S.importState(text), { ok: true }); assert.deepEqual(S.getState(), was);
});
test('import refuses bad files and leaves progress alone', () => {
  S.update((s) => { s.xp = 7; });
  for (const bad of ['', '{', 'null', '[]', '5', '{}', '{"v":2,"xp":1,"lessons":{},"srs":{}}', '{"v":1,"xp":"1","lessons":{},"srs":{}}', null, undefined, 'x'.repeat(5_000_001)]) { const r = S.importState(bad); assert.equal(r.ok, false); assert.ok(r.error); }
  assert.equal(S.getState().xp, 7);
});
test('import cleans hostile values', () => {
  const r = S.importState(`{"v":1,"xp":1e999,"goal":-5,"evil":1,"days":{"2026-13-40":5,"2026-02-30":5,"2026-02-28":50,"x":9,"2026-03-01":"7"},
    "lessons":{"__proto__":{"done":true},"constructor":{"done":true},"<img>":{"done":true},"core-1":{"done":"yes","best":99,"at":-1},"core-2":null},
    "srs":{"a":{"due":"x"},"b":{"due":5,"ivl":1e9,"ease":-4,"reps":2.6,"lapses":-1},"c":[1]},"recite":{"r":{"level":77}},"calib":{"sure":[2,9],"think":"no"},
    "deals":{"d":"yes","e":true},"sims":{"s":{"best":"9","__proto__":{"polluted":1}}},"games":{"g":{"a":{"b":{"c":{"d":{"e":1}}}}}},"prefs":{"p":"${'z'.repeat(5000)}"}}`);
  assert.deepEqual(r, { ok: true });
  const s = S.getState();
  assert.equal(s.xp, 0); assert.equal(s.goal, 10); assert.equal(s.evil, undefined); assert.deepEqual(s.days, { '2026-02-28': 50 });
  assert.deepEqual(s.lessons, { 'core-1': { done: false, best: 1, at: 0 } }); assert.deepEqual(s.srs, { b: { due: 5, ivl: 180, ease: 1.3, reps: 3, lapses: 0 } });
  assert.equal(s.recite.r.level, 4); assert.deepEqual(s.calib, { sure: [2, 2], think: [0, 0], guess: [0, 0] }); assert.deepEqual(s.deals, { e: true });
  assert.equal({}.polluted, undefined); assert.equal({}.done, undefined); assert.equal(s.prefs.p.length, 2000);
});

test('confident misses come back soonest and cost the most', () => {
  const old = { due: NOON, ivl: 20, ease: 2.3, reps: 4, lapses: 0 };
  const [sure, think, guess] = ['sure', 'think', 'guess'].map((confidence) => schedule(old, { correct: false, confidence }, NOON));
  assert.ok(sure.due < think.due && think.due < guess.due); assert.equal(sure.due, NOON + 10 * MIN);
  assert.ok(sure.ease < think.ease && think.ease < guess.ease); assert.ok(sure.ivl < think.ivl && think.ivl < guess.ivl);
  for (const c of [sure, think, guess]) { assert.equal(c.reps, 0); assert.equal(c.lapses, 1); }
  const back = schedule(sure, { correct: true, confidence: 'sure' }, NOON + 5 * MIN); assert.equal(back.ivl, 1); assert.ok(back.due > NOON);
});
test('confidence stretches correct intervals, and they grow', () => {
  const first = ['sure', 'think', 'guess'].map((confidence) => schedule(undefined, { correct: true, confidence }, NOON).ivl);
  assert.deepEqual(first, [3, 2, 1]);
  let c, now = NOON, prev = 0;
  for (let i = 0; i < 12; i++) { c = schedule(c, { correct: true, confidence: 'think' }, now); assert.ok(c.ivl > prev || c.ivl === MAX_INTERVAL); assert.ok(c.due > now); prev = c.ivl; now = c.due; }
  assert.equal(c.ivl, MAX_INTERVAL);
  assert.equal(new Date(c.due).getHours(), 0); // due at local midnight, whatever the season
});
test('cramming the same day does not inflate an interval', () => {
  const a = schedule(undefined, { correct: true, confidence: 'sure' }, NOON);
  let b = a; for (let i = 0; i < 10; i++) b = schedule(b, { correct: true, confidence: 'sure' }, NOON + i * MIN);
  assert.deepEqual(b, a);
  assert.deepEqual(a, schedule(undefined, { correct: true, confidence: 'sure' }, NOON)); // inputs are not mutated
});
test('dueIds', () => { const c = (due, lapses) => ({ due, lapses }); assert.deepEqual(dueIds({ srs: { a: c(5, 0), b: c(3, 0), c: c(9, 2), d: c(11, 5) } }, 10), ['c', 'b', 'a']); });

test('streak uses local dates and survives clock changes', () => {
  assert.equal(P.dayKey(new Date(2026, 2, 3, 23, 30)), '2026-03-03'); // already the 4th in UTC
  const days = {}; for (let d = 1; d <= 12; d++) days[`2026-03-${String(d).padStart(2, '0')}`] = 10; // clocks change on the 8th
  assert.equal(P.streak({ days }, new Date(2026, 2, 12, 0, 10)), 12); assert.equal(P.streak({ days }, new Date(2026, 2, 12, 23, 50)), 12);
  assert.equal(P.streak({ days }, '2026-03-13'), 12); // today still to do
  assert.equal(P.streak({ days }, '2026-03-14'), 0);
  assert.equal(P.streak({ days: { '2025-12-31': 1, '2026-01-01': 1, '2026-01-02': 0 } }, '2026-01-01'), 2); assert.equal(P.streak({}, new Date()), 0);
});
test('xp, calibration and mastery', () => {
  P.addXp(10, new Date(2026, 2, 3, 23, 59)); P.addXp(5, new Date(2026, 2, 4, 0, 1)); P.addXp(-50); P.addXp(NaN);
  assert.equal(S.getState().xp, 15); assert.deepEqual(S.getState().days, { '2026-03-03': 10, '2026-03-04': 5 });
  const st = { t: 'mcq', id: 'q' };
  P.recordAnswer(st, { correct: true, confidence: 'sure' }); P.recordAnswer(st, { correct: false, confidence: 'sure' }, { retry: true }); P.recordAnswer({ t: 'predict', id: 'p' }, { correct: false, confidence: 'think' }); P.recordAnswer({ t: 'num', id: 'sim' }, { correct: true, confidence: 'guess' }, { review: false });
  assert.deepEqual(S.getState().calib, { sure: [1, 1], think: [0, 0], guess: [1, 1] }); assert.deepEqual(Object.keys(S.getState().srs), ['q']);
  const u = { lessons: [{ id: 'a' }, { id: 'b' }], recite: [{ id: 'r' }] };
  assert.equal(P.mastery(S.emptyState(), u), 0); assert.ok(Math.abs(P.mastery({ lessons: { a: { done: true } }, recite: { r: { level: 2 } } }, u) - 0.5) < 1e-9);
  assert.equal(P.mastery({ lessons: { a: { done: true }, b: { done: true } }, recite: { r: { level: 4 } } }, u), 1); assert.equal(P.unlocked(), true);
});

const q = (id) => ({ t: 'mcq', id, q: id, choices: ['a', 'b'], answer: 0, why: '.' });
const unit = (id) => ({ id, title: id, lessons: [1, 2, 3].map((l) => ({ id: `${id}-${l}`, title: 'L', steps: [{ t: 'teach', title: 'T', body: 'B' }, q(`${id}-${l}-e1`), { t: 'predict', id: `${id}-${l}-p`, q: '' }, q(`${id}-${l}-e2`), { t: 'gen', id: `${id}-${l}-g`, gen: 'pv' }] })),
  recite: [1, 2, 3, 4].map((r) => ({ id: `${id}-r${r}`, level: r % 2 ? 'basic' : 'advanced', q: '' })) });
const units = ['core', 'ev', 'dcf'].map(unit);
const hit = { correct: true, confidence: 'think' }, miss = { correct: false, confidence: 'sure' };

test('missed exercises go to the back, with a limit', () => {
  let s = lessonSession(units[0].lessons[0]); const start = s;
  assert.equal(s.steps[5].t, 'num'); assert.equal(s.steps[5].id, 'core-1-g');
  assert.equal(s.steps[1].t, 'worked'); s = advance(s); s = advance(s); s = advance(s, miss); assert.equal(s.steps.length, 7); assert.deepEqual([s.steps[6].id, s.steps[6].retry], ['core-1-e1', 1]);
  s = advance(s, { correct: false }); assert.equal(s.steps.length, 7); // predict never comes back
  s = advance(s, hit); s = advance(s, miss); assert.equal(s.steps[7].id, 'core-1-g'); assert.equal(s.steps[7].t, 'num'); assert.notEqual(s.steps[7].seed, s.steps[5].seed);
  s = advance(s, miss); assert.equal(s.steps[8].retry, 2); s = advance(s, hit); assert.equal(s.done, false); s = advance(s, miss);
  assert.ok(s.done); assert.equal(s.steps.length, 9); assert.ok(Math.abs(s.score - 1 / 3) < 1e-9); assert.equal(advance(s, hit), s);
  assert.equal(start.steps.length, 6); assert.equal(start.index, 0);
});
test('review mixes units, due items first', () => {
  const srs = Object.fromEntries(units.flatMap((u) => u.lessons.flatMap((l) => [[`${l.id}-e1`, { due: NOON - DAY, lapses: 0 }], [`${l.id}-e2`, { due: NOON + DAY, lapses: 0 }]])));
  srs['gen:wacc'] = { due: NOON - 1, lapses: 0 }; srs['gen:gone'] = srs['deleted-e1'] = { due: 1, lapses: 9 };
  const s = reviewSession({ srs }, units, 12, { now: NOON });
  assert.equal(s.dueCount, 10); assert.equal(s.steps.length, 12); assert.equal(new Set(s.steps.map((x) => x.id)).size, 12); assert.ok(s.steps.some((x) => x.id === 'gen:wacc' && x.t === 'num'));
  s.steps.slice(1, 6).forEach((x, i) => assert.notEqual(x.unitId, s.steps[i].unitId));
  assert.ok(reviewSession({ srs: {} }, units).done);
});
test('checkpoints and interviews are repeatable and in scope', () => {
  const c = checkpointSession(units[0], 6, 1); assert.deepEqual(c, checkpointSession(units[0], 6, 1)); assert.equal(c.steps.length, 6);
  assert.ok(c.steps.every((x) => ['mcq', 'num'].includes(x.t))); assert.equal(new Set(c.steps.map((x) => x.lessonId).filter(Boolean)).size, 3);
  const i = interviewSession(units, { count: 5, unitIds: ['ev', 'dcf'], level: 'basic' }, 3); assert.equal(i.steps.length, 4); assert.ok(i.steps.every((x) => x.t === 'recite' && x.level === 'basic' && x.unitId !== 'core'));
  assert.equal(advance(i, miss).steps.length, 4); assert.equal(interviewSession(units, { count: 7 }, 'z').steps.length, 7);
  assert.equal(indexSteps(units).get('ev-2-e1').lessonId, 'ev-2');
});

test('every lesson teaches before it asks', async () => {
  const { loadUnits } = await import('../js/core/content.js');
  const { lessonSession } = await import('../js/core/session.js');
  for (const u of await loadUnits()) for (const l of u.lessons) {
    const s = lessonSession(l).steps;
    const q = s.findIndex((x) => x.phase === 'practice');
    assert.ok(q >= 2, `${l.id} asks after only ${q} cards`);
    assert.equal(s.filter((x) => x.t === 'teach').length, l.steps.filter((x) => x.t === 'teach').length, l.id);
  }
});
