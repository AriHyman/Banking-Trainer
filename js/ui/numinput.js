// Number entry with a sign key, because phone keypads have no minus.
import { html } from '../vendor/preact.js';

export const PREFIX = { $: '$', $M: '$' };
export const SUFFIX = { $M: 'M', '%': '%', x: 'x', shares: 'shares', 'M shares': 'M shares', years: 'years', bps: 'bps' };
const nf = (n) => { const a = Math.abs(n); return a.toLocaleString('en-US', { maximumFractionDigits: a >= 1000 ? 0 : a >= 100 ? 1 : 2 }); };

/** 40, "$M" -> "$40M"; -12.5, "%" -> "−12.5%" */
export function fmt(n, unit = '', sign = false) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return 'n/a';
  n = Number(n);
  const s = n < 0 ? '−' : sign && n > 0 ? '+' : '';
  const suf = SUFFIX[unit] || '';
  return `${s}${PREFIX[unit] || ''}${nf(n)}${suf.length > 1 && suf !== 'M shares' ? ' ' : ''}${suf}`;
}
export const flipSign = (v) => {
  const s = String(v ?? '').trim();
  return /^[-−]/.test(s) ? s.replace(/^[-−]\s*/, '') : `-${s}`;
};

export function NumInput({ id, value, onInput, unit = '', label, disabled, big, describedby, onEnter, tone = '' }) {
  return html`<div class=${`numinput ${big ? 'big' : ''} ${tone}`}>
    <button type="button" class="sign" disabled=${disabled} aria-label=${`Change the sign${label ? ` of ${label}` : ''}`}
      onClick=${() => onInput(flipSign(value))}>+/−</button>
    ${PREFIX[unit] && html`<span class="affix" aria-hidden="true">${PREFIX[unit]}</span>`}
    <input id=${id} type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label=${label ? `${label}${unit ? `, in ${unit}` : ''}` : null}
      aria-describedby=${describedby} value=${value ?? ''} disabled=${disabled} placeholder="0" size="6"
      onInput=${(e) => onInput(e.currentTarget.value)}
      onKeyDown=${(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); e.stopPropagation(); onEnter(e); } }} />
    ${SUFFIX[unit] && html`<span class="affix" aria-hidden="true">${SUFFIX[unit]}</span>`}
  </div>`;
}
