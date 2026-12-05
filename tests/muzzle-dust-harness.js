// MUZZLE BLAST probe (v12.0.76): an MBT gun on dry ground throws dust ahead of the muzzle, a howitzer more (plus a
// ground-slap ring), a rocket launcher a backblast behind; nothing for tracers, aircraft-height launches, at sea or in
// rain; per-frame budget respected; ?muzzledust=0 and ?dust=0 = none.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-live-shots/2026-12-02';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false], ['high', 'HIGH', '?play=1', false], ['phone', 'LOW', '?play=1', true], ['flagoff', 'MEDIUM', '?play=1&muzzledust=0', false], ['dustoff', 'MEDIUM', '?play=1&dust=0', false]];
  for (const [name, tier, qs, mob] of runs) {
    const ctx = await b.newContext(mob ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
    await ctx.addInitScript(() => { window.__frames = (n) => new Promise(res => { let k = 0; const stop = performance.now() + 60000; const f = () => { k++; if (k >= n || performance.now() > stop) res(k); else requestAnimationFrame(f); }; requestAnimationFrame(f); }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|Program Info Log|dust-trails/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(14000);
    const r = { name };
    await p.evaluate(() => { const LB = LUNCBattle; LB.v12extras.setWeather('clear'); LB.v12extras.setTimeLock(0.5); if (LB.rainMud && LB.rainMud._set) LB.rainMud._set(0, 0, 1, 0); });
    await p.waitForTimeout(1500);
    const fire = (x, z, tx, tz, kind, up) => p.evaluate(async ([x, z, tx, tz, kind, up]) => {
      const LB = LUNCBattle, e = LB.engine, D = LB.dustTrails; if (e.controls && e.controls.target) e.controls.target.set(x, 0, z);
      await __frames(3); if (!D) return { puffs: 0, fwd: 0, below: false };
      const s0 = D.getState(), n0 = s0.alive;
      e.effects.fireWeapon({ from: { x, y: e.terrainHeight(x, z) + (up || 1.1), z }, to: { x: tx, z: tz }, kind, power: 1 });
      const s1 = D.getState(), ps = D._particles().slice(n0);
      const L = Math.hypot(tx - x, tz - z) || 1, dx = (tx - x) / L, dz = (tz - z) / L;
      let fwd = 0; ps.forEach(q => { fwd += (q.x - x) * dx + (q.z - z) * dz; });
      return { puffs: s1.muzzlePuffs - s0.muzzlePuffs, fwd: ps.length ? +(fwd / ps.length).toFixed(2) : 0,
        aboveGround: ps.every(q => q.y >= e.terrainHeight(q.x, q.z) - 0.05) };
    }, [x, z, tx, tz, kind, up]);
    r.shell = await fire(-30, -12, 20, -12, 'shell');
    r.arty = await fire(-30, -12, 20, -12, 'arty');
    r.rocket = await fire(-30, -12, 20, -12, 'rocket');
    r.tracer = await fire(-30, -12, 20, -12, 'tracer');
    r.air = await fire(-30, -12, 20, -12, 'rocket', 40);
    r.sea = await fire(-30, 80, 20, 80, 'shell');
    if (name === 'med' || name === 'phone') {
      await p.evaluate(async () => { const LB = LUNCBattle, e = LB.engine; e.controls.target.set(-30, 0, -12); for (let i = 0; i < 3; i++) e.effects.fireWeapon({ from: { x: -30 + i * 3, y: e.terrainHeight(-30, -12) + 1.1, z: -12 + i * 2 }, to: { x: 20, z: -12 }, kind: 'arty', power: 1.2 }); await __frames(10); });
      await p.screenshot({ path: OUT + '/muzzle-' + name + '.png' });
    }
    await p.evaluate(() => { LUNCBattle.v12extras.setWeather('rain'); if (LUNCBattle.rainMud && LUNCBattle.rainMud._set) LUNCBattle.rainMud._set(1, 0.6, 0, 0.5); });
    await p.waitForTimeout(1500); r.rain = await fire(-30, -12, 20, -12, 'shell');
    await p.evaluate(() => { LUNCBattle.v12extras.setWeather('clear'); if (LUNCBattle.rainMud && LUNCBattle.rainMud._set) LUNCBattle.rainMud._set(0, 0, 1, 0); });
    await p.waitForTimeout(1500);
    r.cap = await p.evaluate(async () => { const LB = LUNCBattle, e = LB.engine, D = LB.dustTrails; if (!D) return null; await __frames(2); const s0 = D.getState().muzzles; for (let i = 0; i < 30; i++) e.effects.fireWeapon({ from: { x: -30, y: e.terrainHeight(-30, -12) + 1.1, z: -12 }, to: { x: 20, z: -12 }, kind: 'shell' }); const s = D.getState(); return { muzzles: s.muzzles - s0, alive: s.alive, cap: s.cap }; });
    r.build = await p.evaluate(() => LUNCBattle.config.BUILD_META.version); r.errs = errs; out[name] = r; await ctx.close();
  }
  await b.close(); console.log(JSON.stringify(out, null, 1));
  const capMax = { med: 6, high: 8, phone: 4 };
  for (const k of ['med', 'high', 'phone']) {
    const R = out[k];
    if (!(R.shell.puffs > 0)) fails.push(k + ': shell raised no dust');
    if (!(R.shell.fwd > 0.5)) fails.push(k + ': shell dust not ahead of muzzle ' + R.shell.fwd);
    if (!(R.arty.puffs > R.shell.puffs)) fails.push(k + ': howitzer not bigger than shell');
    if (!(R.rocket.puffs > 0 && R.rocket.fwd < -0.3)) fails.push(k + ': rocket backblast not behind ' + JSON.stringify(R.rocket));
    if (!R.shell.aboveGround || !R.arty.aboveGround) fails.push(k + ': puffs below ground');
    for (const z of ['tracer', 'air', 'sea', 'rain']) if (R[z].puffs !== 0) fails.push(k + ': dust from ' + z);
    if (!R.cap || !(R.cap.muzzles >= 1 && R.cap.muzzles <= capMax[k]) || R.cap.alive > R.cap.cap) fails.push(k + ': budget/cap ' + JSON.stringify(R.cap));
    if (R.build !== 'v12.0.77') fails.push(k + ': build ' + R.build);
  }
  for (const k of ['flagoff', 'dustoff']) { const R = out[k]; for (const z of ['shell', 'arty', 'rocket']) if (R[z].puffs !== 0) fails.push(k + ': dust from ' + z); }
  for (const k in out) if (out[k].errs.length) fails.push(k + ': errors ' + out[k].errs.join(' | '));
  console.log(fails.length ? 'MUZZLE DUST PROBE FAIL ' + fails.join('; ') : 'MUZZLE DUST PROBE PASS'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
