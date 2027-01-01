# Multi-market data and predictions — research and design

**Date:** 2026-12-30 (tested around 5:44–5:48 PM PT) · **Status:** research and design only; no game code changed.  
**Base:** v12.0.91, branch `ai/2026-12-30-research-log`.  
**Request:** Bryan wants every kind of market data — crypto, stocks, bonds, futures, forex — plus predictions.

## Summary

- Every asset class can appear in the game for $0, but not every asset class can be real-time, and not every free feed may be shown on a public site.
- Crypto, forex, official interest rates and prediction events can be read directly by the browser with no key and no proxy.
- The full daily US Treasury yield curve and daily oil prices need one optional free relay or a scheduled static snapshot.
- Free real-time stocks, major stock indices and traditional commodity futures (oil, grains, index futures) are **not** available for unrestricted public display. Free stock APIs restrict use to personal use. Use an official TradingView embed for viewing, or keep those feeds in a private local mode.
- LUNC remains the main war. All added markets are optional side theaters on the open-field battlefield. Nothing in this design builds a city.

## Test method and truth labels

Each REST endpoint was requested with `curl -sS -L` and `Origin: https://mrbryan007.github.io`, without credentials unless noted. CORS "Yes" means the response returned `Access-Control-Allow-Origin: *` or echoed that origin. WebSockets were opened with the same Origin header from Node; browsers do not apply CORS to WebSockets, but servers can still reject origins or regions. Results can differ by country and can change. "Fair use" means no numeric limit was found; it does not mean unlimited.

Use only the existing six labels in `js/config.js`, always with a short detail string, source name and observation time:

| Label | Use in this expansion |
| --- | --- |
| **LIVE** | A fresh value from a streaming or frequently polled source, within the freshness limit. |
| **CALCULATED** | Deterministic value derived from other data: percent change, yield spread in basis points, market breadth, prediction result. Also show the weakest input label, e.g. `CALCULATED · from PARTIAL`. |
| **ESTIMATED** | A value that stands in for something else, such as a tokenized-gold price used as a gold estimate. Prefer naming the token itself and showing its own price. |
| **SIMULATED** | Explicit practice or replay only. Never award ranked XP. |
| **PARTIAL** | Delayed, end-of-day, daily or monthly reference data, cached last-known data, closed-market last price, or an incomplete set. Examples: `PARTIAL · delayed 15 min`, `PARTIAL · daily reference 2026-12-30`, `PARTIAL · cached`, `PARTIAL · market closed, last close`. |
| **UNAVAILABLE** | No usable data. Show a dash and the reason. Never substitute a made-up value. |

A cache never upgrades a label. A fresh fetch of an old observation is still old; freshness uses the provider's timestamp when one exists. A closed market's last close is not LIVE.

## 1. Sources

### 1a. Crypto

| Source and tested endpoint | Auth | CORS | Rate limit | Delay / update | Display terms | Truth label |
| --- | --- | --- | --- | --- | --- | --- |
| **Binance public market data**: `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=...&type=MINI`; WS `wss://data-stream.binance.vision/ws/btcusdt@miniTicker`. Both worked; `klines` also worked. Already used by the game. | None | Yes | Weight-based per IP; response carries `x-mbx-used-weight-1m` | Real-time | Binance restricts commercial use of its quotes. Binance Vision historical datasets are CC BY-NC-SA. Keep the game free, with attribution and no ads. | **LIVE** |
| Binance main: `https://api.binance.com/api/v3/ticker/24hr`; futures `https://fapi.binance.com/fapi/v1/premiumIndex` | None | No header on blocked response | — | Both returned **451** (restricted location); main WS did not connect | Regional restrictions | **UNAVAILABLE** here; do not proxy around geographic blocks |
| Binance.US: `https://api.binance.us/api/v3/ticker/24hr?symbol=BTCUSD`; WS `wss://stream.binance.us:9443/ws/btcusd@miniTicker` | None | Yes | Per IP | Real-time | Exchange terms; verify before public release | **LIVE** |
| **CoinGecko**: `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,terra-luna,solana&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true`; `/api/v3/global` | None for keyless; free Demo key optional | Yes | Keyless about 5 calls/min, dynamic (support page says 5–15). Docs do not recommend keyless access for production polling. | Aggregated; cached roughly 30–60 s | Attribution required ("Data provided by CoinGecko"); CoinGecko API terms apply | **LIVE** while timestamp ≤ 2 min; otherwise **PARTIAL** |
| **Coinbase Exchange**: `https://api.exchange.coinbase.com/products/BTC-USD/ticker`, `/candles?granularity=60`; `https://api.coinbase.com/v2/prices/BTC-USD/spot`; WS `wss://ws-feed.exchange.coinbase.com` and `wss://advanced-trade-ws.coinbase.com` | None | Yes for listed endpoints. `api.coinbase.com/api/v3/brokerage/market/products/BTC-USD` returned 200 **without** CORS. | 10 requests/s per IP public, burst 15 | Real-time | **Strict:** Coinbase Market Data Terms (Aug 7, 2026) limit use to personal or research purposes and forbid displaying data or derived works to third parties without written consent. | **LIVE**, private local testing only |
| **Kraken**: `https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD` (also EURUSD, GBPUSD, PAXGUSD); WS `wss://ws.kraken.com/v2` | None | Yes | Per IP; errors can appear in a JSON `error` array with HTTP 200 | Real-time. REST ticker has no trade timestamp. WS connected and sent status; the short test closed before a ticker message. | Public redistribution rights not confirmed; check Kraken terms before making it a public default | **LIVE** for WS; REST needs detail "Kraken snapshot" |
| CoinCap: `https://api.coincap.io/v2/assets`; `https://rest.coincap.io/v3/assets?limit=2`; WS `wss://ws.coincap.io/prices?assets=bitcoin` | **Key now required** | v2 TLS failure; v3 Yes | — | v3 returned 401; WS said API key required | Not evaluated further | **UNAVAILABLE**; skip |
| DefiLlama: `https://coins.llama.fi/prices/current/coingecko:bitcoin,coingecko:ethereum` | None | Yes | Fair use | Aggregated, timestamped | Attribute DefiLlama; review current terms before adding | **LIVE** if fresh |
| OKX `https://www.okx.com/api/v5/market/ticker`; Bybit `https://api.bybit.com/v5/market/tickers` | None | OKX Yes; Bybit 403 country block | — | OKX real-time; its WS notice says port 8443 is retiring in favor of 443 | OKX limits even public data to personal, non-commercial trading use | Skip |
| Fear & Greed: `https://api.alternative.me/fng/?limit=1` | None | Yes | Fair use | Daily | Attribution to Alternative.me | **PARTIAL · daily sentiment** |

LUNC mapping: Coinbase `LUNC-USD` returned 404 and Kraken `LUNCUSD` returned an unknown-pair error. Keep the game's existing LUNC feed for LUNC. CoinGecko ID `terra-luna` returned the LUNC price.

### 1b. Forex

| Source and tested endpoint | Auth | CORS | Rate limit | Delay / update | Display terms | Truth label |
| --- | --- | --- | --- | --- | --- | --- |
| **Frankfurter v2**: `https://api.frankfurter.dev/v2/rates?base=USD&quotes=EUR,JPY,GBP`; pin ECB with `providers=ECB`; history with `from=...&to=...` | None | Yes | No published hard quota; fair use | Reference rates, not ticks. ECB publishes each working day around 16:00 CET (07:00 PT in winter). Default v2 blends many central banks. In testing, v1 returned 2026-12-30 and default v2 returned 2026-12-31. | Open-source service. ECB statistics may be reused free with source citation. Blended data may carry other providers' terms; pinning ECB is clearest. | **PARTIAL · daily reference**; changes between dates **CALCULATED** |
| Frankfurter legacy: `https://api.frankfurter.app/latest?from=USD`, `https://api.frankfurter.dev/v1/latest` | None | Yes | Same | ECB daily | Same. The `.app` host redirects (301); v1 carries a deprecation header pointing to v2. Use v2 directly. | **PARTIAL** |
| ECB direct: `https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?...&format=jsondata`; XML `https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml` | None | Data API **Yes**; XML **No** | Fair use | Working days, as above | Cite "Source: ECB statistics." ECB says rates are informational, not for transactions. | **PARTIAL · daily reference** |
| **ExchangeRate-API open**: `https://open.er-api.com/v6/latest/USD` | None | Yes | Rate-limited; hourly requests are safe; 429 block lasts 20 min | Once per day; response includes next update time | Attribution link required: "Rates By Exchange Rate API". No redistribution. | **PARTIAL · daily** |
| **exchangerate.host** (APILayer): `/latest` redirected to documentation; `/live?base=USD` returned **401** | **Free key required** | 401 response had CORS `*` | Free: 100 requests/month | Free plan: daily | Free plan non-commercial only | **UNAVAILABLE** directly; **PARTIAL** via proxy. Skip |
| Currency API (fawazahmed0): `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json`; mirror `https://latest.currency-api.pages.dev/v1/currencies/usd.json` | None | Yes | No published quota | Daily. jsDelivr `@latest` returned a long cache lifetime (7 days). | Community dataset; check repository license before use | **PARTIAL · daily** |
| Kraken FX pairs: `https://api.kraken.com/0/public/Ticker?pair=EURUSD,GBPUSD`; Binance `EURUSDT` | None | Yes | As crypto | Intraday exchange quotes; few pairs | Exchange terms above. EURUSDT is a stablecoin pair, not interbank EUR/USD. | **LIVE**, named as the exact exchange pair |

### 1c. Stocks and indices

All keyed tests below were unauthenticated. They confirm that a key is required, not the contents of authenticated responses. Any key placed in client-side code would be readable by every visitor.

| Source and tested endpoint | Auth | CORS | Rate limit | Delay / update | Display terms | Truth label |
| --- | --- | --- | --- | --- | --- | --- |
| **Stooq CSV**: `https://stooq.com/q/l/?s=aapl.us&f=sd2t2ohlcv&h&e=csv` and stooq.pl | No key used | No | Unknown | Quote URLs returned **404**; historical CSV returned a JavaScript browser challenge | No clear public display license | **UNAVAILABLE**; skip |
| **Yahoo Finance** unofficial: `https://query1.finance.yahoo.com/v8/finance/chart/AAPL`, `query2.../%5EGSPC` | None | No | Unofficial | Returned **429**. Delay normally varies by exchange. | Yahoo bars automated collection without permission. Do not proxy. | **UNAVAILABLE**; skip |
| **Finnhub**: `https://finnhub.io/api/v1/quote?symbol=AAPL` → 401 | Free key | Yes | 60 calls/min (reported free tier); WS also needs a token | Real-time US quotes on free tier; index coverage can require a paid plan | **Personal use only**; no redistribution of data or derived results without written approval | **LIVE** if timestamp fresh; private mode only |
| **Alpha Vantage**: `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=IBM` → 200 with error body | Free key | Yes | **25 requests/day**; higher limits for verified open-source or educational projects | Free tier end-of-day; real-time and 15-minute delayed US data are premium | Personal, non-commercial unless agreed otherwise | **PARTIAL · previous close** |
| **Twelve Data**: `https://api.twelvedata.com/price?symbol=AAPL` → 401 | Free key | Yes | 8 credits/min, 800/day | Free plan lists real-time US equities, forex and crypto | **Internal use; free plan is internal non-display.** External display needs an add-on. | Do not publish |
| **Financial Modeling Prep**: `https://financialmodelingprep.com/stable/quote?symbol=AAPL` → 401 | Free key | Yes | Basic: 250 calls/day (reported) | End-of-day; reported limited symbol list | Official pricing and terms pages returned 403 during research. Check the plan's display rights before use. | **PARTIAL · previous close** |
| **Polygon.io / Massive**: `https://api.polygon.io/v2/aggs/ticker/AAPL/prev` and `https://api.massive.com/v2/aggs/ticker/AAPL/prev` → 401 | Free key | Yes | Stocks Basic: 5 calls/min | End-of-day, 2 years history | Individual terms forbid sharing or publishing information to anyone else | **PARTIAL · previous close** |
| Alpaca `https://data.alpaca.markets/v2/stocks/AAPL/quotes/latest` → 401; Tiingo → 403 | Free key | Alpaca Yes; Tiingo No | Alpaca Basic 200/min; Tiingo 50/hour | Alpaca free: IEX only | Limited/personal use | Private only |
| Market Data (`marketdata.app`): `https://api.marketdata.app/v1/stocks/quotes/AAPL/` | Worked without a token in one test (HTTP 203) | Yes | Free: 100 credits/day | 24-hour delayed | Free plan does **not** include public display rights | **PARTIAL**; do not publish |
| **TradingView official widgets**: script `https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js` → 200 | None | Script loaded; widget renders itself | Controlled by TradingView | Stock data is delayed. TradingView says exchanges charge for real-time display; its forex and crypto widgets are real-time. | Free official embed. Keep TradingView attribution and branding. Display-only: the game cannot read values out of it. | **PARTIAL · TradingView embed; some data delayed** |
| Nasdaq, Cboe delayed quotes, CNBC | Unofficial | No | — | Nasdaq connection error; Cboe and CNBC **403** | Unofficial scraping | **UNAVAILABLE**; skip |
| SEC EDGAR: `https://data.sec.gov/...` | Requires a declared User-Agent | No | SEC fair access, 10 requests/s | Fundamentals only, not prices | US government data | Not a price source; skip |

### 1d. Bonds and yields

| Source and tested endpoint | Auth | CORS | Rate limit | Delay / update | Display terms | Truth label |
| --- | --- | --- | --- | --- | --- | --- |
| **US Treasury Fiscal Data**: `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?...`; `.../v2/accounting/od/debt_to_penny`; `.../v1/accounting/od/auctions_query` | **None** | **Yes** | Fair use; no key | Average interest rates are **monthly**; debt to the penny is daily; auctions are event-based. Not the daily par yield curve. | US government data; credit US Treasury | **PARTIAL · monthly / daily**, with record date |
| **US Treasury daily par yield curve**: `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve&field_tdr_date_value=202612&page&_format=csv`; XML at `.../pages/xml?data=daily_treasury_yield_curve&...` | None | **No** | Fair use | Each business day; full curve from 1 month to 30 years | US government data | **PARTIAL · daily**; needs relay |
| **New York Fed**: `https://markets.newyorkfed.org/api/rates/all/latest.json`; `/api/rates/secured/sofr/last/1.json` | None | Yes | Fair use | Daily; SOFR usually refers to the previous business day | New York Fed permits use and distribution subject to its conditions; retain source and notices | **PARTIAL · daily** |
| **FRED**: `https://api.stlouisfed.org/fred/series/observations?series_id=DGS10&file_type=json` → 400 without key; CSV `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10` | API needs **free key**; CSV keyless | **No** for both | 120 requests/min | Daily, weekly or monthly by series; usually lagged | Show: "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis." Third-party series, such as S&P 500 or ICE indices, need the owner's permission. | **PARTIAL**; needs relay |
| **ECB yield curve**: `https://data-api.ecb.europa.eu/service/data/YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y?lastNObservations=1&format=jsondata` | None | Yes | Fair use | Daily euro-area government curve | Cite ECB statistics | **PARTIAL · daily** |
| Bank of Canada Valet: `https://www.bankofcanada.ca/valet/observations/BD.CDN.10YR.DQ.YLD/json?recent=1` | None | Yes | Fair use | Daily | Bank of Canada terms; attribution | **PARTIAL · daily** |
| Eurostat: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/irt_lt_mcby_m?...` | None | Yes | Fair use | Monthly long-term rates | EU reuse with attribution | **PARTIAL · monthly** |
| TreasuryDirect: `https://www.treasurydirect.gov/TA_WS/securities/auctioned?format=json&type=Note` | None | No | — | Auction results | US government data | Skip in favor of Fiscal Data |

### 1e. Futures and commodities

| Source and tested endpoint | Auth | CORS | Rate limit | Delay / update | Display terms | Truth label |
| --- | --- | --- | --- | --- | --- | --- |
| **Deribit**: `https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=BTC&kind=future`; `/public/ticker?instrument_name=BTC-PERPETUAL`; WS `wss://www.deribit.com/ws/api/v2` | None | Yes | Fair use; Deribit recommends WebSockets | Real-time crypto dated futures and perpetuals, including funding and open interest | Deribit API usage policy applies; public display license not explicitly confirmed. Attribute and recheck before public release. | **LIVE** · crypto futures only |
| Kraken Futures: `https://futures.kraken.com/derivatives/api/v3/tickers` | None | **No** (empty CORS header) | — | Real-time | Kraken terms | Needs relay; skip |
| Hyperliquid: POST `https://api.hyperliquid.xyz/info` with `{"type":"metaAndAssetCtxs"}` | None | Yes | Weighted | Real-time crypto perpetuals; large response (~72 KB) | Terms not reviewed | **LIVE**; optional fallback |
| **Gold API**: `https://api.gold-api.com/price/XAU`, `/XAG`, `/HG` | None | Yes | Advertised 6 requests/s free; history on premium | Advertised real-time spot metals; timestamps were seconds old | Free as-is service; misuse may end access. Terms do not spell out a broad redistribution license. Attribute Gold API. | **LIVE** if fresh · spot, **not futures** |
| Tokenized gold: Binance `PAXGUSDT`, Kraken `PAXGUSD` | None | Yes | As crypto | Real-time | As the exchange | **LIVE** if named PAXG; **ESTIMATED** if presented as gold |
| **FRED commodity CSV**: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DCOILWTICO` | None for CSV | No | Fair use | Daily spot series, usually lagged | Cite original source (EIA) and FRED | **PARTIAL · daily spot**; needs relay |
| **EIA**: `https://api.eia.gov/v2/petroleum/pri/spt/data?...` | Free key; 403 without key. Public `DEMO_KEY` worked and showed a limit of 10. | Yes | Key limits; DEMO_KEY only for testing | Daily or weekly spot prices, lagged | US government data; credit EIA | **PARTIAL · daily spot**; key belongs in relay |
| **CFTC Commitments of Traders**: `https://publicreporting.cftc.gov/resource/6dca-aqww.json?$limit=1&$order=report_date_as_yyyy_mm_dd%20DESC` | None | Yes | Fair use | Weekly positioning report, not prices | US government data | **PARTIAL · weekly positions** |
| Yahoo futures `GC=F`; CME quotes | Unofficial | No | — | Yahoo **429**; CME connection error | Not licensed for automated reuse | **UNAVAILABLE**; skip |

Other macro context: World Bank `https://api.worldbank.org/v2/...` (CORS yes, mostly annual indicators) and BLS `https://api.bls.gov/publicAPI/v2/timeseries/data/LNS14000000` (CORS yes; unregistered use has a low daily limit, typically 25 queries/day). Both are **PARTIAL** with their period. IMF data mapper returned data without CORS.

### 1f. Prediction markets

| Source and tested endpoint | Auth | CORS | Rate limit | Delay / update | Display terms | Truth label |
| --- | --- | --- | --- | --- | --- | --- |
| **Polymarket Gamma**: `https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=3...`; `/events`; `/public-search?q=...` | None for reads | Yes | 4,000 requests/10 s general; `/markets` 300/10 s; `/events` 500/10 s | List responses cache up to 300 s | Terms forbid scraping and restrict redistribution. Use the official API, attribute Polymarket, keep it non-commercial, and recheck before public release. | **PARTIAL · Polymarket snapshot** for cached lists |
| **Polymarket CLOB**: `https://clob.polymarket.com/midpoint?token_id=...`; WS `wss://ws-subscriptions-clob.polymarket.com/ws/market` | None for public market data; orders need auth | Yes | CLOB general 9,000/10 s; `/midpoint` 1,500/10 s | Real-time order book | Same | **LIVE** |
| **Manifold**: `https://api.manifold.markets/v0/search-markets?term=&sort=liquidity&filter=open&contractType=BINARY&limit=3`; `/v0/markets` | None for reads; `/v0/me` returned 401 | Yes | 500 requests/min per IP | Current play-money probabilities | Non-commercial use and integrations permitted; no commercial AI training on the data. Attribute Manifold. | **LIVE** if fresh |
| **Kalshi**: `https://api.elections.kalshi.com/trade-api/v2/markets?limit=3&status=open`; same path on `https://external-api.kalshi.com` | Docs say public REST market data needs **no authentication**; WS requires authentication | **Both hosts returned 403 with no CORS header** | Unauthenticated requests have separate, unspecified limits | Documented as real-time; not verified here | **Restrictive:** Developer Agreement limits API use to facilitating the member's own trading and forbids sharing data without written authorization. | **UNAVAILABLE** until permission and a relay exist |

Polymarket fields need defensive parsing: `outcomes`, `outcomePrices` and `clobTokenIds` are JSON-encoded strings. One closed market had `active: true` and no `umaResolutionStatus`; another had `outcomePrices: null`. A price near 0.99 is not a final result. Search results can also return closed markets inside an open event.

### 1g. Recommended set

| Market | First choice | Fallback |
| --- | --- | --- |
| Crypto | CoinGecko, with attribution; optional Binance public market-data stream for faster ticks after the license check | DefiLlama; Kraken as a technical fallback |
| Forex | Frankfurter v2 pinned to ECB | ECB Data API; ExchangeRate-API open with attribution |
| Stocks and indices | TradingView official embed for viewing; private local Finnhub or Alpha Vantage for Bryan's own testing | UNAVAILABLE in public game until display permission exists |
| Bonds | New York Fed + ECB yield curve + Treasury Fiscal Data, directly | Treasury daily yield curve through the free relay |
| Futures and commodities | Deribit for crypto futures; Gold API for metals; CFTC for weekly futures positioning | PAXG; EIA/FRED oil through relay; TradingView embed for traditional futures |
| Predictions | Manifold (clear non-commercial terms, play money) and Polymarket | Each other; Kalshi only as an outbound link |

**License gate:** CORS and the absence of a key do not grant display rights. Before enabling any new feed for public visitors, record its terms in a docs note. CoinGecko, ECB/Frankfurter, US government sources and Manifold are the clearest public defaults. This review does not change the existing LUNC feed.

### 1h. Free proxy options and the $0 rule

No proxy is needed for the first slices. Two free options exist later:

1. **Scheduled GitHub Actions snapshot.** A free workflow on a public repository fetches keyless Treasury and FRED CSV data a few times per business day, validates it, and saves a small JSON file for GitHub Pages. Drawbacks: scheduled runs can be late, publishing depends on Pages deployment (the deploy queue was stuck on 2026-12-30), and public-repo schedules are disabled after 60 days without repository activity. Publish only redistributable data; never publish personal-use stock data or secrets.
2. **Cloudflare Workers Free.** 100,000 requests/day, 10 ms CPU per request, 50 subrequests per request, 5 cron triggers. Over the daily limit, requests fail with Error 1027; the Free plan does not charge for that. Requires a free Cloudflare account, which Bryan would need to approve. Fits $0 if no paid plan is added.

Worker design (later, with separate approval):
- Fixed GET routes only, such as `/v1/treasury-curve` and `/v1/oil`. No arbitrary `?url=` parameter, so it cannot become an open relay.
- Allow CORS only for `https://mrbryan007.github.io` and local development. CORS is not authentication.
- Cache daily data for 1–6 hours and add a rate limit.
- Store any free keys as Worker secrets. Never return upstream URLs containing keys.
- Add only the exact Worker origin to `ALLOWED_API_ORIGINS` in `js/config.js`.
- A proxy fixes CORS and hides keys. It does **not** grant redistribution rights or justify bypassing geographic restrictions.

Optional bring-your-own-key mode: Bryan enters his own free stock key for local use. Store it only in that browser, offer a delete button, and never bundle it. Do not show those values to other players.

### 1i. Not feasible for free

- Publicly displaying real-time or delayed US stocks, S&P 500, Nasdaq 100 or Dow quotes as game-readable data under the free API plans reviewed.
- Free, licensed, game-readable real-time CME/CBOT/NYMEX futures for oil, natural gas, agriculture, metals or stock indices. TradingView can display delayed versions inside its own embed.
- Intraday official US Treasury yield curve; official data is daily.
- A global leaderboard with no backend. Local leaderboards are free; a global one needs a server and anti-cheat.
- Kalshi data inside the game without written permission.
- Shipping any secret API key in GitHub Pages JavaScript. Minification does not hide it.

## 2. Game design

### Locked core
- The LUNC war stays the default and main mode. Its frontline, price mapping, token logic and existing feeds are untouched.
- New markets live in a separate module, `js/markets/`, exposed as `LUNCBattle.markets`. It never writes to `price-territory.js`, market math, army sizes or `getFrontlineX()`.
- Open field only. No new city areas. Keep three.js r128, the existing HUD dock, Hide UI, Commander view and the future drone view.

### Where players see markets
1. **Market ticker** (`?marketticker=1`): a compact strip in the existing HUD dock. LUNC is pinned first and highlighted. Clicking an item opens details. Every item shows value, change, source and truth badge. The ticker disappears with Hide UI.
2. **"World War of Markets" map** (`?worldmarkets=1`): a top-down strategic overlay opened from the war room, styled like a drone view over open fields. The center is the **LUNC main front**, surrounded by:
   - **Crypto Highlands** — BTC, ETH, SOL and other large coins.
   - **Currency Plains** — EUR, JPY, GBP, CAD, CNY and other currencies against USD.
   - **Bond Fortress** — SOFR, effective federal funds rate, Treasury rates and euro-area yields.
   - **Commodity Fields** — gold, silver, copper, oil and weekly futures positioning.
   - **Futures Airspace** — crypto futures basis and funding; traditional futures through the embed if enabled.
   - **Equity Front** — stocks and indices, showing either the permitted embed or UNAVAILABLE with an explanation.
   - **Intel Observatory** — prediction-market probabilities.
3. **Side-theater view:** selecting a theater shows a small set of cosmetic signal flags and field markers along the outer edges of the existing field, plus a map panel. Green Bull markers mean rising; red Bear markers mean falling. These do not change combat on the main front.
4. **Commander intel** (`?marketintel=1`): short attributed briefings, for example: "EUR/USD reference rate down 0.3% between Dec 29 and Dec 30 — CALCULATED from ECB daily data." Briefings describe data and are not financial advice.
5. **Optional side missions:** score-only tasks such as visiting three theaters or correctly reading a yield spread. Rewards are cosmetic.

### Direction rules
- Crypto uses 24-hour change; daily series compare the latest two published observations. Always show the comparison window.
- Scale movement as `strength = clamp(change / typicalMove, -1, 1)`, with a fixed `typicalMove` per asset class. Label strength **CALCULATED**.
- Display yields in percent and changes in **basis points**. Rising yield is shown as "yield up", not silently as a bullish bond price. Add a calculated 10-year minus 2-year spread when both exist.
- Name currency pairs explicitly. Convert Frankfurter's USD-based values to familiar quotes (EUR/USD = 1 / EUR per USD) and label the inversion **CALCULATED**.
- Exclude missing instruments from theater averages and mark the aggregate **PARTIAL**. If all are missing, the theater is **UNAVAILABLE** and gray.
- Do not animate values in a way that implies price movement.

## 3. Predictions — game points only

**Play money only.** No deposits, purchases, cash-outs, prizes of monetary value, transfers between players, wallets or trade placement. Real-money wagering on uncertain outcomes can be regulated gambling and can fall under event-contract rules; keeping everything free and non-redeemable avoids that. Show a persistent notice: "Game predictions only. No real money. Not financial advice."

### Player flow
Keep the existing Commander feature **Call the Front** (30-second LUNC prediction, scored only on LIVE prices) unchanged. Add a **Forecast Desk** (`?forecast=1`).

1. Player picks LUNC or another instrument, chooses **Up** or **Down**, and picks a horizon.
   - Crypto: 1 minute, 5 minutes, 15 minutes, 1 hour.
   - Daily forex, bonds and commodities: the next published observation or a named future publication date.
   - Stocks: only if a permitted machine-readable feed exists. The TradingView embed cannot settle predictions.
2. Choose a free confidence stake of **10, 25 or 50 Forecast Points**. Each player receives **200 free Forecast Points per day**; points expire at the daily reset. A no-stake pick earns smaller XP, so a player at zero can still play.
3. On confirmation, lock the entry value, provider, instrument ID, entry time and deadline. Show the deadline in local time.
4. For external events, show Manifold and Polymarket questions with attribution and an information link. The player can make a separate in-game yes/no forecast using Forecast Points. External platforms are read-only: no orders, no wallet connection and no submissions to Manifold.
5. Rewards are **XP, ranks, badges and cosmetic skins or patches**. A correct forecast returns the stake plus the same amount in Forecast Points, regardless of external odds. Cap rewarded forecasts at 20 per day. Award XP to existing Commander ranks through a small additive interface without overwriting `luncBattlefield.playerProgress`.

### Resolution and labels

| Forecast type | Opening rule | Resolution rule |
| --- | --- | --- |
| Crypto timed | Entry must be LIVE | Compare with the first LIVE value from the **same provider and instrument** at or after the deadline, within 30 seconds. |
| Player closed the game | — | Fetch the original provider's historical candle for the deadline (Binance `klines` worked). Label **CALCULATED · historical close**. If no suitable history exists, void and refund. |
| Daily forex, bonds, commodities | Lock the latest published observation and its date | Settle against the specific publication date chosen when the forecast opened. Show **CALCULATED · from PARTIAL daily**, with both dates. Wait through weekends and holidays. Use the first value seen; record later revisions without paying twice. |
| External event | Only open binary markets before close, with reasonable liquidity | Wait for a final provider result. Polymarket: `umaResolutionStatus=resolved`, or, when that field is absent, a closed market with a definitive final outcome confirmed by a second read; if ambiguous, stay pending. Manifold: `isResolved=true`. Show **CALCULATED · from Polymarket/Manifold final result**, with retrieval time. |
| Tie, cancellation, split | — | Exact tie is a push; canceled, invalid, ambiguous or fractional external outcomes are void. Refund stake. If data was missing, show **UNAVAILABLE** and the reason. |

- Never settle with ESTIMATED or SIMULATED data. Never switch providers between entry and settlement.
- Cached data may be displayed but cannot open or settle a forecast.
- Keep a forecast pending while data is unavailable, then void and refund after a grace period: 10 minutes for crypto without history, 7 days for daily data, 30 days past the expected end for external events.
- Save each result once with an idempotent forecast ID so reloads cannot award XP twice.
- Pausing the game does not pause forecast deadlines. Existing Call the Front keeps its own pause behavior.

### Content and attribution
- Default events: economics, crypto, science and technology. Curate by search terms.
- Hide adult, violent and personal-tragedy markets. Start with binary markets only.
- Render external text with `textContent`. Allow only HTTPS links to the provider's own domain.
- Each external card says "Data: Polymarket" or "Data: Manifold Markets (play money)".
- Kalshi appears as a plain outbound link unless Kalshi gives written permission.

### Leaderboard
- **Local first:** store results in `luncBattle.forecast.v1`. Show personal bests, accuracy by market, streaks and weekly XP. Allow a few named local profiles on the same device.
- Optional JSON export/import; imported scores remain labeled local.
- Defer a global leaderboard. It needs a backend, anonymous nicknames and server-side verification because localStorage can be edited.

## 4. Daily-build slices

Each slice fits one daily build. Start each one opt-in with `=1`; `=0` always disables it. Master flag `?markets=1` enables the expansion; `?markets=0` disables everything and makes no network requests. All flags below are proposals. Check for collisions again before implementing. Schedule this work alongside the current graphics and arsenal plan according to Bryan's priorities.

| # | Slice | Flags | Done when |
| --- | --- | --- | --- |
| 1 | Shared market data layer, truth metadata, cache and backoff; CoinGecko crypto snapshot | `?markets=1`, `?marketscrypto=1` | Tests cover labels, cache, fallback and failures; LUNC frontline unchanged |
| 2 | Market ticker in the HUD dock with crypto | `?marketticker=1` | Ticker respects Hide UI; every value has source, time and label |
| 3 | Forex from Frankfurter v2, with ECB and ExchangeRate-API fallbacks | `?marketsfx=1` | Daily reference labels and attribution visible; weekend data does not look LIVE |
| 4 | Direct bonds and macro: New York Fed, ECB yields, Treasury Fiscal Data | `?marketsbonds=1` | Monthly and daily values are distinguished; spreads are CALCULATED |
| 5 | Read-only prediction-event intel from Manifold and Polymarket | `?marketsevents=1` | Attributed cards, content filter, safe text rendering, no write requests |
| 6 | Crypto forecasts alongside Call the Front, with local Forecast Points | `?forecast=1` | Win, loss, push and void paths tested; existing Call the Front unchanged |
| 7 | Crypto futures and commodities: Deribit, Gold API, CFTC | `?marketscommodities=1` | Crypto futures, spot metals and weekly positioning are clearly distinguished |
| 8 | World War of Markets map | `?worldmarkets=1` | Map opens from war room; LUNC at center; works with zoomed-out Commander/drone view |
| 9 | Daily-market forecasts and external-event forecasts | `?forecastdaily=1`, `?forecastevents=1` | Settlement waits for final published data; each result carries labels |
| 10 | Local leaderboard, badges and cosmetic rewards | `?forecastboard=1` | Persistence, reset and weekly totals work |
| 11 | Commander intel briefings and cosmetic field markers | `?marketintel=1` | Briefings cite data; no effect on main army or frontline |
| 12 | Stocks and index viewing with official TradingView embed | `?marketstocks=1` | Lazy-loaded embed retains attribution; unavailable in-game values are explained |
| 13 | Optional official-data relay for full Treasury curve and oil | `?marketsrelay=1` | Deployed only after Bryan approves; failures fall back to direct sources |
| 14 | Optional streaming upgrade for crypto and selected prediction markets | `?marketsstream=1` | One shared connection per provider; reconnect and LOW-tier fallback tested |
| 15 | Conditional Kalshi integration | `?marketskalshi=1` | Disabled unless Kalshi grants permission |
| — | Private personal stock feed for Bryan's local testing, any time after slice 1 | `?marketsbyok=1` | Key stays in the browser; public default remains off |

### Architecture and caching
- Normalized record: `id, assetClass, symbol, value, unit, change, changeWindow, source, sourceUrl, observedAt, fetchedAt, truth, detail, attribution`.
- Validate finite numbers and expected shapes. An HTTP 200 containing a provider error is a failure.
- Use a separate fallback chain per instrument and record which source supplied the displayed value.
- In-memory cache plus versioned `localStorage` key `luncBattle.markets.cache.v1`. Keep market cache under **500 KB**; evict old chart history first. Store forecasts under a separate key so clearing the cache never deletes player progress. Catch storage errors and continue in memory.
- Deduplicate identical in-flight requests.

| Data | Poll interval | Notes |
| --- | --- | --- |
| Crypto REST | 60 s per batched request | Combine all new CoinGecko requests into at most one per minute; fetch global data every 10 min or less, counting it against the same budget. Coordinate with existing CoinGecko use in the game. |
| Crypto futures and metals | 60 s | Poll only while a visible panel or ticker uses them |
| Prediction events | 2–5 min | Up to 12 curated events; check pending forecasts individually |
| Forex | 1–6 h | Respect ExchangeRate-API next update time |
| Bonds, oil, macro | 3–6 h | Monthly data: 24 h |
| CFTC and weekly macro | 12–24 h | — |
| Stocks via private key | Provider quota | Alpha Vantage's 25/day allows only a small daily refresh |

### Failures and performance
- Timeout after 8 seconds with `AbortController`. Maximum 3 concurrent requests.
- Exponential backoff with jitter: 2 s, 4 s, 8 s … capped at 15 min. Honor `Retry-After` when the browser allows reading it.
- After 3 failures, open a per-provider circuit and use the fallback. Persist cooldown times so reloading does not hammer a failing provider.
- On 451 or a regional refusal, mark that provider unavailable for the session.
- Show the last cached value as **PARTIAL · cached** with its original time. Drop to **UNAVAILABLE** after 24 h for intraday data or 10 days for daily data.
- Load modules lazily. Fetch nothing when disabled. Pause polling when the tab is hidden, except checks needed for due forecasts; refresh once when the tab returns.
- Update the DOM at most once per second. Never fetch or parse market data inside the render loop. On LOW tier use polling only.
- Side-theater visuals use a few instanced markers, with no extra armies or shadow-casting lights. Dispose of objects when leaving the map.
- No accounts or personal data are sent to providers. Provider requests still reveal the player's IP address; mention this in settings.

### Acceptance checks for every slice
- With all new flags off, behavior and network traffic match the previous build.
- LUNC frontline and existing market tests are unchanged.
- Mocked tests for success, 429, 451, CORS/network failure, malformed JSON, stale cache, closed markets and storage failure.
- External strings pass the existing browser XSS test approach.
- PC screenshot of the ticker or map, including Hide UI; LOW tier still runs.
- No keys or secrets in the diff. Do not publish or deploy without Bryan's OK.

## References

- CoinGecko keyless API: https://docs.coingecko.com/docs/keyless-public-api
- Coinbase Market Data Terms: https://coinbase.com/legal/market_data
- Coinbase Exchange rate limits: https://docs.cdp.coinbase.com/exchange/rest-api/rate-limits
- Frankfurter: https://frankfurter.dev/
- ECB usage policy: https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html
- ExchangeRate-API open access: https://www.exchangerate-api.com/docs/free
- exchangerate.host pricing: https://exchangerate.host/pricing
- Finnhub terms: https://finnhub.io/terms-of-service
- Alpha Vantage support: https://www.alphavantage.co/support/
- Twelve Data pricing: https://twelvedata.com/pricing
- Massive market data terms: https://massive.com/legal/market-data-terms-of-service
- TradingView widget data FAQ: https://www.tradingview.com/widget-docs/faq/data/
- Treasury Fiscal Data API: https://fiscaldata.treasury.gov/api-documentation/
- FRED API terms: https://fred.stlouisfed.org/docs/api/terms_of_use.html
- Gold API: https://gold-api.com/
- Polymarket limits: https://docs.polymarket.com/api-reference/rate-limits
- Polymarket terms: https://polymarket.com/tos
- Manifold API: https://docs.manifold.markets/api
- Kalshi market data: https://docs.kalshi.com/getting_started/quick_start_market_data
- Kalshi Developer Agreement: https://assets.kalshi.com/Kalshi-Developer-Agreement.pdf
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/

## Research log
- 2026-12-30: Tested public REST endpoints with the GitHub Pages origin and tested public WebSockets. Saved findings and design in this document. No accounts created, no personal keys used, no game code changed.
