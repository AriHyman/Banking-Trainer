// Mini-markdown: **bold**, *italic*, `formula`, blank line = paragraph, "- " = list.
import { html } from '../vendor/preact.js';

const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;

export function inline(text) {
  return String(text ?? '').split(TOKEN).map((s) => {
    if (s.length > 4 && s.startsWith('**') && s.endsWith('**')) return html`<strong>${s.slice(2, -2)}</strong>`;
    if (s.length > 2 && s.startsWith('`') && s.endsWith('`')) return html`<code>${s.slice(1, -1)}</code>`;
    if (s.length > 2 && s.startsWith('*') && s.endsWith('*')) return html`<em>${s.slice(1, -1)}</em>`;
    return s;
  });
}

export function Text({ children, text, class: cls = '' }) {
  const src = String(text ?? (Array.isArray(children) ? children.join('') : children) ?? '');
  const blocks = [];
  for (const para of src.replace(/\r/g, '').split(/\n\s*\n/)) {
    let list = null, lines = [];
    const flush = () => { if (lines.length) { blocks.push(html`<p>${inline(lines.join(' '))}</p>`); lines = []; } };
    for (const line of para.split('\n')) {
      if (/^\s*- /.test(line)) {
        flush();
        if (!list) { list = []; blocks.push(list); }
        list.push(line.replace(/^\s*- /, ''));
      } else if (line.trim()) { list = null; lines.push(line.trim()); }
    }
    flush();
  }
  return html`<div class=${`text ${cls}`}>
    ${blocks.map((b) => (Array.isArray(b) ? html`<ul>${b.map((i) => html`<li>${inline(i)}</li>`)}</ul>` : b))}
  </div>`;
}
