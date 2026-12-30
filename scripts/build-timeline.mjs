// Gathers the history cards from every unit into content/timeline.json. Run after editing units.
import { readFileSync, writeFileSync } from 'node:fs';
import { UNIT_ORDER } from '../js/core/content.js';
const rows = new Map();
for (const u of UNIT_ORDER) {
  const unit = JSON.parse(readFileSync(new URL(`../content/units/${u}.json`, import.meta.url)));
  for (const l of unit.lessons) for (const s of l.steps) if (s.t === 'event') {
    const key = `${s.year}|${s.title}`;
    rows.set(key, { year: Number(s.year), title: s.title, text: s.body, point: s.point, lesson: l.id, lessonTitle: l.title, units: [u], sources: s.sources });
  }
}
const list = [...rows.values()].sort((a, b) => a.year - b.year);
writeFileSync(new URL('../content/timeline.json', import.meta.url), JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} events`);
