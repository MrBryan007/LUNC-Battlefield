# LUNC Battlefield: Unreal Engine 5 plan

**Date:** December 30, 2026 (research checked the same day)
**Why:** Bryan said the graphics "still does not" look realistic and wants true photoreal. His reference is LMG's Martin Apartment Tour, an Unreal Engine 5 game compiled to WebAssembly and drawn with WebGPU, with MetaHuman characters. When offered two paths, he said: **"Let's do both and see what it looks like."** So the browser (three.js) version keeps improving, and this document plans a parallel UE5 version.
**Status:** Plan only. No game code changed, nothing installed, no accounts created, no money spent.

> **The concept images in this document are AI-generated CONCEPT ART.** They show a target look. They are not screenshots of anything built in Unreal, and they are not a promise of what a first prototype will look like.

---

## Recommendation in plain words

1. **Keep the browser game as the main game.** It runs on your MacBook, loads in seconds, is free to host on GitHub Pages, and anyone can open it from a link. The realistic-models pass (scanned soldiers with full kits, detailed tanks, real trees and rocks, newer three.js) is the fastest way to make what you see today look more real.
2. **A UE5 version is the only route to true photoreal, but it can't be built on your current computers.** Your M1 MacBook Pro has 8 GB of memory. Epic lists 16 GB as the minimum for a Mac, and Nanite (the UE5 detail system) needs an M2 or newer. My build computer is Linux with no graphics card. So a UE5 version needs a Windows PC with a real graphics card and 32 GB of memory, roughly $1,000 to $1,800 new today (for your information only; nothing gets bought without you).
3. **If you want to see a UE5 version, the $0-friendly way is:** you install the free Unreal Engine and free Epic/Fab accounts on a capable PC, I drive the build through Unreal's new built-in AI connection (Unreal MCP, added in UE 5.9) plus scripted Blender, and we share a free native download on itch.io. Start with a small prototype: the open field, one Bull squad with full kits, one Bear squad, and one tank. Then compare it side by side with the browser version and decide.
4. **Don't count on the browser UE5 route (LMG's route) for LUNC yet.** It is experimental in UE 5.9, needs a source build of the engine and a C++ project, works best in Chrome, uses Unreal's lighter mobile renderer (no Nanite), and Martin's download is about 1.2 GB. It also can't be hosted on GitHub Pages as-is (1 GB site limit, and GitHub Pages can't set the security headers it needs).
5. **Pixel Streaming is out** because it needs a paid GPU server for every player.

---

## 1. Cost and licenses

| Item | Terms (checked Dec 30, 2026) | What it means for LUNC |
|---|---|---|
| **Unreal Engine 5 license** | UE 5.9 shipped Dec 10, 2026 with a new EULA. Free to use; no seat license for companies under **$10 million** gross revenue in the last 12 months (was $1 million). **Royalty unchanged: 5%** of a product's lifetime gross revenue **after the first $1 million** (3.5% for eligible "Launch Everywhere with Epic" releases). Seats count people; AI agents working for a user don't need their own seat. | **$0 for us.** Royalties only matter if the game ever earns over $1M. [Epic: EULA changes with 5.9](https://www.unrealengine.com/news/whats-changing-in-the-unreal-engine-eula-with-5-9) |
| **Fab Standard License** (free and paid Fab assets) | Commercial use allowed, modification allowed, ship inside a game allowed, **usable in any engine, not only Unreal**. Not allowed: reselling or redistributing the asset on its own. Personal tier applies under $100k revenue; same rights as Professional. No credit required. | Free Fab packs can be used in the UE5 version **and** exported to the browser version. Never put raw Fab files in the public repo as standalone downloads. [Fab Standard License](https://www.fab.com/eula) |
| **Quixel Megascans / Megaplants** | The whole library (about 23,000 products) is **free again on Fab with no end date** since Nov 12, 2026, under the Fab Standard License, any engine. | Best free source of photoreal ground, mud, rocks, grass, trees and scans for the field. [3DArt summary, Dec 1, 2026](https://www.3dart.it/en/megascans-free-fab-2026/) |
| **MetaHuman** | Included in the UE license, free under the UE revenue terms; MetaHumans can be used with any engine or creative software. | Free. But MetaHumans are heavy hero characters. For 500+ soldiers, use them only for a few close-up heroes (officers, Commander portrait) and use lighter rigged soldiers for the army. [MetaHuman license](https://www.metahuman.com/license) |
| **Free military packs on Fab / Sketchfab** | Licenses vary per listing (Fab Standard, CC-BY, CC0, or non-commercial). Many "military" models carry real-world markings or copy real vehicles. | Usable if the license allows commercial use; check each listing, remove real markings, add Bull/Bear insignia, record in `docs/ASSET-LICENSES.md`. |
| **CC0 sources already used** | Poly Haven, Quaternius, Kenney, ambientCG. | Still fine in UE5. Mostly stylized, so better for distant LODs or blockouts. |
| **Blender, Python, Git** | Free / open source. | $0. |

**Rule carried over:** free and clearly licensed assets only, no ripped game assets, original Bulls vs Bears designs, no real brands.

---

## 2. Hardware reality

### Bryan's Mac: Apple M1 MacBook Pro, 8 GB

Epic's current macOS requirements page ([Mac requirements](https://dev.epicgames.com/documentation/unreal-engine/macos-development-requirements-for-unreal-engine/)):

| Requirement | Epic says | Bryan's Mac |
|---|---|---|
| Processor | Minimum "M1 or M2 depending on rendering features"; recommended M3 | M1 |
| Memory | **Minimum 16 GB**; recommended 32 GB or more | **8 GB: below minimum** |
| macOS | Minimum Sonoma 14.5 | Needs checking |
| Lumen GI (software ray tracing) | Apple Silicon M1+ | Supported on paper |
| Lumen hardware ray tracing, MegaLights | M2+ (experimental) | Not on M1 |
| **Nanite and Virtual Shadow Maps** | **M2+ (beta)** | **Not on M1** |

**Verdict: not practical.** The editor may install and open, but with 8 GB shared between macOS, the editor, Xcode and the browser it would swap to disk constantly, and shader compiling would be very slow. Without Nanite, the M1 also loses one of the main reasons to move to UE5. It could perhaps run a small packaged build at reduced settings, but it is not a machine to build a photoreal UE5 game on.

### Windows gaming PC (the realistic UE5 machine)

Epic's recommended Windows spec is 32 GB RAM and a DirectX 12 GPU with 8 GB or more of graphics memory ([UE 5.9 specs](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine)).

- **Minimum sensible:** Windows 11, 6–8 core CPU, **32 GB RAM**, NVIDIA RTX 3060 12 GB / RTX 4060 / RTX 5060 class GPU, 1 TB NVMe SSD (UE plus projects and caches take well over 100 GB).
- **Rough cost, for Bryan's information only:** on Dec 30, 2026 the cheapest new RTX 5060 prebuilt listed was **$1,049.99** with 16 GB RAM ([ByteSizedDeals price index](https://bytesizeddeals.com/gaming-pc/price-index)); 32 GB versions were about $1,250–$1,320. So plan on roughly **$1,000–$1,800** new, less used. Not a purchase request.

### My build box (Linux, no GPU)

Checked today: Debian 13, 8 CPU threads, 15 GB RAM, about 27 GB free disk, no GPU.
- Epic's Linux recommendation is 32 GB RAM and a GPU (GeForce 2080 class). 
- **What could work:** command-line jobs that don't render, such as compiling C++ and cooking content with `-nullrhi`, if the engine and project fit on disk. That is uncertain and untested, and shader compilation for rendering targets normally wants a GPU.
- **What can't:** running the editor to look at the scene, taking screenshots, judging visuals, or Pixel Streaming (needs an NVIDIA GPU with hardware encoding).
- **Conclusion:** I can't build or show a UE5 version from my box. I can write C++/Python/Blender scripts, plans and asset lists, and drive the editor on a machine that has one through Unreal MCP.

---

## 3. Delivery options

| Option | How it works | Cost | Catch | Fit |
|---|---|---|---|---|
| **Native download on itch.io** | Package a Windows (and Mac) build; players download and run it | Free to host. itch.io lets creators choose their revenue share, including 0% | Players must download several GB and have a capable PC; Mac builds should be signed/notarized to avoid warnings | **Best $0 route** |
| **Native on Steam** | Store page and downloads | **$100 Steam Direct fee per product**, recouped after $1,000 adjusted gross revenue; Valve keeps 30% of sales ([Steam Direct](https://partner.steamgames.com/steamdirect)) | Costs money up front | Later, only if Bryan wants it and approves the fee |
| **UE5 web build (Wasm + WebGPU), LMG's route** | UE 5.9 added an **experimental** web target (Dec 10, 2026). WebAssembly runs the C++, WebGPU draws | Engine free | Needs a **source build of the engine and a C++ project**; **mobile renderer**, no Nanite, virtual shadow maps or hardware ray tracing; Chrome best; Wasm build crashes past 2 GB memory; long cooks. Martin is about **1.2 GB** download. itch.io browser games are limited to **500 MB total / 200 MB per file**. GitHub Pages sites max out at **1 GB** and can't set COOP/COEP headers (a service-worker shim like coi-serviceworker can add them). Threaded builds need those headers. | Possible later as an experiment, not first |
| **Pixel Streaming** | Game runs on a server GPU and streams video to the browser | Cloud GPU rental, e.g. from about $0.39/hour per GPU on one rental site, and roughly one instance per player | Ongoing cost, scales per player | **No** ($0 rule) |
| **Keep browser three.js** | Current game | $0 | Tops out below UE5 photoreal | Main game |

Sources: [UE 5.9 release](https://www.unrealengine.com/news/unreal-engine-5-9-is-now-available), [web export details](https://webgpu.com/stories/unreal-engine-5-9-webgpu-export/), [5.9 preview limits](https://indietooling.com/posts/unreal-5-9-preview-web-export), [itch.io HTML5 limits](https://itch.io/docs/creators/html5), [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Pixel Streaming cloud GPU](https://cloudgpu.app/guides/unreal-engine-pixel-streaming-cloud-gpu), LMG analysis `docs/research/lmg-martin-report.md`.

**Recommended $0 delivery:** native Windows download on itch.io (free), with the browser three.js game staying the link everyone can open. Revisit the UE web export once it leaves experimental and a small build fits host limits.

---

## 4. Porting the game systems

The browser game is plain JavaScript (about 60+ script files, three.js r128). **No JavaScript runs inside Unreal.** Logic can be **ported** (rewritten in C++ or Blueprints, keeping the same rules and numbers), and some data can be **reused as-is**.

| System | Today (browser) | In UE5 | Reuse or rewrite |
|---|---|---|---|
| **Market data feed** | `js/market.js`, `terra.js`, `burns.js`, `whales.js`, `governance.js` fetch public HTTPS JSON (CoinGecko etc.) | UE HTTP module (`FHttpModule`) + JSON parsing, same URLs, same polling intervals, timeouts, backoff and cache rules. Native builds have no browser CORS limits, which helps some feeds | **Rewrite** in C++/Blueprint; **reuse the rules**: endpoints, fallback chains, rate limits, cache and staleness rules from `docs/MARKETS-EXPANSION.md` |
| **Data-truth labels** | `DataTruth` enum in `js/config.js`: LIVE / CALCULATED / ESTIMATED / SIMULATED / PARTIAL / UNAVAILABLE | A C++ enum or Blueprint enum plus a UMG badge widget. Same rule: never invent live data; predictions score only on LIVE | **Rewrite the code, keep the rules exactly** |
| **Price → frontline mapping** | `js/price-territory.js` | Port the same math to a C++ function so both versions draw the same frontline for the same price | **Rewrite, keep math identical** (locked core) |
| **Commander top-down / drone view** | RTS camera in `js/camera.js`, minimap, Commander layer | A top-down camera pawn with zoom from ground level to full-map altitude; UMG tactical HUD; unit icons as billboards/decals; World Partition + HLOD so the whole field stays detailed when zoomed out | **Rewrite**; reuse control scheme and HUD layout ideas |
| **500+ unit battles** | Instanced meshes, baked poses, LOD (`js/units.js`, `js/lod.js`, `js/v11-units.js`) | **Mass Entity** (data-oriented crowd simulation) for hundreds of soldiers, **HISM/ISM** instancing for vehicles and props, **vertex-animation textures** for distant crowds, full skeletal meshes only for nearby soldiers, **Niagara** for tracers, smoke, dust and explosions | **Rewrite**; the LOD budgets in `docs/MILITARY-ARSENAL.md` carry over as targets |
| **AI (commanders, soldiers, medics, officers, snipers)** | Custom JS brains | **State Trees** (good for soldier states: advance, flank, support, retreat, treat), **Behavior Trees** for squads, **EQS** to pick cover, high ground and firing positions, **Smart Objects** for trenches, bunkers, medic stations and vehicles, Mass AI for crowds | **Rewrite behavior**, reuse the designed rules and roles |
| **?flags** | URL flags, every feature has an off switch | Command-line arguments (`-flag`) and a settings/console-variable menu saved to config; a web build can still read URL parameters | **Rewrite**, keep the same flag names where possible |
| **Sound** | WebAudio synth + samples, spatial | UE audio with spatialization, attenuation, MetaSounds; reuse the same free licensed clips | Reuse audio files; rewrite playback |
| **Assets** | GLB models, CC0 textures | Import GLB/FBX; Fab/Megascans directly; Blender scripts export FBX | **Reuse** CC0 assets and any Blender scripts |
| **Terrain / field** | Procedural terrain, props | UE Landscape with Megascans layers, PCG for grass, trees, rocks, trenches | **Rebuild** |
| **Multiplayer / netplay** | Browser peer links | UE networking (different system) | Rewrite later; low priority |

**Locked core stays locked in both versions:** Bulls vs Bears, market-driven frontline with truth labels, Commander mode, Moon Shot (labelled game FX), Hide UI, open field not city, every feature switchable.

---

## 5. AI-assisted workflow

### How LMG builds (from public material)
From LMG's public course description (see `docs/research/lmg-martin-report.md`): toolkit "Claude Code or Codex, Blender, Unreal Engine 5.9, Tripo, Meshy". An AI agent runs repeatable **headless Blender** scripts to make models, then imports and places them in Unreal by script. Grey boxes are replaced with scanned surfaces from **Fab**. Characters start from a turnaround image, become 3D through Tripo or Meshy, and are checked in Blender. Martin uses **MetaHumans**. Epic itself built the UE 5.9 web target largely with engineers driving Claude Code sessions and agent swarms ([Epic post, Dec 9, 2026](https://www.unrealengine.com/news/how-we-shipped-unreal-engine-5-9-for-the-web-with-an-agent-swarm)).

### What an AI-driven UE5 workflow for Bryan would look like
- **UE 5.9 has official AI hooks:** **Unreal MCP (Experimental)** launches with the editor and lets an agent take viewport screenshots, render scenes, profile, debug, test gameplay and build levels. The **Unreal Assistant** panel connects **Claude Code, Codex, Cursor or OpenCode** inside the editor. **Python APIs** now cover audio, MetaSounds, Niagara, materials, PCG, UI, Sequencer, animation and more. A **FabToolset** lets an agent search Fab and add free assets to the project. **Unreal Canvas** can generate images and meshes using your own model API keys (those keys may cost money, so skip unless approved). ([UE 5.9 release](https://www.unrealengine.com/news/unreal-engine-5-9-is-now-available))
- **Community MCP servers** for Unreal also exist (several listed on MCP directories), mostly built on Python remote execution or the Remote Control API. Prefer Epic's built-in one.
- **Blueprints vs C++:** Blueprints are visual and harder for an AI to write and review reliably; C++ and Python are text and suit agents well. Plan: **C++ for core systems** (market feed, truth labels, frontline math, Mass units), **Blueprints only for small wiring**, **Python editor scripts** for placing terrain layers, props, variants and batch imports. The experimental web export also needs a C++ project.
- **Blender (free), scripted:** clean up AI-generated or Fab models, make variants (camo, wear, damage), LODs, and full-kit soldier gear; export FBX.
- **Loop:** I write scripts and instructions → they run in the editor on the UE machine → the agent takes screenshots → I compare against the concept art and Bryan's feedback → repeat. Every step logged and committed, same as today.
- **Blocker:** this loop needs the editor running somewhere with a GPU. It can't run on my box, and not well on the 8 GB M1.

---

## 6. Phased plan

Estimates assume a capable Windows PC with UE5 installed, and AI-driven work with Bryan reviewing screenshots. They are rough and will slip on hardware, shader compiles and asset cleanup.

| Phase | What | Done when | Rough effort |
|---|---|---|---|
| **0. Setup** | Bryan installs Epic Games Launcher, UE 5.9, Visual Studio (C++), Blender; free Epic and Fab accounts; enable Unreal MCP | Empty project opens, agent can take a screenshot | Bryan: 1–3 hours of installs (large downloads). Me: half a day to set up scripts |
| **1. Prototype: field + one squad + one tank** | Megascans open field with grass, mud, trenches, sandbags; one Bull squad and one Bear squad with full kits (primary, sidearm, third weapon, grenades, vest, helmet) and variants; one Bull main battle tank with mud and wear; Lumen lighting, golden hour | Side-by-side screenshots vs browser v12.0.9x from the same camera angles | **1–2 weeks** |
| **2. Commander view** | Top-down/drone camera from ground to full map, unit icons, tactical HUD, readable silhouettes from altitude | Zoom out and back smoothly with 500 units visible | **1 week** |
| **3. Market frontline** | Port feed, truth labels and price→frontline math; glowing frontline; LIVE/UNAVAILABLE badges | Same price gives the same frontline as the browser version; labels match | **1–2 weeks** |
| **4. 500-unit battle + AI** | Mass Entity soldiers, instanced vehicles, State Tree soldier AI, medics and officers, Niagara FX | 500+ units at playable frame rate on the target PC | **2–4 weeks** |
| **5. Commander mode gameplay** | Abilities, missions, XP/ranks, Moon Shot (labelled), flags as settings | Feature parity with browser Commander mode | **3–5 weeks** |
| **6. Arsenal, markets, predictions** | Arsenal roster in the same ranked order as `docs/MILITARY-ARSENAL.md`; multi-market ticker and play-money predictions from `docs/MARKETS-EXPANSION.md` | Piece by piece | **Months** (arsenal alone is ~100 slices in the browser plan) |
| **7. Delivery** | Packaged Windows download on itch.io; optional Mac build; later evaluate experimental web export | Download runs on a clean PC | **3–5 days** |

**Prototype to a fair comparison (phases 0–1): about 2 weeks** after the PC and installs exist. **A UE5 version matching today's browser feature set: roughly 3–4 months.**

### What Bryan would need to do himself
1. **Decide on hardware.** A UE5 build needs a Windows PC with a good GPU and 32 GB RAM (his M1 8 GB Mac is below Epic's minimum). Nothing gets bought without his decision.
2. **Create free accounts** himself: Epic Games account (for Unreal Engine and Fab), and itch.io if we publish a download there. I won't create accounts for him.
3. **Install** the Epic Games Launcher, Unreal Engine 5.9, Visual Studio with C++ tools, and Blender on that PC, and accept the Unreal EULA.
4. **Allow remote/agent access** to that PC if he wants me to drive the editor (or run the steps himself from my instructions).
5. **Review** screenshots and say which look he prefers.
6. **Approve** anything that costs money (Steam fee, paid assets, cloud GPUs, API keys). Default is $0.

---

## 7. Concept art (AI-generated, not real builds)

All three are **concept art** of an open-field battlefield, Bulls (green/gold bull-horn insignia) vs Bears (red insignia), original designs, no real brands.

**(a) Ground-level over-the-shoulder: full-kit Bull soldier in a trench, tanks advancing across mud at golden hour with smoke**

![Concept A: trench view](research/unreal-concept/2026-12-30-unreal-concept-a.png)

**(b) Drone / top-down Commander view with a glowing market-price frontline and unit icons**

![Concept B: Commander view](research/unreal-concept/2026-12-30-unreal-concept-b.png)

**(c) Close-up of a Bull main battle tank with mud, wear and camo**

![Concept C: Bull tank](research/unreal-concept/2026-12-30-unreal-concept-c.png)

Also saved at `/workspace/lunc-reports/2026-12-30-unreal-concept-a.png`, `-b.png`, `-c.png`.

Known concept-art limits: (a) shows the soldier from behind, so the sidearm and third weapon are hard to see; (b) uses simple glowing icons, and the real Commander HUD would carry the data-truth labels.

---

## Research log
- Dec 30, 2026: checked Epic EULA 5.9 page, UE 5.9 release notes, macOS/Windows/Linux requirements, Fab Standard License, Megascans free status, MetaHuman license, UE 5.9 web export coverage, itch.io HTML5 limits, GitHub Pages limits, Steam Direct fee, Pixel Streaming cloud GPU notes, and gaming PC prices. Box specs checked locally.

## Character Realism Target — MetaHumans, Lumen, Substrate & Photo Mode (2026-12-31)

Reference benchmark: the GTA 6 Lucia photo-mode close-up (`IG @snnseii`, reel `DgrhHE8uSqH`, "GTA 6 + 2x DLSS5" — note: this is a photo-mode portrait filmed off a monitor with RTX 5090 AI picture enhancement, not real-time gameplay).

### UE 5.6+ Free Character Pipeline
- **Free MetaHumans (MetaHuman Creator in UE 5.6+):** Epic includes MetaHuman Creator directly inside Unreal Engine 5.6+ at $0 (standard UE EULA). We can author original Bull and Bear hero soldiers (no likenesses of real people or third-party game characters) with real-world scan-derived facial topology, micro-wrinkle blendshapes, and full skeletal facial rigs (RigLogic).
- **Substrate Skin Shading + Lumen Lighting:** Enable **Substrate** multi-lobe skin materials (subsurface profile with real melanin/hemoglobin scatter, dual-lobe specular sebum, pore-level detail normal maps, and cavity roughness) lit by **Lumen** hardware ray-traced GI and soft rectangular studio area lights + SkyLight HDRI.
- **Groom Hair & Beard (Alembic Strands):** Replace browser hair cards with real UE5 **Groom** strand assets (tens of thousands of physics-enabled individual hair, eyebrow, eyelash, and beard strands with Marschner hair shading and self-shadowing).
- **Cinematic Photo Mode & Movie Render Queue / DoF:** Dedicated CineCameraActor (85mm prime, f/1.4–f/2.0 physical lens diaphragm bokeh, real optical aberration, ACES/AgX filmic tone mapper, subtle 35mm film grain) for live photo-mode inspection and Movie Render Queue stills.
- **Tactical Gear & Metal Jewelry/Dog Tags:** Nanite-enabled scanned or sculpted ballistic helmet, woven Cordura plate carrier with micro-fuzz cloth shading, and brushed-metal PBR dog tags on physics-simulated beaded chains.

### Hardware Reality (Honest Constraint)
- **8 GB Apple M1 MacBook Pro: NOT viable.** Epic lists 16 GB RAM as the minimum for UE5; MetaHuman Groom strands + Substrate + Lumen + 4K skin textures will exhaust unified memory, swap heavily, or crash.
- **Recommended minimum:** Windows PC with **32 GB RAM** (64 GB preferred for multi-MetaHuman scenes), **NVIDIA RTX 3060 / 4060 / 5060 (12 GB+ VRAM)** for hardware-ray-traced Lumen and smooth Photo Mode DoF, and an NVMe SSD (~$1,000–$1,800).
- **Concept Target:** See `/workspace/lunc-reports/2026-12-31-ue5-portrait-concept.png` (clearly labeled **CONCEPT ART** — illustrates the UE5.6 MetaHuman portrait target for an original Bull soldier, not an in-game render).
