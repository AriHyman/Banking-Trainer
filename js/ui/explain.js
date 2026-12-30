// Explain it in your own words, then compare. Nothing is graded: the thinking is the point.
import { html, useRef, useState } from '../vendor/preact.js';
import { inline, Text } from './text.js';

export function Explain({ step, onDone }) {
  const [text, setText] = useState(''), [open, setOpen] = useState(false), [ticks, setTicks] = useState([]);
  const out = useRef(null);
  const show = () => { setOpen(true); setTimeout(() => out.current?.focus(), 0); };
  const flip = (i) => setTicks(ticks.includes(i) ? ticks.filter((x) => x !== i) : [...ticks, i]);
  return html`<div class="ex t-explain"><h2 class="q" tabindex="-1">${inline(step.q)}</h2>
    ${open ? html`${text.trim() && html`<div class="yours"><h3 class="h4">You said</h3><p>${text}</p></div>`}
        <div class="model" tabindex="-1" ref=${out}><h3 class="h4">One good way to put it</h3><${Text} text=${step.answer} /></div>
        <fieldset class="looks"><legend>Which of these did you get across?</legend>${step.look.map((l, i) => html`<label><input type="checkbox" checked=${ticks.includes(i)} onChange=${() => flip(i)} /><span>${inline(l)}</span></label>`)}</fieldset>
        <p class="muted small" role="status">${ticks.length === step.look.length ? 'You have the whole idea.' : 'Your words can be nothing like these. Only the ideas matter.'}</p>`
      : html`<label class="muted" for="explain">Two or three sentences, as if to a friend. This is not graded, and you will see a good answer next.</label>
        <textarea id="explain" rows="5" value=${text} onInput=${(e) => setText(e.target.value)}></textarea>`}
    <div class="bar">${open ? html`<button type="button" class="btn primary big grow" onClick=${onDone}>Continue</button>`
      : html`<div class="askrow"><span class="ask">Writing it, even badly, is what makes it stick.</span><button type="button" class="linkbtn" onClick=${show}>I said it out loud</button></div>
        <button type="button" class="btn primary big grow" disabled=${text.trim().length < 15} onClick=${show}>Compare</button>`}</div></div>`;
}
