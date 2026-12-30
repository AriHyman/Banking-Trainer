import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readDial, dialDone } from '../js/core/dial.js';
import { unitPath, nextStep, career, unitPoints, bucket, feeFor, jobId } from '../js/core/path.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url)));
const sims = json('sims/index.json');
const unit = (id, n) => ({ id, lessons: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, title: `L${i}` })) });
const empty = () => ({ lessons: {}, sims: {}, games: {}, prefs: {} });
const builds = [{ id: 'm1', unit: 'core', kind: 'model', title: 'M' }, { id: 'p1', unit: 'core', kind: 'project', title: 'P' }];

test('a unit path puts the lab between lessons and ends with the day on the desk', () => {
  const kinds = unitPath(empty(), unit('core', 4), { builds, sims }).map((p) => p.kind);
  assert.deepEqual(kinds, ['lesson', 'lesson', 'lab', 'lesson', 'lesson', 'model', 'project', 'job']);
});
test('the next step is the job once the lessons are done, then the next unit', () => {
  const units = [unit('core', 1), unit('accounting', 1)], s = empty();
  assert.equal(nextStep(s, units, sims).lesson.id, 'core-0');
  s.lessons['core-0'] = { done: true };
  assert.equal(nextStep(s, units, sims).job.id, 'job-core');
  s.sims['job-core'] = { best: 70 };
  assert.equal(nextStep(s, units, sims).unit.id, 'accounting');
});
test('a finished unit is worth 100 points and points lead to promotion', () => {
  const u = unit('core', 1), s = empty(), x = { builds, sims };
  assert.equal(career(s, [u], x).title, 'Intern');
  s.lessons['core-0'] = { done: true }; s.prefs.builds = { m1: { done: true }, p1: { done: true } }; s.sims['job-core'] = { best: 100 };
  assert.equal(unitPoints(s, u, x).total, 100);
  assert.equal(career(s, [u], x).title, 'Analyst');
});
test('reviews and fees follow the score', () => {
  assert.equal(bucket(80), 'Top bucket'); assert.equal(bucket(79), 'Middle bucket'); assert.equal(bucket(10), 'Bottom bucket');
  assert.equal(feeFor({ fee: 2 }, 95), 2); assert.equal(feeFor({ fee: 2 }, 45), 1);
});
test('every unit has a day on the desk, and every sim step has work to do', () => {
  const units = [...new Set(sims.filter((s) => s.kind === 'job').flatMap((s) => s.units))];
  assert.equal(units.length, 12);
  for (const u of units) assert.ok(json(`sims/${jobId(u)}.json`));
});
test('every dial starts unsolved and its answer solves it', () => {
  let n = 0;
  for (const s of sims) for (const node of Object.values(json(`sims/${s.id}.json`).nodes)) for (const t of node.tasks || []) if (t.t === 'dial') {
    n++; assert.ok(!dialDone(readDial(t, t.inputs.map((x) => x.start))), t.id); assert.ok(dialDone(readDial(t, t.answer)), t.id);
  }
  assert.ok(n >= 20, `${n} dials`);
});
