// "Make it work" activities: move the inputs until every check passes. The maths is a small sheet, so authors write plain formulas.
import { calc } from './sheet.js';

/** @param {object} step @param {number[]} values one per input */
export function readDial(step, values) {
  const cells = { ...step.cells };
  step.inputs.forEach((x, i) => { cells[x.cell] = String(values[i]); });
  const get = calc(cells), num = (f, i) => { const v = calc({ ...cells, Z99: f })('Z99'); return typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : NaN; };
  return { out: step.out.map((o) => ({ ...o, value: get(o.cell) })), checks: step.checks.map((c) => ({ ...c, ok: num(c.f) === 1 })) };
}
export const dialDone = (r) => r.checks.every((c) => c.ok);
