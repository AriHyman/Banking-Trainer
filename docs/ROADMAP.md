# What is left

Status 2026-12-30: first half shipped. Nine units, drills, labs, games, recite, interview and one simulation work.

## To do, in order
1. **Projects** (asked for by Ari). One project at the end of each unit, plus capstones that need every unit at once: take one company from raw statements to normalized EBITDA, EV bridge, comps, DCF, merger and LBO views, financing choice, then a recommendation defended out loud.
2. **Follow the guides' own order.** Units already run 1 to 9. Inside each unit, compare the lesson order with the source order and move lessons to match. Lesson ids are saved in learners' progress, so keep ids when moving.
3. **Teach all of it.** Audit every heading and question in the guides against lessons, not only recite items. Known thin spots:
   - lbo: minimum cash, estimating interest rates, why EBITDA multiples, multiple expansion, cash at exit have no exercise.
   - dcf: out-of-the-money options and the pros and cons question have no exercise.
   - valuation: calendarizing precedents is only a follow-up; embedded value for insurers is left out.
   - merger: tax inversions left out. markets: Black-Scholes has no drill.
4. **Deal library**: about 30 full deal stories in `content/deals.json` (shape in CONTRACT.md), 8 to 10 from 2025 and 2026. The screen is built and appears as soon as the file has entries. Add wider market history to the timeline.
5. **Five more simulations**: RJR Nabisco, AOL/Time Warner, Bear Stearns weekend, an IPO pricing night, Silicon Valley Bank.
6. **Independent review**: second pair of eyes on every unit's finance, and on facts the writers marked as from general knowledge (tax-loss limits, 338(h)(10), rules of thumb for premiums and discounts).
7. Check headlines with the real web fonts, dictation on a real phone, and a screen reader.

After editing history cards, run `node scripts/build-timeline.mjs`.

## Publishing
Players use https://aribhyman.com/banking-trainer/, a copy served by the website repo. After pushing here, run `pigeon-app/sync-trainer.sh <this checkout>` there and merge to its main branch. Keep that one address: saved progress belongs to it.
