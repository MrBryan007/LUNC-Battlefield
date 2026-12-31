# LUNC Battlefield — 2026 Visual Overhaul Deep Dive

**Date:** December 30, 2026  
**Baseline:** `v12.0.91` (`feat/v11.1-perf`, commit `040a4ee`)  
**Goal:** Close the gap from "1990s flat-box WebGL" to **2026 visual polish** using 100% free tools and CC0 assets, while keeping LUNC Battlefield's market-driven frontline, DataTruth badges (`LIVE / CALCULATED / ESTIMATED / SIMULATED / PARTIAL / UNAVAILABLE`), Moon Shot, Commander mode, v11.4 HUD/dock, and Hide UI intact.

---

## 1. Reference Stack: LMG's "Martin Apartment Tour"

Confirmed via live inspection of `https://martin.gamesbylmg.com/martin/` and `/workspace/lmg-games-analysis/REPORT.md`:

| Layer | Martin Apartment Tour (Confirmed) | LUNC Battlefield v12.0.91 (Current) |
|---|---|---|
| **Engine** | **Unreal Engine 5** (creator cites UE 5.9), project `MartinApartment`, Shipping build compiled to **WebAssembly** | Plain JS + **Three.js r128** (April 2021) via CDN, no build step |
| **Graphics API** | **WebGPU** (`ES3_1` + `ES3_1_DEFERRED`), desktop BC-compressed textures only | **WebGL2 / WebGL1** |
| **Payload & Threading** | **~1.20–1.3 GB** initial download (149.2 MB WASM / 35.6 MB Brotli + 40.6 MB `.pak` + 997.8 MB `.ucas` + `.utoc`), Emscripten pthreads + `SharedArrayBuffer` (COOP/COEP) | **< 2 MB** code + tiny placeholder GLBs; loads in ~1–2 s in Safari, Chrome, Edge |
| **Pixel Budget** | `maxPixels = 2,304,000` (High detail, cap 1.2) / `1,296,000` (Performance, cap 0.85) | DPR cap 1.6× on HIGH (up to ~3.7M pixels on Retina 2560×1600 without pixel cap) |
| **Characters** | Epic **MetaHuman** (`SKM_MHC_Host_BodyMesh`, `FaceMesh_DNA`, hair grooms) + retargeted locomotion blendspace (`Tour_BS_Idle_Walk_Run`, `IK_Motion`) | Procedural capsule/box soldiers (`units.js`) + opt-in `npc2.js` |
| **Lighting & AO** | UE5 deferred lighting, baked/Lumen GI, strong corner & contact ambient occlusion, warm practical interior lamps | 4 basic lights (hemi/sun/fill/rim), 128×64 synthetic gradient PMREM, **no SSAO** (`ao: false`) |
| **Materials** | Full cooked PBR Diffuse + Normal + Roughness maps on every surface (wood planks, patterned rug, painted cabinets, framed posters) | 256–512 px Canvas2D procedural noise + flat hex colors; **zero real photographic PBR texture sets** |
| **Level Scope** | **One dense, hand-crafted apartment** packed with micro-props (dish rack, fruit bowl, fridge magnets, knives, coat rack, sofa pillows, lamp, posters) | Wide 200 m battlefield spread thin; Dead Exchange street has large flat-box buildings and sparse street props |

### Honest Engine Realism Assessment (No Engine Switch Yet)

- **How close can Three.js get to UE5?** On a desktop/MacBook GPU, well-engineered Three.js (WebGL2 or WebGPU) can achieve **~70–80% of the visual polish** of a small UE5 showcase: real 1K–2K CC0 PBR textures, real HDRI IBL, depth-buffer SSAO + baked lightmaps/AO, AgX filmic tone mapping, soft PCF shadows, bloom, and dense architectural micro-props — while staying **under ~15–25 MB** and loading in seconds on Safari, Chrome, and Edge without requiring a 1.3 GB download or COOP/COEP headers.
- **What Three.js cannot easily match without huge effort:** UE5's real-time Lumen multi-bounce GI, Nanite virtualized micropolygon geometry, and MetaHuman facial/groom rendering.
- **Alternative browser-engine routes (for Bryan's future decision — NOT switching now):**
  1. **Godot 4 Web (WASM + WebGL2/WebGPU):** Free/MIT, real editor, baked lightmaps + GI, SDFGI (desktop), GLTF/Blender pipeline. Browser exports are ~30–80 MB, Safari WebGL2 has quirks with threads/SharedArrayBuffer (COOP/COEP required for threaded builds, which GitHub Pages doesn't natively set without a service-worker shim).
  2. **UE5 Wasm/WebGPU (LMG's route):** True AAA look, but requires a custom/UE5.9 Wasm toolchain, 1+ GB download, Chrome/Edge only (breaks Safari), and COOP/COEP hosting (not plain GitHub Pages).
  3. **UE5 Pixel Streaming:** Full native UE5 quality on any browser/phone, but requires paid cloud GPU servers ($0.50–$1.50+/hr per concurrent player) — violates Bryan's "$0 spend" rule.

**Recommendation:** Push Three.js hard first using LMG's free transferable techniques (real PBR materials, HDRI IBL, SSAO + baked-style AO, pixel budget, dense single-block showcase, Blender-authored/CC0 GLBs) so Bryan sees an immediate 2026 jump at $0 cost before deciding whether a native/Godot/UE5 rebuild is ever worth it.

---

## 2. Concrete Gap Analysis: v12.0.91 vs. Martin + Dead Avenue

| System | v12.0.91 Current State | Why It Looks "1990s" | 2026 Fix |
|---|---|---|---|
| **Tone Mapping & Color Space** | `ACESFilmicToneMapping` (r128), exposure `0.84`, legacy `sRGBEncoding`; `postfx.js` applies extra contrast/lift/gain on top | Bright fires clip to flat yellow-white and wash out nearby tanks; dark shadows crush to muddy gray | Add **AgX-inspired highlight-preserving filmic curve** + subtle micro-sharpen in `postfx.js` now; upgrade to native `THREE.AgXToneMapping` + `SRGBColorSpace` in Slice 2 |
| **Environment / IBL** | `atmosphere.js` `makeEquirect()` draws a tiny 128×64 linear gradient into `PMREMGenerator` | Metals, wet asphalt, and glass have flat, lifeless reflections with zero real-world sky/building bounce light | Load a real **CC0 1K Poly Haven HDRI** (`urban_street_01_1k.hdr`) via pure-JS Radiance RGBE decoder into `PMREMGenerator` for rich directional IBL |
| **Ambient Occlusion** | `postfx.js` has **no depth texture** and **no SSAO** (`ao: false` in `quality.js`) | Buildings, curbs, barricades, wrecks, and vehicles look like floating 1990s boxes with no corner shading | Attach `THREE.DepthTexture` to `sceneRT` (WebGL2) and add a **multi-tap screen-space AO (SSAO) pass** in `postfx.js` + architectural ground-contact AO skirting on the showcase block |
| **Surface Textures (PBR)** | `proctex.js`, `wet-streets.js`, `dead-exchange-street.js` use Canvas2D rectangles/noise | Roads, sidewalks, walls, and barriers look painted/plastic up close | Ship real **1K CC0 Poly Haven PBR texture sets** (`diff` + `nor_gl` + packed `arm` AO/Roughness/Metalness) for wet asphalt, weathered concrete, brick, and rusted steel |
| **Lighting Rig & Practicals** | Cool directional sun + hemi + pooled fire point lights (flat orange wash) | No warm-vs-cool architectural contrast (unlike Martin's warm lamps and Dead Avenue's glowing storefronts/marquees) | Add recessed **warm-lit ground-floor Exchange lobby windows/storefronts**, warm tungsten street practicals, and soft contact shadows |
| **Shadows** | 2048px PCFSoft on HIGH spread over a huge frustum | Soft/blurry texels at street scale; buildings lack crisp shadow grounding | Tighten shadow bias/normalBias and reinforce with SSAO + ground-contact AO strips |
| **Showcase Density & Framing** | Sparse props on a wide corridor; default street cam parked behind a giant untextured white dome & blocky tanks | Immediate first impression is low-poly 90s tank boxes blocking the camera | Build one **high-density Dead Exchange Showcase Block** (recessed storefronts, pilasters, cornices, awnings, kiosks, dumpsters, AC units, signs, rubble, sandbags) + clean **Over-the-Shoulder / Showcase Street Camera** (`V` key / `?cam=showcase`) |
| **Pixel Budget** | HIGH caps DPR at 1.6× without total-pixel cap | Retina 2560×1600 MacBooks can push >3.5M pixels | Apply Martin-style pixel budget cap (~2.3M px on HIGH) so SSAO + PBR + HDRI stay smooth at 60 FPS on M1 MacBook |

---

## 3. Three.js r128 → Current (r170+) Upgrade Verdict

**Audit of `/workspace/lunc-live/js/` (60+ classic `<script>` files, no bundler):**
- `outputEncoding` / `sRGBEncoding` / `.encoding`: **20 occurrences** across 11 files
- `WebGLMultisampleRenderTarget`: **2 occurrences** in `js/postfx.js` (replaced by `WebGLRenderTarget(..., { samples: 4 })` in r138+)
- Removed `THREE.Geometry` / `THREE.Face3`: **0 occurrences** (clean!)
- `THREE.OrbitControls` / `THREE.GLTFLoader`: **6 occurrences** across 4 files — **this is the real migration cost**, because Three.js removed UMD `examples/js/` in r148–r160. Modern r170+ is ESM-only.
- **Lighting break in r155+:** `useLegacyLights` was removed; every `DirectionalLight`, `PointLight`, and `HemisphereLight` intensity in `battle-engine.js`, `quality.js`, and `dead-exchange-fire.js` needs retuning (factor of `π` / candela decay).

**Honest Verdict:**
- **Do NOT bundle the r170+ ESM rewrite into Slice 1.** Rewriting script loading order for 60 classic scripts + retuning every light across all tiers risks breaking the 4 CI tests and delaying visual results.
- **Ship Slice 1 on r128 today** with real Poly Haven CC0 1K PBR maps, real Poly Haven 1K HDRI PMREM IBL, real WebGL2 depth-buffer SSAO + AgX-style filmic tone curve + micro-sharpen in `postfx.js`, and the high-density Dead Exchange Showcase Block + Over-the-Shoulder camera.
- **Make Three.js r170+ ESM migration its own dedicated Slice 2 (`?three=170` or clean ESM bootstrapper)** once Slice 1's visual leap is verified, unlocking native `AgXToneMapping`, `ColorManagement`, `PMREMGenerator` upgrades, and modern `GLTFLoader` + `KTX2Loader` / `DRACOLoader`.

---

## 4. Verified Free Asset Sources & Licenses ($0 Spend)

| Source | Assets Used / Planned | License | Attribution Required? |
|---|---|---|---|
| **Poly Haven** (`polyhaven.com`) | `asphalt_02` (1K diff/nor_gl/arm), `concrete_wall_008` (1K), `brick_wall_001` (1K), `rusty_metal_02` (1K), `urban_street_01_1k.hdr` (HDRI) | **CC0 1.0 Public Domain** | No (recorded in `assets/licenses/ASSETS.md` anyway) |
| **ambientCG** (`ambientcg.com`) | Additional concrete, glass, wood, fabric PBR sets for Exchange Lobby interior | **CC0 1.0 Public Domain** | No |
| **Quaternius** (`quaternius.com`) | Rigged CC0 modular soldier/character GLBs + urban prop packs (Slice 3) | **CC0 1.0 Public Domain** | No |
| **Kenney** (`kenney.nl`) | CC0 urban props, signage, vehicle kits (fallback/clutter) | **CC0 1.0 Public Domain** | No |
| **Blender 4.x (Free/GPL)** | Scripted architectural hero building & Exchange Lobby interior with **baked AO/lightmaps** into GLB + Draco (Slice 4) | Free open-source tool | N/A |
| **Hunyuan3D 2 / TRELLIS (Hugging Face Spaces)** | Optional free-tier AI 3D hero props (e.g. shattered Bull/Bear bronze statue for the Exchange Plaza); needs manual decimation + license check per Space | Free tier (verify model weights license; skip if non-commercial) | Check per generator |

---

## 5. Ranked Visual Overhaul Slice Plan

1. **Slice 1 (THIS SLICE — `v12.0.92`, flag `?vis2026=0`):** *2026 PBR + HDRI + SSAO + Showcase Block*
   - Real CC0 1K Poly Haven PBR textures (asphalt, concrete, brick, rusty metal) applied to the Dead Exchange wet street, sidewalks, towers, wrecks, and barricades.
   - Real CC0 1K Poly Haven HDRI (`urban_street_01_1k.hdr`) decoded via lightweight pure-JS RGBE loader into `PMREMGenerator` (`scene.environment`).
   - Real WebGL2 depth-buffer **SSAO** + **AgX-inspired highlight-preserving filmic grade** + subtle micro-sharpen in `js/postfx.js` (HIGH/ULTRA, off on LOW).
   - **Martin-style Pixel Budget** cap (~2.3M px on HIGH) for smooth M1 MacBook 60 FPS.
   - **Dead Exchange Showcase Block** density upgrade: recessed warm-lit Exchange storefronts/lobbies, architectural pilasters/cornices/awnings, ground-contact AO skirting, street kiosks, AC units, dumpsters, traffic cones, LUNC Exchange signage, and **Showcase Over-the-Shoulder Camera** (`V` key or `?cam=showcase`).
2. **Slice 2 (`v12.0.93`, flag `?three=170`):** *Three.js r170+ ESM Migration*
   - Import-map ESM shim exposing `THREE`, `OrbitControls`, `GLTFLoader`, `DRACOLoader`, `KTX2Loader`, native `THREE.AgXToneMapping`, `SRGBColorSpace`, and retuned physically-correct lights.
3. **Slice 3 (`v12.0.94`, flag `?rig=0`):** *Rigged CC0 Soldiers & Shared Animation System*
   - Replace blocky foreground soldiers on the showcase block with rigged CC0 GLB characters (Quaternius) using shared walk/run/aim/crouch/hit animation clips (Martin's shared locomotion technique).
4. **Slice 4 (`v12.0.95`, flag `?lobby=0`):** *Enterable Dead Exchange Lobby Showcase (Blender Baked Lightmaps)*
   - One compact, Martin-Apartment-density interior/semi-interior (the LUNC Exchange Trading Floor / Lobby) modeled via scripted Blender + baked Cycles AO/lightmaps exported as Draco GLB.
5. **Slice 5 (`v12.0.96`, flag `?veh2026=0`):** *High-Detail CC0/Blender Armored Vehicles & Hero Bull/Bear Monument*
   - Replace box-primitive tanks/APCs in foreground with textured, normal-mapped multi-part GLB vehicles + shattered bronze Bull & Bear plaza statue.
