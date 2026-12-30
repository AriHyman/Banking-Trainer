# Banking Trainer: plan and build contract

Goal: someone who finishes this can answer any investment banking technical **out loud, from memory**, do
the arithmetic on paper, and tie each idea to a real deal. Not a quiz app: recall, repair, prediction,
decisions under pressure, and explanation come before multiple choice.

## Ground rules
- Static site, no build step, no server, no accounts. Native ES modules + vendored Preact/htm in
  `js/vendor/preact.js` (exports `h, html, render, Component, createContext, useState, useReducer, useEffect,
  useLayoutEffect, useRef, useMemo, useCallback, useContext`). Hosted on GitHub Pages under a sub-path, so
  every URL is relative. No third-party requests except Google Fonts.
- All words are original. Source guides are for checking coverage; never copy or closely paraphrase their
  sentences, their analogies, or their example companies/numbers. Never name the guides or their publisher.
- Voice: plain, direct, friendly, no hype, no emoji, no em-dashes. US spelling. Short sentences.
- "Unit order" (id: title: guide): core, accounting, ev, evadvanced, valuation, dcf, merger, lbo, markets.
- Money in $M unless stated. Tax rate 25% by default; always state the rate in the question.

## Teaching methods (what makes it more than flashcards)
1. **Predict first**: guess on a slider before being taught; the gap is what sticks (`predict`).
2. **Domino chains**: trace a shock through the statements or a valuation one link at a time (`chain`, `stmt`).
3. **Fix the broken model**: tap the wrong cell or sentence, then see why it is wrong (`spot`).
4. **Confidence bets**: before checking, say sure / think so / guessing. Confident misses come back sooner.
5. **Fading recital**: model answer -> key words blanked -> first letters -> blank page (Recite mode).
6. **Teach the intern**: an intern says something half right; you find and fix the misconception (`intern`).
7. **Why ladder**: the interviewer keeps asking why; recite items carry follow-ups.
8. **You were in the room**: branching simulations of real deals, with numbers to run and choices to make.
9. **Games**: LBO bidding war, IPO bookbuild. **Labs**: move an input, watch the model.
10. **Endless drills**: generated numeric problems with worked solutions. **Spaced review** mixes units.

## Content files (JSON, UTF-8)
`content/units/<unitid>.json`
```
{ "id","title","short","blurb",
  "lessons":[ {"id":"core-1","title","goal","steps":[Step,...]} ],
  "recite":[ReciteItem], "glossary":[{"term","def"}], "formulas":[{"name","formula","note"}] }
```
Text supports only: `**bold**`, `*italic*`, `` `formula` ``, blank line = new paragraph, lines starting `- ` = list.

### Steps. `t` = type. Every non-teach step needs a unique `id` like `core-1-e3`, a `q`, and a `why`
(1 to 3 sentences explaining the reasoning, including why the tempting wrong answer is wrong).
- `{"t":"teach","title","body","visual"?:Visual,"say"?:"one sentence worth memorizing"}` body <= 90 words. One idea.
- `{"t":"event","title","year","body","point":"what it teaches","sources":[{"title","url"}]}` real history, checked.
- `mcq` `choices[]`, `answer` index. Choices are shuffled, so never "all of the above" / "both A and B".
- `multi` `choices[]`, `answers[]` indexes. - `tf` `answer` boolean.
- `num` `answer` number, `tol` absolute tolerance, `unit` one of `"$","$M","%","x","shares","M shares","years","bps",""`, `steps[]` worked solution lines. Percent answers are in percent (12.5 not 0.125).
- `order` `items[]` in the correct order (3 to 7). - `match` `pairs` [[left,right]] (3 to 5, all distinct).
- `bucket` `buckets[]` (2 to 4), `items` [[text,bucketIndex]] (4 to 9).
- `fill` `text` with `{{0}}` `{{1}}` blanks, `answers[]`, `distractors[]` (word bank).
- `stmt` `lines` [{"s":"IS|CFS|BS","label","answer":number,"side":"A|LE" (BS lines only)}] learner enters the signed change of each line. List each balance sheet line once, no subtotals: sum of A lines must equal sum of LE lines. Include `"check":"Assets ... = L+E ..."`.
- `predict` `min,max,step,unit,answer,close` (within `close` = right); `reveal` text shown after. Low stakes: XP for trying.
- `chain` `links` [{"label","choices":["up","down","no change"],"answer":idx,"note"}] revealed one at a time (3 to 7).
- `spot` `table` {"head":[],"rows":[[]]} with `answer` [row,col] of the wrong cell (row index excludes head), OR `sentences[]` with `answer` index; plus `fix` (the correction).
- `intern` `claim` (what the intern says, 1 to 3 sentences, one misconception), `choices[]` replies, `answer`. Persona: "Sam, summer analyst".
- `gen` `gen` generator id (below). - `lab` `lab` lab id, `task` what to try, `q` title. (Neither needs `why`.)
Visual: `{"type":"table","head":[],"rows":[[]]}` | `{"type":"bridge","items":[{"label","value","kind":"total|add|sub"}]}` (positive values; kind gives direction) |
`{"type":"flow","steps":[]}` | `{"type":"formula","text"}` | `{"type":"bars","unit","items":[{"label","value"}]}` | `{"type":"compare","left":{"title","items":[]},"right":{...}}` | `{"type":"timeline","events":[{"year","text"}]}`

`{"type":"statement","title","rows":[[label, value, note, "total"?]]}` shows a statement whose rows open to explain themselves. `{"type":"tvm", ...setting}` shows a solved TVM Solver screen.

**TVM Solver.** A step may carry `"tvm":{"n","i","pv","pmt","fv","py"?,"cy"?,"begin"?,"note"?}`, all strings, with exactly one of the first five empty: that is the line to solve for. Money paid out is negative. `num` steps then show a TVM Solver button, and the result shows the filled-in screen. The solved size must match the answer unless `note` explains the difference.

### Story lessons (unit one, the pilot)
A unit with `"mode":"understand"` counts only lessons toward progress and offers reciting afterwards as interview prep. Its lessons set `"story":true`, which keeps the written order, `"use"` (why it matters) and a `"stage"` label on every step: a real decision, the reasoning worked out before the formula is named, practice, situations not seen before, an explanation in the learner's own words, then back to the decision. `"optional":true` marks background that does not count.
- `explain` `q`, `answer` (one good answer), `look[]` (2 to 4 ideas to check for). Not graded.
Questions must make sense alone, because review shows them outside the story. Rewritten lessons take new ids.

### ReciteItem
```
{"id":"core-r1","q":"interviewer's question","level":"basic|advanced","topic":"short topic",
 "points":[{"p":"point that must be made","k":["keyword or phrase","alternative", ...]}],   // 2 to 7; any k present = point hit
 "answer":"model spoken answer, 40 to 150 words, natural speech",
 "follow":[{"q":"But why ...?","a":"1 to 3 sentence answer"}] }     // 1 to 3
```
Keywords are lower-case, matched on word starts after punctuation is stripped, so `depreciat` matches depreciation.

### Deals `content/deals.json`: array of
`{"id","title","year","parties","kind":"merger|lbo|ipo|debt|restructuring|crisis","units":[],"hook","story":[paragraphs],
"numbers":[{"label","value"}],"lesson","tell":{"points":[{"p","k":[]}],"answer"},"questions":[Step 2 to 4 exercises],"sources":[{"title","url"}]}`
`content/timeline.json`: `[{"year":number,"date"?,"title","text","units":[],"deal"?:dealId,"sources":[...]}]`

### Dial step
`{"t":"dial","id","q","inputs":[{"cell":"B1","label","min","max","step","start","unit"}],"cells":{"B2":"=formula"},"out":[{"cell","label","unit"}],"checks":[{"label","f":"=IF(...,1,0)"}],"answer":[one value per input],"why"}`. A live model with goals: the player moves the inputs until every check is true. The start must fail and `answer` must pass; the validator checks both.

### Days on the desk (career game)
A simulation with `"kind":"job"` and id `job-<unit>`, one for each unit. Every node has `"from":[name, role]` and 2 to 5 `"tasks"` (any graded step) before its choices; optional `"asks"` is the heading over the choices. The file also has `skill` (what the player can now do), `toy` (text on the deal shelf) and `fee` (in $M), and all three are repeated in `index.json`. The review is half meters, half tasks right first time. Do not always put the best choice first. `js/core/path.js` orders each unit's path (lessons, lab, models, game, history simulation, project, day on the desk) and works out points and rank for `#/career`.

### Simulations `content/sims/<id>.json` and `content/sims/index.json` (array of {id,title,year,role,blurb,units,minutes})
```
{"id","title","year","role":"who you play","intro","units":[],"start":"n1",
 "meters":[{"id","label","start":50}],        // 2 to 3 meters 0..100
 "nodes":{"n1":{"title","text","exhibit"?:Visual,
     "tasks"?:[Step, ...],                             // each is answered in turn before choices show ("ask" with one Step still works)
     "choices":[{"label","result","effects":{"meterId":+10},"next":"n2"}],"history"?:"what really happened"}},
 "ending":{"text","lesson","history","sources":[]} }      // `next":"end"` finishes
```

## Generators (`js/core/generators.js`), ids fixed
pv fv npv moic-irr perpetuity | dep-flow row-impact nwc-cash ufcf lfcf | tsm ev-bridge implied-price ev-multiple if-converted |
capm wacc relever-beta tv-growth tv-multiple implied-growth mini-dcf comps-median | premium pe-accretion mixed-accretion
synergies-breakeven goodwill exchange-ratio | sources-uses paper-lbo lbo-irr credit-stats max-price |
ipo-proceeds ipo-dilution bond-price approx-ytm duration-move conversion-premium follow-on
## Labs (`js/labs/<id>.js`), ids fixed
time-value three-statement ev-bridge dcf accretion lbo bond football-field

## Modules
- `js/core/content.js`: `loadUnits()` -> all units in order (cached), `loadDeals()`, `loadTimeline()`, `loadSims()`, `loadSim(id)`, `UNIT_ORDER`, `UNIT_COLORS`.
- `js/core/grade.js`: `grade(step, response)` -> `{correct:boolean, score:0..1, detail?}`; `gradeRecite(text, points)` -> array of booleans; `normalize(text)`.
  Responses: mcq/intern index; multi index[]; tf bool; num/predict number (`parseNum(str)` exported: accepts "$1,200", "12.5%", "3.2x", "(40)"); order array of original indexes in user's order; match array: for left i the chosen right index; bucket array of bucket indexes; fill array of strings; stmt array of numbers; chain array of choice idx; spot [r,c] or index.
- `js/core/generators.js`: `GENERATORS = {id:{title,unit,make(rng)->num Step}}`, `makeGen(id, seed)`. Realistic clean numbers, `steps` always present, `id` = `gen:<id>`.
- `js/core/store.js`: localStorage key `banking-trainer-v1`, falls back to memory. `getState()`, `update(fn)`, `subscribe(fn)`, `useStore()` hook, `exportState()`, `importState(json)`, `resetState()`.
  State: `{v:1,xp,days:{"YYYY-MM-DD":xp},goal:50,lessons:{id:{done,best,at}},srs:{itemId:{due,ivl,ease,reps,lapses}},recite:{id:{level:0..4,last}},calib:{sure:[n,right],think:[..],guess:[..]},deals:{id:true},sims:{id:{best}},games:{},prefs:{}}`
- `js/core/srs.js`: `schedule(card|undefined, {correct, confidence:"sure|think|guess"}, now)` -> card; confident misses reset hardest. `dueIds(state, now)`.
- `js/core/progress.js`: `addXp(n)`, `streak(state, today)`, `mastery(state, unit)` 0..1 (lessons + recite levels), `unlocked` (everything is open; no gates).
- `js/core/session.js`: `lessonSession(lesson)`, `reviewSession(state, units, n)`, `checkpointSession(unit, n, seed)`, `interviewSession(units, {count, unitIds, level}, seed)`; `indexSteps(units)` -> Map id->step. Missed exercises are requeued at the end of the session.
- `js/labs/index.js`: `LABS = {id:{title, unit, blurb, load(): Promise<Component>}}`; each lab default-exports a Preact component, takes `{compact}`; pure maths in `js/core/finance.js` shared with generators and tests.
- `js/games/index.js`: `GAMES = {id:{title, blurb, unit, load()}}`: `bidding-war`, `bookbuild`.
- `js/ui/*`: router (hash routes), shell, screens, exercise components. `js/ui/visual.js` exports `Visual`, `js/ui/text.js` exports `Text` (mini-markdown).
- Exercise component signature: `<Exercise step onDone=${({correct, confidence}) => ...} />` from `js/ui/exercise.js`.
Routes: `#/` path, `#/lesson/:id`, `#/unit/:id`, `#/checkpoint/:unit`, `#/review`, `#/drill/:gen?`, `#/recite/:unit?`, `#/interview`, `#/deals/:id?`, `#/sims/:id?`, `#/career`, `#/labs/:id?`, `#/games/:id?`, `#/reference`, `#/progress`.
`package.json` has `"type":"module"`; tests run with `node --test tests/`; `node tests/validate-content.mjs [file]` checks content.

## Builds (`content/builds/*.json`)

Models, unit projects and the capstone are spreadsheets built one step at a time. `index.json` lists `{id, kind, title, unit, minutes, blurb, steps}`; `kind` is `model`, `project` or `capstone`.

A build is `{id, kind, unit, title, minutes, blurb, intro, rows, cols, cells, fmt, steps, end}`. `cells` holds the given inputs and labels as typed text. A step is one of:

- a cell: `{at, f, title, teach, do, hint, why, fmt, fill?}`. `f` is the solution. `fill` is a range the formula is copied across.
- a note: `{title, teach, visual?}`
- a question: `{ex: <any lesson step>}`
- a spoken answer: `{say: <recite item>}`

Models (`kind:"model"`) open with a picture of the parts and a list of every input with where to find it, and end with common mistakes (steps marked `guide`). `mark(build, cells)` checks a **blank sheet**, where the learner writes every formula with no steps.

`js/core/model.js` compares the learner's formula with `f` on the real inputs and on three changed sets, so any correct formula passes and typed numbers do not. `tests/builds.test.js` runs every step.

## Terms
Explain in original words, but name things the way the source guides do: buyer and seller, PE firm, investor equity, exit equity proceeds, MoM multiple, core-business and non-core-business assets, associate company, terminal FCF growth rate, multiples method and Gordon Growth method, implied equity value and implied share price, offering price, par value, asking price and intrinsic (implied) value, potential returns, opportunity cost, targeted yield, cash flow growth rate. The first use may add the other common name (target, sponsor, MOIC). In unit one an idea is worked out first, then named, and the name is used from there on.
