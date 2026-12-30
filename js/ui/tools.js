// Calculator, time value of money, cash flows and a scratch spreadsheet. Opens over any number question,
// and has its own page at #/tools. What you typed stays while the app is open.
import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { calc, parseLiteral, shift, show, tvm, colIndex, addr } from '../core/sheet.js';
import { npv, irr } from '../core/finance.js';
import { getState, update } from '../core/store.js';
import { NumInput, fmt } from './numinput.js';
import { PageHead } from './bits.js';
import { inline } from './text.js';
import { Sheet } from './sheet.js';

const keep = { tab: 'calc', expr: '', log: [], tvm: { n: '5', i: '8', pv: '-1000', pmt: '0', fv: '' }, flows: '-100, 30, 30, 130', rate: '10' };
const useKept = (k) => { const [v, set] = useState(keep[k]); return [v, (x) => { keep[k] = x; set(x); }]; };
const trim = (n) => String(Number(n.toPrecision(10)));
const Use = ({ n, onUse }) => (onUse && Number.isFinite(n) ? html`<button type="button" class="btn" onClick=${() => onUse(n)}>Use as my answer</button>` : null);

const PAD = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '^', '+', '(', ')', '%', '⌫'];
function Calc({ onUse }) {
  const [expr, setExpr] = useKept('expr'), [log, setLog] = useKept('log');
  const ref = useRef(null);
  const clean = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/[$,\s]/g, '');
  const now = clean ? calc({ A1: `=${clean}` })('A1') : null, ok = typeof now === 'number';
  const enter = () => { if (!ok) return; setLog([{ e: expr, v: now }, ...log].slice(0, 6)); setExpr(trim(now)); };
  const press = (k) => setExpr(k === '⌫' ? expr.slice(0, -1) : expr + k);
  return html`<div class="calc"><input ref=${ref} class="mono big" type="text" autocomplete="off" aria-label="Calculation" value=${expr} placeholder="1000 × 1.08 ^ 5" onInput=${(e) => setExpr(e.currentTarget.value)}
      onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); enter(); } }} />
    <p class="calcout mono" aria-live="polite">${ok ? `= ${show(now)}` : clean ? 'Keep going' : ' '}</p>
    <div class="pad">${PAD.map((k) => html`<button type="button" class="btn mono" aria-label=${{ '⌫': 'Delete', '^': 'to the power of', '÷': 'divide', '×': 'times', '−': 'minus' }[k] || k} onClick=${() => press(k)}>${k}</button>`)}</div>
    <div class="row"><button type="button" class="btn primary" disabled=${!ok} onClick=${enter}>Equals</button><button type="button" class="btn" onClick=${() => { setExpr(''); setLog([]); }}>Clear</button><${Use} n=${ok ? now : NaN} onUse=${onUse} /></div>
    ${log.length > 0 && html`<ul class="plain tape mono">${log.map((l) => html`<li><button type="button" class="linkbtn" onClick=${() => setExpr(l.e)}>${l.e}</button><span>${show(l.v)}</span></li>`)}</ul>`}</div>`;
}

const TV = [['n', 'N', 'Number of periods', 'years'], ['i', 'I/Y', 'Rate per period', '%'], ['pv', 'PV', 'Value today', '$'], ['pmt', 'PMT', 'Payment each period', '$'], ['fv', 'FV', 'Value at the end', '$']];
function Tvm({ onUse }) {
  const [v, set] = useKept('tvm'), [got, setGot] = useState(null);
  const num = (k) => parseLiteral(v[k]) ?? 0;
  const solve = (k) => {
    const n = num('n'), i = num('i') / 100, pv = num('pv'), pmt = num('pmt'), fv = num('fv');
    const x = { n: () => tvm.n(i, pmt, pv, fv), i: () => tvm.i(n, pmt, pv, fv) * 100, pv: () => tvm.pv(i, n, pmt, fv), pmt: () => tvm.pmt(i, n, pv, fv), fv: () => tvm.fv(i, n, pmt, pv) }[k]();
    if (Number.isFinite(x)) { set({ ...v, [k]: trim(Math.round(x * 1e4) / 1e4) }); setGot({ k, x }); } else setGot({ k, x: null });
  };
  const row = got && TV.find((t) => t[0] === got.k);
  return html`<div class="stack"><p class="small muted">Fill in four and tap Solve on the fifth. Money you pay out is negative and money you get back is positive, the same as on a finance calculator or in Excel.</p>
    <ul class="plain tvm">${TV.map(([k, s, l, u]) => html`<li><label for=${`tvm-${k}`}><b class="mono">${s}</b><span class="small muted">${l}</span></label><${NumInput} id=${`tvm-${k}`} value=${v[k]} unit=${u === 'years' ? '' : u} label=${l} onInput=${(x) => { set({ ...v, [k]: x }); setGot(null); }} /><button type="button" class="btn" aria-label=${`Solve for ${l}`} onClick=${() => solve(k)}>Solve</button></li>`)}</ul>
    <div aria-live="polite">${got && (got.x === null ? html`<p class="note bad">No answer fits those numbers. Check that money in and money out have opposite signs.</p>` : html`<p class="note good"><b>${row[2]}: ${row[3] === '%' ? `${got.x.toFixed(2)}%` : row[3] === '$' ? fmt(got.x, '$') : got.x.toFixed(2)}</b></p>`)}</div>
    ${got && got.x !== null && html`<${Use} n=${Math.round(got.x * 1e4) / 1e4} onUse=${onUse} />`}</div>`;
}

function Flows({ onUse }) {
  const [t, setT] = useKept('flows'), [r, setR] = useKept('rate');
  const parts = t.split(/[,;\n]+(?=\s*[-−($\d.])/).map((x) => x.trim()).filter(Boolean), flows = parts.map(parseLiteral), ok = flows.length > 1 && flows.every((x) => x !== null);
  const rate = (parseLiteral(r) ?? 0) / 100, N = ok ? npv(rate, flows) : NaN, R = ok ? irr(flows) * 100 : NaN;
  const out = ok ? -flows.filter((x) => x < 0).reduce((a, b) => a + b, 0) : 0, back = ok ? flows.filter((x) => x > 0).reduce((a, b) => a + b, 0) : 0;
  return html`<div class="stack"><div class="field"><label for="cf">Cash flows, starting today</label><input id="cf" class="mono" type="text" value=${t} onInput=${(e) => setT(e.currentTarget.value)} /><span class="hint">Separate years with commas and leave commas out of the numbers. The first one happens today.</span></div>
    <div class="field"><label for="cfr">Discount rate</label><${NumInput} id="cfr" value=${r} unit="%" label="Discount rate" onInput=${setR} /></div>
    ${ok ? html`<div class="panel-dark"><div class="stats"><div class="stat"><span class="v">${show(N, 'n2')}</span><span class="l">NPV</span></div><div class="stat"><span class="v">${Number.isFinite(R) ? `${R.toFixed(1)}%` : 'none'}</span><span class="l">IRR</span></div><div class="stat"><span class="v">${out ? `${(back / out).toFixed(2)}x` : 'n/a'}</span><span class="l">Money multiple</span></div></div></div>
      ${onUse && html`<div class="row"><button type="button" class="btn" onClick=${() => onUse(N)}>Use the NPV</button>${Number.isFinite(R) && html`<button type="button" class="btn" onClick=${() => onUse(R)}>Use the IRR</button>`}</div>`}` : html`<p class="note">Type at least two numbers.</p>`}</div>`;
}

function Scratch({ onUse }) {
  const [cells, setCells] = useState(() => getState().prefs?.scratch || {}), [at, setAt] = useState('A1');
  const save = (c) => { setCells(c); update((s) => { s.prefs.scratch = c; }); };
  const m = /([A-Z]+)(\d+)/.exec(at), c = colIndex(m[1]), v = calc(cells)(at);
  const copy = (dc, dr) => { const to = addr(c + dc, +m[2] + dr); save({ ...cells, [to]: shift(cells[at] || '', dc, dr) }); setAt(to); };
  return html`<div class="stack"><${Sheet} rows=${20} cols=${8} cells=${cells} onSet=${(r, x) => save({ ...cells, [r]: x })} sel=${at} onSel=${setAt} />
    <div class="row"><button type="button" class="btn" disabled=${!cells[at] || c > 6} onClick=${() => copy(1, 0)}>Copy right</button><button type="button" class="btn" disabled=${!cells[at] || +m[2] > 19} onClick=${() => copy(0, 1)}>Copy down</button><button type="button" class="btn" disabled=${!Object.keys(cells).length} onClick=${() => save({})}>Clear sheet</button><${Use} n=${typeof v === 'number' ? v : NaN} onUse=${onUse} /></div>
    <p class="small muted">Knows + − × ÷ ^ % and SUM, AVERAGE, MEDIAN, MIN, MAX, ROUND, ABS, IF, NPV, IRR, PV, FV, PMT, RATE and NPER. As in Excel, NPV treats its first cash flow as one year away, so add today's cash flow outside it.</p></div>`;
}

const TABS = [['calc', 'Calculator', Calc], ['tvm', 'Time value', Tvm], ['flows', 'Cash flows', Flows], ['sheet', 'Spreadsheet', Scratch]];
export function Tools({ onUse }) {
  const [tab, setTab] = useKept('tab'), Body = TABS.find((t) => t[0] === tab)[2];
  return html`<div class="tools"><div class="row chips" role="group" aria-label="Tool">${TABS.map(([k, l]) => html`<button type="button" class="chip" aria-pressed=${tab === k ? 'true' : 'false'} onClick=${() => setTab(k)}>${l}</button>`)}</div><${Body} onUse=${onUse} /></div>`;
}
/** The tools in a sheet over the question. */
export function ToolSheet({ q, onUse, onClose }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const stop = (e) => e.stopPropagation(); // the question underneath also listens for keys
  return html`<dialog class="sheet" ref=${ref} onClose=${onClose} onKeyDown=${stop} onClick=${(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} aria-label="Calculator and spreadsheet"><div class="sheetin">
    <div class="row between"><h2 class="h3">Tools</h2><button type="button" class="btn" onClick=${() => ref.current.close()}>Close</button></div>
    ${q && html`<p class="toolq">${inline(q)}</p>`}<${Tools} onUse=${onUse && ((n) => { onUse(n); ref.current.close(); })} /></div></dialog>`;
}
export const ToolsScreen = () => html`<div class="wrap page"><${PageHead} title="Tools">A calculator, a time value solver and a spreadsheet that works like Excel. The same tools open from any number question.<//><div class="card"><${Tools} /></div></div>`;
