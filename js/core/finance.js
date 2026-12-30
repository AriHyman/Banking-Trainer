// Pure finance maths shared by the generators, labs, games and tests. No DOM, no state.
// Conventions: rates are decimals (0.1 = 10%), money is $M, shares are millions, flows[0] is today (t = 0).

const sum = (a) => a.reduce((x, y) => x + y, 0);
/** Read year i (0-based) of a number-or-array input. The last array entry carries forward. */
const at = (v, i, fallback = 0) => (Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v) ?? fallback;

// ---------------------------------------------------------------- time value

/** Present value. @param {{fv:number, rate:number, years:number, freq?:number}} a */
export const pv = ({ fv, rate, years, freq = 1 }) => fv / (1 + rate / freq) ** (years * freq);
/** Future value. @param {{pv:number, rate:number, years:number, freq?:number}} a */
export const fv = ({ pv, rate, years, freq = 1 }) => pv * (1 + rate / freq) ** (years * freq);
/** NPV. flows[0] is NOT discounted (it happens today). @param {number} rate @param {number[]} flows */
export const npv = (rate, flows) => flows.reduce((t, f, i) => t + f / (1 + rate) ** i, 0);
/** Value today of a perpetuity whose first payment, `cash`, arrives in one year. NaN if rate <= growth. */
export const perpetuity = ({ cash, rate, growth = 0 }) => (rate > growth ? cash / (rate - growth) : NaN);
/** Value today of level payments at the end of each year. */
export const annuity = ({ cash, rate, years }) => (rate === 0 ? cash * years : (cash * (1 - (1 + rate) ** -years)) / rate);

/** IRR as a decimal, by bisection. NaN when the flows never change sign. @param {number[]} flows */
export function irr(flows) {
  if (!flows.some((f) => f > 0) || !flows.some((f) => f < 0)) return NaN;
  const grid = [-0.9999, -0.9, -0.5, -0.2, 0, 0.1, 0.2, 0.3, 0.5, 1, 2, 5, 10, 100, 1000];
  // Search outward from zero so the economically sensible root wins if there is more than one.
  const order = grid.slice(1).map((hi, i) => [grid[i], hi]).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]));
  for (let [lo, hi] of order) {
    const a = npv(lo, flows), b = npv(hi, flows);
    if (a === 0) return lo;
    if (b === 0) return hi;
    if (a * b > 0) continue;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2, m = npv(mid, flows);
      if (m === 0) return mid;
      if (m * a > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  return NaN;
}
/** Multiple of invested capital: money out over money in. @param {number[]} flows */
export const moic = (flows) => sum(flows.filter((f) => f > 0)) / -sum(flows.filter((f) => f < 0));
/** IRR when there is one cheque in and one cheque out. */
export const irrFromMoic = ({ moic, years }) => moic ** (1 / years) - 1;

// ---------------------------------------------------------------- shares and enterprise value

/**
 * Treasury stock method. Only in-the-money tranches count (price > strike).
 * @param {{basicShares:number, price:number, options?:{count:number,strike:number}[], rsus?:number}} a
 * @returns {{dilutedShares:number, netNewShares:number, equityValue:number, tranches:object[]}}
 */
export function tsmDilution({ basicShares, price, options = [], rsus = 0 }) {
  const tranches = options.map((o) => {
    const inTheMoney = price > o.strike;
    const issued = inTheMoney ? o.count : 0;
    const proceeds = issued * o.strike;
    const repurchased = issued ? proceeds / price : 0;
    return { ...o, inTheMoney, issued, proceeds, repurchased, net: issued - repurchased };
  });
  const netNewShares = sum(tranches.map((t) => t.net)) + rsus;
  const dilutedShares = basicShares + netNewShares;
  return { dilutedShares, netNewShares, equityValue: dilutedShares * price, tranches };
}

/**
 * Convertible debt, if-converted: in the money it is shares (and leaves debt), otherwise it is debt.
 * @param {{principal:number, conversionPrice:number, price:number}} a
 */
export function ifConverted({ principal, conversionPrice, price }) {
  const converts = price > conversionPrice;
  return { converts, newShares: converts ? principal / conversionPrice : 0, debt: converts ? 0 : principal };
}

const BRIDGE = [['debt', 'Debt', 1], ['leases', 'Leases', 1], ['pensions', 'Unfunded pensions', 1], ['preferred', 'Preferred stock', 1],
  ['minorityInterest', 'Noncontrolling interest', 1], ['cash', 'Cash', -1], ['investments', 'Equity investments', -1]];
/**
 * Walk between equity value and enterprise value. Give either `equityValue` or `ev`; the other is solved.
 * @param {{equityValue?:number, ev?:number, debt?:number, leases?:number, pensions?:number, preferred?:number,
 *   minorityInterest?:number, cash?:number, investments?:number, shares?:number}} a
 * @returns {{equityValue:number, ev:number, netDebt:number, adjustments:number, pricePerShare:number|undefined,
 *   items:{label:string,value:number,kind:'total'|'add'|'sub'}[]}} items suit a `bridge` visual
 */
export function evBridge(a) {
  const parts = BRIDGE.map(([k, label, sign]) => ({ label, value: a[k] || 0, sign })).filter((p) => p.value);
  const adjustments = sum(parts.map((p) => p.sign * p.value));
  const forward = a.equityValue !== undefined;
  const equityValue = forward ? a.equityValue : a.ev - adjustments;
  const ev = forward ? equityValue + adjustments : a.ev;
  const eq = { label: 'Equity value', value: equityValue, kind: 'total' }, en = { label: 'Enterprise value', value: ev, kind: 'total' };
  const mid = parts.map((p) => ({ label: p.label, value: p.value, kind: p.sign * (forward ? 1 : -1) > 0 ? 'add' : 'sub' }));
  return { equityValue, ev, adjustments, netDebt: (a.debt || 0) - (a.cash || 0), pricePerShare: a.shares ? equityValue / a.shares : undefined, items: forward ? [eq, ...mid, en] : [en, ...mid, eq] };
}

// ---------------------------------------------------------------- discount rates

/** Cost of equity. @param {{riskFree:number, beta:number, erp:number, sizePremium?:number}} a */
export const capm = ({ riskFree, beta, erp, sizePremium = 0 }) => riskFree + beta * erp + sizePremium;
/** @param {{equity:number, debt:number, preferred?:number, costEquity:number, costDebt:number, costPreferred?:number, taxRate:number}} a costs are pre-tax */
export function wacc({ equity, debt, preferred = 0, costEquity, costDebt, costPreferred = 0, taxRate }) {
  return (equity * costEquity + debt * costDebt * (1 - taxRate) + preferred * costPreferred) / (equity + debt + preferred);
}
/** @param {{leveredBeta:number, debtToEquity:number, taxRate:number}} a */
export const unleverBeta = ({ leveredBeta, debtToEquity, taxRate }) => leveredBeta / (1 + debtToEquity * (1 - taxRate));
/** @param {{unleveredBeta:number, debtToEquity:number, taxRate:number}} a */
export const releverBeta = ({ unleveredBeta, debtToEquity, taxRate }) => unleveredBeta * (1 + debtToEquity * (1 - taxRate));

// ---------------------------------------------------------------- DCF

/** Unlevered FCF. `nwcIncrease` is a use of cash when positive. */
export const ufcf = ({ ebit, taxRate, da, capex, nwcIncrease }) => ebit * (1 - taxRate) + da - capex - nwcIncrease;
/** Terminal value at year N from year N's cash flow, or from N's metric and a multiple. */
export const terminalValue = ({ fcf, rate, growth, metric, multiple }) =>
  (multiple !== undefined ? metric * multiple : perpetuity({ cash: fcf * (1 + growth), rate, growth }));
/** Perpetual growth implied by a terminal value at year N, given year N's cash flow. */
export const impliedGrowth = ({ tv, fcf, rate }) => (tv * rate - fcf) / (tv + fcf);

/**
 * DCF. Pass `fcfs` directly, or drivers to build them from revenue. Growth, margin and % inputs can be arrays by year.
 * Mid-year: flows and a growth-method TV discount half a year less; a multiple-method TV always discounts the full N years.
 * @param {{fcfs?:number[], revenue?:number, growth?:number|number[], ebitMargin?:number|number[], daPct?:number|number[],
 *   capexPct?:number|number[], nwcPct?:number|number[], taxRate?:number, years?:number, wacc:number, terminalGrowth?:number,
 *   exitMultiple?:number, terminalEbitda?:number, midYear?:boolean, netDebt?:number, shares?:number}} a
 *   nwcPct is NWC investment as a % of the CHANGE in revenue. exitMultiple (EV/EBITDA) wins over terminalGrowth.
 * @returns {{years:object[], pvFcf:number, tv:number, pvTv:number, tvShare:number, ev:number, equityValue:number,
 *   pricePerShare:number|undefined, impliedGrowth:number, impliedMultiple:number|undefined, valid:boolean}}
 */
export function dcf(a) {
  const { taxRate = 0.25, wacc: r, midYear = false, netDebt = 0, shares } = a;
  const n = a.fcfs ? a.fcfs.length : a.years ?? 5;
  let prev = a.revenue;
  const years = Array.from({ length: n }, (_, i) => {
    const row = { year: i + 1 };
    if (a.fcfs) row.fcf = a.fcfs[i];
    else {
      row.revenue = prev * (1 + at(a.growth, i));
      row.ebit = row.revenue * at(a.ebitMargin, i);
      row.taxes = row.ebit * taxRate;
      row.nopat = row.ebit - row.taxes;
      row.da = row.revenue * at(a.daPct, i);
      row.ebitda = row.ebit + row.da;
      row.capex = row.revenue * at(a.capexPct, i);
      row.nwcIncrease = (row.revenue - prev) * at(a.nwcPct, i);
      row.fcf = row.nopat + row.da - row.capex - row.nwcIncrease;
      prev = row.revenue;
    }
    row.period = midYear ? i + 0.5 : i + 1;
    row.factor = 1 / (1 + r) ** row.period;
    row.pv = row.fcf * row.factor;
    return row;
  });
  const last = years[n - 1], byMultiple = a.exitMultiple !== undefined && a.exitMultiple !== null;
  const ebitda = a.terminalEbitda ?? last.ebitda;
  const tv = byMultiple ? ebitda * a.exitMultiple : terminalValue({ fcf: last.fcf, rate: r, growth: a.terminalGrowth ?? 0 });
  const tvPeriod = !byMultiple && midYear ? n - 0.5 : n;
  const pvTv = tv / (1 + r) ** tvPeriod, pvFcf = sum(years.map((y) => y.pv)), ev = pvFcf + pvTv;
  // Put the TV on a year-end basis so the two methods cross-check on the same footing.
  const tvYearEnd = !byMultiple && midYear ? tv * (1 + r) ** 0.5 : tv;
  const cashBasis = midYear ? last.fcf * (1 + r) ** 0.5 : last.fcf;
  return { years, pvFcf, tv, pvTv, tvShare: pvTv / ev, ev, equityValue: ev - netDebt, pricePerShare: shares ? (ev - netDebt) / shares : undefined,
    impliedGrowth: impliedGrowth({ tv: tvYearEnd, fcf: cashBasis, rate: r }), impliedMultiple: ebitda ? tvYearEnd / ebitda : undefined, valid: Number.isFinite(ev) };
}

// ---------------------------------------------------------------- M&A

/**
 * Accretion / dilution. The mix (pctCash + pctDebt + pctStock) must sum to 1. Fees are left out unless given as `annualOtherCost`.
 * @param {{acquirerNetIncome:number, acquirerShares:number, acquirerPrice:number, targetNetIncome:number, purchasePrice:number,
 *   pctCash?:number, pctDebt?:number, pctStock?:number, cashYield?:number, debtRate?:number, taxRate?:number,
 *   synergies?:number, intangibles?:number, amortYears?:number, annualOtherCost?:number}} a
 *   purchasePrice = equity purchase price; synergies are pre-tax; intangibles amortize straight-line over amortYears if both given.
 * @returns {object} each P&L piece, plus breakevenSynergies (pre-tax; negative means cushion)
 */
export function accretionDilution({ acquirerNetIncome, acquirerShares, acquirerPrice, targetNetIncome, purchasePrice, pctCash = 0, pctDebt = 0,
  pctStock = 0, cashYield = 0, debtRate = 0, taxRate = 0.25, synergies = 0, intangibles = 0, amortYears = 0, annualOtherCost = 0 }) {
  const cashUsed = purchasePrice * pctCash, debtIssued = purchasePrice * pctDebt, stockIssued = purchasePrice * pctStock;
  const k = 1 - taxRate;
  const newShares = stockIssued / acquirerPrice;
  const forgoneInterest = cashUsed * cashYield * k, debtInterest = debtIssued * debtRate * k;
  const synergiesAfterTax = synergies * k;
  const amortizationAfterTax = amortYears > 0 ? (intangibles / amortYears) * k : 0;
  const otherAfterTax = annualOtherCost * k;
  const proFormaNetIncome = acquirerNetIncome + targetNetIncome + synergiesAfterTax - forgoneInterest - debtInterest - amortizationAfterTax - otherAfterTax;
  const proFormaShares = acquirerShares + newShares;
  const standaloneEps = acquirerNetIncome / acquirerShares, proFormaEps = proFormaNetIncome / proFormaShares;
  const breakevenSynergies = synergies + (standaloneEps * proFormaShares - proFormaNetIncome) / k;
  return { cashUsed, debtIssued, stockIssued, newShares, forgoneInterest, debtInterest, synergiesAfterTax, amortizationAfterTax, proFormaNetIncome, proFormaShares,
    standaloneEps, proFormaEps, change: proFormaEps - standaloneEps, accretionPct: proFormaEps / standaloneEps - 1, breakevenSynergies,
    acquirerPE: acquirerPrice / standaloneEps, purchasePE: purchasePrice / targetNetIncome, targetOwnership: newShares / proFormaShares };
}

/** Goodwill = price - (book equity - old goodwill) - write-ups + DTL on write-ups (stock deal). */
export function goodwill({ purchasePrice, bookEquity, existingGoodwill = 0, writeUps = 0, taxRate = 0.25, createsDtl = true }) {
  const dtl = createsDtl ? writeUps * taxRate : 0, adjustedBook = bookEquity - existingGoodwill;
  const fairNetAssets = adjustedBook + writeUps - dtl;
  return { adjustedBook, dtl, fairNetAssets, goodwill: purchasePrice - fairNetAssets };
}

// ---------------------------------------------------------------- LBO

/**
 * LBO with a yearly debt schedule. Interest is charged on OPENING debt, so there is no circularity.
 * da, capex and nwcIncrease are $M per year (number or array); or use daPct / capexPct / nwcPct of that year's EBITDA.
 * FCF pays down debt at `sweep`; the rest builds cash. A shortfall uses spare cash first, then draws more debt.
 * @param {{ebitda:number, entryMultiple:number, exitMultiple?:number, leverage?:number, debt?:number, interestRate:number,
 *   growth?:number|number[], taxRate?:number, da?:number|number[], capex?:number|number[], nwcIncrease?:number|number[],
 *   daPct?:number, capexPct?:number, nwcPct?:number, years?:number, sweep?:number, fees?:number, minCash?:number}} a
 *   Entry is cash-free, debt-free on `ebitda`; year 1 EBITDA = ebitda x (1 + growth). fees and minCash are funded at close.
 * @returns {{uses:object, sources:object, schedule:object[], exit:object, equity:number, moic:number, irr:number, valueCreation:object, valid:boolean}}
 */
export function lbo({ ebitda, entryMultiple, exitMultiple = entryMultiple, leverage = 0, debt = ebitda * leverage, interestRate, growth = 0, taxRate = 0.25,
  da, capex, nwcIncrease, daPct = 0, capexPct = 0, nwcPct = 0, years = 5, sweep = 1, fees = 0, minCash = 0 }) {
  const price = ebitda * entryMultiple, totalUses = price + fees + minCash, equity = totalUses - debt;
  let e = ebitda, bal = debt, cash = minCash;
  const schedule = Array.from({ length: years }, (_, i) => {
    e *= 1 + at(growth, i);
    const y = { year: i + 1, ebitda: e, da: at(da, i, e * daPct), capex: at(capex, i, e * capexPct), nwcIncrease: at(nwcIncrease, i, e * nwcPct) };
    y.ebit = e - y.da;
    y.openingDebt = bal;
    y.interest = bal * interestRate;
    y.ebt = y.ebit - y.interest;
    y.taxes = Math.max(0, y.ebt * taxRate); // no credit for losses
    y.netIncome = y.ebt - y.taxes;
    y.fcf = y.netIncome + y.da - y.capex - y.nwcIncrease;
    if (y.fcf >= 0) {
      y.paydown = Math.min(bal, y.fcf * sweep);
      cash += y.fcf - y.paydown;
    } else {
      const fromCash = Math.min(cash, -y.fcf);
      cash -= fromCash;
      y.paydown = y.fcf + fromCash || 0; // negative paydown = a draw
    }
    bal -= y.paydown;
    y.closingDebt = bal;
    y.cash = cash;
    y.debtToEbitda = bal / e;
    y.interestCoverage = y.interest ? e / y.interest : Infinity;
    return y;
  });
  const exitEv = e * exitMultiple, exitEquity = Math.max(0, exitEv - bal + cash);
  const m = equity > 0 ? exitEquity / equity : NaN;
  return { uses: { price, fees, minCash, total: totalUses }, sources: { debt, equity, total: totalUses }, equity, schedule,
    exit: { ebitda: e, ev: exitEv, debt: bal, cash, netDebt: bal - cash, equity: exitEquity }, moic: m, irr: equity > 0 ? irrFromMoic({ moic: m, years }) : NaN,
    // Adds up to exit equity minus sponsor equity (unless equity is wiped out).
    valueCreation: { ebitdaGrowth: (e - ebitda) * entryMultiple, multipleExpansion: (exitMultiple - entryMultiple) * e, debtPaydown: debt - bal + cash - minCash, fees: -fees },
    valid: equity > 0 };
}
/** Most equity a sponsor can put in today for a target IRR; add debt to get the top price. */
export function maxPrice({ exitEquity, targetIrr, years, debt = 0, fees = 0 }) {
  const equity = exitEquity / (1 + targetIrr) ** years;
  return { equity, price: equity + debt - fees };
}

// ---------------------------------------------------------------- bonds

/** @param {{face?:number, couponRate:number, ytm:number, years:number, freq?:number}} a freq = coupons per year (default 2) */
export const bondFlows = ({ face = 100, couponRate, years, freq = 2 }) => {
  const n = Math.round(years * freq), c = (face * couponRate) / freq;
  return Array.from({ length: n }, (_, i) => ({ period: i + 1, time: (i + 1) / freq, cash: c + (i === n - 1 ? face : 0) }));
};
export const bondPrice = ({ face = 100, couponRate, ytm, years, freq = 2 }) =>
  sum(bondFlows({ face, couponRate, years, freq }).map((f) => f.cash / (1 + ytm / freq) ** f.period));
/** Yield to maturity (decimal, nominal annual) by bisection. NaN if the price cannot be matched. */
export function ytm({ price, face = 100, couponRate, years, freq = 2 }) {
  let lo = -0.99 * freq, hi = 10;
  const f = (y) => bondPrice({ face, couponRate, ytm: y, years, freq }) - price;
  if (!(price > 0) || f(lo) < 0 || f(hi) > 0) return NaN;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** The interview shortcut: (coupon + pull to par per year) / average of price and par. */
export const approxYtm = ({ price, face = 100, couponRate, years }) => (face * couponRate + (face - price) / years) / ((face + price) / 2);
/** @returns {{macaulay:number, modified:number, dv01:number, price:number}} in years; dv01 is per bond of `face` */
export function duration({ face = 100, couponRate, ytm: y, years, freq = 2 }) {
  const price = bondPrice({ face, couponRate, ytm: y, years, freq });
  const macaulay = sum(bondFlows({ face, couponRate, years, freq }).map((f) => (f.time * f.cash) / (1 + y / freq) ** f.period)) / price;
  const modified = macaulay / (1 + y / freq);
  return { macaulay, modified, dv01: modified * price * 0.0001, price };
}
/** Annualized convexity (years squared). */
export function convexity({ face = 100, couponRate, ytm: y, years, freq = 2 }) {
  const price = bondPrice({ face, couponRate, ytm: y, years, freq });
  return sum(bondFlows({ face, couponRate, years, freq }).map((f) => (f.cash * f.period * (f.period + 1)) / (1 + y / freq) ** (f.period + 2))) / (price * freq ** 2);
}
/** Estimated % price change for a yield move, as a decimal. */
export const priceMove = ({ modifiedDuration, convexity: c = 0, dy }) => -modifiedDuration * dy + 0.5 * c * dy ** 2;

// ---------------------------------------------------------------- three statements

/** Every shock threeStatementShock understands: kind -> {label, note}. `amount` is the positive size of the event. */
export const SHOCKS = {
  'depreciation': { label: 'Depreciation rises', note: 'Non-cash, tax-deductible.' },
  'sbc': { label: 'Stock-based compensation rises', note: 'Non-cash. Assumes it is tax-deductible when booked.' },
  'inventory-writedown': { label: 'Inventory is written down', note: 'Non-cash. Assumes it is tax-deductible now.' },
  'goodwill-impairment': { label: 'Goodwill is impaired', note: 'Non-cash. Assumes it is not tax-deductible, so taxes do not move.' },
  'cash-expense': { label: 'A cash operating expense rises', note: 'Paid in the period.' },
  'accrued-expense': { label: 'An expense is booked but not yet paid', note: 'Tax benefit assumed in the same period.' },
  'pik-interest': { label: 'Interest accrues in kind (PIK)', note: 'Non-cash interest, added to the debt balance. Tax-deductible.' },
  'cash-sale': { label: 'Revenue is earned and collected', note: 'No extra costs.' },
  'credit-sale': { label: 'Revenue is earned but not collected', note: 'No extra costs. Tax is paid now.' },
  'deferred-revenue': { label: 'A customer prepays for next year', note: 'No revenue yet. Assumes no tax until it is earned.' },
  'deferred-revenue-earned': { label: 'Prepaid revenue is earned', note: 'No new cash from the customer. Tax is paid now.' },
  'collect-receivable': { label: 'A receivable is collected', note: 'The revenue was booked earlier.' },
  'buy-inventory': { label: 'Inventory is bought with cash', note: 'No expense until it is sold.' },
  'inventory-on-credit': { label: 'Inventory is bought on credit', note: 'Payables fund it.' },
  'pay-payables': { label: 'Suppliers are paid', note: 'The cost was booked earlier.' },
  'prepaid-expense': { label: 'An expense is prepaid', note: 'No expense until the service is used.' },
  'capex': { label: 'Equipment is bought with cash', note: 'Day one, before any depreciation.' },
  'debt-raise': { label: 'Debt is raised', note: 'Day one, before any interest.' },
  'debt-repay': { label: 'Debt principal is repaid', note: 'Principal never touches the income statement.' },
  'equity-raise': { label: 'New shares are sold', note: 'No income statement effect.' },
  'dividend': { label: 'A dividend is paid', note: 'Comes out of retained earnings, not net income.' },
  'buyback': { label: 'Shares are bought back', note: 'Reduces equity through treasury stock.' },
  'asset-sale-gain': { label: 'An asset is sold for a gain', note: 'Amount is the gain; the asset had zero book value.' },
};

/**
 * Signed changes on all three statements for one event. Lines follow the `stmt` step shape in the contract.
 * @param {keyof typeof SHOCKS} kind @param {number} amount positive size @param {number} [taxRate]
 * @returns {{kind:string, label:string, note:string, lines:{s:'IS'|'CFS'|'BS',label:string,answer:number,side?:'A'|'LE'}[],
 *   netIncome:number, cash:number, assets:number, liabilitiesEquity:number, balanced:boolean, check:string}}
 */
export function threeStatementShock(kind, amount, taxRate = 0.25) {
  const meta = SHOCKS[kind];
  if (!meta) throw new Error(`Unknown shock: ${kind}`);
  const a = amount, L = [];
  const clean = (x) => Math.round(x * 1e6) / 1e6 || 0;
  const is = (label, v) => L.push({ s: 'IS', label, answer: clean(v) });
  const bs = (side, label, v) => L.push({ s: 'BS', side, label, answer: clean(v) });
  let ni = 0;
  /** Income statement block: `pretax` signed; label is the line that moves; asCost shows an expense as a positive increase. */
  const pnl = (label, pretax, { op = true, tax = taxRate } = {}) => {
    is(label, pretax < 0 ? -pretax : pretax);
    if (op) is('Operating income', pretax);
    is('Pre-tax income', pretax);
    is('Taxes', pretax * tax);
    ni = pretax * (1 - tax);
    is('Net income', ni);
  };
  let cfo = 0, cfi = 0, cff = 0, equityOther = 0;
  const cf = [], bsA = [], bsL = [];
  const addCfo = (label, v) => { cf.push([label, v]); cfo += v; };
  const addCfi = (label, v) => { cf.push([label, v]); cfi += v; };
  const addCff = (label, v) => { cf.push([label, v]); cff += v; };
  const A = (label, v) => bsA.push([label, v]), LE = (label, v) => bsL.push([label, v]);
  switch (kind) {
    case 'depreciation': pnl('Depreciation expense', -a); addCfo('Add back: depreciation', a); A('PP&E, net', -a); break;
    case 'sbc': pnl('Stock-based compensation expense', -a); addCfo('Add back: stock-based compensation', a); equityOther = a; LE('Additional paid-in capital', a); break;
    case 'inventory-writedown': pnl('Write-down expense', -a); addCfo('Add back: write-down', a); A('Inventory', -a); break;
    case 'goodwill-impairment': pnl('Impairment expense', -a, { tax: 0 }); addCfo('Add back: impairment', a); A('Goodwill', -a); break;
    case 'cash-expense': pnl('Operating expenses', -a); break;
    case 'accrued-expense': pnl('Operating expenses', -a); addCfo('Increase in accrued liabilities', a); LE('Accrued liabilities', a); break;
    case 'pik-interest': pnl('Interest expense', -a, { op: false }); addCfo('Add back: PIK interest', a); LE('Debt', a); break;
    case 'cash-sale': pnl('Revenue', a); break;
    case 'credit-sale': pnl('Revenue', a); addCfo('Increase in accounts receivable', -a); A('Accounts receivable', a); break;
    case 'deferred-revenue': addCfo('Increase in deferred revenue', a); LE('Deferred revenue', a); break;
    case 'deferred-revenue-earned': pnl('Revenue', a); addCfo('Decrease in deferred revenue', -a); LE('Deferred revenue', -a); break;
    case 'collect-receivable': addCfo('Decrease in accounts receivable', a); A('Accounts receivable', -a); break;
    case 'buy-inventory': addCfo('Increase in inventory', -a); A('Inventory', a); break;
    case 'inventory-on-credit': addCfo('Increase in inventory', -a); addCfo('Increase in accounts payable', a); A('Inventory', a); LE('Accounts payable', a); break;
    case 'pay-payables': addCfo('Decrease in accounts payable', -a); LE('Accounts payable', -a); break;
    case 'prepaid-expense': addCfo('Increase in prepaid expenses', -a); A('Prepaid expenses', a); break;
    case 'capex': addCfi('Capital expenditures', -a); A('PP&E, net', a); break;
    case 'debt-raise': addCff('Debt issued', a); LE('Debt', a); break;
    case 'debt-repay': addCff('Debt repaid', -a); LE('Debt', -a); break;
    case 'equity-raise': addCff('Stock issued', a); equityOther = a; LE('Common stock and APIC', a); break;
    case 'dividend': addCff('Dividends paid', -a); equityOther = -a; LE('Retained earnings', -a); break;
    case 'buyback': addCff('Shares repurchased', -a); equityOther = -a; LE('Treasury stock', -a); break;
    case 'asset-sale-gain': pnl('Gain on sale', a, { op: false }); addCfo('Less: gain on sale', -a); addCfi('Proceeds from asset sale', a); break;
  }
  if (!L.length) is('Net income', 0);
  L.push({ s: 'CFS', label: 'Net income', answer: clean(ni) });
  cf.forEach(([label, v]) => L.push({ s: 'CFS', label, answer: clean(v) }));
  const cash = ni + cfo + cfi + cff;
  L.push({ s: 'CFS', label: 'Net change in cash', answer: clean(cash) });
  bs('A', 'Cash', cash);
  bsA.forEach(([l, v]) => bs('A', l, v));
  bsL.forEach(([l, v]) => bs('LE', l, v));
  if (ni) bs('LE', 'Retained earnings', ni);
  const total = (side) => clean(sum(L.filter((l) => l.side === side).map((l) => l.answer)));
  const assets = total('A'), liabilitiesEquity = total('LE');
  const s = (x) => (x > 0 ? `up ${x}` : x < 0 ? `down ${-x}` : 'unchanged');
  return { kind, ...meta, lines: L, netIncome: clean(ni), cashFromOperations: clean(ni + cfo), cash: clean(cash), equityChange: clean(ni + equityOther), assets, liabilitiesEquity,
    balanced: Math.abs(assets - liabilitiesEquity) < 1e-6, check: `Assets ${s(assets)} = Liabilities + Equity ${s(liabilitiesEquity)}` };
}
