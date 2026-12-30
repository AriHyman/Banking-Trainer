// Shared pieces for labs and games: the challenge panel, sliders, stats and SVG charts.
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact.js';
import { getState, update } from '../core/store.js';
import { addXp } from '../core/progress.js';

let sheet;
// Loads labs.css once and resolves when it is ready, so a lab never paints without its layout.
export function styles() {
  return sheet ??= new Promise(done => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = new URL('./labs.css', import.meta.url).href; l.onload = l.onerror = () => done();
    document.head.append(l);
  });
}

let uid = 0;
export const useId = p => useMemo(() => `${p}-${++uid}`, []);

export const solved = id => getState().prefs.labs?.[id] || [];
function markSolved(id, ch) {
  if (solved(id).includes(ch)) return;
  update(s => { const all = s.prefs.labs ||= {}; (all[id] ||= []).push(ch); });
  addXp(15);
}

/* ---- challenge panel ---- list: [{id,text,hint,why}]; at: index or -1 for free play */
export function Challenge({ id, list, at, pick, won, reset, noun = 'Challenge' }) {
  const [hint, setHint] = useState(false), done = solved(id), c = list[at], next = list.findIndex((x, i) => i !== at && !done.includes(x.id));
  useEffect(() => setHint(false), [at]);
  return html`<section class="panel-dark lab-ch" aria-label="Challenges">
    <div class="row lab-chips" role="group" aria-label="Choose a challenge">
      ${list.map((x, i) => html`<button type="button" class="lab-pill" aria-pressed=${i === at} aria-label=${`${noun} ${i + 1}${done.includes(x.id) ? ', solved' : ''}`} onClick=${() => pick(i)}>${i + 1}${done.includes(x.id) && html`<span aria-hidden="true"> ✓</span>`}</button>`)}
      <button type="button" class="lab-pill" aria-pressed=${at < 0} onClick=${() => pick(-1)}>Free play</button>
    </div>
    <div class="lab-goal">
      ${c ? html`<h3>${c.text}</h3>` : html`<h3>Change anything and watch what moves.</h3>`}
      <div aria-live="polite">${c && won && html`<p class="lab-won"><b>Solved.</b> ${c.why}</p>`}${c && !won && hint && html`<p class="muted">${c.hint}</p>`}</div>
      <div class="row">
        ${c && won && next >= 0 && html`<button type="button" class="btn bright" onClick=${() => pick(next)}>Next challenge</button>`}
        ${c && !won && !hint && html`<button type="button" class="btn" onClick=${() => setHint(true)}>Show a hint</button>`}
        ${reset && html`<button type="button" class="btn" onClick=${reset}>Start over</button>`}
      </div>
    </div>
  </section>`;
}

/* The panel can be off screen when a challenge is met, so say it again next to the learner's hands. */
export function WonNote({ id, list, at, won, pick }) {
  const next = list.findIndex((x, i) => i !== at && !solved(id).includes(x.id)), ref = useRef(null);
  if (!won || at < 0) return null;
  return html`<div class="note good" ref=${ref}><p><b>Challenge solved.</b> ${list[at].why}</p>${next >= 0 && html`<button type="button" class="linkbtn" onClick=${() => { const top = ref.current.closest('.lab'); pick(next); top.scrollIntoView({ block: 'start' }); top.querySelector('.lab-pill[aria-pressed="true"]')?.focus({ preventScroll: true }); }}>Go to the next challenge</button>`}</div>`;
}

/* ---- inputs ---- */
export function Slider({ input: i, value, onChange }) {
  const id = useId('in'), step = d => { const v = Math.min(i.max, Math.max(i.min, value + d * i.step)); onChange(Number(v.toFixed(4))); };
  return html`<div class="lab-in">
    <label for=${id}>${i.label}</label><output for=${id}>${i.fmt(value)}</output>
    <button type="button" tabindex="-1" class="lab-step" disabled=${value <= i.min} aria-label=${`Lower ${i.label}`} onClick=${() => step(-1)}><span aria-hidden="true">-</span></button>
    <input id=${id} type="range" min=${i.min} max=${i.max} step=${i.step} value=${value} aria-valuetext=${i.fmt(value)} onInput=${e => onChange(Number(e.currentTarget.value))} />
    <button type="button" tabindex="-1" class="lab-step" disabled=${value >= i.max} aria-label=${`Raise ${i.label}`} onClick=${() => step(1)}><span aria-hidden="true">+</span></button>
  </div>`;
}
export function Seg({ label, options, value, onChange, disabled }) {
  return html`<fieldset class="lab-seg" disabled=${disabled}><legend>${label}</legend><div>${options.map(([v, t]) =>
    html`<button type="button" aria-pressed=${v === value} onClick=${() => onChange(v)}>${t}</button>`)}</div></fieldset>`;
}
/* A sticky strip parks under whichever bar the page already pins to the top. */
export function Stats({ items, sticky }) {
  useEffect(() => {
    if (!sticky) return;
    const fit = () => document.documentElement.style.setProperty('--lab-top', `${(document.querySelector('header.site, .topbar')?.offsetHeight || 0) + 8}px`);
    fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
  }, [sticky]);
  return html`<div class=${`lab-stats${sticky ? ' sticky' : ''}`}>${items.map(([l, v, note]) =>
    html`<div class="stat"><span class="v">${v}</span><span class="l">${l}</span>${note && html`<span class="lab-tag">${note}</span>`}</div>`)}</div>`;
}

/* ---- state for slider labs ---- */
export function useLab(id, lab) {
  const first = Math.max(0, lab.challenges.findIndex(c => !solved(id).includes(c.id)));
  const start = i => structuredClone({ ...lab.defaults, ...lab.challenges[i]?.start });
  const [at, setAt] = useState(first), [s, setS] = useState(() => start(first)), [won, setWon] = useState(false), [why, setWhy] = useState('');
  const base = useRef({ key: null });
  const r = useMemo(() => lab.model(s), [s]);
  const c = lab.challenges[at];
  const apply = (key, next, note) => {
    const b = base.current, now = Date.now();
    if (b.key !== key || now - b.at > 1500) { b.key = key; b.s = s; }
    b.at = now;
    const n = { ...s, ...next }, fixed = lab.fix ? lab.fix(n, key) : n;
    setS(fixed);
    const same = JSON.stringify(b.s) === JSON.stringify(fixed);
    setWhy(note ?? (same ? '' : lab.explain(key, b.s, fixed, lab.model(b.s), lab.model(fixed))));
  };
  const pick = i => { setAt(i); setS(start(i)); setWon(false); setWhy(''); base.current = { key: null }; };
  // Wait until the learner stops moving, so sliding past the answer does not count.
  useEffect(() => {
    if (!c || won || !c.test(s, r)) return;
    const t = setTimeout(() => { setWon(true); markSolved(id, c.id); }, 450);
    return () => clearTimeout(t);
  }, [s, at, won]);
  return { id, lab, s, r, set: (k, v) => apply(k, { [k]: v }), apply, at, pick, won, why, reset: () => pick(at), locked: k => !won && !!c?.lock?.includes(k) };
}
export { markSolved };

/* One frame for every slider lab. view(L, compact) -> {stats, controls?, main, more?} */
export function makeLab(id, lab, view) {
  return function Lab({ compact }) {
    const L = useLab(id, lab), [all, setAll] = useState(false), v = view(L, compact && !all);
    const shown = lab.inputs.filter(i => (!i.when || i.when(L.s)) && (i.main || !compact || all)), fixed = shown.filter(i => L.locked(i.key));
    return html`<div class="lab"><div class="lab-grid">
      <div class="lab-top"><${Challenge} id=${id} list=${lab.challenges} at=${L.at} pick=${L.pick} won=${L.won} reset=${L.reset} /></div>
      <${Stats} items=${v.stats} sticky />
      <div class="card lab-controls">
        ${v.controls}
        ${shown.filter(i => !L.locked(i.key)).map(i => html`<${Slider} key=${i.key} input=${i} value=${L.s[i.key]} onChange=${x => L.set(i.key, x)} />`)}
        ${fixed.length > 0 && html`<div class="lab-fixed"><b>Fixed for this challenge</b><dl>${fixed.map(i => html`<div><dt>${i.label}</dt><dd>${i.fmt(L.s[i.key])}</dd></div>`)}</dl></div>`}
        ${v.after}
        ${compact && lab.inputs.some(i => !i.main) && html`<button type="button" class="linkbtn" aria-expanded=${all} onClick=${() => setAll(!all)}>${all ? 'Show fewer inputs' : 'Show every input'}</button>`}
        <div class="lab-why" role="status"><b>Why it moved</b><p>${L.why || 'Move an input to see what drives the result.'}</p></div>
        <${WonNote} id=${id} list=${lab.challenges} at=${L.at} won=${L.won} pick=${L.pick} />
      </div>
      <div class="lab-main">${v.main}</div>
      ${(!compact || all) && v.more && html`<div class="lab-more">${v.more}</div>`}
    </div></div>`;
  };
}

/* ---- charts ---- drawn at real pixel size so text never shrinks */
export function useWidth() {
  const ref = useRef(null), [w, setW] = useState(320);
  useEffect(() => {
    const fit = () => ref.current && setW(Math.max(240, Math.floor(ref.current.clientWidth)));
    fit(); const o = new ResizeObserver(fit); o.observe(ref.current); return () => o.disconnect();
  }, []);
  return [ref, w];
}
export function ticks(lo, hi, n = 5) {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= raw), out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
}
/* lines: [{pts,label?,dash?,at?}] (at = fraction along the line for its label); dots: [{x,y,label,fill}]; read(x) -> text for the hover readout */
export function LineChart({ title, desc, x, y, xf, yf, xlab, ylab, lines, dots = [], read, h = 260 }) {
  const [ref, w] = useWidth(), id = useId('clip'), [hx, setHx] = useState(null);
  const L = 48, R = 14, T = 12, B = 44, X = v => L + (v - x[0]) / (x[1] - x[0]) * (w - L - R), Y = v => T + (y[1] - v) / (y[1] - y[0]) * (h - T - B);
  const seen = v => v >= y[0] && v <= y[1];
  const move = e => { const b = e.currentTarget.getBoundingClientRect(), v = x[0] + (e.clientX - b.left - L) / (w - L - R) * (x[1] - x[0]); setHx(v >= x[0] && v <= x[1] ? v : null); };
  return html`<figure class="lab-chart"><figcaption><b>${title}</b><span>${read && hx != null ? read(hx) : ylab}</span></figcaption><div ref=${ref}>
    <svg width=${w} height=${h} role="img" aria-label=${desc} onPointerMove=${read && move} onPointerLeave=${() => setHx(null)}>
      <clipPath id=${id}><rect x=${L} y=${T} width=${Math.max(0, w - L - R)} height=${h - T - B} /></clipPath>
      ${ticks(y[0], y[1], 4).map(v => html`<g class=${v === 0 ? 'ax0' : 'ax'}><line x1=${L} x2=${w - R} y1=${Y(v)} y2=${Y(v)} /><text x=${L - 6} y=${Y(v) + 4} text-anchor="end">${yf(v)}</text></g>`)}
      ${ticks(x[0], x[1], w < 420 ? 4 : 7).map(v => html`<text class="tick" x=${X(v)} y=${h - B + 18} text-anchor="middle">${xf(v)}</text>`)}
      <text class="axlab" x=${(L + w - R) / 2} y=${h - 6} text-anchor="middle">${xlab}</text>
      <g clip-path=${`url(#${id})`}>${lines.map(l => html`<polyline class=${l.dash ? 'ln dash' : 'ln'} points=${l.pts.filter(p => Number.isFinite(p[1])).map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} />`)}
        ${hx != null && html`<line class="cross" x1=${X(hx)} x2=${X(hx)} y1=${T} y2=${h - B} />`}</g>
      ${dots.filter(d => seen(d.y) && d.x >= x[0] && d.x <= x[1]).map(d => { const right = X(d.x) > w * 0.6; return html`<g><circle class="dt" cx=${X(d.x)} cy=${Y(d.y)} r="7" style=${`fill:var(--${d.fill || 'fern'})`} />
        ${d.label && html`<text class="dl" x=${X(d.x) + (right ? -12 : 12)} y=${Y(d.y) + (d.dy ?? -10)} text-anchor=${right ? 'end' : 'start'}>${d.label}</text>`}</g>`; })}
    </svg></div>
    ${lines.length > 1 && html`<div class="lab-legend">${lines.map(l => html`<span><svg width="26" height="10" aria-hidden="true"><line class=${l.dash ? 'ln dash' : 'ln'} x1="1" x2="25" y1="5" y2="5" /></svg>${l.label}</span>`)}</div>`}
  </figure>`;
}
export const curve = (lo, hi, f, n = 80) => Array.from({ length: n + 1 }, (_, i) => { const v = lo + (hi - lo) * i / n; return [v, f(v)]; });

/* Horizontal bars. rows: [{label,value,text,fill,tag?}], mark: {value,label} draws a reference line */
export function HBars({ title, desc, rows, mark }) {
  const max = Math.max(...rows.map(r => Math.abs(r.value)), mark?.value || 0) * 1.05 || 1;
  return html`<figure class="lab-chart"><figcaption><b>${title}</b><span>${desc}</span></figcaption><div class="hb">
    ${rows.map(r => html`<div class="hb-r"><span>${r.label}${r.tag && html` <small>${r.tag}</small>`}</span><b class="mono">${r.text}</b><i aria-hidden="true"><u style=${`width:${Math.abs(r.value) / max * 100}%;background:var(--${r.fill || 'bay'})`}></u>${mark && html`<s style=${`left:${mark.value / max * 100}%`}></s>`}</i></div>`)}
    ${mark && html`<p class="small hb-m"><s aria-hidden="true"></s>${mark.label}</p>`}</div></figure>`;
}
