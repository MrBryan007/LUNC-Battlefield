/* Unit test for js/markets/markets-core.js — DataTruth enforcement & defensive parsing */
'use strict';
const assert = require('assert');
global.window = global;
require('../js/markets/markets-core.js');

const M = global.LUNCBattle.markets;
assert.ok(M, 'LUNCBattle.markets exported');

const now = 1767200000000;
// 1. Fresh CoinGecko observation -> LIVE
const cgFresh = M._parseCoinGecko({
  'terra-luna': { usd: 0.000042, usd_24h_change: 3.2, last_updated_at: Math.floor((now - 30000) / 1000) },
  'bitcoin': { usd: 96500, usd_24h_change: -1.1, last_updated_at: Math.floor((now - 60000) / 1000) }
}, now);
assert.strictEqual(cgFresh.LUNC.truth, 'LIVE');
assert.strictEqual(cgFresh.BTC.truth, 'LIVE');
assert.strictEqual(cgFresh.LUNC.source, 'CoinGecko');

// 2. Stale CoinGecko observation (> 180 s) -> PARTIAL (cache never upgrades to LIVE)
const cgStale = M._parseCoinGecko({
  'terra-luna': { usd: 0.000042, usd_24h_change: 3.2, last_updated_at: Math.floor((now - 600000) / 1000) }
}, now);
assert.strictEqual(cgStale.LUNC.truth, 'PARTIAL');

// 3. Malformed / zero / NaN values rejected (never fabricated)
const cgBad = M._parseCoinGecko({
  'terra-luna': { usd: 0 },
  'bitcoin': { usd: NaN },
  'ethereum': null
}, now);
assert.strictEqual(Object.keys(cgBad).length, 0);

// 4. Frankfurter ECB daily forex -> ALWAYS PARTIAL, never LIVE
const fx = M._parseFrankfurter({ date: '2026-12-30', rates: { USD: 1.08, GBP: 0.85, JPY: 162.0 } }, now);
assert.strictEqual(fx.EURUSD.truth, 'PARTIAL');
assert.strictEqual(fx.GBPUSD.truth, 'PARTIAL');
assert.strictEqual(fx.USDJPY.truth, 'PARTIAL');
assert.ok(Math.abs(fx.EURUSD.price - 1.08) < 1e-6);
assert.ok(Math.abs(fx.USDJPY.price - 150.0) < 1e-6);

// 5. Initial assets default to UNAVAILABLE with null price
const luncInit = M.getAsset('LUNC');
assert.strictEqual(luncInit.truth, 'UNAVAILABLE');
assert.strictEqual(luncInit.price, null);
assert.strictEqual(luncInit.pinned, true);

console.log('PASS  markets-layer DataTruth & defensive parsing');
