# AI-built games: research notes for LUNC Battlefield

Researched December 30, 2026 (PT). Times, costs, token counts and player numbers below are the creators' own claims unless stated otherwise. I checked web pages and game files, but did not personally play through the games. "Playable link" means a public game page loaded and contains a game.

**Verdict terms**
- **Playable:** a public game or store page exists.
- **Creator says gameplay:** the creator describes real-time footage, but I found no public build to confirm it.
- **Rendered 3D:** the creator says the footage was rendered with Blender or cloud GPUs. This is different from AI-generated video.
- **Unverified:** the evidence does not settle it.

Where a detail such as rendering, physics or netcode is not mentioned, I found no public information about it; I have not filled those gaps with guesses.

The parallel researcher's file `/workspace/lunc-live/docs/AI-GAMES-NOTES.md` appeared while this report was being written. Its additional findings are folded in here, including web-build asset sizes and some implementation details. Where the two differ, this report uses the creator's own post: for example, Starglade's Astra 6.3 version is at starglade-astra, and Adil Alimzhanov linked Backbone directly in the thread about his runner game.

## Counting

| Post | What I could identify | Original creator source found | Public playable build or store page found and loading |
|---|---|---|---|
| 1. WorldStar / Whop | 1 game + 4 non-game demos + intro | 1 of 1 game | 1 of 1 game |
| 2. getintoai | 17 entries (the brief describes 18; one remains unidentified) | 17 of 17 | 9 of 17 |
| 3. metav3rse / Higgsfield | 14 entries + cover slide | 9 of 14 | 5 of 14 (all described as "light web versions") |

---

## Post 1: WorldStar, Whop partnership

Source: [Instagram post 1](https://www.instagram.com/p/Dhin-K-GBF-/), read through its [public captioned embed](https://www.instagram.com/p/Dhin-K-GBF-/embed/captioned/). I also viewed frames from six videos embedded in that public embed. A seventh video file failed to download.

**Claims in the caption:** Claude Opus 5.6 had been out only a few days, and creators were using it to build businesses on Whop: identifying valuable Pokémon cards, real estate walkthroughs, interactive games and apps. It says revenue for software and AI businesses on Whop "has nearly doubled over the past year." No data is given for that figure. The post ends with **#whoppartner**.

| Item | Creator | Built with | Verdict | Link |
|---|---|---|---|---|
| 1. Intro | WorldStar | — | Advertisement showing a person holding cash | Post 1 |
| 2. Pokémon Card Flipper | Credited on screen to SkadooshGG on X | Opus 5.6 + Whop | Promotional screen overlay on camera footage; the sale itself is unverified | [creator post](https://x.com/SkadooshGG/status/2136131982325411893) |
| 3. Motion design | Unclear on-screen handle | Opus 5.6 | Motion-design demo, not a game | — |
| 4. Real estate walkthroughs | On-screen handle appears to be everestchris6 | Opus 5.6 + Whop per the ad | 3D walkthrough; not a game | [related creator post](https://x.com/everestchris6/status/2136138886325936428) |
| 5. Bike Around NYC | Anmol Tukrel (@anmoltukrel), Anthropic | 100+ Opus 5.6 agents, Three.js, open map data | **Playable** browser experience | [Play](https://bikearoundnyc.com) |
| 6. App design comparison | Not identified | Caption says Opus 5.6; image labels say Fable 5.2, GPT-6.3 Astra and **Opus 5.4** | Landing-page comparison, not a game | — |

### Bike Around NYC (the only game)
- Tukrel says that, as launch testing, more than 100 Opus 5.6 agents recreated Manhattan in code. Players fly over the city and land on a bike. He recommends desktop.
- **Workflow lessons he published:** give agents tiny jobs (one agent did only trees, another tested all 670 bike docks); have agents build a robot cyclist to find places where it gets stuck; assign a couple of agents only to "make it faster," which cut the wait before riding from 48 seconds to under 20.
- **Rendering:** Three.js, with streets, buildings, trees and docks placed from OpenStreetMap, Overture Maps, NYC Open Data and bike-share data. Invented shops fill gaps. He prioritized performance over higher-fidelity pedestrians.
- The ad presents it as an example of building with Opus 5.6. Nothing I found shows that this game was built or sold on Whop. Physics and netcode were not described.
- Sources: [launch post](https://x.com/anmoltukrel/status/2135147978532737435), [lesson 1](https://x.com/anmoltukrel/status/2135147981095506203), [lesson 2](https://x.com/anmoltukrel/status/2135147983561994532), [lesson 3](https://x.com/anmoltukrel/status/2135147985281712234), [Inven Global](https://www.invenglobal.com/articles/30341/100-claude-opus-56-agents-rebuild-manhattan-and-you-can-bike-through-it).

### Other items in the ad
- **Pokémon Card Flipper:** the video overlays prices on trading cards and identifies an Umbreon VMAX at $2,264.70, showing a previous purchase of $1,815 and a profit of $449.70, with a "Live on Whop" label. These are on-screen advertising claims.
- **Real estate:** a stylized home interior and pool, with small reference images in the corner. A related post by @everestchris6 describes turning video into a walkthrough: recover the camera path, build in Blender with code, bake lighting, export to Three.js, and use a critic to compare rounds. That post also claims income of $4k–$15k per project, which is unverified.
- **Motion design and app design:** neither is a game. The app-design caption names Opus 5.6 while the screenshot labels one panel "Opus 5.4."
- A separate [Whop Instagram post](https://www.instagram.com/whop/p/DheYXICoCKS/) makes different revenue claims (over $265M gross this year). Those figures also come from Whop and are not needed for the game research.

---

## Post 2: getintoai, roundup of AI-built games

Source: [Instagram post 2](https://www.instagram.com/p/DhjEfQvGCzN/), posted December 29, 2026. The main page returned 403, but the caption was available from a saved public copy. The caption highlights Defilade, the two-day Dune game, the 22-minute space shooter and the chicken game, and names Claude Opus 5.6 and GPT-6.3 Astra. I could not view this carousel's individual slides, so the entries below follow the credits supplied in the brief. A similar post by evolving.ai also credits @OpenAI without identifying a specific game in the saved information; that may account for the missing eighteenth entry, but this is unverified.

| Game | Creator | Built with | Verdict | Link |
|---|---|---|---|---|
| Arrakeen (Dune-style sandworm multiplayer) | @deni_ersht | Opus 5.6 via Grok Bot, Three.js, Higgsfield MCP, WebSockets | **Playable** | [Play](https://sandwake.apps.grok.bot/) |
| Desert sniper | @Leo_Elory | Opus 5.6, Claude Code, Three.js, Jolt, custom shaders | **Disputed / unverified.** Creator says real gameplay; a Community Note questioned it; only a waitlist found | [creator post](https://x.com/Leo_Elory/status/2136931844734251487) |
| West Berlin taxi | @disco_tig | Astra 6.3, Three.js | **Creator says gameplay; unverified.** No playable link found | [creator post](https://x.com/disco_tig/status/2137579797769605545) |
| Beetle boss fight ("new boss") | @cabinw | Godot, Opus 5.6, Astra 6.3, Codex, Kling, Midjourney | **Engine gameplay, unreleased** per creator | [creator post](https://x.com/cabinw/status/2136899851896139812) |
| Low Sun (downhill longboard) | @brandongalang | Opus 5.6, all code | **Playable**; desktop keyboard | [Play](https://claude.ai/artifact/Ad1AgixsAzWAp4y6p6zkCA) |
| Fallout-inspired turn-based RPG | @MengTo | Opus 5.6, Three.js, Tripo3D, Muse Video 2 | **Engine footage per creator; not released** | [creator post](https://x.com/MengTo/status/2136863849504788721) |
| Bloodborne-inspired ARPG | @MengTo | Opus 5.6, Seedream 5.0 Pro, Muse Video 2, Tripo3D | **Engine footage per creator; early demo, not released** | [creator post](https://x.com/MengTo/status/2136478194568188283) |
| Breakline (5v5 paintball) | @jankrom123 | Astra 6.3, custom WebGPU, WASM SIMD | **Playable**, requires WebGPU | [Play](https://breakline-speedball.openai.chatgpt.site) |
| ASHLINE (volcano snowboard) | @woodxbt | Opus 5.6; published bundle contains Three.js and Jolt | **Playable** | [Play](https://woodxbt.xyz/volcano) |
| Aftershock (destructible city) | @mattshumer_ | GPT-6.3 Astra, Spawn | **Playable** | [Play](https://www.spawn.co/@mattshumer/aftershock) |
| xQc western game (Western Rob Run) | xQc; shared by @alexmichael | Claude Opus 5.6 and other AI agents | **Live-streamed in-development game**; no public build found | [clip post](https://x.com/alexmichael/status/2137322058711175492) |
| Scrapjaw (164 KB space game) | @vib3coded | GPT-6.3 Astra, raw WebGL 2 | **Was playable** per an independent test; original link now returns 402 | [creator post](https://x.com/vib3coded/status/2133669351354147004) |
| Starglade (MOBA) | @kevin_t_ngo | GPT-6.3 Astra, Three.js, fal | **Playable**, desktop and mobile | [Play](https://kevintngo.github.io/starglade-astra/) · [Repo](https://github.com/kevintngo/starglade-astra) |
| Wrong Way Chicken | @0xnickonchain | Opus 5.6, Claude Code, Three.js, Cloudflare Worker + D1 | **Playable**, phone and desktop | [Play](https://wrongwaychicken.ohscene.com) |
| FALL LINE (downhill bike) | @RasterRain | GPT-6.3 Astra, Meshy Agent, Three.js | **Playable** | [Play](https://meshy.land/games/fall-line) |
| The Early Life Crisis | Instagram @theearlylifecrisis.th; X @seftsaint | About 2 months of work; Astra 6.3 and Opus 5.6 | **Creator says gameplay;** an earlier related build has a play link | [creator post](https://x.com/seftsaint/status/2135640115875852453) |
| Defilade (RTS) | RBGames | Godot, mostly human-made, some AI assistance | **Released commercial game** | [Steam](https://store.steampowered.com/app/5246700/Defilade/) |


### Arrakeen — @deni_ersht
- **What:** unofficial, non-commercial Dune fan game like Slither.io. Ride a sandworm, eat spice, fight rivals, or fly an ornithopter. Mobile controls use swiping, according to [AgentPlugins](https://agentplugins.pro/ai-games/claude-opus-5-6/).
- **Workflow:** started by asking, by voice, to recreate a four-second worm-drift scene. He says it was not one-shot: two days of voice conversations with his Grok Bot, using Opus 5.6, and about 100 pull requests across parallel cloud agents in 48 hours.
- **Netcode:** server-authoritative 30 Hz simulation over WebSockets with client-side prediction, for 8 worms and 8 ornithopters. Regional servers, global leaderboards and voice chat.
- **Assets and performance:** four different generated characters were rigged with Higgsfield MCP to one shared 66-joint skeleton, sharing animation and combat. For iPhone, he compressed textures and removed 89% of triangles from distant characters.
- **Engagement:** he reported 22,378 unique players after 48 hours and said he gave his bot books on addictive gameplay to work on retention: [48-hour update](https://x.com/deni_ersht/status/2137286582830846432).
- **Verdict:** playable. The page title is ARRAKEEN and its bundle uses Three.js, WebGL and WebSockets. Source: [creator post](https://x.com/deni_ersht/status/2136470370395791558).

### Desert sniper — @Leo_Elory
- **Build:** Opus 5.6, Three.js, Jolt physics and custom shaders. He describes it as running fully in a browser.
- **Workflow:** 3 prompts and about 10 minutes of his own prompting, while parallel subagents ran for 7 hours in a CPU-only Claude Code cloud session. His recommended setup was Opus 5.6, a cloud session, max reasoning, "Ultracode," and a prompt telling it how many hours to work. He says the agents took more than 400 process images as models improved.
- **Example prompt:** one public excerpt asks for five different old, unbranded pickups with dents, rust, faded paint, cracked glass, cargo and full interiors, plus bouncing suspension and wheel dust. He told it **not** to add wind or bullet drop, because he expected those by default.
- **Cost:** about 15% of his weekly limit on a $200/month subscription; he estimated API credits would have cost several hundred dollars.
- **Verdict:** disputed. He says the clip is 100% him playing and that a good gaming PC can run it at 1080p and 60 fps. He acknowledged a Community Note that quoted a mismatch between "high-fidelity cinematic scenes" and "the simpler Three.js models" in his process images. The only access link he posted was a waitlist for his own platform. I found no public playable version.
- Sources: [launch](https://x.com/Leo_Elory/status/2136931844734251487), [stack](https://x.com/Leo_Elory/status/2136935490053894545), [prompt](https://x.com/Leo_Elory/status/2136942361485738098), [wind and drop](https://x.com/Leo_Elory/status/2136935926148268244), [setup](https://x.com/Leo_Elory/status/2136961580218880184), [time](https://x.com/Leo_Elory/status/2136955955124355508), [Three.js thanks](https://x.com/Leo_Elory/status/2137025079959798215), [response to Community Note](https://x.com/Leo_Elory/status/2137264572377469209), [waitlist](https://x.com/Leo_Elory/status/2136948892327657610).

### West Berlin taxi — @disco_tig
- Drive a cab in West Berlin on the night the Berlin Wall came down. Made with Astra 6.3; the creator says "three.js only."
- The creator replied that it used "95% of weekly pro acc limit." No exact hours, size, physics or netcode details found.
- **Verdict:** unverified. The creator shared a one-hour video but I found no playable link. My request to that YouTube link returned 429, so I omitted it.
- Sources: [launch](https://x.com/disco_tig/status/2137579797769605545), [Three.js](https://x.com/disco_tig/status/2138203915816784356), [usage](https://x.com/disco_tig/status/2137776761438122332), [video post](https://x.com/disco_tig/status/2137579854765887719).

### Beetle boss fight — @cabinw
- A third-person action game; the viral clip is a fight against a dung-beetle boss in a golden field. Commenters compared it to Zelda, Dark Souls and Hollow Knight.
- **Build:** the creator says Godot with Opus 5.6 and Astra 6.3, sometimes "neon"; elsewhere Godot with Opus 5.6 and Codex. Codex is used for sound effects. One asset was code generated from an image designed with Midjourney. The creator wrote that Kling was used for movements and effects ("可灵做动作和特效"). The launch post itself did not name any AI model.
- **Design direction:** the creator wanted the hero to feel small but capable of beating a giant with the right moves.
- **Verdict:** creator presents it as an early preview for action testing, not released. It appears to be engine footage; no public build found. No time or size found.
- Sources: [launch](https://x.com/cabinw/status/2136899851896139812), [stack](https://x.com/cabinw/status/2137328151915360259), [Kling](https://x.com/cabinw/status/2136956069188673671), [Midjourney](https://x.com/cabinw/status/2137084099647189089), [sound](https://x.com/cabinw/status/2137439687438635119), [design goal](https://x.com/cabinw/status/2134828155567513734), [preview status](https://x.com/cabinw/status/2137330732913787206).

### Low Sun — @brandongalang
- A downhill longboard simulator. Brandon Galang works at Anthropic and called it a tech demo for Opus 5.6.
- **Workflow:** he opened by discussing the idea with Claude before building. He then played and gave concrete feedback such as "the shirt looks like a plastic bag" or "this is PS3/4 and I want PS5." One Claude session ran about **15 agents**, each with one job (cloth, crashes, light, sound, the rival), plus critic agents comparing against the old version; an overnight instruction was "do as much as you can over the next 8 hours." When fixes kept patching individual crashes, he asked whether there were underlying mechanics that could address it more robustly, and Claude built a real physics body.
- **Camera:** they simulated the chase car filming from behind the rider, with a parameter for how steady the footage is.
- **Verdict:** playable. He says it was fully created in code. An independent reviewer played it and found keyboard-only controls and no touch buttons.
- Sources: [workflow](https://x.com/brandongalang/status/2135125347511484742), [opening prompt and camera](https://x.com/brandongalang/status/2137187497537069529), [Neon Gamewall review](https://neongamewall.com/game/low-sun-longboard).

### Fallout-inspired and Bloodborne-inspired RPGs — @MengTo
- **Fallout-inspired:** isometric turn-based game. First shown after 36 hours; a later post says 4 days and 9 billion tokens, 99% of them cached. Tripo3D for models, Muse Video 2 for VFX. MengTo said buildings and environment objects are Three.js.
- **Bloodborne-inspired:** isometric action RPG; 3 days and 5 billion tokens. Seedream 5.0 Pro for concepts, Muse Video 2 for animation references, Tripo3D for models. MengTo put its token usage at $2,840.
- **Workflow:** image generation fixed an initially plastic look. A generated video from the current design serves as a target for animation. MengTo says coded faces and hands need much more steering than Tripo models, and that this pipeline is still too large for an overnight build.
- **Verdict:** MengTo said these games were in active development and would be released soon, and called the Bloodborne-inspired one an early demo. No public playable build found. AgentPlugins lists a Meng To gothic action RPG called "Brinehallow," but I did not confirm that connection or a playable link.
- Sources: [Fallout first](https://x.com/MengTo/status/2135990005139218569), [Fallout later](https://x.com/MengTo/status/2136863849504788721), [Three.js](https://x.com/MengTo/status/2136868647503269928), [Bloodborne-inspired](https://x.com/MengTo/status/2136478194568188283), [cost](https://x.com/MengTo/status/2136487708373700713), [animation references](https://x.com/MengTo/status/2136483730663588270), [art direction](https://x.com/MengTo/status/2136482079135383818), [release status](https://x.com/MengTo/status/2136516455328096272).

### Breakline — @jankrom123
- First-person 5v5 paintball in the browser, viewed from inside the mask. Built with Astra 6.3.
- **Tech:** a custom WebGPU renderer; WASM SIMD simulates all ten players and every paintball at 120 Hz; spatial audio with about 800 sounds; procedural wear on common sprint paths. At launch, online multiplayer was still planned, so the announced version was not online 5v5.
- **Workflow:** reference photos and videos from professional matches, first-person clips and a field layout. He dictated long, detailed descriptions covering breathing, callouts, mud, scattered paintballs and old paint marks. He used a "council" of 3 subagents that had to keep going until all gave 10/10 across VFX, audio, graphics, animation, lighting, gameplay and performance. He stresses that it was not one-shot and recommends settling an original game's art direction with images first.
- **Verdict:** playable. The live page says it needs JavaScript, WebAssembly and WebGPU.
- Sources: [launch](https://x.com/jankrom123/status/2136607035428839619), [workflow](https://x.com/jankrom123/status/2136987218535129126).

### ASHLINE — @woodxbt
- Snowboard down an erupting volcano to outrun the ash. Opus 5.6, claimed 15 hours. The post says "No game engine just code."
- **What the published code shows:** the roughly 5.1 MB main JavaScript bundle contains Three.js and Jolt, so "no game engine" means no Unity or Unreal. The page supports keyboard, gamepad and touch.
- The creator advertises a free skill and playbook, but the [playbook site](https://woodxbt.xyz) asks visitors to paste the post link and follow the creator to unlock it. I did not follow or unlock it.
- **Verdict:** playable, via the link in the creator's thread.
- Sources: [launch](https://x.com/woodxbt/status/2137225763908616247), [play link](https://x.com/woodxbt/status/2137229763790180749).

### Aftershock — @mattshumer_
- First-person city destruction on Spawn. Includes the DEAD AIR story (64 missions), a demolition mode, zombies, and multiplayer. Tools include a winch, grapple and a hold-to-rebuild control.
- Shumer said GPT-6.3 Astra "one-shotted" it. Gizmodo reports he had been iterating on similar destruction ideas, including earlier voxel-based destruction, and found many features glitchy. The Spawn page now reports **1,403 versions over 7 days** and 561 updates since release. Neon Gamewall had counted 1,372 versions on an earlier check.
- Shumer claimed 1M players on December 20. Spawn currently shows over 1.4 million plays.
- **Verdict:** playable. The page loads and supports touch, according to Neon Gamewall. I did not confirm the underlying rendering engine or netcode.
- Sources: [update with play link](https://x.com/mattshumer_/status/2131520243474244076), [1M players](https://x.com/mattshumer_/status/2134708730688061835), [Gizmodo](https://gizmodo.com/is-this-the-first-ai-generated-video-game-thats-actually-fun-2000852178), [Neon Gamewall](https://neongamewall.com/game/aftershock).

### xQc's Wild West game — xQc and @alexmichael
- @alexmichael posted clips of xQc showing the game. In one, xQc says he "just one prompted the whole thing pretty much." Later clips show a town, train station, train heists and saloon plans.
- A fan timeline, [xQc World](https://xqcworld.com/timeline), calls it **Western Rob Run**: Summit1g suggested an old western crossed with Rob Run; xQc took the world and Summit the guns. It later had a town, bank and moving train, and xQc drew the hero himself. The same timeline says xQc has used both Opus 5.6 and Astra 6.3, and started many other games in Unreal Engine 5. I could not confirm this western game's specific engine.
- **Verdict:** footage of an in-development game shown during livestreams. No public playable link found. The surrounding timeline and repeated updates undercut the "one prompt" description.
- Sources: [first clip](https://x.com/alexmichael/status/2137322058711175492), [progress](https://x.com/alexmichael/status/2137600364778246514), [latest clip](https://x.com/alexmichael/status/2138079408426713488).

### Scrapjaw — @vib3coded
- 164 KB 3D arcade flight game. GPT-6.3 Astra, claimed 22 minutes and $8.58. Vanilla JavaScript, raw WebGL 2, GLSL, Canvas 2D and Web Audio; no libraries.
- **Published prompt:** one offline HTML file; render at about 340 pixels tall and upscale with nearest-neighbour sampling; flat-shaded low-poly art, four-tone color ramps and dithering; warm furnace light against cold blue shadows; generate a repeating world in Web Workers; adaptive resolution; touch controls; reduced-motion support; browser tests including eight minutes of random input.
- An independent reviewer measured 167,512 bytes, no image or music files, and played it on December 19. The reviewer noted there are no enemies, health or levels: the player destroys asteroids and mines.
- **Verdict:** was a real playable game. The creator's link, `https://scrapjaw.vercel.app/`, now returns HTTP 402 (deployment disabled), so it is not listed as a working link.
- Sources: [launch](https://x.com/vib3coded/status/2133669351354147004), [full prompt](https://x.com/vib3coded/status/2133669484053348587), [independent test](https://www.balloonconan.com/blog/scrapjaw-164kb-ai-space-game-guide).

### Starglade — @kevin_t_ngo
- Top-down battle arena for desktop and mobile, built with GPT-6.3 Astra, Three.js and fal. A day later Astra added characters, a map and skins.
- **Current release:** 5v5 across three lanes. Solo matches run on-device with bots. Online play supports up to ten people through a separate Node server, with private rooms; bots fill empty seats and take over when a player disconnects. Touch controls: left stick to move, tap or aim to attack, drag and release to cast. Supports portrait and landscape and requires WebGL 2.
- The specific fal models used for this version were not stated.
- There is an older, different Starglade at a similar address (a 1v1 pixel-art version). The links in this table are for the Astra 6.3 version.
- **Verdict:** playable.
- Sources: [launch](https://x.com/kevin_t_ngo/status/2132577679430037902), [update](https://x.com/kevin_t_ngo/status/2132721218138866059), [README](https://raw.githubusercontent.com/kevintngo/starglade-astra/main/README.md).

### Wrong Way Chicken — @0xnickonchain
- Run the wrong way down a motorway as a chicken; dodge cars, jump over them and lie down under trucks. Single-player, with a leaderboard and controller support.
- **Build:** Opus 5.6 in Claude Code. Plain Three.js static files, one Worker and a D1 database for the leaderboard; about 4 days and around 10 million tokens.
- **Mobile handling visible in its page:** if a phone closes the page under memory pressure, the next opening starts a lighter version; after two such failures it waits for a tap. The loading bar assumes about 11.8 MB.
- **Verdict:** playable.
- Sources: [launch](https://x.com/0xnickonchain/status/2137137775388594415), [stack](https://x.com/0xnickonchain/status/2137798977018011886), [first-day stats](https://x.com/0xnickonchain/status/2137752925715955923).

### FALL LINE — @RasterRain
- First-person downhill biking. GPT-6.3 Astra and Meshy Agent, built on Three.js. The creators report three tracks at first, about 1,000 Meshy credits for 3D assets, four days of testing, lots of real POV footage and continual map tweaks. They say AI cannot nail gameplay in one shot.
- They explained that "no engine" means built directly on graphics libraries rather than a traditional engine.
- **Verdict:** playable. The current Meshy page advertises 4 tracks, touch controls and live racing for 2–8 players. The original announcement said it was best on a big screen with a controller.
- Sources: [launch](https://x.com/RasterRain/status/2135327258609156525), [how it was built](https://x.com/RasterRain/status/2135572510871785873), [no-engine explanation](https://x.com/RasterRain/status/2135377122223096235).

### The Early Life Crisis — Instagram @theearlylifecrisis.th
- The Instagram account belongs to a game by X user @seftsaint. On December 23 the creator said the project was taking shape after about **2 months**, and that Astra 6.3 and Opus 5.6 had accelerated development. The creator later said they spend at least 10 hours a day on it.
- A day earlier the same creator posted a different-sounding claim: a game built with Opus 5.6, Three.js and WebGPU from a single prompt in around 3–4 hours, with [a Claude artifact link](https://claude.ai/artifact/6wnRPNLtZmjTYVZv4Hepnc). I could not confirm that this earlier build is the same game.
- **Verdict:** the main game's footage is unverified beyond the creator's description. The two-month history is the clearest fact.
- Sources: [main post](https://x.com/seftsaint/status/2135640115875852453), [Instagram announcement](https://x.com/seftsaint/status/2135750357074800879), [time spent](https://x.com/seftsaint/status/2135662236035334578), [earlier game post](https://x.com/seftsaint/status/2135274470613111288).

### Defilade — RBGames
- **#1 claim:** supported for launch week. Several outlets reported that the $19 Early Access game, released December 15, 2026, reached number one on Steam's **global top sellers** chart. That is a sales chart, not a quality award or a permanent rank. I did not check today's chart position.
- **AI claim:** AI-assisted only. Steam's disclosure says AI tools helped make or translate in-game text, buildings, some effects, art and animations. Soldier and vehicle models, weapons, sounds and voices are human-made; the developer composed and performed the music; about 99% of animations are real motion capture. Explosions and smoke come from the developer's own particle software, tuned against real footage with AI help. Nothing is generated by AI during play.
- A fan/reference page says the solo developer began planning in early 2022 and uses Godot, funded partly through Patreon and Ko-fi. Neither Steam nor the news reports examined here says an AI model built the whole game.
- **Gameplay relevant to LUNC:** modern warfare with three factions, real-time frontlines, soldiers that use cover, rescue wounded comrades and fight through trenches, buildings and tunnels.
- **Verdict:** a released commercial PC/Mac game.
- Sources: [Steam](https://store.steampowered.com/app/5246700/Defilade/), [SoftwareDevelopment.hu, citing Wccftech](https://softwaredevelopment.hu/articles/defilade-ai-assisted-rts-steam-top/), [developer summary](https://defilade.app/developer/).


---

## Post 3: metav3rse, Higgsfield partnership

Source: [Instagram post 3](https://www.instagram.com/p/DhQ8lrnEY0r/), posted December 22, 2026 and tagged **#higgsfieldpartner**. The caption ranges "from fully playable open-world games built in a matter of hours" to historical reconstructions. Several Instagram commenters disputed this; one wrote, "This is just video generating there is no game engine running any of this." That is a commenter's opinion, not proof of AI-generated video. Several original creator posts instead describe rendering on Higgsfield GPUs.

Every gameplay slide carries a **HIGGSFIELD / OPUS 5.6** badge. No Higgsfield creator published netcode for these projects. I viewed the saved still images, not the full videos.

| Slide and project | Creator | Built with | Verdict | Links |
|---|---|---|---|---|
| 1. Cover | metav3rse | — | Advertisement cover | — |
| 2. Open world → Dust Crown | Higgsfield AI | Opus 5.6, Higgsfield MCP, Blender, Unreal | Original clip unverified; later **light web version playable** | [Play](https://dust-crown.higgsfield.app/) |
| 3. Sci-fi mech combat (VESPER) | Not named | Opus 5.6, Higgsfield per badge | **Unverified** | — |
| 4. Race across two worlds → Apex Shift | Higgsfield AI | Opus 5.6, Unreal, Higgsfield MCP, Blender, cloud GPU | Original prompt requested rendered footage; later **light web version playable** | [Play](https://apex-shift-game.higgsfield.app/) |
| 5. City in a single Blender scene | @axultan | Opus 5.6, Higgsfield MCP, Blender, Python, Higgsfield GPUs | **Rendered 3D** | [Source](https://x.com/axultan/status/2135136532034093296) |
| 6. Runner → Backbone | Adil Alimzhanov (@adilinthewild) | Opus 5.6, Higgsfield MCP | Original clip unverified; later **light web version playable** | [Play](https://backbone.higgsfield.app/) |
| 7. **Dead Avenue** zombie shooter | Not named | Opus 5.6; Higgsfield badge | **Unverified**; no original creator post or playable build found | [Repost](https://x.com/_ThisIsAbdul/status/2135540364274499687) |
| 8. Terminal first-person shooter | Not named | Higgsfield textures and 3D assets; Opus 5.6 code | **Unverified** | — |
| 9. Naval combat → Broadside | Higgsfield AI | Opus 5.6, Higgsfield MCP, Blender, Unreal, Higgsfield GPUs | Creator separates Unreal simulation from Higgsfield GPU rendering; later **light web version playable** | [Play](https://broadside.higgsfield.app/) |
| 10. Demolition simulator → Controlled Collapse | Adil Alimzhanov | Opus 5.6, Higgsfield MCP, Blender, Unreal, Higgsfield GPUs | Original described as rendered on Higgsfield GPUs; later **light web version playable** | [Play](https://controlled-collapse.higgsfield.app/) |
| 11. Eiffel Tower construction | Higgsfield AI | Opus 5.6, Higgsfield MCP, code | **Rendered 3D**, not a game | [Source](https://x.com/higgsfield_ai/status/2135133358242050499) |
| 12. 12th-century Chinese scroll | Madi (@madmadhere) | Opus 5.6, Higgsfield MCP, custom ink renderer | 3D visualization; **likely rendered**, not stated explicitly | [Source](https://x.com/madmadhere/status/2135129098666299824) |
| 13. Webcam basketball | Not named | Opus 5.6 | Shows a person and tracking overlay; consistent with real-time play, **unverified** | — |
| 14. Penn Station reconstruction | Higgsfield AI | Opus 5.6, Higgsfield | 3D reconstruction, not a game; capture method unverified | [Source](https://x.com/higgsfield_ai/status/2135134712155042273) |
| 15. Eye-controlled skiing | Not named | Opus 5.6 | **Unverified** | — |

Asset sizes below are approximate compressed totals from the web builds' asset manifests, as recorded by the parallel researcher. They are not measured initial downloads. Library names found in public code indicate what those web builds include; they do not establish how the original clips were made.

### Slide 1 — Cover
A man sitting in a dark room, with the headline that people are already building games with Claude Opus 5.6 and "insane graphics in hours." No game is shown.

### Slide 2 — Open-world game (Dust Crown)
- **Claim:** 6,580 objects, 779 NPCs and custom vehicle physics in eight hours. The original post adds 171 million tokens.
- **Workflow:** Higgsfield MCP generated characters, vehicles and environmental assets; Opus reconstructed them as detailed 3D models in Blender; the game was assembled in Unreal Engine.
- **Clip:** a third-person view of a rider on a three-wheeled vehicle in a dusty town ("TALLOW RUIN").
- **Web version:** Dust Crown is a cargo-bike ride carrying lamp glass away from a dust storm. Its code uses Three.js and includes KTX2 compressed textures, Jolt physics, lightmaps, probes and several post-processing effects. Its asset packs total about 325 MB.
- Sources: [creator post](https://x.com/higgsfield_ai/status/2135126951614689371), [light version link](https://x.com/higgsfield_ai/status/2135514975624126835), [Dust Crown guide](https://neongamewall.com/game/dust-crown).

### Slide 3 — Sci-fi mech combat
- A third-person game built with Opus 5.6. The player flies through mountain passes and blasts armor off a boss in a fight with several phases. The frame shows a purple-and-black mech and the prompt "ENTER VESPER."
- No creator, engine, time or playable link found. Higgsfield also has a different web game, [Salt Line](https://salt-line.higgsfield.app/), with a large boss and harpoons, linked as a light version under a [Blender and Python post](https://x.com/higgsfield_ai/status/2135151626411536883). Nothing confirms that Salt Line is this mech game.

### Slide 4 — A race across two worlds (Apex Shift)
- Claimed seven hours from one prompt. The published prompt asks for an open-world racing game in Unreal Engine where the world changes between laps, from a coastal highway at sunset to a futuristic city at night after a tunnel. It specifies Higgsfield MCP for assets, Blender for modeling, and rendering on an **RTX PRO 6000 via Higgsfield GPU Harness**.
- The frame is a cockpit view with a visible hand on the steering wheel.
- **Verdict:** the original prompt itself asks for a render. One commenter called it a prerender, which is only an opinion but fits the wording. The separate light web version Apex Shift is playable; its streamed asset packs total about 1.25 GB.
- Sources: [prompt and launch](https://x.com/higgsfield_ai/status/2135155048070230497), [light version link](https://x.com/higgsfield_ai/status/2135509562820309263), [comment](https://x.com/Demortall/status/2135427577955152187).

### Slide 5 — @axultan's city
- 148 million tokens, 10 hours, one Blender scene: 10,960 objects, 29 million unique triangles and 2,231 lights.
- **Pipeline:** Opus 5.6 for code and orchestration, Higgsfield MCP for assets, Blender for modeling and animation, Python for physics, Higgsfield GPUs for **4K rendering**.
- The frame has a minimap and a location label, which can also be added to a rendered scene. A commenter said Axultan works at Higgsfield and called it a pre-rendered Blender animation with game-like UI; the creator's own wording confirms the 4K rendering.
- **Verdict:** rendered 3D. No playable link found.
- Sources: [creator post](https://x.com/axultan/status/2135136532034093296), [comment](https://x.com/SkimtzGazoog/status/2135401798253113642).

### Slide 6 — Runner game (Backbone)
- Adil Alimzhanov says Opus 5.6 built a runner game using 142 million tokens with Higgsfield MCP. His X profile associates him with Higgsfield. The slide shows a snowy course with a distance counter, speed and landing multiplier.
- The creator linked Backbone as a light web version in the same conversation. Backbone is a Three.js runner with wall runs, slides, keyboard, gamepad and touch controls, and DRACO, Meshopt and KTX2 asset compression. Asset packs total about 159 MB.
- Sources: [creator post](https://x.com/adilinthewild/status/2135155592172052950), [light version link](https://x.com/adilinthewild/status/2135509154190270526).

### Slide 7 — Dead Avenue (Bryan's visual target)
- A zombie shooter. The caption says a webcam tracks each hand separately, so the player can aim and fire one gun while reloading the other. The frame includes a webcam inset of a person raising both hands.
- **Visible design:** eye-level wide view down a ruined city street; two worn metal pistols; cool blue-gray buildings; orange burning car; yellow, red and white neon; wet asphalt reflecting those lights; brighter haze at the far end of the street; characters emerging from fog.
- **HUD:** top left shows 822 m, a red segmented health bar and a kill count with multiplier. Bottom center has separate ammo readouts in cyan and yellow. The Dead Avenue logo is bottom right.
- **Verdict: unverified.** I found only reposts, which name Opus 5.6 and no engine. No playable build, source code, prompt, physics details or production time were found. The webcam inset suggests an interactive control demo, but a still image cannot prove the whole clip is captured gameplay. I also found no evidence proving it is AI-generated video.
- The public list of eight Higgsfield web games in a [related getintoai post](https://www.instagram.com/p/DhQ3hCMmGSm/) does not include Dead Avenue.
- Sources: saved slides 7 and 7 detail; [repost 1](https://x.com/_ThisIsAbdul/status/2135540364274499687), [repost 2](https://x.com/0xAghdd/status/2136046993101504733).

### Slide 8 — Terminal first-person shooter
- The terminal is built from textures and 3D assets generated with Higgsfield; Opus 5.6 wrote the game code. The frame shows a scoped plasma rifle (11 / 12), a monster with a red hit glow, light shafts through tall windows, a shield bar and the objective "Hold the passage. Wave 1 / 3."
- No creator, engine, time or playable link found. **Unverified.**

### Slide 9 — Naval combat (Broadside)
- Claimed four hours. Higgsfield describes dynamic weather, projectile physics and destructible warships, with Blender for modeling, **Unreal Engine for real-time simulation and Higgsfield GPUs for rendering**. That wording means the original could have been simulated in Unreal and rendered separately.
- The light web version Broadside is a night sea battle under sail. Its code uses Three.js, Jolt physics, KTX2 textures and HDR rendering, and requires HDR support. Asset packs total about 201 MB.
- Sources: [creator post](https://x.com/higgsfield_ai/status/2135147331595248015), [light version link](https://x.com/higgsfield_ai/status/2135508352331661327).

### Slide 10 — Demolition simulator (Controlled Collapse)
- Adil Alimzhanov: 151 million tokens, six hours, Opus 5.6, Higgsfield MCP, Blender and Unreal. Opus wrote a custom physics solver for **36,623 pieces** held by **128,102 breakable joints**, "all rendered on Higgsfield GPUs."
- The frame shows a detonator in front of grain silos, with the objective to drop the structure inside marked lines.
- The light web version Controlled Collapse is playable. Its assets include chunks, construction vehicles and charges; asset packs total about 368 MB. I did not confirm that the web version simulates the same number of pieces.
- Sources: [creator post](https://x.com/adilinthewild/status/2135131690951712842), [light version link](https://x.com/adilinthewild/status/2135508864321962155).

### Slide 11 — Building the Eiffel Tower
- Higgsfield says Opus 5.6 wrote the tower in code from Eiffel's original drawings and checked it against dated site photos, placing all **4,824 parts** on their actual installation dates. "All rendered on Higgsfield GPU." I did not independently check the historical accuracy.
- **Verdict:** rendered 3D historical animation. Source: [creator post](https://x.com/higgsfield_ai/status/2135133358242050499).

### Slide 12 — 12th-century Chinese scroll
- @madmadhere says Opus 5.6 "one-shotted" this. The creator lists generated assets, a custom ink renderer with sun, shadows and reflections, hundreds of people built from **11 bodies** with no hand animation, and an ending painted with a brush of **9,240 hairs**.
- **Verdict:** a 3D art visualization rather than a demonstrated game. No playable link found. Source: [creator post](https://x.com/madmadhere/status/2135129098666299824).

### Slide 13 — Webcam basketball
- A webcam controller tracks the shot from raising the arm to flicking the wrist. The frame splits into a simple 3D outdoor court (score 0/5), a webcam view with a pose skeleton, and a view of the person standing by a monitor.
- The simpler graphics and three synchronized views are consistent with real-time play. No original creator, tracking library or playable link found, so it remains **unverified**.

### Slide 14 — Original Penn Station
- Higgsfield says Claude Opus 5.6 received only archival photographs, cross-referenced multiple perspectives to reconstruct the layout, inferred missing details and dimensions, and generated assets through Higgsfield. The frame shows a grand hall with shafts of light and a crowd.
- **Verdict:** 3D reconstruction, not a game. The capture method is not stated. Source: [creator post](https://x.com/higgsfield_ai/status/2135134712155042273).

### Slide 15 — Eye-controlled skiing
- "Someone used Opus 5.6" to build a skiing game controlled with the eyes. The frame overlays a face camera and an eye close-up showing a "RIGHT" direction. This is consistent with an interactive demo, but no creator, tracking method or playable link was found. **Unverified.**

### Higgsfield context
- Higgsfield's own [guide to making games with Claude and Higgsfield](https://higgsfield.ai/guides/make-games-with-claude-and-higgsfield) describes a credit-based workflow: plan first, build a grey prototype, choose a look, then add art. The guide notes that its trailer contains film shots.
- In a separate Higgsfield browser shooter, TORDAM, players said the public build was less exciting than the promotional footage, according to [Inven Global](https://www.invenglobal.com/articles/30491/higgsfield-releases-tordam-a-3v3-shooter-it-says-took-3-hours).

---

## Patterns across the games

### Models and tools
- **Coding models:** Claude Opus 5.6 and GPT-6.3 Astra (also written Astra 6.3) dominate. MengTo and cabinw used additional tools for specific assets.
- **Engines:** most independently verified browser games use **Three.js**, with Jolt for physics in several cases. The two "no game engine" snowboarding and biking games also use Three.js. Scrapjaw is the clear raw-WebGL example. Breakline uses a custom WebGPU renderer, which is harder to run on every phone and browser.
- **Desktop engines:** Godot appears in cabinw's game and Defilade. Several Higgsfield showcases use Blender and Unreal.
- **Assets:** Higgsfield MCP, Tripo3D, Meshy and fal generate models or textures. Kling and Muse Video 2 provide motion or animation references. LUNC can avoid these paid services by continuing with procedural assets and free Blender.

### Typical workflow
1. Discuss the game and collect reference photos, videos or concept images before building.
2. Split work among specialized agents: lighting, cloth, sound, enemies, performance.
3. Add critic agents or compare screenshots against the reference and the previous version.
4. Play the result and give specific feedback. Switch from patching symptoms to improving the underlying system, as the Low Sun creator did by asking for a real physics body.
5. Optimize for weaker devices late in the process: compress textures, reduce distant detail, generate world data in workers, recover from mobile crashes.

### What makes them look high-end
- A controlled color palette, especially cool ambient light with warm local lights and a few saturated neon colors.
- Dense, specific props and surface wear: rust, dents, puddles, paint marks, worn paths.
- Atmospheric perspective: fog and haze hide distant geometry and make the scene feel larger.
- A small number of reusable bodies or skeletons shared across many characters.
- Camera motion based on real footage, plus detailed spatial sound.

### What is hype
- **One-prompt and a few hours:** Aftershock shows more than 1,400 versions; Arrakeen took about 100 pull requests; Early Life Crisis took about two months. Several creators explicitly reject the one-shot description.
- **Hidden compute:** some Higgsfield projects used 142–171 million tokens. MengTo reported billions of tokens, mostly cached, and $2,840 for one game.
- **Showcase versus download:** Higgsfield published separate "light web versions," and even those can carry hundreds of megabytes of assets. "Light" is relative.
- **"No game engine":** usually means no Unity or Unreal.
- **AI made a #1 Steam game:** Defilade's developer built it with AI assistance and disclosed substantial human work.
- **Paid promotion:** posts 1 and 3 are labeled partner advertisements for Whop and Higgsfield.
- Many of the game claims in post 2 are genuine browser games. A missing playable link does not prove a clip is fake.

---

## What LUNC Battlefield can borrow

All recommendations below use free tools and keep cosmetic effects separate from market data, the price-to-position mapping and the frontline. Each slice should have its own off switch and quality-tier limits. LUNC already has much of the visual foundation, so the first steps should extend existing modules.

r128 basics used here: MeshStandardMaterial and MeshPhysicalMaterial provide physically based materials; InstancedMesh, CanvasTexture, ShaderMaterial, WebGLRenderTarget, onBeforeCompile and FogExp2 are available. The matching r128 example files are under the jsDelivr `three@0.128.0/examples/js/` folder. Later versions dropped those classic example scripts, which matters because LUNC loads classic scripts from a CDN.

### (a) Dead Exchange visual track

| Feature | What to build | Borrowed from | Three.js r128 or newer? |
|---|---|---|---|
| Cool desaturated grade with warm fire and neon | Add a Dead Exchange preset to `js/postfx.js`: reduce saturation across the scene, tint shadows blue-gray, and preserve warm orange, red and bright saturated pixels. Use one preset uniform so changing theaters does not recompile shaders. Start from slide 7 and compare matched camera screenshots. | Dead Avenue; Scrapjaw's warm-versus-cold palette | **r128.** Extend the existing composite pass. Built-in AgX tone mapping needs a newer Three.js; an approximation can be written in the same shader. |
| Bloom | Make neon signs and flames emissive, with colors above 1 where the render target supports it, and keep the bloom threshold high enough that gray fog and the HUD do not glow. Draw the HUD in HTML outside the bloom pass. Keep LOW on simple glow sprites. | Dead Avenue; Higgsfield web builds | **r128.** Existing `js/postfx.js`, or [UnrealBloomPass](https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/UnrealBloomPass.js). Do not add a second bloom chain on top of the current one. |
| Neon exchange signs | Draw LUNC price, change and burn figures onto a canvas texture with a dark backing and colored strokes. Update only when data changes, and show LIVE, ESTIMATED or UNAVAILABLE using existing DataTruth labels. | Bike Around NYC for data-driven streets; Dead Avenue for sign layout | **r128.** |
| Fog and horizon haze | Match the sky dome's horizon color to a pale blue-gray FogExp2. Add height-based fog in a shader patch so fog pools near the street. Put a few large transparent fog cards between buildings. Hide distant enemies by letting them fade in through the fog. | Dead Avenue; Dust Crown | **r128.** Existing `js/atmosphere.js`. Tall light shafts can reuse `js/fx/light-shafts.js`. A full ray-marched volume is possible in a custom shader but too costly for phones. |
| Wet reflective streets | Darken wet asphalt and lower its roughness. Use a noise mask for puddles. Draw stretched, blurred additive quads under each fire and sign to fake reflected streaks. On HIGH desktop only, use one half- or quarter-resolution planar reflection, rendered every other frame and blended through the puddle mask. | Dead Avenue; Breakline's wet fields | **r128.** Existing `js/fx/roads.js` and `js/fx/rain-mud.js`; [Reflector](https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/objects/Reflector.js) works but renders the scene again. r128 also ships [SSRPass](https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/SSRPass.js); it needs extra depth/normal work and is not recommended for phones. |
| Dynamic fire light | Reuse the pooled flickering lights in `js/fx/fires.js` (LOW 0, MEDIUM 2, HIGH 3, ULTRA 4). Assign them to the fires nearest the camera. Muzzle flashes can borrow a pooled light. Keep the number of lights constant per tier, setting unused intensity to zero, because changing light counts causes shader recompilation. Bake static neon spill into vertex colors, decals or a lightmap in free Blender. | Axultan's dense lighting, reduced to a browser budget | **r128.** Thousands of real-time lights would need a different rendering approach; baking is the better choice even after an upgrade. |
| Smoke | Use pooled soft sprites from `js/proctex.js`, lit dark gray on top and orange near the fire. Limit overdraw with a per-tier particle cap and fade sprites close to the camera. Reuse the same smoke and fire volumes to block sniper visibility. | Leo_Elory's smoke and fire; Defilade's particle effects tuned to real footage | **r128.** Soft particles need a depth texture, which is available in r128 WebGL2 render targets but adds cost; keep that optional. |
| First-person dual pistols | Add an optional street mode. Model two original pistols in Blender or from primitives, and render weapons in a separate camera-attached scene after clearing depth so they never clip into walls. Give each gun its own state: idle, firing, recoil, reloading. Left mouse or left touch button fires left; right fires right. Apply a little weapon sway and bob, respect reduced motion, and tint hit enemies red briefly. | Dead Avenue; Low Sun's feedback loop on camera feel | **r128.** Add the camera to the scene if objects are parented to it, or use two passes. Webcam tracking is optional and not needed; free MediaPipe hand tracking could add it later. |
| Minimal flat HUD | Use an HTML/CSS layer: top left distance, segmented red health bar, kills and multiplier; bottom center two ammo counts (cyan left, yellow right); bottom right a LUNC Battlefield mark. Have it read a small state object and update only when values change. Write external text with textContent. | Dead Avenue; terminal shooter's short objective line | **r128**, independent of Three.js. Keep it clear of phone safe areas and touch controls. |

### (b) Inspiration track

| Feature | What to build | Borrowed from | Three.js r128 or newer? |
|---|---|---|---|
| Sniper scope | Narrow the main camera's field of view and show a circular CSS mask, with a mild lens vignette. Add sway that settles while holding breath. Integrate bullet velocity in fixed steps with gravity and the existing wind module. Simulate travel time so misses and delayed hits feel consistent. Use smoke volumes to reduce visibility. | Leo_Elory (who had to ask separately for wind and drop); slide 8 | **r128.** A picture-in-picture scope using a second camera and render target also works on r128; use it only on HIGH because it costs another render. |
| Destructible city | Pre-split a few financial-district buildings into floors and wall panels. Give each panel health; when lower supports fail, release the panels above. Use simple ballistic motion and the instanced debris pool in `js/fx/damage.js`, then merge settled debris into a static rubble mesh. Cap active pieces (for example 40 on desktop, 12 on phones). Add dust and fire, and a rebuild control. | Adil's breakable joints; Aftershock | **r128.** No physics engine is required. Optional Rapier or cannon-es can be lazy-loaded as separate libraries. Thousands of fractured pieces with constraints would strain browsers regardless of renderer. |
| Burn-triggered creature | Listen for new confirmed large burns. Deduplicate by transaction, and ignore simulated or estimated burns or label them clearly. Play a rare cosmetic sequence: ground tremor, dust ridge, glowing seams, creature emerges, disperses into embers. Award game score or a cosmetic bonus only. | Arrakeen's sandworm; Backbone's leviathan | **r128.** A segmented creature can be a chain of shared meshes following a curve. |
| Campaign and tactical pause | Store quests as data: objectives, dialogue, choices and next mission. Extend the mission browser. For tactical pause, queue orders while pausing only the local game simulation, show predicted paths, then execute. Keep live market data updating or clearly mark that it continued. | MengTo's turn-based game; Aftershock's story missions; Defilade's cover and rescue behavior | **r128**, mostly game logic. In online mode, pause only both players by agreement or restrict it to single-player. |
| Phone controls | Add a thumb wheel: hold to open, drag toward an order, release to issue, drag back to cancel. Use pointer events so mouse and touch share code. Test 390×844 portrait and landscape. Keep quick matches short. | Starglade's touch controls; Arrakeen's swipe controls | **r128**, DOM pointer events. |
| 5v5 squad matches | Start with one player and bots filling ten slots. Then let the existing two-player WebRTC host run the bot simulation and send compact snapshots, while the guest sends inputs. If a guest disconnects, a bot takes that slot. Use fixed simulation ticks, for example 20–30 Hz, and interpolate visuals. | Starglade's bot fill; Breakline's bot squad; Arrakeen's authoritative simulation | **r128**, independent of Three.js. Real ten-person online matches would need more networking infrastructure; GitHub Pages only hosts static files. |
| Lean build size budget | Measure compressed bytes transferred before the game is playable and time to first control. Load Dead Exchange, sniper and destruction modules only when selected. Keep procedural textures and synthesized audio. Add adaptive render scale. If previously started on a phone and the page died, start the next session in LOW. | Scrapjaw; Arrakeen; Wrong Way Chicken; Bike Around NYC's dedicated performance agents | **r128.** Minify or compress through the host; GitHub Pages serves compressed static files. Lazy loading can use existing dynamic script loading. Newer Three.js has more built-in compressed-asset workflows, but compression is possible on r128 with its matching loaders. |

### Suggested order and testing
1. Dead Exchange color grade, bloom tuning and fog, as one preset with an off switch.
2. Fake wet-street reflections, then the fire and smoke pass.
3. One small financial-district street with live-price signs.
4. First-person dual pistols together with the minimal HUD.
5. Then the inspiration items, beginning with the cheapest: sniper scope and phone controls, followed by destruction and the burn creature.

For every slice, take before and after screenshots from the same camera, run a bot through the new interaction, and check LOW, MEDIUM, HIGH and a 390×844 phone viewport. Test on a real phone before enabling heavier effects by default.

### When an upgrade or WebGPU would be worth it
Staying on r128 is enough for the whole plan above. Upgrade only in a separate trial branch if LUNC needs built-in WebGPU, TSL node shaders, GPU compute for very large particle or destruction simulations, or newer built-in effects. Breakline shows that a WebGPU-only game can limit which browsers work, so any WebGPU path should keep a WebGL fallback.

## Link check

All 121 Markdown links in this file returned HTTP 200 when checked on December 30, 2026. X posts were checked through X's public embed endpoint. Instagram can still show a login prompt in some browsers even when its public page responds. Scrapjaw's old demo address is mentioned only as text because it returned 402.
