# AI-built games: build notes for LUNC Battlefield

Research date: Wednesday, Dec 30, 2026 (PT). Requested by Bryan: "Can you find all these ai created games and take notes from their builds".

Sources:
1. getintoai, "18 games built with AI": https://www.instagram.com/p/DhjEfQvGCzN/ (posted Dec 29, 2026)
2. Carousel Bryan linked as the "Dead Avenue" reference: https://www.instagram.com/p/DhQ8lrnEY0r/ (posted by **metav3rse**, Dec 22, 2026, not getintoai). The 15 slides are saved in /workspace/lunc-style-ref/.

Nothing here was committed or pushed. This file is the only repo file this research wrote.

---

## 0. How far the sources could be read

- **Post 2 (metav3rse carousel):** all 15 slides were read from the saved PNGs. The caption is tagged #higgsfieldpartner. Several commenters say the clips look like AI-generated video rather than engine gameplay ("This is just video generating there is no game engine running any of this"). For most of these builds, Higgsfield later posted a separate "light web version" that runs in the browser. Those web builds are what we can actually inspect.
- **Post 1 (getintoai "18 games"):** Instagram only serves the cover slide and the caption without a login. The cover reads: "Dune meets slither.io in this multiplayer game, made in 2 days with Opus 5.6 and zero game dev knowledge. Video: @deni_ersht on X". The caption names the Dune game (2 days), a 3D space shooter (22 minutes, 164 KB), a chicken-on-a-highway game, Defilade (solo-dev RTS, #1 on Steam) and the tools "Claude Opus 5.6 and GPT-6.3 Astra".
  - The other slides could not be viewed. WebFetch got a 403, the embed page showed a login wall, and the Wayback Machine returned 502.
  - A sister post by **evolving.ai** the same day (https://www.instagram.com/p/Dhh-Z7VgG28/) has almost the same caption and lists its video credits on X: @deni_ersht, @cabinw, @Leo_Elory, @brandongalang, @MengTo, @jankrom123, @woodxbt, @disco_tig, @mattshumer_, xQc (via alexmichael), @vib3coded, @kevin_t_ngo, @0xnickonchain, @RasterRain, @OpenAI.
  - The games below for post 1 are matched from that credit list plus the examples named in Bryan's earlier message. **They are a best-effort match, not a confirmed slide list.** Treat any game marked "likely" as unconfirmed.

Link checks were done with curl on Dec 30, 2026. "Loads" means HTTP 200.

---

## Part A: metav3rse carousel (post 2), slide by slide

### Slide 1: cover
"CLAUDE OPUS 5.6 JUST DROPPED AND PEOPLE ARE ALREADY BUILDING VIDEO GAMES WITH INSANE GRAPHICS IN HOURS". No game.

### Slide 2: "Open-world game" → **Dust Crown**
- **Slide text:** "With Claude Opus 5.6, Higgsfield MCP, Blender and Unreal Engine, the team built a world with 6,580 objects, 779 NPCs and custom vehicle physics in eight hours." Badge: HIGGSFIELD / OPUS 5.6. HUD shows "TALLOW RUIN", a cargo trike, and "JUMP STAGE TO THE BEACON".
- **Creator:** Higgsfield AI (@higgsfield_ai). Source post: https://x.com/higgsfield_ai/status/2135126951614689371 (Dec 21, 2026). It says: "Claude Opus 5.6 + Higgsfield MCP + Blender + Unreal Engine = AAA-level open-world game … 8 hours of work and 171 million tokens".
- **Play (light web version):** https://dust-crown.higgsfield.app/ (loads). Higgsfield linked it as "a light web version": https://x.com/higgsfield_ai/status/2135514975624126835
- **What the web build is:** a three-wheeled cargo bike carries a lamp glass up through a city built into a dam, with a dust storm behind. Source: https://neongamewall.com/game/dust-crown
- **Tech seen in the web build's public code:** Three.js. It references WebGPURenderer (with a WebGL2 path), KTX2 compressed textures, lightmaps, probes, planar reflectors, SSR, TAA, bloom, AgX/ACES tone mapping and heavy fog. Asset packs total about 325 MB compressed. NeonGameWall measured about 100 MB before Start and says Auto picked Ultra on an RTX 2080 Super.
- **Takeaway:** the showcased Unreal/Blender build and the browser build are different things. The browser version keeps the look with baked lighting (lightmaps), compressed textures and quality tiers.

### Slide 3: "Sci-fi mech combat" → likely **Salt Line** (not confirmed)
- **Slide text:** "In this third-person game built with Opus 5.6, you fly through mountain passes and blast the armor off a boss in a fight that unfolds in several phases." Objective text reads "ENTER THE VESPER".
- **Possible match:** https://salt-line.higgsfield.app/ (loads). Higgsfield posted it as a "light web version" reply (https://x.com/higgsfield_ai/status/2135508522796548190) under a post saying "Claude Opus 5.6 + Blender + Python + Higgsfield MCP, 8 hours from prompt to gameplay" (https://x.com/higgsfield_ai/status/2135151626411536883).
- **Evidence from its public code:** Three.js modules. Strings include "colossus", boss phases, "MAN THE HARPOON", "BREAK FELLER 9 - USE THE HARPOON", "SHOOT THE SHACKLES", machines, drones and a storm. Rendering references include SSR, bloom, probes, KTX2 and Draco, plus wet surfaces. Asset packs total about 49 MB compressed.
- **Confidence:** medium-low. Nothing ties the name "Salt Line" to the mech slide directly. Don't present it as confirmed.

### Slide 4: "A race across two worlds" → **Apex Shift**
- **Slide text:** "Opus 5.6 built this racing game in seven hours from one prompt. Drive through a tunnel and the coastal highway turns into a futuristic city on the next lap." Cockpit view.
- **Creator:** Higgsfield AI. Post: https://x.com/higgsfield_ai/status/2135155048070230497. The prompt asked for "an open-world racing game in Unreal Engine where the entire world changes between laps", with Higgsfield MCP for assets, Blender for modeling, and rendering "on an RTX PRO 6000 via Higgsfield GPU Harness".
- **Play (light web version):** https://apex-shift-game.higgsfield.app/ (loads). Asset packs total about 1.25 GB compressed across 7 packs, so this is a heavy download. It streams by pack.
- **Takeaway:** a world that changes state between laps (sunset coast, then neon city) is a strong "theater switch" idea. The asset weight is a warning for phones.

### Slide 5: Axultan's city build (first-person alley, "SALT LAMP ROW")
- **Slide text (screenshot of @axultan):** "I wanted to see how far we can push Claude Opus 5.6 to build an AAA-level game. We spent 148 MILLION tokens at @higgsfield building an entire city in a single Blender scene. > 10,960 individual objects > 29 million unique triangles > 2,231 light sources." Credits: "Claude Opus 5.6 for code and orchestration, Higgsfield MCP for asset generation, Blender for 3D modeling and animation, Python for physics and Higgsfield GPUs for 4K rendering". "after 10 hours of work".
- **Source:** https://x.com/axultan/status/2135136532034093296
- **Play link:** none found. This looks like an offline Blender/rendered build, not a browser game.
- **Takeaway:** the density comes from thousands of light sources and props in one scene. In a browser we fake that with baked lightmaps and emissive materials, not 2,231 real lights.

### Slide 6: "Runner game" → likely **Backbone**
- **Slide text:** "Adil Alimzhanov used 142 million tokens to build this runner game with Claude Opus 5.6 and Higgsfield MCP." HUD shows speed in km/h and "LANDING x3".
- **Source:** https://x.com/adilinthewild/status/2135155592172052950 (Adil Alimzhanov, Dec 21, 2026)
- **Possible play link:** https://backbone.higgsfield.app/ (loads). Its public code is a Three.js runner: hero "RUNNER", wall runs, slides, "SLIDE UNDER", surge, a "levi" (leviathan) creature, wrecks and a cloud sea. It uses KTX2 + meshopt/Draco, AgX tone mapping, bloom and probes. Asset pack about 159 MB compressed. It lists keyboard, gamepad and touch controls.
- **Confidence:** medium. The runner mechanics match, but no source names Backbone as Adil's game.

### Slide 7: "Zombie shooter" → **Dead Avenue** (Bryan's style target)
- **Slide text:** "A webcam tracks each hand separately in this Opus 5.6 game. You can aim and fire one gun while reloading the other." Logo "DEAD AVENUE". Badge HIGGSFIELD / OPUS 5.6. The detail crop shows dual pistols, neon signs ("BUY ONE KEEP OUT", "JAZZ", "GRAND PLAZA"), burning cars, wet asphalt and zombies in fog.
- **Creator / play link / source:** **not found.** Searches on X and the web for "Dead Avenue" and for the webcam dual-gun description found no creator post or playable link.
- **Look notes from the frames:** cool blue-gray haze, warm orange fire, saturated neon accents, wet reflective street, thick fog toward the horizon, minimal flat HUD (distance, segmented health bar, kills and multiplier at top left; two ammo counters with segmented bars at bottom center).

### Slide 8: "First-person shooter" (terminal, "Hold the passage. Wave 1 / 3")
- **Slide text:** "The terminal in this first-person shooter is built from textures and 3D assets generated with Higgsfield. Claude Opus 5.6 handled the game code." Scoped rifle, volumetric light shafts, plasma rifle HUD.
- **Creator / link:** **not found.**

### Slide 9: naval combat → **Broadside**
- **Slide text (screenshot of @higgsfield_ai):** "This is what's possible in just 4 hours with Claude Opus 5.6 and Higgsfield MCP. A full-scale naval combat game with dynamic weather, projectile physics and destructible warships. Blender for 3D modeling, Unreal Engine for real-time simulation and Higgsfield GPUs for rendering."
- **Source:** https://x.com/higgsfield_ai/status/2135147331595248015
- **Play (light web version):** https://broadside.higgsfield.app/ (loads). Its page describes "A night sea battle under sail, in the browser."
- **Tech in public code:** Three.js, WebGL2, HDR render targets (it refuses to start without them), AgX tone mapping, bloom, PMREM environment lighting, KTX2. Ships: ORISON (player), MALEDICT and NOCTURNE (enemy). Damage states include fire on board, flooding, sails in rags, masts and rudder shot away. Asset packs about 201 MB compressed.

### Slide 10: "Demolition simulator" → **Controlled Collapse**
- **Slide text:** "Adil Alimzhanov built this game in six hours. Opus 5.6 wrote the physics solver that simulates 36,623 pieces held together by 128,102 breakable joints." HUD: "NORTH QUAY TERMINAL".
- **Source:** https://x.com/adilinthewild/status/2135131690951712842: "I spent 151 million tokens and 6 hours making this demolition game with Claude Opus 5.6, Higgsfield MCP, Blender, and Unreal Engine".
- **Play (light web version):** https://controlled-collapse.higgsfield.app/ (loads). Adil posted it as a light web version: https://x.com/adilinthewild/status/2135508864321962155
- **Assets seen:** chunks a/b/c, dump truck, excavator, fog cannon, grain car, light tower, charges. Asset packs about 368 MB compressed. Uses a service worker for loading.
- **Takeaway for the destructible city:** pre-fracture buildings into pieces joined by breakable joints, and simulate only the joints that break.

### Slide 11: "Building the Eiffel Tower"
- **Slide text:** "Opus 5.6 used Eiffel's original plans and dated photos to recreate the tower in code. Each of the 4,824 parts appears on its actual installation date." Not a game. No link found.

### Slide 12: 12th-century Chinese scroll in 3D
- **Slide text (screenshot of @Madi, @madmadhere):** "Generated every asset on Higgsfield; Wrote its own ink renderer with real sun, shadows and reflections; Built hundreds of people from 11 bodies, none animated by hand; Painted the ending with a brush of 9,240 hairs."
- **Source:** https://x.com/madmadhere/status/2135129098666299824. Not a game. No link found.
- **Takeaway:** crowds built from a few base bodies with varied animation. Useful for army variety without new models.

### Slide 13: "Webcam basketball"
- **Slide text:** "Opus 5.6 turned a webcam into a controller that tracks your shot from the moment you raise your arm to the flick of your wrist." Creator and link not found.

### Slide 14: original Penn Station recreation
- **Slide text (screenshot of @higgsfield_ai):** "Claude Opus 5.6 + Higgsfield recreated New York's original Penn Station, demolished 60 years ago… Cross-referenced multiple perspectives… Inferred missing architectural details… Generated assets through Higgsfield." Not a game.

### Slide 15: skiing game controlled with your eyes
- **Slide text:** "Someone used Opus 5.6 to build a skiing game you control with your eyes." Creator and link not found.

**Carousel summary:** 15 slides, about 11 game or interactive builds plus 3 non-game recreations and a cover. Named or matched with a working link: Dust Crown, Apex Shift, Broadside, Controlled Collapse, plus likely Salt Line and Backbone. Not found: Dead Avenue, the terminal FPS, webcam basketball, eye-controlled skiing. No play link: Axultan's city.

---

## Part B: getintoai "18 games" post (post 1)

### B1. Arrakeen (Dune sandworm multiplayer, "2 days"): confirmed from the cover
- **Creator:** Deni (@deni_ersht). Post: https://x.com/deni_ersht/status/2136470370395791558 (Dec 25, 2026)
- **Play:** https://sandwake.apps.grok.bot/ (loads, title "ARRAKEEN")
- **Built with:** Claude Opus 5.6 through a Grok bot, Higgsfield MCP for characters. About 2 days, built mostly by voice. "about 100 PRs across parallel cloud agents in 48 hours".
- **Tech and netcode (creator's words):** "server-authoritative 30hz simulation over websockets with client-side prediction". Four AI-generated characters rigged onto one shared 66-joint skeleton. For iPhone: texture compression and "cutting 89% of triangles off distant characters". Regional servers, global leaderboards, voice chat.
- **Size:** NeonGameWall measured about 20 MB loaded by the menu. Settings include a Graphics option. Source: https://neongamewall.com/game/arrakeen
- **Design:** slither.io rules plus standing on the worm, knife duels for the leader's worm, and an ornithopter pilot role. Touch controls. 22,378 players in the first two days (creator's count, via NeonGameWall).

### B2. Desert sniper, browser, "7 hours": matched
- **Creator:** Leo_Elory (@Leo_Elory). Post: https://x.com/Leo_Elory/status/2136931844734251487 (Dec 26, 2026): "I asked Opus 5.6 to build me a AAA desert sniper game / 7 hours of work / Runs fully in the browser". He later said "This game was 3 prompts total".
- **Tech (third-party repost):** "Claude Opus 5.6, 7 hours of parallel agents - No GPU, just a 4-core CPU - Three.js + Jolt physics + custom shaders" (https://x.com/Jakeronthia_/status/2137116878598439151).
- **Design details (Tripo prompt page describing the video, https://www.tripo3d.ai/3d-prompts/desert-sniper-aaa-style-browser-3d-sniper-game):** prone on a ridge above a road 300–800 m away; scope with two zoom levels; hold Shift to steady breath sway; bullet travel time and drop grow with distance; misses alert hostiles, who take cover; burning wreck keeps smoking; heat haze and dust; scope overlay shows only "N HOSTILES REMAINING"; instanced scrub and rocks; LOD for vehicles and characters.
- **Play link:** not confirmed. A repost by @Lo_seyiii on Dec 30 points to https://elory.ai/ (loads) as "early access", but that is a different account, so it is not verified as the game.

### B3. Scrapjaw (3D space shooter, 164 KB, 22 minutes): confirmed
- **Creator:** Vib3Coded (@vib3coded). Prompt post: https://x.com/vib3coded/status/2133669484053348587 (Dec 17, 2026)
- **Play:** https://scrapjaw.vercel.app/ **did not load on Dec 30, 2026**: HTTP 402, "DEPLOYMENT_DISABLED". The game may be back later.
- **Built with:** GPT-6.3 Astra. The author says 22 minutes and $8.58 (reported by https://www.balloonconan.com/blog/scrapjaw-164kb-ai-space-game-guide, which also weighed the file at 164 KB).
- **Tech (from the author's prompt):** one self-contained HTML file; vanilla JS, raw WebGL2, GLSL ES 3.0, Canvas 2D, Web Audio. No Three.js, no external libraries, fonts, images, models or audio. Everything generated in code. World generated in Web Workers; a height field is ray-marched in the fragment shader. Renders at about 340 px tall and upscales with nearest-neighbour sampling. Four-tone ramps, Bayer dithering, posterisation. Adaptive internal resolution. Respects reduced motion. Synthesised audio. Touch controls.
- **Takeaway:** procedural generation in code is how you get a whole 3D game under 200 KB. LUNC already has procedural textures (js/proctex.js).

### B4. Aftershock (first-person destructible city): likely match
- **Creator:** Matt Shumer (@mattshumer_). **Play:** https://spawn.co/@mattshumer/aftershock (loads)
- **Built with:** GPT-6.3 Astra, which the creator says "one-shotted" it. Spawn's page counted 1,372 versions over six days. Runs on WebGPU (https://browsergaming.com/games/aftershock/).
- **Content:** 13 tools (rocket launcher, cutter, torch, strike, gravity gun, portals…), Demolition mode scored by damage in five minutes, a DEAD AIR story mode, Zombies, up to 10 players in multiplayer, touch play. Source: https://neongamewall.com/game/aftershock
- **Caveat:** it is from Dec 11, earlier than the Opus 5.6 wave. It fits "first-person destructible city" but is not confirmed as the slide.

### B5. Breakline (5v5 browser paintball): matched
- **Creator:** Justin Ankrom (@jankrom123). Post: https://x.com/jankrom123/status/2136607035428839619 (Dec 25, 2026)
- **Play:** https://breakline-speedball.openai.chatgpt.site/ (loads)
- **Built with:** GPT-6.3 Astra. Creator: "WASM SIMD simulates all ten players and every paintball at 120 Hz. It uses a custom WebGPU renderer and a spatial audio engine with about 800 different sounds. Also added a procedural system that adds wear and tear to the turf along common sprint paths". Online multiplayer "next"; today the other nine players are bots.
- **Size:** about 28 MB, 20–35 s to ready (NeonGameWall). Needs WebGPU; a reply said it looks wrong in Safari. Source: https://neongamewall.com/game/breakline
- **Details:** one hit eliminates; teammates call out positions; paint stays on bunkers; field editor; three weather/lighting variants of fields (damp, dry low sun, overcast with puddles).

### B6. Starglade (battle arena / MOBA, desktop and phone browser): matched
- **Creator:** Kevin Ngo (@kevin_t_ngo), fal. Post: https://x.com/kevin_t_ngo/status/2132577679430037902 (Dec 14, 2026): "GPT-6.3 Astra + three.js + fal. Battle arena game, playable in your browser on desktop and mobile".
- **Play:** https://kevintngo.github.io/starglade/ (loads, GitHub Pages)
- **Content:** an update added 10 heroes, a new map and skins (https://shazoo.ru/2026/12/16/195665/...). A Taiwanese report says 200 selectable heroes and 5v5 with bots or online (Yahoo TW, Dec 16). Treat hero counts as reported, not checked in game.

### B7. Fallout-style isometric turn-based RPG: matched
- **Creator:** Meng To (@MengTo). Posts: https://x.com/MengTo/status/2135990005139218569 ("Opus 5.6 made this isometric Fallout-inspired game in 36 hours… rigging characters with Tripo3D using Muse Video 2 for references") and https://x.com/MengTo/status/2136863849504788721 ("4 days and 9 billion tokens. 99% cache. Tripo3D for models, Muse Video 2 for vfx").
- **Tech:** Three.js. Meng To replied "This is using threejs" and "yes threejs for all buildings and environ objects".
- **Play link / source:** none published. GoHa (Dec 27) says the author shared only videos, with no source or public play link: https://www.goha.ru/igru-v-duhe-fallout-odin-chelovek-sobral-za-4-dnya-i-9-milliardov-tokenov-s-pomoshhyu-claude-opus-56-lEDBQz
- **Related:** Meng To open-sourced Three.js game skills at https://github.com/MengTo/Skills (loads).

### B8. Downhill biking, "no game engine": matched (Meshy)
- **Creator:** MeshyAI / Raster Rain (@RasterRain). Post: https://x.com/RasterRain/status/2135327258609156525 (Dec 22, 2026): "We asked GPT-6.3 Astra and Meshy Agent to build a first-person downhill game. Four days of testing later, it runs right in your browser. No game engine, just prompts."
- **Build notes (creator reply):** "GPT-6.3 Astra + Meshy Agent, built on @threejs - 3 tracks + UI, ~1,000 Meshy credits for 3D assets. What worked: lots of real POV downhill footage, and endless map tweaks. AI can't nail gameplay in one shot yet." (https://x.com/RasterRain/status/2135572510871785873)
- **Play link:** a Meshy link appeared in search (meshy.ai/3d-games/...), but meshy.ai returned 403 to curl, so it is not verified.
- **Also relevant:** Hairpin 14 (https://hairpin-14.higgsfield.app/, loads) is a browser downhill mountain-bike game in Three.js. Its code mentions WebGPU, wetness, weather, TAA and AgX. Creator not confirmed.

### B9. Snowboarding, "no game engine": matched
- **Ashline (volcano snowboarding):** wood (@woodxbt). Post: https://x.com/woodxbt/status/2137225763908616247: "AAA volcano snowboarding game / 15 hours of work / No game engine just code / Runs fully in the browser". Play: https://woodxbt.xyz/volcano (loads, title "ASHLINE").
- **Fall Line (Higgsfield):** https://fall-line-game.higgsfield.app/ (loads). A Higgsfield guide by cicino1919 documents the build: https://higgsfield.ai/@cicino1919/blogs/how-to-build-a-snowboard-game-with-claude-opus-5-6. Asset pack about 68 MB compressed.
  - Workflow: reference pictures (Seedream 5.5), then image-to-3D (Tripo H3.1), then poses, then **a short film first**, then the playable game judged against the film.
  - Terrain from real open height data (ArcticDEM, near Skagway).
  - The game prompt's rules are quoted in Part C.

### B10. Wrong Way Chicken (chicken on a highway): named in the caption
- **Creator:** Nick (@0xnickonchain). **Play:** https://wrongwaychicken.ohscene.com/ (loads). Three.js (three.module.js). Opus 5.6 per the creator's post, reposted by mrdoob.
- **Design:** first-person runner at dusk or in rain; jump over cars, hold Space to lie flat under lorries; close-pass points and a chain multiplier up to 5x; slow-motion crash. Source: https://tympanus.net/codrops/discover/wrong-way-chicken/

### B11. Low Sun (downhill longboard): from the sister-post credits (@brandongalang)
- **Creator:** Brandon Galang (@brandongalang), Anthropic. Post: https://x.com/brandongalang/status/2135105706399613052: "created fully in code and is fully playable".
- **Play:** https://claude.ai/artifact/Ad1AgixsAzWAp4y6p6zkCA (loads). About 85 MB, desktop and keyboard only (NeonGameWall).
- **Notes:** chase-car camera simulated from real longboard videos; low sun over the sea; "hold space sooner" coaching after crashes.

### B12. Other credited accounts, not identified
- **@cabinw:** "让opus5.6烧了一个demo" (had Opus 5.6 make a demo), Dec 25. He replied "godot" when asked which engine, and "是代码生成的" (generated by code) about the effects. No play link yet ("还没有呢"). https://x.com/cabinw/status/2136324780920062034
- **@disco_tig:** Lada driving game made with Opus 5.6 in Three.js (https://x.com/disco_tig/status/2136151724129919146), and a West Berlin cab game made with Astra 6.3. Which one was in the carousel is unknown.
- **xQc (via alexmichael):** several AI-built games (Wild West, Black Gold, a mouse game). Which one was shown is unknown.
- **@OpenAI:** credited, no specific game identified.
- **Defilade:** named in the caption. Solo developer RBGames, modern-warfare RTS, Early Access on Steam Dec 15, 2026, reached #1 on Steam top sellers. Not a browser game.

**Post 1 summary:** the cover game (Arrakeen) and the caption games (Scrapjaw, Wrong Way Chicken) are confirmed. The sniper, paintball, MOBA, Fallout-style, biking and snowboarding games match Bryan's listed examples and the sister-post credits. Aftershock is a likely match for the destructible city. The full 18-slide list could not be verified.

---

## Part C: build lessons that repeat across these games

1. **Showcase clip ≠ browser build.** Several Higgsfield clips are Unreal/Blender renders on rented GPUs, and a lighter Three.js web version came later. Judge ideas by the web version.
2. **Bake the expensive light.** The Fall Line prompt says: "Bake what cannot be computed live… lightmaps for the static world… ambient occlusion, irradiance probes… reflection probes per district. The finished world is lit by Cycles, drawn by the browser. This is the main trick." Then add real-time on top: one shadowed key light, contact shadows, SSAO/SSR where wet, volumetric fog, particles, decals, bloom, the film's grade, TAA.
3. **Compress and budget.** KTX2 textures, meshopt/Draco geometry, instancing plus LOD and impostors for far objects. Fall Line budget: "up to 3 million triangles in view, 400 draw calls", first playable within 80 MB.
4. **Quality chosen by measurement.** "Default is chosen by a two-second measurement, not by guessing the device." Quality levels low/high/ultra plus automatic resolution scaling.
5. **HUD as a separate layer.** "The game publishes its state… as one plain object; everything drawn on top lives in hud/<style>/ and only reads that object."
6. **Acceptance criteria in the prompt.** "It is a game", "picture is not worse than the film" (judged on matched pairs), "it runs" (60 fps target, never under 40). A hidden test bot (?bot=1) plays for tests only.
7. **Procedural beats downloads.** Scrapjaw (164 KB) and Saltline by Felix Rieseberg (2.2 MB, Fable 5.2) generate models, textures and sound in code.
8. **Mobile needs its own budget.** Arrakeen cut 89% of triangles on distant characters and used texture compression for iPhone. Several of these games are desktop-only (Half Breath, Low Sun).
9. **Polish takes longer than generation.** A rally game built in 6 h 35 min needed more than twice that time for playtesting fixes (XDA, Dec 29). Meshy: "AI can't nail gameplay in one shot yet."
10. **Netcode costs continue after launch.** Arrakeen used a server-authoritative 30 Hz simulation with client prediction. A commenter noted regional servers and voice chat "send a bill every month". LUNC's link-up should stay on free hosting.

---

## Part D: What LUNC Battlefield can borrow

Current LUNC base (checked on origin/main 7d064dc, v12.0.84 AMMO RUN): Three.js r128 from CDN. js/postfx.js already does a dual-filter bloom mip chain plus one composite pass with bloom add, vignette, saturation/contrast grade, FXAA-lite and dither, with ACES tone mapping on scene materials, tiered by quality, off on LOW, and ?postfx=0. js/fx/fires.js has lasting fires and, on MEDIUM+, a small pool of flickering fire lights. js/fx/rain-mud.js has wet/mud states, puddles and ripples (puddles off on LOW and phones). Fog exists in atmosphere.js. prefers-reduced-motion is respected in camera.js.

### Dead Exchange visual track

| Target | Borrow from | Technique for LUNC | r128? |
|---|---|---|---|
| Cold blue-gray grade, warm fire, neon accents | Dead Avenue (slide 7), Scrapjaw palette contrast | Extend the existing composite grade in postfx.js with per-theater lift/gamma/gain and a split-tone (cool shadows, warm highlights). Drive neon and fire emissives above 1.0 so they bloom. | Works on r128 (already in postfx.js) |
| Bloom on neon and fire | Dead Avenue, Higgsfield web builds (bloom in all inspected builds) | Keep the dual-filter bloom. Add a separate threshold for emissive signs so signs glow without washing out the scene. | Works on r128 |
| Fog and haze toward the horizon | Dead Avenue, Dust Crown (heavy fog use) | Layered fog: distance FogExp2 plus a few large soft billboard smoke planes near fires, tinted by the grade. Volumetric ray-marching is possible but costly on phones. | Works on r128 (billboards/sprites) |
| Wet reflective streets | Dead Avenue, Dust Crown (planar reflectors, SSR), Breakline (puddles) | Cheap version: darker albedo + lower roughness on wet asphalt, plus a vertically flipped, blurred copy of bright emitters (fire, neon) drawn as additive streaks on the road. True planar reflection (Reflector) doubles draw calls for the reflected scene, so HIGH/ULTRA desktop only. Screen-space reflections need depth/normal buffers and are heavier. | Flipped-streak fake and roughness trick: r128. Reflector exists in r128 examples. SSR: custom shader, possible but expensive |
| Dynamic fire light | Dead Avenue, Axultan city (many lights) | Reuse the fires.js flickering light pool. Cap active fire lights (e.g. 2–4 nearest) and fall back to emissive glow + light sprites on LOW. Bake static glow into ground decals. | Works on r128 |
| Light shafts in smoke | Terminal FPS (slide 8) | LUNC already has js/fx/light-shafts.js. Reuse for street haze. | Works on r128 |
| Ruined financial district with live-price neon | Dead Avenue signs | Canvas-texture signs fed by the existing DataTruth price/burn data, marked LIVE/UNAVAILABLE like the rest of the UI. Emissive material + bloom. | Works on r128 |
| Baked lighting for density | Fall Line prompt, Dust Crown (lightmaps) | Bake AO/lighting into vertex colors or a lightmap texture offline or at load. Avoid adding many real-time lights. | Works on r128 |
| First-person dual pistols | Dead Avenue | Separate optional mode: camera at eye height, two view-model meshes parented to the camera, each with its own ammo, recoil and reload timers, weapon sway from mouse/touch. Simple procedural or CC0 models only. | Works on r128. Needs new camera mode and input handling |
| Flat minimal HUD | Dead Avenue | Follow the Fall Line rule: HUD reads one published state object (health, distance, kills, ammo) and lives in its own module/CSS. Segmented bars in CSS. | Works (DOM/CSS) |
| Tone mapping / grade look | Backbone, Broadside, Hairpin 14 use AgX | r128 has ACES but not AgX. An AgX-like curve can be approximated in the composite shader if wanted. | Approximation on r128. Native AgX needs a newer Three.js |

**Needs a Three.js upgrade:** native WebGPU renderer, built-in AgX tone mapping, newer post-processing add-ons (e.g. GTAO, SSR passes from later examples), KTX2/meshopt loaders in their current form. Upgrading is out of scope for now (r128 is pinned, and later versions change color management and drop examples/js scripts).

### Inspiration track

| Idea | Borrow from | Concrete approach | r128? |
|---|---|---|---|
| Sniper scope | Desert sniper (Leo_Elory), Half Breath (MrAndy) | Second camera or render pass with narrow FOV drawn inside a circular mask; sway reduced while holding breath (Shift); bullet drop and wind as a simple per-frame ballistic step; scope HUD shows only range and targets left; heat-haze shader over hot ground. | Works on r128 (scissor/viewport or render target) |
| Destructible city | Controlled Collapse (pre-broken pieces + breakable joints), Aftershock, TokenGremlin's monster city (buildings laid out piece by piece in code) | Build district buildings from stacked floor segments; when hit, detach segments with simple gravity and rotation, swap to rubble meshes, leave persistent rubble decals. Cap active debris by tier. No full physics engine needed. | Works on r128 |
| Burn-triggered creature event | Backbone's "levi" creature, Arrakeen's sandworm | Rare cosmetic event when a real burn crosses a threshold from the existing burns feed: ground ridge/dust trail, creature rises under the front, score bonus only. Label data LIVE/UNAVAILABLE. Never moves the market front. | Works on r128 |
| Campaign / tactical pause | Half Breath (chapters, radio voice with subtitles), Meng To's turn-based RPG | Quest chain in Commander mode; optional pause where orders are queued, then played out. Radio lines as subtitles. | Works (game logic) |
| Phone controls | Scrapjaw (drag to steer + 3 buttons), Arrakeen (swipe + hold buttons), Starglade (mobile play) | Thumb command wheel, large hold buttons, landscape layout. Test at 390×844. | Works |
| 5v5 squad matches | Breakline (bots for the other players, spatial audio, wear on paths), Higgsfield Fuseline/Aetherland | Start with bots for missing players on top of existing link-up. Fixed-step simulation for fairness. Don't add paid servers. | Works |
| Lean build size budget | Scrapjaw (164 KB, all procedural), Arrakeen (~20 MB, mobile triangle cuts) | Measure bytes and time-to-playable per release; prefer procedural textures and geometry; lazy-load optional theaters; record numbers in the changelog. | Works |
| Crowds from few bases | Chinese scroll (hundreds of people from 11 bodies) | Vary existing unit meshes with skins, colors and animation offsets instead of new models. | Works on r128 |
| World state change | Apex Shift (world changes between laps) | Theater transitions (day/night, peace/war grade) as a scripted lighting change. | Works on r128 |

### Suggested order (fits the existing plan)
1. Grade + bloom tuning + fog layers for Dead Exchange (r128, low risk).
2. Wet-street fake reflections and capped fire lights.
3. District blockout with live-price neon signs.
4. Sniper scope slice.
5. Destructible floor segments.
6. First-person dual-pistol mode and flat HUD.
Each slice: off switch, quality-tier caps, before/after shots, CI green before merge, Bryan's approval before deploy.

---

## Sources checked
- Instagram captions: getintoai p/DhjEfQvGCzN; metav3rse p/DhQ8lrnEY0r; evolving.ai p/Dhh-Z7VgG28; getintoai p/DhQ3hCMmGSm (lists the Higgsfield play links).
- X posts linked inline above.
- NeonGameWall pages: arrakeen, half-breath, breakline, aftershock, dust-crown, low-sun-longboard.
- Higgsfield guides: Fall Line build guide; "How to build a browser game with Claude".
- Public code of the Higgsfield web builds was read only to identify engine, compression and effects. Pack sizes are compressed download totals from the asset manifests, not measured load sizes.

---

## Addendum (Dec 30, 2026, later check)

A separate research file, /workspace/lunc-research/ai-built-games-notes.md, covers the same posts. Points from it that were checked here:

- **Starglade:** the Astra 5v5 version is at https://kevintngo.github.io/starglade-astra/ (loads), with source at https://github.com/kevintngo/starglade-astra (loads). Its README describes "A 5v5 browser battle arena with ten Pilots, three lanes and bot matches on desktop and mobile." The older https://kevintngo.github.io/starglade/ is a different, earlier version. Online play uses a separate Node server; solo matches run against bots on the device. Touch: left stick to move, tap to attack, drag and release to cast.
- **Meshy downhill bike (FALL LINE):** play link https://meshy.land/games/fall-line (loads, title "FALL LINE – Free 3D Racing Game Online | Meshy"). This is a different game from Higgsfield's snowboarding "Fall Line".
- **Desert sniper (Leo_Elory):** the other notes say the creator told the model **not** to add wind or bullet drop, and that a Community Note questioned the footage. The only access link he posted was a waitlist. So treat the bullet-drop and wind details in B2, which came from a third-party prompt page, as unconfirmed for this game. The scope, sway and cover behavior are still reasonable design references.
- **Wrong Way Chicken mobile handling:** if a phone closes the page under memory pressure, the next open starts a lighter version. Worth copying for LUNC's phone fallback.
- **Also credited in the sister post:** The Early Life Crisis (Instagram @theearlylifecrisis.th, X @seftsaint), about 2 months of work with Astra 6.3 and Opus 5.6. No confirmed play link.
