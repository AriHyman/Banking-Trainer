// IPO bookbuild rules. Pure: randomness is passed in. Shares in millions, prices in dollars.
import { clamp, sum } from '../labs/math.js';
import { pick, shuffle } from '../core/rng.js';

export const IPOS = 3, SHOE = 0.15;
const between = (rng, lo, hi, step = 1) => Math.round((lo + rng() * (hi - lo)) / step) * step;
const COMPANIES = [['Lanternfish', 'sells sonar gear to fishing fleets'], ['Mossway', 'runs a home composting service'], ['Brindle Pay', 'handles payments for market stalls'], ['Cloudberry Health', 'books specialist appointments'], ['Tallgrass Solar', 'leases panels to farms'], ['Pocketlane', 'rents parking spaces by the hour'], ['Juniper Freight', 'matches half-empty trucks with loads'], ['Saltmarsh Foods', 'makes frozen meals']];
const LONG = ['Beacon Mutual', 'Ridgeline Pension', 'St. Alban Funds', 'Merrow Asset', 'Cardinal Growth', 'Old Harbor Trust', 'Pell Street'];
const HEDGE = ['Falcon Loop', 'Ninefold', 'Blackthorn', 'Slipstream', 'Vesper Arc'];
const HOLD_NOTES = ['Met management twice and asked about margins three years out.', 'Already owns two close competitors and has held them for years.', 'Sent an analyst to visit the warehouse.', 'Asked for a smaller stake now and room to add later.', 'Gave a firm price limit on day one.'];
const FLIP_NOTES = ['Never met management. Order came in an hour before the book closed.', 'Asked only when shares would start trading.', 'Ordered in ten deals this quarter and sold nine in the first week.', 'Tripled its order when it heard the book was full.'];
const RETAIL_NOTE = 'Many small orders from individuals. Most like the brand, some will sell a quick gain.';

export function newIpo(rng, mood, used = []) {
  const [name, does] = pick(rng, COMPANIES.filter(c => !used.includes(c[0])));
  const existing = between(rng, 60, 100, 5), offered = between(rng, 12, 24, 2), multiple = between(rng, 9, 15, 0.5), target = between(rng, 16, 34), netDebt = between(rng, 50, 300, 25);
  const ebitda = Math.round((target * existing + netDebt) / multiple), fair = (ebitda * multiple - netDebt) / existing;
  const swing = { hot: 1.08 + rng() * 0.12, normal: 0.98 + rng() * 0.08, cold: 0.84 + rng() * 0.07 }[mood], trueValue = fair * swing;
  const mid = Math.round(fair * 0.88), lo = mid - 1, hi = mid + 1;
  const heat = { hot: 1.35, normal: 1, cold: 0.72 }[mood];
  const acct = (n, type, i) => {
    const hold = type === 'long' ? i !== 1 : type === 'hedge' ? i === 0 && rng() < 0.6 : null;
    const size = type === 'long' ? 0.12 + rng() * 0.16 : type === 'hedge' ? 0.25 + rng() * 0.3 : 0.18;
    const limit = type === 'retail' ? null : Math.max(1, Math.round(trueValue * (type === 'long' ? 0.88 + rng() * 0.18 : 0.94 + rng() * 0.16)));
    const real = hold === true ? 1 : hold === false ? 0.45 : 0.8;
    return { name: n, type, limit, order: Math.max(0.2, Number((offered * size * heat).toFixed(1))), real, hold: hold === true ? 0.95 : hold === false ? 0.15 : 0.6, holder: hold === true, note: hold === null ? RETAIL_NOTE : null, early: false };
  };
  const longs = shuffle(LONG, rng).slice(0, 6).map((n, i) => acct(n, 'long', i)), hedges = shuffle(HEDGE, rng).slice(0, 3).map((n, i) => acct(n, 'hedge', i));
  const hn = shuffle(HOLD_NOTES, rng), fn = shuffle(FLIP_NOTES, rng);
  let h = 0, f = 0;
  for (const a of [...longs, ...hedges]) a.note = a.holder ? hn[h++ % hn.length] : fn[f++ % fn.length];
  const accounts = shuffle([...longs, ...hedges, acct('Retail pool', 'retail', 0)], rng);
  shuffle(accounts, rng).slice(0, 5).forEach(a => { a.early = true; });
  return { name, does, mood, existing, offered, multiple, ebitda, netDebt, fair, trueValue, lo, hi, first: [lo, hi], accounts, noise: (rng() - 0.5) * 0.03 };
}

export const wants = (a, price) => a.limit === null || a.limit >= price;
export const demandAt = (accounts, price) => sum(accounts.filter(a => wants(a, price)).map(a => a.order));
export const coverage = (ipo, price, accounts = ipo.accounts) => demandAt(accounts, price) / ipo.offered;

/** Move the range once, after seeing the early book. */
export function setRange(ipo, move) {
  const shift = Math.max(1, Math.round((ipo.lo + ipo.hi) / 2 * (move === 'raise' ? 0.2 : 0.12))), d = move === 'raise' ? shift : move === 'cut' ? -shift : 0;
  // A range left low in a hot deal invites padded orders. A cut makes everyone a little more careful.
  const accounts = ipo.accounts.map(a => {
    if (move === 'keep' && ipo.mood === 'hot' && !a.holder && a.type !== 'retail') return { ...a, order: Number((a.order * 1.5).toFixed(1)), real: a.real / 1.5 };
    if (move === 'cut' && a.limit) return { ...a, limit: Math.max(1, Math.round(a.limit * 0.98)) };
    return a;
  });
  return { ...ipo, lo: ipo.lo + d, hi: ipo.hi + d, move, accounts };
}

/** weights: {accountName: 0|1|3}. Shares are split by weight times order, and nobody gets more than they asked for. */
export function allocate(ipo, price, weights) {
  const list = ipo.accounts.filter(a => wants(a, price)).map(a => ({ name: a.name, cap: a.order, w: (weights[a.name] ?? 1) * a.order, got: 0 }));
  let left = ipo.offered;
  for (let i = 0; i < 20 && left > 1e-6; i++) {
    const open = list.filter(a => a.w > 0 && a.got < a.cap - 1e-9), total = sum(open.map(a => a.w));
    if (!total) break;
    let used = 0;
    for (const a of open) { const give = Math.min(a.cap - a.got, left * a.w / total); a.got += give; used += give; }
    left -= used;
  }
  return { shares: Object.fromEntries(list.map(a => [a.name, a.got])), unplaced: Math.max(0, left < 1e-6 ? 0 : left) };
}

export function openTrading(ipo, price, weights) {
  const { shares, unplaced } = allocate(ipo, price, weights), S = ipo.offered;
  let unfilled = 0, sold = 0, holders = 0;
  for (const a of ipo.accounts) {
    const got = shares[a.name] || 0, real = a.order * a.real, extra = Math.max(0, got - real);
    if (wants(a, price)) unfilled += Math.max(0, real - got);
    sold += extra + (got - extra) * (1 - a.hold); holders += (got - extra) * a.hold;
  }
  const pressure = clamp((unfilled - sold - unplaced) / S, -1, 1);
  const raw = ipo.trueValue * (1 + 0.09 * pressure + ipo.noise), supported = raw < price;
  const close = supported ? Math.min(price, raw * 1.03) : raw, pop = (close / price - 1) * 100;
  const table = Math.max(0, close - price) * S, quality = holders / S * 100, proceeds = price * S * (supported ? 1 : 1 + SHOE);
  const popPts = pop < 0 ? Math.max(0, 40 + pop * 5) : pop < 5 ? 40 + pop * 4 : pop <= 15 ? 60 : Math.max(0, 60 - (pop - 15) * 2);
  const points = Math.round(clamp(popPts + clamp(quality, 0, 80) / 80 * 40, 0, 100));
  const kind = pop < -0.5 ? 'broken' : pop < 5 ? 'tight' : pop <= 15 ? 'clean' : 'hot';
  const text = {
    broken: 'The stock closed below the offering price. The bank bought shares with the greenshoe to slow the fall, but new holders start with a loss and will remember it.',
    tight: 'The issuer got nearly full value. The thin first-day gain gives investors little reward for buying something with no trading history.',
    clean: 'A gain of 5% to 15% is what most banks aim for. Investors are paid for the risk, and the issuer did not give away too much.',
    hot: 'A big first-day jump makes headlines, but the issuer sold shares for far less than buyers would pay. That gap went to whoever got an allocation.',
  }[kind];
  return { shares, price, close, pop, table, quality, proceeds, supported, points, kind, text, realCover: sum(ipo.accounts.filter(a => wants(a, price)).map(a => a.order * a.real)) / S };
}
/** Pulling a deal that cannot clear is a real choice. */
export function pull(ipo) {
  const could = coverage(ipo, ipo.lo) >= 1;
  return { pulled: true, points: could ? 25 : 60, kind: 'pulled', price: null, text: could ? 'The book would have covered at the bottom of your range. Pulling a deal that could be done costs the issuer its money and its momentum.' : 'There was no price in your range that filled the book. Waiting is painful, but forcing out a weak deal is worse.' };
}
/** The price a perfect reader of the book would have picked, for the debrief. Allocation goes to real holders first. */
export function bestPrice(ipo) {
  const weights = Object.fromEntries(ipo.accounts.map(a => [a.name, a.holder ? 3 : a.type === 'retail' ? 1 : 0]));
  let best = null;
  for (let p = ipo.lo; p <= ipo.hi; p++) if (coverage(ipo, p) >= 1) {
    for (const w of [weights, {}]) { if (allocate(ipo, p, w).unplaced) continue; const r = openTrading(ipo, p, w); if (!best || r.points > best.points) best = r; }
  }
  return best;
}
export const newMoods = rng => shuffle(['hot', 'normal', 'cold'], rng);
export const gameScore = results => Math.round(sum(results.map(r => r.points)) / (results.length || 1));
