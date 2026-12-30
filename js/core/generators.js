// Endless drills. Each make(rng) returns a `num` step with a worked solution.
// Answers come from finance.js, so labs, drills and tests all agree. Every assumption the learner needs is in `q`.
import * as F from './finance.js';
import { makeRng, pick, shuffle } from './rng.js';

// ---------- formatting
const n = (x, d = 2) => { const r = Number(x.toFixed(d)); return (r === 0 ? 0 : r).toLocaleString('en-US', { maximumFractionDigits: d }); };
const signed = (x, body) => (x < 0 ? `-${body}` : body);
const M = (x, d = 1) => signed(Number(x.toFixed(d)), `$${n(Math.abs(x), d)}M`);
const D = (x) => signed(Number(x.toFixed(2)), `$${Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(Number(x.toFixed(2))) ? 0 : 2, maximumFractionDigits: 2 })}`);
const P = (x, d = 2) => `${n(x * 100, d)}%`; // decimal in, percent text out
const X = (x, d = 2) => `${n(x, d)}x`;
const minus = (x) => (x < 0 ? `(${n(x)})` : n(x)); // for use inside sums

// ---------- step builder
const TOL = { '$M': (a) => Math.max(0.5, a * 0.006), $: (a) => Math.max(0.02, a * 0.005), '%': (a) => Math.max(0.1, a * 0.006), x: () => 0.06, 'M shares': (a) => Math.max(0.06, a * 0.003), years: () => 0.1 };
// Fix what templates get wrong: "a 8%" and "Labs's".
const tidy = (s) => s.replace(/\b([Aa]) (?=\$?(8|11(?![\d,])|18(?![\d,])))/g, '$1n ').replace(/s's\b/g, "s'");
const EXACT = 1; // $M tolerance when the arithmetic is only adding and multiplying, so a forgotten line never slips through
const num = (q, answer, unit, steps, why, tol = (TOL[unit] || (() => 0.01))(Math.abs(answer))) => ({ t: 'num', q: tidy(q), answer: Number(answer.toFixed(3)) || 0, tol: Number(tol.toFixed(3)), unit, steps: steps.map(tidy), why: tidy(why) });

// ---------- shared scenario pieces (all companies are invented)
const COMPANIES = [['Cedar Freight', 'a regional trucking company'], ['Tallgrass Foods', 'a snack maker'], ['Brightwell Clinics', 'an outpatient care chain'], ['Orchard Lane', 'a home goods retailer'],
  ['Quillstone', 'a payroll software company'], ['Marlow Paper', 'a packaging producer'], ['Finch Outdoor', 'a camping gear brand'], ['Redhook Marine', 'a boat parts supplier'], ['Larkspur Labs', 'a diagnostics company'],
  ['Copperline', 'a wire and cable maker'], ['Juniper Row', 'a hotel operator'], ['Westerly Air', 'a charter airline'], ['Granite Peak Tools', 'a hand tool maker'], ['Pennant Media', 'a sports publisher'], ['Saltbox Energy', 'a solar installer'], ['Dovetail Learning', 'a tutoring company']];
const cos = (r, k = 1) => { const c = shuffle(COMPANIES, r).slice(0, k).map(([name, what]) => ({ name, what, full: `${name}, ${what},` })); return k === 1 ? c[0] : c; };
const range = (r, lo, hi, step = 1) => lo + step * Math.floor(r() * (Math.floor((hi - lo) / step + 1e-9) + 1));
const tax = (r) => pick(r, [0.25, 0.25, 0.25, 0.2, 0.3, 0.4]);
const rate = (r, list) => pick(r, list) / 100;
const variant = (r, ...fns) => pick(r, fns)();
const until = (make, ok) => { let v; for (let i = 0; i < 500; i++) { v = make(); if (ok(v)) return v; } throw new Error('No scenario met the constraints'); };
const say = (r, ...texts) => pick(r, texts);
const annualFactor = (x, y) => (1 + x) ** y;
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;

const G = {};
const gen = (id, unit, title, make) => { G[id] = { title, unit, make: (rng) => ({ id: `gen:${id}`, ...make(rng) }) }; };

// ================================================================ core
/** Adds how to key it on the TVM Solver. The empty line is the one to solve for. */
const keyed = (step, tvm) => ({ ...step, tvm: Object.fromEntries(Object.entries(tvm).map(([k, v]) => [k, k === 'note' ? v : String(typeof v === 'number' ? Number(v.toFixed(6)) : v)])) });
gen('pv', 'core', 'Present value', (r) => {
  const i = rate(r, [5, 8, 10, 12, 15, 20]), y = range(r, 2, 5);
  return variant(r, () => {
    const c = cos(r), f = range(r, 100, 900, 50), a = F.pv({ fv: f, rate: i, years: y });
    return keyed(num(say(r, `${c.full} will receive ${M(f)} in ${y} years from a settled lawsuit. At a ${P(i)} discount rate, compounded once a year, what is that worth today in $M?`,
      `A buyer owes ${c.name} a single payment of ${M(f)}, due in ${y} years. Your required return is ${P(i)} a year, compounded annually. What is the most you should pay for that claim today, in $M?`), a, '$M',
    [`Discount factor = (1 + ${P(i)})^${y} = ${n(annualFactor(i, y), 4)}`, `PV = ${M(f)} / ${n(annualFactor(i, y), 4)} = ${M(a)}`], `A dollar later is worth less than a dollar now, so divide by growth at your required return. Knocking off ${P(i)} x ${y} in one go ignores compounding.`), { n: y, i: i * 100, pv: '', pmt: 0, fv: f });
  }, () => {
    const c = range(r, 20, 200, 10), k = pick(r, [2, 3]), a = F.annuity({ cash: c, rate: i, years: k }), fl = Array.from({ length: k }, (_, j) => c / annualFactor(i, j + 1));
    return keyed(num(`${cos(r).full} is owed ${M(c)} at the end of each of the next ${k} years. At a ${P(i)} annual discount rate, what is the whole stream worth today, in $M?`, a, '$M',
      [...fl.map((v, j) => `Year ${j + 1}: ${M(c)} / ${n(1 + i)}^${j + 1} = ${M(v, 2)}`), `Total = ${fl.map((v) => n(v)).join(' + ')} = ${M(a)}`], 'Discount each payment by its own number of years, then add. Discounting the total by the last year would treat the early money as late money.'), { n: k, i: i * 100, pv: '', pmt: c, fv: 0 });
  }, () => {
    const cost = range(r, 100, 500, 50), g = rate(r, [10, 20, 25, 30]), k = pick(r, [2, 3]), f = F.fv({ pv: cost, rate: g, years: k });
    return keyed(num(`An investor pays ${M(cost)} today and gets one payment of ${M(f, 2)} back in ${k} years. What annual return makes today's price fair, in %?`, g * 100, '%',
      [`Growth multiple = ${n(f)} / ${n(cost)} = ${n(f / cost, 4)}x`, `Rate = ${n(f / cost, 4)}^(1/${k}) - 1 = ${P(g)}`], `This is the PV formula solved for the rate. Dividing the total gain by ${k} years overstates it because gains compound.`, 0.3), { n: k, i: '', pv: -cost, pmt: 0, fv: f });
  });
});
gen('fv', 'core', 'Future value', (r) => variant(r, () => {
  const p = range(r, 50, 500, 25), i = rate(r, [4, 5, 6, 8, 10, 12]), y = range(r, 2, 5), a = F.fv({ pv: p, rate: i, years: y });
  return keyed(num(say(r, `${cos(r).full} parks ${M(p)} in an account paying ${P(i)} a year, compounded annually. What is the balance after ${y} years, in $M?`, `A pension fund puts ${M(p)} to work at ${P(i)} a year and reinvests everything. With annual compounding, what does it have after ${y} years, in $M?`), a, '$M',
    [`Growth factor = (1 + ${P(i)})^${y} = ${n(annualFactor(i, y), 4)}`, `FV = ${M(p)} x ${n(annualFactor(i, y), 4)} = ${M(a)}`], `Each year earns interest on the interest already earned. Simple interest would give only ${M(p * (1 + i * y))}.`, Math.max(0.3, a * 0.004)), { n: y, i: i * 100, pv: -p, pmt: 0, fv: '' });
}, () => {
  const i = pick(r, [4, 6, 8, 9, 12, 18, 24]), a = 72 / i;
  return num(say(r, `Use the rule of 72. Money grows at ${i}% a year. About how many years does it take to double?`, `${cos(r).name}'s revenue is growing ${i}% a year. By the rule of 72, roughly how many years until it doubles?`), a, 'years', [`72 / ${i} = ${n(a)} years`], 'The rule of 72 is a mental shortcut for compounding. Dividing 100 by the rate is the simple-interest answer, which is too slow.', 0.3);
}, () => {
  const p = range(r, 100, 400, 50), i = rate(r, [4, 6, 8, 10]), y = pick(r, [1, 2]), a = F.fv({ pv: p, rate: i, years: y, freq: 2 });
  return keyed(num(`${M(p)} earns a stated ${P(i)} a year, compounded twice a year. What is it worth after ${plural(y, 'year')}, in $M? Answer to two decimals.`, a, '$M', [`Rate per half-year = ${P(i)} / 2 = ${P(i / 2)}`, `Number of periods = ${y} x 2 = ${y * 2}`, `FV = ${M(p)} x (1 + ${P(i / 2)})^${y * 2} = ${M(a, 2)}`], `Halve the rate and double the periods. Annual compounding would give ${M(p * annualFactor(i, y), 2)}, which misses interest on the mid-year interest.`, 0.03), { n: y * 2, i: i * 100, pv: -p, pmt: 0, fv: '', py: 2 });
}));
gen('npv', 'core', 'Net present value', (r) => {
  const c = cos(r), i = rate(r, [8, 10, 12, 20]), cost = range(r, 100, 300, 20), k = pick(r, [2, 3]);
  const salvage = r() < 0.35 ? range(r, 10, 40, 10) : 0;
  const base = until(() => Array.from({ length: k }, () => Math.round((cost / k) * (0.8 + r() * 0.7) / 5) * 5), (b) => Math.abs(F.npv(i, [-cost, ...b]) + salvage / annualFactor(i, k)) >= 3); // a clear yes or no
  const flows = base.map((v, j) => v + (j === k - 1 ? salvage : 0)), a = F.npv(i, [-cost, ...flows]), pvs = flows.map((v, j) => v / annualFactor(i, j + 1));
  return num(say(r, `${c.full} can spend ${M(cost)} today on a new site.`, `${c.name} is weighing a ${M(cost)} project, paid today.`) + ` It returns ${base.map((v, j) => `${M(v)} in year ${j + 1}`).join(', ')}${salvage ? `, and the equipment also sells for ${M(salvage)} at the end of year ${k}` : ''}. All flows are after tax and land at year-end. At a ${P(i)} discount rate, what is the NPV in $M? Use a minus sign if it destroys value.`, a, '$M',
  [...pvs.map((v, j) => `Year ${j + 1}: ${M(flows[j])} / ${n(1 + i)}^${j + 1} = ${M(v, 2)}`), `Total present value = ${M(F.npv(i, [0, ...flows]), 2)}`, `NPV = ${n(F.npv(i, [0, ...flows]))} - ${n(cost)} = ${M(a, 2)}`], `${a >= 0 ? 'Positive NPV means it earns more than the required return, so accept.' : 'Negative NPV means it earns less than the required return, so pass.'} The upfront cost is not discounted because it is paid today.`);
});
gen('moic-irr', 'core', 'MoM multiple and IRR', (r) => {
  const eq = range(r, 50, 400, 25), y = range(r, 3, 6), c = cos(r);
  return variant(r, () => {
    const m = pick(r, [1.5, 1.6, 2, 2.4, 2.5, 3]), div = r() < 0.5 ? eq * 0.2 : 0, a = m + div / eq;
    return num(`A fund puts ${M(eq)} of equity into ${c.name} and sells its stake for ${M(eq * m)} after ${y} years.${div ? ` Along the way it also collects a ${M(div)} dividend.` : ''} What is its MoM multiple?`, a, 'x', [...(div ? [`Total money back = ${n(eq * m)} + ${n(div)} = ${M(eq * m + div)}`] : []), `MoM multiple = ${n(eq * m + div)} / ${n(eq)} = ${X(a)}`], 'MoM multiple is all cash returned over all cash invested. It ignores time, which is why investors quote IRR beside it.');
  }, () => {
    const m = pick(r, [1.5, 2, 2.5, 3]), a = F.irrFromMoic({ moic: m, years: y });
    return keyed(num(say(r, `A PE firm invests ${M(eq)} in ${c.name} and gets ${M(eq * m)} back ${y} years later, with nothing in between. What is the IRR, in %?`, `${M(eq)} of equity becomes ${M(eq * m)} in ${y} years, one payment in and one out. What is the annual IRR, in %?`), a * 100, '%', [`MoM multiple = ${n(eq * m)} / ${n(eq)} = ${X(m)}`, `IRR = ${n(m)}^(1/${y}) - 1 = ${P(a, 1)}`], `IRR is the yearly rate that compounds to ${X(m)}. Dividing the ${P(m - 1)} total gain by ${y} years gives ${P((m - 1) / y, 1)}, which ignores compounding.`, 0.6), { n: y, i: '', pv: -eq, pmt: 0, fv: eq * m });
  }, () => {
    const t = rate(r, [15, 20, 25]), a = annualFactor(t, y);
    return keyed(num(`A fund wants a ${P(t)} IRR on ${c.name} over ${y} years, with no dividends before the sale. What MoM multiple does it need? Answer to two decimals.`, a, 'x', [`MoM multiple = (1 + ${P(t)})^${y}`, `= ${X(a)}`], `The multiple must compound, so raise 1 plus the IRR to the number of years. Adding ${P(t)} a year gives only ${X(1 + t * y)}.`), { n: y, i: t * 100, pv: -1, pmt: 0, fv: '' });
  });
});
gen('perpetuity', 'core', 'Perpetuities', (r) => {
  const c = range(r, 10, 90, 5), i = rate(r, [8, 9, 10, 12]), g = rate(r, [1, 2, 3, 4]);
  return variant(r, () => {
    const a = F.perpetuity({ cash: c, rate: i });
    return num(`${cos(r).full} owns a toll road paying ${M(c)} at the end of every year, forever, with no growth. At a ${P(i)} discount rate, what is it worth today, in $M?`, a, '$M', [`Value = cash flow / rate`, `= ${n(c)} / ${n(i)} = ${M(a)}`], 'A flat perpetuity is next year\'s cash over the discount rate. The value is finite because distant payments are worth almost nothing today.');
  }, () => {
    const a = F.perpetuity({ cash: c, rate: i, growth: g });
    return num(say(r, `An asset pays ${M(c)} one year from now, and the payment then grows ${P(g)} a year forever. At a ${P(i)} discount rate, what is it worth today, in $M?`, `${cos(r).full} licenses a brand that will earn ${M(c)} next year, growing ${P(g)} a year forever. Discount at ${P(i)}. What is the license worth today, in $M?`), a, '$M', [`Rate minus growth = ${P(i)} - ${P(g)} = ${P(i - g)}`, `Value = ${n(c)} / ${n(i - g)} = ${M(a)}`], 'The first payment is already next year\'s number, so do not grow it again. Growth offsets part of the discount rate.');
  }, () => {
    const a = F.perpetuity({ cash: c * (1 + g), rate: i, growth: g });
    return num(`An asset just paid ${M(c)}. That payment is gone. Payments come once a year and grow ${P(g)} a year forever. At a ${P(i)} discount rate, what is the asset worth today, in $M?`, a, '$M', [`Next payment = ${n(c)} x ${n(1 + g)} = ${M(c * (1 + g), 2)}`, `Value = ${n(c * (1 + g))} / (${P(i)} - ${P(g)}) = ${M(a)}`], `The formula needs next year's cash. Using the ${M(c)} already paid gives ${M(c / (i - g))}, which is one year of growth short.`, Math.min(a * 0.006, c * g / (i - g) * 0.4));
  }, () => {
    const v = F.perpetuity({ cash: c, rate: i, growth: g }), shown = Number(v.toFixed(2));
    return num(`An investor pays ${M(shown, 2)} for an asset that pays ${M(c)} next year and grows ${P(g)} a year forever. What yearly return is the investor earning, in %?`, i * 100, '%', [`Cash yield = ${n(c)} / ${n(shown)} = ${P(c / shown)}`, `Return = ${P(c / shown)} + ${P(g)} growth = ${P(i)}`], 'Return is cash yield plus growth. Stopping at the yield leaves out the part that comes from rising payments.');
  });
});

// ================================================================ accounting
gen('dep-flow', 'accounting', 'Depreciation through the statements', (r) => {
  const d = range(r, 10, 100, 10), t = tax(r), up = r() < 0.7, x = up ? d : -d, s = F.threeStatementShock('depreciation', x, t), c = cos(r);
  const lead = `${c.full} records ${M(d)} ${up ? 'more' : 'less'} depreciation than planned. The tax rate is ${P(t)}, tax is settled in cash this year, and depreciation is fully deductible.`;
  const ni = `Net income change = ${up ? '-' : ''}${n(d)} x (1 - ${P(t)}) = ${M(s.netIncome)}`;
  const tail = 'Use a minus sign for a decrease.';
  return variant(r, () => num(`${lead} By how much does net income change, in $M? ${tail}`, s.netIncome, '$M', [`Pre-tax income changes by ${M(-x)}`, `Tax changes by ${M(-x * t)}`, ni], 'The tax bill absorbs part of the change, so net income moves by less than the expense itself.', 0.3),
    () => num(`${lead} By how much does cash change, in $M? ${tail}`, s.cash, '$M', [ni, `Add back the non-cash change: ${M(x)}`, `Cash change = ${n(s.netIncome)} + ${minus(x)} = ${M(s.cash)}`], 'Depreciation itself moves no cash. The only cash effect is on the tax bill: expense times tax rate.', 0.3),
    () => num(`${lead} By how much do total assets change, in $M? ${tail}`, s.assets, '$M', [`Cash changes by ${M(s.cash)} because of tax`, `PP&E changes by ${M(-x)}`, `Total assets = ${n(s.cash)} + ${minus(-x)} = ${M(s.assets)}`, `Check: retained earnings also change by ${M(s.netIncome)}`], 'Two assets move in opposite directions: PP&E and cash. Net assets move by exactly the change in net income, so the sheet balances.', 0.3));
});
gen('nwc-cash', 'accounting', 'Working capital and cash', (r) => {
  const c = cos(r);
  return variant(r, () => {
    const o = [range(r, 40, 120, 5), range(r, 30, 100, 5), range(r, 30, 90, 5)];
    const e = until(() => o.map((v) => v + range(r, -20, 30, 5)), (e) => e[0] + e[1] - e[2] !== o[0] + o[1] - o[2]);
    const a0 = o[0] + o[1] - o[2], a1 = e[0] + e[1] - e[2], a = a0 - a1;
    return num(`${c.name}'s working capital moved over the year. Receivables went from ${M(o[0])} to ${M(e[0])}, inventory from ${M(o[1])} to ${M(e[1])}, and payables from ${M(o[2])} to ${M(e[2])}. What is the effect on cash flow from operations, in $M? Use a minus sign if it uses cash.`, a, '$M', [`Opening NWC = ${n(o[0])} + ${n(o[1])} - ${n(o[2])} = ${M(a0)}`, `Closing NWC = ${n(e[0])} + ${n(e[1])} - ${n(e[2])} = ${M(a1)}`, `Cash effect = opening - closing = ${n(a0)} - ${minus(a1)} = ${M(a)}`], 'When working capital rises, cash is tied up in it, so cash flow falls. The sign flips between the balance sheet change and the cash flow line.', 0.3);
  }, () => {
    const ni = range(r, 40, 200, 10), da = range(r, 10, 50, 5), ar = range(r, 5, 30, 5), ap = range(r, 5, 30, 5), rise = r() < 0.6, a = ni + da + (rise ? -ar : ar) + ap;
    return num(`${c.full} reports net income of ${M(ni)} and depreciation of ${M(da)}. Receivables ${rise ? 'rise' : 'fall'} by ${M(ar)} and payables rise by ${M(ap)}. Nothing else changes. What is cash flow from operations, in $M?`, a, '$M', [`Start with net income: ${n(ni)}`, `Add back depreciation: + ${n(da)}`, `Receivables ${rise ? 'up: customers have not paid yet, so subtract' : 'down: old bills were collected, so add'} ${n(ar)}`, `Payables up: suppliers have not been paid yet, so add ${n(ap)}`, `CFO = ${M(a)}`], 'An operating asset going up uses cash. An operating liability going up provides it.', 0.3);
  }, () => {
    const day = pick(r, [1, 2, 3, 4, 5]), rev = day * 360, d0 = range(r, 45, 70, 5), cut = pick(r, [5, 10, 15]), a = day * cut;
    return num(`${c.full} has ${M(rev)} of annual revenue, all on credit, and collects in ${d0} days on average. It gets that down to ${d0 - cut} days. Revenue is unchanged. Using a 360-day year, how much cash does this free up, in $M?`, a, '$M', [`Revenue per day = ${n(rev)} / 360 = ${M(day)}`, `Days saved = ${d0} - ${d0 - cut} = ${cut}`, `Cash freed = ${n(day)} x ${cut} = ${M(a)}`], 'Receivables fall by one day of sales for each day saved. It is a one-time release of cash, not extra profit.', 0.3);
  });
});
gen('ufcf', 'accounting', 'Unlevered free cash flow', (r) => {
  const t = tax(r), da = range(r, 10, 60, 10), ebit = range(r, 100, 400, 20), capex = range(r, 20, 90, 10), w = pick(r, [-10, 5, 10, 15, 20]), int = range(r, 10, 50, 10), c = cos(r);
  const a = F.ufcf({ ebit, taxRate: t, da, capex, nwcIncrease: w });
  const wText = w > 0 ? `working capital rises by ${M(w)}` : `working capital falls by ${M(-w)}`;
  const end = `UFCF = ${n(ebit * (1 - t))} + ${n(da)} - ${n(capex)} ${w > 0 ? '-' : '+'} ${n(Math.abs(w))} = ${M(a)}`;
  return variant(r, () => num(`${c.full} has EBIT of ${M(ebit)}, D&A of ${M(da)} and capex of ${M(capex)}, and ${wText}. Interest expense is ${M(int)}. The tax rate is ${P(t)}. What is unlevered free cash flow, in $M?`, a, '$M', [`NOPAT = ${n(ebit)} x (1 - ${P(t)}) = ${M(ebit * (1 - t))}`, end], 'Unlevered means before lenders are paid, so interest is ignored and tax is charged on EBIT.', 0.5),
    () => num(`${c.full} has EBITDA of ${M(ebit + da)}, which is before D&A of ${M(da)}. Capex is ${M(capex)} and ${wText}. The tax rate is ${P(t)}. What is unlevered free cash flow, in $M?`, a, '$M', [`EBIT = ${n(ebit + da)} - ${n(da)} = ${M(ebit)}`, `NOPAT = ${n(ebit)} x (1 - ${P(t)}) = ${M(ebit * (1 - t))}`, end], 'D&A is deducted to work out tax, then added back because no cash left. Taxing EBITDA directly loses the tax shield on D&A.', 0.5),
    () => { const ni = (ebit - int) * (1 - t); return num(`${c.full} reports net income of ${M(ni)} after ${M(int)} of interest expense. D&A is ${M(da)}, capex is ${M(capex)}, and ${wText}. The tax rate is ${P(t)}. What is unlevered free cash flow, in $M?`, a, '$M', [`After-tax interest = ${n(int)} x (1 - ${P(t)}) = ${M(int * (1 - t))}`, `NOPAT = ${n(ni)} + ${n(int * (1 - t))} = ${M(ebit * (1 - t))}`, end], 'Add back interest after tax, not in full, because the interest also lowered the tax bill.', 0.5); });
});
gen('lfcf', 'accounting', 'Levered free cash flow', (r) => {
  const t = tax(r), da = range(r, 10, 60, 10), int = range(r, 10, 50, 10), ebit = int + range(r, 200, 400, 20), capex = range(r, 20, 70, 10), w = pick(r, [5, 10, 15]), rep = range(r, 10, 30, 10), c = cos(r);
  const ni = (ebit - int) * (1 - t), a = ni + da - capex - w - rep, end = `Levered FCF = ${n(ni)} + ${n(da)} - ${n(capex)} - ${n(w)} - ${n(rep)} = ${M(a)}`;
  const def = `Define levered free cash flow as cash left after interest, tax, capex, working capital and required debt repayment.`;
  return variant(r, () => num(`${c.full} earns net income of ${M(ni)}. D&A is ${M(da)}, capex is ${M(capex)}, working capital rises ${M(w)}, and it must repay ${M(rep)} of loan principal this year. ${def} What is it, in $M?`, a, '$M', ['Net income is already after interest and tax', end], 'Interest is already inside net income, so do not subtract it again. Principal is not, so it needs its own line.', 0.5),
    () => num(`${c.full} has EBITDA of ${M(ebit + da)}, D&A of ${M(da)}, interest of ${M(int)}, capex of ${M(capex)}, a ${M(w)} increase in working capital and ${M(rep)} of required principal payments. The tax rate is ${P(t)}. ${def} What is it, in $M?`, a, '$M', [`Pre-tax income = ${n(ebit + da)} - ${n(da)} - ${n(int)} = ${M(ebit - int)}`, `Net income = ${n(ebit - int)} x (1 - ${P(t)}) = ${M(ni)}`, end], 'Interest is deducted before tax, principal after it. Principal gets no tax deduction because it returns borrowed money.', 0.5));
});

// ================================================================ equity value and enterprise value
gen('tsm', 'evadvanced', 'Treasury stock method', (r) => {
  const c = cos(r), price = pick(r, [20, 25, 40, 50, 80, 100]), basic = range(r, 80, 400, 20);
  const frac = shuffle([0.4, 0.5, 0.6, 0.8], r), two = r() < 0.6, otm = r() < 0.45, rsus = r() < 0.3 ? range(r, 2, 6) : 0;
  const options = [{ count: range(r, 5, 25, 5), strike: price * frac[0] }];
  if (two) options.push({ count: range(r, 5, 20, 5), strike: price * (otm ? pick(r, [1.2, 1.5]) : frac[1]) });
  const s = F.tsmDilution({ basicShares: basic, price, options, rsus });
  const lead = `${c.full} trades at ${D(price)} with ${n(basic)}M basic shares. It has ${options.map((o) => `${n(o.count)}M options struck at ${D(o.strike)}`).join(' and ')}, all exercisable${rsus ? `, plus ${rsus}M restricted stock units to count in full` : ''}. Use the treasury stock method.`;
  const steps = s.tranches.map((o) => (o.inTheMoney ? `${D(o.strike)} options: ${n(o.count)}M issued, ${M(o.proceeds)} raised, ${n(o.repurchased)}M bought back at ${D(price)}, net ${n(o.net)}M` : `${D(o.strike)} options are out of the money, so ignore them`));
  if (rsus) steps.push(`Restricted stock units: ${rsus}M (no strike, so no buyback)`);
  steps.push(`Net new shares = ${n(s.netNewShares)}M`);
  const why = `Option cash buys back stock at the market price, so only the difference dilutes.${two && otm ? ' Nobody exercises above the market price, so that tranche adds nothing.' : ''}`;
  return variant(r, () => num(`${lead} How many diluted shares are there, in millions?`, s.dilutedShares, 'M shares', [...steps, `Diluted shares = ${n(basic)} + ${n(s.netNewShares)} = ${n(s.dilutedShares)}M`], why, 0.06),
    () => num(`${lead} How many net new shares does dilution add, in millions?`, s.netNewShares, 'M shares', steps, why, 0.06),
    () => num(`${lead} What is diluted equity value, in $M?`, s.equityValue, '$M', [...steps, `Diluted shares = ${n(basic)} + ${n(s.netNewShares)} = ${n(s.dilutedShares)}M`, `Equity value = ${n(s.dilutedShares)}M x ${D(price)} = ${M(s.equityValue)}`], why, Math.max(0.5, Math.min(s.equityValue * 0.002, s.netNewShares * price * 0.2))));
});
const claims = (r) => { const a = { debt: range(r, 200, 900, 50), cash: range(r, 50, 250, 25) }; if (r() < 0.45) a.preferred = range(r, 25, 100, 25); if (r() < 0.45) a.minorityInterest = range(r, 20, 100, 20); if (r() < 0.3) a.investments = range(r, 20, 80, 20); return a; };
const NAMES = { debt: 'debt', cash: 'cash', preferred: 'preferred stock', minorityInterest: 'noncontrolling interest', investments: 'equity-method investments' };
const listClaims = (a) => Object.keys(NAMES).filter((k) => a[k]).map((k) => `${M(a[k])} of ${NAMES[k]}`).join(', ').replace(/, ([^,]*)$/, ' and $1');
const walk = (b) => b.items.slice(1, -1).map((i) => `${i.kind === 'add' ? 'Add' : 'Subtract'} ${i.label.toLowerCase()}: ${i.kind === 'add' ? '+' : '-'} ${n(i.value)}`);
gen('ev-bridge', 'ev', 'Equity value to enterprise value', (r) => {
  const c = cos(r), a = claims(r);
  return variant(r, () => {
    const price = range(r, 10, 60, 5), shares = range(r, 40, 120, 10), eq = price * shares, b = F.evBridge({ equityValue: eq, ...a }), book = Math.round(eq * 0.4 / 10) * 10;
    return num(`${c.full} trades at ${D(price)} with ${n(shares)}M diluted shares. Its balance sheet shows ${listClaims(a)}. Book equity is ${M(book)}. What is enterprise value, in $M?`, b.ev, '$M', [`Equity value = ${D(price)} x ${n(shares)}M = ${M(eq)}`, ...walk(b), `Enterprise value = ${M(b.ev)}`], 'Add every other claim on the business, then take off cash and assets outside the core operations. Book equity is a distraction: market value is what a buyer pays.', EXACT);
  }, () => {
    const ev = range(r, 1500, 5000, 100), b = F.evBridge({ ev, ...a });
    return num(`A buyer values ${c.name} at an enterprise value of ${M(ev)}. The company has ${listClaims(a)}. What is that worth to common shareholders, in $M?`, b.equityValue, '$M', [`Start at enterprise value: ${n(ev)}`, ...walk(b), `Equity value = ${M(b.equityValue)}`], 'Going from enterprise to equity value reverses every sign: pay off the other claims, then add cash and investments back.', EXACT);
  }, () => {
    const eq = range(r, 800, 4000, 100), b = F.evBridge({ equityValue: eq, ...a }), raise = range(r, 100, 300, 50);
    return num(`${c.full} has an equity value of ${M(eq)}, ${listClaims(a)}. It borrows ${M(raise)} and leaves the money in the bank. Ignore fees. What is enterprise value right after, in $M?`, b.ev, '$M', [`New debt and new cash are both up ${n(raise)}, so they cancel`, `Start with equity value: ${n(eq)}`, ...walk(b), `Enterprise value = ${M(b.ev)}`], 'Borrowing and holding the cash leaves net debt unchanged. How a company is funded does not change what its operations are worth.', EXACT);
  });
});
gen('implied-price', 'ev', 'Implied share price', (r) => {
  const c = cos(r), shares = pick(r, [40, 50, 80, 100, 125]);
  return variant(r, () => {
    const metric = pick(r, ['EBITDA', 'revenue']), base = metric === 'EBITDA' ? range(r, 150, 400, 10) : range(r, 800, 2000, 100), mult = metric === 'EBITDA' ? range(r, 8, 14) : pick(r, [1.5, 2, 2.5, 3]), debt = range(r, 100, 500, 50), cash = range(r, 20, 80, 20), b = F.evBridge({ ev: base * mult, debt, cash, shares });
    const up = r() < 0.5, now = up ? Math.round(b.pricePerShare * (0.7 + r() * 0.2)) : 0;
    const q = `Peers of ${c.full} trade at ${X(mult)} EV/${metric}. ${c.name} has ${metric} of ${M(base)}, debt of ${M(debt)}, cash of ${M(cash)} and ${n(shares)}M diluted shares.`;
    const steps = [`Implied EV = ${n(base)} x ${n(mult)} = ${M(base * mult)}`, `Equity value = ${n(base * mult)} - ${n(debt)} + ${n(cash)} = ${M(b.equityValue)}`, `Price = ${n(b.equityValue)} / ${n(shares)} = ${D(b.pricePerShare)}`];
    return up ? num(`${q} The stock is at ${D(now)}. What upside does the multiple imply, in %?`, (b.pricePerShare / now - 1) * 100, '%', [...steps, `Upside = ${n(b.pricePerShare)} / ${n(now)} - 1 = ${P(b.pricePerShare / now - 1, 1)}`], 'An EV multiple values the whole business, so lenders come out before you reach a share price. Debt magnifies the effect of the multiple on the stock.', 0.2)
      : num(`${q} What share price does that imply, in dollars?`, b.pricePerShare, '$', steps, `Take net debt off before dividing by shares. Skipping that step gives ${D(base * mult / shares)}, which pays shareholders the lenders' money.`, 0.05);
  }, () => {
    const eps = pick(r, [1.5, 2, 2.4, 2.5, 3, 4]), pe = range(r, 12, 25), debt = range(r, 100, 500, 50), a = eps * pe;
    return num(`Peers trade at ${X(pe)} earnings. ${c.full} has diluted EPS of ${D(eps)} and debt of ${M(debt)}. What share price does the P/E imply, in dollars?`, a, '$', [`P/E is already an equity multiple`, `Price = ${D(eps)} x ${n(pe)} = ${D(a)}`], 'EPS is after interest, so P/E leads straight to the share price. Subtracting debt would count it twice.');
  });
});
gen('ev-multiple', 'ev', 'Valuation multiples', (r) => {
  const c = cos(r), eq = range(r, 800, 3000, 100), a = { debt: range(r, 200, 900, 100), cash: range(r, 50, 200, 50) }; if (r() < 0.35) a.preferred = 100;
  const b = F.evBridge({ equityValue: eq, ...a }), ebitda = Math.round(b.ev / range(r, 7, 14) / 5) * 5, ni = Math.max(10, Math.round(eq / range(r, 12, 24) / 5) * 5), rev = ebitda * pick(r, [3, 4, 5, 8]), da = Math.round(ebitda * 0.2 / 5) * 5;
  const lead = `${c.full} has an equity value of ${M(eq)}, ${listClaims(a)}. Last year it had revenue of ${M(rev)}, EBITDA of ${M(ebitda)}, D&A of ${M(da)} and net income of ${M(ni)}.`;
  const evStep = [`Start with equity value: ${n(eq)}`, ...walk(b), `Enterprise value = ${M(b.ev)}`];
  const why = 'Match who gets paid. EBITDA, EBIT and revenue belong to all investors, so pair them with enterprise value. Net income belongs to shareholders, so it pairs with equity value.';
  return variant(r, () => num(`${lead} What is EV/EBITDA, to one decimal?`, b.ev / ebitda, 'x', [...evStep, `EV/EBITDA = ${n(b.ev)} / ${n(ebitda)} = ${X(b.ev / ebitda, 1)}`], why), () => num(`${lead} What is the P/E, to one decimal? Net income is after any preferred dividends.`, eq / ni, 'x', [`P/E = equity value / net income`, `= ${n(eq)} / ${n(ni)} = ${X(eq / ni, 1)}`], why),
    () => num(`${lead} What is EV/revenue, to two decimals?`, b.ev / rev, 'x', [...evStep, `EV/revenue = ${n(b.ev)} / ${n(rev)} = ${X(b.ev / rev)}`], why, 0.03), () => num(`${lead} What is EV/EBIT, to one decimal?`, b.ev / (ebitda - da), 'x', [...evStep, `EBIT = ${n(ebitda)} - ${n(da)} = ${M(ebitda - da)}`, `EV/EBIT = ${n(b.ev)} / ${n(ebitda - da)} = ${X(b.ev / (ebitda - da), 1)}`], `${why} EV/EBIT is always the higher multiple when D&A is above zero.`));
});
gen('if-converted', 'evadvanced', 'If-converted method', (r) => {
  const c = cos(r), conv = pick(r, [20, 25, 40, 50]), prin = conv * range(r, 4, 16, 2), itm = r() < 0.6, price = conv * (itm ? pick(r, [1.2, 1.4, 1.5]) : pick(r, [0.6, 0.8, 0.9])), basic = range(r, 60, 200, 10), other = range(r, 100, 400, 50), cash = pick(r, [20, 40, 60]);
  const s = F.ifConverted({ principal: prin, conversionPrice: conv, price }), sh = basic + s.newShares;
  const lead = `${c.full} trades at ${D(price)} with ${n(basic)}M shares. It has ${M(prin)} of convertible bonds that convert at ${D(conv)} a share. Use the if-converted method.`;
  const test = `${D(price)} is ${itm ? 'above' : 'below'} the ${D(conv)} conversion price, so treat the bonds as ${itm ? 'shares' : 'debt'}`;
  const shSteps = [test, itm ? `New shares = ${n(prin)} / ${n(conv)} = ${n(s.newShares)}M` : 'New shares = 0', `Diluted shares = ${n(basic)} + ${n(s.newShares)} = ${n(sh)}M`];
  const why = 'A convertible is either debt or equity in the bridge, never both. In the money it becomes shares and drops out of debt; out of the money it stays debt.';
  return variant(r, () => num(`${lead} How many diluted shares are there, in millions?`, sh, 'M shares', shSteps, `${why} There is no buyback as in the treasury stock method, because holders swap the bond and pay no cash.`),
    () => { const b = F.evBridge({ equityValue: sh * price, debt: other + s.debt, cash }); return num(`${lead} It also has ${M(other)} of ordinary debt and ${M(cash)} of cash. What is enterprise value, in $M?`, b.ev, '$M', [...shSteps, `Equity value = ${n(sh)} x ${D(price)} = ${M(sh * price)}`, `Debt = ${n(other)}${itm ? ' (convertible excluded)' : ` + ${n(prin)} convertible = ${n(other + prin)}`}`, `EV = ${n(sh * price)} + ${n(other + s.debt)} - ${n(cash)} = ${M(b.ev)}`], why, EXACT); });
});

// ================================================================ discount rates, DCF and comps
gen('capm', 'dcf', 'Cost of equity', (r) => {
  const rf = rate(r, [3, 3.5, 4, 4.5]), beta = pick(r, [0.8, 0.9, 1.1, 1.2, 1.3, 1.5, 1.6]), erp = rate(r, [5, 5.5, 6]), c = cos(r);
  return variant(r, () => {
    const sp = r() < 0.35 ? rate(r, [1, 2]) : 0, a = F.capm({ riskFree: rf, beta, erp, sizePremium: sp });
    return num(`The risk-free rate is ${P(rf)}, the equity risk premium is ${P(erp)}, and ${c.full} has a levered beta of ${beta}.${sp ? ` Add a ${P(sp)} size premium.` : ''} What is its cost of equity, in %?`, a * 100, '%', [`Beta x premium = ${beta} x ${P(erp)} = ${P(beta * erp)}`, `Cost of equity = ${P(rf)} + ${P(beta * erp)}${sp ? ` + ${P(sp)}` : ''} = ${P(a)}`], 'The equity risk premium is already the return above the risk-free rate, so beta multiplies all of it. Subtracting the risk-free rate again would count it twice.', 0.06);
  }, () => {
    const a = F.capm({ riskFree: rf, beta, erp });
    return num(`The market is expected to return ${P(rf + erp)} and the risk-free rate is ${P(rf)}. ${c.name}'s levered beta is ${beta}. What is its cost of equity, in %?`, a * 100, '%', [`Risk premium = ${P(rf + erp)} - ${P(rf)} = ${P(erp)}`, `Cost of equity = ${P(rf)} + ${beta} x ${P(erp)} = ${P(a)}`], 'You are given the market return, not the premium, so take off the risk-free rate first. Multiplying beta by the full market return double-counts the risk-free part.', 0.06);
  }, () => {
    const a = F.capm({ riskFree: rf, beta, erp });
    return num(`An analyst uses a ${P(a)} cost of equity for ${c.name}. The risk-free rate is ${P(rf)} and the equity risk premium is ${P(erp)}. Under CAPM, what beta is the analyst assuming? Answer to two decimals.`, beta, '', [`Return above risk-free = ${P(a)} - ${P(rf)} = ${P(a - rf)}`, `Beta = ${P(a - rf)} / ${P(erp)} = ${n(beta)}`], 'Beta is how many market premiums the stock must earn above risk-free. Take the risk-free rate off before dividing.', 0.02);
  });
});
gen('wacc', 'dcf', 'WACC', (r) => {
  const we = pick(r, [0.6, 0.7, 0.75, 0.8]), ke = rate(r, [9, 10, 11, 12, 13]), kd = rate(r, [5, 6, 7, 8]), t = tax(r), c = cos(r), pref = r() < 0.25, wp = pref ? 0.1 : 0, kp = 0.08, E = pref ? we - 0.1 : we, wd = 1 - E - wp, T = range(r, 1000, 4000, 500);
  const a = F.wacc({ equity: E, debt: wd, preferred: wp, costEquity: ke, costDebt: kd, costPreferred: kp, taxRate: t });
  const steps = [`After-tax cost of debt = ${P(kd)} x (1 - ${P(t)}) = ${P(kd * (1 - t))}`, `Equity: ${P(E)} x ${P(ke)} = ${P(E * ke)}`, `Debt: ${P(wd)} x ${P(kd * (1 - t))} = ${P(wd * kd * (1 - t), 3)}`, ...(pref ? [`Preferred: ${P(wp)} x ${P(kp)} = ${P(wp * kp)}`] : []), `WACC = ${P(a)}`];
  const why = `Interest is tax-deductible, so debt costs less after tax.${pref ? ' Preferred dividends are not deductible, so they get no tax cut.' : ''} Use market weights, because that is what investors have at stake today.`;
  return r() < 0.5 ? num(`${c.full} is funded ${P(E)} by equity${pref ? `, ${P(wp)} by preferred stock` : ''} and ${P(wd)} by debt at market values. Cost of equity is ${P(ke)}, pre-tax cost of debt is ${P(kd)}${pref ? `, cost of preferred is ${P(kp)}` : ''} and the tax rate is ${P(t)}. What is WACC, in %? Answer to one or two decimals.`, a * 100, '%', steps, why, 0.06)
    : num(`${c.full} has a market equity value of ${M(E * T)} against ${M(E * T * 0.4)} of book equity${pref ? `, ${M(wp * T)} of preferred stock costing ${P(kp)}` : ''}, and ${M(wd * T)} of debt that trades at par. Cost of equity is ${P(ke)}, pre-tax cost of debt is ${P(kd)} and the tax rate is ${P(t)}. What is WACC, in %? Answer to one or two decimals.`, a * 100, '%', [`Total capital = ${M(T)}, so equity is ${P(E)}${pref ? `, preferred ${P(wp)}` : ''} and debt ${P(wd)}`, ...steps], why, 0.06);
});
gen('relever-beta', 'dcf', 'Unlever and relever beta', (r) => {
  const t = tax(r), de = pick(r, [0.2, 0.25, 0.4, 0.5, 0.6, 1]), u = pick(r, [0.7, 0.8, 0.9, 1, 1.1, 1.2]), [c, p] = cos(r, 2), L = F.releverBeta({ unleveredBeta: u, debtToEquity: de, taxRate: t }), shown = Number(L.toFixed(3));
  const f = (x) => n(1 + x * (1 - t), 3), why = 'Debt makes equity riskier, so levered beta is higher than unlevered beta. Strip out each peer\'s own debt before you add your own company\'s.';
  return variant(r, () => num(`${p.name} has a levered beta of ${shown}, debt to equity of ${P(de)} and a tax rate of ${P(t)}. Assume its debt has no market risk. What is its unlevered beta? Answer to two decimals.`, F.unleverBeta({ leveredBeta: shown, debtToEquity: de, taxRate: t }), '', [`Leverage factor = 1 + ${n(de)} x (1 - ${P(t)}) = ${f(de)}`, `Unlevered beta = ${shown} / ${f(de)} = ${n(u)}`], why, 0.02),
    () => num(`Peers of ${c.name} have a median unlevered beta of ${n(u)}. ${c.name} targets debt to equity of ${P(de)} and pays tax at ${P(t)}. Assume debt has no market risk. What levered beta should you use? Answer to two decimals.`, L, '', [`Leverage factor = 1 + ${n(de)} x (1 - ${P(t)}) = ${f(de)}`, `Levered beta = ${n(u)} x ${f(de)} = ${n(L)}`], why, 0.02),
    () => { const d2 = pick(r, [0.3, 0.5, 0.8, 1].filter((x) => x !== de)), a = F.releverBeta({ unleveredBeta: u, debtToEquity: d2, taxRate: t }); return num(`${p.name}, the only good peer, has a levered beta of ${shown} at ${P(de)} debt to equity. ${c.name} will run at ${P(d2)} debt to equity. Both pay ${P(t)} tax and both have debt with no market risk. What levered beta fits ${c.name}? Answer to two decimals.`, a, '', [`Unlever: ${shown} / ${f(de)} = ${n(u)}`, `Relever: ${n(u)} x (1 + ${n(d2)} x (1 - ${P(t)})) = ${n(u)} x ${f(d2)} = ${n(a)}`], why, 0.03); });
});
gen('tv-growth', 'dcf', 'Terminal value: growth method', (r) => {
  const w = rate(r, [8, 9, 10, 11, 12]), g = rate(r, [2, 2.5, 3]), f = range(r, 50, 300, 10), y = pick(r, [5, 5, 10]), tv = F.terminalValue({ fcf: f, rate: w, growth: g }), c = cos(r);
  const steps = [`Year ${y + 1} cash flow = ${n(f)} x ${n(1 + g, 3)} = ${M(f * (1 + g), 2)}`, `WACC minus growth = ${P(w - g)}`, `Terminal value = ${n(f * (1 + g))} / ${n(w - g, 3)} = ${M(tv)}`];
  const tol = f * g / (w - g) * 0.4; // tight enough that forgetting (1 + g) is always wrong
  return variant(r, () => num(`${c.name}'s free cash flow in year ${y}, the last year of the forecast, is ${M(f)}. It then grows ${P(g)} a year forever. WACC is ${P(w)}, with year-end cash flows. What is the terminal value as of year ${y}, in $M?`, tv, '$M', steps, `The formula needs the first cash flow after the forecast, so grow year ${y} once. The result sits at year ${y} and still has to be discounted to today.`, tol),
    () => { const a = tv / annualFactor(w, y); return num(`${c.name}'s final forecast free cash flow, in year ${y}, is ${M(f)}. Long-run growth is ${P(g)} and WACC is ${P(w)}, with year-end cash flows. What is the terminal value worth today, in $M?`, a, '$M', [...steps, `Discount ${y} years: ${n(tv, 1)} / ${n(annualFactor(w, y), 4)} = ${M(a)}`], `Terminal value is a year ${y} number. Leaving it undiscounted is one of the most common DCF errors.`, a * g / (1 + g) * 0.4); },
    () => { const nx = range(r, 50, 300, 10), a = nx / (w - g); return num(`You expect ${c.name} to produce ${M(nx)} of free cash flow in year ${y + 1}, the first year after your forecast, growing ${P(g)} a year from there. WACC is ${P(w)}. What is the terminal value as of year ${y}, in $M?`, a, '$M', [`${M(nx)} is already the year ${y + 1} figure`, `Terminal value = ${n(nx)} / (${P(w)} - ${P(g)}) = ${M(a)}`], 'Check which year the cash flow belongs to. This one is already the first year after the forecast, so growing it again overstates value.', a * g * 0.4); });
});
gen('tv-multiple', 'dcf', 'Terminal value: exit multiple', (r) => {
  const c = cos(r), e = range(r, 100, 500, 20), m = range(r, 7, 13), w = rate(r, [8, 10, 12]), tv = e * m, pvx = tv / annualFactor(w, 5);
  return variant(r, () => num(`${c.full} should reach EBITDA of ${M(e)} in year 5, the last forecast year. Similar companies trade at ${X(m)} EBITDA. WACC is ${P(w)}. What is the terminal value worth today, in $M?`, pvx, '$M', [`Terminal value at year 5 = ${n(e)} x ${n(m)} = ${M(tv)}`, `Discount factor = ${n(1 + w)}^5 = ${n(annualFactor(w, 5), 4)}`, `Present value = ${M(pvx)}`], 'The multiple gives a value at the end of year 5, so discount five full years. That holds even if cash flows use the mid-year convention, because a sale happens at year-end.'),
    () => { const flows = range(r, 200, 800, 50), a = pvx / (pvx + flows); return num(`In a 5-year DCF of ${c.name}, the forecast cash flows are worth ${M(flows)} today. Year 5 EBITDA is ${M(e)}, the exit multiple is ${X(m)} and WACC is ${P(w)}. What share of enterprise value comes from the terminal value, in %?`, a * 100, '%', [`Terminal value at year 5 = ${n(e)} x ${n(m)} = ${M(tv)}`, `PV of terminal value = ${n(tv)} / ${n(annualFactor(w, 5), 4)} = ${M(pvx)}`, `EV = ${n(pvx, 1)} + ${n(flows)} = ${M(pvx + flows)}`, `Share = ${P(a, 1)}`], 'Compare present values with present values. A large terminal share means the answer rests mostly on what you assume after year 5.', 0.6); },
    () => { const last = range(r, 80, 320, 20), g = rate(r, [2, 3, 4]), fwd = last * (1 + g); return num(`${c.name} has EBITDA of ${M(last)} in year 4, growing ${P(g)} into year 5, the last forecast year. The exit multiple is ${X(m)} of year 5 EBITDA. What is the terminal value as of year 5, in $M?`, fwd * m, '$M', [`Year 5 EBITDA = ${n(last)} x ${n(1 + g)} = ${M(fwd)}`, `Terminal value = ${n(fwd)} x ${n(m)} = ${M(fwd * m)}`], 'Apply the multiple to the final forecast year. Using year 4 leaves out a year of growth.', last * g * m * 0.35); });
});
gen('implied-growth', 'dcf', 'Cross-check the terminal value', (r) => {
  const w = rate(r, [9, 10, 11, 12]), c = cos(r), f = range(r, 60, 200, 10);
  return variant(r, () => {
    const s = until(() => { const e = Math.round(f * (1.4 + r() * 0.8) / 5) * 5, m = range(r, 6, 11); return { e, m, g: F.impliedGrowth({ tv: e * m, fcf: f, rate: w }) }; }, (x) => x.g > 0.005 && x.g < 0.055), tv = s.e * s.m;
    return num(`Your DCF of ${c.name} uses an exit multiple of ${X(s.m)} on year 5 EBITDA of ${M(s.e)}. Year 5 free cash flow is ${M(f)} and WACC is ${P(w)}, with year-end cash flows. What perpetual growth rate does the multiple imply, in %?`, s.g * 100, '%', [`Terminal value = ${n(s.e)} x ${n(s.m)} = ${M(tv)}`, `Growth = (TV x WACC - FCF) / (TV + FCF)`, `= (${n(tv * w)} - ${n(f)}) / (${n(tv)} + ${n(f)}) = ${P(s.g, 1)}`], `${s.g > 0.04 ? 'This is above long-run economic growth, so the multiple looks too high.' : 'This is at or below long-run economic growth, so the multiple is defensible.'} Always turn an exit multiple into a growth rate before you trust it.`, 0.12);
  }, () => {
    const g = rate(r, [2, 2.5, 3]), e = Math.round(f * (1.5 + r() * 0.5) / 5) * 5, tv = F.terminalValue({ fcf: f, rate: w, growth: g });
    return num(`Your DCF of ${c.name} grows free cash flow ${P(g)} a year forever after year 5. Year 5 free cash flow is ${M(f)}, year 5 EBITDA is ${M(e)} and WACC is ${P(w)}, with year-end cash flows. What EV/EBITDA exit multiple does that imply, to one decimal?`, tv / e, 'x', [`Terminal value = ${n(f)} x ${n(1 + g, 3)} / ${n(w - g, 3)} = ${M(tv)}`, `Implied multiple = ${n(tv, 1)} / ${n(e)} = ${X(tv / e, 1)}`], 'Compare the implied multiple with where peers trade today. If it is far off, the growth rate or the WACC needs another look.', 0.08);
  });
});
gen('mini-dcf', 'dcf', 'Mini DCF', (r) => {
  const c = cos(r), w = rate(r, [10, 10, 10, 12, 8]), f0 = range(r, 50, 150, 10), inc = range(r, 5, 20, 5), fcfs = [f0, f0 + inc, f0 + 2 * inc], growth = r() < 0.5, g = rate(r, [2, 3]), e = Math.round(fcfs[2] * 1.7 / 10) * 10, m = range(r, 7, 11), netDebt = range(r, 100, 400, 50), shares = pick(r, [20, 25, 40, 50]);
  const d = F.dcf({ fcfs, wacc: w, netDebt, shares, ...(growth ? { terminalGrowth: g } : { exitMultiple: m, terminalEbitda: e }) });
  const lead = `Value ${c.full} with a 3-year DCF. Free cash flow is ${fcfs.map((x) => M(x)).join(', ')} in years 1 to 3, at year-end. ${growth ? `After year 3 it grows ${P(g)} a year forever.` : `Exit at ${X(m)} year 3 EBITDA of ${M(e)}.`} WACC is ${P(w)}.`;
  const steps = [...d.years.map((y) => `Year ${y.year}: ${n(y.fcf)} / ${n(1 + w)}^${y.year} = ${M(y.pv)}`), growth ? `Terminal value = ${n(fcfs[2])} x ${n(1 + g)} / ${n(w - g)} = ${M(d.tv)}` : `Terminal value = ${n(e)} x ${n(m)} = ${M(d.tv)}`, `PV of terminal value = ${n(d.tv, 1)} / ${n(1 + w)}^3 = ${M(d.pvTv)}`, `Enterprise value = ${n(d.pvFcf, 1)} + ${n(d.pvTv, 1)} = ${M(d.ev)}`];
  return variant(r, () => num(`${lead} What is enterprise value, in $M?`, d.ev, '$M', steps, 'Discount each flow by its own year, and the terminal value by year 3, when it arrives. Leaving out the discount on the terminal value inflates everything.'),
    () => num(`${lead} Net debt is ${M(netDebt)} and there are ${n(shares)}M diluted shares. What is the value per share, in dollars?`, d.pricePerShare, '$', [...steps, `Equity value = ${n(d.ev, 1)} - ${n(netDebt)} = ${M(d.equityValue)}`, `Per share = ${n(d.equityValue, 1)} / ${n(shares)} = ${D(d.pricePerShare)}`], 'Unlevered cash flow belongs to every investor, so it gives enterprise value. Take off net debt before dividing by shares.', d.pricePerShare * 0.01));
});
const median = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length / 2; return Number.isInteger(h) ? (s[h - 1] + s[h]) / 2 : s[Math.floor(h)]; };
gen('comps-median', 'valuation', 'Comparable companies', (r) => {
  const all = cos(r, 7), c = all[0], k = pick(r, [5, 6]), mid = range(r, 8, 13), mults = until(() => [...Array.from({ length: k - 1 }, () => mid + range(r, -2, 2, 0.5)), mid + pick(r, [12, 18])], (a) => new Set(a).size === k), med = median(mults), peers = shuffle(mults, r).map((x, i) => `${all[i + 1].name} ${X(x)}`).join(', ');
  const e = range(r, 80, 300, 20), nd = range(r, 100, 400, 50), sh = pick(r, [20, 25, 40, 50]), eq = e * med - nd;
  const steps = [`In order: ${[...mults].sort((a, b) => a - b).map((x) => X(x)).join(', ')}`, k % 2 ? `The middle one is ${X(med)}` : `Average the middle two: ${X(med)}`];
  const lead = `Peers of ${c.name} trade at these EV/EBITDA multiples: ${peers}. `;
  const why = `The median ignores the one stretched multiple. The average is ${X(mults.reduce((a, b) => a + b, 0) / k, 1)}, pulled up by a single company.`;
  return variant(r, () => num(`${lead}What is the median multiple?`, med, 'x', steps, why), () => num(`${lead}${c.name} has EBITDA of ${M(e)}. What enterprise value does the median imply, in $M?`, e * med, '$M', [...steps, `Implied EV = ${n(e)} x ${n(med)} = ${M(e * med)}`], why, EXACT),
    () => num(`${lead}${c.name} has EBITDA of ${M(e)}, net debt of ${M(nd)} and ${n(sh)}M diluted shares. What share price does the median imply, in dollars?`, eq / sh, '$', [...steps, `Implied EV = ${n(e)} x ${n(med)} = ${M(e * med)}`, `Equity value = ${n(e * med)} - ${n(nd)} = ${M(eq)}`, `Price = ${n(eq)} / ${n(sh)} = ${D(eq / sh)}`], `${why} Net debt comes off before you divide by shares.`, 0.05));
});

// ================================================================ mergers
gen('premium', 'merger', 'Takeover premium', (r) => {
  const [b, t] = cos(r, 2), price = pick(r, [20, 24, 30, 40, 50, 60, 80]), pr = rate(r, [20, 25, 30, 35, 40, 45]), offer = price * (1 + pr), sh = range(r, 20, 120, 10), nd = range(r, 50, 400, 50), run = 1.1;
  return variant(r, () => num(`${b.name} offers ${D(offer)} a share for ${t.full.replace(/,$/, '')}. The stock closed at ${D(price)} before any news. What is the premium, in %?`, pr * 100, '%', [`Premium = ${n(offer)} / ${n(price)} - 1 = ${P(pr)}`], 'The premium is measured on the price before the news. Dividing the gap by the offer price gives a number that is too small.', 0.3),
    () => num(`${t.name} traded at ${D(price)} before takeover rumors, which pushed it to ${D(price * run)}. ${b.name} then bids ${D(offer)}. What is the premium to the undisturbed price, in %?`, pr * 100, '%', [`Undisturbed price = ${D(price)}`, `Premium = ${n(offer)} / ${n(price)} - 1 = ${P(pr)}`], `Measured on the rumor price the premium looks like only ${P(offer / (price * run) - 1, 1)}. Bankers quote it on the price before the leak.`, 0.3),
    () => num(`${t.full} trades at ${D(price)} with ${n(sh)}M diluted shares (assume the count is the same at the offer price) and ${M(nd)} of net debt. ${b.name} pays a ${P(pr)} premium in cash and takes on the debt. What is the transaction enterprise value, in $M?`, offer * sh + nd, '$M', [`Offer price = ${D(price)} x ${n(1 + pr)} = ${D(offer)}`, `Equity purchase price = ${n(offer)} x ${n(sh)} = ${M(offer * sh)}`, `Enterprise value = ${n(offer * sh)} + ${n(nd)} = ${M(offer * sh + nd)}`], 'The premium applies to the equity only. Lenders are owed the same amount either way, so net debt is added without a markup.', EXACT));
});
const merger = (r) => { const [b, t] = cos(r, 2), sh = pick(r, [50, 80, 100, 200]), eps = pick(r, [2, 2.5, 3, 4]), pe = pick(r, [10, 12, 15, 16, 20]), ni = sh * eps, price = eps * pe, tni = Math.round(ni * (0.15 + r() * 0.35) / 5) * 5 || 5; return { b, t, sh, eps, pe, ni, price, tni }; };
const facts = (m, buy) => `${m.b.name} earns ${M(m.ni)}, has ${n(m.sh)}M shares and trades at ${D(m.price)}. It buys ${m.t.name}, which earns ${M(m.tni)}, for ${M(buy)} of equity value`;
gen('pe-accretion', 'merger', 'All-stock and all-debt deals', (r) => variant(r, () => {
  const m = until(() => { const x = merger(r); x.tpe = pick(r, [8, 10, 12, 15, 18, 20, 24]); return x; }, (x) => x.tpe !== x.pe && x.tpe * x.tni < x.sh * x.price), buy = m.tpe * m.tni, a = F.accretionDilution({ acquirerNetIncome: m.ni, acquirerShares: m.sh, acquirerPrice: m.price, targetNetIncome: m.tni, purchasePrice: buy, pctStock: 1 }), pct = r() < 0.6;
  return num(`${facts(m, buy)}, paid entirely in new stock at today's price. Ignore synergies, fees and purchase accounting. ${pct ? 'By what percentage does EPS change? Use a minus sign for dilution.' : 'What is pro forma EPS, in dollars?'}`, pct ? a.accretionPct * 100 : a.proFormaEps, pct ? '%' : '$', [`New shares = ${n(buy)} / ${n(m.price)} = ${n(a.newShares)}M`, `Combined net income = ${n(m.ni)} + ${n(m.tni)} = ${M(a.proFormaNetIncome)}`, `Pro forma EPS = ${n(a.proFormaNetIncome)} / ${n(a.proFormaShares)} = ${D(a.proFormaEps)}`, `Standalone EPS = ${D(m.eps)}, so EPS changes ${P(a.accretionPct, 1)}`], `The buyer trades at ${X(m.pe)} earnings and pays ${X(m.tpe)}. In an all-stock deal, paying a ${m.tpe < m.pe ? 'lower P/E than your own is accretive' : 'higher P/E than your own is dilutive'}.`, pct ? 0.35 : 0.011);
}, () => {
  const m = merger(r), a = m.tni * m.pe;
  return num(`${m.b.full} trades at ${X(m.pe)} earnings. It wants to buy ${m.t.name}, which earns ${M(m.tni)}, using only new stock. With no synergies, fees or purchase accounting, what is the most it can pay for the equity before the deal turns dilutive, in $M?`, a, '$M', [`Breakeven: the P/E paid equals the buyer's own P/E, ${X(m.pe)}`, `Top price = ${n(m.tni)} x ${n(m.pe)} = ${M(a)}`], 'Issuing stock costs the buyer its own earnings yield. Pay a higher P/E than yours and each new share brings in less than it costs.', EXACT);
}, () => {
  const kd = rate(r, [5, 6, 8, 10]), t = tax(r), k = kd * (1 - t), m = merger(r);
  return num(`${m.b.full} can borrow at ${P(kd)} before tax and pays tax at ${P(t)}. It funds a deal entirely with debt. Ignoring synergies, fees and purchase accounting, what is the highest P/E it can pay before EPS falls? Answer to one decimal.`, 1 / k, 'x', [`After-tax cost of debt = ${P(kd)} x (1 - ${P(t)}) = ${P(k)}`, `Breakeven P/E = 1 / ${P(k)} = ${X(1 / k, 1)}`], 'A deal adds to EPS when the seller\'s earnings yield beats the after-tax cost of funding it. Flip the after-tax rate to turn it into a P/E. Easy accretion with cheap debt does not mean the deal creates value.', 0.12);
}));
const mixDeal = (r, dil = false) => until(() => {
  const m = merger(r), mix = pick(r, [[0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5], [0.2, 0.3, 0.5], [0.25, 0.25, 0.5]]), buy = m.tni * pick(r, dil ? [20, 24, 25, 30] : [12, 15, 16, 20, 24]);
  const o = { acquirerNetIncome: m.ni, acquirerShares: m.sh, acquirerPrice: m.price, targetNetIncome: m.tni, purchasePrice: buy, pctCash: mix[0], pctDebt: mix[1], pctStock: mix[2], cashYield: rate(r, [2, 3, 4]), debtRate: rate(r, [6, 8, 10]), taxRate: pick(r, [0.25, 0.25, 0.2, 0.4]) };
  return { m, o, buy, mix };
}, (d) => d.buy <= d.m.ni * d.m.pe && (!dil || F.accretionDilution(d.o).breakevenSynergies > 5));
const funding = (d) => { const parts = []; if (d.mix[0]) parts.push(`${P(d.mix[0])} cash on hand (which earns ${P(d.o.cashYield)})`); if (d.mix[1]) parts.push(`${P(d.mix[1])} new debt at ${P(d.o.debtRate)}`); if (d.mix[2]) parts.push(`${P(d.mix[2])} new stock at today's price`); return parts.join(', ').replace(/, ([^,]*)$/, ' and $1'); };
const costLines = (d, a) => { const t = `(1 - ${P(d.o.taxRate)})`, o = []; if (a.cashUsed) o.push(`Lost interest on cash = ${n(a.cashUsed)} x ${P(d.o.cashYield)} x ${t} = ${M(a.forgoneInterest, 2)}`); if (a.debtIssued) o.push(`Interest on new debt = ${n(a.debtIssued)} x ${P(d.o.debtRate)} x ${t} = ${M(a.debtInterest, 2)}`); if (a.newShares) o.push(`New shares = ${n(a.stockIssued)} / ${n(d.m.price)} = ${n(a.newShares)}M`); return o; };
gen('mixed-accretion', 'merger', 'Accretion with mixed funding', (r) => {
  const { d, syn, am, life, o, a } = until(() => {
    const d = mixDeal(r), syn = r() < 0.45 ? range(r, 10, 40, 10) : 0, am = r() < 0.35 ? pick(r, [5, 10]) : 0, life = 10, o = { ...d.o, synergies: syn, intangibles: am * life, amortYears: am ? life : 0 };
    return { d, syn, am, life, o, a: F.accretionDilution(o) };
  }, (x) => Math.abs(x.a.accretionPct) >= 0.01), pct = r() < 0.5, k = 1 - o.taxRate;
  return num(`${facts(d.m, d.buy)}, funded with ${funding(d)}. The tax rate is ${P(o.taxRate)}.${syn ? ` Pre-tax synergies are ${M(syn)} a year.` : ' There are no synergies.'}${am ? ` The deal creates ${M(am * life)} of intangibles, amortized straight-line over ${life} years for book purposes.` : ''} Ignore fees and any other purchase accounting. ${pct ? 'By what percentage does EPS change in year 1? Use a minus sign for dilution.' : 'What is year 1 pro forma EPS, in dollars?'}`,
    pct ? a.accretionPct * 100 : a.proFormaEps, pct ? '%' : '$', [...costLines(d, a), ...(syn ? [`After-tax synergies = ${n(syn)} x ${n(k)} = ${M(syn * k, 2)}`] : []), ...(am ? [`After-tax amortization = ${n(am)} x ${n(k)} = ${M(am * k, 2)}`] : []), `Pro forma net income = ${M(a.proFormaNetIncome, 2)}`, `Pro forma shares = ${n(d.m.sh)} + ${n(a.newShares)} = ${n(a.proFormaShares)}M`, `Pro forma EPS = ${D(a.proFormaEps)} against ${D(d.m.eps)} before, a change of ${P(a.accretionPct, 1)}`],
    'Cash is not free: the buyer gives up interest on it. Lost interest, new interest and synergies all go through the tax line, so use each one after tax.', pct ? 0.4 : 0.011);
});
gen('synergies-breakeven', 'merger', 'Synergies to break even', (r) => {
  const all = r() < 0.4, d = all ? until(() => { const m = merger(r), buy = m.tni * pick(r, [18, 20, 24, 25, 30]); return { m, buy, mix: [0, 0, 1], o: { acquirerNetIncome: m.ni, acquirerShares: m.sh, acquirerPrice: m.price, targetNetIncome: m.tni, purchasePrice: buy, pctStock: 1, taxRate: tax(r) } }; }, (x) => x.buy / x.m.tni > x.m.pe && x.buy <= x.m.ni * x.m.pe && F.accretionDilution(x.o).breakevenSynergies > 5) : mixDeal(r, true);
  const a = F.accretionDilution(d.o), need = d.m.eps * a.proFormaShares, gap = need - a.proFormaNetIncome;
  return num(`${facts(d.m, d.buy)}, funded with ${funding(d)}. The tax rate is ${P(d.o.taxRate)}. Ignore fees and purchase accounting. How much in annual pre-tax synergies does the deal need for EPS to break even, in $M?`, a.breakevenSynergies, '$M', [...costLines(d, a), `Net income before synergies = ${M(a.proFormaNetIncome, 2)}`, `Net income needed = ${D(d.m.eps)} x ${n(a.proFormaShares)}M shares = ${M(need, 2)}`, `After-tax gap = ${M(gap, 2)}`, `Pre-tax synergies = ${n(gap)} / (1 - ${P(d.o.taxRate)}) = ${M(a.breakevenSynergies)}`], `The gap in net income is after tax, but synergies are taxed. Divide by one minus the tax rate, or you will come up ${M(a.breakevenSynergies - gap)} short.`, Math.max(0.5, a.breakevenSynergies * 0.015));
});
gen('goodwill', 'merger', 'Goodwill created', (r) => {
  const [b, t] = cos(r, 2), book = range(r, 200, 600, 20), old = r() < 0.5 ? range(r, 20, 100, 20) : 0, wu = r() < 0.75 ? range(r, 40, 200, 20) : 0, buy = book + wu + range(r, 200, 800, 50), tx = pick(r, [0.25, 0.25, 0.2, 0.4]), g = F.goodwill({ purchasePrice: buy, bookEquity: book, existingGoodwill: old, writeUps: wu, taxRate: tx });
  const lead = `${b.name} buys all the stock of ${t.name} for ${M(buy)}. ${t.name} has book equity of ${M(book)}${old ? `, including ${M(old)} of old goodwill` : ' and no goodwill of its own'}. ${wu ? `Its assets are written up by ${M(wu)}. The tax basis does not change, so a deferred tax liability arises at a ${P(tx)} rate.` : 'Its assets are already carried at fair value.'}`;
  const steps = [...(old ? [`Remove old goodwill: ${n(book)} - ${n(old)} = ${M(g.adjustedBook)}`] : [`Adjusted book equity = ${M(book)}`]), ...(wu ? [`Deferred tax liability = ${n(wu)} x ${P(tx)} = ${M(g.dtl)}`, `Fair net assets = ${n(g.adjustedBook)} + ${n(wu)} - ${n(g.dtl)} = ${M(g.fairNetAssets)}`] : []), `Goodwill = ${n(buy)} - ${n(g.fairNetAssets)} = ${M(g.goodwill)}`];
  return wu && r() < 0.25 ? num(`${lead} How large is that deferred tax liability, in $M?`, g.dtl, '$M', [`${n(wu)} x ${P(tx)} = ${M(g.dtl)}`], 'Book depreciation on the write-up will exceed tax depreciation, so future cash taxes run above book taxes. The liability records that now.', 0.3)
    : num(`${lead} How much goodwill does the deal create, in $M?`, g.goodwill, '$M', steps, `Goodwill is the price above the fair value of net identifiable assets.${wu ? ' The write-up lowers goodwill, and the deferred tax liability raises it.' : ''}${old ? ' The seller\'s old goodwill is wiped out first.' : ''}`, 0.6);
});
gen('exchange-ratio', 'merger', 'Exchange ratios', (r) => {
  const [b, t] = cos(r, 2), bp = pick(r, [40, 50, 60, 80, 100]), ratio = pick(r, [0.25, 0.3, 0.4, 0.5, 0.6, 0.75]), offer = bp * ratio, bs = range(r, 100, 400, 50), ts = range(r, 40, 200, 20), pr = rate(r, [20, 25, 50]), tp = offer / (1 + pr), nw = ts * ratio;
  return variant(r, () => num(`${b.name} trades at ${D(bp)}. It offers ${D(offer)} a share for ${t.name}, paid fully in its own stock. What is the exchange ratio, to two decimals?`, ratio, 'x', [`Exchange ratio = offer price / buyer's price = ${n(offer)} / ${n(bp)} = ${X(ratio)}`], 'It is the number of buyer shares given for each seller share. It uses the offer price, not the seller\'s current price.', 0.006),
    () => num(`${b.full} has ${n(bs)}M shares and issues ${n(ratio)} of a share for each of ${t.name}'s ${n(ts)}M shares. What percentage of the combined company do ${t.name}'s holders own?`, nw / (bs + nw) * 100, '%', [`New shares = ${n(ts)} x ${n(ratio)} = ${n(nw)}M`, `Total shares = ${n(bs)} + ${n(nw)} = ${n(bs + nw)}M`, `Ownership = ${n(nw)} / ${n(bs + nw)} = ${P(nw / (bs + nw), 1)}`], 'The new shares belong in the total as well. Dividing by the buyer\'s old share count overstates what the seller\'s holders get.', 0.25),
    () => { const drop = rate(r, [5, 10, 20]); return num(`${b.name} agreed to a fixed exchange ratio of ${X(ratio)} for ${t.name} when its own stock was ${D(bp)}. The stock then drops ${P(drop)}. What is the offer now worth per ${t.name} share, in dollars?`, offer * (1 - drop), '$', [`New buyer price = ${D(bp * (1 - drop))}`, `Offer value = ${n(ratio)} x ${n(bp * (1 - drop))} = ${D(offer * (1 - drop))}`], 'With a fixed ratio, the value moves with the buyer\'s stock, so the seller\'s holders carry that risk. A collar or a fixed-value deal shifts it back.'); },
    () => { const shown = Number(tp.toFixed(2)), a = shown * (1 + pr) / bp; return num(`${t.name} trades at ${D(shown)} and ${b.name} at ${D(bp)}. ${b.name} offers a ${P(pr)} premium, all in stock. What exchange ratio does it need, to two decimals?`, a, 'x', [`Offer price = ${D(shown)} x ${n(1 + pr)} = ${D(shown * (1 + pr))}`, `Exchange ratio = ${n(shown * (1 + pr))} / ${n(bp)} = ${X(a)}`], `Apply the premium first. Dividing today's prices gives ${X(shown / bp)}, which pays no premium at all.`, 0.011); });
});

// ================================================================ LBO
gen('sources-uses', 'lbo', 'Sources and uses', (r) => {
  const c = cos(r), e = range(r, 40, 200, 10), m = range(r, 8, 13), senior = pick(r, [3, 3.5, 4]), sub = pick(r, [0, 1, 1.5]), fees = range(r, 10, 40, 5), minCash = r() < 0.4 ? range(r, 10, 30, 10) : 0, price = e * m, debt = e * (senior + sub), uses = price + fees + minCash, eq = uses - debt;
  const lead = `A PE firm buys ${c.full} on a cash-free, debt-free basis for ${X(m)} EBITDA of ${M(e)}. Fees are ${M(fees)}${minCash ? ` and ${M(minCash)} of cash must be left in the business` : ''}. Lenders provide ${X(senior)} EBITDA of term loans${sub ? ` and ${X(sub)} of subordinated notes` : ''}.`;
  const steps = [`Purchase price = ${n(e)} x ${n(m)} = ${M(price)}`, `Total uses = ${n(price)} + ${n(fees)}${minCash ? ` + ${n(minCash)}` : ''} = ${M(uses)}`, `Debt = ${n(e)} x ${n(senior + sub)} = ${M(debt)}`, `Investor equity = ${n(uses)} - ${n(debt)} = ${M(eq)}`];
  return variant(r, () => num(`${lead} How big is the investor equity, in $M?`, eq, '$M', steps, 'Sources must equal uses, so equity is whatever debt does not cover. Fees and minimum cash are uses too, and forgetting them leaves a hole at closing.', EXACT),
    () => num(`${lead} What percentage of total sources is investor equity?`, eq / uses * 100, '%', [...steps, `Equity share = ${n(eq)} / ${n(uses)} = ${P(eq / uses, 1)}`], 'Use total sources, which include the money for fees, not just the purchase price. A thin equity share means more lift to returns and less room for error.', 0.3),
    () => { const old = range(r, 100, 300, 50), eqv = price - old; return num(`A PE firm pays ${M(eqv)} for the equity of ${c.name} and refinances its ${M(old)} of existing debt. The company has no cash. Fees are ${M(fees)}. New debt is ${M(debt)}. How big is the investor equity, in $M?`, price + fees - debt, '$M', [`Total uses = ${n(eqv)} + ${n(old)} + ${n(fees)} = ${M(price + fees)}`, `Investor equity = ${n(price + fees)} - ${n(debt)} = ${M(price + fees - debt)}`], 'Old debt usually has to be repaid when control changes, so it is a use of funds. Leaving it out understates the check.', EXACT); });
});
gen('paper-lbo', 'lbo', 'Paper LBO', (r) => {
  const c = cos(r), kd = rate(r, [6, 8, 10]);
  const s = until(() => { const e = range(r, 50, 200, 10), m = range(r, 7, 11), lev = pick(r, [4, 5, 6]), x = pick(r, [m, m, m + 1, m - 1]), up = pick(r, [0, 5, 10]), da = Math.round(e * 0.2 / 10) * 10; return { e, m, lev, x, up, da }; }, ({ e, m, lev, x, up, da }) => lev <= m - 2 && lev * e * kd < e * 0.6 && up <= e * 0.12 && x > 0 && da > 0);
  const { e, m, lev, x, up, da } = s, t = 0.25, debt = e * lev, eq = e * m - debt, int = debt * kd, E = [1, 2, 3, 4, 5].map((i) => e + up * i), fcf = E.map((v) => (v - da - int) * (1 - t)), cum = fcf.reduce((a, b) => a + b, 0), exitEq = E[4] * x - debt + cum, mo = exitEq / eq, ir = F.irrFromMoic({ moic: mo, years: 5 });
  const q = `Paper LBO of ${c.name}, no fees. EBITDA is ${M(e)} today. Buy at ${X(m)} with debt of ${X(lev)} EBITDA at ${P(kd)} interest. EBITDA ${up ? `then rises by ${M(up)} each year` : 'stays flat'}. D&A and capex are both ${M(da)} a year, and working capital does not change. Tax is ${P(t)}. Interest is paid on the full opening debt every year; free cash flow piles up, earns nothing, and repays debt at exit. Sell at the end of year 5 for ${X(x)} year 5 EBITDA.`;
  const steps = [`Price = ${n(e)} x ${n(m)} = ${M(e * m)}; debt = ${M(debt)}; equity = ${M(eq)}`, `Interest = ${n(debt)} x ${P(kd)} = ${M(int)} a year`, `FCF = (EBITDA - D&A - interest) x (1 - tax), as D&A and capex cancel`, up ? `FCF by year: ${fcf.map((v) => n(v, 1)).join(', ')}; total ${M(cum)}` : `FCF = (${n(e)} - ${n(da)} - ${n(int)}) x ${n(1 - t)} = ${M(fcf[0])} a year; total ${M(cum)}`, `Exit EV = ${n(E[4])} x ${n(x)} = ${M(E[4] * x)}`, `Exit equity = ${n(E[4] * x)} - ${n(debt)} + ${n(cum, 1)} = ${M(exitEq)}`];
  const why = `D&A and capex offset in cash, but D&A still cuts taxable income. ${x > m ? 'Part of this return comes from a higher exit multiple, which a careful investor would not count on.' : x < m ? 'The lower exit multiple takes back part of the gain from paying down debt.' : 'With the same multiple in and out, all the return comes from cash flow and growth.'}`;
  return variant(r, () => num(`${q} What is the MoM multiple, to two decimals?`, mo, 'x', [...steps, `MoM multiple = ${n(exitEq, 1)} / ${n(eq)} = ${X(mo)}`], why, 0.05), () => num(`${q} What is the exit equity, in $M?`, exitEq, '$M', steps, why, Math.max(1, exitEq * 0.01)),
    () => num(`${q} What is the IRR, in %? A good mental estimate is fine.`, ir * 100, '%', [...steps, `MoM multiple = ${n(exitEq, 1)} / ${n(eq)} = ${X(mo)}`, `IRR = ${n(mo)}^(1/5) - 1 = ${P(ir, 1)}`], why, 1));
});
gen('lbo-irr', 'lbo', 'Returns at exit', (r) => {
  const c = cos(r), y = pick(r, [3, 4, 5, 5]);
  const s = until(() => { const e = range(r, 50, 200, 10), m = range(r, 8, 12), d = Math.round(e * pick(r, [4, 5, 6]) / 10) * 10, e2 = Math.round(e * (1.1 + r() * 0.6) / 5) * 5, x = m + pick(r, [-1, 0, 0, 1]), d2 = Math.round(d * (0.3 + r() * 0.5) / 10) * 10, eq = e * m - d, out = e2 * x - d2; return { e, m, d, e2, x, d2, eq, out, mo: out / eq }; }, (v) => v.eq >= 0.3 * v.e * v.m && v.mo > 1.4 && v.mo < 4), ir = F.irrFromMoic({ moic: s.mo, years: y });
  const lead = `A PE firm bought ${c.full} for ${X(s.m)} EBITDA of ${M(s.e)}, using ${M(s.d)} of debt. After ${y} years EBITDA is ${M(s.e2)}, net debt is ${M(s.d2)}, and it sells at ${X(s.x)} EBITDA. No fees or dividends.`;
  const steps = [`Equity in = ${n(s.e)} x ${n(s.m)} - ${n(s.d)} = ${M(s.eq)}`, `Exit EV = ${n(s.e2)} x ${n(s.x)} = ${M(s.e2 * s.x)}`, `Equity out = ${n(s.e2 * s.x)} - ${n(s.d2)} = ${M(s.out)}`, `MoM multiple = ${n(s.out)} / ${n(s.eq)} = ${X(s.mo)}`];
  const why = 'Lenders are paid first at exit, so equity is what is left after net debt. Compare equity out with equity in, never with the full purchase price.';
  return variant(r, () => keyed(num(`${lead} What is the IRR, in %? An estimate within a point is fine.`, ir * 100, '%', [...steps, `IRR = ${n(s.mo)}^(1/${y}) - 1 = ${P(ir, 1)}`], why, 1), { n: y, i: '', pv: -s.eq, pmt: 0, fv: s.out }), () => num(`${lead} What is the MoM multiple, to two decimals?`, s.mo, 'x', steps, why, 0.03),
    () => { const grow = (s.e2 - s.e) * s.m; return num(`${lead} How much of the value created came from EBITDA growth, valued at the entry multiple, in $M?`, grow, '$M', [`EBITDA growth = ${n(s.e2)} - ${n(s.e)} = ${M(s.e2 - s.e)}`, `Value = ${n(s.e2 - s.e)} x ${n(s.m)} = ${M(grow)}`, `For reference, debt paydown gave ${M(s.d - s.d2)} and the multiple gave ${M((s.x - s.m) * s.e2)}`], 'The three sources are growth at the entry multiple, change in multiple on exit EBITDA, and debt paydown. They add up to equity out minus equity in.', EXACT); });
});
gen('credit-stats', 'lbo', 'Credit statistics', (r) => {
  const c = cos(r), e = range(r, 80, 300, 20), lev = pick(r, [2.5, 3, 4, 4.5, 5, 6]), sr = lev <= 3 ? lev - 1 : pick(r, [2, 2.5, 3]), debt = e * lev, senior = e * sr, cash = range(r, 20, 80, 20), kd = rate(r, [5, 6, 8, 10]), int = debt * kd, capex = Math.round(e * pick(r, [0.15, 0.2, 0.3]) / 5) * 5;
  const lead = `${c.full} has EBITDA of ${M(e)}, capex of ${M(capex)}, cash of ${M(cash)} and total debt of ${M(debt)}, of which ${M(senior)} is senior. All debt pays ${P(kd)} interest.`;
  return variant(r, () => num(`${lead} What is net debt to EBITDA, to one decimal?`, (debt - cash) / e, 'x', [`Net debt = ${n(debt)} - ${n(cash)} = ${M(debt - cash)}`, `Leverage = ${n(debt - cash)} / ${n(e)} = ${X((debt - cash) / e)}`], 'Net leverage gives credit for cash that could repay debt today. Total leverage does not.'),
    () => num(`${lead} What is EBITDA interest coverage, to one decimal?`, e / int, 'x', [`Interest = ${n(debt)} x ${P(kd)} = ${M(int)}`, `Coverage = ${n(e)} / ${n(int)} = ${X(e / int)}`], 'Coverage shows how far earnings could fall before interest goes unpaid. Lenders start to worry as it nears 2x.'),
    () => num(`${lead} What is (EBITDA - capex) / interest, to one decimal?`, (e - capex) / int, 'x', [`Interest = ${n(debt)} x ${P(kd)} = ${M(int)}`, `(${n(e)} - ${n(capex)}) / ${n(int)} = ${X((e - capex) / int)}`], 'This is stricter than plain coverage, because equipment must be replaced before lenders can count on the cash.'),
    () => num(`${lead} What is senior debt to EBITDA, to one decimal?`, senior / e, 'x', [`${n(senior)} / ${n(e)} = ${X(senior / e)}`], 'Senior lenders are paid first, so they look at leverage only through their own layer.'),
    () => { const cap = Math.ceil(lev) + 1, a = (1 - lev / cap) * 100; return num(`${lead} A covenant caps total debt to EBITDA at ${X(cap)}. By what percentage could EBITDA fall before the covenant breaks, with debt unchanged?`, a, '%', [`Lowest allowed EBITDA = ${n(debt)} / ${n(cap)} = ${M(debt / cap)}`, `Cushion = 1 - ${n(debt / cap)} / ${n(e)} = ${n(a, 1)}%`], 'Hold debt fixed and solve for the EBITDA that just meets the test. The fall in EBITDA is smaller than the gap between the two ratios suggests.', 0.3); });
});
gen('max-price', 'lbo', 'Most a PE firm can pay', (r) => {
  const c = cos(r), t = rate(r, [20, 20, 25]), y = pick(r, [3, 4, 5, 5]), k = annualFactor(t, y);
  const s = until(() => { const e = range(r, 60, 200, 10), e2 = Math.round(e * (1.2 + r() * 0.5) / 10) * 10, x = range(r, 8, 11), lev = pick(r, [4, 5]), d2 = Math.round(e * lev * (0.4 + r() * 0.4) / 10) * 10, a = F.maxPrice({ exitEquity: e2 * x - d2, targetIrr: t, years: y, debt: e * lev }); return { e, e2, x, lev, d2, out: e2 * x - d2, ...a }; }, (v) => v.price / v.e > 6.5 && v.price / v.e < 13 && v.equity > 0.25 * v.price);
  const lead = `A PE firm needs a ${P(t)} IRR over ${y} years from ${c.name}. At exit it expects EBITDA of ${M(s.e2)}, a ${X(s.x)} multiple and net debt of ${M(s.d2)}. No fees or dividends.`, steps = [`Exit equity = ${n(s.e2)} x ${n(s.x)} - ${n(s.d2)} = ${M(s.out)}`, `Required MoM multiple = ${n(1 + t)}^${y} = ${X(k, 3)}`, `Most equity today = ${n(s.out)} / ${n(k, 3)} = ${M(s.equity)}`], pr = [`Debt = ${n(s.e)} x ${n(s.lev)} = ${M(s.e * s.lev)}`, `Top price = ${n(s.equity, 1)} + ${n(s.e * s.lev)} = ${M(s.price)}`];
  const why = 'Work backward: exit equity, discounted at the target IRR, is the most equity you can put in. Discount the equity, not the exit enterprise value.', fin = ` Lenders will provide ${X(s.lev)} today's EBITDA of ${M(s.e)}.`;
  return variant(r, () => keyed(num(`${lead} What is the most equity it can invest today, in $M?`, s.equity, '$M', steps, why, s.equity * 0.01), { n: y, i: t * 100, pv: '', pmt: 0, fv: s.out }), () => num(`${lead}${fin} What is the most it can pay for the whole business, in $M?`, s.price, '$M', [...steps, ...pr], why, s.price * 0.01),
    () => num(`${lead}${fin} What is the highest entry EV/EBITDA multiple it can pay, to one decimal?`, s.price / s.e, 'x', [...steps, ...pr, `Multiple = ${n(s.price, 1)} / ${n(s.e)} = ${X(s.price / s.e, 1)}`], why, 0.11));
});

// ================================================================ markets
gen('ipo-proceeds', 'markets', 'IPO proceeds', (r) => {
  const c = cos(r), p = range(r, 14, 40, 2), pri = range(r, 5, 30, 5), sec = range(r, 5, 15, 5), sp = rate(r, [5, 6, 7]);
  const lead = `${c.full} prices its IPO at ${D(p)}. It sells ${n(pri)}M new shares, and early investors sell ${n(sec)}M of their own.`;
  return variant(r, () => num(`${lead} The gross spread is ${P(sp)}. Ignore other costs. How much does the company itself receive after the spread, in $M?`, p * pri * (1 - sp), '$M', [`Primary proceeds = ${n(pri)} x ${D(p)} = ${M(p * pri)}`, `Less spread = ${n(p * pri)} x ${P(sp)} = ${M(p * pri * sp)}`, `Net to company = ${M(p * pri * (1 - sp))}`], 'Only new shares raise money for the company. Cash from the secondary shares goes to the investors who sold them.'),
    () => num(`${lead} What is the total deal size before fees, in $M?`, p * (pri + sec), '$M', [`Shares sold = ${n(pri)} + ${n(sec)} = ${n(pri + sec)}M`, `Deal size = ${n(pri + sec)} x ${D(p)} = ${M(p * (pri + sec))}`], 'Deal size counts every share sold to the public. Split primary from secondary to see how much reaches the company.', EXACT),
    () => { const g = 0.15 * (pri + sec); return num(`${lead} The banks use the full 15% greenshoe on all shares sold, with the extra shares issued by the company. What are the company's gross proceeds, in $M?`, p * (pri + g), '$M', [`Greenshoe = 15% x (${n(pri)} + ${n(sec)}) = ${n(g)}M shares`, `Company sells ${n(pri)} + ${n(g)} = ${n(pri + g)}M`, `Gross proceeds = ${n(pri + g)} x ${D(p)} = ${M(p * (pri + g))}`], 'The option is sized on the whole offering, not only the new shares. Banks use it when the stock trades up; if it falls, they buy stock in the market instead.'); },
    () => { const pop = rate(r, [10, 15, 20, 25, 30, 50]); return num(`${lead} The stock closes its first day up ${P(pop)}. How much money did all sellers together leave on the table, in $M?`, p * pop * (pri + sec), '$M', [`First-day gain = ${D(p)} x ${P(pop)} = ${D(p * pop)} a share`, `Left on the table = ${n(p * pop)} x ${n(pri + sec)} = ${M(p * pop * (pri + sec))}`], 'It is the gain on the shares sold, not on all shares outstanding. A small pop rewards new holders; a huge one means the deal was priced too low.', Math.max(0.3, p * pop * (pri + sec) * 0.006)); });
});
gen('ipo-dilution', 'markets', 'Ownership after an IPO', (r) => {
  const c = cos(r), old = range(r, 60, 180, 10), nw = pick(r, [10, 15, 20, 30, 40]), p = range(r, 12, 40, 2), stake = rate(r, [20, 25, 30, 40, 50]), post = old + nw;
  const lead = `${c.full} has ${n(old)}M diluted shares before its IPO and sells ${n(nw)}M new shares at ${D(p)}.`;
  return variant(r, () => num(`${lead} The founder owns ${P(stake)} before the deal and sells nothing. What percentage does the founder own after it?`, stake * old / post * 100, '%', [`Founder shares = ${n(old)} x ${P(stake)} = ${n(old * stake)}M`, `Shares after IPO = ${n(old)} + ${n(nw)} = ${n(post)}M`, `Stake = ${n(old * stake)} / ${n(post)} = ${P(stake * old / post, 1)}`], 'The founder keeps the same shares while the total grows. That is dilution of ownership, though not of value if the price is fair.', 0.2),
    () => num(`${lead} What is the market value right after the IPO at the offering price, in $M?`, post * p, '$M', [`Shares after IPO = ${n(old)} + ${n(nw)} = ${n(post)}M`, `Post-money value = ${n(post)} x ${D(p)} = ${M(post * p)}`], `The new shares and the cash they raise both count, so this is post-money. Pre-money is ${M(old * p)}.`, Math.min(post * p * 0.005, nw * p * 0.4)),
    () => num(`${lead} What percentage of the company do the new investors own?`, nw / post * 100, '%', [`Shares after IPO = ${n(post)}M`, `New holders = ${n(nw)} / ${n(post)} = ${P(nw / post, 1)}`], `Divide by shares after the deal. Using the old count gives ${P(nw / old, 1)}, which is too high.`, 0.2),
    () => { const pre = range(r, 400, 1600, 100), raise = range(r, 100, 400, 50); return num(`${c.full} is valued at ${M(pre)} pre-money and raises ${M(raise)} of new equity in its IPO. No one else sells. What percentage do the new investors own?`, raise / (pre + raise) * 100, '%', [`Post-money = ${n(pre)} + ${n(raise)} = ${M(pre + raise)}`, `Stake = ${n(raise)} / ${n(pre + raise)} = ${P(raise / (pre + raise), 1)}`], 'New money buys a share of the post-money value, because the cash raised is now inside the company.', 0.2); });
});
gen('bond-price', 'markets', 'Bond prices', (r) => {
  const c = cos(r), cp = rate(r, [4, 5, 6, 7, 8]), y = until(() => cp + pick(r, [-2, -1, 1, 2, 3]) / 100, (v) => v >= 0.03), T = pick(r, [2, 3, 3, 4]), a = F.bondPrice({ couponRate: cp, ytm: y, years: T, freq: 1 });
  return variant(r, () => keyed(num(`${c.full} has a bond with ${T} years left, a ${P(cp)} coupon paid once a year and a par value of $100. The market yield is ${P(y)}. What is the price, in dollars per $100 of face?`, a, '$', [...F.bondFlows({ couponRate: cp, years: T, freq: 1 }).map((f) => `Year ${f.period}: ${n(f.cash)} / ${n(1 + y)}^${f.period} = ${n(f.cash / (1 + y) ** f.period)}`), `Price = ${D(a)}`], `The coupon is ${cp > y ? 'above' : 'below'} the market yield, so the bond must trade ${cp > y ? 'above' : 'below'} par. Check that direction before you compute anything.`, 0.1), { n: T, i: y * 100, pv: '', pmt: cp * 100, fv: 100 }),
    () => { const t = range(r, 3, 6), i = rate(r, [5, 6, 8, 10]), z = 100 / annualFactor(i, t); return keyed(num(`A zero-coupon bond from ${c.name} pays $100 in ${t} years. The yield is ${P(i)}, compounded annually. What is the price, in dollars?`, z, '$', [`Price = 100 / ${n(1 + i)}^${t}`, `= 100 / ${n(annualFactor(i, t), 4)} = ${D(z)}`], 'With no coupons, the whole return is the climb from price to par. That single far-off payment also gives it the most rate risk for its maturity.', 0.1), { n: t, i: i * 100, pv: '', pmt: 0, fv: 100 }); },
    () => { const px = until(() => range(r, 80, 115, 5), (v) => v !== 100); return num(`${c.name}'s bonds pay a ${P(cp)} coupon on $100 of face and trade at ${D(px)}. What is the current yield, in %? Answer to one or two decimals.`, cp * 100 / px * 100, '%', [`Annual coupon = ${D(cp * 100)}`, `Current yield = ${n(cp * 100)} / ${n(px)} = ${P(cp * 100 / px)}`], `Current yield ignores the move to par at maturity. Here yield to maturity is ${px < 100 ? 'higher, because holders also gain the discount' : 'lower, because holders lose the premium'}.`, 0.06); });
});
gen('approx-ytm', 'markets', 'Approximate yield to maturity', (r) => {
  const c = cos(r), cp = rate(r, [4, 5, 6, 7, 8]), T = pick(r, [4, 5, 8, 10]), px = until(() => range(r, 80, 112, 2), (v) => v !== 100), a = F.approxYtm({ price: px, couponRate: cp, years: T }), pull = (100 - px) / T;
  return keyed(num(say(r, `${c.full} has a bond trading at ${D(px)} per $100 of face. It pays a ${P(cp)} annual coupon and matures in ${T} years.`, `You can buy ${c.name}'s ${P(cp)} annual-coupon bond, due in ${T} years, for ${D(px)} per $100 of face.`) + ` Use the shortcut: coupon plus yearly pull to par, over the average of price and par. What is the approximate yield to maturity, in %?`, a * 100, '%', [`Yearly pull to par = (100 - ${n(px)}) / ${T} = ${n(pull)}`, `Average of price and par = (${n(px)} + 100) / 2 = ${n((px + 100) / 2)}`, `Yield = (${n(cp * 100)} + ${minus(pull)}) / ${n((px + 100) / 2)} = ${P(a)}`], `The bond trades ${px < 100 ? 'below par, so yield is above the coupon' : 'above par, so yield is below the coupon'}. The current yield of ${P(cp * 100 / px)} misses the move back to $100.`, 0.11), { n: T, i: '', pv: -px, pmt: cp * 100, fv: 100, note: 'This is the exact yield to maturity. The shortcut gets you close without a calculator.' });
});
gen('duration-move', 'markets', 'Duration and price moves', (r) => {
  const c = cos(r), du = pick(r, [2, 3, 4, 4.5, 5, 6, 7, 8]), bp = pick(r, [25, 50, 75, 100]), up = r() < 0.55, dy = (up ? bp : -bp) / 10000, chg = F.priceMove({ modifiedDuration: du, dy }), px = pick(r, [90, 95, 98, 100, 104, 110]), pos = range(r, 10, 100, 10);
  const lead = `${c.name}'s bond has a modified duration of ${n(du)}. Its yield ${up ? 'rises' : 'falls'} by ${bp} basis points.`, base = [`Yield change = ${up ? '' : '-'}${bp} bps = ${P(dy)}`, `Price change = -${n(du)} x ${P(dy)} = ${P(chg)}`], why = 'Prices move opposite to yields, by about duration times the change. The estimate is linear, so it is slightly too pessimistic for large moves in either direction.';
  return variant(r, () => num(`${lead} Using duration only, by what percentage does the price change? Use a minus sign for a fall.`, chg * 100, '%', base, why, 0.05), () => num(`${lead} It was priced at ${D(px)}. Using duration only, what is the new price, in dollars?`, px * (1 + chg), '$', [...base, `New price = ${n(px)} x ${n(1 + chg, 4)} = ${D(px * (1 + chg))}`], why, 0.06),
    () => { const cx = pick(r, [40, 60, 80, 100]), b = 200, d2 = (up ? b : -b) / 10000, a = F.priceMove({ modifiedDuration: du, convexity: cx, dy: d2 }); return num(`${c.name}'s bond has a modified duration of ${n(du)} and convexity of ${cx}, in years squared. Its yield ${up ? 'rises' : 'falls'} by ${b} basis points. Using both, by what percentage does the price change? Use a minus sign for a fall.`, a * 100, '%', [`Duration effect = -${n(du)} x ${P(d2)} = ${P(-du * d2)}`, `Convexity effect = 0.5 x ${cx} x ${n(d2)}^2 = +${P(0.5 * cx * d2 ** 2)}`, `Total = ${P(a)}`], 'For an ordinary bond, convexity helps the holder both ways: it softens losses and adds to gains. The square makes the term positive whichever way yields move.', 0.1); },
    () => { const a = pos * chg; return num(`A desk holds ${M(pos)} market value of a bond with a modified duration of ${n(du)}. Yields ${up ? 'rise' : 'fall'} ${bp} basis points. Using duration only, what is the gain or loss, in $M? Use a minus sign for a loss, and answer to two decimals.`, a, '$M', [...base, `Gain or loss = ${M(pos)} x ${P(chg)} = ${M(a, 2)}`], why, Math.max(0.006, Math.abs(a) * 0.01)); });
});
gen('conversion-premium', 'markets', 'Convertible bond terms', (r) => {
  const c = cos(r), st = pick(r, [20, 25, 30, 40, 50]), pm = rate(r, [20, 25, 30, 35, 40]), cv = st * (1 + pm), ra = 1000 / cv;
  const cp2 = pick(r, [20, 25, 40, 50]), k = 1000 / cp2, now = cp2 * pick(r, [0.8, 0.9, 1.1, 1.2]), par = k * now, mk = Math.round(Math.max(par * (1.05 + r() * 0.15), 900) / 10) * 10;
  return variant(r, () => num(`${c.full} issues a convertible when its stock is at ${D(st)}. The conversion price is ${D(cv)}. What is the conversion premium, in %?`, pm * 100, '%', [`Premium = ${n(cv)} / ${n(st)} - 1 = ${P(pm)}`], 'It is how far the stock must climb before converting beats taking par at maturity. Issuers like a high premium because fewer shares are given up.', 0.3),
    () => num(`${c.full} has a stock price of ${D(st)} and issues $1,000 convertible bonds at a ${P(pm)} conversion premium. How many shares does each bond convert into? Answer to one decimal.`, ra, 'shares', [`Conversion price = ${D(st)} x ${n(1 + pm)} = ${D(cv)}`, `Conversion ratio = 1,000 / ${n(cv)} = ${n(ra)} shares`], `Divide par value by the conversion price, not the stock price. Using ${D(st)} gives ${n(1000 / st, 1)} shares and forgets the premium.`, 0.06),
    () => num(`A $1,000 convertible from ${c.name} converts at ${D(cp2)}. The stock is at ${D(now)}. What is the bond's conversion value (parity), in dollars?`, par, '$', [`Conversion ratio = 1,000 / ${n(cp2)} = ${n(k)} shares`, `Conversion value = ${n(k)} x ${D(now)} = ${D(par)}`], 'Parity is what the shares inside the bond are worth right now. The bond trades above it because holders also keep the downside protection of debt.', 1),
    () => num(`A $1,000 convertible from ${c.name} converts into ${n(k)} shares. The stock is at ${D(now)} and the bond trades at ${D(mk)}. How far above conversion value does it trade, in %?`, (mk / par - 1) * 100, '%', [`Conversion value = ${n(k)} x ${D(now)} = ${D(par)}`, `Premium = ${n(mk)} / ${n(par)} - 1 = ${P(mk / par - 1, 1)}`], 'The extra price pays for coupons, the promise of par, and time for the stock to rise. It shrinks as the stock climbs well past the conversion price.', 0.3));
});
gen('follow-on', 'markets', 'Follow-on offerings', (r) => {
  const c = cos(r), p = pick(r, [20, 25, 30, 40, 50]), di = rate(r, [2, 4, 5, 6, 8, 10]), fee = rate(r, [3, 4, 5]), nw = range(r, 5, 25, 5), old = range(r, 80, 240, 20), op = p * (1 - di), eps = pick(r, [1.5, 2, 2.5]);
  const lead = `${c.full} trades at ${D(p)} with ${n(old)}M shares. It sells ${n(nw)}M new shares at a ${P(di)} discount to market.`;
  return variant(r, () => num(`${lead} The underwriting fee is ${P(fee)} of gross proceeds. What are net proceeds, in $M?`, op * nw * (1 - fee), '$M', [`Offer price = ${D(p)} x ${n(1 - di)} = ${D(op)}`, `Gross proceeds = ${n(op)} x ${n(nw)} = ${M(op * nw)}`, `Net proceeds = ${n(op * nw)} x ${n(1 - fee)} = ${M(op * nw * (1 - fee))}`], 'The company pays twice: a discount to investors and a fee to banks. The fee is charged on gross proceeds, after the discount.'),
    () => { const cost = 1 - (1 - di) * (1 - fee); return num(`${lead} The underwriting fee is ${P(fee)} of gross proceeds. Counting both the discount and the fee, what is the all-in cost as a % of market price? Answer to one or two decimals.`, cost * 100, '%', [`Kept per dollar of market value = ${n(1 - di)} x ${n(1 - fee)} = ${n((1 - di) * (1 - fee), 4)}`, `All-in cost = ${P(cost)}`], `Adding the two gives ${P(di + fee)}, which is slightly high because the fee applies to the lower offer price.`, 0.06); },
    () => { const ni = old * eps, a = (old / (old + nw) - 1) * 100; return num(`${lead} Net income is ${M(ni)} and does not change this year, because the cash is not yet invested. Treat the shares as outstanding all year. By what percentage does EPS change? Use a minus sign for a fall.`, a, '%', [`EPS before = ${n(ni)} / ${n(old)} = ${D(eps)}`, `EPS after = ${n(ni)} / ${n(old + nw)} = ${D(ni / (old + nw))}`, `Change = ${n(old)} / ${n(old + nw)} - 1 = ${n(a, 1)}%`], `The share count rises ${P(nw / old, 1)} but EPS falls by less, because the bigger number is now the base. Putting the cash to work can win it back.`, 0.15); },
    () => { const need = range(r, 100, 500, 50), a = need / (op * (1 - fee)); return num(`${c.full} trades at ${D(p)} and must raise ${M(need)} after costs. The offer will be priced at a ${P(di)} discount, with a fee of ${P(fee)} of gross proceeds. How many shares must it sell, in millions? Answer to one decimal.`, a, 'M shares', [`Offer price = ${D(op)}`, `Net per share = ${n(op)} x ${n(1 - fee)} = ${n(op * (1 - fee), 3)}`, `Shares = ${n(need)} / ${n(op * (1 - fee), 3)} = ${n(a)}M`], `Dividing by the market price gives ${n(need / p, 1)}M, which would raise too little once the discount and fee come out.`, 0.07); });
});

/** id -> {title, unit, make(rng) -> num step} */
export const GENERATORS = G;
/** Build a drill. The same id and seed always give the same question. */
export function makeGen(id, seed = Math.floor(Math.random() * 2 ** 32)) {
  const g = Object.hasOwn(G, id) ? G[id] : null;
  if (!g) throw new Error(`Unknown generator: ${id}`);
  return { ...g.make(makeRng(`${id}:${seed}`)), gen: id, seed };
}
