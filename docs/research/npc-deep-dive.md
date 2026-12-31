# LUNC Battlefield: NPC deep dive and implementation guide

Written December 30, 2026. The code review is a read-only snapshot of `/workspace/lunc-live` on branch `ai/2026-12-30-1` (base commit `6950094`, released build v12.0.84). Another worker was editing the repo at the time; this research changed nothing there. Line numbers refer to that snapshot.

This guide feeds the planned `?npc2` soldier upgrade. All performance numbers below are proposed budgets to verify on devices, not measurements. The three.js r128 details were checked against the published 0.128.0 source.

## 1. Current state in LUNC

### How units are built and updated

| Area | Current implementation |
| --- | --- |
| Army size and movement | `js/battle-engine.js` `groundBudget()` (line 516): the wide-front budget is LOW/phone 160, MEDIUM 500, HIGH 1100, ULTRA 1400; `?units=N` can override it up to 2000. The older v11.3 budgets were 110/250/500. About 66% of each army is infantry. The market decides the split between sides. Movement exists twice (`moveArmy` and `moveGround`, around lines 2229 and 2288), and both call `LUNCBattle.ai.steer` and then apply the frontline clamp. |
| Procedural soldier | `js/units.js` `createInfantry()` (line 404) builds a hierarchy of cylinders, spheres and boxes: pelvis, legs, torso, head, faction helmet, arms, rifle and an optional backpack. Each visible part is a separate mesh. Root scale is 0.95. These meshes remain the fallback and are moved to hidden camera layer 1 when the v11 skin loads. |
| Visible crowd | `js/v11-units.js` draws the CC0 Quaternius "SWAT" model (`assets/models/v11/soldier.glb`, about 2,600 triangles). At load it bakes 4 clips into 28 static poses (idle 6, walk 8, run 8, shoot 6). That makes up to 56 `InstancedMesh` batches for the two factions. Visual escorts are added around soldiers: LOW 0.5, MEDIUM 1, HIGH 2 per infantryman, reduced when armies are large. |
| LOD | `js/lod.js` has four distance bands with hysteresis. LOW bands are 16/32/55 m, HIGH 24/44/70 m (`js/quality.js`). Limb animation slows with distance. LOD3 draws a translucent, unlit `PlaneGeometry` silhouette, capped at 80 per faction. |
| Animation | `js/animations.js` defines idle, walk, run, aim, fire, reload and hit. Procedural limbs swing on sine waves. Hit is a whole-body wobble. v11 maps everything to its four clips, so reload and hit fall back to idle or walking on the visible crowd. |
| Camouflage | `js/fx/realism-armies.js` patches `MeshStandardMaterial` through `onBeforeCompile` with object-space camo, dirt, rain and mud. It adds shoulder identification bands and varies each soldier's gait. |
| General AI | `js/ai/ai-core.js` keeps one blackboard per faction (strategy, morale, officers, quests), a 60-message bus and a spatial hash. Faction strategy (PUSH, HOLD, FLANK, FALL BACK) is chosen once a second from momentum, morale and army size. Each unit's `think()` picks HOLD/PATROL/ADVANCE/FLANK/SUPPORT/RETREAT/REGROUP/QUEST and returns only a small depth offset and a lateral target. |
| AI scheduling | Tick rates are LOW 4 Hz, MEDIUM 6, HIGH 8, ULTRA 10. Per-frame caps are 24, 48, 96 and 160 across both sides. The scheduler walks each army round-robin, regardless of distance or visibility. |
| Officers and snipers | Officers are assigned by survival time (LOW 3, HIGH 8 per side), boost nearby morale, and are replaced when they go down. Snipers use high-ground perches and cycle through MOVE → SCAN → AIM → fire. They prefer officers as targets. AI sniper targeting checks distance only; it does not check facing or line of sight. |
| Command squads | `js/theaters/squads.js` runs three player squads and three enemy squads with move, hold, flank, cover, smoke and suppression. Their figures are cylinders and spheres. They stand in a fixed grid, and crouching in cover squashes the whole figure to 70% height. Enemy squads pick a weighted-random order every 14–26 seconds. |
| Medics | `js/ai/medics.js` is the most developed behavior in the game: triage, smoke cover, dragging casualties, treatment, stretchers, casualty collection, and evacuation with `js/theaters/medevac.js`. Kneeling and dragging are mostly represented by tilting the whole unit (`rotation.x`). |
| Ragdolls | `js/fx/ragdoll.js`: HIGH/ULTRA use an 8-particle Verlet ragdoll (cap 24/40), MEDIUM a rigid tumble (cap 12), LOW only knockback. At death the soldier is scaled to nearly zero and replaced by a proxy made of box segments and a sphere. Settled bodies go to `js/fx/persist.js` as 7 segment slots per body. |
| Perception | `js/theaters/los.js` traces terrain, walls, bunkers and smoke every 1.5 m, caching results for 0.5 s. `js/theaters/army-los.js` uses it so army fire is aimed at visible enemies. A unit finds a blast through the faction-wide `reportBlast`, which stores a single threat Z position and time per side. |
| Voice and learning | `js/theaters/voice.js` speaks radio lines with browser SpeechSynthesis, at most about one line per 6 seconds, with HQ announcements taking priority. `js/theaters/brevity.js` adds short radio calls. `js/learn/learn.js` gives cosmetic advice to faction strategy. |

The existing design has important strengths worth keeping: the game layer is cosmetic and labelled SIMULATED, every feature has an off switch, procedural fallbacks always work, and the frame order in `drawFrame()` is clear (simulation → medics → v11 skins). Medics, officers, smoke and line of sight already cover many behaviors that other games had to build from scratch.

### Weaknesses

1. **Soldiers do not look realistic up close.** The fallback is made of primitives, and the visible GLB is a low-poly, stylized SWAT figure. Almost every soldier in a faction looks the same. In first-person Dead Exchange, where the player sees other soldiers at 2–10 m, this will be the most obvious gap.
2. **Inconsistent scale.** The v11 soldier is normalized to 1.32 m (line 287), the ragdoll head starts at 1.55 m, and squad figures and the MEDEVAC notes refer to roughly 1.8 m people. First-person mode needs life-size soldiers.
3. **Choppy animation with no blending.** Each v11 clip jumps between 6–8 fixed poses at 10–16 poses per second. The phase is based on time rather than distance travelled, so feet slide. Adding a new pose adds two more draw batches, which discourages adding animations. The bundled GLB already contains unused `Death`, `HitRecieve`, `Gun_Shoot` and `Wave` clips.
4. **Several separate soldier renderers.** Army units, escorts, command squads, ragdolls and persistent corpses each have their own look. A fix to one does not reach the others.
5. **Deaths pop.** The ragdoll starts from a fixed standing pose and replaces the soldier with a box figure. Phone players on LOW see no ragdoll at all.
6. **Weak far LOD.** Distant fallback infantry are flat, half-transparent rectangles. The v11 crowd uses the same ~2,600-triangle mesh at every distance.
7. **Individual soldiers have little awareness.** Most army behavior comes from the faction strategy. There is no per-soldier sight cone, hearing, or memory of where an enemy was last seen. The existing line-of-sight code knows about battlefield walls and bunkers only, so Dead Exchange buildings and wrecked cars need to be registered separately.
8. **Tactics are coarse.** Flanking moves a band of units toward one faction flank line. Cover and suppression exist mainly for the six command squads. The army AI rebuilds its spatial hash only once a second and allocates fresh cell arrays when rebuilding it (lines 46–64).
9. **Update budget ignores importance.** A nearby enemy aiming at the player and an offscreen soldier at the back of the army get the same thinking rate. AI and ragdolls run in their own `requestAnimationFrame` loops.
10. **Memory and overflow risk in the crowd renderer.** Each of the 56 soldier batches reserves 500 instance matrices, about 1.7 MiB for matrices alone, before counting duplicated pose geometry. `push()` silently drops instances when a batch is full.
11. **Hidden procedural units still animate.** `tickUnit()` skips animation for culled distant units, but units hidden on layer 1 behind the v11 skin can still run their procedural limb animation.

The NPC upgrade should therefore be one shared visual and behavioral layer used by the army, command squads and the street mode, built on top of the existing AI, medic and ragdoll systems.

### Lessons from earlier research

`/workspace/lunc-research/ai-built-games-notes.md` records a creator who used one shared skeleton for several characters and removed 89% of the triangles from distant characters for iPhone. Another entry describes hundreds of people made from 11 bodies. Defilade's relevant gameplay is soldiers using cover, rescuing wounded comrades and fighting through trenches. Several of the most impressive reference clips were pre-rendered. LUNC should reuse a small number of bodies and judge results in live play.


## 2. Findings per topic

### 2.1 How AAA games do NPCs

**Battlefield 6.** There is little public information about the internals of Battlefield 6's soldier AI. Lead producer David Sirland explained that bots fill a waiting multiplayer lobby so the match can start, and that a bot leaves whenever a human joins. [Dexerto on Sirland's explanation](https://www.dexerto.com/battlefield/battlefield-6-dev-explains-how-bots-work-after-player-confusion-3280018/). EA describes soldier and ragdoll impulses as connected to the destruction system; destruction persists and the same events drive effects and sound. [EA on Battlefield 6 destruction](https://www.ea.com/news/how-battlefield-6-redefined-destruction). Soldiers are divided into Assault, Engineer, Support and Recon roles. [EA class guide](https://help.ea.com/en/articles/battlefield/battlefield-6/class-guide/). Players on X still complain when bots dominate matches ([example post](https://x.com/Hrabia_PL_/status/2129699359688179829)). **For LUNC:** make wrecks and rubble usable cover, invalidate cover with one shared event, give soldiers readable roles, and make AI behavior varied enough that it doesn't look repetitive.

**The Last of Us Part I and II.** Naughty Dog's goal for human enemies was to make them believable enough that the player feels bad about killing them. [Travis McIntosh, Human Enemy AI in The Last of Us](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter34_Human_Enemy_AI_in_The_Last_of_Us.pdf). A contextual dialogue system lets allies and enemies talk to each other. [GDC, A Context-Aware Character Dialog System](https://www.gdcvault.com/play/1020386/). Part II added "vague awareness," between completely unaware and fully aware. An enemy who sees a companion killed knows roughly which direction the attack came from, but not the exact location. [UnGeek interview with Anthony Newman](https://www.ungeek.ph/2020/06/how-naughty-dog-made-enemies-smarter-in-the-last-of-us-2/), [GameSpot](https://www.gamespot.com/articles/the-last-of-us-2s-enemy-ai-is-getting-a-big-upgrad/1100-6470119/). Enemies call each other by name. [VG247](https://www.vg247.com/the-last-of-us-part-2-seraphites-ai). Ellie's companion AI follows the player within flexible areas and avoids revealing the player during stealth, a deliberate gameplay concession. [Max Dyckhoff, Ellie: Buddy AI](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter35_Ellie_Buddy_AI_in_The_Last_of_Us.pdf). Part II worked on making companions more consistent during stealth. [GameSpot on companions](https://www.gamespot.com/articles/the-last-of-us-2-wants-to-solve-the-problem-of-com/1100-6470121/). **For LUNC:** store uncertain last-known positions, give nearby soldiers stable callsigns, have squadmates react by name when one falls, and keep friendly soldiers from blocking the first-person player's view.

**Hitman.** IO Interactive's GDC 2012 talk on Hitman: Absolution described about 1,200 crowd agents, 500 on screen. The crowd used a grid over the navigation mesh for fast neighbor and obstacle queries, lightweight state machines, and Reynolds-style steering. Player actions such as aiming or shooting created prioritized reaction zones: look, avoid, alert, panic, or go prone. Crowd agents could be promoted on demand to full NPCs from a small pool. Their first shared looping animations were cheap but looked robotic, with sliding feet and synchronized motion. They added head look-at, upper-body gestures, idle activities, roughly 5% scale variation and texture swaps. Isolated sensing work was spread across parallel processors. [Kasper Fauerby, Crowds in Hitman: Absolution](https://media.gdcvault.com/gdc2012/slides/Programming%20Track/Fauerby_Kasper_CrowdsInHitman.pdf). The later World of Assassination games build suspicion gradually: some "enforcers" recognize particular disguises, while most people don't, and a warning can come before combat. [Hitman Wiki: Enforcers](https://hitman.fandom.com/wiki/Enforcers), [AI and Games: Sandbox Assassin](https://www.youtube.com/watch?v=km_DYozYh54). **For LUNC:** this is the closest model for the crowd design: cheap crowd agents, a small pool of detailed soldiers, and suspicion that rises in steps.

**GTA V and GTA VI.** Rockstar has published little about GTA V's pedestrian internals. An analysis on Game Developer, which the author labels as partly inferred, describes location-dependent spawn zones and a limited set of pedestrian archetypes that share banks of dialogue. [Game Developer](https://www.gamedeveloper.com/design/breaking-down-gta-v-s-pedestrian-dialogue-system-an-analysis-with-speculative-examples/). For GTA VI, Rob Nelson described layers of reactive NPC and police behavior, growing out of Red Dead Redemption 2, where a crime was reported only if someone witnessed it. [GamesBeat interview](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/). Reports based on Edge's coverage say GTA VI pedestrians have temperaments, and their reactions depend on what they witnessed and how the player treated them. [Rockstar Report](https://rockstarreport.com/news/gta-6-npc-animations-personality-traits). Red Dead Redemption 2 NPCs also follow daily routines, as observed by players over in-game days. [VG247 on RDR2 routines](https://www.vg247.com/red-dead-redemption-2-npc-routines). **For LUNC:** spawn a small civilian population near the street-mode player, only out of view, use four or five archetypes, and spread information only through witnesses.

**Sniper Elite.** Sniper Elite 5 has three readable alert levels: calm (patrolling or idle), suspicious (a seen silhouette, a sound, or a discovered body), and full alarm (combat and possible reinforcements). Loud ambient noise such as artillery, aircraft or generators can mask a gunshot, and players can distract enemies. [Gamepressure stealth guide](https://www.gamepressure.com/sniper-elite-5/stealth/z5fe6d), [Rebellion accessibility and awareness options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/). **For LUNC:** use calm → suspicious → search → combat → cooldown, and let existing artillery and Moon Shot effects mask smaller sounds.

**Red Dead Redemption 2.** Rockstar's Phil Hooker said Euphoria is used to enhance physics-based reactions of humans and animals, and that it is only one part of a larger animation system. The studio emphasized continuous movement rather than isolated one-shot animations. [VG247 interview](https://www.vg247.com/red-dead-redemption-2-physics-ai-euphoria-phil-hooker-interview). Rockstar's GDC talk on the horses shows procedural layers composited to avoid loops that stop and start abruptly. [Making the Believable Horses of Red Dead Redemption II](https://www.youtube.com/watch?v=8vtCqfFAjKQ). **For LUNC:** don't attempt a full active-ragdoll system. Use additive hit springs while alive and start death physics from the current pose and velocity.

**F.E.A.R.** F.E.A.R.'s AI state machine had only three states. Goal-oriented action planning (GOAP) searched with A* for a sequence of actions that would satisfy a goal, and replanned when the world changed. [GDC Vault, Three States and a Plan](https://gdcvault.com/play/1013459/Three-States-and-a-Plan). Its short exchanges between soldiers made them appear more coordinated than they were. Players believed the AI called for reinforcements because of dialogue, although, according to the author, no such code existed. [Combat Dialogue in FEAR](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter02_Combat_Dialogue_in_FEAR_The_Illusion_of_Communication.pdf). **For LUNC:** pair squad actions with short two-line radio exchanges that describe what the soldiers are actually doing.

**Halo.** Halo 2 used a behavior directed acyclic graph, the design that popularized behavior trees. Impulses changed which behavior was relevant, and events could insert stimulus behaviors, such as fleeing when a leader dies. Different character types shared the same structure and varied the parameters. [Damian Isla, Handling Complexity in the Halo 2 AI](https://www.gamedeveloper.com/programming/gdc-2005-proceeding-handling-complexity-in-the-i-halo-2-i-ai), [Halo 2 behavior list](https://learn.microsoft.com/en-us/halo-master-chief-collection/h2/ai/aibehaviorlist). **For LUNC:** explosions and officer deaths should trigger immediate reactions through events, and personality should be a set of parameters on shared behaviors.

**Killzone and Arma.** Guerrilla Games used dynamic position-evaluation functions for Killzone. Candidate positions receive scores from static and dynamic information: a line of fire toward the main threat, partial cover, cover from secondary threats, and preferred fighting range. [Guerrilla, Killzone's AI](https://www.guerrilla-games.com/read/killzones-ai-dynamic-procedural-tactics), [Killzone slides](https://www.guerrilla-games.com/media/News/Files/gdce05_killzone_ai.pdf). The Killzone 2 bot AI formed squads to fulfill objectives, grouped bots near those objectives, and used influence maps to make risky paths more expensive. [Killzone 2 bots slides](https://www.guerrilla-games.com/media/News/Files/GAIC09_Killzone2Bots_StraatmanChampandard.pdf). In Arma 3, suppressed AI aims worse and recovers according to courage. [Bohemia, Suppression](https://community.bistudio.com/wiki/Arma_3:_Suppression). Each group has a behavior mode that affects formation and movement, and knowledge about enemies is shared within the group. [Bohemia, AI Behaviour](https://community.bohemia.net/wiki/AIBehaviour), [Bohemia, knowsAbout](https://community.bohemia.net/wiki/knowsAbout). **For LUNC:** score a handful of precomputed cover points, let squad leaders assign roles, and share contacts after a short delay.


### 2.2 AI architectures

| Approach | Use it when | Cost and drawback | LUNC use |
| --- | --- | --- | --- |
| Finite state machine (FSM) | A character has a few clear, exclusive modes. | Very cheap and predictable; transitions multiply as states grow. | Execute each chosen action: enter cover, peek, fire, leave cover. Civilians: walk, idle, flee, hide, return. |
| Behavior tree | Actions are sequences with clear priorities and interruptions. | Modular and easy to interrupt; requires care with shared conditions. | Optional for medic and reload sequences. |
| GOAP | Characters must combine many actions in changing environments, as in F.E.A.R. | Search cost and harder debugging; overkill for simple combat. | Not recommended now. |
| Utility AI | Several choices are reasonable at once and depend on context. | Scores need tuning and hysteresis to prevent flickering. | Main decision layer. |
| Influence / threat map | Many agents need the same spatial information about danger. | Cheap lookups; memory and update cost depend on grid size. | Shared danger, support and blast layers. |
| Blackboard | A group needs shared facts and exclusive claims. | Needs cleanup when owners die or respawn. | One per fireteam, below the existing faction board. |

Utility AI scores each possible action from normalized inputs passed through response curves. [Dave Mark, Infinite Axis Utility System](https://www.gameai.com/iaus.php), [GDC, Practical Utility AI](https://gdcvault.com/play/1034572/AI-Summit-Practical-Utility). Influence maps spread values over a grid and are used for spatial reasoning. [Game AI Pro 2, Spatial Reasoning for Strategic Decision Making](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter31_Spatial_Reasoning_for_Strategic_Decision_Making.pdf).

**Cover selection.** Precompute cover points from sandbags, walls, wrecks, craters and street props. Store the outward normal of the protected side and whether the cover is low or high. When a soldier needs cover, score only the 8–12 nearest candidates: protection from known threats, ability to fire, travel distance, flanking angle, danger nearby, and a bonus for staying put. Reserve the chosen point on the squad blackboard so two soldiers don't run to the same spot. This follows Killzone's scoring approach.

**Perception.** Run cheap tests first: distance, then the sight cone with a dot product, then visibility modifiers (smoke, darkness, crouching), and only then a line-of-sight ray. Hearing should be event-driven: a gunshot or explosion is delivered to nearby units instead of every unit polling. Store memories with a timestamp and a confidence value. Unreal's AI Perception component similarly separates senses and remembers stimuli for a limited time. [Unreal AI Perception](https://docs.unrealengine.com/5.7/en-US/ai-perception-in-unreal-engine/).

**Squad coordination and blackboards.** A squad leader decides a shared intent at a low rate; members choose individual actions within that intent. A blackboard holds contacts, assignments and claims. [GameDev.net, blackboard squad AI](https://gamedev.net/tutorials/programming/artificial-intelligence/implementing-a-blackboard-like-system-for-squad-r1931/).

**Steering and avoidance.** Reynolds' seek, arrive, flee and separation behaviors are enough for soldiers who mostly follow slots. Full boids alignment and cohesion make soldiers look like a flock. [Craig Reynolds, Steering Behaviors](https://www.red3d.com/cwr/steer/gdc99/). RVO and ORCA solve reciprocal collision avoidance more accurately and are useful in dense crowds and narrow doorways. [Game AI Pro 3, RVO and ORCA](https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter19_RVO_and_ORCA_How_They_Really_Work.pdf). The RVO2 library is Apache-2.0 licensed and written in C++. [RVO2](https://github.com/snape/RVO2).

**Navigation on the web** (licenses checked through the GitHub API):

| Library | License | What it does | Fit for LUNC |
| --- | --- | --- | --- |
| [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) | MIT; upstream [Recast](https://github.com/recastnavigation/recastnavigation) is Zlib | WebAssembly generation of navmeshes, pathfinding, crowds and temporary obstacles. | Best if Dead Exchange grows into multi-level buildings. It ships as ES modules, while LUNC uses plain global scripts with no build step. Loading a second copy of three.js through its adapter must be avoided. |
| [three-pathfinding](https://github.com/donmccurdy/three-pathfinding) | MIT | A* paths over an existing navmesh; does not generate the mesh. | Good for one authored street, but the current distribution expects a CommonJS `require("three")`, so it needs bundling. Compatibility with r128 is untested. |
| [Yuka](https://github.com/Mugen87/yuka) | MIT | Engine-independent steering, navigation, vision, memory, FSMs and goal-driven agents. Has a global browser build. | Easiest of the three to load, but duplicates much of the existing AI and brings its own entity and math types. |
| [navcat](https://github.com/isaac-mason/navcat) | MIT | Pure JavaScript navmesh generation and queries by the recast-navigation-js author. | Alternative if WebAssembly is undesirable. |

Recommendation: start with no new dependency. The open battlefield is mostly a height field. Use direct steering plus obstacle avoidance there, and a small 2D grid for the street (for example 1 m cells), with bounded A* and path smoothing. Cache paths per squad when several soldiers share a destination. Add Recast only if the street gets stairs, interiors or multiple floors.

### 2.3 Character art and animation in the browser

**Procedural bodies versus free rigged models.** A procedural soldier matches LUNC exactly, needs no download, and always works as a fallback. Smooth tapered limbs, a shaped torso, helmet, plate carrier, pouches and boots can look far better than the current primitives. It won't reach photorealism at arm's length by itself. The strongest free option for realism is to generate a realistic base human offline with MakeHuman or Blender's MPFB, reduce it, rig it, and add original LUNC gear. Mixamo supplies usable game characters and animations, but a public GitHub Pages repo would expose the raw files; see the license table in section 5. Quaternius and Kenney are clearly licensed and lightweight, but stylized. Ready Player Me is unsuitable because of its license terms and the reported shutdown of its public service.

**Skinned meshes in r128.** `THREE.SkinnedMesh` supports four bone influences per vertex. If float vertex textures are available, r128 stores each skeleton's bones in its own float texture; otherwise it uses uniform arrays and warns if the skeleton is too large. An `InstancedMesh` shares one geometry and one set of matrices; r128 has no built-in instanced skinned mesh with a different pose per instance. So every independently animated `SkinnedMesh` is at least one draw call per mesh, plus another for each shadow pass. The current Quaternius soldier has 62 joints, which is more than LUNC needs. Twenty to twenty-five bones are enough without individual fingers. [three.js r128 SkinnedMesh](https://github.com/mrdoob/three.js/blob/r128/src/objects/SkinnedMesh.js), [Skeleton](https://github.com/mrdoob/three.js/blob/r128/src/objects/Skeleton.js).

**Vertex animation textures (VAT).** A VAT stores baked animation frames in a texture, and the vertex shader reads the frame for each instance. Every instance can be at a different point in an animation while all are drawn together. LUNC already bakes poses, but gives each pose its own batch. [VAT explanation](https://vidar.games/posts/animated-crowd-instancing/). A bone-animation texture is usually better here: store bone matrices per frame instead of every vertex position.

Estimated sizes for 120 frames (16 bytes per RGBA float texel):

- Full VAT, 1,500 vertices, position and normal: 1,500 × 120 × 2 × 16 ≈ **5.5 MiB**.
- Bone texture, 20 bones stored as three rows of a 3×4 matrix: 20 × 120 × 3 × 16 ≈ **113 KiB**.

A bone texture can also drive every LOD mesh, because all LODs share the same skeleton.

**Procedural IK.** Analytic two-bone IK places feet and hands with a fixed, small cost. Lock each foot in world space during its stance phase, sample `terrainHeight` under it, align the sole to the slope, and lower the pelvis if one foot is downhill. [Daniel Holden, Inverse Kinematics and Foot Locking](https://theorangeduck.com/page/inverse-kinematics-foot-locking). For looking, distribute the angle across head, neck and upper spine, with limits (about ±70° yaw for head and neck together). Aim offsets split pitch and yaw between spine, chest and arms while the legs keep walking. [Unreal Aim Offset](https://docs.unrealengine.com/5.3/en-US/aim-offset-in-unreal-engine/). The left hand should use two-bone IK to stay on the rifle's foregrip.

**Motion matching versus blend trees.** Motion matching searches a large database of captured motion for the frame that best matches the current pose and desired trajectory. Naughty Dog used it in The Last of Us Part II. [GDC, Motion Matching in The Last of Us Part II](https://www.gdcvault.com/play/1027378). It needs a lot of captured data and memory. Use a small blend tree in LUNC: idle/walk/run blended by speed for the lower body, with upper-body aiming, reloading, gestures and additive hit reactions layered on top, and 0.15–0.25 s crossfades.

**Active ragdoll and hit reactions.** For nonfatal hits, apply a damped spring to the spine, chest or head in the direction of the impact. For death, copy the current joint positions and velocities into the existing Verlet system, blend from animation to physics over about 0.1–0.2 s, and retarget the same visible mesh onto the result. Stop simulating settled bodies. A partial "active" version can keep the pelvis and chest trying to hold their pose for a fraction of a second so that a soldier buckles at the knees or slumps; keep this to the nearest few soldiers.

**Faces and eyes at close range.** Naughty Dog combines eye aiming with small saccades, which makes a character look as if it is thinking. [PlayStation Blog on Part II facial animation](https://blog.playstation.com/2020/08/28/the-story-behind-the-last-of-us-part-iis-staggeringly-realistic-in-game-character-facial-animation/). For LUNC, within about 8 m, use a detailed face texture or mesh with separate low-gloss eyeballs, blinking every 2–6 seconds, eyes leading the head turn, and a simple jaw that opens during nearby speech. Many soldiers can wear helmets, goggles or neck gaiters, which reduces facial demands while still looking believable. Civilians and officers need the most facial detail.

**LOD and impostors.** Use a detailed skinned mesh nearby, a reduced mesh in the middle distance, and a very simple mesh or billboard far away. Pre-render billboard atlases from 8 angles and a few walk/aim frames, with alpha testing instead of transparency so they write depth and sort correctly. LUNC's current far infantry are unlit translucent rectangles. [Unity glossary: billboards and impostors](https://unity.com/glossary/impostor-billboard). When the player uses the scoped rifle, promote the soldiers near the center of the scope based on their apparent size.

### 2.4 Performance budgets for 500 units on mobile

Unreal's Significance Manager scores objects and assigns update quality by importance. [Unreal Significance Manager](https://docs.unrealengine.com/en-US/significance-manager-in-unreal-engine/). Hitman's crowd work reached a similar conclusion: measure, isolate the expensive sensing and animation work, and keep agent data compact. [Hitman crowds slides](https://media.gdcvault.com/gdc2012/slides/Programming%20Track/Fauerby_Kasper_CrowdsInHitman.pdf). An X post about a recent three.js WebGPU change also shows how much GPU time large numbers of skinned characters can cost; that particular feature is unavailable on r128. [X post](https://x.com/reactthreefiber/status/2132951360937066722).

Proposed totals for the whole NPC upgrade, including escorts and civilians in the rendered count:

| Budget | LOW / iPhone 15 Pro Max | HIGH / M1 MacBook Pro |
| --- | --- | --- |
| Detailed rigs | Up to 6, normally within 20–30 m; about 3,000–4,000 triangles each | Up to 20 within about 30 m; about 6,000–8,000 triangles each |
| Middle crowd | Instanced, about 600–900 triangles | Instanced, about 1,200–1,800 triangles |
| Far crowd | Instanced, about 100–200 triangles, or 2-triangle billboards beyond ~90 m | Instanced, about 300–400 triangles, billboards beyond ~150 m |
| Total NPC triangles, main pass | ≤ 120,000 | ≤ 450,000 |
| NPC draw calls, main pass | ≤ 20 | ≤ 60, plus shadows only for the nearest detailed soldiers |
| Additional CPU time for NPC AI + animation | ≤ 3.0 ms average, ≤ 4.5 ms at p95 | ≤ 4.5 ms average, ≤ 6.5 ms at p95 |
| NPC GPU memory | ≤ 16 MiB; textures 512–1024 px | ≤ 48 MiB; textures up to 2048 px |
| Physics ragdolls | 2 simple ones, others play an animated fall | 12 detailed, within the existing ragdoll cap |
| Frame-rate target | 60 fps preferred; never below a steady 30 fps, and no more than 10% below the flag-off baseline | 60 fps; no more than 10% below baseline |

The triangle budget needs enforcement because 500 soldiers at the current 2,600 triangles would be 1.3 million triangles, before escorts. Visual thinning of distant escorts is acceptable; never change the market-driven army itself.

**AI LOD.**

| Group | LOW thinking rate | HIGH thinking rate | Work |
| --- | --- | --- | --- |
| Near or engaging the player | 8 Hz | 10 Hz | Full perception, utility, IK and animation |
| Middle distance, visible | 3 Hz | 5 Hz | Reduced perception and cover checks |
| Far but visible | 1 Hz | 2 Hz | Follow squad intent; skip individual scans |
| Offscreen and far | 0.5–1 Hz | 1 Hz | Follow squad intent; still receive explosion events |

Any soldier that is hit, targeted, or close to an explosion is promoted immediately. A soldier behind the camera who is shooting at the player still counts as important.

**Scheduling and memory.** Use one scheduler driven by `drawFrame()`, with accumulated elapsed time so throttled animations don't slow down. Spread work across frames, and stop processing nonessential decisions when the frame's time budget is used up. Carry unfinished work to the next frame with aging so nothing starves. Rebuild a flat spatial grid 5–10 times per second using typed arrays or reused arrays. Limit neighbors checked for separation to 6–8. Avoid creating vectors, arrays or closures inside per-unit loops.

**Worker threads.** Start without workers. If profiling shows pathfinding or influence updates causing spikes, use one worker for those tasks and send transferable typed arrays. [MDN, transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects). Don't rely on `SharedArrayBuffer`, which requires cross-origin isolation. [MDN, SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer). Allow only one outstanding job, tag results with a version, and fall back to main-thread time slicing if the worker fails. Rendering, scene objects and market data stay on the main thread.

### 2.5 Making NPCs feel alive

- **Barks tied to radio.** Emit events when a soldier spots someone, reloads, flanks, calls a medic, loses an officer or retreats. Nearby soldiers (within ~20 m) get a short local line; send only important or officer-level events to `LUNCBattle.voice.say`. Respect the existing six-second radio spacing and let HQ alerts win. Drop stale lines after 2–3 seconds. Use per-soldier cooldowns of 8–15 seconds and don't repeat the last few lines of the same type.
- **Original LUNC dialogue.** Examples: "Bear squad, left of the old clearing house!" "BULL-SGT-12 is down, Delegator taking command!" "Pull back behind the validator truck!" "Medic! Hold the line!" Use the existing Staker, Delegator, Validator, Whale and Governor officer titles. Civilians can be exchange clerks, couriers and street vendors. Mark all such chatter SIMULATED and never present a simulated line as a market fact.
- **Reaction delays.** Turn the head first, then the torso, then raise the weapon. Suggested delay before the first shot: 0.35–0.8 s for a newly seen enemy, 0.2–0.35 s when already alert. Spread squad reactions by 0.1–0.4 s per soldier so the whole squad doesn't move in unison.
- **Imperfect aim.** Track a smoothed aim point. Increase error with distance, target movement, suppression and darkness; reduce it gradually while the soldier keeps aiming. Fire in bursts with pauses. Limit the number of soldiers who can fire accurately at the first-person player at once (LOW 2, HIGH 3–4); others suppress or reposition. Keep main-army firing changes limited to visual direction and timing.
- **Personality.** Seed each soldier from a stable ID: rookie, steady veteran, aggressive charger, cautious defender. Vary courage, accuracy, reaction time and willingness to flank by roughly 10–25%. Bulls and Bears should both contain every personality type, distinguished by uniforms and equipment.
- **Morale.** Keep the existing faction morale as the baseline and add a local value. Nearby casualties, officer loss and heavy fire lower it; an officer's rally gesture or a medic treating someone raises it. Retreat below about 0.3 and return only after morale recovers above about 0.5, to avoid oscillation.
- **Idle life.** Breathing, shifting weight, checking a magazine, scanning left and right, and looking at nearby blasts or aircraft cost little and make stationary soldiers look awake.


## 3. Recommended architecture for LUNC

```text
 Read-only inputs: engine.getArmies(), getFrontlineX(), terrainHeight(),
 camera, existing blast / fire / medic events, street cover registration
        │
        ▼
 npc2 scheduler (one tick from battle-engine drawFrame)
   ├─ spatial grid + per-faction influence map (2 Hz)
   ├─ perception: sight, hearing, memory ──► squad blackboards (2 Hz)
   └─ utility AI ──► action state machines
                         │
          bounded steering offsets ─► existing LB.ai.steer ─► existing frontline clamp
                         │
                         ▼
 animation intent ──► detailed rig pool (near) / instanced bone-texture crowd / far billboards
                         │
                         └──► voice and radio events (SIMULATED)
```

### Components and reasons

1. **Utility decisions with small state machines.** Each decision scores roughly eight actions: follow squad, hold and fire, take cover, suppress, flank, retreat, dive from explosion, and help a wounded teammate. Multiply normalized scores for threat, exposure, suppression, morale, distance and personality. Keep an action for at least 1–1.5 seconds and require a new action to beat the current one by about 15%, except for immediate explosion or casualty interrupts. This adds much richer behavior without the planning cost of GOAP, and a debug view can print every score. Existing faction strategy remains the highest-level intent.

2. **Shared influence map and cover registry.** Use a grid that follows the area around the camera or front line: 64 × 64 cells at 3 m, covering 192 × 192 m. Store enemy threat, friendly support, suppression and explosion danger per faction in `Float32Array`s (64 × 64 × 4 layers × 2 factions × 4 bytes = 128 KiB). Update at 2 Hz, splitting rows across frames. Soldiers outside the grid use the existing faction behavior. Cover points are registered by forts, sandbags, persistent wrecks, craters and the Dead Exchange street. Remove or disable points when cover is destroyed. A shared map avoids every soldier repeating the same neighborhood analysis.

3. **Lightweight perception.** For a thinking soldier, consider at most the 6 nearest enemies from the spatial grid, plus the first-person player if that mode is active.
   - Sight: main cone 120°, peripheral awareness to about 200° at shorter range; range about 45 m for rifles and 90 m for snipers, reduced by smoke, night and target posture.
   - Run at most 3 line-of-sight checks per soldier per decision, under a global cap: LOW 24 checks per frame, HIGH 80.
   - Hearing: deliver shot, footstep and explosion events through the grid. Loud explosions temporarily mask quieter sounds nearby.
   - Memory: keep up to 3 contacts per soldier, each with position, time, confidence and whether it was seen or heard. Confidence fades over about 8–12 seconds.
   - Awareness states: unaware → suspicious → vague → confirmed → searching → cooldown. On the open battlefield, where armies are already fighting, soldiers can start at a default alert level and still need direct perception to aim at a specific enemy.
   - Extend visibility for NPC use with a separate street-obstacle query. Don't change existing `LB.los` behavior for other systems unless the change is behind the flag and fully tested.

4. **Squad blackboards.** Create stable fireteams of 4–6 infantry from spatial neighbors, attached to existing officers where possible. Keep membership stable when officers are reshuffled. Each board stores leader, intent (advance, hold, bound forward, flank left/right, fall back), shared contacts, formation, cover claims, casualty claims and attack tokens. Update squads at 2 Hz with a 0.3–1 second delay before sharing a new contact. Use a column in narrow streets, a staggered line or wedge in the open, and spread-out positions in combat. Player orders to the existing command squads always override autonomous choices. Existing medics keep priority on casualties; a regular soldier helps only if no medic is available and the area is reasonably safe.

5. **Hybrid rendering.** Use one shared skeleton and one set of pose definitions for all infantry. Draw most soldiers with instanced bone-animation textures: both factions can share a batch, with faction and variation stored per instance. Promote the most important nearby soldiers to a fixed pool of detailed rigs. Promote within a 30 m radius in first-person mode; in the high Commander camera, rank soldiers by on-screen size so the closest-looking ones still receive detail. Use 3–4 m hysteresis and spread promotions over several frames (at most 2 per frame). Preserve the animation phase when switching. This gives Hitman-style crowd efficiency while putting detail where the player can see it.

6. **Navigation and steering.** Use direct movement on open terrain, a lightweight grid and bounded A* in the street, and simple separation with a maximum neighbor count. This avoids a new runtime dependency in the no-build-step site.

### Boundary with market data

- Put new code in `js/ai/npc2-*.js` and `js/fx/npc2-*.js`, exposed as `window.LUNCBattle.npc2`. Existing files should get only small hook calls.
- Read market-derived positions; never write price, price mapping, frontline, army counts, momentum or DataTruth. Don't modify `js/market.js`, `js/price-territory.js`, `js/terra.js` or data labels.
- For market-driven infantry, prefer applying bounded **visual offsets** in the NPC renderer. If actual movement is needed, return bounded offsets through `LB.ai.steer`, before the existing frontline clamp. Test both movement loops in `battle-engine.js`. Keep soldiers on their own side of the front.
- Street-mode opponents and civilians are separate simulated entities. They don't count toward market armies.
- Ownership priority: dead/ragdoll → medevac and medic control → wounded → NPC tactics → existing AI. Release every cover and casualty claim when ownership changes, the unit is removed, the token changes, or the army rebuilds.
- Pause with the game, using game time. Reset cleanly on token switches.
- Keep Moon Shot, Commander mode, the v11.4 HUD/dock and Hide UI unchanged. Any NPC subtitle or debug display must respect Hide UI.
- Store debug information only in an opt-in overlay (`?npcdebug=1`) labelled SIMULATED.

### Original faction design

- **Bulls:** olive and field-green uniforms with muted teal-green identification bands, rounded helmets with a small horn-shaped crest or front emblem, and lighter assault gear.
- **Bears:** charcoal and brown uniforms with muted rust-red bands, heavier plate carriers, fur-textured collar or shoulder details kept subtle, and a claw-mark patch.
- Use silhouette differences as well as color so factions remain distinguishable for color-blind players.
- Roles: rifleman, officer (antenna and map pouch), medic (clear medical markings), marksman (longer rifle and hood), and heavy gunner. Vary height by ±4%, add skin-tone variation, and change pouches and headgear from a seeded value.


## 4. Phased slice plan

Ship these in order as separate small commits or branches, merging each only after CI passes. Choose version numbers from whatever is current when the work starts. `?npc2=0` is the master off switch; each slice below also has its own off switch. Turning a slice off restores the previous behavior for that slice. If an optional asset or GPU feature is missing, fall back to v11 and then to the original procedural units. Follow the repo's version, cache-busting and documentation conventions.

The first slice delivers a visible improvement immediately. If first-person street mode ships before this work, prioritize slices 1, 2 and 4 so that nearby soldiers look and move well.

### Common test procedure for every slice

- Capture matched headless Chrome screenshots at **HIGH 1920×1080**, **LOW 1280×720**, and **LOW 390×844** with mobile emulation. Add 1440×900 for the Mac layout on slices 1, 2 and 4. Take a Commander view and, once available, a first-person street close-up at 3 m, 10 m and 30 m. Include a flag-off screenshot.
- Measure FPS and frame times over 30 seconds after warm-up, with `?play=1&perf=1&units=500`, and run a 30-second soak with `?soak=1`. Also test normal LOW defaults and the HIGH default army, which can exceed 500 units. Record average FPS, p95 frame time, `renderer.info.render.calls`, triangles, geometry and texture counts, and NPC CPU time. Compare with the same scene with the new flag off.
- Headless software rendering is useful for catching errors and regressions, but its FPS is not representative. Confirm final performance on the M1 MacBook Pro in Safari and Chrome, and on an iPhone if available.
- Check the console for errors and shader compilation failures. Toggle quality tiers live, pause, switch tokens, and rebuild the army. Verify that geometry and texture counts don't keep growing.
- With fixed market input, compare frontline, army counts and DataTruth labels between flag on and flag off. Smoke-test Commander mode, Hide UI and Moon Shot.
- Add a harness under `tests/` following the existing `casualty-harness.js` and `stabilization-smoke.js` pattern, and include it in CI.

### Slice 1: Realistic soldiers and instanced crowd — `?npc2body=0`

- **Scope:** Build the shared procedural 20-bone soldier with realistic proportions, helmet, vest, pouches, boots and rifle, plus Bull and Bear variations and seeded gear differences. Render it through an instanced bone-animation texture with near, middle and far meshes. Start by baking only idle, walk, run and aim. Apply the same renderer to army soldiers, escorts and command-squad figures while leaving their logic unchanged. Use life-size 1.75–1.8 m visuals in street mode; in Commander mode, preserve the current scale initially and record the difference, or scale the new visual and its muzzle consistently.
- **Files:** new `js/fx/npc2-model.js`, `js/fx/npc2-render.js`; hooks in `js/v11-units.js`, `js/theaters/squads.js`, `js/fx/realism-armies.js`, `js/battle-engine.js`, `index.html`.
- **Budget:** LOW ≤ 14 NPC draw calls and ≤ 120k triangles; HIGH ≤ 50 draw calls before shadows. Animation texture ≤ 1 MiB. Build in chunks of ≤ 5 ms or prebuild offline.
- **Test:** Common procedure, plus lineups of both factions and all roles. Force a missing texture capability and confirm fallback. Check shadows match poses, count every rendered unit against the number expected, and verify that disabling the layer restores v11 without duplicate or invisible soldiers.

### Slice 2: Animation, IK and hit reactions — `?npc2anim=0`

- **Scope:** Add a detailed-rig pool. Drive gait phase by distance travelled. Add walk/run blending, aiming, crouch, reload, crawl and medic poses, head look-at, two-hand weapon IK, foot placement and directional hit reactions. Bake simplified versions of the same poses for the crowd. Read medic and wounded states rather than changing medic logic. Add blinking and eye movement for the closest soldiers.
- **Files:** new `js/fx/npc2-anim.js`; `js/fx/npc2-render.js`, `js/animations.js`, `js/ai/medics.js` (read-only state export), `js/battle-engine.js` (visual muzzle position only).
- **Budget:** detailed animation ≤ 1.0 ms total on LOW for 6 rigs and ≤ 2.0 ms on HIGH for 20. Foot IK only within 15 m.
- **Test:** Script a soldier through idle → walk → run → crouch → aim → reload → hit. Capture frames at each stage. Check feet on slopes and crater edges, hands on the rifle, muzzle alignment, and smooth transitions when the camera crosses the LOD boundary.

### Slice 3: Death animation into ragdoll — `?npc2death=0`

- **Scope:** Keep the visible soldier mesh at death. Initialize the existing Verlet ragdoll from the current pose, blend into physics, and store the final pose in the persistent body batches. On LOW, use a short animated death for most soldiers and a maximum of two physics ragdolls. Keep stretcher and corpse-carrying behavior working.
- **Files:** `js/fx/ragdoll.js`, `js/fx/persist.js`, `js/fx/npc2-render.js`, `js/ai/medics.js`.
- **Budget:** ragdoll CPU ≤ 0.5 ms on LOW and ≤ 1.0 ms on HIGH; ≤ 2 extra draw calls for persistent NPC corpses.
- **Test:** Trigger rifle death, explosion and Moon Shot using existing casualty/ragdoll tests. Confirm no T-pose or box-proxy flash, no duplicate body, correct medic carrying, and stable corpse counts. Test with `?ragdoll=0`.

### Slice 4: Perception and utility combat — `?npc2ai=0`

- **Scope:** Add the shared scheduler, reusable spatial grid, influence map, perception, memory and utility decisions. Start with follow, hold and fire, take cover, duck under suppression, and react to explosions. Register battlefield and Dead Exchange cover. Keep existing steering for soldiers outside the active area.
- **Files:** new `js/ai/npc2-core.js`, `js/ai/npc2-perception.js`, `js/ai/npc2-tactics.js`; `js/ai/ai-core.js`, `js/battle-engine.js`, `js/theaters/los.js` (additive registration or separate query), `js/fx/dead-exchange-street.js` if present, `js/fx/persist.js`.
- **Budget:** LOW AI ≤ 1.2 ms and 24 LOS checks per frame; HIGH AI ≤ 2.0 ms and 80 checks per frame. Influence map ≤ 0.3 ms per frame.
- **Test:** Deterministic harness with fixed random seed: a wall blocks sight, smoke blocks sight, a sound causes investigation, memory expires, two soldiers don't claim the same cover, and an explosion causes nearby soldiers to dive. Verify the frontline clamp on both engine movement paths and with `?ai=0`.

### Slice 5: Squad tactics, flanking and morale — `?npc2squad=0`

- **Scope:** Add stable fireteams and blackboards, formations, bounding movement, one or two flanking soldiers while others suppress, retreat and regrouping, personality and local morale. Officers point toward targets and rally with arm gestures. Adapt command squads without overriding player orders. Preserve existing sniper perches.
- **Files:** new `js/ai/npc2-squads.js`; `js/ai/npc2-core.js`, `js/ai/ai-core.js`, `js/theaters/squads.js`, `js/fx/npc2-anim.js`.
- **Budget:** squad updates at 2 Hz, ≤ 0.3 ms average on LOW; ≤ 4 new path queries per frame on LOW and ≤ 10 on HIGH, with each A* query capped at 300 expanded cells.
- **Test:** Place a squad in open ground and in a narrow street; check formation and spacing. Kill an officer and verify succession. Confirm player squad orders still win, flanking stays behind the frontline, and morale doesn't cause rapid retreat/return loops.

### Slice 6: Helping wounded teammates — `?npc2aid=0`

- **Scope:** If no medic is available, a nearby soldier can claim a wounded teammate, move to them, kneel and provide a short visual treatment, or drag them behind cover. Another squadmate provides covering fire. Abort if the helper is hit or danger becomes too high, and always hand over to an arriving medic.
- **Files:** `js/ai/npc2-squads.js`, `js/ai/npc2-tactics.js`, `js/ai/medics.js`, `js/fx/npc2-anim.js`.
- **Budget:** at most 2 simultaneous buddy-aid actions on LOW and 6 on HIGH; ≤ 0.1 ms average.
- **Test:** Extend `casualty-harness.js`, `casevac-harness.js` and `medevac-harness.js`. Check competing claims, medic takeover, helper death, pause during treatment, and release of claims after an army rebuild.

### Slice 7: Barks, radio and reaction timing — `?npc2voice=0`

- **Scope:** Connect NPC events to local subtitles and the existing radio. Add personality-specific Bull and Bear lines, cooldowns, reaction delays and visual aim error. If audio is muted, keep visual gestures and permitted subtitles.
- **Files:** new `js/ai/npc2-barks.js`; `js/theaters/voice.js`, `js/theaters/brevity.js`, `js/sfx.js`, `js/battle-engine.js` (visual fire timing).
- **Budget:** one spoken voice at a time through the existing radio; local subtitle only for nearby soldiers; ≤ 0.1 ms average; no additional required downloads.
- **Test:** Trigger many simultaneous events and confirm rate limits, expiration, HQ priority and no repeated spam. Check mute, `?voice=0`, Hide UI, and that every NPC line is marked SIMULATED. Measure first-shot delay in the deterministic harness.

### Slice 8: Optional fleeing civilians — `?npc2civ=0`

- **Scope:** Add civilians only to the Dead Exchange street: exchange clerks, couriers and vendors. Give them short routines between authored points. On gunfire or explosions they look, flee toward exits or hide, then return after the area is calm. They are unarmed and don't count as combat targets. Keep them out of the player's way.
- **Files:** new `js/ai/npc2-civilians.js`; `js/fx/npc2-model.js`, `js/fx/npc2-render.js`, Dead Exchange street module, `js/ai/npc2-core.js`.
- **Budget:** LOW 6 civilians, MEDIUM 12, HIGH 20. Share the same detailed-rig pool and count civilians within the total NPC budget. Default this optional slice to off for a first release if the street is not ready; `?npc2civ=1` enables it.
- **Test:** Check spawning and despawning out of view, routine changes, fleeing around buildings, recovery, and absence of civilians in Commander mode. Confirm civilians never alter army counts or appear as combat kills.

After slices 4 and 8, run a full regression pass. If the device exceeds budget, reduce detailed-rig count and crowd triangles first, then perception and AI rates. Add a worker only if profiling identifies a need.


## 5. Free and CC0 asset options

Prefer CC0 or project-original assets, because LUNC is published through a public repository. Record every imported file in `docs/ASSET-LICENSES.md` and `assets/licenses/ASSETS.md`. Recheck the license of the specific download before adding it.

| Asset | License and terms | Recommended use |
| --- | --- | --- |
| Existing `assets/models/v11/soldier.glb`, Quaternius SWAT | CC0, already recorded in `docs/ASSET-LICENSES.md` | Keep as fallback. Its unused death, hit and wave clips can serve as animation references. |
| [Quaternius Universal Base Characters](https://quaternius.itch.io/universal-base-characters) | CC0 | Rigged humanoid bases, average about 13,000 triangles. Too heavy to use unchanged for crowds; the page separates free and paid versions, so use only the free files. |
| [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | CC0 | Locomotion, gun, crawling and death animations. Only part of the library is free; don't depend on the paid portion. |
| [Kenney Animated Characters: Protagonists](https://kenney.nl/assets/animated-characters-protagonists), [Kenney character packs](https://kenney.nl/assets/toon-characters) | CC0 | Stylized characters. Suitable for fallback or distant civilians, not for photorealistic close-ups. |
| [MakeHuman / MPFB](https://static.makehumancommunity.org/about/license.html) | Core assets CC0. MakeHuman software is AGPL; MPFB software is GPL. | Best free route to realistic human faces and bodies. Export and simplify offline in Blender. Check community assets individually, since they may have different licenses. Don't ship the authoring software. |
| [Poly Haven](https://polyhaven.com/license) and [ambientCG](https://docs.ambientcg.com/license/) | CC0 | Fabric, leather and metal textures, downsized and packed into one atlas. Poly Haven also has some 3D models; check each asset. |
| [Adobe Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | Free with an Adobe ID. Adobe allows royalty-free use of characters and animations in personal and commercial projects, including video games. It is not CC0. | Optional animation source only. Adobe community guidance says raw character and animation files should not be redistributed as standalone assets ([Mixamo FAQ discussion](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400)). A public web repo exposes game files, so prefer CC0. Downloading also requires an account. |
| [Ready Player Me terms](https://www.readyplayer.me/terms), [licensing FAQ](https://docs.readyplayer.me/ready-player-me/faq) | Indexed terms describe personal, non-commercial use; the FAQ describes website-created avatars as CC BY-NC-SA 4.0. Separate developer arrangements existed. | Avoid. The official pages failed to load during this check, so this is based on search-indexed copies. A third-party report says Netflix acquired the company and the public service shut down on January 31, 2026 ([report](https://avatarsdk.com/blog/2026/01/15/switch-from-ready-player-me-to-avatar-sdk-fast-familiar-production-ready/)). |
| [CMU Motion Capture Database](http://mocap.cs.cmu.edu/) | Free for research and commercial products; direct resale of the data is not allowed. Not CC0. | Optional source for offline animation baking. |

Don't use assets, character likenesses or extracted files from Battlefield, Hitman, Rockstar games, Naughty Dog or Sniper Elite. Blender is free and sufficient to edit, rig, reduce and export models.

## 6. Pitfalls specific to three.js r128

1. **Stay on r128.** The project loads the global CDN build. Don't upgrade, and don't load a second module copy of three.js for a navigation library. r128 has no `BatchedMesh`, `CapsuleGeometry`, TSL or WebGPU renderer, and no built-in way to give each instance of a skinned mesh its own skeleton. Build capsule shapes manually or merge cylinders and spheres.
2. **Skinning must be enabled on the material.** Set `skinning: true` on a custom material used with `SkinnedMesh`. GLTFLoader in r128 does this for loaded models. Later releases removed this property, so copied modern examples may differ. The CPU skinning method in r128 is `boneTransform(index, target)`, not the later `applyBoneTransform`.
3. **Cloning skinned models.** A normal `clone()` doesn't create an independent skeleton; `SkinnedMesh.copy()` shares the skeleton reference. Use the r128 `examples/js/utils/SkeletonUtils.js` build, which exposes `THREE.SkeletonUtils`, or construct pooled rigs directly. Bind each rig in a known pose and dispose of its skeleton's bone texture when destroying it.
4. **Bone and texture limits.** If float vertex textures are available, each skeleton gets a bone texture that is uploaded as it animates. Otherwise r128 uses uniform arrays. Keep rigs small. Check `renderer.capabilities.floatVertexTextures`, vertex texture support and maximum texture size before enabling GPU animation, and keep the v11 fallback.
5. **Instanced animation needs custom shaders.** Add `THREE.InstancedBufferAttribute` data to the geometry. Use texel-center coordinates, `NearestFilter`, no mipmaps, and manual interpolation between frames. WebGL can lack linear filtering for float textures. Encode data textures with no color conversion. If the texture is NPOT, make sure it is clamped and has no mipmaps for WebGL 1 compatibility.
6. **Shadow materials don't inherit `onBeforeCompile`.** A custom-deformed instanced soldier will cast the undeformed rest pose unless the mesh has a matching `customDepthMaterial`, and a `customDistanceMaterial` if point lights cast shadows. Both must read the same instance attributes. Freeze hidden accessories consistently in shadows too. LOW uses contact shadows from `js/fx/contact-shadows.js`.
7. **Shader patch order and cache keys.** In the r128 standard vertex shader, normals are processed before positions: patch normals after `skinnormal_vertex` and before `defaultnormal_vertex`, and patch positions before `project_vertex` (for example at `skinning_vertex`), so world position, shadows and fog use the deformed vertex. Leave built-in skinning off for these custom instanced materials. The default `customProgramCacheKey()` uses `onBeforeCompile.toString()`, so two closures with the same source but different captured settings can share the wrong program. Set explicit cache keys.
8. **Preserve existing camouflage patches.** `js/fx/realism-armies.js` assigns its own `onBeforeCompile` and sets the cache key to `rz-camo-v2`. Apply it first, then chain its callback and cache key, as `js/fx/shoreline.js` does.
9. **Attribute budget.** WebGL implementations guarantee only a limited number of vertex attributes. `instanceMatrix` uses four. Position, normal, UV, color, skin indices and weights add more. Pack per-instance animation and variation into one or two `vec4` attributes. Avoid combining this with r128 morph targets, which use additional vertex attributes. WebGL 2 fragment or vertex features should not be assumed.
10. **`setColorAt()` allocation trap.** In r128, the first `setColorAt()` allocates an array sized from the mesh's **current** `count`. If a batch has been reset to `count = 0`, as v11 does every frame, initializing colors then creates an empty attribute. Initialize colors at full capacity or use a custom attribute. Also, `instanceColor` multiplies the entire material color; use separate attributes if only clothing should change.
11. **Different batches, shared geometry.** Instanced attributes are attached to geometry in this setup. If two meshes need different custom per-instance data, use separate geometry objects; they can still share the underlying static `BufferAttribute`s.
12. **Culling and bounds.** Instanced meshes default to `frustumCulled = false`. Cull individual soldiers on the CPU. Skinned or displaced meshes can disappear if their bind-pose bounds are used for culling; disable frustum culling for the small detailed pool or expand bounds. Set `instanceMatrix.needsUpdate` only as needed; r128 supports a single `updateRange` per attribute.
13. **Color management.** r128 uses `texture.encoding`, `renderer.outputEncoding` and `THREE.sRGBEncoding`, not the later `colorSpace` properties. Material colors and vertex colors are treated as linear. Convert authored sRGB colors with `convertSRGBToLinear()`, as the existing camouflage code does.
14. **Merging geometry.** r128's utility is `BufferGeometryUtils.mergeBufferGeometries()`; later versions renamed it. All parts need matching attributes and consistent indexing. Reuse the project's existing merge helpers where possible.
15. **Layers and fallback restoration.** `v11-units.js` hides procedural meshes on layer 1, and `showProcedural()` resets every traversed object's layer to 0. New rendering code should save and restore previous layers so officer labels, medic packs and contact shadows remain correct. Keep hidden logical units available for Commander picking.
16. **Zero-scale casualties.** Existing ragdolls hide a downed unit by scaling it to 0.0001. Read that state to decide visibility, but don't copy the near-zero matrix into the new corpse. Keep visual transforms separate from the logical unit.
17. **Shader compilation and WebGL context loss.** Precompile NPC materials during loading with `renderer.compile()` where possible, and avoid changing light counts when civilians or detailed rigs appear. Make baked animation data available in CPU memory so textures can be restored after context loss through `js/gfx-recover.js`.

## 7. Source notes

Web searches and public pages provided most of the developer material. GitHub CLI was used only to read repository metadata, licenses and READMEs. X searches returned limited relevant discussion; the useful posts are linked above. Where a game studio has not published its internal NPC design, especially for Battlefield 6 and GTA, the guide relies on observable behavior or developer interviews and does not assume a specific internal architecture.
