# LUNC Battlefield — Asset licenses (v9.3)

## Summary

**All shipped 3D models in this repository are original procedural geometry** authored for LUNC Battlefield (tiny box meshes written by `tools/make-tiny-glbs.js`).

- **No third-party game assets** (no Newhedge, StarCraft, Age of Empires, Command & Conquer, Warcraft, or any commercial RTS packs).
- **No unclear-license web models** downloaded into this tree.
- Procedural unit / structure / terrain / environment builders in `js/` remain the **SAFE FALLBACK forever**.

## Files present (original)

| Path | Source | License |
| --- | --- | --- |
| `assets/models/units/*.glb` | Original tiny box GLB (smoke test) | Project original — MrBryan007 / LUNC Battlefield |
| `assets/models/vehicles/*.glb` | Original tiny box GLB (smoke test) | Project original |
| `assets/models/artillery/*.glb` | Original tiny box GLB (smoke test) | Project original |
| `assets/models/structures/*.glb` | Original tiny box GLB (smoke test) | Project original |
| `assets/models/props/*.glb` | Original tiny box GLB (smoke test) | Project original |
| `assets/textures/` | Empty (placeholder) | N/A |
| `tools/make-tiny-glbs.js` | Original GLB writer | Project original |

These GLBs are **pipeline placeholders** (~1.2 KB each), not production art. Replace only with clear-license or original authored content.

## Third-party models

**None yet.**

When adding future assets, record: filename, author, license URL, and whether commercial use / modification is allowed. Reject anything that copies another RTS title’s meshes, textures, or UI.

## Runtime policy

Missing or failed loads → procedural fallback. Never black-screen. Never remove armies because an asset failed.

## v10 additions (all original, generated at runtime — no downloads)

| Item | Source | License |
| --- | --- | --- |
| Terrain detail albedo + normal map, smoke puff, soft glow, blob / strip masks (`js/proctex.js`) | Procedural canvas value-noise, authored for LUNC Battlefield | Project original |
| Sky dome shader, horizon ridges, ground skirt, sky env map (`js/atmosphere.js`) | Procedural | Project original |
| Post-processing shaders — bloom, FXAA-lite, grade (`js/postfx.js`) | Written for this project (standard published techniques: dual-Kawase blur, FXAA-style edge blend) | Project original |
| All sound effects (`js/sfx.js`) | Synthesized live with WebAudio (noise + oscillators) | Project original |
| Fonts | Inter + Rajdhani via Google Fonts (already used since v8) | SIL Open Font License 1.1 |
| Three.js r128 + OrbitControls/GLTFLoader (CDN, unchanged) | three.js authors | MIT |

No textures, models, or audio files were added to the repo.

## Third-Party CC0 Assets Added in v12.0.92 (Poly Haven — CC0 1.0 Public Domain)

All files below are **CC0 1.0 Universal (Public Domain)** from [Poly Haven](https://polyhaven.com/license): commercial use and modification allowed with zero restrictions. Procedural fallbacks remain active if any file fails to load.

| Path | Source Asset | License |
| --- | --- | --- |
| `assets/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr` | Poly Haven — Kloofendal 48d Partly Cloudy (Pure Sky) | CC0 1.0 Public Domain (https://polyhaven.com/license) |
| `assets/textures/pbr/aerial_grass_rock_{diff,nor_gl,arm}_1k.jpg` | Poly Haven — Aerial Grass Rock (1K) | CC0 1.0 Public Domain |
| `assets/textures/pbr/brown_mud_02_{diff,nor_gl,arm}_1k.jpg` | Poly Haven — Brown Mud 02 (1K) | CC0 1.0 Public Domain |
| `assets/textures/pbr/concrete_wall_008_{diff,nor_gl,arm}_1k.jpg` | Poly Haven — Concrete Wall 008 (1K) | CC0 1.0 Public Domain |
| `assets/textures/pbr/rusty_metal_02_{diff,nor_gl,arm}_1k.jpg` | Poly Haven — Rusty Metal 02 (1K) | CC0 1.0 Public Domain |

### v12.0.93 — REALISM MODELS (2026-12-30, branch `ai/2026-12-30-vis2`)

| Local path | Asset | Source | License |
|---|---|---|---|
| `assets/textures/pbr/leafy_grass_{diff,nor_gl,arm}_1k.jpg` | Leafy Grass 1K PBR (albedo, OpenGL normal, ARM) | [Poly Haven — leafy_grass](https://polyhaven.com/a/leafy_grass) | CC0 1.0 Public Domain |
| `assets/textures/pbr/pine_bark_{diff,nor_gl,arm}_1k.jpg` | Pine Bark 1K PBR (albedo, OpenGL normal, ARM) | [Poly Haven — pine_bark](https://polyhaven.com/a/pine_bark) | CC0 1.0 Public Domain |
| `assets/models/vis2026/soldier_rigged.glb` | Rigged human soldier (`Soldier.glb`, 2.1 MB, skeletal Idle/Walk/Run) | [Three.js official examples — Soldier.glb](https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Soldier.glb) (origin: Adobe Mixamo) | MIT (Three.js examples) / Adobe Mixamo royalty-free |
## Audio (v12.0.92-sfx REAL SFX)

assets/audio/*.mp3: CC0 recordings (OpenGameArt: Free Firearm Sound Library, Thimras, Joth, EZduzziteh, NenadSimic, pauliuw, qubodup, BMacZero, bart, Luke.RUSTLTD, isaiah658, AntumDeluge; plinkfx) plus original synthesis. Per-file source, author and license: assets/audio/ATTRIBUTIONS.md.

### v12.0.94 — FIELD KIT (2026-12-31)
No new files. `js/fx/kit-camo.js` recolors the existing `assets/models/vis2026/soldier_rigged.glb` diffuse texture in the browser at load time (procedural faction camo and insignia). The source model's license is listed above.

### v12.0.100 — CHARACTER PHOTO MODE (2026-12-31)
No new third-party binary assets added. `js/fx/photo-mode.js` builds Hero Bull (`BULL-01`) and Hero Bear (`BEAR-01`) by combining:
- Existing `assets/models/vis2026/soldier_rigged.glb` (MIT Three.js examples / Adobe Mixamo royalty-free, already logged under v12.0.93 above) for the rigged base body and Idle animation.
- Existing `assets/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr` (CC0 1.0 Public Domain, Poly Haven, already logged under v12.0.92 above) for portrait IBL and eye/metal reflections.
- Original procedural geometry and canvas-generated PBR maps (1024×1024 skin albedo/micro-pore normal/roughness, 512×512 radial iris, alpha hair/beard/eyebrow strand cards, woven fabric normal maps, stamped metal dog-tag bump/albedo, and faction crest patches) created in-repo under the project license.


## v12.0.103 compressed PBR textures (2027-01-01)

| File | Author | License | Source URL | Modifications |
| --- | --- | --- | --- | --- |
| `assets/textures/pbr/{aerial_grass_rock,brown_mud_02,concrete_wall_008,rusty_metal_02,leafy_grass,pine_bark}_{diff,nor_gl,arm}_1k.webp` | Poly Haven | CC0 1.0 Public Domain | https://polyhaven.com/a/leafy_grass (and the other Poly Haven textures listed in `assets/licenses/ASSETS.md`) | Re-encoded locally with Pillow at original 1024×1024 size; quality 85 for diffuse/ARM, 92 for normal maps. Original JPGs retained as fallback. |
