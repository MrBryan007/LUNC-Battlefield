// WAR SCORE probe (v12.0.78): adaptive music layers. After the iOS-style unlock tap the score runs on the sfx bus;
// the intensity state machine climbs CALM → TENSION → COMBAT → CLIMAX and fades stems in; phones/LOW keep two stems;
// ALARM / IMPACT / ADVANCE stingers; ducking under radio; mute, the "Adaptive music" checkbox and the Music slider apply;
// the old drone stays silent; ?music=0 = the old v12 drone. 0 page errors.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots-2026-12-08';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false], ['high', 'HIGH', '?play=1', false], ['phone', 'LOW', '?play=1', true], ['off', 'MEDIUM', '?play=1&music=0', false]];
  const only = (process.env.RUNS || '').split(',').filter(Boolean);
  for (const [name, tier, qs, mob] of runs) {
    if (only.length && !only.includes(name)) { out[name] = null; continue; }
    const ctx = await b.newContext(mob ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); localStorage.setItem('luncBattle.muted', '0'); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/war-score|Shader Error/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(12000);
    await p.keyboard.down('Shift'); await p.keyboard.up('Shift');   // user gesture → sfx unlock (iOS rule)
    await p.evaluate(() => { try { LUNCBattle.sfx.setMuted(false); } catch (_) {} });
    await p.waitForTimeout(3000);
    const r = { name };
    const st = () => p.evaluate(() => LUNCBattle.warScore ? LUNCBattle.warScore.getState() : null);
    r.build = await p.evaluate(() => LUNCBattle.config.BUILD_META.version);
    r.drone = await p.evaluate(() => LUNCBattle.sfx.musicLevel ? LUNCBattle.sfx.musicLevel() : -1);
    if (name === 'off') {
      r.ws = await p.evaluate(() => !!(LUNCBattle.warScore && LUNCBattle.warScore.isEnabled()));
      r.slider = await p.evaluate(() => !!document.getElementById('wsVol'));
      r.errs = errs; out[name] = r; await ctx.close(); continue;
    }
    r.s0 = await st();
    // keep injecting energy every 250 ms so the 4.8 s half-life decay doesn't drop it under the threshold on a slow software GPU
    const hold = (v, ms) => p.evaluate(async ([v, ms]) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { LUNCBattle.warScore._energy(v); await new Promise(r => setTimeout(r, 250)); } }, [v, ms]);
    await hold(0.5, 3500);
    // read in the same synchronous block as a fresh energy injection: under heavy software-GPU load the page's timers
    // stall and the 4.8 s half-life decay would otherwise drop the energy between two separate evaluates
    r.s1 = await p.evaluate(async () => { const W = LUNCBattle.warScore; W._energy(0.5); W._tick(); W._tick();
      // stems fade with a 1.6 s time constant: give the drums up to 6 s to fade in while keeping the energy up
      for (let i = 0; i < 24 && !(W.getState().stems.drums > 0.02); i++) { W._energy(0.5); await new Promise(r => setTimeout(r, 250)); }
      W._energy(0.5); return W.getState(); });
    await hold(0.97, 4000);
    r.s2 = await p.evaluate(() => { const W = LUNCBattle.warScore; W._energy(0.97); W._tick(); W._tick(); W._tick(); return W.getState(); });
    r.alarm = await p.evaluate(() => { LUNCBattle.warScore._resetStinger(); return LUNCBattle.warScore.event('alarm'); });
    await p.evaluate(() => LUNCBattle.warScore._energy(0)); await p.waitForTimeout(1000); r.s3 = await st();
    r.duck = await p.evaluate(async () => { LUNCBattle.sfx.radio(); for (let i = 0; i < 30; i++) { await new Promise(res => setTimeout(res, 100)); const s = LUNCBattle.warScore.getState(); if (s.ducked && s.duck < 0.8) break; } return LUNCBattle.warScore.getState(); });
    r.mute = await p.evaluate(async () => { LUNCBattle.sfx.setMuted(true); await new Promise(res => setTimeout(res, 400)); const s = LUNCBattle.warScore.getState(); LUNCBattle.sfx.setMuted(false); return s.busTarget; });
    r.opt = await p.evaluate(async () => { const c = document.getElementById('v12Music'); if (!c) return 'nobox'; c.click(); await new Promise(res => setTimeout(res, 400)); const s = LUNCBattle.warScore.getState(); c.click(); return { t: s.busTarget, on: s.optOn }; });
    // v12.0.78 (12/08): Moon Shot / Mini Nuke cues through replay.event
    r.cues = await p.evaluate(async () => { const W = LUNCBattle.warScore, out = {}; W._resetStinger(); W._energy(0);
      LUNCBattle.replay.event('strike', 'moon', 0, 0); out.moon = W.getState().stingers.MOON; out.holdMoon = W.getState().hold;
      W._resetStinger(); LUNCBattle.replay.event('strike', 'nuke', 0, 0); out.nuke = W.getState().stingers.NUKE;
      W._resetStinger(); W._energy(0); const e0 = W.getState().energy; LUNCBattle.replay.event('strike', 'arty', 0, 0); out.artyUp = +(W.getState().energy - e0).toFixed(3);
      return out; });
    r.cmdMoon = await p.evaluate(() => { const W = LUNCBattle.warScore; W._resetStinger(); const c = LUNCBattle.commander; if (!c || !c.debugFire) return 'nocmd';
      try { c.getState().session.charge = 100; } catch (_) {} const m0 = W.getState().stingers.MOON; c.debugFire('moon', LUNCBattle.engine.getFrontlineX() + 6, 0); return W.getState().stingers.MOON - m0; });
    r.vol = await p.evaluate(() => { const el = document.getElementById('wsVol'); if (!el) return null; LUNCBattle.warScore.setMusicVolume(0.35); return { el: +el.value, saved: localStorage.getItem('luncBattle.musicVolume'), target: LUNCBattle.warScore.getState().busTarget }; });
    if (name === 'med') {
      await p.evaluate(() => { if (LUNCBattle.dock) LUNCBattle.dock.open('settings'); const w = document.querySelector('.war-score'); if (w) w.scrollIntoView({ block: 'center' }); });
      await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/war-score-settings.png' });
    }
    if (name === 'phone') { await p.evaluate(() => { if (LUNCBattle.dock) LUNCBattle.dock.open('settings'); const w = document.querySelector('.war-score'); if (w) w.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/war-score-phone.png' }); }
    r.errs = errs; out[name] = r; await ctx.close();
  }
  await b.close(); console.log(JSON.stringify(out, null, 1));
  for (const k of ['med', 'high', 'phone']) {
    if (!out[k]) continue;
    const R = out[k], lo = k === 'phone';
    if (R.build !== 'v12.0.78') fails.push(k + ': build ' + R.build);
    if (!R.s0 || !R.s0.running) { fails.push(k + ': score not running ' + JSON.stringify(R.s0)); continue; }
    if (R.s0.state !== 'CALM') fails.push(k + ': start state ' + R.s0.state);
    if (!(R.s0.stems.pad > 0.005)) fails.push(k + ': no pad');
    if (!(R.s1.notes > R.s0.notes)) fails.push(k + ': no notes scheduled');
    if (R.s1.state !== 'COMBAT') fails.push(k + ': energy .5 state ' + R.s1.state);
    if (!(R.s1.stems.drums > 0.02)) fails.push(k + ': drums not in at COMBAT');
    if (R.s2.state !== 'CLIMAX') fails.push(k + ': energy .97 state ' + R.s2.state);
    if (R.s2.bpm !== 116) fails.push(k + ': climax bpm ' + R.s2.bpm);
    if (lo) { if (R.s2.stems.brass > 0.001 || R.s2.stems.ost > 0.001) fails.push(k + ': phone runs >2 stems'); }
    else { if (!(R.s2.stems.brass > 0.01 && R.s2.stems.ost > 0.01)) fails.push(k + ': brass/ostinato missing at CLIMAX'); }
    if (R.alarm !== true || R.s3.stingers.ALARM < 1 || R.s3.hold !== 'COMBAT' || R.s3.state === 'CALM') fails.push(k + ': alarm stinger/hold ' + JSON.stringify([R.alarm, R.s3.hold, R.s3.state]));
    if (!R.duck.ducked || !(R.duck.duck < 0.8)) fails.push(k + ': no duck under radio ' + R.duck.duck);
    if (R.mute !== 0) fails.push(k + ': mute bus ' + R.mute);
    if (!R.opt || R.opt.t !== 0 || R.opt.on !== false) fails.push(k + ': music checkbox ignored ' + JSON.stringify(R.opt));
    if (!R.cues || R.cues.moon !== 1 || R.cues.nuke !== 1 || R.cues.holdMoon !== 'CLIMAX' || !(R.cues.artyUp > 0.05)) fails.push(k + ': commander cues ' + JSON.stringify(R.cues));
    if (R.cmdMoon !== 1) fails.push(k + ': real Moon Shot debugFire cue ' + JSON.stringify(R.cmdMoon));
    if (!R.vol || Math.abs(R.vol.el - 0.35) > 0.01 || R.vol.saved !== '0.35' || Math.abs(R.vol.target - 0.35) > 0.01) fails.push(k + ': music volume ' + JSON.stringify(R.vol));
    if (R.drone !== 0) fails.push(k + ': old drone still audible ' + R.drone);
  }
  if (out.off) { if (out.off.ws || out.off.slider) fails.push('off: war score still on'); if (!(out.off.drone > 0)) fails.push('off: old drone missing ' + out.off.drone); }
  for (const k in out) if (out[k] && out[k].errs.length) fails.push(k + ': errors ' + out[k].errs.join(' | '));
  console.log(fails.length ? 'WAR SCORE PROBE FAIL ' + fails.join('; ') : 'WAR SCORE PROBE PASS'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
