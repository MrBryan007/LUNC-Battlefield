# LMG games: public technical analysis

Checked December 30, 2026. Only public pages and the client files they load were read. No login, purchase, member area, or admin area was accessed. No desktop download was fetched or run, and no code was copied into LUNC Battlefield.

**Confirmed** means shown by public code, files, or headers. **Creator says** means LMG's own public description. **Inferred** means a reasonable conclusion without direct proof. Unless noted, fighting-game evidence is from Boyz n the Hood Squabble Up, saved under `/workspace/lmg-games-analysis/sites/boyznthehoodgame.com/assets/`.

## 1. Martin Apartment Tour (priority)

Martin is an **Unreal Engine** game compiled to **WebAssembly** and drawn with **WebGPU**. It is a different engine from the 2D fighting games and from LUNC Battlefield's Three.js. The reel frame saved earlier shows an in-game interaction prompt ("E Start PlayStation"), consistent with real gameplay; the reel itself was not fully rewatched for this analysis.

| Layer | What he uses | Evidence |
|---|---|---|
| Engine (confirmed) | Unreal Engine, project `MartinApartment`, Shipping build | `/martin/`: `<meta name="ue-project" content="MartinApartment">`. The manifest lists `MartinApartment/Binaries/Wasm/MartinApartment-Wasm-Shipping.js` and a matching `.wasm`. |
| Engine version | Unreal Engine 5.9 (creator says, for his general 3D course) | Public course script `0inb6gfb8qpmj.js`: `toolKit:"Claude Code or Codex, Blender, Unreal Engine 5.9, Tripo, Meshy"`. The game files inspected did not state the exact engine version. |
| Rendering (confirmed) | WebGPU, forward and deferred tiers, BC-compressed textures | `/martin/wasm-tiers.json`: `"shaderPlatforms": ["ES3_1", "ES3_1_DEFERRED"]`. `wasm-compat.js`: "draws with WebGPU; textures are cooked to the desktop BC formats only". |
| Multithreading (confirmed) | Emscripten threads and SharedArrayBuffer, enabled by cross-origin isolation | `wasm-compat.js`: "-m64 -pthread -msimd128, a 1 GB heap growing to 4 GB". Headers: `cross-origin-opener-policy: same-origin`, `cross-origin-embedder-policy: require-corp`. |
| Game assets (confirmed) | Cooked Unreal containers, not web glTF files | `/martin/wasm-manifest.json` lists `MartinApartment-Wasm.pak` (40.6 MB), `.ucas` (997.8 MB), and `.utoc`. The `.utoc` names compressed storage using `Oodle`. No evidence that the deployed apartment uses GLB, Draco, or KTX2. |
| Scale (confirmed) | About 1.20 GB across cache manifest entries; landing page says allow 1.3 GB | The engine WASM is 149.2 MB, or 35.6 MB with Brotli. |
| Resolution (confirmed) | Two quality modes with pixel budgets | `/view.js`: `const maxPixels=mode==='detail'?2304000:1296000;`, with scale caps of 1.2 and 0.85. |
| Caching and startup (confirmed) | Service worker cache, ranged reads, shader prewarming during download | `wasm-prewarm.js`: "The page's WebGPU device and shader prewarm, made while the game downloads". `wasm-cache.json` lists sizes and SHA-1 hashes. |
| Desktop versions (confirmed) | Separate ZIP downloads for Mac Apple silicon and Windows x64 | HEAD only: `/download/mac.zip` is 2.25 GB; `/download/win.zip` is 1.43 GB. The page says Windows runs locally in Chrome after extraction, and the Mac app is signed but not notarized. |
| Controls guide (confirmed) | Google model-viewer 4.4.0, which bundles Three.js r183, displaying GLB files | This viewer is only for the keyboard and controller help dialog. It does not render the apartment. |

### Characters, environment, and lighting

- **Characters (confirmed):** the public `MartinApartment-Wasm.utoc` directory names `Characters`, `MetaHumans`, `SKM_MHC_Host_BodyMesh.uasset`, `SKM_MHC_Host_FaceMesh_DNA.uasset`, `ABP_Face.uasset`, and `GR_Apt41_B16` hair grooms. These are Epic MetaHuman characters.
- **Animation (confirmed names):** `Tour_BS_Idle_Walk_Run.uasset`, `Tour_MF_Unarmed_Walk_Fwd.uasset`, directional walk animations, `Tour_MM_Jump.uasset`, `RTG_Tour.uasset`, and `IK_Motion.uasset`. Inferred meaning: Unreal's standard mannequin locomotion clips are blended by movement and retargeted onto the MetaHuman body. The clips themselves were not opened.
- **Environment (confirmed names):** static meshes are divided into rooms and pieces, such as `SM_Shell_DiningFloor`, `SM_Windows_BedroomA0Sash0`, and `SM_Kitchen_FreezerDoor`. Textures include color, normal, and roughness maps, for example `T_black_oak_veneer_Diffuse` and `T_leather_white_nor_dx`. The two maps listed are `Entry.umap` and `MartinApartment.umap`.
- **Lighting:** the deferred shader prewarm list includes `LightGridInjectionCS` and `HistogramEyeAdaptationCS`, which are runtime lighting and automatic exposure passes. There are also `T_BedBounce.uasset`, `T_SofaBounce.uasset`, and `S_BoxReflectionCapture.uasset`. Inferred: runtime lights and exposure are combined with some prepared bounce or reflection data. The exact bake setup could not be confirmed from filenames. The engine tier is mobile-style ES3.1, so Lumen should not be assumed.
- **TV console (confirmed):** `/arcade/player.js` runs a PrBoom engine in a web worker and loads `Doom.wad` ("Freedoom" credits are on the landing page). It shares frames with Unreal through shared memory.
- **Free library models (confirmed):** the PlayStation and its controller came from Sketchfab under CC BY 4.0 through the Allen Institute for AI Objaverse collection (`/arcade/Hardware.txt`). The control-guide models are also CC BY Sketchfab models.

### How a scene this detailed was likely produced

Creator says, in the public curriculum at https://gamesbylmg.com/course and its public script: an AI agent (Claude Code or Codex) runs repeatable headless **Blender** scripts to make models, then imports and places them in Unreal by script. The artist replaces grey boxes with scanned surfaces from **Fab**. Characters start as a turnaround image, become 3D models through **Tripo** (four views) or **Meshy** (one image, plus rigging), and are checked in Blender. The apartment's MetaHuman files show that Martin specifically uses MetaHumans; the course has a lesson called "MetaHumans: what they cost us".

**Inferred:** Martin likely combines scripted Blender geometry for walls, floors, and windows, textured materials and library or generated props, and MetaHuman characters. The public files do not identify which tool made each piece of furniture.

The Instagram claim "I Built 8 Games with GPT 6.3 Astra On My Livestream" was relayed by the parent task and not independently checked. LMG's YouTube channel does list "I Made a Short Horror Film WIth GPT 6.3 Astra & Unreal Engine! (Red Tape)". That shows he uses GPT 6.3 Astra with Unreal, but it does not confirm that this model built Martin. Martin contains files under `Plugins/Experimental/ToolsetRegistry`, which is too weak to prove AI authorship.

## 2. Fighting games stack

All five inspected fighting games (Boyz n the Hood, Boondocks Brawl, Friday Fighters, Don't Be a Menace, Halloween Horror) are custom 2D Canvas engines sharing one template. No Phaser, PixiJS, or Three.js was found in the Boyz chunks.

| Layer | What he uses | Evidence |
|---|---|---|
| Build (confirmed) | Vite ES modules, minified, with hashed filenames | `online.DSX6r6TD.js` starts with `const __vite__mapDeps=`. The course calls the starting point `fighter-game-template`. |
| Rendering (confirmed) | Canvas 2D | `usable-image.Bkh6zxao.js`: `const a=e.getContext("2d");a.imageSmoothingEnabled=!0`. No WebGL context was found in the Boyz chunks. |
| Resolution (confirmed) | Logical 640 by 360, scaled to the device | `stages.CyPr7JKs.js`: `const Oe=640,Le=360`, imported as the canvas width and height in `usable-image`. Scaling uses `window.devicePixelRatio`, capped at 1280 pixels wide on touch devices and 3840 otherwise. |
| Game loop (confirmed) | requestAnimationFrame rendering, fixed 60 Hz simulation | `stages.CyPr7JKs.js`: `Xe=16.666666666666668,qe=4`, exported as the default step and step limit. `selection-stage.CDtbnwin.js`: `for(;s>=t&&r<i;)e(),s-=t,r++;`. A stalled frame adds at most 100 ms, and excess backlog is discarded. |
| Input (confirmed) | Keyboard, touch controls, and gamepads; each player's input is a bit mask | `usable-image.Bkh6zxao.js`: `const g={left:1,right:2,up:4,down:8,block:16,lp:32,...}`. |
| Frame data (confirmed) | Each move has wind-up, active, and recovery phases plus a rectangular hitbox | `usable-image.Bkh6zxao.js`: `lp:{wind:3,active:3,rec:7,hb:[14,-122,56,26],dmg:45,lvl:"L"}`. Light hit: `L:{hitstun:14,blockstun:9,hitstop:5,push:3.2}`. |
| Collision (confirmed) | Rectangles mirrored according to facing direction | `hitbox(){...return{rect:{x:this.facing===1?this.x+t:this.x-t-i,y:E+s,w:i,h:a}...`. |
| Damage (confirmed) | Combo scaling, counter bonus, and stale-move reduction | `const ke=e=>e<=2?1:e<=4?.8:e<=6?.6:e<=9?.45:.35;`. |
| Input buffering (confirmed) | New button presses are remembered for 7 ticks; a second direction tap within 12 ticks is a dash | `this.buf.set(i,Us)`; resolved constants are 7 and 12, from `stages.CyPr7JKs.js`. |
| CPU AI (confirmed) | Rule-based AI with seeded randomness, per-character style, and four difficulty levels | `fight.MmsS9vpm.js`: `{name:"EASY",react:20,block:.12,antiAir:.08,...}` through `{name:"OG",react:4,block:.82,...}`. Styles use aggression, zoning, and jumpiness. A newer AI is also present. No machine-learning model was seen. |
| Audio (confirmed) | Web Audio API with separate music and voice gain; MP3 music and voices, WAV effects | `recorder.h4X_3Vdl.js`: `this.ctx=new AudioContext,this.musicGain=this.ctx.createGain()`. |
| Recording (confirmed) | Built-in gameplay recorder, landscape or vertical 9:16 | `MediaRecorder` in `recorder.h4X_3Vdl.js`; `selection-stage` draws `REC ... 9:16` or `16:9`. |
| Online (confirmed) | PeerJS WebRTC, same-origin matchmaking API, Convex relay | See section 3. |
| Cloud audio and settings (confirmed) | Convex HTTP endpoints | `cloud.CtnVHDHF.js`: `https://impartial-butterfly-430.convex.site`, reading `/audio/library`. Separate Convex deployments are named in Friday, Don't Be a Menace, and Halloween Horror. |
| Hosting | Cloudflare Workers, strongly indicated | Boyz code allows analytics on `boyz-n-the-hood-squabble-up.ajwestfield8889.workers.dev`. Missing-file responses include `Server-Timing: ... cfWorker;dur=...`, and every site reports `server: cloudflare`. The games also serve same-origin `/api/...` routes. Using static assets with Workers is inferred; the exact deployment configuration is not public. No evidence specifically identifies Cloudflare Pages or R2 for the game files. |
| Analytics (confirmed) | Cloudflare Web Analytics and first-party traffic and presence endpoints | Homepage loads `static.cloudflareinsights.com/beacon.min.js`. `runtime.n2OBK3U5.js` posts to `/api/traffic` and respects Do Not Track and Global Privacy Control. `/api/presence` tracks active players. |
| Monetization support (confirmed) | Optional Buy Me a Coffee donations and Google AdSense settings | `client.8S6Z67e5.js` validates `donationUrl`, `adsensePublisherId`, and `adsEnabled`. The code does not prove ads are currently displayed. |
| Main site (confirmed) | Next.js with Turbopack, served through OpenNext on Cloudflare; Clerk for accounts | `gamesbylmg.com` response: `x-opennext-cache: HIT`, `x-nextjs-prerender: 1`, `x-clerk-auth-status: signed-out`. Its public files also mention Convex and a Cloudflare `r2.dev` address. |
| Authorship and licenses | Creator credits Claude Code or Codex | The inspected fighting-game bundles contain no Claude or Codex comments. Creator attribution is on https://gamesbylmg.com/. PeerJS is identifiable by its library strings. The Martin control viewer carries Three.js MIT license notices. |
| Source maps (confirmed for checked files) | Not publicly served | No `sourceMappingURL` comments were found in saved files or map files in the offline manifests. HEAD requests for the five fighting-game entry maps, two Martin maps, and one main-site map all returned 404. |

Boyz's game unregisters existing service workers. Its `offline-manifest.json` still exists as a file inventory. Some other game homepages link web app manifests.

### Loading and chunks

Boyz entry: `/assets/game.BGzLYhr9.js`. Its HTML has 25 `modulepreload` links, covering nearly all gameplay code: stages, cloud, client, preload-helper, support, runtime, usable-image, custom-voices, recorder, selection-stage, people, matchup, director, render, fight-transition, fight, results, story, policy, owner-session, presence-view, menus, online, model, and modulepreload-polyfill.

Dynamic imports are consistent across all five games:
- `online` loads `bundler.DlcZw9PZ.js`, which contains PeerJS; the same filename is used by all five sites.
- `online` loads `ranked-relay.*.js`, which contains the Convex client.
- `runtime` and `support` load `qr.*.js` for QR codes.

The preload counts are 25 for Boyz, 26 for Don't Be a Menace, and 18 for Halloween Horror. Full lists are in `fight-summary.txt` and `edges-*.json`. The offline manifests also list admin and review chunks, such as `ownerDashboard`; those were not fetched.

## 3. How online play works

1. **Private rooms (confirmed):** one player creates a four-letter code. `online.DSX6r6TD.js` creates a PeerJS peer named from that code, and the guest connects with `reliable:!0`. PeerJS uses its default signaling server, `0.peerjs.com`. Game traffic then goes browser to browser over WebRTC. The game supplies Google and Cloudflare STUN servers only: `stun:stun.l.google.com:19302` and `stun:stun.cloudflare.com:3478`. The PeerJS library itself contains default PeerJS TURN servers, but the game passes its own ICE server list. Private rooms therefore can fail on restrictive networks, which the game's error message acknowledges.
2. **Matchmaking (confirmed):** the game creates an anonymous player profile in local storage and sends POST requests to same-origin `/api/ranked`, for operations such as `register`, `search`, `heartbeat`, `begin`, and `report`. Search includes a build identifier, `boyz-5-net29-relay1`, so incompatible versions are not paired. Because this API sits behind Cloudflare Workers, a Worker is the likely implementation; whether it uses Durable Objects is unknown.
3. **Ranked connection (confirmed):** ranked matches also try a direct PeerJS connection. After 12 seconds, or on failure, they use a relay. `ranked-relay.Cow7f2Zs.js` calls `relayOpen` and receives a Convex address. The client subscribes with `rankedRelay.watch` and sends with `rankedRelay.update`. This fallback uses **Convex**, not Supabase, Firebase, or Trystero.
4. **Starting a match (confirmed):** peers send only small control and input messages: `hello`, `ready`, fighter and stage selection, `start` with a shared random seed, `in` input messages, `sum` checksums, and `bye`. Both browsers run the same simulation locally.
5. **Rollback (confirmed for Boyz, Don't Be a Menace, and Halloween Horror):** `online.DSX6r6TD.js` keeps `snaps` of game state. It predicts a missing remote input by repeating the last confirmed input. If the real input differs, it restores the saved state and reruns the frames: `e.load(this.snaps.get(t)),this.rollbacks++`. The normal setting is 2 ticks of input delay and up to 8 ticks of rollback; the alternate setting used for delayed transports is 4 and 12. If a player gets farther ahead than that limit, the game waits. Frame-advantage information slows a player who is running ahead.
6. **Desync detection (confirmed):** every 120 ticks the game hashes its state and compares FNV-based checksums. A mismatch shows "DESYNC DETECTED". Ranked results are reported with a replay.

**Correction to the general picture:** Boondocks Brawl and Friday Fighters still ship an older online sync. Their online chunks have no saved snapshots, and each waits for the other player's input: `get waiting(){return!this.theirs.has(this.frame)}`. That is delayed lockstep, with a default delay of 3, rather than rollback. They still compare checksums.

## 4. Animation pipeline and shipped assets

The creator's public curriculum describes this process:
1. Write the plan with Claude Code or Codex, starting from his fighting-game template.
2. Generate one approved character turnaround with **Nano Banana**, using a Gemini key.
3. Generate poses on pure green, `#00FF00`.
4. Generate 12-second AI video moves and extract frames at 24 fps. His listed 2D toolkit is "Claude Code, Codex, Nano Banana, fal.ai, Kie AI, Higgsfield". The public material does not say which specific video model generates each clip.
5. Split clips into movement and attack phases and tune hitboxes.

What the shipped files show:
- Boyz `/sprites/sprite-meta.json` contains **26,059** frame records for 23 fighter sets plus props, grouped into about 1,314 named animations. Each fighter set has roughly 1,000 to 1,175 frames.
- For Brandi, idle has 65 frames, walk 31, dash 11, crouch 23, block 27, and Ultra 180. A jab is split into 8 wind-up, 5 active, and 32 recovery frames. A 12-second clip at 24 fps would contain 288 frames; the shipped animations are shorter segments. Inferred: the generator clips are trimmed into phases, though the trimming process itself is not visible.
- Each frame stores dimensions and alignment: `{"w":370,"h":448,"ax":45,"fy":446,...}`, with `pxPerUnit:4`. These anchors keep the fighter's feet and body in a stable position.
- Frames are packed into **3,055 WebP atlas sheets**. `/atlas/index.json` maps each frame to a sheet and position, for example `"brandi/brandi_big-2": [0,376,2]`. Even and odd frames go into separate sheets named like `brandi_big.e0.webp` and `brandi_big.o0.webp`.
- `recorder.h4X_3Vdl.js` cuts atlas frames into individual bitmaps, releases frames for fighters that are not in the match, and falls back to an individual WebP if a frame is not in an atlas.
- Animation playback defaults to 24 fps while combat runs at 60 Hz: `t.tick*(s.fps??24)/60`. Attacks instead stretch their frames across the attack's duration. Walking can advance according to distance traveled using `stride`. Some animations have a `map` that repeats frames to change pacing.
- Stages are WebP stills plus looping MP4 videos. Finishers, celebrations, and cutscenes are also MP4.
- Boyz's full offline inventory is about **1.28 GB**, including separate copies in both the individual-sprite folder and the atlas folder. The game loads assets progressively, so this is not necessarily the initial download.

| Game | Sprite metadata frames | Total listed in offline manifest | Music source recorded in audio manifest |
|---|---:|---:|---|
| Boyz n the Hood | 26,059 | 1,284 MB | fal, Google Lyria 3.5 |
| Boondocks Brawl | 3,152 | 271 MB | Suno V5.5 |
| Friday Fighters | 2,987 | 415 MB | Suno V6 and V5.5 |
| Don't Be a Menace | 25,627 | 850 MB | Mostly hybrid film soundtrack plus fal Stable Audio 2.5 drums; one original recording |
| Halloween Horror | 20,395 | 1,114 MB | Suno V6 |

Example from Boyz `/audio/manifest.json`: `"source":"fal","model":"google/lyria-3.5"`, with recorded cost, prompt, loop duration, and loudness. The other games' sprite metadata uses different naming in places, so per-animation counts were only analyzed in detail for Boyz.

`/robots.txt` on the main site contains only comments describing Cloudflare content signals. `/sitemap.xml`, `/sitemap-0.xml`, and `/sitemap_index.xml` returned nothing. No public page inspected named ElevenLabs, Kling, or Veo as part of his workflow.

## 5. Free techniques for LUNC Battlefield

These are independent recommendations. LUNC already has quality tiers, LOD, glTF loading, and CC0 rigged soldiers, so most of these extend existing modules.

1. **Build one detailed street or interior with scripted Blender.** Keep Three.js r128. Have Bryan's coding agent write a Python script that runs Blender headlessly to generate walls, windows, props, and placement, then export GLB into the existing `js/asset-loader.js` pipeline. Repeatable scripts are easier to revise than hand-edited scenes. Use the same review loop LMG teaches: capture four unlit views and one in-game view before accepting a model.
2. **Use free textured materials and licensed models.** Add Poly Haven or ambientCG CC0 textures to `js/materials.js`, and use Sketchfab CC BY or CC0 props while recording attribution in `docs/ASSET-LICENSES.md`. Blender can bake static indoor lighting and ambient occlusion into a lightmap, which Three.js r128 materials can display through `lightMap`. This gives much of the Martin look without moving to Unreal or requiring WebGPU.
3. **Use shared skeletal animations.** Put all human characters on one rig and drive idle, walk, and run through Three.js `AnimationMixer`, crossfading clips by speed. Free sources include Quaternius and Kenney, and Blender can retarget animations. Keep the existing baked-pose instancing for large crowds and use full skeletal animation only for nearby or player-controlled characters.
4. **Cap the rendered pixel count and preload in stages.** Extend `js/quality.js` with a total pixel budget like Martin's 2.3 million or 1.3 million pixels, which helps on large high-DPI screens. Load the playable area first and defer large assets. Call `renderer.compile(scene, camera)`, available in r128, during the loading screen to reduce first-use shader stutter.
5. **Separate combat timing from visuals.** Define attacks and enemy actions as data with wind-up, active, and recovery ticks, and let animation follow those phases. Add a short input buffer of about 6 to 8 ticks and seeded randomness for enemy decisions. A fixed simulation step also makes replays and debugging easier.
6. **Add private multiplayer only if needed, at no hosting cost.** For two friends, PeerJS can connect browsers directly using its public signaling service. For ranked or many-player play, a Cloudflare Workers and Durable Objects backend has a free allowance and suits an authoritative RTS better than full rollback. LUNC is currently on GitHub Pages, which cannot set the cross-origin isolation headers Martin uses; LUNC does not need those headers.
7. **Add a built-in clip recorder.** Capture the WebGL canvas with `captureStream()` and `MediaRecorder`, mixing in game audio, to record vertical clips for promotion. Three.js needs `preserveDrawingBuffer` or capture immediately after rendering for this to work reliably.

Avoid copying his use of recognizable shows, film dialogue, or existing music. Original characters and properly licensed audio are safer if LUNC ever earns money.
