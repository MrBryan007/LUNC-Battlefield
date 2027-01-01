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
| 9 | 0 GLB models spawned in PERF overlay | Medium | Pending (Group 2) | Investigate `assets.js` / `v11-units.js` GLB spawn counter & preload. |
| 10 | CoinGecko CORS & Binance WebSocket 451 console spam (M3) | Medium | Pending (Group 2) | Exponential backoff, quiet failure, PARTIAL/UNAVAILABLE labels. |
| 11 | 5 unknown material presets in `vis2026.js` + 24 `_srgb` warnings (M1, L1) | Medium | Pending (Group 2) | Map to valid `js/materials.js` keys; store `_srgb` in `userData`. |
| 12 | Visual bugs: sky polygon band, opaque egg smoke, white untextured rocks, overlapping helis, duplicated/cut-off objective labels, vehicle pop-in | High | Pending (Group 2) | Visual cleanup & LOD hysteresis pass. |
| 13 | Photo mode: ~45s freeze, 9.1M tris, 3 NaN bounding sphere errors, clipped helmet top, cartoon face (M2) | High | Pending (Group 3) | Fix NaN geometry, cap tris/dispose cleanly, widen framing, tone down face. |
| 14 | Heavy desktop download / uncompressed JPG textures (H3) | Medium | Pending (Group 3 / Backlog) | Compress large PBR JPGs to WebP if time permits safely. |
| 15 | JS bundling (125 script tags) (H2) | Medium | Deferred | Kept static no-build-step architecture for demo safety; recommend esbuild bundle only if browser demo returns to active feature dev. |
