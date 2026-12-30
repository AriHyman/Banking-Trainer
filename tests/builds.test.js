// Every step of every guided model and project: the solution passes its own check, copies cleanly and gives a number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { calc } from '../js/core/sheet.js';
import { check, mark, solved, span, targets } from '../js/core/model.js';
import { gradeRecite } from '../js/core/grade.js';
import * as fin from '../js/core/finance.js';
const dir = new URL('../content/builds/', import.meta.url), load = (id) => JSON.parse(readFileSync(new URL(id + '.json', dir)));
const index = load('index'), all = index.map((b) => load(b.id));

test('the index matches the files', () => {
  assert.deepEqual(readdirSync(dir).filter((f) => f !== 'index.json').sort(), index.map((b) => b.id + '.json').sort());
  for (const [i, b] of all.entries()) { assert.equal(index[i].steps, b.steps.length); assert.ok(b.title && b.intro && b.end?.play?.length); }
});
for (const b of all) test(`${b.id}: every step's formula passes and gives a number`, () => {
  const cells = solved(b), get = calc(cells);
  b.steps.forEach((s, i) => {
    if (s.ex) return assert.ok(s.ex.id.startsWith(b.id) && s.ex.why && s.ex.choices[s.ex.answer] && new Set(s.ex.choices).size === 4, s.ex.id);
    if (s.say) { // the model answer must earn every point it asks for
      const missed = gradeRecite(s.say.answer, s.say.points).flatMap((ok, k) => (ok ? [] : [s.say.points[k].p]));
      return assert.deepEqual(missed, [], s.say.id);
    }
    if (!s.at) return assert.ok(s.teach, `step ${i}`);
    assert.ok(s.do && s.fmt && (b.kind !== 'model' || (s.hint && s.why && s.teach)), `${s.at} has its text`);
    assert.equal(check(b, i, s.f).ok, true, `${s.at} ${s.f}`);
    const v = calc(solved(b, i + 1))(s.at);
    if (typeof v === 'number' && !Number.isInteger(v)) assert.equal(check(b, i, String(v)).ok, false, `${s.at} accepts a typed number`);
    for (const r of [s.at, ...span(s.fill)]) assert.equal(typeof get(r), 'number', `${r} is ${JSON.stringify(get(r))}`);
  });
});
test('a blank sheet accepts the full solution and finds one bad cell without blaming the rest', () => {
  for (const b of all.filter((x) => x.kind === 'model')) {
    const full = solved(b), all = mark(b, full), t = targets(b);
    assert.deepEqual(all.filter((m) => m.state !== 'right'), [], b.id);
    assert.ok(mark(b, b.cells).every((m) => m.state === 'empty'), b.id);
    const bad = mark(b, { ...full, [t[0].ref]: '=1+1' }); assert.deepEqual(bad.filter((m) => m.state !== 'right').map((m) => m.ref), [t[0].ref], b.id);
  }
});
test('checks catch the usual mistakes', () => {
  const b = load('model-npv'), i = b.steps.findIndex((s) => s.at === 'D5');
  assert.equal(check(b, i, '=C5*(1+B2)').why, 'copy');
  assert.equal(check(b, i, '=C5*1.05').why, 'fixed');
  assert.equal(check(b, i, '=C5+$B$2').why, 'value');
});
test('models agree with the finance library and balance', () => {
  const g = (id) => calc(solved(load(id))), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
  const n = g('model-npv'); near(n('B9'), n('B10')); near(n('B9'), fin.npv(0.1, ['B5', 'C5', 'D5', 'E5', 'F5', 'G5'].map(n)));
  const t = g('model-three-statement'); for (const c of ['B27', 'C27', 'D27']) assert.ok(Math.abs(t(c)) < 1e-9);
  const l = g('model-lbo'); near(l('B32') - l('B17'), l('B35') + l('B36') + l('B37') - 20);
  const m = g('model-bond'); near(m('B13'), m('B14')); near(m('B27'), 0.06);
});
