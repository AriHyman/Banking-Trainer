import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, gradeRecite, normalize, parseNum } from '../js/core/grade.js';
import { loadUnits, loadDeals } from '../js/core/content.js';

test('parseNum reads what people type', () => {
  const ok = { '$1,200': 1200, '12.5%': 12.5, '3.2x': 3.2, '(40)': -40, '$(40)': -40, '($40)': -40, '(12.5%)': -12.5, '-$5': -5, '$-5': -5, '\u221240': -40, '1,234,567.8': 1234567.8, '1 200': 1200, ' 7 ': 7, '.5': 0.5, '5.': 5, '+3': 3, '$1.2bn': 1200, '$40M': 40, '40mm': 40, '150 bps': 150, '8 years': 8, '12M shares': 12, 0: 0, '-0': 0 };
  for (const [k, v] of Object.entries(ok)) assert.equal(parseNum(k), v, k);
  for (const k of ['', ' ', 'abc', '1,20', '12,5', '1.2.3', '--5', '1e5', '5-3', '10 or 12', '(-4)', '1/2', 'NaN', 'Infinity', '$', null, undefined, {}, [], NaN, Infinity]) assert.ok(Number.isNaN(parseNum(k)), String(k));
});
const right = (s, r) => assert.deepEqual([grade(s, r).correct, grade(s, r).score], [true, 1]);
const wrong = (s, r, score = 0) => { const g = grade(s, r); assert.equal(g.correct, false); assert.ok(Math.abs(g.score - score) < 1e-9, `score ${g.score}, expected ${score}`); };

test('single-choice types', () => {
  for (const t of ['mcq', 'intern']) { right({ t, choices: ['a', 'b'], answer: 0 }, 0); for (const r of [1, null, undefined, '0', false]) wrong({ t, choices: ['a', 'b'], answer: 0 }, r); }
  right({ t: 'tf', answer: false }, false); wrong({ t: 'tf', answer: false }, true); wrong({ t: 'tf', answer: false }, undefined);
});
test('multi: extra picks cancel hits', () => {
  const s = { t: 'multi', choices: [1, 2, 3, 4], answers: [0, 2] };
  right(s, [2, 0]); wrong(s, [0], 0.5); wrong(s, [0, 1, 2], 0.5); wrong(s, [0, 1, 2, 3], 0); wrong(s, null);
});
test('num: tolerance and hints', () => {
  const s = { t: 'num', answer: 12.5, tol: 0.1, unit: '%' };
  right(s, '12.6%'); right(s, 12.4); wrong(s, '12.7'); wrong(s, ''); wrong(s, null);
  right({ t: 'num', answer: 0.3, tol: 0 }, 0.1 + 0.2);
  assert.match(grade(s, '0.125').detail.hint, /percent/); assert.match(grade(s, '-12.5').detail.hint, /sign/); assert.match(grade(s, '1250').detail.hint, /decimal/); assert.match(grade(s, 'x').detail.hint, /number/);
});
test('predict: close counts, partial credit otherwise', () => {
  const s = { t: 'predict', min: 0, max: 100, answer: 60, close: 5 };
  right(s, 65); wrong(s, 10, 0.5); wrong(s, undefined);
});
test('multi-part types', () => {
  right({ t: 'order', items: ['a', 'b', 'c'] }, [0, 1, 2]); wrong({ t: 'order', items: ['a', 'b', 'c'] }, [0, 2, 1], 1 / 3);
  right({ t: 'match', pairs: [['a', 1], ['b', 2]] }, [0, 1]); wrong({ t: 'match', pairs: [['a', 1], ['b', 2]] }, [1, 0]);
  right({ t: 'bucket', buckets: ['x', 'y'], items: [['a', 1], ['b', 0]] }, [1, 0]); wrong({ t: 'bucket', buckets: ['x', 'y'], items: [['a', 1], ['b', 0]] }, [1], 0.5);
  right({ t: 'fill', answers: ['EBIT', 'tax'] }, ['ebit ', 'tax']); wrong({ t: 'fill', answers: ['EBIT', 'tax'] }, ['tax', 'EBIT']); wrong({ t: 'fill', answers: ['EBIT'] }, [null]);
  const links = [{ answer: 0 }, { answer: 2 }];
  right({ t: 'chain', links }, [0, 2]); wrong({ t: 'chain', links }, [0, 1], 0.5);
  const st = { t: 'stmt', lines: [{ answer: -7.5 }, { answer: 0 }] };
  right(st, [-7.5, 0]); right(st, ['(7.5)', '0']); wrong(st, [7.5, 0], 0.5); wrong(st, [-7.5, ''], 0.5); wrong(st, undefined);
  assert.deepEqual(grade(st, [1, 0]).detail.parts, [false, true]);
});
test('spot: cell or sentence', () => {
  right({ t: 'spot', answer: [1, 2], table: {} }, [1, 2]); wrong({ t: 'spot', answer: [1, 2], table: {} }, [2, 1]); wrong({ t: 'spot', answer: [1, 2], table: {} }, null);
  right({ t: 'spot', answer: 0, sentences: [] }, 0); wrong({ t: 'spot', answer: 0, sentences: [] }, undefined);
});
test('passive steps pass; unknown steps throw', () => { for (const t of ['teach', 'event', 'lab']) right({ t }); assert.throws(() => grade({ t: 'gen' })); assert.throws(() => grade(undefined)); });

test('normalize', () => { assert.equal(normalize("The company\u2019s EV, isn't 3.5x. Net-debt!"), 'the companys ev isnt 3.5x net debt'); assert.equal(normalize(null), ''); });
test('gradeRecite: word starts, never mid-word', () => {
  const hit = (text, ...k) => gradeRecite(text, [{ p: '', k }])[0];
  assert.ok(hit('Depreciation is added back.', 'depreciat'));
  assert.ok(!hit('an unlevered firm', 'levered')); assert.ok(!hit('the syntax', 'tax')); assert.ok(!hit('indebted', 'debt'));
  assert.ok(hit('All taxes fall', 'tax')); assert.ok(hit('It is non-cash.', 'non cash')); assert.ok(hit('cash.Then more', 'then'));
  assert.ok(!hit('every person', 'ev', 'pe')); assert.ok(hit('EV, then P/E', 'ev')); assert.ok(hit('compare the P/E.', 'p/e'));
  assert.ok(!hit('grows to 100 or 10.5', '10')); assert.ok(hit('up 10%', '10')); assert.ok(hit('pay 10.', '10')); assert.ok(hit('every EVs', 'ev'));
  assert.ok(hit("the company's cash", 'companys cash')); assert.ok(!hit('', 'x')); assert.ok(!hit('anything', '  '));
  assert.deepEqual(gradeRecite('Net income falls', [{ p: 'a', k: ['net income'] }, { p: 'b', k: ['cash', 'taxes'] }]), [true, false]);
});
test('every model answer in the content passes its own recital', async (t) => {
  let units, deals = [];
  try { units = await loadUnits(); } catch { return t.skip('no content yet'); }
  try { deals = await loadDeals(); } catch { /* not written yet */ }
  const misses = [];
  for (const r of [...units.flatMap((u) => u.recite), ...deals.map((d) => ({ id: d.id, ...d.tell }))]) gradeRecite(r.answer, r.points).forEach((ok, i) => ok || misses.push(`${r.id}: "${r.points[i].p}" [${r.points[i].k}]`));
  assert.deepEqual(misses, []);
});
