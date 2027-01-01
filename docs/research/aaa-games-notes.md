# AAA game design notes for LUNC Battlefield

Researched December 30, 2026 (PT) from public web pages, official developer material, reviews, wikis and read-only X searches. This is a desk study; the games were not replayed for this report. GTA VI had already been released at the time of writing, so its notes include post-release sources.

Context: `/workspace/lunc-research/ai-built-games-notes.md`, `/workspace/lunc-live/docs/V12-ROADMAP.md`, `/workspace/lunc-live/docs/DEAD-EXCHANGE.md` and `/workspace/lunc-live/docs/AI-HANDOFF.md`. The game repository was only read.

"Browser on r128" paragraphs are recommendations for LUNC, not descriptions of how the original games work. Game names appear only to identify the inspiration.

## Standing rules for every idea

- The market-driven frontline and the data-truth labels stay intact: LIVE, CALCULATED, ESTIMATED, SIMULATED, PARTIAL, UNAVAILABLE.
- Moon Shot stays charge-based and untouched. No new feature adds to, removes or changes its charge.
- Commander mode, the v11.4 HUD/dock and Hide UI stay intact. New UI goes into existing mission, Intel and War Room sheets, or into the separate street-mode HUD.
- Everything below is a game layer. It never changes market data, market-army counts, price mapping or the frontline.
- Free tools only. Use procedural, CC0 or properly attributed CC-BY assets, recorded in the license docs. Do not copy names, characters, assets, logos, music or UI layouts from these games.
- Stay on three.js r128. Ship small slices, each with its own `?flag=0` off switch, and merge only after CI passes.
- Keep phones in mind first: phones and LOW use the cheapest version of each effect.

LUNC already has supply drops, a resource economy, squad specialists, medics, smoke, fog of war, last-known-position ghosts, fort damage, a mission editor and replays. The ideas extend those systems rather than rebuilding them.

---

## 1. Battlefield 6

### Core loop and signature mechanics
- Players deploy solo or with a squad, capture and defend objectives using infantry and combined-arms vehicles, respawn with a changed loadout if needed, and fight until one side exhausts the other or all sectors fall.
- **Classes:** Assault (offensive infantry, faster objective interaction for nearby squadmates), Engineer (repairs friendly vehicles and fights enemy armor; the only class that can repair), Support (ammunition, cover, healing and revives), and Recon (reconnaissance). Open-weapons rules let players use many weapons outside their class, but each class still has signature traits and gadgets. [EA class guide](https://help.ea.com/en/articles/battlefield/battlefield-6/class-guide/)
- **Modes:** Conquest spreads both teams across many capture points. Breakthrough is a one-way push through successive sectors. Escalation gradually removes control points until the armies converge on the last ones. Portal lets players build custom modes, including NPC scripting and custom UI. [EA modes](https://www.ea.com/games/battlefield/battlefield-6/features/modes)
- **Vehicles:** tanks, infantry fighting vehicles, light transports, helicopters, jets and boats. Some vehicles seat a driver, a gunner and passengers, and the infantry fighting vehicle can act as a squad spawn. That makes vehicles useful as transport and team hubs as well as weapons. [EA vehicles](https://www.ea.com/en/games/battlefield/battlefield-6/news/vehicles)
- **Movement and teamwork:** the movement system lets soldiers lean around cover, hitch rides on vehicles and drag downed soldiers to safety before reviving them. Large maps contain smaller combat zones for close infantry fights. [Wikipedia: Battlefield 6](https://en.wikipedia.org/wiki/Battlefield_6)
- EA's own launch messaging centers on squads and destruction. [EA/Battlefield on X](https://x.com/Battlefield/status/1976665408779280792)

### Graphics and realism techniques
- Battlefield 6 runs on Frostbite. EA describes destruction as **systemic but controlled**: the goal is a war-torn battlefield that still looks like a designed place, with persistent ruins and debris piles that create new cover and new routes. The developers deliberately did not let players destroy every building. [EA destruction article](https://www.ea.com/news/how-battlefield-6-redefined-destruction), [Wikipedia](https://en.wikipedia.org/wiki/Battlefield_6)
- Objects are built from parts. A health-transition system runs custom logic when an object changes damage state, such as changing gameplay or spawning new assets. Debris and explosion shockwaves trigger surface emitters whose effects depend on the material. **The same event data drives the audio**, so visuals and sound always agree. [EA destruction article](https://www.ea.com/news/how-battlefield-6-redefined-destruction)
- Network updates prioritize and cull destruction events so 64-player matches stay in sync. Memory limits on the least powerful console forced optimizations that helped every platform. [EA destruction article](https://www.ea.com/news/how-battlefield-6-redefined-destruction), [Wikipedia](https://en.wikipedia.org/wiki/Battlefield_6)
- Public reviews and settings guides also show local lights and shadows as significant performance costs. [Digital Foundry PC review](https://www.youtube.com/watch?v=lY31JQ-C8lY)
- **Browser on r128:** pre-split 2–4 financial-district buildings into wall panels and floors. Use three states: intact, cracked, breached. Emit one event per transition and let particles, audio, line of sight and cover all listen to it. Use ballistic debris from the existing pool in `js/fx/damage.js`, then merge rubble into a static mesh. For multiplayer, send only the panel ID and its new state. Keep light counts constant per tier.

### Audio and UI/HUD
- DICE's audio team wanted players to read the battlefield through sound. They describe frequency-based HDR mixing, **threat-based mixing**, weapon reflections, environmental detail and 3D headphone audio. [ESA interview](https://www.theesa.com/behind-the-scenes/an-orchestra-of-the-battlefield-inside-the-audio-design-of-battlefield-6-with-mari-saastamoinen-minto/), [A Sound Effect interview](https://www.asoundeffect.com/battlefield-6-game-audio/)
- The HUD is highly customizable: players can hide elements, change opacity and size, and adjust the minimap and the size of objective, friendly, enemy and ping icons. [Can I Play That?](https://caniplaythat.com/2025/10/13/ea-accessibility-portal-details-battlefield-6-features/)
- Lesson for LUNC: when many sounds overlap, favor the sounds nearest or most dangerous to the player, and duck distant ambience. Extend `js/sfx.js` and `js/theaters/soundscape.js` with a small WebAudio voice budget.

---

## 2. Hitman: World of Assassination, and 007 First Light

### Core loop and signature mechanics
- Enter a dense, self-contained location, observe, reach the target, eliminate them, and find an exit. Playtesters and the developers treated the game as a puzzle with stealth and action.
- **Disguises and social stealth:** disguises open restricted areas and conversations. Some NPCs recognize the player through a disguise. Carrying a weapon into a security search, crouching in a crowd or other odd behavior raises suspicion. Guards escalate gradually: a first trespass can end with the player being escorted out, while resisting or being seen committing a crime leads to arrest and then combat. [Wikipedia: Hitman (2016)](https://en.wikipedia.org/wiki/Hitman_2016)
- **Opportunities:** eavesdropping reveals routines and opens guided opportunities, such as arranging an accident. Levels hold around 300 NPCs with their own routines. The simulation continues if the player removes an NPC. [Wikipedia: Hitman (2016)](https://en.wikipedia.org/wiki/Hitman_2016)
- **Level design:** IO calls one principle "Swiss cheese": many ways in and out. Each location was designed by a separate team, and Paris served as the vertical slice that fixed the rules for later levels. [Wikipedia: Hitman (2016)](https://en.wikipedia.org/wiki/Hitman_2016), [GDC talk summary](https://www.gamedeveloper.com/design/video-how-i-hitman-i-guides-players-through-non-linear-level-design), [Noclip on Hitman's simulation](https://www.youtube.com/watch?v=EjvrTa6IKW8)
- **Mastery and replay:** challenges grant location mastery, which unlocks new starting points, equipment drops and gear. Runs are rated on time, detections, cameras and collateral harm. Hitman 2 added bigger crowds to hide in; Hitman 3 added persistent shortcuts that stay open on later runs; Freelancer reuses the maps as a roguelite. Contracts and escalations also reuse existing locations. [Wikipedia: Hitman (2016)](https://en.wikipedia.org/wiki/Hitman_2016), [Wikipedia: Hitman 3](https://en.wikipedia.org/wiki/Hitman_3), [GamesBeat on Hitman 2](https://gamesbeat.com/hitman-2-gives-players-more-information-and-bigger-crowds-to-hide-in/), [GameSpot on Freelancer](https://www.gamespot.com/articles/a-major-free-update-just-made-this-game-from-2021-a-2023-goty-contender/1100-6511560/)
- **007 First Light:** IO's Bond game lets players go quiet, go loud or improvise. A limited instinct resource refills through actions and can be spent to lure a guard, **bluff** past a suspicious one, or gain time in a fight. Gadgets such as camera hacking and distractions are reusable tools throughout the game. [PlayStation Blog](https://blog.playstation.com/2025/09/03/watch-over-30-minutes-of-007-first-light-gameplay-launching-march-27-2026)

### Graphics and realism techniques
- The trilogy uses IO's Glacier 2 engine. The original Hitman renderer was a deferred renderer built for complex lighting and large crowds. [Digital Foundry 2016](https://www.digitalfoundry.net/articles/digitalfoundry-2016-hitman-face-off)
- Hitman 3 combines screen-space reflections with static cubemap probes, and reserves expensive second-view reflections for a few flat surfaces. Digital Foundry noted crowd reflections that appear to use sprite-like impostors. Its Chongqing mission pairs neon with rain, puddle droplets and wet surfaces. [Digital Foundry: Hitman 3](https://www.digitalfoundry.net/articles/digitalfoundry-2021-hitman-3-tech-review)
- **Browser on r128:** one walkable exchange building with a lobby, trading floor, service corridor and vault is enough. Use 6–12 full-AI NPCs on phones and up to about 20 on desktop. Background people can be instanced or simple animated figures updated at a reduced rate. Use the existing environment map and the Dead Exchange wet-road work for reflections. Avoid extra scene renders on phones.

### Audio and UI/HUD
- Overheard conversation is itself a gameplay tool. Niels Bye Nielsen's score changes style to suit each location, from different kinds of public venues to private estates. [ABC interview](https://www.abc.net.au/listen/programs/game-show/game-show-interview-niels-bye-nielsen-hitman-composer/106456386), [Restart interview](https://www.restart.run/articles/hitman-world-of-assassination-composer-interview)
- Instinct mode highlights targets, guards and useful objects on demand. Mission stories are optional guidance, and critics said the 2016 game sometimes guided players too heavily. [Wikipedia: Hitman (2016)](https://en.wikipedia.org/wiki/Hitman_2016)
- Lesson for LUNC: show a clear suspicion meter and the area's access rule, offer optional hints, and use positional subtitles for overheard radio or guard chatter.

---

## 3. Mercenaries: Playground of Destruction and Mercenaries 2: World in Flames

### Core loop and signature mechanics
- The player is a freelance soldier in an open war zone. The loop is: take a faction contract or hunt a bounty, earn cash and intelligence, buy support, and change relationships with factions through what you do.
- **Deck of 52:** the first game organizes 52 targets into playing-card suits. Lower-ranked targets are found by exploring or through faction tips. Faction missions lead to senior targets, and enough intelligence opens a fortified assault on each suit's leader. Kill a target and photograph the body, or capture the target alive for roughly double the reward. [Wikipedia: Mercenaries](https://en.wikipedia.org/wiki/Mercenaries:_Playground_of_Destruction)
- **Faction relations:** five factions fight over the map. Helping one faction can anger another, and stealth can reduce those consequences. Destroying faction property lowers standing; civilian deaths bring fines. Players can recover by doing contracts, bribing a guard or scavenging useful items. Each faction has different kinds of missions. [Wikipedia: Mercenaries](https://en.wikipedia.org/wiki/Mercenaries:_Playground_of_Destruction), [GameSpot guide](https://www.gamespot.com/articles/mercenaries-walkthrough/1100-6117769/)
- **Vehicles as disguises:** driving a faction's vehicle lets the player enter its outposts, but officers see through it, and exiting the vehicle or attacking ends the disguise. [Wikipedia: Mercenaries](https://en.wikipedia.org/wiki/Mercenaries:_Playground_of_Destruction)
- **Support shop:** a handheld PDA holds missions, maps and a black market for weapons, airstrikes and artillery. The Russian mafia controls access to that shop. Factions also grant support for contracts. [GameSpot hands-on](https://www.gamespot.com/articles/mercenaries-updated-hands-on-impressions-the-early-levels/1100-6102637/), [Mercenaries wiki: shop](https://mercenaries.fandom.com/wiki/Merchant_of_Menace), [Mercenaries wiki: supply drops](https://mercenaries.fandom.com/wiki/Supply_Drops)
- **Mercenaries 2:** Venezuela opens gradually. Factions have distinct weapons, uniforms, vehicles and architecture. A witnessed crime becomes a faction problem if the witness reports it to headquarters. The player builds a company and recruits a helicopter pilot, a mechanic and a fighter pilot. Support has to be owned or purchased, and **fuel pays for deploying it**. The sequel adds co-op. [Wikipedia: Mercenaries 2](https://en.wikipedia.org/wiki/Mercenaries_2:_World_in_Flames), [IGN review](https://www.ign.com/articles/2008/09/02/mercenaries-2-world-in-flames-au-review), [GameSpot review](https://www.gamespot.com/reviews/mercenaries-2-world-in-flames-review/1900-6197204/)
- Weakness to avoid: IGN found the missions repetitive and said bribes made angering a faction too easy to undo. Smoke-marker strikes also required standing still near the target. [IGN review](https://www.ign.com/articles/2008/09/02/mercenaries-2-world-in-flames-au-review)

### Graphics and realism techniques
- The first game used Havok physics, so vehicles and debris acted as cover and explosions threw objects around. Nearly every building could be leveled; buildings returned after the player left for a while, died or reloaded. [GameSpot hands-on](https://www.gamespot.com/articles/mercenaries-updated-hands-on-impressions-the-early-levels/1100-6102637/), [Wikipedia](https://en.wikipedia.org/wiki/Mercenaries:_Playground_of_Destruction)
- Pandemic told GameSpot that destruction in Mercenaries 2 was costly not only at runtime but also because every destructible object needed prepared destroyed states and physics data, which added memory and streaming costs. Its helicopter pilot reacts to danger by fleeing and dropping cargo early. [GameSpot Q&A with Pandemic](https://www.gamespot.com/articles/qanda-pandemic-on-mercenaries-2-world-in-flames/1100-6196003/)
- Distinct faction architecture and uniforms make territories readable without a map. [Wikipedia: Mercenaries 2](https://en.wikipedia.org/wiki/Mercenaries_2:_World_in_Flames)
- **Browser on r128:** share a few destroyed-state geometries across many buildings and load street destruction only when the street mode starts. Restore damaged scenery after the mission ends or when it is off-screen. Use faction colors, original insignia and shared props to distinguish districts.

### Audio and UI/HUD
- Michael Giacchino and Chris Tilton wrote the first game's orchestral score. Lead sound designer Ellen Meijers recorded real cargo aircraft and weapons, plus impacts on different objects, to ground the sound. [Wikipedia: Mercenaries](https://en.wikipedia.org/wiki/Mercenaries:_Playground_of_Destruction)
- Faction bars give an immediate reading of each relationship, and objectives are marked on the minimap. The PDA combines several menus into one in-world device. [IGN faction FAQ](https://www.ign.com/articles/2005/02/14/mercenaries-faction-faq-587435), [GameSpot hands-on](https://www.gamespot.com/articles/mercenaries-updated-hands-on-impressions-the-early-levels/1100-6102637/)
- Lesson for LUNC: show the likely reputation consequences before the player accepts a contract. Reuse the existing Intel and mission sheets.

---

## 4. Grand Theft Auto VI

### Core loop and signature mechanics
- Two protagonists, Jason and Lucia, carry out crimes and live in the open world of Leonida, a condensed fictional Florida. Players can control them together or separately, and their relationship changes with the player's actions. The world also offers optional activities such as racing, fishing and diving. [Rockstar](https://rockstargames.com/VI), [Wikipedia: GTA VI](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)
- **Preparation:** an in-game scanner shows a vehicle's security features and value before the player acts. Different vehicles require different approaches. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)
- **Wanted system:** police act on the information they actually have, such as appearance, clothing, vehicle and whether the pair were together. The wanted level runs from zero to six stars. After an escape, police keep searching a marked area. A separate criminal profile tracks how much unnecessary violence each character uses and affects NPC reactions and endings. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)
- **Social media and satire:** in-game apps parody social media and influencer culture. Writers avoided basing satire on real political figures or short-lived slang so it would age better. Rockstar cut some survival-style chores, such as restocking safehouses, to avoid unnecessary complexity. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)

### Graphics and realism techniques
- The game uses Rockstar's RAGE engine. Rockstar researched Miami in the field and worked with local artists. NPCs were individually authored, with animation retargeting for different body shapes, and Wikipedia reports more than 600,000 unique NPC animations. Weather was redesigned for localized, persistent effects, including dynamic clouds, tropical storms and hurricanes. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)
- Digital Foundry observed ray-traced global illumination and reflections, while most sun and local shadows still used refined shadow maps. Its review also noted crowds and vehicles with more individual behavior. The game targets 30 fps and gives priority to density and detail. [Digital Foundry analysis](https://www.digitalfoundry.net/features/gta-6-an-extended-look-analysis-perhaps-the-most-impressive-showcase-weve-ever-seen-in-real-time-rendering)
- Rockstar condensed a large region into a smaller map, and critics noted that street lighting, corners and wide roads make it feel larger than it is. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)
- **Browser on r128:** don't attempt real-time ray tracing or thousands of independent NPCs. Bake indirect light and colored light into vertex colors or Blender lightmaps. Keep one shadowed sun on MEDIUM and above, and contact shadows on LOW. Give a small set of street NPCs routines. Let a rain or fog band move across part of the map and slowly dry the existing road material afterward.

### Audio and UI/HUD
- Many radio stations cover different genres and have their own hosts; Justice wrote about three hours of the main score. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI), [Rockstar on X](https://x.com/RockstarGames/status/2131264142023487748)
- The HUD shows wanted stars, small icons describing what police know, and a red search area. That tells the player how to escape without a long explanation. [Wikipedia](https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI)
- Lesson for LUNC: add an optional fictional broadcast station to existing radio audio, and make pursuit information readable as a few icons.

---

## 5. Sniper Elite 5 and Sniper Elite Resistance

### Core loop and signature mechanics
- The loop is observe, plan, execute, then escape or adapt: scout with binoculars, tag enemies, choose a position, take the shot, and move or hide. Players can mix stealth and open combat.
- **Open maps:** both games use large levels with several ways to infiltrate and extract. Towers and other high points help reconnaissance. Players can climb, crouch, go prone, hide in grass and shoot out lights. Resistance reuses Sniper Elite 5's systems and adds overheard clues, optional quests and timed challenge missions unlocked by collecting posters. [Rebellion](https://shop.rebellion.com/products/sniper-elite-5), [Wikipedia: Sniper Elite 5](https://en.wikipedia.org/wiki/Sniper_Elite_5), [Wikipedia: Resistance](https://en.wikipedia.org/wiki/Sniper_Elite:_Resistance), [GamesRadar tips](https://www.gamesradar.com/sniper-elite-5-tips/), [Eurogamer review](https://www.eurogamer.net/sniper-elite-5-review-rebellions-stealth-action-series-finds-the-sweet-spot)
- **Ballistics:** bullets drop with gravity and drift with wind; both can be toggled. Optics differ, and binoculars are the better scouting tool. In Resistance, tagging an enemy shows distance, and the player adjusts the scope's range setting to compensate for drop. Ammunition and weapon customization trade noise against velocity and accuracy: quieter subsonic rounds are slower. [Rebellion accessibility and difficulty options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/), [TheGamer on Resistance](https://www.thegamer.com/sniper-elite-resistance-compensate-bullet-drop-guide/), [Gamepressure stealth guide](https://www.gamepressure.com/sniper-elite-5/stealth/z5fe6d)
- **Breath and heart rate:** holding or emptying the breath steadies the aim. With assists enabled, emptying the lungs also zooms in, slows time and marks the impact point. Taking damage can interrupt it. The HUD can show heart rate, and the most authentic HUD hides health and heart rate. [Rebellion options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/), [TheGamer](https://www.thegamer.com/sniper-elite-resistance-compensate-bullet-drop-guide/), [PPE guide to aiming and pulse](https://www.ppe.pl/poradniki/300491/sniper-elite-5-celowanie-wstrzymywanie-oddechu-i-puls.html)
- **Kill cam:** the camera follows the bullet to the target. The later series added an anatomical X-ray view. Rebellion says the first kill cam was added late and gave players a payoff after a difficult shot. Its director scores shots by distance, target movement and time since the previous camera, avoids camera angles blocked by walls, and sometimes shortens or skips the sequence. Players can set frequency, use a quick version, toggle X-rays or turn cameras off. [MCV interview](https://mcvuk.com/development-news/cinematic-power-from-the-barrel-of-a-gun-how-sniper-elites-killcam-has-evolved-with-the-series/), [Rebellion options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/)
- **Sound masking:** each weapon has an audible range. Artillery, passing aircraft and sabotaged generators or engines mask shots, and an on-screen sound-wave indicator shows when masking is active. Creating a noisy distraction can itself attract an investigator. Masking sound does not stop enemies from seeing the player or a body. [Gamepressure](https://www.gamepressure.com/sniper-elite-5/stealth/z5fe6d), [Ghost Gamer stealth guide](https://ghostgamer.news/the-complete-sniper-elite-5-stealth-guide/)
- **Alerts and relocation:** enemies move through calm, suspicious and full-alert states. When they spot the player or hear a noise, the map shows the last known position. Players can hide to break contact; changing position after a noisy shot leaves the searchers checking the old location. Full alerts can bring reinforcements. [Gamepressure](https://www.gamepressure.com/sniper-elite-5/stealth/z5fe6d), [Ghost Gamer](https://ghostgamer.news/the-complete-sniper-elite-5-stealth-guide/)
- **Traps and distractions:** whistles, thrown bottles and longer-lasting noisemakers pull enemies away from their posts. Mines and timed explosives cover escape routes. [GamesRadar](https://www.gamesradar.com/sniper-elite-5-tips/)
- Both games have an opt-in or configurable invasion mode in which another player joins as an enemy hunter. [Wikipedia: Sniper Elite 5](https://en.wikipedia.org/wiki/Sniper_Elite_5), [Rebellion options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/)

### Graphics and realism techniques
- Both use Rebellion's Asura engine. Sniper Elite 5 used photogrammetry, with some locations inspired by Guernsey. Digital Foundry describes more realistic materials, refined indirect lighting, denser environmental detail, sharp shadow maps and detailed water ripples. It also criticizes overly dark ambient occlusion and shimmering from non-temporal anti-aliasing. [Wikipedia: Sniper Elite 5](https://en.wikipedia.org/wiki/Sniper_Elite_5), [Digital Foundry: Sniper Elite 5](https://www.digitalfoundry.net/articles/digitalfoundry-2022-sniper-elite-5-tech-analysis-rebellions-in-house-asura-engine-continues-to-impress)
- Digital Foundry found Resistance technically conservative but well executed and stable across many platforms, including Switch. [Digital Foundry: Resistance](https://www.digitalfoundry.net/articles/digitalfoundry-2025-sniper-elite-resistance-unambitious-tech-but-well-executed-and-lots-of-fun)
- A sniper camera makes distant detail matter much more than a normal street camera does, because zoom magnifies far objects.
- **Browser on r128:** use free CC0 scanned textures at reduced resolution. When scoped, lower or adjust LOD distance based on zoom only for objects near the center of view. Use simple stepped ballistics on the CPU. A CSS scope mask plus a narrower field of view costs far less than rendering a second camera. Replay a recorded bullet path with the main camera for the bullet cam.

### Audio and UI/HUD
- Sniper Elite 5's soundtrack was performed by an orchestra and choir. Rebellion has shown its audio team recording physical objects for effects. Separate volume controls exist for awareness cues, hit feedback, speech, effects and music. [Rebellion soundtrack](https://rebellion.com/sniper-elite-5-original-soundtrack-now-released/), [Rebellion audio behind the scenes](https://www.youtube.com/watch?v=wwZFLkh-XeI), [Rebellion options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/)
- The scope and HUD communicate zoom, range, wind, awareness and sound masking. Radar becomes less precise on harder settings. Players can set combat, sniping and tactical difficulty separately, and there is a shooting range for practice. Colorblind options change awareness colors. [Rebellion options](https://rebellion.com/accessibility/sniper-elite-5-accessibility/), [Gamepressure](https://www.gamepressure.com/sniper-elite-5/stealth/z5fe6d)
- Lesson for LUNC: give phone players an assisted scope by default, keep an expert mode with fewer aids, and always pair audio cues with a visual cue for muted play.

---

## 6. LUNC Battlefield adaptations, ranked by impact versus effort

Effort: **S** = about one small daily slice; **M** = two or three slices; **L** = four or more. Budgets below are suggested starting limits to verify with `?perf=1`. Every proposed flag below is distinct from the flags documented in the repo at the time of research; check again before implementing.

| Rank | Feature | Inspiration | Effort | Phone risk | Off switch |
|---|---|---|---|---|---|
| 1 **TOP 5** | Bull Marksman: volatility wind and ticker scope | Sniper Elite | S–M | Low | `?markswind=0` |
| 2 **TOP 5** | Deck of Bears bounty ledger | Mercenaries | S–M | Low | `?bountybook=0` |
| 3 **TOP 5** | Fire under the barrage: sound masking | Sniper Elite | S | Low | `?shotmask=0` |
| 4 **TOP 5** | Moon-candle shot replay | Sniper Elite | S–M | Low–medium | `?candlecam=0` |
| 5 **TOP 5** | Breach the Dead Exchange | Battlefield 6 | M | Medium | `?exchbreak=0` |
| 6 | Undercover auditor at the Bear Exchange | Hitman | L | Medium | `?undercover=0` |
| 7 | Validator councils reputation | Mercenaries 1 and 2 | M | Low | `?councils=0` |
| 8 | Shoot and shift: Bear patrol search | Sniper Elite | M | Low–medium | `?shiftscope=0` |
| 9 | The Classic Wire: satirical street feed | GTA VI | S | Low | `?classicwire=0` |
| 10 | Bear security hunt | GTA VI | M | Low–medium | `?bearhunt=0` |
| 11 | Steady the candle: breath and pulse | Sniper Elite | S | Low | `?steadypulse=0` |
| 12 | Living Dead Exchange street | GTA VI | M | Medium–high | `?streetlife=0` |
| 13 | Quartermaster requisitions | Mercenaries 1 and 2 | M | Low | `?requisition=0` |
| 14 | Trading-floor assault and defense operations | Battlefield 6 | M | Medium | `?sectops=0` |
| 15 | Exchange audit mastery | Hitman | S–M | Low | `?auditbook=0` |
| 16 | Coin flicks and tripwire beacons | Sniper Elite and Hitman | S–M | Low | `?decoys=0` |
| 17 | Battlefield mix: prioritize danger | Battlefield 6 | S–M | Low | `?threatmix=0` |
| 18 | Commander and field partner | GTA VI | L | Medium | `?fieldpair=0` |
| 19 | Rolling storm across the district | GTA VI | M | Medium | `?stormband=0` |
| 20 | Bear counter-sniper duel | Sniper Elite | M | Low–medium | `?rivalscope=0` |
| 21 | Commander conduct record | GTA VI | S | Low | `?conduct=0` |
| 22 | Armored courier run | Battlefield 6 vehicles; Mercenaries vehicle disguises and hijacking; 007 First Light driving | L | High | `?courierrun=0` |

### Top 5 to build right after the current Dead Exchange slices

Slot these immediately after Dead Exchange 7, the scoped rifle (`?deadscope=0`, planned as v12.0.92 in the tracker). They reuse that scoped rifle and street mode.

1. **Bull Marksman: volatility wind and ticker scope** (`?markswind=0`): volatility sets a clearly labeled simulated crosswind for the Dead Exchange rifle and Overwatch Scope.
2. **Deck of Bears bounty ledger** (`?bountybook=0`): hunt or capture a short first set of fictional Bear officers.
3. **Fire under the barrage: sound masking** (`?shotmask=0`): fire while artillery, jets or burn-strike effects cover the sound.
4. **Moon-candle shot replay** (`?candlecam=0`): an occasional, skippable slow-motion replay ending in green and red candlestick shards.
5. **Breach the Dead Exchange** (`?exchbreak=0`): two breakable exchange buildings whose rubble changes cover and routes.

Build order can swap ranks 2 and 3 if the implementer prefers to finish the scope-related work together: build 1, 3 and 4, then 2 and 5. If a planned inspiration item already covers the same ground, extend that item instead of shipping a duplicate.

### Feature details

#### 1. Bull Marksman: volatility wind and ticker scope — TOP 5
- **Inspiration:** Sniper Elite: bullet drop, wind, velocity, range-finding and scope UI.
- **LUNC twist:** A Bull marksman (or a mirrored Bear marksman when playing the other side) reads wind from market volatility. The scope is an original LUNC field optic with a range readout, wind arrow and a small volatility trace.
- **Effort:** S–M. **Phone-performance risk:** Low. **Flag:** `?markswind=0`.
- **Implementation:** Extend Dead Exchange 7 (`?deadscope=0`) and use the same ballistics module for Overwatch Scope. Show volatility as **CALCULATED** from a stated window of LIVE prices. Show the wind as **SIMULATED wind · driven by CALCULATED volatility**, because the wind is a game effect, not a real weather reading. Use PARTIAL for incomplete data. If the feed is UNAVAILABLE, show that and fall back to the existing simulated wind. `js/fx/wind.js` is currently visual-only; feed the scope and the visible smoke, banners and windsocks from one shared vector so they agree, and restore the old wind when this flag is off. Clamp wind, keep leading targets simple, and make phones default to assisted aim. Use only a fixed, small number of rays.

#### 2. Deck of Bears bounty ledger — TOP 5
- **Inspiration:** Mercenaries: Deck of 52 and live-capture bonus.
- **LUNC twist:** A Bull intelligence ledger of fictional Bear officers, grouped by the roles they play: Short-Sellers, Liquidators, Rug-Pullers and a final Bear commander. When playing as Bears, mirror it as the Bull roster. Capture an officer for a bigger reward, or defeat them and recover their field ledger.
- **Effort:** S–M. **Phone-performance risk:** Low. **Flag:** `?bountybook=0`.
- **Implementation:** Start with four targets chosen from existing officers in street mode, each with a short routine and one clue heard on the radio. Expand toward 16–24 over later slices. Rewards are existing game resources, XP and cosmetic banners. All targets are fictional; never turn real validators, developers or wallet holders into bounties. Add the ledger to the mission browser. Spawn only the active target.

#### 3. Fire under the barrage: sound masking — TOP 5
- **Inspiration:** Sniper Elite: masking gunfire with artillery, aircraft and machinery.
- **LUNC twist:** Time a marksman's shot to an artillery impact, a low jet pass or the cosmetic burn-strike effect. The scope shows a small text cue, "MASKED — artillery", plus a countdown-free waveform, with the event's data label.
- **Effort:** S. **Phone-performance risk:** Low. **Flag:** `?shotmask=0`.
- **Implementation:** Add to Dead Exchange 7 and Overwatch Scope. Existing artillery, jets and strikes publish noise windows with a position, radius and duration. If a mask depends on an on-chain burn, use only a confirmed burn event with its proper label and describe the resulting explosion as a game effect, not a chain burn. Simulated strikes remain SIMULATED. Visual detection still applies. Phone version toggles one HTML element.

#### 4. Moon-candle shot replay — TOP 5
- **Inspiration:** Sniper Elite: occasional slow-motion bullet camera.
- **LUNC twist:** The camera follows a glowing tracer whose trail rises and falls along the bullet's real arc. On impact, the target's position erupts into original green or red 3D candlestick shards that scatter into embers. It shows the fully clothed soldier and has no X-ray or internal anatomy. The end card lists range, flight time, drop and wind correction.
- **Effort:** S–M. **Phone-performance risk:** Low–medium. **Flag:** `?candlecam=0`.
- **Implementation:** Add after the Dead Exchange 7 scoped rifle, and share it with Overwatch Scope. Record the solved bullet path and replay the main camera along it; no second render. Play only for long, moving or high-value shots, with at most one every 30–60 seconds. Make it skippable, disable it by default in reduced-motion mode, and never interrupt multiplayer by slowing the shared simulation. Use about 12 shards on phones and 40 on desktop. Any candlesticks are labeled SIMULATED and are not market chart data.

#### 5. Breach the Dead Exchange — TOP 5
- **Inspiration:** Battlefield 6: controlled tactical destruction; later expand toward Mercenaries-style open-world destruction.
- **LUNC twist:** Bear-held brokerage facades break into new firing lanes and routes. A blown trading-floor wall exposes the server racks and old price boards inside. Rubble becomes cover for Bull squads, and Bull engineers can later stabilize a damaged checkpoint.
- **Effort:** M. **Phone-performance risk:** Medium. **Flag:** `?exchbreak=0`.
- **Implementation:** Merge this with the already planned destructible-city inspiration item so only one destruction system is built. Start with two buildings split into panels. One damage event drives concrete, glass or metal debris, sound, line of sight and navigation. Cap active debris at 12 on phones and 40 on desktop. Rebuild on mission reset. Corrections to live price signs must keep their real values and labels even if the surrounding wall is damaged.

#### 6. Undercover auditor at the Bear Exchange
- **Inspiration:** Hitman: disguises, restricted zones, social stealth and eavesdropping; 007 First Light: bluffing.
- **LUNC twist:** A Bull infiltrator borrows a Bear maintenance contractor's badge to enter a Bear-held exchange and copy the fictional order ledger. A courier disguise opens the lobby, a technician disguise opens server rooms, and a Bear compliance officer questions anyone acting suspiciously. The player can bluff once per mission by quoting a fake audit notice.
- **Effort:** L. **Phone-performance risk:** Medium. **Flag:** `?undercover=0`.
- **Implementation:** First slice: one lobby and one restricted trading floor, one disguise, four guards and two exits. Later add eavesdropped clues and a second disguise. Allow the same mission in reverse as a Bear infiltrator. Guards escalate from warning to escort to alarm. Check vision cones at 4–8 Hz and limit NPCs on phones.

#### 7. Validator councils reputation
- **Inspiration:** Mercenaries 1 and 2: faction relations with trade-offs.
- **LUNC twist:** Three fictional councils offer contracts: the Burn Council (favors precision and destroying enemy reserves), the Staking Guild (favors defending positions and protecting medics) and the Oracle Circle (favors reconnaissance and capturing officers). Helping one openly can upset another.
- **Effort:** M. **Phone-performance risk:** Low. **Flag:** `?councils=0`.
- **Implementation:** Use fictional councils, clearly labeled SIMULATED, separate from the real governance and validator feeds. Never submit anything on-chain or imply a real governance vote. Show consequences before accepting a contract. Avoid making a simple cash bribe erase every mistake; require a recovery contract after serious betrayals. Save locally.

#### 8. Shoot and shift: Bear patrol search
- **Inspiration:** Sniper Elite: relocating after a shot and enemy search behavior.
- **LUNC twist:** After a Bull marksman fires an unmasked shot, Bear patrols mark an approximate firing area on the rooftops. The player's binoculars can show where Bears are searching. A spotter radio call, "They've got your last rooftop, shift west," prompts the move.
- **Effort:** M. **Phone-performance risk:** Low–medium. **Flag:** `?shiftscope=0`.
- **Implementation:** Applies to Dead Exchange 7 and Overwatch Scope. States: patrol, investigate noise, search area, combat, return. Reuse `js/fx/fow-ghosts.js` and contact reports. Searchers investigate the recorded shot location, not the player's current position. Send at most 2 searchers on phones and 4 on desktop. The Overwatch Scope view can give the same cue to a Commander-controlled sniper.

#### 9. The Classic Wire: satirical street feed
- **Inspiration:** GTA VI: social media, satire and radio.
- **LUNC twist:** A fictional in-game feed, Classic Wire, carries jokes from Bull and Bear civilians and soldiers about the player's actions: a disastrous Bear retreat, a suspiciously brave street vendor, an overconfident trader hiding under a desk. An optional radio station plays original synthesized audio between jokes.
- **Effort:** S. **Phone-performance risk:** Low. **Flag:** `?classicwire=0`.
- **Implementation:** Write short original templates and feed them game events into the existing Intel ticker or a separate tab. Label the whole feed SIMULATED. Do not read or post to real social networks, impersonate real people, or present jokes as market news. Keep trader jokes general. No paywalled text generation is needed.

#### 10. Bear security hunt
- **Inspiration:** GTA VI: information-based wanted system; Mercenaries 2: witnesses reporting crimes.
- **LUNC twist:** Bear security only knows what its witnesses saw: the player's disguise, vehicle or last block. A guard must reach a radio or finish a transmission before Bear hunters mobilize. Changing disguise or leaving the marked search block helps the player escape.
- **Effort:** M. **Phone-performance risk:** Low–medium. **Flag:** `?bearhunt=0`.
- **Implementation:** Share the alert system with the infiltration and relocation features. Show up to three simple icons for known information and a shaded search area. Cap hunters and patrol checks on phones.

#### 11. Steady the candle: breath and pulse
- **Inspiration:** Sniper Elite: holding breath, empty-lung and heart rate.
- **LUNC twist:** The marksman's scope sway follows a small pulse trace. Holding breath steadies the scope for a few seconds; running, taking fire or suppressing fire raises the pulse. A spotter can call the steady moment.
- **Effort:** S. **Phone-performance risk:** Low. **Flag:** `?steadypulse=0`.
- **Implementation:** Coordinate with the existing inspiration backlog item for sniper scope breath, drop and wind, and implement it once. Use the same state in Dead Exchange 7 and Overwatch Scope. On phones, offer hold-to-steady or tap-to-toggle. Show the predicted impact only in assisted mode. Don't slow multiplayer time.

#### 12. Living Dead Exchange street
- **Inspiration:** GTA VI: dense world and NPC behavior; Hitman crowds.
- **LUNC twist:** Surviving clerks, salvage traders and Bull couriers shelter behind kiosks, argue over paper receipts and run for cover when a firefight starts. Each block has original murals showing the 2022 collapse and the community's rebuilding effort.
- **Effort:** M. **Phone-performance risk:** Medium–high. **Flag:** `?streetlife=0`.
- **Implementation:** Use shared existing character models with recolors. Limit active civilians to about 6 on phones and 16 on desktop, disable them beyond a short distance, and animate distant ones less often. Civilians are off-limits targets, with score penalties for harming them.

#### 13. Quartermaster requisitions
- **Inspiration:** Mercenaries 1 and 2: airstrike shops, supply drops and fuel costs.
- **LUNC twist:** Give banked fuel a use: the Commander requisitions a specific Bull or Bear support package, such as a scout drone pass, repair crate, smoke barrage or existing A-10 run, from the faction councils. Good council standing gives discounts.
- **Effort:** M. **Phone-performance risk:** Low. **Flag:** `?requisition=0`.
- **Implementation:** Build on `js/theaters/supply.js`, `economy.js` and existing heavy weapons. These are in-game resources only, with no purchases. Keep the six Commander abilities unchanged. Requisition crates must not alter Moon Shot charge. Let a delivery helicopter under heavy fire drop its crate early; the existing supply system already handles parachutes.

#### 14. Trading-floor assault and defense operations
- **Inspiration:** Battlefield 6: Conquest, Breakthrough and combined-arms squad play.
- **LUNC twist:** Short Bull operations push through the plaza, the trading floor and the vault, opening each sector by securing it. A defense variant has Bears trying to seize the community's archival node. Completing a sector unlocks a nearby transport truck.
- **Effort:** M. **Phone-performance risk:** Medium. **Flag:** `?sectops=0`.
- **Implementation:** Create separate mission objectives in the mission browser. Completing sectors awards mission progress only and never moves the market frontline. Use the existing squad specialists and medics. Keep one sector active at a time to limit AI work.

#### 15. Exchange audit mastery
- **Inspiration:** Hitman: location mastery, persistent shortcuts and replay challenges.
- **LUNC twist:** Each Dead Exchange location has an audit book: enter unseen, extract through the roof, rescue a courier, avoid civilian harm, and finish without triggering an alarm. Discovering every route unlocks alternate starting points and cosmetic patches.
- **Effort:** S–M. **Phone-performance risk:** Low. **Flag:** `?auditbook=0`.
- **Implementation:** Depends on a basic street mission. Extend achievements, mission records and replays. Generate a local end-of-mission rating. Store progress on the device.

#### 16. Coin flicks and tripwire beacons
- **Inspiration:** Sniper Elite and Hitman: traps and distractions.
- **LUNC twist:** Throw a scrap coin or a wind-up ticker alarm to draw a Bear guard away. Place a non-lethal alarm tripwire or a smoke trap behind the marksman to cover a retreat. Existing mines can be added later as a limited option.
- **Effort:** S–M. **Phone-performance risk:** Low. **Flag:** `?decoys=0`.
- **Implementation:** Start with one throwable decoy shared by the scoped and street modes, with a limit of two active devices. Add two-button touch controls only inside street mode.

#### 17. Battlefield mix: prioritize danger
- **Inspiration:** Battlefield 6: threat-based audio mixing and consistent destruction sound.
- **LUNC twist:** Nearby incoming fire, a Bull medic's call and officer orders cut through distant battle noise. Bull and Bear radio sets get slightly different original filtering. Interior spaces muffle outside explosions.
- **Effort:** S–M. **Phone-performance risk:** Low. **Flag:** `?threatmix=0`.
- **Implementation:** Extend `js/sfx.js` with voice caps and ducking. Phone cap: fewer simultaneous sounds. Preserve mute and iOS unlock behavior, and give important warnings subtitles.

#### 18. Commander and field partner
- **Inspiration:** GTA VI: dual protagonists; 007 First Light gadgets.
- **LUNC twist:** The player switches between the Commander view and a named field partner on the Dead Exchange street, a Bull spotter sergeant and their Commander. Trust grows when the Commander provides smoke or marks targets for the partner, and when the partner recovers intel.
- **Effort:** L. **Phone-performance risk:** Medium. **Flag:** `?fieldpair=0`.
- **Implementation:** Start with one partner and two cooperative interactions. Returning to Commander restores the exact existing HUD. Do not overwrite Commander controls.

#### 19. Rolling storm across the district
- **Inspiration:** GTA VI: localized, persistent weather and lighting.
- **LUNC twist:** A rain band rolls in from the ocean across the Dead Exchange, darkening streets in stages. After it passes, puddles remain and slowly dry, and steam rises near fires.
- **Effort:** M. **Phone-performance risk:** Medium. **Flag:** `?stormband=0`.
- **Implementation:** Label all weather SIMULATED. Extend existing weather, wind and wet-road shaders with one shared uniform. On LOW, change only fog and a reduced rain particle count; avoid adding lights.

#### 20. Bear counter-sniper duel
- **Inspiration:** Sniper Elite: invasion mode and counter-sniping.
- **LUNC twist:** An optional Bear marksman hunts the player's Bull marksman after several exposed shots. The player spots the rival by a brief lens glint or by dust on a rooftop, then relocates or flanks.
- **Effort:** M. **Phone-performance risk:** Low–medium. **Flag:** `?rivalscope=0`.
- **Implementation:** Use an AI rival first. Later, allow an opt-in friend to take the role over existing peer-to-peer multiplayer. Keep it off by default for new players or make the invitation easy to decline.

#### 21. Commander conduct record
- **Inspiration:** GTA VI: criminal profile; Mercenaries: civilian penalties.
- **LUNC twist:** The after-action report describes the Commander's conduct: protector, disciplined officer or reckless commander. Evacuating civilians and reviving soldiers raise the rating; destroying a civilian shelter lowers it. The councils react to this record.
- **Effort:** S. **Phone-performance risk:** Low. **Flag:** `?conduct=0`.
- **Implementation:** Add one section to the existing after-action report. Show the rating as SIMULATED game state. No effect on real market or chain data.

#### 22. Armored courier run
- **Inspiration:** Battlefield 6 vehicles; Mercenaries vehicle disguises and hijacking; 007 First Light driving.
- **LUNC twist:** Drive a supply pickup through a short Dead Exchange route to deliver repair parts to a Bull checkpoint. Disguising it as a Bear delivery truck gets it through the outer gate until a security officer inspects it.
- **Effort:** L. **Phone-performance risk:** High. **Flag:** `?courierrun=0`.
- **Implementation:** Defer until other street features are stable. Use one vehicle and a short, fixed route with simple arcade handling. Hide or reduce distant battlefield rendering during the run on phones.

## 7. Shared implementation and testing checklist

- **One sniper simulation:** Dead Exchange 7 and Overwatch Scope should read the same range, velocity, drop, wind and noise state. When researching this report, Dead Exchange 7 was still queued and no separate Overwatch Scope implementation was found in the local checkout, so confirm the final module names before connecting them.
- **Data labels:** show the source label next to every value. A game effect derived from live data should still say it is simulated.
- **Rendering on r128:** use existing `MeshStandardMaterial`, `InstancedMesh`, canvas textures, `onBeforeCompile` and the current post-processing chain. Bake lighting where possible. Ray-traced lighting, console-scale crowds and fully simulated building collapse are outside a reasonable phone-browser budget.
- **Tests for each slice:** run CI, test the flag off and on, test Commander mode and Hide UI, compare the frontline before and after the feature runs, and check LIVE and UNAVAILABLE feed cases. Take matched screenshots on desktop and at a 390×844 phone viewport, and measure LOW and HIGH performance on real hardware where available, including the Mac and a phone.
- **Rollback:** `?flag=0` must remove the feature's objects, listeners and UI and leave saved data from other features intact.
