// Hosts for labs and games. Both lists live in their own index modules.
import { html } from '../vendor/preact.js';
import { Await, ErrorCard, Loading, NotFound, PageHead, useLoad } from './bits.js';
import { unitStyle } from './units.js';

const KIND = {
  labs: { load: async () => (await import('../labs/index.js')).LABS, title: 'Labs', lead: 'Working models with the lid off. Move one input, say what you expect to happen, then look.', back: 'Labs', one: 'lab' },
  games: { load: async () => (await import('../games/index.js')).GAMES, title: 'Games', lead: 'Two rooms where a good model and a cool head both matter.', back: 'Games', one: 'game' },
};
export function PlayScreen({ kind, id }) {
  const k = KIND[kind], load = useLoad(k.load, [kind]);
  return html`<${Await} load=${load} what=${`the ${kind}`}>${(all) => {
    if (id) return all[id] ? html`<${One} key=${id} id=${id} item=${all[id]} kind=${kind} />` : html`<${NotFound} what=${k.one} />`;
    return html`<div class="wrap page"><${PageHead} title=${k.title}>${k.lead}<//><ul class="plain grid two">${Object.entries(all).map(([key, x]) => html`<li><a class="card labcard" style=${unitStyle(x.unit)} href=${`#/${kind}/${key}`}><span class="swatch" aria-hidden="true"></span><h2 class="h3">${x.title}</h2><p class="muted">${x.blurb}</p></a></li>`)}</ul></div>`;
  }}<//>`;
}
function One({ id, item, kind }) {
  const load = useLoad(() => item.load(), [id]), C = load.data?.default || load.data;
  return html`<div class="wrap page" style=${unitStyle(item.unit)}><${PageHead} title=${item.title} back=${[`#/${kind}`, KIND[kind].back]}>${item.blurb}<//>
    ${load.status === 'loading' ? html`<${Loading} what=${`the ${KIND[kind].one}`} />` : load.status === 'error' ? html`<${ErrorCard} what=${item.title} retry=${load.retry} />` : html`<div class="labhost"><${C} compact=${false} /></div>`}</div>`;
}
