# SOUND-2026 — LUNC Battlefield realistic sound overhaul (v12.0.92-sfx)

Branch: ai/2026-12-30-sfx1 (from feat/v11.1-perf @ 040a4ee, v12.0.91). Needs merging with the visual overhaul branch; the version string carries the -sfx suffix so the two can be renumbered at merge.

## Why
Bryan: the game should feel like you're really there, with distinct gunfire per weapon and ammo, tank rounds, and everything else. Only free, legal audio: CC0 recordings plus original synthesis. Nothing ripped from commercial games.

## Setting
Open-world battlefield in the field, not a city (Bryan, 2026-12-30). Default ambience and reflections are open field: wind, grass rustle, birds between fights, distant artillery rolling across open terrain, reflections off hills and treelines, plus a short slap-back from nearby bunkers and wrecks. City-style dense street echo and fire ambience only when the URL explicitly has ?finrow=1.

## Off switch
?realsfx=0 disables the whole module; the existing synthesized js/sfx.js sounds play unchanged. If a sample has not loaded yet, the old sound plays as fallback.

## Files
- js/fx/real-sfx.js — engine (wraps sfx.gunfire, sfx.explosion, sfx.radio, sfx.blip, and engine.effects.fireWeapon / impact).
- assets/audio/ — 78 MP3s + manifest.json + ATTRIBUTIONS.md.

## Engine features
- Weapon classes: pistol, rifle/AR, LMG (+ burst), heavy MG (+ burst), sniper/marksman, shotgun, suppressed. A firing position keeps its weapon (hash of position) because callers don't pass a weapon type. Tank cannon, artillery/mortar and rockets come from fireWeapon kind (shell, arty, rocket).
- 3D: PannerNode, HRTF for headphones, equalpower for speakers or LOW tier. Listener follows camera position and orientation every frame. Small 3D audio toggle bottom-right (saved in localStorage luncBattle.sfxOutput; ?sfxout=speakers|headphones).
- Distance: inverse rolloff, air-absorption low-pass, arrival delay d/343 m/s, extra distant boom layer for far shots and blasts.
- Variation: round-robin (no immediate repeat), random pitch, random gain.
- Space: generated field impulse response (hill/treeline reflections 75 ms to 1.25 s), short slap-back under 45 m.
- Mix: voice cap 28 desktop / 16 mobile with priority stealing, bus compressor + limiter into the existing sfx compressor (mute and volume still apply).
- Near misses: occasional supersonic crack + whiz near the listener; bullet impacts by surface (dirt in the field, concrete on the opt-in street, metal, glass) and ricochets.
- Tanks: engine + track loops on the 4 nearest tanks (2 on LOW), following their positions.
- Ambience: wind, grass, birds (birds fade as combat intensity rises), scheduled distant artillery; fire loop only with ?finrow=1.
- Radio: squelch tail after radio/blip calls.

## Log
- 2026-12-30: sources gathered, assets built, engine written, checkpoint a6df700 pushed.
- 2026-12-30 tests: syntax OK; p0-hardening, progression-persist, stabilization-smoke, xss-browser (port 8796) all PASS. Desktop 1920x1080: 78/78 samples decoded, rifle/LMG/sniper/shotgun/pistol/cannon/explosion/mortar/rocket played, 4 tank loops, field ambience, HRTF, 0 page errors. ?realsfx=0: module disabled, no toggle, old sounds. 390x844: 78/78 loaded, 0 page errors (only external Binance/CoinGecko feed noise).
- Not yet verified: ?finrow=1 city mode, listening on real headphones/Safari, merge with visual branch.
