# UI kit for labs and games

Your component renders inside a page that already has the site header, an `h1` with the lab title, the blurb and page
padding. Do not add an outer card or your own `h1`. Lay out with `.grid.two`, start headings at `h2` or `h3`.
Everything must work at 360px wide with no sideways scroll, by tap and by keyboard.

| Class | Use |
|---|---|
| `.card` | White sheet, 16px radius, soft shadow, padded |
| `.panel-dark` | Forest panel for results. `.muted`, `.stat`, `.btn`, `table.fig`, `.pos/.neg` adapt inside it |
| `.btn`, `.btn.primary`, `.btn.bright` | Pill buttons, 44px. Primary = ink, bright = fern (use on dark). Also `.big`, `.block` |
| `.linkbtn` | Underlined text button |
| `button.chip[aria-pressed]` | Toggle or preset. Selected = ink. Plain `span.chip` is a label; `.chip.fill` uses the unit color |
| `.field` | `<div class="field"><label for>..</label><input><span class="hint">..</span></div>` |
| `.range` | `<div class="range"><label for>..</label><input type="range"><output>..</output></div>` |
| `.stats` + `.stat` | `<div class="stats"><div class="stat"><span class="v">12.4%</span><span class="l">IRR</span></div></div>` |
| `.tablebox` > `table.fig` | Figures: first column text, rest right-aligned mono. `tr.total` for totals |
| `.note`, `.note.good`, `.note.bad` | Short callouts |
| `.barline > i` | Thin meter, set width in style |
| `.row`, `.between`, `.stack`, `.stack-sm`, `.stack-lg`, `.grid.two`, `.grid.three` | Layout |
| `.muted`, `.small`, `.mono`, `.pos`, `.neg`, `.sr` | Text helpers (`.sr` = screen reader only) |

Tokens: `--page --sheet --forest --canopy --ink --graphite --moss --redink --fern --bay --ember --sun --bloom --line
--good-bg --bad-bg --serif --sans --mono --radius --shadow --ease`, and `--unit` (the current unit's bright color).

Rules: fern, bay, ember, sun and bloom are fills only, never text or thin lines on paper. Text on them is ink. Color never carries
meaning alone. Motion under 500ms and off with `prefers-reduced-motion` (CSS animations are switched off globally).
Charts: inline SVG, `font-family: var(--sans)`, text at least 12px at 360px wide. `js/ui/visual.js` exports `Visual` (table, bridge, bars, flow,
formula, compare, timeline) if you want a ready-made bridge. Prefix your own class names with the lab id; put extra CSS
in a `<style>` inside the component only if inline styles are not enough.
For numbers typed by hand, `import { NumInput } from '../ui/numinput.js'`:
`<${NumInput} id value=${string} onInput=${(string) => ...} unit="$M" label="..." />` has the +/- key phones lack.
