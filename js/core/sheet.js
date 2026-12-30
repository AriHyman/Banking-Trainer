// A small spreadsheet engine: cells are {A1: 'raw text'}, formulas start with "=". Pure, no DOM, no eval.
import { npv as npvAt, irr } from './finance.js';

export class SheetError extends Error {}
const fail = (code) => { throw new SheetError(code); };
export const colName = (n) => (n < 26 ? '' : String.fromCharCode(64 + Math.floor(n / 26))) + String.fromCharCode(65 + (n % 26));
export const colIndex = (s) => [...s.toUpperCase()].reduce((t, c) => t * 26 + c.charCodeAt(0) - 64, 0) - 1;
const split = (ref) => { const m = /^\$?([A-Z]{1,2})\$?(\d{1,3})$/i.exec(ref); return m && { c: colIndex(m[1]), r: +m[2] }; };
export const addr = (c, r) => `${colName(c)}${r}`;

/** "1,200" -> 1200, "$5" -> 5, "25%" -> 0.25, "(40)" -> -40, "2.5x" -> 2.5; text -> null */
export function parseLiteral(raw) {
  let s = String(raw ?? '').trim().replace(/−/g, '-');
  if (!s) return null;
  const paren = /^\(.*\)$/.test(s); if (paren) s = s.slice(1, -1);
  const pct = /%$/.test(s);
  s = s.replace(/[$,\s]/g, '').replace(/[%x]$/i, '');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s) / (pct ? 100 : 1);
  return paren ? -n : n;
}

const TOKEN = /\s*(?:(\$?[A-Z]{1,2}\$?\d{1,3}(?![A-Z0-9(])(?:\s*:\s*\$?[A-Z]{1,2}\$?\d{1,3})?)|((?:\d+\.?\d*|\.\d+)(?:E[-+]?\d+)?)|([A-Z]+)(?=\s*\()|(<=|>=|<>|[-+*/^%(),<>=])|"([^"]*)")/iy;
function lex(src) {
  const out = []; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    if (!src.slice(TOKEN.lastIndex).trim()) break;
    const m = TOKEN.exec(src); if (!m) fail('#ERROR');
    out.push(m[1] ? { t: 'ref', v: m[1].replace(/[\s$]/g, '').toUpperCase() } : m[2] ? { t: 'num', v: +m[2] } : m[3] ? { t: 'fn', v: m[3].toUpperCase() } : m[4] ? { t: 'op', v: m[4] } : { t: 'str', v: m[5] ?? '' });
  }
  return out;
}

const nums = (args) => args.flat(Infinity).filter((x) => typeof x === 'number');
const one = (x) => { if (Array.isArray(x)) fail('#VALUE'); if (x === '' || x === null || x === undefined) return 0; if (typeof x === 'boolean') return +x; if (typeof x !== 'number') fail('#VALUE'); return x; };
const need = (a) => (a.length ? a : fail('#NUM'));
/** pv(1+i)^n + pmt((1+i)^n - 1)/i + fv = 0, payments at period end, money out is negative */
export const tvm = {
  fv: (i, n, pmt, pv) => -(pv * (1 + i) ** n + (i ? (pmt * ((1 + i) ** n - 1)) / i : pmt * n)),
  pv: (i, n, pmt, fv) => -(fv + (i ? (pmt * ((1 + i) ** n - 1)) / i : pmt * n)) / (1 + i) ** n,
  pmt: (i, n, pv, fv) => -(pv * (1 + i) ** n + fv) / (i ? ((1 + i) ** n - 1) / i : n),
  n: (i, pmt, pv, fv) => (i ? Math.log((pmt - fv * i) / (pmt + pv * i)) / Math.log(1 + i) : -(pv + fv) / pmt),
  i: (n, pmt, pv, fv) => {
    const f = (i) => pv + (i ? (pmt * (1 - (1 + i) ** -n)) / i : pmt * n) + fv * (1 + i) ** -n;
    let lo = -0.99, hi = 1; while (f(lo) * f(hi) > 0 && hi < 1e4) hi *= 2;
    if (f(lo) * f(hi) > 0) return NaN;
    for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; }
    return (lo + hi) / 2;
  },
};
const FN = {
  SUM: (a) => nums(a).reduce((t, x) => t + x, 0),
  AVERAGE: (a) => { const n = need(nums(a)); return n.reduce((t, x) => t + x, 0) / n.length; },
  MIN: (a) => Math.min(...need(nums(a))), MAX: (a) => Math.max(...need(nums(a))),
  MEDIAN: (a) => { const n = need(nums(a)).slice().sort((x, y) => x - y), h = n.length >> 1; return n.length % 2 ? n[h] : (n[h - 1] + n[h]) / 2; },
  COUNT: (a) => nums(a).length, ABS: ([x]) => Math.abs(one(x)),
  ROUND: ([x, d]) => { const p = 10 ** one(d); return Math.round(one(x) * p) / p; },
  SQRT: ([x]) => Math.sqrt(one(x)), LN: ([x]) => Math.log(one(x)), EXP: ([x]) => Math.exp(one(x)),
  NPV: ([r, ...f]) => npvAt(one(r), [0, ...nums(f)]), // like Excel: the first cash flow is one period away
  IRR: (a) => irr(nums(a)),
  PV: ([i, n, p, f]) => tvm.pv(one(i), one(n), one(p), one(f)), FV: ([i, n, p, v]) => tvm.fv(one(i), one(n), one(p), one(v)),
  PMT: ([i, n, v, f]) => tvm.pmt(one(i), one(n), one(v), one(f)), NPER: ([i, p, v, f]) => tvm.n(one(i), one(p), one(v), one(f)),
  RATE: ([n, p, v, f]) => tvm.i(one(n), one(p), one(v), one(f)),
};
export const FUNCTIONS = [...Object.keys(FN), 'IF'];

function run(src, get) {
  const k = lex(src); let i = 0;
  const is = (...v) => k[i]?.t === 'op' && v.includes(k[i].v), eat = (v) => (is(v) ? i++ : fail('#ERROR'));
  const bin = (next, ops) => () => { let a = next(); while (is(...Object.keys(ops))) { const f = ops[k[i++].v]; a = f(a, next()); } return a; };
  const range = (v) => { const [a, b] = v.split(':').map(split), out = []; for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) out.push(get(addr(c, r))); return out; };
  const atom = () => {
    const t = k[i++]; if (!t) fail('#ERROR');
    if (t.t === 'num' || t.t === 'str') return t.v;
    if (t.t === 'ref') return t.v.includes(':') ? range(t.v) : get(t.v);
    if (t.t === 'fn') {
      eat('('); const args = [];
      if (t.v === 'IF') { // only the branch taken is evaluated for errors
        const from = () => { try { return { v: expr() }; } catch (e) { let d = 0; while (k[i] && !(d === 0 && is(',', ')'))) { if (is('(')) d++; if (is(')')) d--; i++; } return { e }; } };
        const c = expr(); eat(','); const a = from(); let b = { v: false }; if (is(',')) { i++; b = from(); } eat(')');
        const p = c ? a : b; if (p.e) throw p.e; return p.v;
      }
      if (!is(')')) { args.push(expr()); while (is(',')) { i++; args.push(expr()); } } eat(')');
      return (FN[t.v] || fail('#NAME'))(args);
    }
    if (t.v === '(') { const v = expr(); eat(')'); return v; }
    return fail('#ERROR');
  };
  const post = () => { let a = atom(); while (is('%')) { i++; a = one(a) / 100; } return a; };
  const unary = () => { if (is('-')) { i++; return -one(unary()); } if (is('+')) { i++; return unary(); } return post(); }; // as in Excel, -2^2 is 4
  const pow = bin(unary, { '^': (a, b) => one(a) ** one(b) });
  const mul = bin(pow, { '*': (a, b) => one(a) * one(b), '/': (a, b) => (one(b) === 0 ? fail('#DIV/0') : one(a) / one(b)) });
  const add = bin(mul, { '+': (a, b) => one(a) + one(b), '-': (a, b) => one(a) - one(b) });
  const expr = bin(add, { '=': (a, b) => a === b, '<>': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b });
  const v = expr(); if (i < k.length) fail('#ERROR');
  if (Array.isArray(v)) fail('#VALUE');
  if (typeof v === 'number' && !Number.isFinite(v)) fail('#NUM');
  return v;
}

/** Work out every cell. Returns get(ref) -> number | text | '' | {error}. */
export function calc(cells) {
  const memo = new Map(), busy = new Set();
  const value = (ref) => {
    if (memo.has(ref)) { const m = memo.get(ref); if (m instanceof SheetError) throw m; return m; }
    if (busy.has(ref)) fail('#CIRC');
    const raw = String(cells[ref] ?? '').trim(); let out;
    if (raw.startsWith('=')) { busy.add(ref); try { out = run(raw.slice(1), value); } catch (e) { const x = e instanceof SheetError ? e : new SheetError('#ERROR'); memo.set(ref, x); throw x; } finally { busy.delete(ref); } }
    else out = parseLiteral(raw) ?? raw;
    memo.set(ref, out); return out;
  };
  return (ref) => { try { return value(ref.toUpperCase()); } catch (e) { return { error: e.message }; } };
}

/** Move a formula the way copy and paste does: plain references shift, $ references stay. */
export const shift = (raw, dc, dr) => (String(raw).startsWith('=') ? raw.replace(/(\$?)([A-Z]{1,2})(\$?)(\d{1,3})(?![A-Z0-9(])/gi, (m, a, c, b, r) => {
  const nc = a ? colIndex(c) : colIndex(c) + dc, nr = b ? +r : +r + dr;
  return nc < 0 || nr < 1 ? '#REF' : `${a}${colName(nc)}${b}${nr}`;
}) : raw);
export const refsIn = (raw) => (String(raw).startsWith('=') ? [...new Set((String(raw).match(/\$?[A-Z]{1,2}\$?\d{1,3}(?![A-Z0-9(])/gi) || []).map((r) => r.replace(/\$/g, '').toUpperCase()))] : []);

/** General number display. fmt: 'n0' 'n1' 'n2' 'pct' 'x' 'usd' */
export function show(v, fmt) {
  if (v && typeof v === 'object') return v.error;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v !== 'number') return v ?? '';
  const f = (x, d, lo = d) => { const s = Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: lo, maximumFractionDigits: d }); return x < 0 && Number(s.replace(/,/g, '')) !== 0 ? `(${s})` : s; };
  if (fmt === 'pct') return `${f(v * 100, 1)}%`; if (fmt === 'x') return `${f(v, 1)}x`; if (fmt === 'usd') return v < 0 ? `(${`$${f(-v, 2)}`})` : `$${f(v, 2)}`;
  if (/^n\d$/.test(fmt || '')) return f(v, +fmt[1]);
  return f(v, Math.abs(v) >= 1000 ? 1 : 4, 0);
}
