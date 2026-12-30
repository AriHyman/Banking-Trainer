import { html, useState } from '../vendor/preact.js';
import { makeLab, Seg, WonNote } from './kit.js';
import { evLab as lab } from './logic.js';
import { money, mult, dollars } from './fmt.js';
import { EV_ITEMS, EV_EVENTS, evBridge } from './math.js';
import { Visual } from '../ui/visual.js';

// Pick an event, call what moves, then apply it.
function Events({ L }) {
  const [ev, setEv] = useState(null), [guess, setGuess] = useState(null), [out, setOut] = useState(null), locked = L.locked('events');
  const run = () => {
    const a = L.r, next = ev.run(L.s), b = evBridge({ ...L.s, ...next });
    const seen = [Math.abs(b.equity - a.equity) > 0.01, Math.abs(b.ev - a.ev) > 0.01], moves = seen[0] ? seen[1] ? 'both' : 'equity' : seen[1] ? 'ev' : 'neither';
    L.apply(`event.${ev.id}.${Date.now()}`, next, moves === ev.moves ? ev.why : 'Some bridge lines are switched off, so EV is not counting everything this event changed. Switch them on and try again.');
    setOut({ ev, guess, moves, a, b }); setEv(null); setGuess(null);
  };
  const names = { equity: 'Equity value', ev: 'Enterprise value', both: 'Both', neither: 'Neither' };
  return html`<div class="card stack"><h3>Run an event</h3>
    ${locked ? html`<p class="small muted">Events are locked for this challenge.</p>` : html`
    <div class="lab-evs" role="group" aria-label="Events">${EV_EVENTS.map(e => html`<button type="button" class="lab-ev" aria-pressed=${ev === e} style=${ev === e ? 'background:var(--ink);color:var(--page)' : ''} disabled=${e.can && !e.can(L.s)} onClick=${() => { setEv(e); setGuess(null); setOut(null); }}>${e.title}</button>`)}</div>
    ${ev && html`<div class="stack-sm"><${Seg} label="Before you run it: which value moves?" value=${guess} options=${Object.entries(names)} onChange=${setGuess} />
      <button type="button" class="btn primary" disabled=${!guess} onClick=${run}>Run the event</button></div>`}
    <div aria-live="polite">${out && html`<div class=${`note ${out.guess === out.moves ? 'good' : 'bad'}`}><p><b>${out.guess === out.moves ? 'You called it.' : `Not quite. The answer is ${names[out.moves].toLowerCase()}.`}</b> ${out.moves === out.ev.moves && out.ev.why}</p>
      <p class="mono small">Equity ${money(out.a.equity)} to ${money(out.b.equity)}<br />EV ${money(out.a.ev)} to ${money(out.b.ev)}</p></div>`}</div>`}${out && html`<${WonNote} id="ev-bridge" list=${lab.challenges} at=${L.at} won=${L.won} pick=${L.pick} />`}</div>`;
}
export default makeLab('ev-bridge', lab, L => {
  const { s, r } = L;
  return {
    stats: [['Equity value', money(r.equity)], ['Enterprise value', money(r.ev)], ['EV / EBITDA', mult(r.multiple)]],
    after: html`<fieldset><legend class="lab-lines"><b class="small">Lines in the bridge</b></legend>${EV_ITEMS.map(i => html`<label class="sw"><input type="checkbox" checked=${s.on[i.key]} disabled=${L.locked('on')} onChange=${e => L.apply(`on.${i.key}`, { on: { ...s.on, [i.key]: e.currentTarget.checked } })} />
      <span>${i.sign > 0 ? 'Add' : 'Subtract'} ${i.label.toLowerCase()}</span><em class="mono">${money(s[i.key])}</em></label>`)}</fieldset>`,
    main: html`<div class="card stack-sm"><h3>The bridge</h3><${Visual} type="bridge" unit="$M" items=${[{ label: 'Equity value', value: r.equity, kind: 'total' }, ...r.items.map(i => ({ label: i.label, value: Math.abs(i.value), kind: i.sign > 0 ? 'add' : 'sub' })), { label: 'Enterprise value', value: r.ev, kind: 'total' }]} />
      <p class="small muted">${s.shares.toFixed(1)}M shares at ${dollars(s.price)}. EBITDA is ${money(s.ebitda, 1)}.</p></div><${Events} key=${`${L.at}`} L=${L} />`,
  };
});
