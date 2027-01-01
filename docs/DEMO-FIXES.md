# LUNC Battlefield Browser Demo — Bug-Fix Tracker (2026-12-31)

Browser version is now a **DEMO** (bug fixes and performance only; no new features). Unreal Engine 5 is the main game.
Tracks all playtest findings (`/workspace/lunc-playtest-2026-12-31/`) and read-only audit findings (`/workspace/lunc-audit-2026-12-31/AUDIT.md`).

| # | Bug / Audit Finding | Priority | Status | Version / Notes |
|---|---|---|---|---|
| 1 | High draw calls (6–7k / 2.9k) & stutter / input lag (H1) | High | **Fixed (Group 1)** | v12.0.101: LOD2/3 instancing (infantry/armor/arty), tank hull/turret mesh merge, static scenery merge, LOD0-only unit shadows, tier unit caps. |
| 2 | FPS overlay contradicts itself (60 FPS vs 1425ms 1% low) | High | **Fixed (Group 1)** | v12.0.101: Removed fake 16.7ms clamp on ≥2s frames; derived FPS directly from `frameMsEma`. |
| 3 | Menu load time 1–1.5 min (H2) | High | **Fixed (Group 1)** | v12.0.101: Removed 25s `v11` wait & synchronous 200-shader compile freeze in `js/loader.js`. JS bundling deferred (see note below). |
| 4 | Menu start card still says "v10" & keyboard-only hints (M4) | Medium | **Fixed (Group 1)** | v12.0.101: Uses `LUNCBattle.config.BUILD` + touch hints. |
| 5 | Mobile top bar overlap (Photo covered by Markets, Markets over status) (M4) | Medium | **Fixed (Group 1)** | v12.0.101: Mobile media query moves `#luncMarketsBtn` below top bar. |
| 6 | "Hit 7 enemy infantry" stuck at 0/7, frozen 75s timer | High | **Fixed (Group 1)** | v12.0.101: Bounded wall-clock delta for mission countdown, artillery hit fallback, instant HUD update. |
| 7 | F key triggers browser fullscreen instead of frontline | High | **Fixed (Group 1)** | v12.0.101: `F` focuses frontline; Fullscreen moved to `Shift+F`. |
| 8 | 1 failed asset (`unit.bull.missing_demo`) | Medium | **Fixed (Group 1)** | v12.0.101: Removed leftover `unit.bull.missing_demo` from preload list. |
| 9 | 0 GLB models spawned in PERF overlay | Medium | **Fixed (Group 2)** | v12.0.102: PERF counter now includes `v11` + `realism-models` spawned glTF instances. |
| 10 | CoinGecko CORS & Binance WebSocket 451 console spam (M3) | Medium | **Fixed (Group 2)** | v12.0.102: Binance WS caps at 3 retries (5s/15s/45s) → UNAVAILABLE; CoinGecko backs off 5–15 min quietly to DefiLlama. |
| 11 | 5 unknown material presets in `vis2026.js` + 24 `_srgb` warnings (M1, L1) | Medium | **Fixed (Group 2)** | v12.0.102: Mapped to valid `materials.js` keys (concrete/sandbag/rock/metal); `WeakSet` removes all 24 `_srgb` warnings. v12.0.103: declared the missing `_srgbSet`, which v12.0.102 used without defining. |
| 12 | Visual bugs: white untextured rocks, overlapping helis, duplicated/cut-off objective labels; sky band / egg smoke / pop-in | High | **Partially Fixed (Group 2)** | v12.0.102: Fixed PBR rocks, helicopter echelon separation, objective label width & dedup; distant terrain skirt / LOD2-3 instancing reduced pop-in. 2027-01-01 screenshots: sky band and opaque egg-shaped objects still visible; restore of theaters in v12.0.103 brings back outer scenery. |
| 13 | Photo mode: ~45s freeze, 9.1M tris, 3 NaN bounding sphere errors, clipped helmet top, cartoon face (M2) | High | **Fixed (Group 2)** | v12.0.102: Fixed all 3 NaN bounding sphere errors, 512px textures + 40×32 head + lazy Bear, wider framing (no helmet clip), tactical visor + desaturated skin. |
| 14 | Heavy desktop download / uncompressed JPG textures (H3) | Medium | **Fixed** | v12.0.103: all 18 PBR JPGs converted to 1024×1024 WebP (13,395,331 → 4,625,600 bytes); original JPGs retained for unsupported browsers and failed WebP requests. |
| 15 | JS bundling (125 script tags) (H2) | Medium | Deferred | Kept static no-build-step architecture for demo safety; recommend esbuild bundle only if browser demo returns to active feature dev. |
| 16 | v12.0.102 regression: entire theater layer disabled by `ReferenceError: _srgbSet is not defined` | High | **Fixed** | v12.0.103: defined `_srgbSet` in `js/fx/realism-seaair.js`; outer ridge, airfield and aircraft render again. |
