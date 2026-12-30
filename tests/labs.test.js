import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/labs/math.js';
import { LOGIC, stmtChallenges } from '../js/labs/logic.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const begin = (id, ch) => ({ ...LOGIC[id].defaults, ...ch.start });

// One known way through each challenge. Keeps an impossible or already-solved challenge from shipping.
const SOLVE = {
  'time-value': { 'find-irr': { rate: 15.2 }, patience: { years: 7 }, 'slow-double': { cash: 10, years: 20 }, 'money-back': { rate: 20 } },
  dcf: { 'reach-20': { margin: 21.5 }, 'tv-share': { wacc: 13 }, 'sane-multiple': { exitMult: 7 }, 'equity-gone': { netDebt: 1000 } },
  accretion: { 'change-mix': { stockPct: 0 }, 'all-stock': { buyerPE: 20 }, breakeven: { synergies: 57 }, 'rule-breaks': { stockPct: 0, debtRate: 9 } },
  lbo: { 'irr-25': { growth: 9, marginUp: 4 }, 'no-growth': { entry: 8 }, 'safe-20': { leverage: 4, marginUp: 4 }, 'debt-bites': { exit: 7, marginUp: -4 } },
  bond: { par: { yield: 5 }, 'long-duration': { coupon: 1, years: 25 }, convexity: { shock: 400, years: 30 }, premium: { coupon: 12, yield: 3, years: 4 } },
  'football-field': { 'premium-30': { offer: 27 }, 'beat-sponsor': { offer: null }, 'three-ranges': { ebitda: 160, wacc: 9 } },
  'ev-bridge': { 'match-ebitda': { on: { debt: true, pref: true, nci: true, cash: true, inv: true } }, 'equity-only': 'issue', 'ev-only': 'buyco', 'equity-above-ev': { cash: 500 } },
};

for (const [id, lab] of Object.entries(LOGIC)) {
  test(`${id}: every challenge starts unsolved, can be solved within its locks, and is explained`, () => {
    assert.ok(lab.challenges.length >= 3);
    for (const ch of lab.challenges) {
      const s0 = begin(id, ch);
      assert.equal(ch.test(s0, lab.model(s0)), false, `${ch.id} is solved before you start`);
      let sol = SOLVE[id][ch.id];
      if (typeof sol === 'string') sol = M.EV_EVENTS.find(e => e.id === sol).run(s0);
      for (const k in sol) if (sol[k] === null) { // scan the slider
        const inp = lab.inputs.find(i => i.key === k);
        for (let v = inp.min; v <= inp.max; v += inp.step) if (ch.test({ ...s0, [k]: v }, lab.model({ ...s0, [k]: v }))) { sol = { [k]: v }; break; }
        assert.notEqual(sol[k], null, `${ch.id} has no solution on ${k}`);
      }
      if (typeof SOLVE[id][ch.id] !== 'string') for (const k in sol) assert.ok(!(ch.lock || []).includes(k), `${ch.id} needs locked ${k}`);
      const s1 = { ...s0, ...sol };
      assert.equal(ch.test(s1, lab.model(s1)), true, `${ch.id} solution fails: ${JSON.stringify(lab.model(s1), (k, v) => k === 'rows' ? undefined : v)}`);
      for (const l of ch.lock || []) assert.ok(l === 'events' || l === 'on' || l === 'method' || lab.inputs.some(i => i.key === l), `${ch.id} locks unknown ${l}`);
      assert.ok(ch.why && ch.hint);
    }
  });
  test(`${id}: every slider explains itself with finite numbers, at both ends`, () => {
    const variants = id === 'dcf' ? [{}, { method: 'multiple' }] : [{}];
    for (const x of variants) for (const i of lab.inputs) for (const v of [i.min, i.max]) {
      const s0 = { ...lab.defaults, ...x }, s1 = lab.fix ? lab.fix({ ...s0, [i.key]: v }, i.key) : { ...s0, [i.key]: v };
      const text = lab.explain(i.key, s0, s1, lab.model(s0), lab.model(s1));
      assert.ok(text.length > 20 && !/NaN|undefined|Infinity|n\/a/.test(text), `${i.key}=${v}: ${text}`);
    }
  });
}

test('three statements: every event balances and has three notes', () => {
  for (const e of M.EVENTS) { const r = M.runEvent(e.id, 40); assert.ok(r.balanced, e.id); assert.equal(e.notes.length, 3); near(r.totalA, r.totalLE); }
  const dep = M.runEvent('dep', 10);
  assert.deepEqual([dep.ni, dep.cash, dep.totalA, dep.equity], [-7.5, 2.5, -7.5, -7.5]);
  for (const c of stmtChallenges.slice(1)) assert.ok(M.EVENTS.some(e => c.test({ id: e.id, r: M.runEvent(e.id, 10), score: 0, of: 5 })), c.id);
});

test('EV events move exactly the value they claim to move', () => {
  const s = LOGIC['ev-bridge'].defaults, a = M.evBridge(s);
  for (const e of M.EV_EVENTS) {
    const b = M.evBridge({ ...s, ...e.run(s) }), eq = Math.abs(b.equity - a.equity) > 0.01, ev = Math.abs(b.ev - a.ev) > 0.01;
    assert.equal(eq && ev ? 'both' : eq ? 'equity' : ev ? 'ev' : 'neither', e.moves, e.id);
  }
  const issued = { ...s, ...M.EV_EVENTS.find(e => e.id === 'issue').run(s) }; near(issued.price, s.price); near(issued.shares, 55);
});

test('LBO attribution adds up and max price earns exactly the hurdle', () => {
  const s = { ...LOGIC.lbo.defaults, exit: 11, marginUp: 2 }, r = M.lbo(s);
  near(r.parts.growth + r.parts.multiple + r.parts.paydown, r.gain, 1e-6);
  const m = M.maxPrice(s, 20); near(M.lbo({ ...s, entry: m.multiple }).irr, 20, 1e-6);
});

test('accretion: yield against cost gives the same answer as EPS', () => {
  for (const buyerPE of [10, 20]) for (const sellerPE of [12, 25]) for (const stockPct of [0, 40, 100]) for (const synergies of [0, 40]) {
    const r = M.accretion({ ...LOGIC.accretion.defaults, buyerPE, sellerPE, stockPct, synergies });
    assert.equal(r.accretion > 0, r.yieldSyn > r.blended);
    near(M.accretion({ ...LOGIC.accretion.defaults, buyerPE, sellerPE, stockPct, synergies: r.synNeeded }).accretion, 0);
  }
});

test('bonds: par when coupon equals yield, and convexity never hurts the holder', () => {
  near(M.bondPrice(5, 10, 5), 100);
  for (const shock of [-300, -100, 100, 300]) assert.ok(M.bond({ coupon: 4, years: 20, yield: 6, shock }).gap > 0);
});

test('DCF grid: the middle cell is the live price', () => {
  for (const method of ['growth', 'multiple']) { const s = { ...LOGIC.dcf.defaults, method }; near(M.dcfGrid(s).cells[2][2], M.dcf(s).price); }
});

/* ---- games ---- */
import * as W from '../js/games/bidding-engine.js';
import * as B from '../js/games/bookbuild-engine.js';
import { makeRng } from '../js/core/rng.js';

// Bid the smallest step up to `share` of your own ceiling, then walk.
function season(seed, share, dil = false) {
  const rng = makeRng(seed), s = W.newSeason(rng);
  while (s.results.length < W.DEALS) {
    let a = W.newAuction(s, rng); if (dil) a = W.buyDiligence(a);
    const cap = W.dealCase(a).ceiling * share; let n = 0;
    while (!a.done) { a = W.act(a, W.minBid(a) <= cap ? { type: 'bid', price: W.minBid(a) } : { type: 'walk' }, rng); assert.ok(++n < 100); }
    s.results.push(W.settle(a));
  }
  return s.results;
}
test('bidding war: discipline beats overbidding, and winning is possible but not automatic', () => {
  const run = share => { const all = []; for (let i = 0; i < 200; i++) all.push(...season(`s${i}`, share)); return { score: W.seasonScore(all), wins: all.filter(r => r.won).length / all.length, created: M.sum(all.map(r => r.created)) / all.length, kinds: new Set(all.map(r => r.kind)) }; };
  const careful = run(0.96), wild = run(1.25), timid = run(0.7);
  if (process.env.SHOW) { const d = []; for (let i = 0; i < 200; i++) d.push(...season(`s${i}`, 0.96, true)); console.log(careful, wild, timid, W.seasonScore(d), d.filter(r => r.won).length / d.length); }
  assert.ok(careful.score > wild.score + 10, `${careful.score} vs ${wild.score}`);
  assert.ok(careful.score > timid.score, `${careful.score} vs ${timid.score}`);
  assert.ok(careful.wins > 0.2 && careful.wins < 0.7, `wins ${careful.wins}`);
  assert.ok(careful.created > 0 && wild.created < careful.created / 2);
  assert.equal(careful.kinds.size, 4);
});
test('bidding war: rivals never pay above their limit, the case hides the truth, and seeds replay', () => {
  for (let i = 0; i < 100; i++) {
    const rng = makeRng(i), s = W.newSeason(rng); let a = W.newAuction(s, rng);
    a = W.act(a, { type: 'walk' }, rng); const w = a.rivals.find(r => r.name === a.done.winner);
    if (w) assert.ok(a.done.price <= w.limit);
    assert.ok(W.dealCase(a).low < W.dealCase(a).ceiling && W.dealCase(a).ceiling < W.dealCase(a).high);
    near(W.irrAt(a, W.dealCase(a).ceiling), W.HURDLE, 1e-6);
  }
  assert.deepEqual(season('x', 0.95), season('x', 0.95));
  const a = W.newAuction(W.newSeason(makeRng(1)), makeRng(2)); assert.equal(W.act(a, { type: 'bid', price: a.high.price }, makeRng(3)), a);
});
test('bookbuild: allocations add up, never exceed orders, and reading the book beats ignoring it', () => {
  const smart = [], blind = [], kinds = new Set();
  for (let i = 0; i < 300; i++) for (const mood of ['hot', 'normal', 'cold']) {
    const rng = makeRng(`${i}${mood}`), raw = B.newIpo(rng, mood), ipo = B.setRange(raw, { hot: 'raise', normal: 'keep', cold: 'cut' }[mood]);
    const p = ipo.lo, { shares, unplaced } = B.allocate(ipo, p, {});
    if (B.coverage(ipo, p) >= 1) near(M.sum(Object.values(shares)) + unplaced, ipo.offered, 1e-4);
    for (const x of ipo.accounts) assert.ok((shares[x.name] || 0) <= x.order + 1e-6);
    const best = B.bestPrice(ipo); smart.push(best ? best.points : B.pull(ipo).points);
    const flat = B.setRange(raw, 'keep'), r = B.coverage(flat, flat.hi) >= 1 ? B.openTrading(flat, flat.hi, {}) : B.pull(flat); blind.push(r.points); kinds.add(r.kind); if (best) kinds.add(best.kind);
  }
  const avg = a => M.sum(a) / a.length;
  if (process.env.SHOW) console.log(avg(smart), avg(blind), kinds);
  assert.ok(avg(smart) > avg(blind) + 15, `${avg(smart)} vs ${avg(blind)}`);
  assert.ok(avg(smart) > 80);
  assert.ok(kinds.size >= 4, [...kinds].join());
});
