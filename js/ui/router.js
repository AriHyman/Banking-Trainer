// Hash routes: #/lesson/core-1?x=y -> { name:'lesson', arg:'core-1', query:{x:'y'} }
import { useEffect, useState } from '../vendor/preact.js';

const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export function parseRoute(hash) {
  const [path, qs = ''] = hash.replace(/^#\/?/, '').split('?');
  const [name = '', ...rest] = path.split('/');
  return { name, arg: safeDecode(rest.join('/')) || null, query: Object.fromEntries(new URLSearchParams(qs)), key: hash };
}
export function useRoute() {
  const [route, set] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const on = () => set((r) => (r.key === location.hash ? r : parseRoute(location.hash)));
    addEventListener('hashchange', on);
    on(); // the address may have changed before this ran
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}
export const go = (path) => { location.hash = path.replace(/^#/, ''); };
/** Change the address without adding a history entry (filters, tabs). */
export const replace = (path) => {
  history.replaceState(null, '', path);
  dispatchEvent(new HashChangeEvent('hashchange'));
};
