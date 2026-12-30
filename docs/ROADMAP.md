# What is left

Status 2026-12-30: twelve units, short lessons before practice, a calculator and spreadsheet, thirteen guided models, twelve unit projects, the Kestrel capstone, drills, labs, games, recite, interview, six history simulations and a banker career with a day on the desk for each unit.

## To do, in order
1. ~~Projects and capstone~~ done, in `content/builds`.
2. ~~Follow the guides' order~~ done. A few lessons sit where their prerequisites need them (paper LBOs after IRR, IFRS after the statements).
3. ~~Teach all of it~~ done. Every guide question maps to a lesson or recite item.
4. ~~Deal library~~ done: 33 stories in `content/deals.json`, wider history in `content/events.json`. Several 2025 and 2026 deals were still moving (Union Pacific and Norfolk Southern was waiting on regulators), so recheck them.
5. ~~Five more simulations~~ done: six in all, in `content/sims`.
6. ~~Second finance check~~ done: worked arithmetic recomputed, US tax rules (Sections 382, 163(j), 338(h)(10)) checked against the IRS, the code and published guidance. Rules of thumb for premiums and discounts vary by source and are taught as ranges. A working banker has not reviewed it.
8. **Teach for understanding**: unit one is rebuilt as a pilot (one real decision, reasoning before formulas, unfamiliar situations, explain it yourself, reciting last). The other eight units wait for Ari's verdict. See "Story lessons" in CONTRACT.
9. ~~Stock pitch, statement rows, blank sheets~~ done: unit ten, eight row by row accounting lessons with the `row-impact` drill, and a blank sheet mode for all nine models.
10a. ~~Career game~~ done: `#/career`, twelve `job-*` simulations, the dial step, and labs, models, games, simulations and projects placed on each unit's path.
10. ~~Fuller model builds~~ done: `full-lbo`, `full-merger` and `full-dcf`, each with every schedule and checks.
11. ~~Sell-side process and leveraged finance units~~ done: units eleven and twelve, each with a project sheet.
12. ~~Comps and precedents from scratch~~ done: `valuation-n1` to `valuation-n8` and the `full-comps` build.
7. Check headlines with the real web fonts, dictation on a real phone, and a screen reader.

After editing history cards, deals or events, run `node scripts/build-timeline.mjs`.

## Publishing
Players use https://aribhyman.com/banking-trainer/, a copy served by the website repo. After pushing here, run `pigeon-app/sync-trainer.sh <this checkout>` there and merge to its main branch. Keep that one address: saved progress belongs to it.
