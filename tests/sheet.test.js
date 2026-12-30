import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calc, shift, show, parseLiteral, tvm, refsIn } from '../js/core/sheet.js';
const near = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) < t, `${JSON.stringify(a)} vs ${b}`);
const v = (f, cells = {}) => calc({ ...cells, Z1: f })('Z1');
test('arithmetic follows Excel', () => {
  near(v('=1+2*3^2'), 19); near(v('=-2^2'), 4); near(v('=(1+10%)^2'), 1.21); near(v('=10-3-2'), 5); near(v('=2^-1'), 0.5); near(v('=2^3^2'), 64);
  assert.equal(v('=1/0').error, '#DIV/0'); assert.equal(v('=1+').error, '#ERROR'); assert.equal(v('=NOPE(1)').error, '#NAME'); assert.equal(v('=SUM(1,2) 3').error, '#ERROR');
});
test('references, ranges and functions', () => {
  const c = { A1: '1,200', A2: '25%', A3: 'Revenue', A4: '=A1*(1-$A$2)', B1: '3', B2: '(40)' };
  near(v('=A4', c), 900); near(v('=sum(A1:B2)', c), 1163.25); near(v('=MEDIAN(5,1,9,3)'), 4); near(v('=MAX(A1:A3)', c), 1200); assert.equal(v('=A3+1', c).error, '#VALUE'); near(v('=D9+2', c), 2);
  near(v('=IF(A1>1000,1,1/0)', c), 1); near(v('=IF(A1<1000,1/0,2)', c), 2); assert.equal(v('=IF(1>2,1/0+(3),5)'), 5);
  assert.equal(calc({ A1: '=B1', B1: '=A1' })('A1').error, '#CIRC');
});
test('finance functions match known values', () => {
  near(v('=NPV(10%,110,121)'), 200); near(v('=-1000+NPV(10%,500,500,500)'), 243.426, 1e-3); near(v('=IRR(-100,0,0,200)'), 0.259921, 1e-5);
  near(v('=PMT(6%,30,-1000)'), 72.6489, 1e-3); near(v('=PV(5%,10,0,-100)'), 61.39133, 1e-4); near(v('=FV(7%,30,0,-10000)'), 76122.55, 0.01); near(v('=RATE(5,0,-100,200)'), 0.148698, 1e-5); near(v('=NPER(8%,0,-100,200)'), 9.00647, 1e-4);
  near(tvm.i(10, 60, -950, 1000), 0.0670, 1e-4); near(v('=PMT(0,10,-100)'), 10);
});
test('copying a formula shifts plain references only', () => {
  assert.equal(shift('=B3*(1+$B$1)+SUM(B4:B6)+C$2', 1, 0), '=C3*(1+$B$1)+SUM(C4:C6)+D$2'); assert.equal(shift('=A1', -1, 0), '=#REF'); assert.equal(shift('12', 1, 0), '12');
  assert.deepEqual(refsIn('=$B$1*B3+LN(2)'), ['B1', 'B3']);
});
test('display and input', () => {
  assert.equal(show(-1234.5, 'n1'), '(1,234.5)'); assert.equal(show(0.1234, 'pct'), '12.3%'); assert.equal(show(-0.0001, 'n1'), '0.0'); assert.equal(show(8, 'x'), '8.0x'); assert.equal(show(-2.5, 'usd'), '($2.50)');
  assert.equal(parseLiteral('−5'), -5); assert.equal(parseLiteral('8.5x'), 8.5); assert.equal(parseLiteral('abc'), null);
});
