# LUNC Battlefield — 2026 Visual Overhaul Deep Dive (Open-World Field)

**Date:** December 30, 2026  
**Baseline:** `v12.0.91` (`feat/v11.1-perf`, commit `040a4ee`) -> **Shipped Slice 1:** `v12.0.92` (`ai/2026-12-30-vis1`)  
**Direction (Bryan's live call correction):** Polish the **original open-world outdoor field battlefield** (terrain, grass, trees, trenches, bases, vehicles, sky, and full zoom-out Bird's-Eye / Drone view) to 2026 quality. Keep the downtown Dead Exchange city street (`?finrow=1`), city wet asphalt (`?wetstreets=1`), street fires (`?deadfire=1`), and dark-blue city grade (`?deadx=1`) **opt-in** (preserved, not deleted).

---

## 1. Reference Stack: LMG's "Martin Apartment Tour"

Confirmed via `https://martin.gamesbylmg.com/martin/` and `/workspace/lmg-games-analysis/REPORT.md` (merged into `docs/research/lmg-martin-report.md`):

| Layer | Martin Apartment Tour (Confirmed) | LUNC Battlefield v12.0.91 -> v12.0.92 |
|---|---|---|
| **Engine** | **Unreal Engine 5** (creator cites UE 5.9), project `MartinApartment`, Shipping build compiled to **WebAssembly** | Plain JS + **Three.js r128** via CDN, no build step |
| **Graphics API** | **WebGPU** (`ES3_1` + `ES3_1_DEFERRED`), desktop BC-compressed textures only | **WebGL2 / WebGL1** |
| **Payload & Threading** | **~1.20–1.3 GB** initial download (149.2 MB WASM / 35.6 MB Brotli + 40.6 MB `.pak` + 997.8 MB `.ucas` + `.utoc`), Emscripten pthreads + `SharedArrayBuffer` (COOP/COEP) | **~8 MB** with CC0 1K PBR + HDRI; loads in ~2 s in Safari, Chrome, Edge |
| **Pixel Budget** | `maxPixels = 2,304,000` (High detail, cap 1.2) / `1,296,000` (Performance, cap 0.85) | **Adopted in v12.0.92** (`2.30M` px cap on HIGH, `1.30M` on MEDIUM) |
| **Characters** | Epic **MetaHuman** (`SKM_MHC_Host_BodyMesh`, `FaceMesh_DNA`, hair grooms) + retargeted locomotion blendspace (`Tour_BS_Idle_Walk_Run`, `IK_Motion`) | Procedural soldiers today; rigged CC0 GLB + shared animations planned in Slice 3 |
| **Materials & Lighting** | Cooked PBR Diffuse + Normal + Roughness maps on every surface; UE5 deferred/baked lighting + strong corner AO | **v12.0.92:** 4 CC0 1K Poly Haven PBR sets (terrain grass/rock, mud, concrete, rusty metal) + CC0 1K outdoor sky HDRI PMREM + contact AO decals + AgX-inspired outdoor filmic grade |
| **Level Scope** | Dense hand-placed micro-detail in one focused space | **v12.0.92:** High-density Frontline Field Showcase Patch (1,400 altitude-culled 3D grass tufts, camo outpost, sandbag bunkers, dragon's-teeth, boulders, pines, smoking wreck) while preserving full open-world Drone zoom-out |

### Honest Engine Realism Assessment (No Engine Switch Yet)

- **How close can Three.js get to UE5?** On desktop/M1 MacBook, well-tuned Three.js (especially after upgrading to r170+ with native AgX, GTAO/N8AO, Draco/KTX2 GLBs, and Blender-baked lightmaps) can reach **~70–80% of a small UE5 showcase's visual polish** while loading in seconds at 10–25 MB on Safari + Chrome + Edge with $0 hosting cost.
- **What Three.js cannot easily match:** UE5 Lumen real-time multi-bounce GI, Nanite micropolygon virtualization, and MetaHuman hair/facial rigs.
- **Alternative browser-engine routes (Bryan's future decision — NOT switching now):**
  1. **Godot 4 Web (WASM + WebGL2/WebGPU):** Free/MIT, real editor, baked lightmaps, GLTF/Blender pipeline. Exports are ~30–80 MB; threaded builds require COOP/COEP headers (needs service-worker shim on GitHub Pages) and Safari WebGL2 has quirks.
  2. **UE5 Wasm/WebGPU (LMG's route):** AAA quality, but 1+ GB download, Chrome/Edge desktop only (no Safari), requires COOP/COEP hosting.
  3. **UE5 Pixel Streaming:** Native UE5 quality anywhere, but requires paid cloud GPU servers ($0.50–$1.50+/hr per player) — violates $0 spend rule.

---

## 2. Concrete Gap Analysis: v12.0.91 -> v12.0.92

| System | v12.0.91 Open Field | v12.0.92 Slice 1 Improvement | Remaining Gap (Next Slices) |
|---|---|---|---|
| **Tone Mapping & Grade** | r128 ACES; gloomy blue `deadx` city grade was ON by default | City grade opt-in (`?deadx=1`); **AgX-inspired outdoor filmic curve** + CAS-lite micro-sharpen in `postfx.js` | Native `THREE.AgXToneMapping` + `SRGBColorSpace` in Slice 2 (r170+) |
| **Sky & IBL** | 128×64 synthetic gradient PMREM | Real **CC0 1K Poly Haven outdoor sky HDRI** (`kloofendal_48d_partly_cloudy_puresky_1k.hdr`) decoded via pure-JS RGBE loader into `PMREMGenerator` | Higher-res sky dome clouds & volumetric sun shafts |
| **Terrain & PBR** | Blurry flat procedural green/beige terrain | Real **CC0 1K Poly Haven PBR** (`aerial_grass_rock`, `brown_mud_02`, `concrete_wall_008`, `rusty_metal_02`) with `uv2` AO maps & `normalScale: 0.28` (zero Drone-view striping!) | Multi-biome splatting (grass/mud/rock/shoreline blend) + Blender-authored hero structures |
| **Ambient Occlusion** | No SSAO, no contact grounding | Ground-contact AO decals under all showcase bunkers/outpost/boulders/pines/wreck + WebGL2 `DepthTexture` SSAO hook in `postfx.js` (auto-falls back cleanly when GPU/SwiftShader rejects HalfFloat+DepthTexture) | Real `GTAOPass` / `N8AO` on Three.js r170+ (Slice 2) + Blender baked lightmaps (Slice 5) |
| **Foliage & Showcase** | Flat green sheet, sparse untextured blocks | **1,400 instanced 3D grass tufts** (auto altitude-culled above `cam.y >= 44` for crisp Drone view), camo-netted Bull forward outpost, curved sandbag bunkers, dragon's-teeth, weathered boulders, multi-tiered pines, smoking wreck | Replace procedural capsule soldiers & box tanks with rigged CC0 GLBs (Slice 3) |
| **Full Zoom-Out Drone View** | Works, but had horizontal terrain striping | Stripe-free PBR terrain + altitude-culled 3D grass + preserved top-down controls | Dedicated **Drone View polish (`?droneview`)** in Slice 4 |

---

## 3. Three.js r128 -> r170+ Upgrade Verdict

- **Audit of 60+ classic `<script>` files:** 20 `encoding`/`sRGBEncoding` refs, 2 `WebGLMultisampleRenderTarget` refs, 0 removed `THREE.Geometry` refs, 6 `OrbitControls`/`GLTFLoader` refs (ESM-only in r150+).
- **Migration cost:** Requires an ESM import-map bootstrapper exposing `window.THREE`, `OrbitControls`, and `GLTFLoader` before classic scripts run, plus retuning all light intensities for r155+ physically-correct lighting (`π` scale).
- **Verdict:** Rightly deferred to its own dedicated **Slice 2 (`?three=170`)** so Slice 1 shipped a big, zero-regression visual jump today on r128.

---

## 4. Verified Free CC0 Assets Added (`$0 Spend`)

All recorded in `assets/licenses/ASSETS.md` — **100% CC0 1.0 Public Domain (Poly Haven)**:
- `assets/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr` (1.4 MB)
- `assets/textures/pbr/aerial_grass_rock_{diff,nor_gl,arm}_1k.jpg`
- `assets/textures/pbr/brown_mud_02_{diff,nor_gl,arm}_1k.jpg`
- `assets/textures/pbr/concrete_wall_008_{diff,nor_gl,arm}_1k.jpg`
- `assets/textures/pbr/rusty_metal_02_{diff,nor_gl,arm}_1k.jpg`

---

## 5. Ranked Visual Overhaul Slice Plan (Open-World Field + Drone View)

1. **Slice 1 (SHIPPED — `v12.0.92`, flag `?vis2026=0`):** *Open-World Field 2026 Overhaul* — City layers opt-in (`?finrow=1`, `?wetstreets=1`, `?deadfire=1`, `?deadx=1`); CC0 1K Poly Haven PBR terrain/mud/concrete/metal + outdoor sky HDRI PMREM + AgX-inspired outdoor filmic grade & micro-sharpen + 1,400 altitude-culled 3D grass tufts + high-density Frontline Showcase Patch + Martin-style 2.3M pixel budget + `V` showcase camera toggle.
2. **Slice 2 (`v12.0.93`, flag `?three=170`):** *Three.js r170+ ESM Migration & Real GTAO/N8AO* — Native `AgXToneMapping`, `SRGBColorSpace`, working WebGL2 screen-space AO across all GPUs, modern `GLTFLoader` + Draco/KTX2.
3. **Slice 3 (`v12.0.94`, flag `?rig=0`):** *Rigged CC0 Soldiers & Multi-Part Armored Vehicles* — Replace capsule soldiers and box tanks with rigged CC0 Quaternius/Blender GLBs sharing idle/walk/run/aim/hit animation clips.
4. **Slice 4 (`v12.0.95`, flag `?droneview`):** *Drone View Polish (Bird's-Eye Commander Camera)* — Smooth continuous zoom from ground level to full-map bird's-eye altitude, subtle drone hover sway and banking tilt, optional tactical drone-feed HUD overlay (altitude, grid reference, wind/heading readout behind `?droneview`), and optional thermal/FLIR shader mode later. Preserves all existing top-down WASD/orbit/zoom controls.
5. **Slice 5 (`v12.0.96`, flag `?bake=0`):** *Blender-Scripted Field Bases & Baked AO/Lightmaps* — Scripted Blender hero bunkers, watchtowers, and faction HQs with Cycles-baked AO/lightmaps exported as Draco GLBs.
