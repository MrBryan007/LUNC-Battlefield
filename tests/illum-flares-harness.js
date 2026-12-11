// ILLUM FLARES probe (v12.0.81): parachute illumination flares. Fire → a flare pops ~52 u up, drifts down under a chute,
// lights the ground (pooled PointLights on MEDIUM+, none created on LOW where an additive ground pool is used), reveals the
// area in fog of war for your side, burns out after ~30 s; the light count never changes; night → both sides fire mortar
// illumination over the front; the Commander economy action "Illum flare" costs 3 ammo; cap per tier; ?flares=0 = off.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-live-shots/2026-12-10';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false, 1], ['high', 'HIGH', '?play=1', false, 2], ['phone', 'LOW', '?play=1', true, 0], ['off', 'MEDIUM', '?play=1&flares=0', false, 0]];
  const ONLY = (process.env.RUNS || '').split(',').filter(Boolean);
  for (const [name, tier, qs, mob, wantLights] of runs) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    await ctx.addInitScript(q => { try { localStorage.setItem('luncBattle.graphicsQuality', q); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|\[flares\]/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.LUNCBattle && LUNCBattle.economy && LUNCBattle.economy.isEnabled && LUNCBattle.economy.isEnabled(), null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(6000);
    const r = await p.evaluate((off) => {
      const LB = LUNCBattle, F = LB.flares, eco = LB.economy, o = { build: LB.config.BUILD_META && LB.config.BUILD_META.version };
      o.enabled = !!(F && F.isEnabled()); o.btn = !!document.querySelector('[data-act="flare"]'); o.action = !!(eco.ACTIONS && eco.ACTIONS.flare);
      if (off) return o;
      const lightsInScene = () => { let n = 0; LB.engine.scene.traverse(x => { if (x.isPointLight && x.parent && x.parent.name === 'v12081-illum-flares') n++; }); return n; };
      LB.v12extras.setTimeLock(0.5); o.day = F.getState().night;
      const me = eco.playerSide(), rev0 = LB.supply.getStats().reveals;
      o.fire = F.fire(); const s1 = F.getState(); o.s1 = { active: s1.active, lights: s1.lights, ys: s1.ys };
      o.revealAdded = LB.supply.getStats().reveals - rev0; o.sceneLights0 = lightsInScene();
      F._step(5); const s2 = F.getState(); o.y5 = s2.ys[0]; o.lit = s2.lit;
      F._step(27); o.after32 = F.getState().active; o.litAfter = F.getState().lit;
      eco.grant(me, 'ammo', 20); const a0 = eco.getStock(me).ammo; o.spend = eco.spend('flare'); o.ammoPaid = a0 - eco.getStock(me).ammo; o.afterSpend = F.getState().active;
      for (let i = 0; i < 20; i++) F.fire(); const sc = F.getState(); o.capped = { active: sc.active, cap: sc.cap, capped: sc.stats.capped };
      o.sceneLights1 = lightsInScene();
      F._step(35); o.cleared = F.getState().active;
      LB.v12extras.setTimeLock(0.02); o.night = F.getState().night; F._step(45); o.auto = F.getState().stats.autoFired; o.autoActive = F.getState().active; o.nightLit = F.getState().lit;
      // screenshot setup: one fresh flare over the camera focus at night
      F._step(31); F.fire(); F._step(6);
      return o;
    }, name === 'off');
    await p.waitForTimeout(2500);
    await p.screenshot({ path: OUT + '/flares-' + name + '.png' });
    r.errs = errs; out[name] = r;
    const Fl = (c, m) => { if (!c) fails.push(name + ': ' + m); };
    Fl(errs.length === 0, 'page errors ' + errs.join(' | '));
    if (name === 'off') { Fl(!r.enabled && !r.btn && !r.action, 'off but enabled / button / action'); }
    else {
      Fl(r.enabled && r.btn && r.action, 'not enabled / no economy button');
      Fl(r.fire === true && r.s1.active === 1 && r.s1.lights === wantLights && r.sceneLights0 === wantLights, 'fire / light pool ' + JSON.stringify(r.s1) + ' scene ' + r.sceneLights0);
      Fl(r.revealAdded === 1, 'no fog-of-war reveal');
      Fl(r.y5 < r.s1.ys[0] - 5, 'flare not descending');
      Fl(wantLights ? r.lit === 1 : r.lit === 0, 'lit count ' + r.lit);
      Fl(r.after32 === 0 && r.litAfter === 0, 'flare did not burn out');
      Fl(r.spend === true && r.ammoPaid === 3 && r.afterSpend === 1, 'economy action');
      Fl(r.capped.active <= r.capped.cap && r.capped.capped > 0, 'cap');
      Fl(r.sceneLights1 === wantLights, 'light count changed');
      Fl(r.cleared === 0, 'not cleared');
      Fl(!r.day && r.night && r.auto >= 2 && (wantLights ? r.nightLit >= 1 : true), 'night auto illum ' + r.auto);
    }
    await ctx.close();
  }
  console.log(JSON.stringify(out));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
