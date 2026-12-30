// Turns a learner's response into a result. Response shapes are listed in docs/CONTRACT.md.
// `detail` is {parts:boolean[]} for multi-part steps, or {value, hint?} for numbers.

const EPS = 1e-9;

/** Lower-case, drop apostrophes, turn other punctuation into spaces. Decimal points inside numbers survive. */
export const normalize = (text) => String(text ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/['\u2018\u2019\u02bc]/g, '').replace(/[^a-z0-9%.]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Parse what people type: "$1,200", "12.5%", "3.2x", "(40)", "-$5", "$1.2bn" (= 1200, since money is in $M), "8 years".
 * Anything ambiguous or unreadable is NaN, never a silent guess.
 */
export function parseNum(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
  if (typeof input !== 'string') return NaN;
  let s = input.trim().toLowerCase().replace(/[\u2212\u2012\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ');
  let sign = 1;
  const wrap = s.match(/^(\$?)\s*\((.*)\)\s*(%|x)?$/);
  if (wrap) { if (/[-+]/.test(wrap[2])) return NaN; sign = -1; s = `${wrap[1]}${wrap[2]}${wrap[3] || ''}`; }
  const m = s.match(/^([-+]?)\s*\$?\s*([-+]?)\s*(\d{1,3}(?:[, ]\d{3})+(?:\.\d*)?|\d+(?:\.\d*)?|\.\d+)\s*([a-z%$ ]*)$/);
  if (!m || (m[1] && m[2])) return NaN;
  const unit = m[4].replace(/[$ ]/g, '');
  const scale = { '': 1, '%': 1, percent: 1, pct: 1, x: 1, times: 1, turns: 1, m: 1, mm: 1, mn: 1, million: 1, b: 1000, bn: 1000, billion: 1000, bps: 1, bp: 1, basispoints: 1,
    years: 1, year: 1, yrs: 1, yr: 1, y: 1, shares: 1, share: 1, mshares: 1, mmshares: 1, millionshares: 1, dollars: 1, pershare: 1 }[unit];
  if (scale === undefined) return NaN;
  return sign * (m[1] === '-' || m[2] === '-' ? -1 : 1) * Number(m[3].replace(/[, ]/g, '')) * scale || 0;
}

const near = (value, answer, tol) => Number.isFinite(value) && Math.abs(value - answer) <= tol + EPS;
const parts = (flags) => {
  const right = flags.filter(Boolean).length;
  return { correct: flags.length > 0 && right === flags.length, score: flags.length ? right / flags.length : 0, detail: { parts: flags } };
};
const single = (ok) => ({ correct: ok, score: ok ? 1 : 0 });
const list = (r) => (Array.isArray(r) ? r : []);

function gradeNum(step, response) {
  const value = parseNum(response);
  if (near(value, step.answer, step.tol ?? 0)) return { correct: true, score: 1, detail: { value } };
  const detail = { value };
  if (!Number.isFinite(value)) detail.hint = 'Type a number, such as 12.5 or (40).';
  else if (step.answer !== 0 && near(-value, step.answer, step.tol ?? 0)) detail.hint = 'Right size, wrong sign.';
  else if (step.unit === '%' && near(value * 100, step.answer, step.tol ?? 0)) detail.hint = 'Enter percents as 12.5, not 0.125.';
  else if (step.answer !== 0 && [10, 100, 1000, 1e6].some((k) => near(value / k, step.answer, step.tol ?? 0) || near(value * k, step.answer, step.tol ?? 0))) detail.hint = 'Right digits. Check the decimal place or the units.';
  return { correct: false, score: 0, detail };
}

/** @returns {{correct:boolean, score:number, detail?:object}} */
export function grade(step, response) {
  switch (step?.t) {
    case 'teach': case 'event': case 'lab': return single(true); // nothing to get wrong
    case 'mcq': case 'intern': return single(Number.isInteger(response) && response === step.answer);
    case 'tf': return single(typeof response === 'boolean' && response === step.answer);
    case 'num': return gradeNum(step, response);
    case 'predict': {
      const value = parseNum(response);
      if (!Number.isFinite(value)) return { correct: false, score: 0, detail: { value } };
      const diff = value - step.answer, correct = Math.abs(diff) <= step.close + EPS;
      return { correct, score: correct ? 1 : Math.max(0, 1 - Math.abs(diff) / ((step.max - step.min) || 1)), detail: { value, diff } };
    }
    case 'multi': {
      const chosen = new Set(list(response)), want = new Set(step.answers);
      const flags = step.choices.map((_, i) => chosen.has(i) === want.has(i));
      const hits = [...want].filter((i) => chosen.has(i)).length, wrong = [...chosen].filter((i) => !want.has(i)).length;
      return { correct: hits === want.size && wrong === 0, score: Math.max(0, (hits - wrong) / want.size), detail: { parts: flags } };
    }
    case 'order': { const r = list(response); return parts(step.items.map((_, i) => r[i] === i)); }
    case 'match': { const r = list(response); return parts(step.pairs.map((_, i) => r[i] === i)); }
    case 'bucket': { const r = list(response); return parts(step.items.map(([, b], i) => r[i] === b)); }
    case 'fill': { const r = list(response); return parts(step.answers.map((a, i) => r[i] != null && String(r[i]).trim().toLowerCase() === String(a).trim().toLowerCase())); }
    case 'stmt': { const r = list(response); return parts(step.lines.map((l, i) => near(parseNum(r[i]), l.answer, step.tol ?? 0.05))); }
    case 'chain': { const r = list(response); return parts(step.links.map((l, i) => r[i] === l.answer)); }
    case 'spot': return single(Array.isArray(step.answer)
      ? Array.isArray(response) && response.length === 2 && response[0] === step.answer[0] && response[1] === step.answer[1]
      : Number.isInteger(response) && response === step.answer);
    default: throw new Error(`Cannot grade step type "${step?.t}"`); // `gen` steps are resolved to `num` by session.js / makeGen
  }
}

/** Does normalized `text` (padded with spaces) contain keyword `k` starting at a word boundary? */
function hits(text, k) {
  const key = normalize(k);
  if (!key) return false;
  const last = key.split(' ').pop();
  for (let i = text.indexOf(` ${key}`); i >= 0; i = text.indexOf(` ${key}`, i + 1)) {
    const rest = text.slice(i + 1 + key.length);
    if (/\d$/.test(key)) { if (!/^(\d|\.\d)/.test(rest)) return true; } // "10" is not "100" or "10.5"
    else if (last.length <= 2 ? /^s?(\s|%)/.test(rest) : true) return true; // "ev" is not "every"; longer keys match word starts
  }
  return false;
}
/** Which points did a recited answer cover? @param {string} text @param {{p:string,k:string[]}[]} points @returns {boolean[]} */
export function gradeRecite(text, points) {
  const t = ` ${normalize(text)} `;
  return points.map((p) => p.k.some((k) => hits(t, k)));
}
