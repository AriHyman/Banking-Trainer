// Loads the JSON content. Every path is relative to this module, so the site works under any sub-path.
// Each loader is cached; a failed load is not, so a retry can succeed.

export const UNIT_ORDER = ['core', 'accounting', 'ev', 'evadvanced', 'valuation', 'dcf', 'merger', 'lbo', 'markets', 'pitch', 'sellside', 'levfin'];
export const UNIT_COLORS = { core: '#4f7cac', accounting: '#3d8b6e', ev: '#c0793a', evadvanced: '#a9574f', valuation: '#8264a8', dcf: '#2f8f9d', merger: '#b5527a', lbo: '#7a7f35', markets: '#5661b3', sellside: '#4d6f94', levfin: '#8a6a3b', pitch: '#b06a2c' };

const cache = new Map();
async function readJson(path) {
  const url = new URL(`../../content/${path}`, import.meta.url);
  if (url.protocol === 'file:') { // node (tests); browsers never load modules from file:
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(url, 'utf8'));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json();
}
function cached(key, load) {
  if (!cache.has(key)) cache.set(key, load().catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key);
}
const json = (path) => cached(path, () => readJson(path));

/** All units in teaching order. One broken unit is skipped with a warning rather than taking the app down. */
export const loadUnits = () => cached('units', async () => {
  const got = await Promise.allSettled(UNIT_ORDER.map((id) => json(`units/${id}.json`)));
  got.forEach((r, i) => r.status === 'rejected' && console.warn(`Unit "${UNIT_ORDER[i]}" did not load:`, r.reason?.message));
  const units = got.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!units.length) throw new Error('No lessons could be loaded. Check your connection and try again.');
  if (units.length < UNIT_ORDER.length) queueMicrotask(() => cache.delete('units')); // let a later visit retry the missing ones
  return units;
});
export const loadDeals = () => json('deals.json');
export const loadTimeline = () => json('timeline.json');
export const loadSims = () => json('sims/index.json');
export const loadBuilds = () => json('builds/index.json');
export const loadBuild = (id) => (/^[a-z0-9-]+$/i.test(id) ? json(`builds/${id}.json`) : Promise.reject(new Error('Unknown model')));
export const loadSim = (id) => (/^[a-z0-9-]+$/i.test(id) ? json(`sims/${id}.json`) : Promise.reject(new Error('Unknown simulation')));
