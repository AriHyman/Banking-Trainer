// Answering out loud: a timer, a text box, optional dictation, then the point
// check. Used by Recite, the mock interview and "tell it in 30 seconds".
import { html, useCallback, useEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { gradeRecite } from '../core/grade.js';
import { Icon } from './icons.js';
import { Text, inline } from './text.js';

const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canDictate = !!SR;

/** onText(finalText) appends; `interim` is what is being heard right now. */
export function useDictation(onText) {
  const [on, setOn] = useState(false), [interim, setInterim] = useState(''), [error, setError] = useState('');
  const rec = useRef(null), want = useRef(false), cb = useRef(onText);
  cb.current = onText;
  const stop = useCallback(() => { want.current = false; try { rec.current?.stop(); } catch { /* already stopped */ } setOn(false); }, []);
  const start = useCallback(() => {
    if (!SR || want.current) return;
    setError('');
    const r = new SR();
    r.continuous = true; r.interimResults = true; r.lang = 'en-US';
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) cb.current(t.trim()); else live += t; }
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      want.current = false;
      setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'The microphone is blocked for this site. You can type, or just say it and tick the points yourself.' : 'Dictation stopped working. You can type instead, or say it and tick the points yourself.');
    };
    r.onend = () => { setInterim(''); if (want.current) { try { r.start(); return; } catch { /* fall through */ } } want.current = false; setOn(false); };
    rec.current = r; want.current = true;
    try { r.start(); setOn(true); } catch { want.current = false; setError('Dictation could not start.'); }
  }, []);
  useEffect(() => () => { want.current = false; try { rec.current?.abort(); } catch { /* gone */ } }, []);
  return { on, interim, error, start, stop };
}

export function useTimer(running) {
  const [s, set] = useState(0);
  useEffect(() => { if (!running) return; const t0 = Date.now() - s * 1000, id = setInterval(() => set((Date.now() - t0) / 1000), 200); return () => clearInterval(id); }, [running]);
  return [s, set];
}
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

/**
 * The answer box. limit: seconds counted down (hard stop); target: seconds counted up with a mark.
 * onDone({ text, seconds, spoken }) where spoken means nothing was written down.
 */
export function Speak({ limit, target, points, onDone, outLoud }) {
  const [text, setText] = useState('');
  const [going, setGoing] = useState(!limit);
  const [secs] = useTimer(going);
  const box = useRef(null), done = useRef(false);
  const latest = useRef(''); latest.current = text;
  const d = useDictation((t) => setText((x) => (x ? `${x.trimEnd()} ${t}` : t)));
  const finish = () => {
    if (done.current) return;
    done.current = true; d.stop();
    setTimeout(() => onDone({ text: latest.current.trim(), seconds: secs, spoken: !latest.current.trim() }), d.on ? 350 : 0); // let the last words arrive
    setGoing(false);
  };
  useEffect(() => { if (limit && secs >= limit) finish(); }, [secs]);
  const left = limit ? limit - secs : secs, over = target && secs > target;
  if (limit > 0 && !going) return html`<div class="speak"><p>You have <b>${limit} seconds</b>. Say it out loud as if someone is across the table. ${canDictate ? 'Dictate it, type it, or just talk and tick the points afterwards.' : 'Type it, or just talk and tick the points afterwards.'}</p>
    <div class="row"><button type="button" class="btn primary big" onClick=${() => setGoing(true)}>Start the clock</button>
    ${canDictate && html`<button type="button" class="btn big" onClick=${() => { setGoing(true); d.start(); }}><${Icon} name="mic" />Start and dictate</button>`}</div>${canDictate && html`<${MicNote} />`}</div>`;
  return html`<div class="speak">
    <div class="row between"><p class=${`clock mono ${limit && left <= 10 ? 'low' : ''} ${over ? 'over' : ''}`} role="timer" aria-label=${limit ? 'Time left' : 'Time so far'}>${clock(left)}</p>
      <span class="small muted">${limit ? (d.on ? 'Listening' : 'Say it out loud') : target ? (over ? 'Long for one answer. Wrap up.' : `Aim for under ${target} seconds`) : ''}</span></div>
    ${limit > 0 && html`<div class="barline"><i style=${`width:${(left / limit) * 100}%`}></i></div>`}
    ${points && html`<p class="small muted">A full answer makes <b>${points} points</b>.</p>`}
    <div class=${`talkbox ${d.on ? 'live' : ''}`}><label class="sr" for="speakbox">Your answer</label>
      <textarea id="speakbox" ref=${box} rows=${outLoud ? 4 : 6} placeholder=${canDictate ? 'Type your answer, or press Dictate' : 'Type your answer the way you would say it'} value=${text} onInput=${(e) => setText(e.currentTarget.value)}
        onKeyDown=${(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) finish(); }}></textarea>
      ${d.on && html`<p class="interim" aria-hidden="true">${d.interim || 'Listening. Speak normally.'}</p>`}</div>
    ${d.error && html`<p class="note bad" role="alert">${d.error}</p>`}
    <div class="row">
      <button type="button" class="btn primary big" onClick=${finish}>${text.trim() ? 'Check my answer' : 'I said it out loud'}</button>
      ${canDictate && html`<button type="button" class="btn big" aria-pressed=${d.on ? 'true' : 'false'} onClick=${() => (d.on ? d.stop() : d.start())}><${Icon} name=${d.on ? 'stop' : 'mic'} />${d.on ? 'Stop' : 'Dictate'}</button>`}
    </div>${canDictate && html`<${MicNote} />`}</div>`;
}
const MicNote = () => html`<p class="small muted">Dictation uses your browser's own speech service, which may send audio to the browser maker to transcribe it. This site never receives or stores it.</p>`;

/**
 * Points hit and missed, with ticks the learner can correct, then the model
 * answer and the "but why" ladder. onDone({ hits, total, ratio })
 */
export function PointCheck({ item, text, onDone, doneLabel = 'Continue', extra }) {
  const auto = useMemo(() => (text ? gradeRecite(text, item.points) : item.points.map(() => false)), [item, text]);
  const [ticks, setTicks] = useState(auto);
  const hits = ticks.filter(Boolean).length, total = ticks.length;
  const [settled, setSettled] = useState(false);
  const head = useRef(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  return html`<div class="pointcheck">
    <h3 ref=${head} tabindex="-1" aria-live="polite">${!text && !hits ? 'Tick every point you made' : hits === total ? `All ${total} points` : `${hits} of ${total} points`}</h3>
    <p class="small muted">${text ? 'Matched on key words, so it can be wrong. Tap a point to correct it.' : 'Be strict. If you only half said it, leave it blank.'}</p>
    <ul class="plain ticks">${item.points.map((p, i) => html`<li><button type="button" role="checkbox" aria-checked=${ticks[i] ? 'true' : 'false'} class=${ticks[i] ? 'on' : ''} onClick=${() => setTicks(ticks.map((t, k) => (k === i ? !t : t)))}>
      <span class="box"><${Icon} name="check" size=${17} /></span><span>${inline(p.p)}</span><span class="tag small">${ticks[i] ? 'Said it' : 'Missed'}</span></button></li>`)}</ul>
    ${!settled ? html`<button type="button" class="btn primary big" onClick=${() => setSettled(true)}>Show the model answer</button>`
      : html`<div class="stack">
        ${text && html`<details class="yours"><summary>What you said</summary><p>${text}</p></details>`}
        <div class="model"><h3>A strong answer</h3><${Text} text=${item.answer} /></div>
        ${item.follow?.length > 0 && html`<${Ladder} follow=${item.follow} />`}
        ${extra}
        <button type="button" class="btn primary big" onClick=${() => onDone({ hits, total, ratio: total ? hits / total : 1 })}>${doneLabel}</button></div>`}
  </div>`;
}

export function Ladder({ follow }) {
  const [open, setOpen] = useState([]);
  return html`<div class="ladder"><h3>Then they ask why</h3><p class="small muted">Answer each one out loud before you open it.</p><ol class="plain">${follow.map((f, i) => html`<li key=${i}>
    <p class="fq">${inline(f.q)}</p>${open.includes(i) ? html`<p class="fa">${inline(f.a)}</p>` : html`<button type="button" class="btn" onClick=${() => setOpen([...open, i])}>Show the answer</button>`}</li>`)}</ol></div>`;
}
