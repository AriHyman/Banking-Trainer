// Lab registry. Each lab loads on demand; load() also waits for the shared stylesheet.
import { styles } from './kit.js';
const get = f => async () => { const [m] = await Promise.all([f(), styles()]); return m.default; };
export const LABS = {
  'time-value': { title: 'Money over time', unit: 'core', blurb: 'Set a price, a stream of cash and a discount rate. Watch NPV cross zero at the IRR.', load: get(() => import('./time-value.js')) },
  'three-statement': { title: 'Three statement ripple', unit: 'accounting', blurb: 'Pick an event, call what moves, then follow it through all three statements until they balance.', load: get(() => import('./three-statement.js')) },
  'ev-bridge': { title: 'Equity to enterprise value', unit: 'ev', blurb: 'Build the bridge line by line, then run events and see which value moves.', load: get(() => import('./ev-bridge.js')) },
  dcf: { title: 'DCF workbench', unit: 'dcf', blurb: 'Change the forecast and discount rate, and see how much of the answer is terminal value.', load: get(() => import('./dcf.js')) },
  'football-field': { title: 'Football field', unit: 'valuation', blurb: 'Line up five valuation methods and pick an offer you could defend to a board.', load: get(() => import('./football-field.js')) },
  accretion: { title: 'Accretion and dilution', unit: 'merger', blurb: 'Mix cash, debt and stock. Compare what the seller earns with what the money costs.', load: get(() => import('./accretion.js')) },
  lbo: { title: 'LBO returns', unit: 'lbo', blurb: 'Set price, debt and growth. See where the return came from and what breaks it.', load: get(() => import('./lbo.js')) },
  bond: { title: 'Bond price and yield', unit: 'markets', blurb: 'Bend the price curve with coupon and maturity, then see where duration goes wrong.', load: get(() => import('./bond.js')) },
};
