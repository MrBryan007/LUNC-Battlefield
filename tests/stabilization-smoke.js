// Lightweight checks for the stabilization slice. Run with: node tests/stabilization-smoke.js
const fs = require('fs');
const path = require('path');

function read(rel) {
  return fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
}

const config = read('js/config.js');
const ui = read('js/ui.js');
const engine = read('js/battle-engine.js');
const camera = read('js/camera.js');
const index = read('index.html');

const checks = [
  ['BUILD_META present', config.includes('BUILD_META')],
  ['API allowlist present', config.includes('ALLOWED_API_ORIGINS')],
  ['esc() present', ui.includes('function esc(')],
  ['burn source escaped', ui.includes('esc(top.source)')],
  ['estimated walls not random', !engine.includes('buyWall=base*(.92+Math.random()')],
  ['reduced-motion gate', camera.includes('prefers-reduced-motion')],
  ['gfx-recover wired', index.includes('gfx-recover.js')],
  ['base-invasion wired', index.includes('base-invasion.js')],
  ['realism-pass wired', index.includes('realism-pass.js')],
  ['realism-armies wired', index.includes('realism-armies.js')],
  ['tacmap wired', index.includes('theaters/tacmap.js') && read('js/theaters/extras.js').includes('LB.tacmap.drawInset')],
  ['realism-seaair wired', index.includes('realism-seaair.js') && index.indexOf('realism-seaair.js') < index.indexOf('theaters/theaters.js')],
  ['uav wired', index.includes('theaters/uav.js') && index.indexOf('theaters/uav.js') > index.indexOf('theaters/extras.js') && read('js/theaters/extras.js').includes('_droneList') && engine.includes('LUNCBattle.uav.update()')],
  ['wx-combat wired', index.includes('theaters/wx-combat.js') && engine.includes('LUNCBattle.wxCombat.update()') && read('js/theaters/theaters.js').includes('function WXM(') && read('js/theaters/base-invasion.js').includes('function wxM(')],
  ['fires wired', index.includes('fx/fires.js') && index.indexOf('fx/fires.js') > index.indexOf('fx/craters.js') && engine.includes('LUNCBattle.fires.update()') && read('js/fx/craters.js').includes('new THREE.InstancedBufferAttribute(new Float32Array(CAPS.decals * 3)')],
  ['asw wired', index.includes('theaters/asw.js') && index.indexOf('theaters/asw.js') > index.indexOf('theaters/extras.js') && read('js/theaters/extras.js').includes('_subList') && read('js/theaters/extras.js').includes('!subs[s].ctl') && engine.includes('LUNCBattle.asw.update()') && read('js/sfx.js').includes('sonar: sonar')],
  ['ridge wired', index.includes('theaters/ridge.js') && index.indexOf('theaters/ridge.js') > index.indexOf('theaters/asw.js') && engine.includes('LUNCBattle.ridge.update()') && read('js/theaters/economy.js').includes('grant: function') && read('js/theaters/fow.js').includes('LB.ridge.visionFor') && read('js/theaters/theaters.js').includes("ridge: { label: 'Ridge'") && read('js/theaters/tacmap.js').includes('LB.ridge.crest()')],
  ['tacmap orders wired', read('js/theaters/tacmap.js').includes('function orderTap(') && read('js/theaters/tacmap.js').includes('LB.squads.routes()') && read('js/theaters/squads.js').includes('routes: function') && read('js/theaters/squads.js').includes('function routeLine(') && read('css/hud-dock.css').includes('.tac-orders')],
  ['los + casualties wired', read('js/theaters/los.js').includes('function trace(') && index.includes('js/theaters/los.js') && read('js/theaters/squads.js').includes('function hitChance(') && read('js/theaters/squads.js').includes('function wound(')],
  ['achievements wired', read('js/ui/achievements.js').includes('function unlock(') && index.includes('js/ui/achievements.js') && read('css/hud-dock.css').includes('.ach-toast')],
  ['forts + ridge LOS wired', read('js/theaters/forts.js').includes('LB.squads.woundAt(') && read('js/theaters/squads.js').includes('targetsFor: function') && read('js/theaters/ridge.js').includes('line of sight over the crest')],
  ['fort realism wired', read('js/theaters/forts.js').includes('function meshReal(') && read('js/theaters/forts.js').includes("qs.get('fortfx') !== '0'") && read('js/theaters/forts.js').includes('function onTarget(')],
  ['fort damage wired', read('js/theaters/forts.js').includes('function damageAt(') && read('js/theaters/forts.js').includes("qs.get('fortdmg') !== '0'") && read('js/theaters/squads.js').includes('LB.forts.suppress(')],
  ['rank unlocks wired', read('js/ui/achievements.js').includes('function setCamo(') && read('js/ui/achievements.js').includes("qs.get('cosmetics') !== '0'") && read('js/theaters/forts.js').includes('function applyCamo(') && read('css/hud-dock.css').includes('.ach-camo')],
  ['fort crews + engineers wired', read('js/theaters/forts.js').includes('function soldier(') && read('js/theaters/forts.js').includes("qs.get('fortcrew') !== '0'") && read('js/theaters/forts.js').includes('function tickEng(') && read('js/theaters/forts.js').includes('engHit(x, z,')],
  ['navy detail wired', index.includes('js/fx/naval-detail.js') && index.indexOf('fx/naval-detail.js') > index.indexOf('theaters/theaters.js') && engine.includes('LUNCBattle.navalDetail.update()') && read('js/fx/naval-detail.js').includes("qs.get('navdetail') !== '0'")],
  ['hot-seat wired', index.includes('js/ui/hotseat.js') && read('js/ui/hotseat.js').includes("qs.get('hotseat') !== '0'") && read('js/commander.js').includes('useSession: function') && read('js/commander.js').includes('setSide: function') && read('css/hud-dock.css').includes('.hs-cover')],
  ['hq banners wired', index.includes('js/fx/hq-banners.js') && engine.includes('LUNCBattle.hqBanners.update()') && read('js/fx/hq-banners.js').includes("qs.get('banners') !== '0'") && read('js/ui/achievements.js').includes('function setBanner(') && read('js/ui/achievements.js').includes('id="achBanner"')],
  ['air ops wired', index.includes('js/fx/air-ops.js') && read('js/fx/air-ops.js').includes("qs.get('airops') !== '0'") && read('js/theaters/theaters.js').includes('AO.tick(J, dt, homeCtx(J))') && read('js/theaters/theaters.js').includes('LB.airOps.catapult(J, s)') && read('js/theaters/theaters.js').includes('AO.pose(J, dt)')],
  ['tracks wired', index.includes('js/fx/tracks.js') && read('js/fx/tracks.js').includes("qs.get('tracks') !== '0'") && engine.includes('LUNCBattle.tracks.update()')],
  ['flak wired', index.includes('js/fx/flak.js') && read('js/fx/flak.js').includes("qs.get('flak') !== '0'") && read('js/theaters/theaters.js').includes('LB.flak.update(wdt)') && read('js/theaters/theaters.js').includes('FL.fire(a.wx, 1.9, a.wz, o, a.side)') && read('js/theaters/base-invasion.js').includes('LB.flak.fire(from.x, from.y, from.z, jet, d.userData.side)')],
  ['sam wired', index.includes('js/fx/sam.js') && read('js/fx/sam.js').includes("qs.get('sam') !== '0'") && read('js/theaters/theaters.js').includes('LB.sam.update(wdt)')],
  ['shoreline wired', index.includes('js/fx/shoreline.js') && read('js/fx/shoreline.js').includes("qs.get('shore') !== '0'") && read('js/theaters/theaters.js').includes('LB.shoreline.patch(') && read('js/theaters/theaters.js').includes('LB.shoreline.update(')],
  ['spatial audio wired', read('js/sfx.js').includes("get('spatial') !== '0'") && read('js/sfx.js').includes('function whoosh(') && read('js/fx/realism-pass.js').includes('if (pos && LB.sfx.whoosh) return raw.call(LB.sfx, power, dist, pos)') && read('js/fx/sam.js').includes('LB.sfx.whoosh(')],
  ['brevity wired', index.includes('js/theaters/brevity.js') && read('js/theaters/brevity.js').includes("qs.get('brevity') !== '0'") && read('js/theaters/theaters.js').includes("LB.brevity.air('fox', J, o)") && read('js/commander.js').includes('LB.brevity.fireMission(') && read('js/battle-engine.js').includes('LUNCBattle.brevity.update()')],
  ['squad kits wired', read('js/ui/achievements.js').includes("qs.get('squadkits') !== '0'") && read('js/ui/achievements.js').includes('squadKit: squadKit') && read('js/theaters/squads.js').includes('function refreshKits()') && read('js/theaters/squads.js').includes('kitStep(S, dt)')],
  ['army line of sight wired', index.includes('js/theaters/army-los.js') && read('js/theaters/army-los.js').includes("qs.get('armylos') !== '0'") && read('js/battle-engine.js').includes('ALOS.direct(u, type)') && read('js/battle-engine.js').includes('ALOS.indirect(u, toX, z)')],
  ['mission editor wired', index.includes('js/ui/mission-editor.js') && read('js/ui/mission-editor.js').includes("qs.get('editor') !== '0'") && read('js/ui/mission-editor.js').includes('function sanitize(') && read('js/commander.js').includes('LB.missionEditor.next(') && read('js/commander.js').includes("nextMission('done')")],
  ['mission editor map objectives wired', read('js/ui/mission-editor.js').includes('function strikeAt(') && read('js/ui/mission-editor.js').includes('function applyConditions(') && read('js/commander.js').includes('LB.missionEditor.strikeAt(')],
  ['mission editor part 2 polish wired', read('js/ui/mission-editor.js').includes('function sendSquad(') && read('js/ui/mission-editor.js').includes('setTimeLock(TOD_K[m.tod])') && read('js/theaters/extras.js').includes('setTimeLock: function (k)') && read('js/theaters/extras.js').includes('if (timeLock != null) setDay(timeLock)')],
  ['after-action replay wired', index.includes('js/ui/replay.js') && read('js/ui/replay.js').includes("qs.get('replay') !== '0'") && read('js/ui/replay.js').includes('function sanitize(') && read('js/commander.js').includes("LB.replay.event('strike'") && read('js/commander.js').includes("LB.replay.event('done'") && read('js/ui/mission-editor.js').includes("LB.replay.event('mission'")],
  ['escort convoy wired', index.includes('js/theaters/escort.js') && read('js/theaters/escort.js').includes("qs.get('escort') !== '0'") && read('js/ui/mission-editor.js').includes('LB.escort.start(mySide(), o.n)') && read('js/ui/mission-editor.js').includes('stopEscort();')],
  ['replay part 2 wired', read('js/ui/replay.js').includes('function report(r)') && read('js/ui/replay.js').includes('MAX_IMPORT = 600000') && read('js/ui/replay.js').includes('id="rpFollow"')],
  ['replay share links wired', read('js/ui/replay.js').includes('function shareCode(') && read('js/ui/replay.js').includes('SHARE_IN_CAP = 40000') && read('js/ui/replay.js').includes('id="rpShare"') && read('js/ui/replay.js').includes('function openFromHash(')],
  ['mission browser wired', index.includes('js/ui/mission-browser.js') && read('js/ui/mission-browser.js').includes("qs.get('missions') !== '0'") && read('js/ui/mission-editor.js').includes('LB.missionBrowser.result(m, !!won, secs)') && read('js/ui/mission-editor.js').includes('edit: function (m)')],
  ['sky-light wired', index.includes('js/fx/sky-light.js') && read('js/fx/sky-light.js').includes("qs.get('skylight') !== '0'") && read('js/battle-engine.js').includes('LUNCBattle.skyLight.update()') && read('js/theaters/extras.js').includes('getDayK: function ()')],
  ['shared pings wired', read('js/ui/netplay.js').includes("qs.get('sharepings') !== '0'") && read('js/ui/netplay.js').includes('function onMark(') && read('js/theaters/tacmap.js').includes('LB.netplay.sharePing(x, z)')],
  ['partner view wired', read('js/ui/netplay.js').includes("qs.get('partnerview') !== '0'") && read('js/ui/netplay.js').includes('function partnerView(') && read('js/theaters/tacmap.js').includes('LB.netplay.partnerView()')],
  ['invite links wired', read('js/ui/netplay.js').includes("HASH_KEY = 'lbjoin='") && read('js/ui/netplay.js').includes('function inviteFromHash(') && read('js/ui/netplay.js').includes('history.replaceState') && read('js/ui/netplay.js').includes('id="npJoinNow"')],
  ['host market link wired', read('js/ui/netplay.js').includes("qs.get('hostmarket') !== '0'") && read('js/ui/netplay.js').includes('function onPx(') && read('js/battle-engine.js').includes('pushRemoteSpot: function') && read('js/battle-engine.js').includes('if (remoteMkt.on && source!==SRC.HOST) return;')],
  ['online link-up wired', index.includes('js/ui/netplay.js') && read('js/ui/netplay.js').includes("qs.get('online') !== '0'") && read('js/ui/netplay.js').includes('MAX_MSG = 2048') && read('js/commander.js').includes('LB.netplay.strike(ability, p.x, p.z)')],
  ['power-ups wired', index.includes('js/theaters/powerups.js') && read('js/theaters/powerups.js').includes("qs.get('powerups') !== '0'") && read('js/commander.js').includes('PU.scoreMult()') && read('js/commander.js').includes('LB.powerups.strikeAt(') && read('js/theaters/supply.js').includes("LB.powerups.grant(null, 'crate')")],
  ['rain & mud wired', index.includes('js/fx/rain-mud.js') && index.indexOf('fx/rain-mud.js') > index.indexOf('fx/realism-armies.js') && read('js/fx/rain-mud.js').includes("qs.get('mud') !== '0'") && read('js/fx/realism-armies.js').includes('setWear: function') && read('js/fx/realism-armies.js').includes('uRzWet: WEAR.wet') && engine.includes('LUNCBattle.rainMud.update()')],
  ['flight controls wired', index.includes('js/fx/flight-controls.js') && read('js/fx/flight-controls.js').includes("qs.get('flightctl') !== '0'") && read('js/theaters/theaters.js').includes('LB.flightControls.pose(J, dt)') && read('js/theaters/theaters.js').includes('LB.flightControls.tick(wdt)')],
  ['silos wired', index.includes('js/theaters/silos.js') && read('js/theaters/silos.js').includes("qs.get('silos') !== '0'") && read('js/theaters/extras.js').includes('LB.silos.update(dt)') && read('js/theaters/tacmap.js').includes('LB.silos.drawMap') && read('js/theaters/extras.js').includes('_siloList')],
  ['roads wired', index.includes('js/fx/roads.js') && read('js/fx/roads.js').includes("qs.get('roads') !== '0'") && read('js/theaters/theaters.js').includes('LB.roads.tick(wdt)') && read('js/theaters/tacmap.js').includes('LB.roads.drawMap')],
  ['jet revetments wired', index.includes('js/fx/jet-revet.js') && read('js/fx/jet-revet.js').includes("qs.get('jetrevet') !== '0'") && read('js/theaters/theaters.js').includes('LB.jetRevet.tick(wdt)') && read('js/theaters/theaters.js').includes('LB.jetRevet.taxiOut(J, dt)') && read('js/fx/realism-seaair.js').includes('LB.jetRevet.taxiIn(J, dt)')],
  ['revetments wired', index.includes('js/fx/revetments.js') && read('js/fx/revetments.js').includes("qs.get('revet') !== '0'") && read('js/theaters/theaters.js').includes('LB.revetments.tick(wdt)') && read('js/theaters/tacmap.js').includes('LB.revetments.drawMap')],
  ['smoke screens wired', index.includes('js/theaters/smoke.js') && read('js/theaters/smoke.js').includes("qs.get('smoke') !== '0'") && read('js/battle-engine.js').includes('LUNCBattle.smoke.update()') && read('js/theaters/los.js').includes('smoke') && read('js/theaters/tacmap.js').includes('LB.smoke.drawMap')],
  ['casualty care wired', read('js/ai/medics.js').includes("qs.get('casualty') !== '0'") && read('js/ai/medics.js').includes('LB.smoke.screen(') && read('js/theaters/squads.js').includes('sqMedics')],
  ['casevac wired', read('js/ai/medics.js').includes("qs.get('casevac') !== '0'") && read('js/ai/medics.js').includes('function startEvac(') && read('js/theaters/squads.js').includes('casevacEnabled')],
  ['medevac wired', read('js/theaters/medevac.js').includes("'medevac', 'casevac', 'casualty', 'medics'") && read('index.html').includes('js/theaters/medevac.js') && read('js/ai/medics.js').includes('LB.medevac.tick(dt)') && read('js/battle-engine.js').includes('if (u.userData.wounded || u.userData.evac) return false;')],
  ['tracer 1-in-5 wired', read('js/effects.js').includes('TRACER15') && read('js/effects.js').includes('tracer15=0')],
  ['hulks wired', read('js/fx/persist.js').includes("get('hulks') !== '0'") && read('js/fx/persist.js').includes('function lodTick(') && read('js/fx/damage.js').includes("kind: ty === 1 ? 'mbt'")],
  ['earthworks wired', read('js/price-territory.js').includes("get('earthworks') !== '0'") && read('js/price-territory.js').includes('function alignPiece(') && read('js/price-territory.js').includes('function pillowCluster(')],
  ['contact shadows wired', read('js/fx/contact-shadows.js').includes("get('cshadow') !== '0'") && read('js/fx/contact-shadows.js').includes('function sunInfo(') && read('js/battle-engine.js').includes('LUNCBattle.contactShadows.update()') && read('index.html').includes('js/fx/contact-shadows.js')],
  ['light shafts wired', read('js/fx/light-shafts.js').includes("get('shafts') !== '0'") && read('js/fx/light-shafts.js').includes('function nightLevel(') && read('js/battle-engine.js').includes('LUNCBattle.lightShafts.update()') && read('index.html').includes('js/fx/light-shafts.js') && read('js/fx/sky-light.js').includes('_masts:') && read('js/fx/revetments.js').includes('_floods:') && read('js/theaters/base-invasion.js').includes('_searchlights:')],
  ['dust trails wired', read('js/fx/dust-trails.js').includes("get('dust') !== '0'") && read('js/fx/dust-trails.js').includes('function dryness(') && read('js/battle-engine.js').includes('LUNCBattle.dustTrails.update()') && read('index.html').includes('js/fx/dust-trails.js')],
  ['dust blast wired', read('js/fx/dust-trails.js').includes('function blast(') && read('js/effects.js').includes('dt.blast(x, z, power, kind)')],
  ['bullet strikes wired', read('js/fx/dust-trails.js').includes('function spurt(') && read('js/fx/dust-trails.js').includes("get('spurts') !== '0'") && read('js/effects.js').includes('dtr.spurt(x, z, impactDir.x, impactDir.z)')],
  ['muzzle dust wired', read('js/fx/dust-trails.js').includes('function muzzle(') && read('js/fx/dust-trails.js').includes("get('muzzledust') !== '0'") && read('js/effects.js').includes('dtr.muzzle(from.x, y0, mz')],
  ['war score wired', read('js/fx/war-score.js').includes("get('music') !== '0'") && read('js/fx/war-score.js').includes('function stinger(') && read('js/sfx.js').includes('LB.warScore.isEnabled()') && read('index.html').includes('js/fx/war-score.js')],
  ['loadBuild aligned', index.includes('id="loadBuild">v12.0.84')],
  ['illum flares wired', read('js/fx/illum-flares.js').includes("get('flares') !== '0'") && read('js/fx/illum-flares.js').includes('LB.supply.addReveal(x, z, REVEAL_T)') && read('js/theaters/economy.js').includes("id === 'flare'") && engine.includes('LUNCBattle.flares.update()') && index.includes('js/fx/illum-flares.js') && index.indexOf('theaters/economy.js') < index.indexOf('fx/illum-flares.js')],
  ['fow ghosts wired', read('js/fx/fow-ghosts.js').includes("get('ghosts') !== '0'") && read('js/theaters/fow.js').includes("qs.get('ghosts') !== '0'") && read('js/theaters/fow.js').includes('function enemies(side)') && read('js/theaters/lines.js').includes('_waves: function') && engine.includes('LUNCBattle.fowGhosts.update()') && index.includes('js/fx/fow-ghosts.js') && index.indexOf('theaters/fow.js') < index.indexOf('fx/fow-ghosts.js')],
  ['ammo run wired', read('js/theaters/lines.js').includes('hastenWave: function') && read('js/theaters/lines.js').includes("qs.get('ammorun') === '0'") && read('js/theaters/supply.js').includes('LB.lines.hastenWave(side, 0.4)')],
  ['contacts wired', read('js/ui/contacts.js').includes("get('contacts') !== '0'") && read('js/ui/contacts.js').includes("tag: 'SIMULATED'") && read('js/theaters/fow.js').includes('sighted: function') && engine.includes('LUNCBattle.contacts.update()') && index.includes('js/ui/contacts.js') && index.includes('css/contacts.css') && index.indexOf('fx/fow-ghosts.js') < index.indexOf('ui/contacts.js')],
  ['hq upgrades wired', read('js/theaters/hq-upgrades.js').includes("get('hqup') !== '0'") && read('js/theaters/squads.js').includes('LB.hqUpgrades.respawnMult(T.side)') && read('js/theaters/base-invasion.js').includes('LB.hqUpgrades.respawnMult(br.userData.side)') && read('js/theaters/fow.js').includes('LB.hqUpgrades.radarMult(side)') && read('js/theaters/economy.js').includes('LB.hqUpgrades.incomeMult(s)') && engine.includes('LUNCBattle.hqUpgrades.update()') && index.includes('js/theaters/hq-upgrades.js')],
  ['wet streets wired', read('js/fx/wet-streets.js').includes('deadx-wet-avenue') && read('js/fx/wet-streets.js').includes('deadx-planar-reflection') && read('js/battle-engine.js').includes('LUNCBattle.wetStreets') && read('index.html').includes('js/fx/wet-streets.js')],
  ['desktop ready wired', read('js/ui/desktop-controls.js').includes('desktopKeybindsModal') && read('js/ui/desktop-controls.js').includes('requestPointerLock') && read('js/quality.js').includes('pixelRatioCap: 1.5') && read('index.html').includes('js/ui/desktop-controls.js')],
  ['dead exchange grade wired', read('js/postfx.js').includes('deadExchange') && read('js/postfx.js').includes('filmicDeadX') && read('js/atmosphere.js').includes('FogExp2') && read('js/atmosphere.js').includes('deadx-height-fog-') && read('js/battle-engine.js').includes('deadxMode')],
  ['ground wired', index.includes('fx/ground.js') && index.indexOf('fx/ground.js') < index.indexOf('fx/roads.js') && read('js/fx/roads.js').includes('LB.groundY') && read('js/fx/sky-light.js').includes('LB.groundY') && read('js/theaters/theaters.js').includes('LB.groundY(x, vz)')]
];

let failed = 0;
checks.forEach(function (c) {
  const ok = !!c[1];
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + c[0]);
  if (!ok) failed++;
});
process.exit(failed ? 1 : 0);
