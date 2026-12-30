// The spreadsheet grid. Cells live with the caller; this draws them and edits one at a time through a formula bar,
// which works the same with a keyboard and with a thumb: while a formula is open, tapping a cell drops in its address.
import { html, useLayoutEffect, useMemo, useRef, useState } from '../vendor/preact.js';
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
  const [edit, setEdit] = useState(null); // {at, text}; belongs to one cell, so moving away drops it
  const draft = edit?.at === at ? edit.text : null, setDraft = (text) => setEdit(text === null ? null : { at, text });
  const input = useRef(null), box = useRef(null), caret = useRef(null);
  const get = useMemo(() => calc(cells), [cells]);
  const fm = (ref) => fmt(ref) || (/%\s*$/.test(cells[ref] ?? '') ? 'pct' : null);
  const text = draft ?? cells[at] ?? '', shut = locked(at);
  const used = new Set(refsIn(text));
  useLayoutEffect(() => { if (caret.current !== null && input.current) { input.current.setSelectionRange(caret.current, caret.current); caret.current = null; } }, [draft]);

  useLayoutEffect(() => { // keep the selected cell in view inside the grid, clear of the sticky row and column heads
    const b = box.current, td = b?.querySelector('td.c-at'); if (!td) return;
    const x = td.offsetLeft, y = td.offsetTop, w = td.offsetWidth, h = td.offsetHeight, left = 30, top = 30;
    if (x < b.scrollLeft + left || x + w > b.scrollLeft + b.clientWidth) b.scrollLeft = Math.max(0, x + w - b.clientWidth + 12);
    if (y < b.scrollTop + top || y + h > b.scrollTop + b.clientHeight) b.scrollTop = Math.max(0, y - b.clientHeight / 2);
  }, [at]);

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
    <div class="gridbox" tabindex="-1" ref=${box}><table><thead><tr><th></th>${Array.from({ length: cols }, (_, c) => html`<th scope="col" class=${c < wide ? 'w' : ''}>${colName(c)}</th>`)}</tr></thead>
      <tbody>${Array.from({ length: rows }, (_, r) => html`<tr><th scope="row">${r + 1}</th>${Array.from({ length: cols }, (_, c) => {
        const ref = addr(c, r + 1), v = get(ref), num = typeof v === 'number', bad = v?.error;
        return html`<td class=${`${ref === at ? 'c-at' : ''} ${target?.has(ref) ? 'c-target' : ''} ${used.has(ref) ? 'c-used' : ''} ${locked(ref) ? 'c-given' : ''} ${num && !/^=/.test(cells[ref] ?? '') ? 'c-input' : ''} ${num ? 'c-num' : ''} ${bad ? 'c-err' : ''}`}>
          <button type="button" tabindex="-1" onPointerDown=${(e) => e.preventDefault()} onClick=${() => tap(ref)} aria-label=${`${ref} ${show(v, fm(ref))}`}>${show(v, fm(ref))}</button></td>`;
      })}</tr>`)}</tbody></table></div></div>`;
}
