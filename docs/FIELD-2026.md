# LUNC Battlefield — Open-World Field 2026 Visual Log

## 2026-12-30 — Slice 1 (`v12.0.92`, branch `ai/2026-12-30-vis1`)

### Direction Locked (Bryan's Call)
- **Open-world field battlefield is the primary game** (terrain, grass, trees, trenches, bases, vehicles, sky).
- **Downtown Dead Exchange city layers are preserved as opt-in** (`?finrow=1`, `?wetstreets=1`, `?deadfire=1`, `?deadx=1`) — OFF by default, not deleted.
- **Full zoom-out Bird's-Eye / Commander / Drone view stays intact** and must look great and run smoothly from maximum altitude.

### What Shipped in `v12.0.92` (`?vis2026=0` kill switch)
1. **City layers made opt-in:** `js/fx/dead-exchange-street.js`, `js/fx/wet-streets.js`, `js/fx/dead-exchange-fire.js`, plus `deadx` grade/lighting in `battle-engine.js`, `atmosphere.js`, `quality.js`, `battlefield-look.js`, and `postfx.js`.
2. **Real CC0 1K Poly Haven Outdoor Sky HDRI:** `assets/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr` decoded via pure-JS Radiance RGBE loader in `js/fx/vis2026.js` and baked into `PMREMGenerator` (`scene.environment`) at balanced 0.40× intensity.
3. **Real CC0 1K Poly Haven PBR Texture Sets:** `aerial_grass_rock`, `brown_mud_02`, `concrete_wall_008`, `rusty_metal_02` (Diffuse + OpenGL Normal + packed ARM AO/Roughness/Metalness) applied to `terrain.ground` (with `uv2` AO and `normalScale: 0.28` for stripe-free Drone view) and shared concrete/metal/prop materials.
4. **2026 Post-Processing (`js/postfx.js`):** AgX-inspired highlight-preserving outdoor filmic tone curve + CAS-lite micro-sharpen + WebGL2 `DepthTexture` SSAO pipeline (graceful fallback when GPU rejects HalfFloat+DepthTexture).
5. **High-Density Frontline Showcase Patch (`js/fx/vis2026.js`):**
   - 1,400 instanced crossed-plane 3D grass tufts (600 on MEDIUM, 0 on LOW) with **automatic camera-altitude culling** (`cam.y < 44`) so full Drone zoom-out stays fast and clean.
   - Bull Forward Observation Outpost (camo netting canopy, timber posts, duckboards, rusted PBR fuel drums, ammo crates, radio mast with blinking beacon).
   - Curved stacked sandbag firing bunkers, concrete dragon's-teeth anti-tank obstacles, weathered field boulders, multi-tiered pines, smoking armored wreck with rising embers, and ground-contact AO decals.
   - Martin-style **pixel budget cap** (~2.30M px on HIGH, ~1.30M px on MEDIUM) and non-destructive `V` key showcase camera toggle.

### Planned: Drone View Slice (`?droneview` — Slice 4)
- Keep all existing top-down Commander controls intact (WASD, drag orbit, scroll/pinch zoom, minimap jump).
- Smooth continuous zoom curve from ground-level frontline to full-map bird's-eye altitude.
- Subtle optional drone hover sway and movement banking tilt.
- Optional tactical drone-feed HUD overlay (altitude in meters, map grid coordinates, compass heading, REC/SIMULATED label) behind `?droneview=1`.
- Optional thermal / FLIR post-FX pass in a follow-up slice.

### Next 3 Slices
1. **Slice 2 (`?three=170`):** Three.js r170+ ESM migration (native `AgXToneMapping`, `SRGBColorSpace`, real WebGL2 `GTAOPass`/`N8AO`, modern `GLTFLoader`+Draco/KTX2).
2. **Slice 3 (`?rig=0`):** Rigged CC0 Quaternius/Blender soldiers & multi-part armored vehicles with shared locomotion animations.
3. **Slice 4 (`?droneview`):** Polished Bird's-Eye Drone camera & optional tactical drone-feed HUD overlay.

## Fix list from the v12.0.93 review (Dec 30, 6:45 PM)
- The rigged LOD0 soldiers render orange/bronze (the stock Soldier.glb material). Retexture them with Bull and Bear PBR camo uniforms, kit colors and faction insignia before anything else. They must match the crowd at a distance.
- The close-up ground is a flat pale khaki. Apply the PBR grass, mud and dirt blend and grass tufts there too.
- Distant crowd units, helicopters, tents and smoke spheres are still low-poly. Swap them for CC0 GLBs with Draco or meshopt compression.
- Start the `?three=170` migration (CSM shadows, TAA, GTAO, AgX).

## 2026-12-31 — v12.0.94 FIELD KIT (`?kitcamo=0`, branch `ai/2026-12-31-1`)
Fix-list status (from the v12.0.93 review):
- [x] **Rigged LOD0 soldiers orange/bronze**: fixed. `js/fx/kit-camo.js` repaints the rigged soldier atlas at load time: tan armor plates become faction camo (Bull woodland olive/green/brown/black; Bear ash-grey urban), olive fabric becomes the faction fabric tone, and the red stripes become a faction insignia color (Bull emerald, Bear crimson). Chips, straps and metal keep the original texel value. There are 2 wear variants per faction (clean / field-dusty), giving 4 textures and 8 materials in total. `?kitcamo=0` restores the v12.0.93 tint.
- [~] **Close-up ground flat pale khaki**: re-checked on the merged build (v12.0.93 + today). At the 6 m close-up the ground now renders the leafy_grass PBR with olive/mud vertex tint, so no change was made. From full zoom-out, the ground skirt outside the playfield still reads pale cream (queued).
- [ ] Distant crowd units / helicopters / tents / smoke spheres still low-poly (queued).
- [ ] `?three=170` migration (queued; deep-dive slice 2).

## 2026-12-31 — v12.0.95 DRONE HAZE (`?dronehaze=0`, branch `ai/2026-12-31-2`)
- [x] **Drone-view pale cream wash-out & outer skirt**: fixed. `js/fx/drone-haze.js` applies altitude-aware aerial perspective (camera y 30–90 m) via non-destructive `onBeforeRender`/`onAfterRender` fog save/restore, and harmonizes `ground-skirt` and `ridge-terrain` sky-light + CC0 `leafy_grass` albedo. Ground-level field view is unchanged. Kill switch `?dronehaze=0`.

## 2026-12-31 — v12.0.96 GROUND BLEND (`?groundblend=0`, branch `ai/2026-12-31-3`)
- [x] **Close-up ground flat pale khaki**: fixed. `js/fx/ground-blend.js` patches `terrain.ground` via `onBeforeCompile` to splat-blend CC0 `brown_mud_02` and `aerial_grass_rock` with distance-faded close-up micro-detail, and adds 2,200 altitude-culled 3D frontline grass/weed tufts + 420 3D mud clods/stones on HIGH (900/180 MEDIUM, 0 LOW/mobile). Kill switch `?groundblend=0`.

## 2026-12-31 — v12.0.97 AIR & CAMP (`?aircamp=0`, branch `ai/2026-12-31-4`)
- [x] **Helicopters, field tents & soft smoke**: upgraded. `js/fx/air-camp.js` replaces boxy helicopters with 6 camo/wear variants of multi-part PBR gunships (Bull *Valiant Gunship* & Bear *Viper Hind*), adds 6 multi-variant PBR field command/logistics/aid tents, and adds soft radial-noise volumetric smoke plumes. Kill switch `?aircamp=0`.

## 2026-12-31 — v12.0.99 FIELD COVER (`?fieldcover=0`, branch `ai/2026-12-31-6`)
- Arsenal slice 4 (quick field cover): barbed-wire / concertina belts and hedgehog tank traps, 3 wear variants, procedural. Still open: distant crowd units to CC0 GLBs, `?three=170`.
- **v12.0.100 CHARACTER PHOTO MODE (`?photomode=0`):** dedicated character close-up photo mode for Hero Bull & Bear (`MeshPhysicalMaterial` SSS skin + micro-pores, multi-layer eyes, alpha hair/beard cards, ballistic helmet, plate carrier, brushed-metal PBR dog tags on 3D beaded chain, 3-point studio lighting, DepthTexture Vogel-disk bokeh DoF, film grade & grain). Honest gap logged in `docs/v120100-shots/2026-12-31-character-gap.png`.
