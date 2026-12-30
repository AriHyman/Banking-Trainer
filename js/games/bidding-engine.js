// LBO bidding war rules. Pure: every function takes state in and returns new state, with randomness passed in.
import { maxPrice, lbo, clamp } from '../labs/math.js';
import { pick, shuffle } from '../core/rng.js';

export const HURDLE = 20, DEALS = 5, DILIGENCE = 3;
const between = (rng, lo, hi, step = 1) => Math.round((lo + rng() * (hi - lo)) / step) * step;
const noise = (rng, size) => (rng() + rng() - 1) * size;

export const STYLES = {
  strategic: { name: 'Strategic buyer', how: 'Owns a related business. When the company fits, cost savings let it pay more than any fund can. When it does not fit, it leaves early.', lines: ['Counters after a call with its operating team.', 'Asks for more time with plant managers, then bids.'] },
  disciplined: { name: 'Strict fund', how: 'Needs about 25% a year. It always bids the smallest step and stops the moment the return is gone.', lines: ['Counters with the smallest step allowed.', 'Same day, same step size, no comment.'] },
  hungry: { name: 'Fund with cash to spend', how: 'Has raised more money than it has deals. It accepts a lower return than the others and jumps ahead to scare others off.', lines: ['Jumps the bid and asks for an answer tonight.', 'Offers to sign without more diligence.'] },
  bluffer: { name: 'Early bluffer', how: 'Bids big in the opening rounds to look serious, but its real limit is low. Loud early and gone soon.', lines: ['Makes a bold early jump.', 'Tells the banker money is no object.'] },
  chaser: { name: 'Chaser', how: 'Starts out sensible, then gets caught up in the contest. Each round it stays in, its limit creeps up.', lines: ['Comes back with one more improved offer.', 'Says it has come too far to stop.'] },
};
const FIRMS = ['Harrow Point', 'Kestrel Row', 'Larkfield', 'Dunmore Street', 'Alder & Finch', 'Quayside', 'Northmoor', 'Tamsin Hill', 'Bellwether Lane', 'Copperleaf'];
const TARGETS = [['Sundial Labels', 'prints packaging labels for food brands'], ['Fernbrook Vets', 'runs a chain of animal clinics'], ['Tideline Pumps', 'makes pumps for water utilities'], ['Oakhurst Payroll', 'runs payroll for small employers'], ['Marlow Dental Supply', 'distributes dental supplies'], ['Granite Peak Gyms', 'runs low-price gyms'], ['Hollis Fire Safety', 'inspects sprinklers and alarms'], ['Brightwater Labs', 'tests food and water samples'], ['Pinecrest Schools', 'runs private nursery schools'], ['Vantage Uniforms', 'rents and washes work uniforms'], ['Redfern Logistics', 'moves chilled goods for grocers'], ['Coppice Software', 'sells scheduling software to builders']];

export function newSeason(rng) {
  const styles = shuffle(Object.keys(STYLES), rng).slice(0, 3), names = shuffle(FIRMS, rng);
  return { rivals: styles.map((style, i) => ({ name: names[i], style })), targets: shuffle(TARGETS, rng).slice(0, DEALS), results: [] };
}

const best = (d, h) => maxPrice(d, h).price;
export function newAuction(season, rng) {
  const n = season.results.length, [name, does] = season.targets[n];
  const margin = between(rng, 15, 30), revenue = between(rng, 300, 900, 50);
  const truth = { revenue, margin, capex: between(rng, 2, 4), growth: between(rng, 1, 9, 0.5), leverage: between(rng, 4.5, 6, 0.5), rate: between(rng, 8, 10, 0.5), exit: between(rng, 8.5, 12.5, 0.5) };
  const errG = noise(rng, 3), errM = noise(rng, 0.9);
  const see = (g, m) => ({ ...truth, growth: clamp(truth.growth + g, -3, 14), exit: truth.exit + m });
  const est = see(errG, errM), ebitda = revenue * margin / 100, fits = rng() < 0.4;
  const step = Math.max(5, Math.round(best(truth, HURDLE) * 0.016 / 5) * 5);
  const rivals = season.rivals.map(r => {
    const own = see(noise(rng, 2.5), noise(rng, 0.8)), h = { strategic: 21, disciplined: 25, hungry: 19, bluffer: 25, chaser: 24 }[r.style];
    const limit = best(own, h) * (r.style === 'strategic' ? (fits ? 1.06 : 0.85) : r.style === 'bluffer' ? 0.93 : 0.98);
    return { ...r, limit, in: true };
  });
  // Open well below fair value, so there is an auction to read.
  const floor = Math.round(best(truth, HURDLE) * (0.74 + rng() * 0.1) / step) * step;
  const a = { name, does, ebitda, truth, errG, errM, est, spread: { growth: 3, exit: 0.9 }, step, rivals, high: { who: null, price: floor }, round: 0, log: [], done: null, diligence: 0 };
  return rivalsMove(a, rng);
}

// What the learner gets to work with: their own team's case, never the truth.
export function dealCase(a) {
  const m = maxPrice(a.est, HURDLE), r = m.run, s = a.spread;
  const at = k => maxPrice({ ...a.est, growth: a.est.growth + k * s.growth / 2, exit: a.est.exit + k * s.exit / 2 }, HURDLE).price;
  return { debt: r.debt0, exitEbitda: r.e1, exitMultiple: a.est.exit, exitNetDebt: r.net1, exitEquity: r.eq1, equityToday: m.equity, ceiling: m.price, low: at(-1), high: at(1) };
}
export const irrAt = (a, price, d = a.est) => lbo({ ...d, entry: price / a.ebitda }).irr;
export const minBid = a => a.high.price + a.step;

export function buyDiligence(a) {
  if (a.diligence) return a;
  return { ...a, diligence: DILIGENCE, spread: { growth: 1, exit: 0.3 }, est: { ...a.est, growth: a.truth.growth + a.errG / 3, exit: a.truth.exit + a.errM / 3 } };
}

function rivalsMove(a, rng) {
  let high = a.high; const log = [...a.log], round = a.round + 1;
  const rivals = a.rivals.map(r => ({ ...r }));
  for (const r of shuffle(rivals, rng)) {
    if (!r.in || high.who === r.name) continue;
    if (r.style === 'chaser' && round > 1) r.limit *= 1.012;
    const jump = r.style === 'hungry' ? 2 + (rng() < 0.4) : r.style === 'bluffer' ? (round <= 2 ? 3 : 1) : r.style === 'strategic' ? 1 + (rng() < 0.5) : 1;
    const want = [high.price + jump * a.step, high.price + a.step].find(p => p <= r.limit);
    if (want) { high = { who: r.name, price: want }; log.push({ round, who: r.name, price: want, text: pick(rng, STYLES[r.style].lines) }); }
    else { r.in = false; log.push({ round, who: r.name, out: true, text: 'Thanks the banker and drops out.' }); }
  }
  return { ...a, high, log, rivals, round };
}
/** move: {type:'bid', price} or {type:'walk'} */
export function act(a, move, rng) {
  if (a.done) return a;
  if (move.type === 'bid') {
    if (!(move.price >= minBid(a))) return a;
    let n = { ...a, high: { who: 'You', price: move.price }, log: [...a.log, { round: a.round + 1, who: 'You', price: move.price }] };
    n = rivalsMove(n, rng);
    return n.high.who === 'You' ? { ...n, done: { won: true, price: n.high.price } } : n;
  }
  let n = { ...a, log: [...a.log, { round: a.round + 1, who: 'You', out: true, text: 'You walk away.' }] };
  for (let i = 0; i < 60; i++) { const before = n.high.price; n = rivalsMove(n, rng); if (n.high.price === before) break; }
  return { ...n, done: { won: false, price: n.high.price, winner: n.high.who } };
}

/** The reckoning: what the company really did, and what that means for the price paid. */
export function settle(a) {
  const worth = best(a.truth, HURDLE), { won, price, winner } = a.done, created = (won ? worth - price : 0) - a.diligence;
  const irr = irrAt(a, price, a.truth), missed = won ? 0 : Math.max(0, worth - price - a.step), share = won ? (worth - price) / worth : 0;
  const points = Math.round(clamp(won ? (share >= 0 ? 75 + 25 * Math.min(1, share / 0.06) : 60 + share * 900) : missed > 0 ? 75 - 45 * Math.min(1, missed / worth / 0.1) : 85, 0, 100) - (a.diligence ? 1 : 0));
  const kind = won ? (created >= -a.diligence ? 'good-buy' : 'curse') : missed > 0 ? 'missed' : 'good-walk';
  const text = {
    'good-buy': 'You paid less than the deal was worth at a 20% return. The gap is value you created on day one, before anyone improved the business.',
    curse: "You won because your estimate was the most hopeful in the room. That is the winner's curse: the highest bidder is often the one with the biggest mistake.",
    missed: 'There was still room for you at the next step. Being careful is good, but walking away from a deal that clears the hurdle has a cost too.',
    'good-walk': 'The winner paid more than the deal was worth to you. Losing an auction at that price is a good result, and your fund keeps its cash for the next one.',
  }[kind];
  return { won, price, winner, worth, created, irr, missed, points: Math.max(0, points), kind, text };
}
export const seasonScore = (results, bonus = 0) => Math.min(100, Math.round(results.reduce((t, r) => t + r.points, 0) / (results.length || 1)) + bonus);
