// The spreadsheet grid. Cells live with the caller; this draws them and edits one at a time through a formula bar,
// which works the same with a keyboard and with a thumb: while a formula is open, tapping a cell drops in its address.
import { html, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { addr, calc, colName, refsIn, show } from '../core/sheet.js';

const KEYS = ['=', '+', '-', '*', '/', '^', '(', ')', '%', '$', ':', ',', 'SUM('];
const wantsRef = (s, at) => /^=/.test(s) && /[=+\-*/^(,:<>]\s*$/.test(s.slice(0, at));

/**
 * @param rows, cols  size; @param cells {A1:raw}; @param onSet (ref, raw) => void
 * @param fmt (ref) => format; @param locked (ref) => boolean; @param target Set of refs to point at; @param sel, onSel selected ref
 */
export function Sheet({ rows, cols, cells, onSet, fmt = () => null, locked = () => false, target, wide = 1, sel, onSel, after }) {
  const [own, setOwn] = useState('A1');
  const at = sel ?? own, pick = onSel || setOwn;
  const [draft, setDraft] = useState(null); // null = not editing
  const input = useRef(null), caret = useRef(null);
  const get = useMemo(() => calc(cells), [cells]);
  const fm = (ref) => fmt(ref) || (/%\s*$/.test(cells[ref] ?? '') ? 'pct' : null);
  const text = draft ?? cells[at] ?? '', shut = locked(at);
  const used = new Set(refsIn(text));
  useEffect(() => { setDraft(null); }, [at]);
  useLayoutEffect(() => { if (caret.current !== null && input.current) { input.current.setSelectionRange(caret.current, caret.current); caret.current = null; } }, [draft]);

  const commit = () => { if (draft !== null && !shut) { if (draft !== (cells[at] ?? '')) onSet(at, draft.trim()); setDraft(null); } };
  const insert = (s) => {
    if (shut) return;
    const el = input.current, live = document.activeElement === el, from = live ? el.selectionStart : text.length, to = live ? el.selectionEnd : text.length;
    caret.current = from + s.length; setDraft(text.slice(0, from) + s + text.slice(to)); el.focus({ preventScroll: true });
  };
  const move = (dc, dr) => { const m = /([A-Z]+)(\d+)/.exec(at); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; const nc = c - 1 + dc, nr = +m[2] + dr; if (nc >= 0 && nc < cols && nr >= 1 && nr <= rows) pick(addr(nc, nr)); };
  const tap = (ref) => {
    const pos = document.activeElement === input.current ? input.current.selectionStart : text.length;
    if (draft !== null && ref !== at && wantsRef(text, pos)) return insert(ref);
    commit(); pick(ref); if (matchMedia('(pointer: fine)').matches) requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  };
  const key = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commit(); if (!after) move(0, e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape' && draft !== null) { e.preventDefault(); e.stopPropagation(); setDraft(null); }
    else if (draft === null && /^Arrow/.test(e.key)) { e.preventDefault(); move(...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]); }
  };
  const shown = get(at);
  return html`<div class="sheet"><div class="fbar"><span class="cellname mono" aria-hidden="true">${at}</span>
      <input ref=${input} type="text" class="mono" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" readonly=${shut}
        aria-label=${`Cell ${at}${shut ? ', given' : ''}. Formula or value`} value=${text} placeholder=${shut ? '' : 'Type a number or = to start a formula'} onInput=${(e) => setDraft(e.currentTarget.value)} onKeyDown=${key} />
      <button type="button" class="btn primary enter" disabled=${draft === null} onClick=${commit}>Enter</button></div>
    ${!shut && html`<div class="fkeys" role="group" aria-label="Formula keys">${KEYS.map((k) => html`<button type="button" class="mono" onPointerDown=${(e) => e.preventDefault()} onClick=${() => insert(k)}>${k === '*' ? '×' : k === '/' ? '÷' : k === '-' ? '−' : k.replace('(', k.length > 1 ? '' : '(')}</button>`)}</div>`}
    <p class="sr" aria-live="polite">${`${at}: ${show(shown, fm(at))}`}</p>
    <div class="gridbox" tabindex="-1"><table><thead><tr><th></th>${Array.from({ length: cols }, (_, c) => html`<th scope="col" class=${c < wide ? 'w' : ''}>${colName(c)}</th>`)}</tr></thead>
      <tbody>${Array.from({ length: rows }, (_, r) => html`<tr><th scope="row">${r + 1}</th>${Array.from({ length: cols }, (_, c) => {
        const ref = addr(c, r + 1), v = get(ref), num = typeof v === 'number', bad = v?.error;
        return html`<td class=${`${ref === at ? 'at' : ''} ${target?.has(ref) ? 'c-target' : ''} ${used.has(ref) ? 'c-used' : ''} ${locked(ref) ? 'c-given' : ''} ${num ? 'num' : ''} ${bad ? 'err' : ''}`}>
          <button type="button" tabindex="-1" onPointerDown=${(e) => e.preventDefault()} onClick=${() => tap(ref)} aria-label=${`${ref} ${show(v, fm(ref))}`}>${show(v, fm(ref))}</button></td>`;
      })}</tr>`)}</tbody></table></div></div>`;
}
