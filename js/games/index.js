// Game registry. load() waits for the shared lab stylesheet too.
import { styles } from '../labs/kit.js';
const get = f => async () => { const [m] = await Promise.all([f(), styles()]); return m.default; };
export const GAMES = {
  'bidding-war': { title: 'Bidding war', unit: 'lbo', blurb: 'Run a private equity firm through five auctions. Work out your ceiling, read three rivals, and know when to walk away.', load: get(() => import('./bidding-war.js')) },
  bookbuild: { title: 'Build the book', unit: 'markets', blurb: 'Price three IPOs. Read the orders, set the price, choose who gets shares, then watch the first day of trading.', load: get(() => import('./bookbuild.js')) },
};
