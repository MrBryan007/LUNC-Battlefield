# Dead Exchange Visual & Gameplay Overhaul — Tracker (PC-First / PC-Only for Now)

Reference: `/workspace/lunc-style-ref/slide07.png` & `slide07_detail.png` ("Dead Avenue"), adapted to LUNC Battlefield's Bulls vs Bears world (**Dead Exchange**).
Target platform: **PC-only for now** (desktop mouse/keyboard, large screens, HIGH/ULTRA extreme detail & realism; baseline = Apple M1 MacBook Pro 8-core GPU / 8 GB RAM / 2560×1600 Retina scaled 1280×800@2x). Phone/iOS gameplay is on hold; the only mobile requirement is that 390×844 loads with 0 page errors.
Rules: Three.js r128 only, free/CC0/procedural assets only (licenses in `docs/ASSET-LICENSES.md`), every slice behind its own `?flag=0` kill switch, market frontline & DataTruth untouched, merge to `main` only after CI passes.

## Slice Order & Status

| # | Slice | Version | Flag | Status | Notes |
|---|---|---|---|---|---|
| 1 | Dead Exchange 1: Grade & atmosphere (cool desaturated blue-gray shadows, warm fire/neon preservation, AgX-like filmic curve, tuned bloom threshold, pale blue-gray `FogExp2` + ground height fog, heavier shadows, film grain) | v12.0.85 | `?deadx=0` | Shipped | `js/postfx.js`, `js/atmosphere.js`, `js/battle-engine.js`, `js/quality.js`, `js/fx/battlefield-look.js` |
| 2 | PC & MacBook Ready (PC-first foundation: full KB+mouse, trackpad zoom/right-click, Retina DPR cap 1.5 for M1 MBP, `?perf=1` readout, fullscreen `F`, `?` keybinds overlay, Safari/Chrome macOS WebGL guards, desktop resolution checks) | v12.0.86 | `?desktop=0` | Shipped | Promoted right after Slice 1 |
| 3 | Dead Exchange 2: Wet streets (dark low-roughness wet asphalt with CC0/procedural normal+roughness + noise puddle mask, additive reflection streaks under fires/signs, quarter-res planar reflection on HIGH/ULTRA desktop) | v12.0.87 | `?wetstreets=0` | Shipped | `js/fx/roads.js`, `js/fx/rain-mud.js` |
| 4 | NPC Upgrade Slice (part 1 + v12.0.89 palette/opt-in gate: primitive `npc2body` gated to opt-in `?npc2=1` so sculpted CC0 rigged soldier remains default until upgraded CC0 rigged human soldier—Quaternius/Kenney + faction PBR camo + attached helmet/pack—beats classic at 6 m close-up) | v12.0.88 / v12.0.89 | `?npc2=1` (opt-in) | Opt-in / Rigged CC0 upgrade queued | Fixed sRGB linear washout; no visual regression on default |
| 5 | Dead Exchange 3: Ruined financial-district street with live-price neon signs carrying DataTruth labels (concrete, broken glass, rebar, grime decals) | v12.0.90 | `?finrow=0` | Shipped | `js/fx/dead-exchange-street.js`, `tests/finrow-harness.js` |
| 6 | Dead Exchange 4: Fire & smoke with pooled flickering fire lights (constant light count per tier, dark-on-top / orange-underneath smoke sprites) | v12.0.91 | `?deadfire=0` | Shipped | `js/fx/dead-exchange-fire.js`, `tests/deadfire-harness.js` |
| 7 | Dead Exchange 5: First-person street mode (pointer-lock mouse look + WASD, dual pistols LMB/RMB independent fire & reload R/Q/E, Bear troops from fog, red hit flash; game layer only) | v12.0.91 | `?streetfp=0` | Queued | Separate weapon camera pass |
| 8 | Dead Exchange 6: Minimal flat HUD for street mode (distance, red segmented health, kills/multiplier, cyan/yellow dual ammo bars) | v12.0.92 | `?deadhud=0` | Queued | HTML outside bloom |
| 9 | Dead Exchange 7: Scoped rifle with light shafts & wave objective (RMB zoom, Shift breath hold) + jet cockpit HUD | v12.0.93 | `?deadscope=0` | Queued | Slides 4 & 8 |

## Inspiration Backlog (after Dead Exchange)
See `docs/INSPIRATION-BACKLOG.md` (sniper scope drop/wind, collapse district, Burn Leviathan, field campaign + tactical pause, 5v5 skirmish with bot fill, lean build size & load budget). Phone thumb command wheel is on hold while PC-only mode is active.
