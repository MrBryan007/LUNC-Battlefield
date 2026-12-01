// DUST TRAILS probe (v12.0.74): dust off moving MBTs / SPGs and rotor downwash on dry ground, none in rain,
// drifts downwind, dims at night, tier caps; ?dust=0 = v12.0.73 (none).
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots/2026-11-30';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  for (const [name, tier, qs, mob] of [['med', 'MEDIUM', '?play=1', false], ['off', 'MEDIUM', '?play=1&dust=0', false], ['high', 'HIGH', '?play=1', false], ['phone', 'LOW', '?play=1', true]]) {
    const ctx = await b.newContext(mob ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|Program Info Log|dust-trails/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await ctx.addInitScript(() => {
      // wait for n rendered frames AND at least ms (SwiftShader HIGH can run well under 1 fps)
      window.__frames = (n, ms) => new Promise(res => { let k = 0; const t0 = performance.now(), stop = t0 + 90000; const f = () => { k++; const now = performance.now(); if ((k >= n && now - t0 >= (ms || 0)) || now > stop) res(k); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      // drive a unit at ~v m/s (frame-time based) for n frames
      window.__drive = (u, v, n) => new Promise(res => { let k = 0, last = performance.now(); const f = () => { const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now; u.position.x += v * dt; if (++k >= n || now - t0 > 60000) res(k); else requestAnimationFrame(f); }; const t0 = performance.now(); requestAnimationFrame(f); });
    });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(14000);
    const r = { name }; const T0 = Date.now(); const lg = s => console.error(name, s, ((Date.now() - T0) / 1000).toFixed(1) + 's');
    r.init = await p.evaluate(() => { const D = LUNCBattle.dustTrails; return D ? { en: D.isEnabled(), st: D.getState(), mesh: !!LUNCBattle.engine.scene.getObjectByName('dustTrails') } : null; });
    if (r.init && r.init.en) {
      // dry noon, steady west wind; fly the camera to an MBT and drive it (nudge its position between frames) so it must raise dust
      r.dry = await p.evaluate(async () => {
        const LB = LUNCBattle, e = LB.engine; LB.v12extras.setWeather('clear'); LB.v12extras.setTimeLock(0.5);
        if (LB.rainMud && LB.rainMud._set) LB.rainMud._set(0, 0, 1, 0); if (LB.wind && LB.wind.force) LB.wind.force(270, 8);
        const A = e.getArmies(), all = A.bulls.concat(A.bears), tank = all.find(u => (u.userData.utype != null ? u.userData.utype : u.userData.type) === 1 && !u.userData.wreckUntil && u.visible);
        if (!tank) return { err: 'no tank' };
        if (e.controls && e.controls.target) e.controls.target.set(tank.position.x, tank.position.y, tank.position.z);
        await __frames(3);
        const s0 = LB.dustTrails.getState().spawned; const steps = await __drive(tank, 5, 14);
        const st = LB.dustTrails.getState(), ps = LB.dustTrails._particles();
        return { spawned: st.spawned - s0, alive: st.alive, cap: st.cap, dryness: st.dryness, light: st.light, steps, aboveGround: ps.every(q => q.y >= e.terrainHeight(q.x, q.z) + q.s * 0.3 - 0.05), wind: st.wind };
      });
      // wind drift: a burst in calm launch moves downwind (wind FROM 270 → blows toward +x)
      lg('r.drift'); r.drift = await p.evaluate(async () => {
        const LB = LUNCBattle, D = LB.dustTrails, x = -20, z = -10; D._burst(x, z, 12, true, 30);
        const pick = () => D._particles(true);
        const a = pick(), mx0 = a.reduce((s, q) => s + q.x, 0) / Math.max(1, a.length);
        await __frames(6, 2500);
        const b2 = pick(), mx1 = b2.reduce((s, q) => s + q.x, 0) / Math.max(1, b2.length);
        return { n0: a.length, n1: b2.length, dx: +(mx1 - mx0).toFixed(2) };
      });
      lg('await'); await p.screenshot({ path: OUT + '/dust-' + name + '-dry.png' });
      // rain: ground soaked → no new dust from the emitters
      lg('r.rain'); r.rain = await p.evaluate(async () => {
        const LB = LUNCBattle; LB.v12extras.setWeather('rain'); if (LB.rainMud && LB.rainMud._set) LB.rainMud._set(1, 0.6, 0, 0.5);
        await __frames(4);
        const A = LB.engine.getArmies(), tank = A.bulls.concat(A.bears).find(u => (u.userData.utype != null ? u.userData.utype : u.userData.type) === 1 && !u.userData.wreckUntil && u.visible);
        const s0 = LB.dustTrails.getState().spawned; await __drive(tank, 5, 12);
        const st = LB.dustTrails.getState(); return { spawned: st.spawned - s0, dryness: st.dryness, weather: st.weather };
      });
      lg('r.night'); r.night = await p.evaluate(async () => { const LB = LUNCBattle; LB.v12extras.setWeather('clear'); LB.v12extras.setTimeLock(0.02); await __frames(6, 1500); return LB.dustTrails.getState().light; });
      lg('r.cap'); r.cap = await p.evaluate(() => { const D = LUNCBattle.dustTrails; for (let i = 0; i < 60; i++) D._burst(0, -10, 30); return { alive: D.getState().alive, cap: D.getState().cap }; });
      await p.evaluate(() => { LUNCBattle.v12extras.setTimeLock(null); if (LUNCBattle.wind && LUNCBattle.wind.force) LUNCBattle.wind.force(null, null); });
    }
    r.build = await p.evaluate(() => LUNCBattle.config.BUILD_META.version);
    r.errs = errs; out[name] = r; await ctx.close();
  }
  await b.close();
  console.log(JSON.stringify(out, null, 1));
  const m = out.med, h = out.high, ph = out.phone, off = out.off;
  for (const [k, R] of [['med', m], ['high', h], ['phone', ph]]) {
    if (!R.init || !R.init.en || !R.init.mesh) { fails.push(k + ': not enabled'); continue; }
    if (!R.dry || !(R.dry.spawned > 0)) fails.push(k + ': moving tank raised no dust ' + JSON.stringify(R.dry));
    if (R.dry && !R.dry.aboveGround) fails.push(k + ': puffs below ground');
    if (!(R.drift && R.drift.dx > 0.5)) fails.push(k + ': dust not drifting downwind ' + JSON.stringify(R.drift));
    if (!R.rain || R.rain.spawned !== 0 || R.rain.dryness !== 0) fails.push(k + ': dust in rain ' + JSON.stringify(R.rain));
    if (!(R.night < 0.4)) fails.push(k + ': not dimmed at night ' + R.night);
    if (!R.cap || R.cap.alive > R.cap.cap) fails.push(k + ': cap exceeded');
  }
  if (ph && ph.cap && ph.cap.cap !== 140) fails.push('phone: expected LOW cap 140, got ' + (ph.cap && ph.cap.cap));
  if (!off || !off.init || off.init.en || off.init.mesh) fails.push('off: ?dust=0 still on');
  for (const k in out) if (out[k].errs.length) fails.push(k + ': errors ' + out[k].errs.join(' | '));
  console.log(fails.length ? 'DUST TRAILS PROBE FAIL ' + fails.join('; ') : 'DUST TRAILS PROBE PASS');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
