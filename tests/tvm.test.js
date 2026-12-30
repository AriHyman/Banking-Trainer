import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, solveSetting, solveTvm } from '../js/core/tvm.js';

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);
test('each line solves back to the others', () => {
  for (const begin of [false, true]) for (const [py, cy] of [[1, 1], [12, 12], [12, 2], [2, 4]]) for (const i of [0, 6, 13.5]) {
    const x = { n: 24, i, pv: -5000, pmt: 150, py, cy, begin }; x.fv = solveTvm('fv', x);
    for (const k of ['n', 'i', 'pv', 'pmt', 'fv']) near(solveTvm(k, x), x[k], 1e-5);
  }
});
test('known answers', () => {
  near(solveTvm('fv', { n: 4, i: 10, pv: -12000 }), 17569.2);
  near(solveTvm('pv', { n: 5, i: 10, pmt: 12000, fv: 90000 }), -101372.36);
  near(solveTvm('i', { n: 5, pv: -100000, pmt: 12000, fv: 90000 }), 10.374, 0.001);
  near(solveTvm('pmt', { n: 360, i: 6, pv: 200000, py: 12 }), -1199.10); // a 30-year mortgage
  near(solveTvm('pmt', { n: 360, i: 6, pv: 200000, py: 12, cy: 2 }), -200000 / ((1 - 1.03 ** -60) / (1.03 ** (1 / 6) - 1))); // compounded twice a year
  near(solveTvm('pv', { n: 3, i: 10, pmt: -100, begin: true }), 273.55); // paid up front
  near(solveTvm('n', { i: 8, pv: -100, fv: 200 }), 9.0065, 0.001);
  near(solveTvm('i', { n: 5, pv: -100, fv: 50 }), -12.945, 0.001);
});
test('no answer when the signs cannot work', () => {
  assert.ok(Number.isNaN(solveTvm('i', { n: 5, pv: 100, fv: 200 })));
  assert.ok(Number.isNaN(solveTvm('n', { i: 8, pv: 100, fv: 200 })));
});
test('reads what people type', () => {
  assert.equal(read('\u22121,000'), -1000); assert.equal(read('30*12'), 360); assert.equal(read('$90,000'), 90000); assert.equal(read('10%'), 10); assert.equal(read(''), null); assert.equal(read('-'), null);
  assert.equal(solveSetting({ n: '5', i: '10', pv: '', pmt: '0', fv: '90000' }).key, 'pv');
});
