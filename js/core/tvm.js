// Time value of money, solved the way a TI-84 Plus does it.
// N is the number of payments, I% the yearly rate, P/Y payments per year, C/Y compounding periods per year.
// Money you pay out is negative and money you receive is positive, and
//   PV + PMT x (1 + i x BEGIN) x (1 - (1 + i)^-N) / i + FV x (1 + i)^-N = 0
import { calc } from './sheet.js';

export const KEYS = ['n', 'i', 'pv', 'pmt', 'fv'];
export const NAMES = { n: 'N', i: 'I%', pv: 'PV', pmt: 'PMT', fv: 'FV', py: 'P/Y', cy: 'C/Y' };

/** Reads what someone typed: "-1,000", "$90000", "30*12", "10%". Null when it is empty or not a number. */
export function read(s) {
  const t = String(s ?? '').replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/[$,\s%]/g, '');
  if (!t || !/^[-+*/^().\deE]+$/.test(t)) return null;
  const v = calc({ A1: `=${t}` })('A1');
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
const perPeriod = (I, py, cy) => (1 + I / 100 / cy) ** (cy / py) - 1;
const yearly = (i, py, cy) => ((1 + i) ** (py / cy) - 1) * cy * 100;
/** What is left over if these numbers do not balance. */
function gap({ n, pv, pmt, fv, begin }, i) {
  if (Math.abs(i) < 1e-10) return pv + pmt * n + fv;
  const d = (1 + i) ** -n;
  return pv + (pmt * (1 + (begin ? i : 0)) * (1 - d)) / i + fv * d;
}
function findRate(x) {
  const f = (i) => gap(x, i), grid = [0];
  for (let k = 1; k <= 400; k++) grid.push(1.02 ** k * 0.001 - 0.001); // out to about 275% a period
  const scan = (pts) => { for (let k = 1; k < pts.length; k++) { let a = pts[k - 1], b = pts[k], fa = f(a); const fb = f(b); if (fa === 0) return a; if (fa * fb < 0) { for (let j = 0; j < 200; j++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } } return (a + b) / 2; } } return NaN; };
  const up = scan(grid);
  return Number.isFinite(up) ? up : scan([0, ...Array.from({ length: 99 }, (_, k) => -(k + 1) / 100)]);
}
/** Solve for one of n, i, pv, pmt, fv. The rest are numbers. NaN when nothing fits. */
export function solveTvm(key, { n = 0, i = 0, pv = 0, pmt = 0, fv = 0, py = 1, cy = py, begin = false }) {
  if (!(py > 0) || !(cy > 0) || (key !== 'n' && !(n > 0))) return NaN;
  const x = { n, pv, pmt, fv, begin };
  if (key === 'i') return yearly(findRate(x), py, cy);
  const r = perPeriod(i, py, cy);
  if (!(r > -1)) return NaN;
  const d = (1 + r) ** -n, b = 1 + (begin ? r : 0), ann = Math.abs(r) < 1e-10 ? n : (b * (1 - d)) / r;
  let out = NaN;
  if (key === 'pv') out = -(pmt * ann + fv * d);
  if (key === 'fv') out = -(pv + pmt * ann) / d;
  if (key === 'pmt') out = -(pv + fv * d) / ann;
  if (key === 'n') { if (Math.abs(r) < 1e-10) out = -(pv + fv) / pmt; else { const k = (pmt * b) / r; out = Math.log((k - fv) / (k + pv)) / Math.log(1 + r); } if (!(out > 0)) return NaN; }
  return Number.isFinite(out) ? out + 0 : NaN;
}
/** A worked setting such as {n:'5', i:'10', pv:'', pmt:'0', fv:'90000'}: the empty one is what you solve for. */
export function solveSetting(s) {
  const key = KEYS.find((k) => read(s[k]) === null), v = Object.fromEntries(KEYS.map((k) => [k, read(s[k]) ?? 0])), py = read(s.py) ?? 1;
  return { key, value: solveTvm(key, { ...v, py, cy: read(s.cy) ?? py, begin: !!s.begin }) };
}
/** Up to ten digits, as the calculator shows them. */
export const digits = (x) => String(Number(Number(x).toPrecision(10)));
