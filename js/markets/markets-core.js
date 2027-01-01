/* LUNC Battlefield v12.0.98 MARKETS LAYER — isolated multi-market data layer + compact ticker (?markets=0, ?marketticker=1)
 * Locked core: NEVER writes to price-territory.js, market.js, army sizes, or getFrontlineX().
 * DataTruth rules (non-negotiable):
 *   - LIVE: fresh provider observation (< 180 s) from a live feed (CoinGecko / DefiLlama crypto).
 *   - PARTIAL: cached/stale data or daily reference data (Frankfurter / ECB forex). Cache never upgrades a label.
 *   - UNAVAILABLE: no usable data -> shows "—" and reason, never fabricates a value.
 * Kill switch: ?markets=0  |  Open ticker by default: ?marketticker=1
 * API: LUNCBattle.markets = { getState(), getAssets(), getAsset(id), refresh(), setEnabled(bool), toggleTicker(bool), _parseCoinGecko, _parseFrankfurter }
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var params; try { params = new URLSearchParams(global.location ? global.location.search : ''); } catch (_) { params = null; }
  var enabled = !(params && params.get('markets') === '0');
  var tickerOpen = !!(params && params.get('marketticker') === '1');
  var uiHiddenByFlag = !!(params && params.get('ui') === '0');

  var FRESH_MS = 180000; // 3 min freshness window for LIVE crypto
  var POLL_MS = 60000;   // 60 s polite poll for CoinGecko free tier

  var CRYPTO_IDS = [
    { id: 'LUNC', cg: 'terra-luna', llama: 'coingecko:terra-luna', label: 'LUNC', pinned: true, decimals: 6 },
    { id: 'BTC',  cg: 'bitcoin',    llama: 'coingecko:bitcoin',    label: 'BTC',  pinned: false, decimals: 0 },
    { id: 'ETH',  cg: 'ethereum',   llama: 'coingecko:ethereum',   label: 'ETH',  pinned: false, decimals: 0 },
    { id: 'SOL',  cg: 'solana',     llama: 'coingecko:solana',     label: 'SOL',  pinned: false, decimals: 2 },
    { id: 'USTC', cg: 'terrausd',   llama: 'coingecko:terrausd',   label: 'USTC', pinned: false, decimals: 4 }
  ];

  var FOREX_PAIRS = [
    { id: 'EURUSD', base: 'EUR', quote: 'USD', label: 'EUR/USD', decimals: 4 },
    { id: 'GBPUSD', base: 'GBP', quote: 'USD', label: 'GBP/USD', decimals: 4 },
    { id: 'USDJPY', base: 'USD', quote: 'JPY', label: 'USD/JPY', decimals: 2 }
  ];

  var assets = {};
  var pollTimer = null;
  var stripEl = null;
  var toggleBtn = null;
  var stats = {
    enabled: enabled,
    tickerOpen: tickerOpen,
    lastCryptoFetch: 0,
    lastForexFetch: 0,
    cryptoSource: 'none',
    forexSource: 'none',
    errors: 0
  };

  function makeEmpty(def, category) {
    return {
      id: def.id,
      label: def.label,
      category: category,
      pinned: !!def.pinned,
      decimals: def.decimals,
      price: null,
      change24h: null,
      truth: 'UNAVAILABLE',
      truthDetail: 'waiting for feed',
      source: '—',
      updatedAt: 0
    };
  }

  CRYPTO_IDS.forEach(function (d) { assets[d.id] = makeEmpty(d, 'crypto'); });
  FOREX_PAIRS.forEach(function (d) { assets[d.id] = makeEmpty(d, 'forex'); });

  function safeFinite(v) {
    return (typeof v === 'number' && isFinite(v)) ? v : null;
  }

  // Pure parser exported for unit testing
  function parseCoinGecko(json, nowMs) {
    var out = {};
    if (!json || typeof json !== 'object') return out;
    var now = nowMs || Date.now();
    CRYPTO_IDS.forEach(function (def) {
      var row = json[def.cg];
      if (!row || typeof row !== 'object') return;
      var px = safeFinite(row.usd);
      if (px === null || px <= 0) return;
      var chg = safeFinite(row.usd_24h_change);
      var ts = safeFinite(row.last_updated_at) ? row.last_updated_at * 1000 : now;
      var age = Math.max(0, now - ts);
      var isLive = age <= FRESH_MS;
      out[def.id] = {
        price: px,
        change24h: chg,
        truth: isLive ? 'LIVE' : 'PARTIAL',
        truthDetail: isLive ? 'CoinGecko' : 'CoinGecko · cached',
        source: 'CoinGecko',
        updatedAt: ts
      };
    });
    return out;
  }

  function parseDefiLlama(json, nowMs) {
    var out = {};
    if (!json || typeof json !== 'object' || !json.coins || typeof json.coins !== 'object') return out;
    var now = nowMs || Date.now();
    CRYPTO_IDS.forEach(function (def) {
      var row = json.coins[def.llama];
      if (!row || typeof row !== 'object') return;
      var px = safeFinite(row.price);
      if (px === null || px <= 0) return;
      var ts = safeFinite(row.timestamp) ? row.timestamp * 1000 : now;
      var age = Math.max(0, now - ts);
      var isLive = age <= FRESH_MS;
      out[def.id] = {
        price: px,
        change24h: null,
        truth: isLive ? 'LIVE' : 'PARTIAL',
        truthDetail: isLive ? 'DefiLlama' : 'DefiLlama · cached',
        source: 'DefiLlama',
        updatedAt: ts
      };
    });
    return out;
  }

  function parseFrankfurter(json, nowMs) {
    var out = {};
    if (!json || typeof json !== 'object' || !json.rates || typeof json.rates !== 'object') return out;
    var r = json.rates;
    var dateStr = typeof json.date === 'string' ? json.date : 'daily';
    var usdPerEur = safeFinite(r.USD);
    var gbpPerEur = safeFinite(r.GBP);
    var jpyPerEur = safeFinite(r.JPY);
    var now = nowMs || Date.now();
    if (usdPerEur && usdPerEur > 0) {
      out.EURUSD = {
        price: usdPerEur,
        change24h: null,
        truth: 'PARTIAL',
        truthDetail: 'ECB daily ' + dateStr,
        source: 'Frankfurter (ECB)',
        updatedAt: now
      };
      if (gbpPerEur && gbpPerEur > 0) {
        out.GBPUSD = {
          price: usdPerEur / gbpPerEur,
          change24h: null,
          truth: 'PARTIAL',
          truthDetail: 'ECB daily ' + dateStr,
          source: 'Frankfurter (ECB)',
          updatedAt: now
        };
      }
      if (jpyPerEur && jpyPerEur > 0) {
        out.USDJPY = {
          price: jpyPerEur / usdPerEur,
          change24h: null,
          truth: 'PARTIAL',
          truthDetail: 'ECB daily ' + dateStr,
          source: 'Frankfurter (ECB)',
          updatedAt: now
        };
      }
    }
    return out;
  }

  function applyUpdates(parsed) {
    Object.keys(parsed).forEach(function (id) {
      if (!assets[id]) return;
      Object.assign(assets[id], parsed[id]);
    });
  }

  function degradeStale(nowMs) {
    var now = nowMs || Date.now();
    CRYPTO_IDS.forEach(function (def) {
      var a = assets[def.id];
      if (a && a.price !== null && a.truth === 'LIVE' && (now - a.updatedAt) > FRESH_MS) {
        a.truth = 'PARTIAL';
        a.truthDetail = a.source + ' · cached';
      }
    });
  }

  var cgBackoffUntil = 0;
  function fetchCrypto() {
    if (!enabled || typeof global.fetch !== 'function') return Promise.resolve();
    var ids = CRYPTO_IDS.map(function (d) { return d.cg; }).join(',');
    var cgUrl = 'https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(ids) + '&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true';
    var cgPromise = (Date.now() < cgBackoffUntil)
      ? Promise.reject(new Error('CG backoff'))
      : global.fetch(cgUrl, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('CG ' + r.status); return r.json(); });
    return cgPromise
      .then(function (j) {
        var parsed = parseCoinGecko(j, Date.now());
        if (Object.keys(parsed).length === 0) throw new Error('CG empty');
        applyUpdates(parsed);
        stats.lastCryptoFetch = Date.now();
        stats.cryptoSource = 'CoinGecko';
        renderTicker();
      })
      .catch(function () {
        if (Date.now() >= cgBackoffUntil) cgBackoffUntil = Date.now() + 600000;
        // Fallback: DefiLlama public coins API
        var llamaKeys = CRYPTO_IDS.map(function (d) { return d.llama; }).join(',');
        var lUrl = 'https://coins.llama.fi/prices/current/' + encodeURIComponent(llamaKeys);
        return global.fetch(lUrl, { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('LL ' + r.status); return r.json(); })
          .then(function (j) {
            var parsed = parseDefiLlama(j, Date.now());
            if (Object.keys(parsed).length > 0) {
              applyUpdates(parsed);
              stats.lastCryptoFetch = Date.now();
              stats.cryptoSource = 'DefiLlama';
            }
            renderTicker();
          })
          .catch(function () {
            stats.errors++;
            degradeStale(Date.now());
            renderTicker();
          });
      });
  }

  function fetchForex() {
    if (!enabled || typeof global.fetch !== 'function') return Promise.resolve();
    var fxUrl = 'https://api.frankfurter.dev/v1/latest?from=EUR&to=USD,GBP,JPY';
    return global.fetch(fxUrl, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('FX ' + r.status); return r.json(); })
      .then(function (j) {
        var parsed = parseFrankfurter(j, Date.now());
        if (Object.keys(parsed).length > 0) {
          applyUpdates(parsed);
          stats.lastForexFetch = Date.now();
          stats.forexSource = 'Frankfurter (ECB)';
        }
        renderTicker();
      })
      .catch(function () {
        stats.errors++;
        renderTicker();
      });
  }

  function fmtPrice(a) {
    if (a.price === null) return '—';
    if (a.category === 'forex') return a.price.toFixed(a.decimals);
    if (a.price >= 1000) return '$' + Math.round(a.price).toLocaleString('en-US');
    return '$' + a.price.toFixed(a.decimals);
  }

  function ensureTickerDom() {
    if (typeof document === 'undefined' || !document.body || uiHiddenByFlag) return;
    if (!document.getElementById('luncMarketsCss')) {
      var st = document.createElement('style');
      st.id = 'luncMarketsCss';
      st.textContent = [
        '#luncMarketsStrip{position:fixed;top:46px;left:50%;transform:translateX(-50%);z-index:420;display:flex;gap:8px;align-items:center;padding:5px 10px;border-radius:10px;background:rgba(10,14,12,0.84);border:1px solid rgba(215,181,109,0.28);backdrop-filter:blur(6px);font:600 11px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;color:#e8e2cf;max-width:94vw;overflow-x:auto;white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,0.45);}',
        'body.hud-hidden #luncMarketsStrip,body.ui-hidden #luncMarketsStrip{display:none !important;}',
        '#luncMarketsStrip.closed{display:none;}',
        '.lm-item{display:inline-flex;align-items:center;gap:5px;padding:2px 7px;border-radius:6px;background:rgba(255,255,255,0.05);}',
        '.lm-item.pinned{border:1px solid rgba(215,181,109,0.65);background:rgba(215,181,109,0.14);}',
        '.lm-sym{color:#d7b56d;font-weight:700;letter-spacing:0.3px;}',
        '.lm-px{color:#f3efe2;font-variant-numeric:tabular-nums;}',
        '.lm-chg.up{color:#7cf0a8;} .lm-chg.dn{color:#ff8a80;}',
        '.lm-badge{font-size:9px;padding:1px 4px;border-radius:4px;text-transform:uppercase;letter-spacing:0.4px;}',
        '.lm-badge.LIVE{background:rgba(76,217,123,0.22);color:#7cf0a8;}',
        '.lm-badge.PARTIAL{background:rgba(215,181,109,0.22);color:#e5c67e;}',
        '.lm-badge.UNAVAILABLE{background:rgba(255,138,128,0.18);color:#ff9e96;}',
        '.lm-attr{font-size:9px;color:#9aa39b;margin-left:4px;}',
        '#luncMarketsBtn{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:421;padding:4px 10px;border-radius:999px;background:rgba(10,14,12,0.78);border:1px solid rgba(215,181,109,0.35);color:#d7b56d;font:700 11px/1 system-ui,-apple-system,Segoe UI,sans-serif;cursor:pointer;letter-spacing:0.4px;}',
      '@media (max-width:760px){#luncMarketsBtn{top:46px;left:10px;transform:none;z-index:419;}#luncMarketsStrip{top:76px;}}',
        'body.hud-hidden #luncMarketsBtn,body.ui-hidden #luncMarketsBtn{display:none !important;}'
      ].join('\n');
      document.head.appendChild(st);
    }
    if (!stripEl) {
      stripEl = document.createElement('div');
      stripEl.id = 'luncMarketsStrip';
      stripEl.setAttribute('role', 'region');
      stripEl.setAttribute('aria-label', 'Multi-market ticker');
      document.body.appendChild(stripEl);
    }
    if (!toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.id = 'luncMarketsBtn';
      toggleBtn.type = 'button';
      toggleBtn.textContent = tickerOpen ? 'Markets ▾' : 'Markets ▸';
      toggleBtn.title = 'Toggle multi-market ticker (CoinGecko crypto + ECB daily forex)';
      toggleBtn.addEventListener('click', function () { toggleTicker(!tickerOpen); });
      document.body.appendChild(toggleBtn);
    }
    stripEl.classList.toggle('closed', !tickerOpen || !enabled);
    toggleBtn.style.display = enabled ? '' : 'none';
  }

  function renderTicker() {
    if (typeof document === 'undefined' || uiHiddenByFlag) return;
    ensureTickerDom();
    if (!stripEl) return;
    stripEl.classList.toggle('closed', !tickerOpen || !enabled);
    if (toggleBtn) toggleBtn.textContent = tickerOpen ? 'Markets ▾' : 'Markets ▸';
    while (stripEl.firstChild) stripEl.removeChild(stripEl.firstChild);

    var order = CRYPTO_IDS.map(function (d) { return d.id; }).concat(FOREX_PAIRS.map(function (d) { return d.id; }));
    order.forEach(function (id) {
      var a = assets[id];
      if (!a) return;
      var item = document.createElement('span');
      item.className = 'lm-item' + (a.pinned ? ' pinned' : '');
      item.title = a.label + ' · ' + a.truth + ' (' + a.truthDetail + ')';

      var sym = document.createElement('span');
      sym.className = 'lm-sym';
      sym.textContent = a.label;
      item.appendChild(sym);

      var px = document.createElement('span');
      px.className = 'lm-px';
      px.textContent = fmtPrice(a);
      item.appendChild(px);

      if (a.change24h !== null) {
        var ch = document.createElement('span');
        ch.className = 'lm-chg ' + (a.change24h >= 0 ? 'up' : 'dn');
        ch.textContent = (a.change24h >= 0 ? '+' : '') + a.change24h.toFixed(1) + '%';
        item.appendChild(ch);
      }

      var b = document.createElement('span');
      b.className = 'lm-badge ' + a.truth;
      b.textContent = a.truth;
      item.appendChild(b);

      stripEl.appendChild(item);
    });

    var attr = document.createElement('span');
    attr.className = 'lm-attr';
    attr.textContent = 'Data: CoinGecko / ECB';
    stripEl.appendChild(attr);
  }

  function toggleTicker(v) {
    tickerOpen = !!v;
    stats.tickerOpen = tickerOpen;
    renderTicker();
  }

  function refresh() {
    if (!enabled) return Promise.resolve();
    return Promise.all([fetchCrypto(), fetchForex()]);
  }

  function boot() {
    if (!enabled) return;
    ensureTickerDom();
    renderTicker();
    refresh();
    if (!pollTimer && typeof global.setInterval === 'function') {
      pollTimer = global.setInterval(fetchCrypto, POLL_MS);
    }
  }

  if (enabled && typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 600); });
    else setTimeout(boot, 600);
  }

  LB.markets = {
    getState: function () { return Object.assign({}, stats); },
    getAssets: function () { return Object.keys(assets).map(function (k) { return Object.assign({}, assets[k]); }); },
    getAsset: function (id) { return assets[id] ? Object.assign({}, assets[id]) : null; },
    refresh: refresh,
    toggleTicker: toggleTicker,
    setEnabled: function (v) {
      enabled = !!v;
      stats.enabled = enabled;
      if (!enabled && pollTimer) { global.clearInterval(pollTimer); pollTimer = null; }
      renderTicker();
      if (enabled) boot();
    },
    _parseCoinGecko: parseCoinGecko,
    _parseDefiLlama: parseDefiLlama,
    _parseFrankfurter: parseFrankfurter
  };
})(typeof window !== 'undefined' ? window : globalThis);
