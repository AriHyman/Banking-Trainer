import { html, useEffect, useRef } from '../vendor/preact.js';
import { getState, update } from '../core/store.js';
import { addXp } from '../core/progress.js';

export const bestScore = id => getState().games[id]?.best;
export function record(id, score) {
  update(s => { const g = s.games[id] || {}; s.games[id] = { best: Math.max(g.best || 0, score), last: score, plays: (g.plays || 0) + 1 }; });
  addXp(20 + Math.round(score / 2));
}
/* Heading that takes focus when a new screen opens, so keyboard and screen reader users land in the right place. */
export function Head({ children, first }) {
  const ref = useRef(null);
  useEffect(() => { if (first) return; ref.current.focus({ preventScroll: true }); const y = ref.current.getBoundingClientRect().top; if (y < 80 || y > innerHeight * 0.6) ref.current.scrollIntoView({ block: 'start' }); }, []);
  return html`<h2 ref=${ref} tabindex="-1" style="scroll-margin-top:96px">${children}</h2>`;
}
export const Steps = ({ n, of, label }) => html`<div><p class="small muted" style="margin-bottom:6px">${label} ${n} of ${of}</p><div class="gm-steps" aria-hidden="true">${Array.from({ length: of }, (_, i) => html`<i class=${i < n ? 'on' : ''}></i>`)}</div></div>`;
export const Facts = ({ rows, head }) => html`<div class="tablebox"><table class="fig">${head && html`<thead><tr>${head.map(h => html`<th scope="col">${h}</th>`)}</tr></thead>`}<tbody>${rows.map(([a, b, t]) => html`<tr class=${t ? 'total' : ''}><td>${a}</td><td>${b}</td></tr>`)}</tbody></table></div>`;
