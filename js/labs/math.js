// Models behind the labs and games: thin wrappers that turn slider settings into calls to finance.js.
// Pure: no DOM, no state. Rates go in and come out as whole percents (10 means 10%).
import * as F from '../core/finance.js';
export const TAX = 25;

export const range = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);
export const sum = a => a.reduce((x, y) => x + y, 0);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const pvFlows = (flows, r) => F.npv(r / 100, flows);

/* ---- time value ---- */
export function timeValue({ cost, cash, years, exit, rate }) {
  const flows = [-cost, ...range(years, 1).map(t => cash + (t === years ? exit : 0))];
  const pvs = flows.map((c, t) => c / (1 + rate / 100) ** t);
  const total = sum(flows) + cost;
  return { flows, pvs, npv: sum(pvs), irr: total <= 0 ? -100 : F.irr(flows) * 100, multiple: total / cost, total, pvIn: sum(pvs) + cost };
}

/* ---- three statements ---- notes run in order: income statement, cash flow statement, balance sheet. */
export const EVENTS = [
  { id: 'dep', kind: 'depreciation', title: 'Depreciation rises', q: a => `Depreciation goes up by $${a}M.`,
    notes: ['The extra expense cuts pre-tax income, and a smaller tax bill softens the blow.', 'No cash was paid for the expense, so all of it comes back. What is left is the tax saved.', 'PP&E falls by the full charge, cash rises by the tax saved, and retained earnings fall by the lost net income.'] },
  { id: 'inv', kind: 'buy-inventory', title: 'Buy inventory with cash', q: a => `The company buys $${a}M of inventory with cash. Nothing has been sold yet.`,
    notes: ['Nothing moves. Inventory becomes an expense (cost of goods sold) only when it is sold.', 'Cash went out for stock on the shelf, so the working capital line is negative.', 'One asset turned into another. Total assets do not change.'] },
  { id: 'capex', kind: 'capex', title: 'Buy equipment with cash', q: a => `The company buys $${a}M of equipment with cash on the last day of the year.`,
    notes: ['Nothing yet. The cost reaches the income statement later, a slice at a time, as depreciation.', 'The purchase is an investing outflow, so cash from operations does not move.', 'Cash became PP&E. Total assets do not change.'] },
  { id: 'debt', kind: 'debt-raise', title: 'Issue debt', q: a => `The company borrows $${a}M on the last day of the year.`,
    notes: ['Nothing on day one. Interest will show up as time passes.', 'Borrowing is a financing inflow.', 'Cash is up and debt is up. Owners are no richer, so equity stays put.'] },
  { id: 'wd', kind: 'inventory-writedown', title: 'Write down inventory', q: a => `The company writes down inventory by $${a}M. Assume the loss is tax deductible now.`,
    notes: ['The loss is an expense, so pre-tax income falls and tax falls with it.', 'The loss was not cash, so it comes back. The tax saving is what remains.', 'Inventory falls by the full amount, cash rises by the tax saved, and retained earnings take the after-tax loss.'] },
  { id: 'gw', kind: 'goodwill-impairment', title: 'Impair goodwill', q: a => `The company impairs goodwill by $${a}M. The loss is not tax deductible.`,
    notes: ['The whole charge hits net income. With no deduction, there is no tax saving.', 'It was not cash, so the whole charge comes back. Cash does not move at all.', 'Goodwill and retained earnings fall by the same amount. This is why impairments are called paper losses.'] },
  { id: 'sbc', kind: 'sbc', title: 'Pay staff in stock', q: a => `The company records $${a}M of stock-based compensation. Assume it is tax deductible.`,
    notes: ['Pay is an expense even when it is paid in shares.', 'No cash left the building, so it is added back. The tax saving stays.', 'Paid-in capital rises by the full award and retained earnings fall by the after-tax cost. Net, equity rises by the tax saved.'] },
  { id: 'accr', kind: 'accrued-expense', title: 'Accrue an expense', q: a => `Staff earn $${a}M of bonuses this year that will be paid next year.`,
    notes: ['The work was done this year, so the expense lands this year.', 'The bill has not been paid, so the rise in the liability adds the expense back.', 'A new liability appears, cash is up by the tax saved, and retained earnings absorb the after-tax cost.'] },
  { id: 'defrev', kind: 'deferred-revenue', title: 'Collect cash in advance', q: a => `A customer prepays $${a}M for a service due next year. Ignore tax on the prepayment.`,
    notes: ['Nothing moves. Revenue waits until the service is delivered.', 'The cash is real, so the rise in deferred revenue is an operating inflow.', 'Cash is up, and so is a liability: the company owes the customer a service.'] },
  { id: 'earn', kind: 'deferred-revenue-earned', title: 'Deliver on a prepayment', q: a => `The company delivers a service the customer paid $${a}M for last year. Tax is due now.`,
    notes: ['The service is delivered, so revenue is earned and taxed.', 'The cash came in last year. Taking out the full amount leaves only the tax payment.', 'The obligation is gone, cash falls by the tax, and retained earnings rise by the profit.'] },
  { id: 'credit', kind: 'credit-sale', title: 'Sell on credit', q: a => `The company sells $${a}M of services on credit. Assume no extra costs.`,
    notes: ['The sale counts when it is made, not when the customer pays.', 'No cash has arrived, so the receivable is taken out. The tax is still due, so cash falls.', 'Receivables rise, cash falls by the tax, and retained earnings take the profit.'] },
  { id: 'div', kind: 'dividend', title: 'Pay a dividend', q: a => `The company pays its owners a $${a}M dividend.`,
    notes: ['Nothing moves. A dividend is a share-out of profit, not a cost of earning it.', 'It is a financing outflow, so operating cash flow is untouched.', 'Cash falls, and retained earnings fall by the same amount.'] },
  { id: 'cost', kind: 'cash-expense', title: 'Rent goes up', q: a => `The company pays $${a}M more rent in cash.`,
    notes: ['Rent is an expense and it is tax deductible.', 'It was paid in cash, so nothing is added back.', 'Cash and retained earnings both fall by the after-tax cost.'] },
];
export const eventById = id => EVENTS.find(e => e.id === id);

export function runEvent(id, amount) {
  const r = F.threeStatementShock(eventById(id).kind, amount, TAX / 100);
  return { lines: r.lines, ni: r.netIncome, cfo: r.cashFromOperations, cash: r.cash, totalA: r.assets, totalLE: r.liabilitiesEquity, equity: r.equityChange, balanced: r.balanced };
}
export const KEY_LINES = [['ni', 'Net income'], ['cfo', 'Cash from operations'], ['cash', 'Cash'], ['totalA', 'Total assets'], ['equity', "Shareholders' equity"]];
export const dir = v => Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down';

/* ---- equity value to enterprise value ---- */
export const EV_ITEMS = [
  { key: 'debt', label: 'Debt', sign: 1, why: 'Lenders have a claim on the business too, so a buyer takes on their share.' },
  { key: 'pref', label: 'Preferred stock', sign: 1, why: 'Preferred holders are paid before common holders, so they count as another claim.' },
  { key: 'nci', label: 'Noncontrolling interest', sign: 1, why: 'EBITDA includes all of a part-owned subsidiary, so EV must include the slice other people own.' },
  { key: 'cash', label: 'Cash', sign: -1, why: 'Cash is not part of operations, and a buyer could use it to pay part of the price.' },
  { key: 'inv', label: 'Minority investments', sign: -1, why: 'EBITDA leaves out income from stakes the company does not control, so EV leaves out their value.' },
];
export function evBridge(s) {
  const equity = s.price * s.shares, v = k => s.on[k] ? s[k] : 0;
  const { ev } = F.evBridge({ equityValue: equity, debt: v('debt'), preferred: v('pref'), minorityInterest: v('nci'), cash: v('cash'), investments: v('inv') });
  const items = EV_ITEMS.filter(i => v(i.key)).map(i => ({ ...i, value: i.sign * s[i.key] }));
  return { equity, items, ev, multiple: ev / s.ebitda, netDebt: s.debt - s.cash };
}
// Each event changes the balance sheet and equity value by A. Share count and price are kept consistent.
const eqTo = (s, value, shares = s.shares) => ({ shares, price: value / shares });
export const EV_EVENTS = [
  { id: 'raise', title: 'Borrow $100M', run: s => ({ debt: s.debt + 100, cash: s.cash + 100 }), moves: 'neither', why: 'Debt adds 100 and the new cash takes 100 away. The business is the same, so neither value moves.' },
  { id: 'issue', title: 'Issue $100M of stock', run: s => ({ cash: s.cash + 100, ...eqTo(s, s.price * s.shares + 100, s.shares + 100 / s.price) }), moves: 'equity', why: 'Equity rises by 100, and so does the cash that is subtracted. EV follows operations, which did not change.' },
  { id: 'divi', title: 'Pay a $100M dividend', can: s => s.cash >= 100, run: s => ({ cash: s.cash - 100, ...eqTo(s, s.price * s.shares - 100) }), moves: 'equity', why: 'Owners took 100 out, so equity falls by 100. There is 100 less cash to subtract, so EV stays put.' },
  { id: 'repay', title: 'Repay $100M of debt', can: s => s.cash >= 100 && s.debt >= 100, run: s => ({ debt: s.debt - 100, cash: s.cash - 100 }), moves: 'neither', why: 'Debt and cash fall together. Net debt is unchanged, so both values hold.' },
  { id: 'buyco', title: 'Buy a business for $100M cash', can: s => s.cash >= 100, run: s => ({ cash: s.cash - 100, ebitda: s.ebitda + 12.5 }), moves: 'ev', why: 'Cash turned into operations. At a fair price owners are no better off, so equity holds and EV rises by 100.' },
  { id: 'good', title: 'Win a contract worth $100M', run: s => ({ ebitda: s.ebitda + 12.5, ...eqTo(s, s.price * s.shares + 100) }), moves: 'both', why: 'Operations are worth 100 more. Lenders are owed the same, so the whole gain goes to shareholders.' },
];

/* ---- DCF ---- */
export function dcf(s) {
  const r = F.dcf({ revenue: s.revenue, growth: s.growth / 100, ebitMargin: s.margin / 100, daPct: 0.04, capexPct: s.capex / 100, nwcPct: 0.1, taxRate: TAX / 100,
    wacc: s.wacc / 100, terminalGrowth: s.tg / 100, exitMultiple: s.method === 'multiple' ? s.exitMult : undefined, netDebt: s.netDebt, shares: s.shares });
  return { rows: r.years, tv: r.tv, pvTv: r.pvTv, pvFcf: r.pvFcf, ev: r.ev, equity: r.equityValue, price: r.pricePerShare, tvShare: r.tvShare * 100, valid: r.valid,
    impliedG: r.impliedGrowth * 100, impliedMult: r.impliedMultiple };
}
export function dcfGrid(s) {
  const cols = s.method === 'multiple' ? [-2, -1, 0, 1, 2].map(d => ({ exitMult: s.exitMult + d })) : [-1, -0.5, 0, 0.5, 1].map(d => ({ tg: s.tg + d }));
  const rows = [-1, -0.5, 0, 0.5, 1].map(d => s.wacc + d);
  return { cols, rows, cells: rows.map(wacc => cols.map(c => dcf({ ...s, ...c, wacc }).price)) };
}

/* ---- accretion / dilution ----  buyer earns 500 on 250M shares, target earns 100 */
export const DEAL = { buyerNI: 500, buyerShares: 250, targetNI: 100 };
export function accretion(s) {
  const t = 1 - TAX / 100, { buyerNI, buyerShares, targetNI } = DEAL;
  const debtPct = Math.max(0, 100 - s.stockPct - s.cashPct), eps0 = buyerNI / buyerShares, paid = targetNI * s.sellerPE;
  const r = F.accretionDilution({ acquirerNetIncome: buyerNI, acquirerShares: buyerShares, acquirerPrice: eps0 * s.buyerPE, targetNetIncome: targetNI, purchasePrice: paid,
    pctCash: s.cashPct / 100, pctDebt: debtPct / 100, pctStock: s.stockPct / 100, cashYield: s.cashYield / 100, debtRate: s.debtRate / 100, taxRate: TAX / 100, synergies: s.synergies });
  const cost = { debt: s.debtRate * t, cash: s.cashYield * t, stock: 100 / s.buyerPE };
  const blended = (debtPct * cost.debt + s.cashPct * cost.cash + s.stockPct * cost.stock) / 100;
  return { debtPct, eps0, eps: r.proFormaEps, price: eps0 * s.buyerPE, paid, debt: r.debtIssued, cash: r.cashUsed, stock: r.stockIssued, newShares: r.newShares, shares: r.proFormaShares,
    interest: r.debtInterest, lost: r.forgoneInterest, syn: r.synergiesAfterTax, ni: r.proFormaNetIncome, cost, blended,
    yield: 100 / s.sellerPE, yieldSyn: (targetNI + r.synergiesAfterTax) / paid * 100, accretion: r.accretionPct * 100,
    synNeeded: r.breakevenSynergies, breakevenPE: blended > 0 ? (targetNI + r.synergiesAfterTax) / blended : Infinity };
}

/* ---- LBO ---- interest on opening debt, all free cash repays debt, no fees */
export function lbo(s) {
  const years = s.years ?? 5, rev0 = s.revenue ?? 500, g = s.growth / 100;
  const revs = range(years + 1).map(t => rev0 * (1 + g) ** t);
  const ebitda = revs.map((r, t) => r * (s.margin + (s.marginUp ?? 0) * t / years) / 100);
  const r = F.lbo({ ebitda: ebitda[0], entryMultiple: s.entry, exitMultiple: s.exit, leverage: s.leverage, interestRate: s.rate / 100, years, taxRate: TAX / 100,
    growth: range(years, 1).map(t => ebitda[t] / ebitda[t - 1] - 1), da: revs.slice(1).map(x => x * 0.03),
    capex: revs.slice(1).map(x => x * (s.capex ?? 3) / 100), nwcIncrease: range(years, 1).map(t => (revs[t] - revs[t - 1]) * 0.1) });
  const x = r.exit, v = r.valueCreation;
  return { e0: ebitda[0], ev0: r.uses.price, debt0: r.sources.debt, eq0: r.equity, rows: r.schedule.map((y, i) => ({ ...y, rev: revs[i + 1] })), e1: x.ebitda, ev1: x.ev, net1: x.netDebt,
    eq1: x.equity, wiped: x.equity <= 0, moic: r.moic, irr: r.irr * 100, coverage: ebitda[0] / (r.sources.debt * s.rate / 100 || 1e-9),
    parts: { growth: v.ebitdaGrowth, multiple: v.multipleExpansion, paydown: v.debtPaydown }, gain: x.ev - x.netDebt - r.equity };
}
// Debt is set by EBITDA, not by price, so the exit cheque is the same at any entry price.
export function maxPrice(s, hurdle) {
  const run = lbo({ ...s, entry: s.leverage + 1 });
  const { equity, price } = F.maxPrice({ exitEquity: run.eq1, targetIrr: hurdle / 100, years: s.years ?? 5, debt: run.debt0 });
  return { exitEquity: run.eq1, equity, debt: run.debt0, price, multiple: price / run.e0, run };
}

/* ---- bonds ---- semiannual, per 100 of face */
export const bondPrice = (coupon, years, y) => F.bondPrice({ couponRate: coupon / 100, ytm: y / 100, years });
export function bond({ coupon, years, yield: y, shock }) {
  const a = { couponRate: coupon / 100, ytm: y / 100, years }, d = F.duration(a), price = d.price, convexity = F.convexity(a);
  const y2 = Math.max(0.01, y + shock / 100), dy = (y2 - y) / 100;
  const actual = bondPrice(coupon, years, y2), estimate = price * (1 + F.priceMove({ modifiedDuration: d.modified, dy }));
  return { price, mod: d.modified, convexity, y2, actual, estimate, gap: actual - estimate, change: (actual / price - 1) * 100, estChange: (estimate / price - 1) * 100, currentYield: coupon / price * 100 };
}

/* ---- football field ---- */
export function football(s) {
  const mult = (label, lo, hi, note) => ({ label, lo: (lo * s.ebitda - s.netDebt) / s.shares, hi: (hi * s.ebitda - s.netDebt) / s.shares, note });
  const base = { revenue: 1000, growth: 6, margin: s.ebitda / 10 - 4, capex: 4.5, tg: 2.5, method: 'growth', netDebt: s.netDebt, shares: s.shares };
  const d = w => dcf({ ...base, wacc: w }).price;
  const deal = { revenue: 1000, margin: s.ebitda / 10, growth: 6, capex: 3.5, leverage: s.leverage, rate: 9, exit: 10 };
  const l = h => (maxPrice(deal, h).price - s.netDebt) / s.shares;
  const bars = [
    { label: '52-week trading range', lo: 17, hi: 24.5, note: 'what holders could have sold for in the past year' },
    mult('Comparable companies', 8, 10, '8.0x to 10.0x EBITDA, no control premium'),
    mult('Precedent deals', 9.5, 12, '9.5x to 12.0x EBITDA, control premium included'),
    { label: 'DCF', lo: d(s.wacc + 1), hi: d(s.wacc - 1), note: `WACC ${s.wacc - 1}% to ${s.wacc + 1}%` },
    { label: 'LBO ability to pay', lo: l(25), hi: l(20), note: 'PE firm needs 20% to 25% a year' },
  ].map(b => ({ ...b, inside: s.offer >= b.lo && s.offer <= b.hi, below: s.offer < b.lo }));
  const equity = s.offer * s.shares, ev = equity + s.netDebt;
  return { bars, inside: bars.filter(b => b.inside).length, premium: (s.offer / s.current - 1) * 100, equity, ev, multiple: ev / s.ebitda, base, deal };
}
