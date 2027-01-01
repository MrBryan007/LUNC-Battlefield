# LUNC Battlefield: Unreal Engine 5 as the main game

**Date:** December 31, 2026 (facts checked the same evening, about 8:15–8:45 PM PT)
**Decision this follows:** Bryan, Dec 31, 2026, 8:11 PM PT: **"Make Unreal Engine 5 the main game, keep the browser version as a demo."** Earlier the same day: "This game is still not where I want it to be."
**Status:** Plan only. Nothing installed, no accounts created, no money spent, no repo created. This replaces the recommendation in [`docs/UNREAL-PLAN.md`](UNREAL-PLAN.md) (Dec 30), which kept the browser version as the main game. The research in that file still applies unless this one says otherwise.

> **Concept images referenced here are AI-generated CONCEPT ART**, not Unreal renders: `docs/research/unreal-concept/` and `/workspace/lunc-reports/2026-12-31-ue5-portrait-concept.png`.

**Visual targets:** LMG's Martin Apartment Tour (UE5, MetaHumans, compiled to WebAssembly/WebGPU; frames in `/workspace/lunc-research/reel-Dhl3oVTgTOD/`, analysis in `docs/research/lmg-martin-report.md`) and the GTA 6 Lucia close-up (frames in `/workspace/lunc-research/reel-DgrhHE8uSqH/`). Both are posed or cinematic shots. The Lucia frame was filmed off a monitor with AI picture enhancement on an RTX 5090. They show the look to aim for, not what a first slice will reach.

**Setting stays the same in UE5:** an open-field battlefield (not a city), Bulls vs Bears, a market-driven frontline, data-truth labels, and a zoomed-out drone/Commander view.

---

## Summary in plain words

1. **The UE5 game can't be built properly on the computers we have today.** Bryan's MacBook Pro is an M1 with 8 GB of memory. Epic's minimum for a Mac is 16 GB, and the M1 can't use Nanite (UE5's detail system). Epic also says M1 Macs can't render MetaHuman hair strands. My build computer is Linux with no graphics card.
2. **The realistic place to build is a Windows PC with an NVIDIA RTX graphics card and 32 GB of memory.** New, that is roughly $1,200–$1,900. Used RTX 3070 desktops with 32 GB were listed around $750–$1,000 this week. Buying one is Bryan's decision, because it costs money.
3. **Cloud PCs work but cost money every month** (about $28–$45 a month for a Shadow-style cloud PC, or about $0.90 an hour for a rented RTX 4090), and they need accounts. There is **no truly free path** to the target look.
4. **The Mac can still do useful prep work at $0:** planning, asset lists, C++ and Python code, Blender models, and possibly a grey-box blockout if the editor opens at all on 8 GB (untested).
5. **Milestone 1** is one small, polished, playable slice: a 200 × 200 m open-field patch at dusk, one Bull MetaHuman soldier with a rifle, a Bear squad of 3–5, a tank wreck, Megascans ground, Lumen lighting, spatial audio, a drone-view toggle, and a frontline marker driven by the LUNC price with its data-truth label. **About 6 weeks after a capable machine and installs exist.**
6. **The browser version becomes a demo:** bug fixes and performance only, no new features.

---

## 1. Where it can be built (ranked)

### Rank 1: Windows PC with an NVIDIA RTX GPU and 32 GB RAM (recommended)

Epic's recommended Windows spec for UE 5.9: Windows 11, 32 GB RAM, DirectX 12 GPU with 8 GB or more of graphics memory ([UE 5.9 specs](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine)). MetaHuman Creator and Animator are happier with more: Epic recommends at least 16 high-performance cores, 32 GB RAM, and an RTX 3070 / RX 6800 XT / M2 Ultra class GPU with 8 GB VRAM ([MetaHuman hardware requirements](https://dev.epicgames.com/documentation/metahuman/metahuman-hardware-requirements-in-unreal-engine)).

| Build | Example found (checked Dec 31, 2026) | Price | Notes |
|---|---|---|---|
| **Budget, new** | Stormcraft Sirius prebuilt: RTX 5060 (8 GB), Core i5-14400F, **16 GB** DDR4, 1 TB SSD ([PC Guide deal](https://www.pcguide.com/deals/rtx-5060-prebuilt-pc-dips-under-1200-with-newegg-after-christmas-deal/)) | **$1,199.99** on sale | Ships with 16 GB. Would need a RAM upgrade to 32 GB (cost not checked). 8 GB of graphics memory is the low end for Lumen and MetaHumans. |
| **Budget, used** | Used RTX 3070 desktops with 32 GB RAM listed on eBay, e.g. i7-10700 / RTX 3070 / 32 GB / 1 TB at $831.98; ASUS i7-11700F / RTX 3070 / 32 GB at $749.99 ([UsedGamer listings, Dec 31, 2026](https://www.usedgamer.com/prices/pc-rtx-3070)) | **about $750–$1,000** | RTX 3070 has 8 GB graphics memory. Used means no warranty; check condition. |
| **Mid, new (best fit)** | ABS Kaze II Mini Aqua: RTX 5060 Ti **16 GB**, Core Ultra 7 260K, **32 GB** DDR5, 1 TB SSD ([Tom's Hardware](https://www.tomshardware.com/pc-components/save-usd400-on-an-rtx-5060-ti-16gb-prebuilt-gaming-pc-complete-liquid-cooled-micro-atx-rig-with-32gb-ddr5-1tb-ssd-and-20-core-intel-core-ultra-7-260k)) | **$1,899** on sale | 16 GB graphics memory and 32 GB RAM suit MetaHumans, Lumen hardware ray tracing and later larger battles. |

The Dec 30 estimate of $1,000–$1,800 still roughly holds; the mid build seen today is $1,899. Prices move weekly. **Nothing gets bought without Bryan deciding.**

On this PC the full target is reachable: MetaHuman Creator in the editor, strand hair, Nanite, Virtual Shadow Maps, Lumen with hardware ray tracing, Substrate skin, and Windows packaging.

### Rank 2: Cloud GPU / cloud PC (works, costs money, needs accounts)

| Option | Price seen | Fit |
|---|---|---|
| Shadow cloud PC (streamed Windows PC) | Paid plans from **$28.49/month** (Neo, 210 h/month) up to **$44.99/month**; "Power" tiers with 28 GB RAM and 20 GB graphics memory are $41.24–$44.99/month ([plan list](https://www.positioniseverything.net/tools/shadow-pc/pricing/), third-party summary) | Closest to "a PC without buying one". Streamed over the internet to the Mac, so it depends on Bryan's connection. Storage on the cheaper tiers is 256–512 GB. |
| Rented RTX 4090 (RunPod and similar) | **from $0.89/hour** on RunPod Secure Cloud ([RunPod](https://www.runpod.io/gpu-models/rtx-4090)); other marketplaces list $0.34–$0.43/hour | Built for AI jobs, not interactive editing. A Windows desktop with a display stream would need extra setup. 40 hours a month at $0.89 is about $36, plus storage. |
| Workstation GPUs on AirGPU-type services | $0.65–$1.55/hour depending on card ([GPU Economy list](https://gpueconomy.com/providers/airgpu)) | Same caveats. |
| AWS g5.xlarge (NVIDIA A10G) | about **$1.01/hour** on demand ([Vantage](https://instances.vantage.sh/aws/ec2/g5.xlarge)) | Needs a Windows license setup and remote desktop. |

None of these is free. All need an account and a payment method, which only Bryan can create and approve. Cloud is reasonable for a trial month to see the UE5 look before buying hardware, but it is Bryan's call.

### Rank 3: Bryan's MacBook Pro (M1, 8 GB, macOS 27.3.1): prep and maybe a grey box, not the main build

Epic's macOS requirements for UE 5.9 ([Mac requirements](https://dev.epicgames.com/documentation/unreal-engine/macos-development-requirements-for-unreal-engine)):

| Item | Epic says | Bryan's Mac |
|---|---|---|
| macOS | Minimum Sonoma 14.5 | macOS 27.3.1: meets it |
| Memory | **Minimum 16 GB**, recommended 32 GB+ | **8 GB: below minimum** |
| Processor | Minimum M1 or M2 depending on features; recommended M3 | M1 |
| Lumen, software ray tracing | Apple Silicon M1+ | Yes, on paper |
| Lumen hardware ray tracing, MegaLights | M2+ (experimental) | No |
| **Nanite and Virtual Shadow Maps** | **M2+ (beta)** | **No** |
| MetaHuman hair strands | "Mac users with an M1 chip won't be able to render strands" ([MetaHuman requirements](https://dev.epicgames.com/documentation/metahuman/metahuman-hardware-requirements-in-unreal-engine)) | No strand hair |
| Xcode (only needed for C++ and packaging on Mac) | Minimum Xcode 26.0; **Xcode 26.4 is not compatible** | Not checked |

**What could work on the Mac (untested):**
- Installing the editor and opening a small empty or template project. It may open; with 8 GB shared by macOS and the editor it will likely swap to disk and stutter.
- A **grey-box blockout**: simple shapes for the 200 × 200 m patch, trenches, the tank wreck position, camera paths. Low settings, Lumen off or low, no Nanite.
- Running **packaged** builds of a small slice made elsewhere, at reduced settings, to check it plays.
- Everything that is plain files: code, configs, docs, Blender.

**What won't work well or at all:**
- MetaHuman authoring (Epic recommends 32 GB; no strand hair on M1).
- Lumen at quality, large Nanite scenes (no Nanite on M1), big Megascans foliage scenes.
- Shader compiling and cooking at usable speed.
- Judging the target look. A scene tuned on the M1 would not show what UE5 can do.

**Does the external hard drive help?** Only with **disk space**, not speed or memory. The project, downloaded Megascans and the Derived Data Cache (DDC, the editor's cache of processed assets and shaders) can live on it, which keeps the Mac's internal disk free. If it is a spinning hard drive or connects over plain USB, loading and shader work get slower; an external SSD is fine for storage. It does not add RAM, so it does not fix the 8 GB problem. Its size and type are unknown; see the checklist.

**Disk space to plan for (any machine):** Epic Games Launcher about 3 GB; a minimal engine install commonly about 30–40 GB, and a full editor with starter content often over 100 GB ([third-party estimate](https://unreal-engine.org/download.html)). Add Xcode on Mac (large), Visual Studio on Windows, the project, Megascans downloads and DDC. **Plan on 250 GB free** to be safe. Epic does not publish one fixed number.

### Rank 4: My build computer (Linux, no GPU)
Checked today: 8 CPU threads, 15 GB RAM, about 25 GB free disk, no GPU. It can't run the editor with a view, render, or judge visuals, and it doesn't have room for the engine. I can write code, configs, scripts and guides here, and review screenshots made on the UE machine.

### Is there a free path?
**No free path reaches the target look.** What is free:
- Unreal Engine, MetaHuman, and the Megascans/Megaplants libraries (see licenses below).
- Prep work on the Mac and code written by me.
- Possibly borrowing or using a capable PC Bryan already has access to (work, school, a friend or family member). None is known. If one exists, it is the only $0 way to build the real thing.

---

## 2. Licenses, accounts and delivery (checked Dec 31, 2026)

| Item | Current terms | Meaning for LUNC |
|---|---|---|
| **Unreal Engine license** | UE 5.9 (Dec 10, 2026) EULA: free with no seat license under **$10 million** revenue in the last 12 months. Royalty **5%** of a product's lifetime gross revenue **after the first $1 million** (3.5% for eligible Launch Everywhere with Epic releases). AI agents don't need their own seat. ([Epic](https://www.unrealengine.com/news/whats-changing-in-the-unreal-engine-eula-with-5-9)) | $0. Bryan accepts the EULA when he installs. |
| **Epic Games account** | Needed to download the engine through the Epic Games Launcher and to use Fab. | Bryan creates or signs in himself. I won't create accounts. |
| **Fab / Quixel Megascans** | The whole Megascans library (about 23,000 products) and Megaplants are **free on Fab with no end date** since Nov 12, 2026, under the **Fab Standard License**: commercial use, any engine. Don't redistribute raw assets on their own. ([3DArt summary](https://www.3dart.it/en/megascans-free-fab-2026/), [Fab licenses](https://dev.epicgames.com/documentation/fab/licenses-and-pricing-in-fab)) | Best free source for ground, mud, rocks, grass and trees. Keep raw Fab files out of any public repo. |
| **MetaHuman** | MetaHuman Creator is built into UE 5.6 and later, free under the UE license. Original characters only; no real people or other games' characters. | Bull and Bear hero soldiers and photo-mode portraits. Crowds use lighter soldiers. |
| **itch.io download** | Free to host downloadable builds. (Browser-game uploads have size limits, which matter only for a web build.) | Best $0 way to share a Windows build. Needs a Bryan-owned itch.io account. |
| **Epic Games Store** | Self-publishing reportedly has a **$100 per-game submission fee** (recoupable) ([third-party summary](https://www.trapster.gg/blog/epic-games-store-for-developers); not confirmed on an Epic page today). | Costs money, so not for now. |
| **Steam** | $100 Steam Direct fee per product. | Not for now. |
| **Web target** | UE 5.9 adds an **experimental** web platform (WebAssembly + WebGPU). It uses the **mobile renderer** (no Nanite, virtual shadow maps or hardware ray tracing), needs a source build of the engine and Emscripten, and works best in Chrome. ([UE 5.9 release](https://www.unrealengine.com/news/unreal-engine-5-9-is-now-available), [web export notes](https://webgpu.com/stories/unreal-engine-5-9-webgpu-export/)) | UE5 can still target the web, but not at the Martin/MetaHuman quality level without Nanite. Later experiment only. The browser demo stays the three.js game. |

---

## 3. Milestone 1: one small, polished, playable slice

**Goal:** prove the UE5 look and the core LUNC idea in one small scene, and compare it honestly with the browser demo.

### Contents
- **Map:** about **200 × 200 m** open-field frontline patch at **dusk**. Rolling ground, a shallow trench line, mud and grass, scattered rocks. No buildings, no city.
- **Player:** **one Bull soldier, MetaHuman**, third person, full kit (helmet, plate carrier, primary rifle, sidearm, grenades, dog tags), woodland camo with Bull insignia. Walk, run, crouch, aim, fire.
- **Enemy:** **one Bear squad of 3–5 AI soldiers** (MetaHuman or lighter rigged soldiers with Bear ash-gray camo) that take cover, move and shoot back with simple State Tree AI.
- **Set dressing:** **one tank wreck** (burnt, mud-covered), sandbags, a short barbed-wire run.
- **Surfaces:** **Megascans** ground materials, grass and rocks; Megaplants or Megascans grass.
- **Lighting:** **Lumen** global illumination and reflections, **volumetric sky and clouds**, dusk sun, fog in the low ground.
- **Audio:** spatial gunfire (rifle by weapon), footsteps on grass and mud, wind and field ambience, using the free licensed clips already gathered for the browser version where licenses allow reuse.
- **Camera:** third-person play, plus a **drone-view toggle** that rises to a top-down view of the whole patch and back.
- **Market:** a **placeholder LUNC price feed** driving a **frontline marker** across the patch, with its **data-truth label** (LIVE / CALCULATED / ESTIMATED / SIMULATED / PARTIAL / UNAVAILABLE). "Placeholder" means it can replay recorded prices when offline, and that replay is labeled SIMULATED, never LIVE.

### Acceptance criteria
1. The slice launches from a packaged Windows build and from the editor, with no crashes in a 10-minute play session.
2. The Bull soldier moves, aims and fires in third person; the Bear squad reacts (takes cover or returns fire).
3. Drone-view toggle goes up and back smoothly; the frontline marker and its label stay readable from the drone view.
4. The frontline marker moves when the price changes, in the same direction as the browser version for the same price series (same mapping math).
5. Every market value on screen carries a data-truth label, and offline or replayed data is never labeled LIVE.
6. Spatial audio: sounds change with direction and distance when turning and moving.
7. Performance target: **60 fps at 1080p** on the mid PC (RTX 5060 Ti 16 GB class) with Lumen on; **at least 30 fps** on the budget builds (8 GB graphics memory). Measured with UE's `stat fps` / `stat unit`, screenshots saved.
8. Screenshots from fixed cameras: third-person, drone view, soldier close-up. Side by side with the browser demo from matching angles, labeled honestly.
9. Asset licenses recorded in the new repo's license file.

### Week-by-week schedule
Starts only after a capable machine, accounts and installs exist ("Week 0"). Estimates assume AI-driven work with Bryan reviewing screenshots a few times a week. Shader compiles, asset cleanup and MetaHuman setup can add time.

| Week | Work | Checkpoint for Bryan |
|---|---|---|
| **0. Setup** | Bryan: accounts, Epic Games Launcher, UE 5.9, Visual Studio with C++ tools, Blender, Git LFS. Me: repo layout, project settings, scripts. | Empty project opens; a screenshot from the editor reaches me. |
| **1. Blockout** | 200 × 200 m landscape, trench line, dusk sky placeholder, third-person template character, drone camera toggle. | Grey-box video or screenshots of both cameras. |
| **2. Ground and light** | Megascans ground layers, grass, rocks, tank wreck, sandbags, wire; Lumen and volumetric dusk lighting. | Before/after lighting shots. |
| **3. Bull soldier** | MetaHuman Bull with full kit and camo, rifle, animation set (free Epic/Fab animation packs), firing. | Soldier close-up vs the browser photo mode and the Lucia reference, labeled honestly. |
| **4. Bear squad and audio** | 3–5 Bear AI with cover and return fire; spatial audio pass. | Short gameplay clip. |
| **5. Market frontline** | HTTP price feed (CoinGecko), replay placeholder, frontline marker, data-truth label widget, drone-view readability. | Frontline moving with price, labels visible. |
| **6. Polish and package** | Performance pass to the fps targets, bug fixes, packaged Windows build, comparison sheet. | Milestone 1 review: keep going, change direction, or stop. |

### What it needs to run on
- **Build:** the Windows RTX PC (rank 1) or a cloud PC (rank 2).
- **Play the packaged build:** a Windows PC with a DirectX 12 GPU; the build PC itself for testing. The M1 Mac may run a Mac-packaged build at reduced settings (no Nanite), untested.
- **iPhone 15 Pro Max:** not a UE5 target for milestone 1.

---

## 4. Milestones 2–4 (high level)

| Milestone | Scope | Rough time after milestone 1 |
|---|---|---|
| **2. Commander and frontline** | Full drone/Commander view over a larger field (about 1 × 1 km), live LUNC price feed with fallbacks, frontline across the map, Commander HUD with truth labels, Bull and Bear squads with variants. | 3–4 weeks |
| **3. Battle scale and arsenal** | Mass Entity crowds for hundreds of soldiers, tanks, IFVs, helicopters and artillery from `docs/MILITARY-ARSENAL.md`, Niagara smoke, fire and explosions, full spatial sound set, MetaHuman photo mode for hero close-ups. | 4–8 weeks |
| **4. Game layer, markets, release** | Commander mode gameplay (abilities, missions, XP/ranks, Moon Shot labeled as game FX), markets expansion and play-money predictions from `docs/MARKETS-EXPANSION.md`, packaged release on itch.io. | 6–10 weeks |

Matching today's browser feature set in UE5 is still roughly **3–4 months** after milestone 1 starts, as estimated on Dec 30.

### Carrying over the market-driven frontline and data-truth labels
- **Fetching prices:** UE's HTTP module (`FHttpModule`) sends HTTPS GET requests to the same public endpoints the browser uses, e.g. `https://api.coingecko.com/api/v3/simple/price?ids=terra-luna&vs_currencies=usd&include_24hr_change=true`. Native builds have no browser CORS rules, which avoids the CoinGecko CORS errors seen in the browser playtest. JSON is parsed with UE's JSON module.
- **Rules reused unchanged:** polling intervals, timeouts, backoff, cache and staleness rules, and fallback chains from the browser code and `docs/MARKETS-EXPANSION.md`.
- **Truth labels:** a C++/Blueprint enum with the same six values as `DataTruth` in `js/config.js` (LIVE, CALCULATED, ESTIMATED, SIMULATED, UNAVAILABLE, PARTIAL), shown by a UMG badge next to every market value. Stale data drops from LIVE to the correct lower label; failed fetches show UNAVAILABLE; replayed or test prices are SIMULATED.
- **Frontline math:** port `js/price-territory.js` so the same price gives the same frontline position as the browser demo. Add a test that feeds recorded price series to both and compares.
- **Locked rules stay locked:** the game layer never changes market values or the frontline; predictions use play money only and score only on LIVE prices.

---

## 5. How I (the AI) can help without running UE

- **Code:** write C++ classes (price feed, truth labels, frontline math, drone camera, soldier and squad logic), config files (`DefaultEngine.ini`, `DefaultGame.ini`, scalability settings), and **Python editor scripts** that place terrain layers, props, lighting and cameras, so work is repeatable. Blueprints are binary files, so I write C++ or Python equivalents and give click-by-click Blueprint steps only where a Blueprint is simpler.
- **Assets:** Blender scripts (free) to prepare models, LODs and variants; asset lists with license checks.
- **Guides:** step-by-step install and setup guides with screenshots of each menu, written for Bryan's machine.
- **Remote help on his Mac, only with scripts he approves:** small shell scripts he runs himself (check disk space and memory, check the external drive, install checks, collect editor logs). I don't install anything or sign in to anything for him.
- **Driving the editor:** UE 5.9 includes **Unreal MCP (Experimental)** and an Unreal Assistant that connects AI agents to the editor, plus a Fab toolset ([UE 5.9 release](https://www.unrealengine.com/news/unreal-engine-5-9-is-now-available)). This only works on the machine running the editor, and connecting me to it would need Bryan's setup and approval.
- **Review:** compare screenshots against the references and report honestly.

### Repo layout (proposed new repo `LUNC-Battlefield-UE`)
```
LUNC-Battlefield-UE/
  LUNCBattlefield.uproject
  Config/            DefaultEngine.ini, DefaultGame.ini, DefaultScalability.ini
  Source/            C++ modules: Market/, Frontline/, Camera/, Units/, UI/
  Content/LUNC/      our own maps, materials, Blueprints (Fab/Megascans kept out of public repo or via LFS by decision)
  Tools/Python/      editor scripts
  Tools/Blender/     asset prep scripts
  Docs/              setup guides, milestone notes, screenshots list
  LICENSES.md
  .gitignore         Binaries/ DerivedDataCache/ Intermediate/ Saved/ Build/
  .gitattributes     Git LFS for .uasset .umap .fbx .wav .png .exr .hdr
```
**Git LFS on free GitHub:** each account gets **10 GiB LFS storage and 10 GiB LFS bandwidth per month**; if a $0 budget is set, going over blocks LFS until the next month instead of charging ([GitHub LFS billing](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-storage-and-bandwidth-usage)). The largest LFS file on Free is **2 GB** ([limit summary](https://hyperobserve.com/limits/github/git-lfs-file-size/)). Every new version of an LFS file counts again toward storage. A UE project with Megascans can pass 10 GiB quickly, so: keep the repo **private or code-only**, commit source assets sparingly, and keep big Fab downloads and packaged builds on the external drive. Fab license terms also forbid redistributing raw assets, so a public repo must not contain them.

---

## 6. What Bryan needs to provide or decide

1. **Hardware choice:** (a) buy a Windows RTX PC (used about $750–$1,000, new budget about $1,200 plus RAM, mid about $1,900), (b) try a paid cloud PC (about $28–$45 a month), (c) use only the M1 Mac for prep and a grey box, or (d) use a capable PC he can borrow, if one exists.
2. **Epic Games account:** OK to create one, or tell me if he already has one. He signs in himself.
3. **Fab / Quixel sign-in:** uses the same Epic account; needed to download free Megascans.
4. **Disk space:** how big the external drive is, whether it is an SSD or a hard drive, and how much free space the Mac has. Target about 250 GB free on the build machine.
5. **Time at the keyboard:** about 1–3 hours for downloads and installs, plus short reviews of screenshots during each week.
6. **New repo:** approval to create `LUNC-Battlefield-UE` on his GitHub, and whether it is private.
7. **Optional later:** an itch.io account for sharing builds. Not needed for milestone 1.

---

## 7. Browser version becomes a demo

From now on the browser version (live at https://mrbryan007.github.io/LUNC-Battlefield/) gets **bug fixes and performance work only, no new features**. Standing rules still apply: market-driven frontline and data-truth labels stay intact, normal merges only, CI before main.

Fix list from the Dec 31 playtest (screenshots in `/workspace/lunc-playtest-2026-12-31/`; the playtest ran on software rendering, so its frame-rate numbers are pessimistic):

1. Stutter with 5–15 s input lag; 6–7k draw calls and over 1M triangles; FPS overlay contradicts itself.
2. Menu load took 1–1.5 min; menu still says "v10".
3. "Hit 7 enemy infantry" stuck at 0/7, with a frozen 75 s timer.
4. F key triggers browser fullscreen instead of the frontline, leaving a black bar.
5. Translucent polygon band across the sky; opaque egg-shaped smoke; white untextured rocks; overlapping helicopters; duplicated and cut-off objective labels.
6. Vehicle pop-in.
7. 0 GLB models spawned and 1 failed asset.
8. CoinGecko CORS and Binance WebSocket errors.
9. Photo mode froze about 45 s, clipped the top of the helmet, and the face looks cartoonish.

A fuller code and performance audit is expected at `/workspace/lunc-audit-2026-12-31/AUDIT.md`; merge its findings into this list when it lands.

The browser demo also stays the reference for the market rules: the UE5 port must match its frontline and labels.

---

## Facts not verified today
- Whether the UE editor actually opens and is usable on the 8 GB M1 (never tested).
- External drive size, type (SSD or hard drive) and free space; Mac internal free space; installed Xcode version.
- Whether Bryan already has an Epic Games account.
- RAM upgrade cost for the $1,199.99 budget build.
- Shadow prices come from a third-party summary, not Shadow's own page. Epic Games Store $100 fee comes from a third-party summary.
- Engine disk size is a third-party estimate; Epic publishes no fixed number.
- Cloud GPU prices change often and depend on region and availability.
