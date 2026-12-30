import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { AHLogo } from './icons.js';

const NAV = [['', 'Trail'], ['career', 'Career'], ['build', 'Build'], ['recite', 'Recite'], ['interview', 'Interview'], ['drill', 'Drills'], ['deals', 'Deals'], ['sims', 'Simulations'], ['labs', 'Labs'], ['games', 'Games'], ['tools', 'Tools'], ['reference', 'Reference'], ['progress', 'Progress']];
const OWNER = { lesson: '', unit: '', checkpoint: '', review: '' };

export function Header({ route }) {
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  useEffect(() => setOpen(false), [route.key]);
  useEffect(() => { if (!open) return; const k = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open]);
  const here = OWNER[route.name] ?? route.name;
  const links = NAV.map(([p, l]) => html`<a href=${`#/${p}`} aria-current=${here === p ? 'page' : null}>${l}</a>`);
  return html`<header class="site"><div class="bar1">
    <div class="brand"><a href="https://aribhyman.com" class="ah" aria-label="Ari Hyman, main site"><${AHLogo} size=${28} /><span>Ari Hyman</span></a><span class="slash" aria-hidden="true"></span><a href="#/" class="app">Banking Trainer</a></div>
    <nav class="wide" aria-label="Sections">${links}</nav>
    <button type="button" ref=${btn} class=${`burger ${open ? 'open' : ''}`} aria-expanded=${open ? 'true' : 'false'} aria-controls="menu" aria-label=${open ? 'Close menu' : 'Open menu'} onClick=${() => setOpen(!open)}><i></i><i></i><i></i></button></div>
    ${open && html`<nav id="menu" class="menu" aria-label="Sections">${links}</nav>`}</header>`;
}

export const Footer = () => html`<footer class="site"><div class="wrap"><p>Educational only, not investment advice. Progress is stored in this browser.</p>
  <p><a href="https://aribhyman.com/disclosures">Disclosures</a> <a href="https://aribhyman.com">aribhyman.com</a> <a href="https://github.com/AriHyman/Banking-Trainer">Source</a></p></div></footer>`;
