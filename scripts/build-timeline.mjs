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
const read = (f) => JSON.parse(readFileSync(new URL(`../content/${f}`, import.meta.url)));
for (const e of read('events.json')) rows.set(`${e.year}|${e.title}`, e); // wider market history, written by hand
for (const d of read('deals.json')) { // link a deal to the lesson card that shares a source, or give it its own row
  const urls = new Set(d.sources.map((s) => s.url)), same = [...rows.values()].filter((e) => !e.deal && Math.abs(e.year - d.year) <= 1 && e.sources.some((s) => urls.has(s.url)));
  if (same.length) for (const e of same) e.deal = d.id;
  else rows.set(d.id, { year: d.year, title: d.title, text: `${d.hook} ${d.story[0]}`, point: d.lesson, deal: d.id, units: d.units, sources: d.sources });
}
const list = [...rows.values()].sort((a, b) => a.year - b.year);
writeFileSync(new URL('../content/timeline.json', import.meta.url), JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} events`);
