// Small pieces every screen uses: loading and error states, page heads, filters.
import { html, useCallback, useEffect, useState } from '../vendor/preact.js';
import { Icon } from './icons.js';

/** Run a loader; gives { status: loading|error|ready, data, error, retry }. */
export function useLoad(fn, deps = []) {
  const [st, set] = useState({ status: 'loading' });
  const [n, bump] = useState(0);
  useEffect(() => {
    let live = true;
    set({ status: 'loading' });
    Promise.resolve().then(fn).then(
      (data) => live && set(data == null ? { status: 'error', error: new Error('Nothing there') } : { status: 'ready', data }),
      (error) => { if (live) { console.warn('[load]', error?.message || error); set({ status: 'error', error }); } });
    return () => { live = false; };
  }, [...deps, n]);
  return { ...st, retry: useCallback(() => bump((x) => x + 1), []) };
}

export const Loading = ({ what = 'content' }) => html`<div class="card loading" role="status"><span class="pulse" aria-hidden="true"></span> Loading ${what}</div>`;

export const ErrorCard = ({ what = 'This page', retry, children }) => html`<div class="card notyet" role="alert">
  <h2>${what} could not be loaded</h2>
  <p>${children || 'Check your connection and try again. Your progress is safe in this browser.'}</p>
  <div class="row">${retry && html`<button type="button" class="btn primary" onClick=${retry}>Try again</button>`}<a class="btn" href="#/">Back to the trail</a></div></div>`;

export const NotFound = ({ what = 'page' }) => html`<div class="wrap page"><div class="card notyet"><h1 class="h2">There is no ${what} here</h1>
  <p>The link may be old, or it may not be published yet.</p><a class="btn primary" href="#/">Back to the trail</a></div></div>`;

/** Wrap a load state: shows loading and error, then calls children(data). */
export const Await = ({ load, what, children }) => load.status === 'loading' ? html`<div class="wrap page"><${Loading} what=${what} /></div>`
  : load.status === 'error' ? html`<div class="wrap page"><${ErrorCard} what=${what ? what[0].toUpperCase() + what.slice(1) : undefined} retry=${load.retry} /></div>`
  : (Array.isArray(children) ? children[0] : children)(load.data);

export const PageHead = ({ title, children, over, back }) => html`<header class="pagehead">
  ${back && html`<a class="back" href=${back[0]}><${Icon} name="left" size=${18} />${back[1]}</a>`}
  ${over && html`<p class="over">${over}</p>`}<h1 tabindex="-1">${title}</h1>${children && html`<p class="lede">${children}</p>`}</header>`;

/** One-of-many filter. options: [[value, label, color?]] */
export const Pick = ({ label, options, value, onPick }) => html`<div class="pickgroup"><span class="label" id=${`pk-${label.replace(/\W/g, '')}`}>${label}</span>
  <div class="row chips" role="group" aria-labelledby=${`pk-${label.replace(/\W/g, '')}`}>${options.map(([v, l, c]) => html`<button type="button" class="chip" aria-pressed=${value === v ? 'true' : 'false'} onClick=${() => onPick(v)}>
    ${c && html`<span class="dot" style=${`--unit:${c}`}></span>`}${l}</button>`)}</div></div>`;

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const today = () => new Date().toISOString().slice(0, 10);
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const Sources = ({ sources }) => sources?.length ? html`<div class="sources"><h3>Sources</h3><ul class="plain">${sources.map((s) => html`<li><a href=${s.url} target="_blank" rel="noopener noreferrer">${s.title}<span class="sr"> (opens in a new tab)</span></a></li>`)}</ul></div>` : null;
