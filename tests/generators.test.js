import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GENERATORS, makeGen } from '../js/core/generators.js';
import { grade } from '../js/core/grade.js';
import { solveSetting } from '../js/core/tvm.js';
import { UNIT_ORDER } from '../js/core/content.js';

const src = readFileSync(new URL('./validate-content.mjs', import.meta.url), 'utf8');
const IDS = src.match(/GENS = '([^']+)'/)[1].split(' ');
const UNITS = ['$', '$M', '%', 'x', 'shares', 'M shares', 'years', 'bps', ''];
const RANGE = { '$': [0.5, 1200], '$M': [-600, 60000], '%': [-50, 100], x: [0.1, 40], 'M shares': [0.2, 500], shares: [5, 60], years: [2, 20], '': [0.4, 3] };
const SEEDS = 300;

test('ids match the contract', () => assert.deepEqual(Object.keys(GENERATORS).sort(), [...IDS].sort()));

for (const id of IDS) test(`${id}: ${SEEDS} seeds`, () => {
  const texts = new Set();
  assert.ok(UNIT_ORDER.includes(GENERATORS[id].unit) && GENERATORS[id].title);
  for (let seed = 0; seed < SEEDS; seed++) {
    const s = makeGen(id, seed), all = JSON.stringify(s), at = `${id} seed ${seed}: ${s.q}`;
    texts.add(s.q);
    assert.ok(s.t === 'num' && s.id === `gen:${id}` && UNITS.includes(s.unit), at);
    assert.ok(Number.isFinite(s.answer) && s.tol > 0 && s.why && s.steps.length, at);
    assert.ok(!/NaN|undefined|Infinity|null|\[object|—|--|\$-/.test(all), at);
    assert.ok(!/\b[Aa] \$?(8|11\b|18\b)(?!,)|s's\b/.test(all), `grammar ${at}`);
    if (s.tvm) { const { value } = solveSetting(s.tvm); assert.ok(s.tvm.note ? Number.isFinite(value) : Math.abs(Math.abs(value) - s.answer) <= s.tol, `solver gives ${value}. ${at}`); }
    const [lo, hi] = RANGE[s.unit];
    assert.ok(s.answer >= lo && s.answer <= hi, `${s.answer} ${s.unit} implausible. ${at}`);
    // The exact answer passes, and so does the answer as a person would write it.
    const ok = (r) => assert.ok(grade(s, r).correct, `${r} should pass for ${s.answer} +-${s.tol}. ${at}`);
    const asked = /two decimals/.test(s.q) || s.unit === '$' || s.unit === '' ? 2 : 1;
    ok(s.answer); ok(String(s.answer)); ok(s.answer.toFixed(asked)); ok(s.answer.toLocaleString('en-US', { maximumFractionDigits: 2 }));
    if (s.unit === '$M' && Math.abs(s.answer) >= 100 && !/two decimals/.test(s.q)) ok(String(Math.round(s.answer)));
    if (s.answer) assert.ok(!grade(s, 0).correct && !grade(s, -s.answer).correct && !grade(s, s.answer + Math.abs(s.answer) * 0.06 + s.tol + 0.01).correct, `too loose: ${at}`);
    // The worked solution reaches the answer.
    const seen = s.steps.flatMap((t) => t.match(/-?\$?[\d,]*\.?\d+/g) || []).map((t) => Number(t.replace(/[$,]/g, '')));
    assert.ok(seen.some((v) => Math.abs(v - s.answer) <= Math.max(s.tol, 0.0051)), `solution never shows ${s.answer}. ${at} ${s.steps}`);
  }
  assert.ok(texts.size > SEEDS * (id === 'fv' ? 0.4 : 0.6), `only ${texts.size} distinct questions`);
});

test('same seed, same question; unknown ids throw', () => {
  assert.deepEqual(makeGen('pv', 7), makeGen('pv', 7));
  assert.throws(() => makeGen('nope', 1));
  assert.throws(() => makeGen('constructor', 1));
});

// Read the question the way a learner would and redo the maths without finance.js.
const N = (s) => Number(s.replace(/,/g, ''));
const RECOMPUTE = [
  ['pv', /will receive \$([\d.,]+)M in (\d) years .* At an? ([\d.]+)%/, ([f, y, r]) => f / (1 + r / 100) ** y],
  ['perpetuity', /pays \$([\d.,]+)M one year from now.* grows ([\d.]+)% .* At an? ([\d.]+)%/, ([c, g, r]) => c / ((r - g) / 100)],
  ['perpetuity', /just paid \$([\d.,]+)M.* grow ([\d.]+)% .* At an? ([\d.]+)%/, ([c, g, r]) => c * (1 + g / 100) / ((r - g) / 100)],
  ['dep-flow', /records \$([\d.,]+)M more .* rate is (\d+)%.* does cash change/, ([d, t]) => d * t / 100],
  ['dep-flow', /records \$([\d.,]+)M less .* rate is (\d+)%.* does net income/, ([d, t]) => d * (1 - t / 100)],
  ['ufcf', /EBITDA of \$([\d.,]+)M, which is before D&A of \$([\d.,]+)M. Capex is \$([\d.,]+)M and working capital rises by \$([\d.,]+)M. The tax rate is (\d+)%/, ([e, d, c, w, t]) => (e - d) * (1 - t / 100) + d - c - w],
  ['tsm', /trades at \$([\d.,]+) with ([\d.,]+)M basic shares. It has ([\d.,]+)M options struck at \$([\d.,]+), all exercisable\. .*How many diluted/, ([p, b, c, k]) => b + c * (1 - k / p)],
  ['capm', /rate is ([\d.]+)%, the equity risk premium is ([\d.]+)%, .* beta of ([\d.]+)\. What/, ([rf, e, b]) => rf + e * b],
  ['wacc', /funded ([\d.]+)% by equity and ([\d.]+)% by debt .* equity is ([\d.]+)%, pre-tax cost of debt is ([\d.]+)% and the tax rate is ([\d.]+)%/, ([e, d, ke, kd, t]) => (e * ke + d * kd * (1 - t / 100)) / 100],
  ['tv-growth', /year of the forecast, is \$([\d.,]+)M. It then grows ([\d.]+)% .* WACC is ([\d.]+)%/, ([f, g, w]) => f * (1 + g / 100) / ((w - g) / 100)],
  ['pe-accretion', /earns \$([\d.,]+)M, has ([\d.,]+)M shares and trades at \$([\d.,]+). .* earns \$([\d.,]+)M, for \$([\d.,]+)M .* pro forma EPS/, ([ni, s, p, t, b]) => (ni + t) / (s + b / p)],
  ['goodwill', /for \$([\d.,]+)M. .* book equity of \$([\d.,]+)M, including \$([\d.,]+)M of old goodwill. .* written up by \$([\d.,]+)M.* at an? (\d+)% rate. How much/, ([p, b, g, w, t]) => p - (b - g + w - w * t / 100)],
  ['lbo-irr', /for ([\d.]+)x EBITDA of \$([\d.,]+)M, using \$([\d.,]+)M of debt. After (\d) years EBITDA is \$([\d.,]+)M, net debt is \$([\d.,]+)M, and it sells at ([\d.]+)x .* IRR/, ([m, e, d, y, e2, d2, x]) => (((e2 * x - d2) / (e * m - d)) ** (1 / y) - 1) * 100],
  ['conversion-premium', /price of \$([\d.,]+) and issues .* at an? ([\d.]+)% conversion/, ([s, p]) => 1000 / (s * (1 + p / 100))],
];
for (const [id, re, f] of RECOMPUTE) test(`${id} agrees with a separate calculation: ${String(re).slice(1, 40)}`, () => {
  let n = 0;
  for (let seed = 0; seed < SEEDS; seed++) {
    const s = makeGen(id, seed), m = s.q.match(re);
    if (!m) continue;
    n++;
    const v = f(m.slice(1).map(N));
    assert.ok(Math.abs(v - s.answer) < 0.02, `${v} vs ${s.answer}: ${s.q}`);
  }
  assert.ok(n >= 8, `pattern matched only ${n} questions`);
});
