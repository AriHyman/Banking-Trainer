import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/core/finance.js';
const near = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('time value', () => {
  near(F.pv({ fv: 121, rate: 0.1, years: 2 }), 100);
  near(F.fv({ pv: 100, rate: 0.1, years: 1, freq: 2 }), 110.25);
  near(F.npv(0.1, [-100, 60, 60]), 4.1322);
  near(F.annuity({ cash: 60, rate: 0.1, years: 2 }), 104.1322);
  near(F.annuity({ cash: 10, rate: 0, years: 3 }), 30);
  near(F.perpetuity({ cash: 5, rate: 0.1, growth: 0.05 }), 100);
  assert.ok(Number.isNaN(F.perpetuity({ cash: 5, rate: 0.03, growth: 0.03 })));
});
test('irr and moic', () => {
  near(F.irr([-100, 110]), 0.1);
  near(F.irr([-100, 0, 0, 0, 0, 200]), 0.148698, 1e-5);
  near(F.irr([-100, 60, 60]), 0.130662, 1e-5);
  near(F.irr([-100, 50]), -0.5);
  near(F.irr([-100, 0, 100]), 0, 1e-9);
  assert.ok(Number.isNaN(F.irr([100, 100])));
  assert.ok(Number.isNaN(F.irr([])));
  near(F.moic([-50, -50, 20, 230]), 2.5);
});
test('treasury stock method only counts in-the-money options', () => {
  const r = F.tsmDilution({ basicShares: 100, price: 50, options: [{ count: 10, strike: 20 }, { count: 10, strike: 60 }, { count: 5, strike: 50 }], rsus: 2 });
  near(r.dilutedShares, 108); near(r.equityValue, 5400);
  assert.deepEqual(r.tranches.map((t) => t.inTheMoney), [true, false, false]);
});
test('if-converted', () => {
  assert.deepEqual(F.ifConverted({ principal: 200, conversionPrice: 20, price: 25 }), { converts: true, newShares: 10, debt: 0 });
  assert.deepEqual(F.ifConverted({ principal: 200, conversionPrice: 20, price: 15 }), { converts: false, newShares: 0, debt: 200 });
});
test('EV bridge adds preferred and noncontrolling interest, and round-trips', () => {
  const a = { debt: 300, preferred: 50, minorityInterest: 40, cash: 100, investments: 20 };
  const f = F.evBridge({ equityValue: 1000, ...a, shares: 50 });
  near(f.ev, 1270); near(f.pricePerShare, 20); near(f.netDebt, 200);
  const b = F.evBridge({ ev: f.ev, ...a });
  near(b.equityValue, 1000);
  for (const { items } of [f, b]) near(items.slice(0, -1).reduce((t, i) => t + (i.kind === 'sub' ? -i.value : i.value), 0), items.at(-1).value);
});
test('discount rates', () => {
  near(F.capm({ riskFree: 0.04, beta: 1.2, erp: 0.05 }), 0.1);
  near(F.wacc({ equity: 70, debt: 30, costEquity: 0.1, costDebt: 0.06, taxRate: 0.25 }), 0.0835, 1e-9);
  near(F.wacc({ equity: 60, debt: 30, preferred: 10, costEquity: 0.1, costDebt: 0.06, costPreferred: 0.08, taxRate: 0.25 }), 0.0815, 1e-9);
  near(F.unleverBeta({ leveredBeta: 1.375, debtToEquity: 0.5, taxRate: 0.25 }), 1);
  near(F.releverBeta({ unleveredBeta: 1, debtToEquity: 1, taxRate: 0.25 }), 1.75);
});
test('DCF by hand: 100 flat then 0% growth at 10% is a perpetuity', () => {
  const d = F.dcf({ fcfs: [100, 100, 100], wacc: 0.1, terminalGrowth: 0, netDebt: 200, shares: 40 });
  near(d.ev, 1000); near(d.pricePerShare, 20); near(d.impliedGrowth, 0);
  // Mid-year with the growth method lifts everything by half a year.
  const m = F.dcf({ fcfs: [100, 100, 100], wacc: 0.1, terminalGrowth: 0, midYear: true });
  near(m.ev, 1000 * 1.1 ** 0.5); near(m.impliedGrowth, 0);
  // A multiple-based TV is still discounted three full years.
  const x = F.dcf({ fcfs: [100, 100, 100], wacc: 0.1, exitMultiple: 10, terminalEbitda: 133.1, midYear: true });
  near(x.pvTv, 1000);
});
test('DCF from drivers', () => {
  const d = F.dcf({ revenue: 1000, growth: [0.1, 0], ebitMargin: 0.2, taxRate: 0.25, daPct: 0.05, capexPct: 0.06, nwcPct: 0.1, years: 2, wacc: 0.1, exitMultiple: 8 });
  // Y1: rev 1100, EBIT 220, NOPAT 165, +55 -66 -10 = 144. Y2: rev 1100, no NWC = 154. EBITDA 275.
  near(d.years[0].fcf, 144); near(d.years[1].fcf, 154); near(d.tv, 2200);
  near(d.ev, 144 / 1.1 + (154 + 2200) / 1.21);
  assert.equal(F.dcf({ fcfs: [1], wacc: 0.03, terminalGrowth: 0.03 }).valid, false);
  near(F.impliedGrowth({ tv: F.terminalValue({ fcf: 100, rate: 0.1, growth: 0.03 }), fcf: 100, rate: 0.1 }), 0.03);
});
test('accretion / dilution', () => {
  const base = { acquirerNetIncome: 200, acquirerShares: 100, acquirerPrice: 30, targetNetIncome: 50, purchasePrice: 600 };
  const s = F.accretionDilution({ ...base, pctStock: 1 }); // pays 12x with 15x paper
  near(s.newShares, 20); near(s.proFormaEps, 250 / 120); near(s.purchasePE, 12); near(s.acquirerPE, 15);
  // 300 cash at 4% and 300 debt at 8%, taxed at 25%: costs 9 and 18.
  const m = F.accretionDilution({ ...base, pctCash: 0.5, pctDebt: 0.5, cashYield: 0.04, debtRate: 0.08, synergies: 20, intangibles: 100, amortYears: 10 });
  near(m.proFormaNetIncome, 200 + 50 - 9 - 18 + 15 - 7.5); near(m.accretionPct, 30.5 / 200);
  assert.equal(F.accretionDilution({ ...base, pctDebt: 1, intangibles: 100 }).amortizationAfterTax, 0);
  // Feeding breakeven synergies back in gives exactly zero accretion.
  const d = { ...base, purchasePrice: 1500, pctStock: 1 };
  near(F.accretionDilution({ ...d, synergies: F.accretionDilution(d).breakevenSynergies }).accretionPct, 0, 1e-9);
});
test('goodwill', () => {
  const g = F.goodwill({ purchasePrice: 1000, bookEquity: 400, existingGoodwill: 50, writeUps: 100, taxRate: 0.25 });
  near(g.dtl, 25); near(g.goodwill, 575);
});
test('LBO by hand', () => {
  // 100 EBITDA, 10x, 5x debt at 10%, no D&A or capex, 25% tax. Y1: (100-50)*.75 = 37.5. Y2: (100-46.25)*.75 = 40.3125.
  const r = F.lbo({ ebitda: 100, entryMultiple: 10, leverage: 5, interestRate: 0.1, years: 2 });
  near(r.schedule[0].paydown, 37.5); near(r.schedule[1].fcf, 40.3125); near(r.exit.equity, 1000 - 500 + 77.8125);
  near(r.moic, 1.155625); near(r.irr, Math.sqrt(1.155625) - 1);
});
test('LBO invariants across many cases', () => {
  for (const growth of [-0.1, 0, 0.1]) for (const leverage of [0, 4, 7]) for (const exitMultiple of [7, 9, 11]) for (const sweep of [0.5, 1]) {
    const r = F.lbo({ ebitda: 100, entryMultiple: 9, exitMultiple, leverage, interestRate: 0.1, growth, da: 20, capex: 30, nwcIncrease: 5, fees: 20, minCash: 10, sweep });
    near(r.sources.debt + r.sources.equity, r.uses.total);
    if (r.exit.equity > 0) near(Object.values(r.valueCreation).reduce((a, b) => a + b, 0), r.exit.equity - r.equity, 1e-6);
    r.schedule.forEach((y) => { assert.ok(y.cash >= -1e-9 && y.closingDebt >= -1e-9 && y.taxes >= 0); near(y.openingDebt - y.paydown, y.closingDebt); });
  }
  const top = F.maxPrice({ exitEquity: 248.832, targetIrr: 0.2, years: 5, debt: 300 });
  near(top.equity, 100); near(top.price, 400);
});
test('bonds', () => {
  near(F.bondPrice({ couponRate: 0.05, ytm: 0.05, years: 7 }), 100);
  near(F.bondPrice({ couponRate: 0.05, ytm: 0.06, years: 2, freq: 1 }), 98.1666);
  for (const price of [70, 95, 100, 130]) near(F.bondPrice({ couponRate: 0.06, ytm: F.ytm({ price, couponRate: 0.06, years: 10 }), years: 10 }), price, 1e-6);
  near(F.approxYtm({ price: 90, couponRate: 0.05, years: 5 }), 7 / 95);
  const z = F.duration({ couponRate: 0, ytm: 0.05, years: 5, freq: 1 });
  near(z.macaulay, 5); near(z.modified, 5 / 1.05);
  near(F.convexity({ couponRate: 0, ytm: 0.05, years: 5, freq: 1 }), 30 / 1.1025);
  // Duration and convexity against the real price move.
  const b = { couponRate: 0.06, ytm: 0.05, years: 10 }, d = F.duration(b), dy = 0.01;
  near(F.bondPrice({ ...b, ytm: 0.06 }) / d.price - 1, F.priceMove({ modifiedDuration: d.modified, convexity: F.convexity(b), dy }), 0.0005);
});
test('every three-statement shock balances and ties', () => {
  for (const kind of Object.keys(F.SHOCKS)) for (const t of [0, 0.25, 0.4]) {
    const r = F.threeStatementShock(kind, 100, t), get = (s, l) => r.lines.find((x) => x.s === s && x.label === l)?.answer;
    assert.ok(r.balanced, kind);
    near(get('BS', 'Cash'), get('CFS', 'Net change in cash'));
    near(get('IS', 'Net income'), get('CFS', 'Net income'));
    near(r.lines.filter((x) => x.s === 'CFS' && x.label !== 'Net change in cash').reduce((a, x) => a + x.answer, 0), r.cash);
    assert.equal(new Set(r.lines.map((x) => x.s + x.label)).size, r.lines.length, `${kind} repeats a line`);
  }
  const d = F.threeStatementShock('depreciation', 10, 0.4);
  assert.deepEqual([d.netIncome, d.cash, d.assets], [-6, 4, -6]);
  const g = F.threeStatementShock('goodwill-impairment', 100);
  assert.deepEqual([g.netIncome, g.cash, g.assets], [-100, 0, -100]);
  assert.equal(F.threeStatementShock('pik-interest', 10).cash, 2.5);
  assert.throws(() => F.threeStatementShock('nope', 1));
});
