// What each lab asks, checks and explains. Pure, so tests can solve every challenge without a browser.
// input: {key,label,min,max,step,fmt,main} (main = shown in compact mode)
// challenge: {id,text,hint,start?,lock?,test(s,r)->boolean,why}
import * as M from './math.js';
import { money, dollars, pct, mult, num, years, bps } from './fmt.js';

const moved = (a, b, eps = 0.05) => Math.abs(b - a) < eps ? 'barely moved' : b > a ? 'rose' : 'fell';
const from = (a, b, f) => `from ${f(a)} to ${f(b)}`;
const up = (a, b) => b > a;

export const timeValue = {
  defaults: { cost: 100, cash: 30, years: 5, exit: 0, rate: 10 },
  model: M.timeValue,
  inputs: [
    { key: 'rate', label: 'Discount rate', min: 0, max: 40, step: 0.1, fmt: v => pct(v), main: true },
    { key: 'cash', label: 'Cash in each year', min: 0, max: 60, step: 1, fmt: v => money(v), main: true },
    { key: 'years', label: 'Number of years', min: 1, max: 20, step: 1, fmt: years, main: true },
    { key: 'cost', label: 'Cost today', min: 50, max: 200, step: 5, fmt: v => money(v) },
    { key: 'exit', label: 'Extra payment in the last year', min: 0, max: 200, step: 5, fmt: v => money(v) },
  ],
  challenges: [
    { id: 'find-irr', text: 'Move only the discount rate until NPV is zero.', hint: 'NPV falls as the rate goes up. If NPV is still positive, push the rate higher.', lock: ['cost', 'cash', 'years', 'exit'],
      test: (s, r) => Math.abs(r.npv) < 0.3, why: 'You found the IRR: the one discount rate at which the money coming in is worth exactly what you paid.' },
    { id: 'patience', text: 'Lift IRR above 20% without changing the cost or the yearly cash.', hint: 'You can still change how long the cash runs, or add a payment at the end.', lock: ['cost', 'cash'],
      test: (s, r) => r.irr > 20, why: 'More years or a payment at the end adds cash for the same cost, so the deal can earn a higher rate before NPV hits zero.' },
    { id: 'slow-double', text: 'Build a deal that at least doubles the money but has an IRR below 10%.', hint: 'Doubling your money is easy if you wait long enough. Try small cash flows over many years.',
      test: (s, r) => r.multiple >= 2 && r.irr < 10, why: 'A multiple ignores time and IRR does not. Money that comes back slowly can double and still be a poor return.' },
    { id: 'money-back', text: 'Find a deal that returns more cash than it cost but still has a negative NPV.', hint: 'Look at total cash in, then make the discount rate harder to beat.', start: { cash: 28, rate: 5 }, lock: ['cost'],
      test: (s, r) => r.total > s.cost && r.npv < -1, why: 'Getting your money back is not enough. NPV is negative because the same money could have earned more elsewhere at that rate.' },
  ],
  explain(k, s0, s1, r0, r1) {
    const n = `NPV ${moved(r0.npv, r1.npv)} ${from(r0.npv, r1.npv, v => money(v, 1))}`;
    if (k === 'rate') return `${n}. A ${up(s0.rate, s1.rate) ? 'higher' : 'lower'} rate makes future cash worth ${up(s0.rate, s1.rate) ? 'less' : 'more'} today. IRR did not move, because it comes from the cash flows, not from the rate you demand.`;
    if (k === 'years') return `${n}. Each extra year adds a payment, but later payments are discounted harder, so every new year adds less than the one before.`;
    if (k === 'cost') return `${n}. The cost is paid today, so it is not discounted. Every extra dollar of price takes a full dollar off NPV.`;
    if (k === 'exit') return `${n}. The last payment arrives in year ${s1.years}, so a dollar of it is worth only ${dollars(1 / (1 + s1.rate / 100) ** s1.years)} today.`;
    return `${n}. Each extra dollar a year is worth the sum of ${s1.years} discounted dollars, not ${s1.years} full ones.`;
  },
};

export const dcfLab = {
  defaults: { revenue: 1000, growth: 8, margin: 18, capex: 5, wacc: 10, tg: 2.5, method: 'growth', exitMult: 10, netDebt: 400, shares: 100 },
  model: M.dcf,
  inputs: [
    { key: 'growth', label: 'Revenue growth', min: 0, max: 20, step: 0.5, fmt: v => pct(v), main: true },
    { key: 'margin', label: 'EBIT margin', min: 5, max: 35, step: 0.5, fmt: v => pct(v), main: true },
    { key: 'wacc', label: 'WACC', min: 6, max: 16, step: 0.25, fmt: v => pct(v, 2), main: true },
    { key: 'tg', label: 'Terminal FCF growth', min: 0, max: 4.5, step: 0.25, fmt: v => pct(v, 2), main: true, when: s => s.method === 'growth' },
    { key: 'exitMult', label: 'Exit EV / EBITDA', min: 4, max: 20, step: 0.5, fmt: v => mult(v), main: true, when: s => s.method === 'multiple' },
    { key: 'capex', label: 'Capex, % of revenue', min: 2, max: 10, step: 0.5, fmt: v => pct(v) },
    { key: 'netDebt', label: 'Net debt', min: -400, max: 1500, step: 50, fmt: v => money(v) },
  ],
  challenges: [
    { id: 'reach-20', text: 'Get the share price above $20 without touching WACC or the terminal value.', hint: 'You are left with the business itself: growth, margin and capex. Which one feeds every year of cash flow?', lock: ['wacc', 'tg', 'exitMult', 'method', 'netDebt'],
      test: (s, r) => r.price > 20, why: 'Better operations raise every year of cash flow and the terminal value built on the last one, so value compounds through the whole model.' },
    { id: 'tv-share', text: 'Bring terminal value below 65% of enterprise value.', hint: 'The terminal value is far away. A higher discount rate hurts it most. Lower terminal FCF growth helps too.', lock: ['growth', 'margin', 'capex', 'method', 'exitMult'],
      test: (s, r) => r.tvShare < 65, why: 'The terminal value sits furthest out, so a higher WACC or lower terminal FCF growth shrinks it faster than the first five years.' },
    { id: 'sane-multiple', text: 'Using an exit multiple, pick one that implies long-run growth between 2% and 3%.', hint: 'Watch implied growth under the results. A higher multiple needs faster growth forever to make sense.', start: { method: 'multiple', exitMult: 13 }, lock: ['method', 'growth', 'margin', 'capex', 'wacc'],
      test: (s, r) => s.method === 'multiple' && r.impliedG >= 2 && r.impliedG <= 3, why: 'Every exit multiple hides a growth rate. Checking it against long-run economic growth is how you catch a multiple that is too rich.' },
    { id: 'equity-gone', text: 'Leave enterprise value alone and cut the share price below $11.', hint: 'Which input sits between enterprise value and equity value?', lock: ['growth', 'margin', 'capex', 'wacc', 'tg', 'exitMult', 'method'],
      test: (s, r) => r.price < 11, why: 'Net debt comes off after enterprise value. Lenders get paid first, so more debt means less left for each share.' },
  ],
  explain(k, s0, s1, r0, r1) {
    if (!r1.valid) return 'Terminal FCF growth has reached WACC, so the perpetuity formula breaks. A company cannot outgrow its discount rate forever.';
    const p = `Price per share ${moved(r0.price, r1.price, 0.005)} ${from(r0.price, r1.price, v => dollars(v))}`, hi = up(s0[k], s1[k]);
    if (k === 'wacc') return `${p}. ${hi ? 'A higher WACC discounts every flow harder' : 'A lower WACC discounts every flow less'}, and the terminal value feels it most: it was ${pct(r0.tvShare, 0)} of value and is now ${pct(r1.tvShare, 0)}.`;
    if (k === 'tg') return `${p}. Terminal FCF growth changes only the terminal value, by narrowing or widening the gap between WACC and growth. Small moves matter because that gap is a small number.`;
    if (k === 'exitMult') return `${p}. The multiple scales the terminal value one for one. This one implies growth of ${pct(r1.impliedG)} a year forever.`;
    if (k === 'method') return `${p}. Two ways to value the same years beyond the forecast. If they disagree, one of your long-run assumptions is out of line.`;
    if (k === 'netDebt') return `${p}. Enterprise value did not change. Net debt only decides how that value is split between lenders and shareholders.`;
    if (k === 'capex') return `${p}. Capex comes straight out of free cash flow with no tax relief in the year, and it lowers the final year the terminal value is built on.`;
    if (k === 'growth') return `${p}. Faster growth needs more working capital and capex, but it lifts the final year of cash flow that the terminal value is built on.`;
    return `${p}. Each point of margin flows to cash after 25% tax, in every year and in the terminal value.`;
  },
};

const mixLock = ['stockPct', 'cashPct'];
export const accretionLab = {
  defaults: { buyerPE: 15, sellerPE: 18, stockPct: 50, cashPct: 0, debtRate: 7, cashYield: 4, synergies: 0 },
  model: M.accretion,
  // Stock and cash share 100% with debt taking the rest, so raising one can push the other down.
  fix(s, k) { return k === 'stockPct' ? { ...s, cashPct: Math.min(s.cashPct, 100 - s.stockPct) } : k === 'cashPct' ? { ...s, stockPct: Math.min(s.stockPct, 100 - s.cashPct) } : s; },
  inputs: [
    { key: 'buyerPE', label: "Buyer's P/E", min: 6, max: 40, step: 0.5, fmt: v => mult(v), main: true },
    { key: 'sellerPE', label: 'P/E paid for the seller', min: 6, max: 40, step: 0.5, fmt: v => mult(v), main: true },
    { key: 'stockPct', label: 'Paid in stock', min: 0, max: 100, step: 5, fmt: v => pct(v, 0), main: true },
    { key: 'cashPct', label: 'Paid in cash', min: 0, max: 100, step: 5, fmt: v => pct(v, 0), main: true },
    { key: 'synergies', label: 'Pre-tax synergies', min: 0, max: 100, step: 1, fmt: v => money(v), main: true },
    { key: 'debtRate', label: 'Interest rate on new debt', min: 3, max: 14, step: 0.25, fmt: v => pct(v, 2) },
    { key: 'cashYield', label: 'Yield earned on cash', min: 0, max: 8, step: 0.25, fmt: v => pct(v, 2) },
  ],
  challenges: [
    { id: 'change-mix', text: 'This deal is dilutive. Turn it accretive by changing only how it is paid for.', hint: "Compare the seller's yield with the cost of each source. Lean on the cheap one.", start: { buyerPE: 14, sellerPE: 18, stockPct: 100, cashPct: 0 }, lock: ['buyerPE', 'sellerPE', 'synergies', 'debtRate', 'cashYield'],
      test: (s, r) => r.accretion > 0.05, why: "EPS rises once the blended cost of funding drops below the seller's earnings yield. You swapped expensive stock for cheaper cash or debt." },
    { id: 'all-stock', text: 'Make an all-stock deal accretive with no synergies.', hint: 'In an all-stock deal, only the two P/E ratios matter.', start: { buyerPE: 12, sellerPE: 16, stockPct: 100, cashPct: 0 }, lock: [...mixLock, 'synergies', 'debtRate', 'cashYield'],
      test: (s, r) => s.stockPct === 100 && s.synergies === 0 && r.accretion > 0.05, why: 'The buyer now has the higher P/E. Each dollar of its stock costs less in earnings than a dollar of the seller brings in.' },
    { id: 'breakeven', text: 'Use synergies alone to bring this deal to breakeven, within 0.2%.', hint: 'The results show the synergies needed. Work out why: the gap in EPS, times all the shares, grossed up for tax.', start: { buyerPE: 14, sellerPE: 20, stockPct: 100, cashPct: 0 }, lock: [...mixLock, 'buyerPE', 'sellerPE', 'debtRate', 'cashYield'],
      test: (s, r) => Math.abs(r.accretion) <= 0.2, why: 'Breakeven synergies fill the EPS gap across every share, including the new ones. Divide by one minus the tax rate because synergies are taxed.' },
    { id: 'rule-breaks', text: "Make a deal dilutive even though the buyer's P/E is higher than the seller's.", hint: 'The P/E shortcut only works for stock. What if you pay with something that costs more than the seller yields?', start: { buyerPE: 20, sellerPE: 18, stockPct: 50, cashPct: 0 },
      test: (s, r) => s.buyerPE > s.sellerPE && r.accretion < -0.05, why: 'Comparing P/E ratios tells you about stock deals only. Pay with debt that costs more after tax than the seller yields, and EPS falls.' },
  ],
  explain(k, s0, s1, r0, r1) {
    const a = `The deal went ${from(r0.accretion, r1.accretion, v => pct(v))} EPS change`, y = `The seller yields ${pct(r1.yieldSyn)} on the price paid and the funding costs ${pct(r1.blended)}`;
    if (k === 'buyerPE') return `${a}. The buyer's stock now costs ${pct(r1.cost.stock)} in earnings yield. ${up(s0[k], s1[k]) ? 'Richly valued stock buys more with fewer new shares.' : 'Cheap stock means issuing more shares for the same price.'}`;
    if (k === 'sellerPE') return `${a}. ${up(s0[k], s1[k]) ? 'Paying more for the same earnings lowers the yield you buy.' : 'Paying less for the same earnings raises the yield you buy.'} ${y}.`;
    if (k === 'synergies') return `${a}. Synergies add to net income after tax, so ${money(s1.synergies)} pre-tax is worth ${money(r1.syn, 1)} to EPS. Funding cost did not change.`;
    if (k === 'debtRate' && r1.debtPct === 0) return 'Nothing moved, because no debt is being used. Raise the debt share by cutting stock and cash.';
    if (k === 'cashYield' && s1.cashPct === 0) return 'Nothing moved, because no cash is being used.';
    return `${a}. ${y}. When the yield is higher than the cost, the deal adds to EPS.`;
  },
};

export const lboLab = {
  defaults: { entry: 10, leverage: 5, growth: 6, margin: 20, marginUp: 0, exit: 10, rate: 9 },
  model: M.lbo,
  inputs: [
    { key: 'entry', label: 'Entry EV / EBITDA', min: 8, max: 14, step: 0.1, fmt: v => mult(v), main: true },
    { key: 'leverage', label: 'Debt / EBITDA', min: 0, max: 7, step: 0.1, fmt: v => mult(v), main: true },
    { key: 'growth', label: 'Revenue growth', min: -10, max: 15, step: 0.5, fmt: v => pct(v), main: true },
    { key: 'marginUp', label: 'Margin gain by exit', min: -5, max: 10, step: 0.5, fmt: v => `${v > 0 ? '+' : ''}${num(v, 1)} pts`, main: true },
    { key: 'exit', label: 'Exit EV / EBITDA', min: 6, max: 14, step: 0.1, fmt: v => mult(v), main: true },
    { key: 'rate', label: 'Interest rate', min: 4, max: 14, step: 0.25, fmt: v => pct(v, 2) },
    { key: 'margin', label: 'EBITDA margin today', min: 10, max: 35, step: 1, fmt: v => pct(v, 0) },
  ],
  challenges: [
    { id: 'irr-25', text: 'Get IRR above 25% without touching the exit multiple or the entry price.', hint: 'Two levers are left: a bigger or more profitable company, and more borrowed money.', lock: ['exit', 'entry'],
      test: (s, r) => r.irr > 25, why: 'Growth and margin raise exit EBITDA, and debt shrinks the cheque you write. Neither relies on a buyer paying a higher multiple later.' },
    { id: 'no-growth', text: 'With no growth at all, reach a 12% IRR.', hint: 'If EBITDA is flat, returns come from paying down debt and from what you pay. Try a lower price first.', start: { growth: 0, marginUp: 0, exit: 9 }, lock: ['growth', 'marginUp', 'margin', 'exit'],
      test: (s, r) => r.irr >= 12, why: 'With flat EBITDA, return comes from cash paying down debt and from buying below the exit multiple. Look at the attribution to see the split.' },
    { id: 'safe-20', text: 'Earn 20% or more with first-year interest covered at least 2.5 times.', hint: 'Coverage is EBITDA over interest. Less debt or a lower rate helps, then growth has to carry the return.', start: { leverage: 6, growth: 6 }, lock: ['exit', 'entry'],
      test: (s, r) => r.irr >= 20 && r.coverage >= 2.5, why: 'You traded some leverage for operating gains. Returns built on growth survive a bad year far better than returns built on debt.' },
    { id: 'debt-bites', text: 'Lose more than half the equity while the company still grows its revenue.', hint: 'Look for the other levers that shrink exit value: a lower exit multiple, or a falling margin, on a lot of debt.', start: { growth: 3, leverage: 6 },
      test: (s, r) => s.growth > 0 && r.moic < 0.5, why: 'Debt is owed in full however the sale goes. When exit value drops, the whole loss lands on the thin slice of equity.' },
  ],
  explain(k, s0, s1, r0, r1) {
    if (r1.wiped) return 'The equity is gone. Exit value does not cover the debt, so lenders take the proceeds and the PE firm gets nothing.';
    const i = `IRR ${moved(r0.irr, r1.irr)} ${from(r0.irr, r1.irr, v => pct(v))}`, hi = up(s0[k], s1[k]);
    if (k === 'entry') return `${i}. The investor equity went ${from(r0.eq0, r1.eq0, v => money(v))}, while the debt stayed the same. Price is paid entirely by the PE firm at the margin.`;
    if (k === 'leverage') return `${i}. ${hi ? 'More' : 'Less'} debt means a ${hi ? 'smaller' : 'larger'} equity cheque, but interest is ${hi ? 'higher' : 'lower'}. First-year cover is now ${mult(r1.coverage)}.`;
    if (k === 'exit') return `${i}. Exit EBITDA of ${money(r1.e1)} did not change. All of this move is multiple expansion or contraction, which the PE firm does not control.`;
    if (k === 'growth') return `${i}. Exit EBITDA went ${from(r0.e1, r1.e1, v => money(v))}. Each new dollar of EBITDA is worth ${mult(s1.exit)} at sale.`;
    if (k === 'marginUp') return `${i}. The same sales now produce ${hi ? 'more' : 'less'} EBITDA at exit, and that change is multiplied by ${mult(s1.exit)} in the sale price.`;
    if (k === 'rate') return `${i}. ${hi ? 'More' : 'Less'} cash goes to interest, so ${hi ? 'less' : 'more'} is left to pay down debt. A quarter of the change is absorbed by tax.`;
    return `${i}. Debt and price are both multiples of EBITDA, so a different margin scales the whole deal and changes how much cash is left for debt.`;
  },
};

export const bondLab = {
  defaults: { coupon: 5, years: 10, yield: 6, shock: 100 },
  model: M.bond,
  inputs: [
    { key: 'yield', label: 'Market yield', min: 0.5, max: 15, step: 0.1, fmt: v => pct(v), main: true },
    { key: 'coupon', label: 'Coupon', min: 0, max: 12, step: 0.25, fmt: v => pct(v, 2), main: true },
    { key: 'years', label: 'Years to maturity', min: 1, max: 30, step: 1, fmt: years, main: true },
    { key: 'shock', label: 'Yield move to test', min: -400, max: 400, step: 25, fmt: bps, main: true },
  ],
  challenges: [
    { id: 'par', text: 'Move only the market yield until the bond trades at par (100).', hint: 'A bond is worth par when investors ask for exactly what the coupon pays.', lock: ['coupon', 'years', 'shock'],
      test: (s, r) => Math.abs(r.price - 100) < 0.05, why: 'At par, the coupon already pays the full market yield, so there is nothing for a discount or a premium to make up.' },
    { id: 'long-duration', text: 'Push modified duration above 15.', hint: 'Duration is long when most of the money arrives late. What pays nothing until the end?', lock: ['yield', 'shock'],
      test: (s, r) => r.mod > 15, why: 'A long maturity and a small coupon push the average payment further out. The longer you wait for your money, the more a yield move hurts.' },
    { id: 'convexity', text: 'Make the duration estimate miss the true price by 5 points or more.', hint: 'The straight line and the curve agree for small moves. Try a large yield move on a long bond.', start: { shock: 50 },
      test: (s, r) => Math.abs(r.gap) >= 5, why: 'Duration is a straight line and the true price curves. The gap grows with the square of the yield move, and it always favors the holder.' },
    { id: 'premium', text: 'Build a bond that trades above 120 but would lose less than 5% if yields rose 1%.', hint: 'You need a premium, so the coupon must beat the yield by a lot, and a short enough life to limit duration.', start: { shock: 100 }, lock: ['shock'],
      test: (s, r) => r.price > 120 && r.change > -5, why: 'A fat coupon creates the premium, and it also pays you back sooner. Early cash keeps duration low, so a rise in yields does less harm.' },
  ],
  explain(k, s0, s1, r0, r1) {
    const p = `Price ${moved(r0.price, r1.price)} ${from(r0.price, r1.price, v => num(v, 2))}`, hi = up(s0[k], s1[k]);
    if (k === 'yield') return `${p}. The bond's payments are fixed, so when investors want a ${hi ? 'higher' : 'lower'} yield, the only thing that can adjust is the price.`;
    if (k === 'coupon') return `${p}, and duration ${moved(r0.mod, r1.mod)}. ${hi ? 'Bigger coupons bring money back sooner, which shortens duration.' : 'Smaller coupons leave more of the value in the final payment, which lengthens duration.'}`;
    if (k === 'years') { const at = Math.abs(s1.coupon - s1.yield) < 0.01; return `${p}. ${at ? 'Coupon equals yield, so maturity makes no difference to price.' : `The gap between coupon and yield now lasts ${hi ? 'longer' : 'less time'}, so price sits ${hi ? 'further from' : 'closer to'} par.`} Duration is ${num(r1.mod, 1)}.`; }
    return `If yields move ${bps(s1.shock)}, duration says ${pct(r1.estChange)} and the true answer is ${pct(r1.change)}. The gap is convexity: the curve bends away from the straight line.`;
  },
};

export const footballLab = {
  defaults: { offer: 22, ebitda: 150, netDebt: 250, shares: 50, current: 20, wacc: 10, leverage: 5 },
  model: M.football,
  inputs: [
    { key: 'offer', label: 'Your offer per share', min: 14, max: 36, step: 0.25, fmt: v => dollars(v), main: true },
    { key: 'ebitda', label: 'EBITDA', min: 100, max: 200, step: 5, fmt: v => money(v), main: true },
    { key: 'netDebt', label: 'Net debt', min: 0, max: 600, step: 25, fmt: v => money(v) },
    { key: 'wacc', label: 'WACC, midpoint', min: 8, max: 13, step: 0.25, fmt: v => pct(v, 2) },
    { key: 'leverage', label: 'Debt a PE firm can raise', min: 3, max: 7, step: 0.25, fmt: v => mult(v, 2) },
  ],
  challenges: [
    { id: 'premium-30', text: 'Offer a 30% to 40% premium that still sits inside the precedent deals range.', hint: 'Today the stock trades at $20. Take the premium off that price first, then check the precedents bar.', lock: ['ebitda', 'netDebt', 'wacc', 'leverage'],
      test: (s, r) => r.premium >= 30 && r.premium <= 40 && r.bars[2].inside, why: 'Precedent deals already include a premium for control, so a takeover offer often lands there even when it is above where peers trade.' },
    { id: 'beat-sponsor', text: 'Set the lowest offer you can that beats what a PE firm could pay, within $0.50.', hint: 'Find the right-hand end of the LBO bar. That is the most a PE firm can pay and still earn 20%.', lock: ['ebitda', 'netDebt', 'wacc', 'leverage'],
      test: (s, r) => s.offer > r.bars[4].hi && s.offer - r.bars[4].hi <= 0.5, why: 'A PE firm has to hit its target return, which caps its price. A strategic buyer only has to clear that cap, not the full value of the synergies.' },
    { id: 'three-ranges', text: 'Hold the offer at $26 and change the company until it falls inside at least three ranges.', hint: 'Most bars need to move right. EBITDA moves four of them at once. Then use the discount rate or PE firm debt to stretch one more.', start: { offer: 26 }, lock: ['offer'],
      test: (s, r) => s.offer === 26 && r.inside >= 3, why: 'Higher EBITDA lifts comps, precedents, DCF and LBO together. Several methods built on the same EBITDA are not independent opinions.' },
  ],
  explain(k, s0, s1, r0, r1) {
    if (k === 'offer') return `The offer is a ${pct(r1.premium, 0)} premium to the $20 share price, or ${mult(r1.multiple)} EBITDA. It falls inside ${r1.inside} of 5 ranges.`;
    if (k === 'ebitda') return `Four of the five bars moved ${up(s0[k], s1[k]) ? 'right' : 'left'} together, because each is built on EBITDA. The trading range is history, so it did not.`;
    if (k === 'netDebt') return `Net debt changes nothing about the business. It comes off every enterprise value method, so each $50M moves those bars by $1.00 a share.`;
    if (k === 'wacc') return `Only the DCF moved. A ${up(s0[k], s1[k]) ? 'higher' : 'lower'} discount rate makes the same cash flows worth ${up(s0[k], s1[k]) ? 'less' : 'more'} today.`;
    return `Only the LBO bar moved. ${up(s0[k], s1[k]) ? 'More' : 'Less'} debt changes the price a PE firm can reach while still earning 20% to 25%.`;
  },
};

/* ---- labs driven by events rather than sliders ---- */
export const evLab = {
  defaults: { price: 20, shares: 50, debt: 300, pref: 60, nci: 80, cash: 150, inv: 50, ebitda: 150, on: { debt: true, pref: true, nci: true, cash: true, inv: true } },
  model: M.evBridge,
  inputs: [
    { key: 'price', label: 'Share price', min: 5, max: 60, step: 0.5, fmt: v => dollars(v), main: true },
    { key: 'debt', label: 'Debt', min: 0, max: 1000, step: 10, fmt: v => money(v), main: true },
    { key: 'cash', label: 'Cash', min: 0, max: 1500, step: 10, fmt: v => money(v), main: true },
    { key: 'pref', label: 'Preferred stock', min: 0, max: 300, step: 10, fmt: v => money(v) },
    { key: 'nci', label: 'Noncontrolling interest', min: 0, max: 300, step: 10, fmt: v => money(v) },
    { key: 'inv', label: 'Minority investments', min: 0, max: 300, step: 10, fmt: v => money(v) },
  ],
  // Event challenges lock every slider: the only way through is to pick the right events.
  challenges: [
    { id: 'match-ebitda', text: "EBITDA includes all of a 70%-owned subsidiary, but none of the profit from a 20% stake. Switch on every line that EV needs to match it.", hint: 'Ask of each line: is it a claim on the business, or an asset whose income EBITDA leaves out?',
      start: { on: { debt: true, pref: false, nci: false, cash: true, inv: false } }, lock: ['price', 'debt', 'pref', 'nci', 'cash', 'inv', 'events'],
      test: s => M.EV_ITEMS.every(i => s.on[i.key]), why: 'EV must cover the same business that EBITDA covers. Add the outside slice of the subsidiary, take out the stake, and count preferred as a claim.' },
    { id: 'equity-only', text: 'Use events to raise equity value by $100M or more while EV stays where it is.', hint: 'New money has to come in from owners, and then sit there as cash.', lock: ['price', 'debt', 'pref', 'nci', 'cash', 'inv', 'on'],
      test: (s, r) => r.equity >= 1099.5 && Math.abs(r.ev - 1240) < 0.5, why: 'Stock issued for cash raises equity value and cash by the same amount. EV measures operations, and those did not change.' },
    { id: 'ev-only', text: 'Use events to raise EV by $100M while equity value stays where it is.', hint: 'Turn a non-operating asset into an operating one, at a fair price.', lock: ['price', 'debt', 'pref', 'nci', 'cash', 'inv', 'on'],
      test: (s, r) => r.ev >= 1339.5 && Math.abs(r.equity - 1000) < 0.5, why: 'Cash is subtracted from EV and operations are not. Spending cash on a business moves value into EV and leaves owners even.' },
    { id: 'equity-above-ev', text: 'Make equity value larger than enterprise value.', hint: 'EV is equity plus claims minus cash. What has to be bigger than all the claims?', lock: ['events', 'on'],
      test: (s, r) => r.equity > r.ev, why: 'Cash and investments now outweigh debt and the other claims. Many large technology companies look like this.' },
  ],
  explain(k, s0, s1, r0, r1) {
    if (k.startsWith('on.')) { const i = M.EV_ITEMS.find(x => x.key === k.slice(3)); return `${s1.on[i.key] ? 'Added' : 'Removed'} ${i.label.toLowerCase()}. ${i.why}`; }
    const e = `EV ${moved(r0.ev, r1.ev, 0.5)} ${from(r0.ev, r1.ev, v => money(v))}`, i = M.EV_ITEMS.find(x => x.key === k);
    if (k === 'price') return `${e}, matching the change in equity value. The other claims did not move, so the whole change belongs to shareholders.`;
    return s1.on[k] ? `${e}. ${i.why} Changing this line on its own is a what-if. In a real event another line moves with it.` : `${i.label} is switched off, so EV did not move.`;
  },
};

// Three-statement challenges look at the event just walked through: {id, r, score, of}
export const stmtChallenges = [
  { id: 'clean-sweep', text: 'Pick any event and call all five lines right before you see the answer.', hint: 'Work in order. Does it touch profit? Was cash paid? Then the balance sheet has to balance.', test: h => h.score === h.of, why: 'You traced the event in your head: profit first, then cash, then the balance sheet. That order works for any question of this kind.' },
  { id: 'poorer-but-cash', text: 'Find an event where net income falls but cash goes up.', hint: 'You need an expense that costs no cash today but still lowers the tax bill.', test: h => h.r.ni < 0 && h.r.cash > 0, why: 'A deductible expense with no cash cost lowers profit and tax at once. The tax saved is real cash.' },
  { id: 'silent-drain', text: 'Find an event that drains cash and leaves net income untouched.', hint: 'Not every payment is an expense. Think about buying assets or paying owners.', test: h => h.r.ni === 0 && h.r.cash < 0, why: 'Cash left without passing through the income statement. This is how a profitable company can still run out of money.' },
  { id: 'cash-not-equity', text: 'Find an event that raises cash without making the owners any richer.', hint: 'Equity must not move. So who gave the company the cash, and what is owed to them?', test: h => h.r.cash > 0 && h.r.equity === 0, why: 'The cash came with an obligation attached, so a liability rose by the same amount and equity stayed flat.' },
];

export const LOGIC = { 'time-value': timeValue, dcf: dcfLab, accretion: accretionLab, lbo: lboLab, bond: bondLab, 'football-field': footballLab, 'ev-bridge': evLab };
