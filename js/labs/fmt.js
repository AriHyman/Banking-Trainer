// Number formats for labs and games. True minus is avoided so figures read the same everywhere.
const neg = (v, s) => (v < 0 ? '-' : '') + s;
const round = (v, d) => { const x = Number(v.toFixed(d)); return x === 0 ? 0 : x; };
const commas = (v, d) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const money = (v, d = 0) => { const x = round(v, d); return neg(x, `$${commas(x, d)}M`); };
export const dollars = (v, d = 2) => { const x = round(v, d); return neg(x, `$${commas(x, d)}`); };
export const num = (v, d = 0) => { const x = round(v, d); return neg(x, commas(x, d)); };
export const pct = (v, d = 1) => v == null || Number.isNaN(v) ? 'n/a' : `${num(v, d)}%`;
export const mult = (v, d = 1) => Number.isFinite(v) ? `${num(v, d)}x` : 'n/a';
export const signed = (v, f = num) => (f(v).startsWith('-') ? '' : /[1-9]/.test(f(v)) ? '+' : '') + f(v);
export const years = v => `${v} ${v === 1 ? 'year' : 'years'}`;
export const bps = v => `${signed(v)} bps`;
