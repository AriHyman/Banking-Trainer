// Teaching visuals from content JSON. Bridges and bars are drawn as rows (label,
// bar, figure) so long labels stay readable on a phone.
import { html } from '../vendor/preact.js';
import { inline } from './text.js';
import { fmt } from './numinput.js';
import { TvmScreen } from './tvm.js';

const looksNumeric = (s) => /^[\s($+\-−]*[\d.,]+\s*[%xMBK)]*$/i.test(String(s)) || /^(-|n\/a|)$/i.test(String(s).trim());

export function FigTable({ head = [], rows = [], caption }) {
  // A column is a figure column when every cell in it reads as a number.
  const num = head.map((_, c) => c > 0 && rows.every((r) => looksNumeric(r[c])));
  return html`<div class="tablebox" tabindex="0" role="region" aria-label=${caption || 'Table'}>
    <table class=${`fig ${num.some(Boolean) ? '' : 'words'}`}>
      <thead><tr>${head.map((h, i) => html`<th scope="col" class=${num[i] ? '' : 'txt'}>${inline(h)}</th>`)}</tr></thead>
      <tbody>${rows.map((r) => html`<tr>${r.map((c, i) => html`<td class=${num[i] ? '' : 'txt'}>${inline(c)}</td>`)}</tr>`)}</tbody>
    </table></div>`;
}

function Bridge({ items, unit = '' }) {
  let run = 0;
  const bars = items.map((i) => {
    let a, b;
    if (i.kind === 'total') { a = 0; b = run = i.value; } else { a = run; run += i.kind === 'add' ? i.value : -i.value; b = run; }
    return { ...i, lo: Math.min(a, b), hi: Math.max(a, b) };
  });
  const min = Math.min(0, ...bars.map((b) => b.lo)), max = Math.max(...bars.map((b) => b.hi)), w = max - min || 1;
  return html`<ol class="plain bridge">${bars.map((b, n) => html`<li class=${b.kind} style=${`--i:${n}`}>
    <span class="bl">${inline(b.label)}</span>
    <span class="bt" aria-hidden="true"><i style=${`left:${((b.lo - min) / w) * 100}%;width:${Math.max(0.8, ((b.hi - b.lo) / w) * 100)}%`}></i></span>
    <span class="bv mono">${b.kind === 'add' ? '+' : b.kind === 'sub' ? '−' : ''}${fmt(b.value, unit)}</span></li>`)}</ol>`;
}

function Bars({ items, unit = '' }) {
  const max = Math.max(...items.map((i) => Math.abs(i.value))) || 1;
  return html`<ol class="plain bridge bars">${items.map((b, n) => html`<li class=${b.value < 0 ? 'sub' : 'total'} style=${`--i:${n}`}>
    <span class="bl">${inline(b.label)}</span>
    <span class="bt" aria-hidden="true"><i style=${`left:0;width:${Math.max(0.8, (Math.abs(b.value) / max) * 100)}%`}></i></span>
    <span class="bv mono">${fmt(b.value, unit)}</span></li>`)}</ol>`;
}

const Compare = ({ left, right }) => html`<div class="compare">${[left, right].map((s) => html`<div>
  <h4>${inline(s?.title)}</h4><ul>${(s?.items || []).map((i) => html`<li>${inline(i)}</li>`)}</ul></div>`)}</div>`;

export const Timeline = ({ events = [] }) => html`<ol class="plain tl">${events.map((e) => html`<li>
  <span class="mono">${e.year}</span><span>${inline(e.text)}</span></li>`)}</ol>`;

/** A financial statement whose rows open to say what they hold and what moves them. */
const Statement = ({ rows = [] }) => html`<ol class="plain stmtrows">${rows.map(([label, value, note, kind]) => html`<li class=${kind || ''}>${note
  ? html`<details><summary><span>${inline(label)}</span><span class="mono">${value}</span></summary><p>${inline(note)}</p></details>`
  : html`<div class="srow"><span>${inline(label)}</span><span class="mono">${value}</span></div>`}</li>`)}</ol>`;

export function Visual({ visual, ...rest }) {
  const v = visual || rest;
  if (!v?.type) return null;
  const body = {
    table: () => html`<${FigTable} ...${v} />`,
    bridge: () => html`<${Bridge} ...${v} />`,
    bars: () => html`<${Bars} ...${v} />`,
    flow: () => html`<ol class="plain flow">${(v.steps || []).map((s) => html`<li>${inline(s)}</li>`)}</ol>`,
    formula: () => html`<p class="formula">${inline(v.text)}</p>`,
    compare: () => html`<${Compare} ...${v} />`,
    tvm: () => html`<${TvmScreen} set=${v} />`,
    statement: () => html`<${Statement} ...${v} />`,
    timeline: () => html`<${Timeline} ...${v} />`,
  }[v.type];
  return body ? html`<figure class="visual">${v.title && html`<figcaption>${v.title}</figcaption>`}${body()}</figure>` : null;
}
