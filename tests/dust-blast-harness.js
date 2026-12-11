// DUST BLAST probe (v12.0.75): shell / bomb impacts on dry ground raise a dust ring + billow, bombs more than shells,
// none in rain, none at sea, per-frame budget respected; ?dust=0 = none.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots/2026-12-01';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  for (const [name, tier, qs, mob] of [['med', 'MEDIUM', '?play=1', false], ['off', 'MEDIUM', '?play=1&dust=0', false], ['high', 'HIGH', '?play=1', false], ['phone', 'LOW', '?play=1', true]]) {
    const ctx = await b.newContext(mob ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|Program Info Log|dust-trails/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await ctx.addInitScript(() => { window.__frames = (n, ms) => new Promise(res => { let k = 0; const t0 = performance.now(), stop = t0 + 90000; const f = () => { k++; const now = performance.now(); if ((k >= n && now - t0 >= (ms || 0)) || now > stop) res(k); else requestAnimationFrame(f); }; requestAnimationFrame(f); }); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(14000);
    const r = { name }; r.on = await p.evaluate(() => !!(LUNCBattle.dustTrails && LUNCBattle.dustTrails.isEnabled()));
    if (r.on) {
      const shoot = async (x, z, power, kind) => p.evaluate(async ([x, z, power, kind]) => {
        const LB = LUNCBattle, e = LB.engine, D = LB.dustTrails; if (e.controls && e.controls.target) e.controls.target.set(x, 0, z);
        await __frames(3); const s0 = D.getState(); LB.engine.effects.explosion(x, z, { power, kind });
        const s1 = D.getState(), ps = D._particles();
        return { puffs: s1.blastPuffs - s0.blastPuffs, blasts: s1.blasts - s0.blasts, aboveGround: ps.every(q => q.y >= e.terrainHeight(q.x, q.z) + q.s * 0.3 - 0.05) };
      }, [x, z, power, kind]);
      await p.evaluate(() => { const LB = LUNCBattle; LB.v12extras.setWeather('clear'); LB.v12extras.setTimeLock(0.5); if (LB.rainMud && LB.rainMud._set) LB.rainMud._set(0, 0, 1, 0); });
      await p.waitForTimeout(1500);
      r.shell = await shoot(-30, -12, 1, 'blast'); r.bomb = await shoot(-30, -12, 1, 'bomb');
      r.sea = await shoot(-30, 80, 1, 'blast'); r.burn = await shoot(-30, -12, 1, 'burn');
      await p.screenshot({ path: OUT + '/dustblast-' + name + '.png' });
      await p.evaluate(() => { LUNCBattle.v12extras.setWeather('rain'); if (LUNCBattle.rainMud && LUNCBattle.rainMud._set) LUNCBattle.rainMud._set(1, 0.6, 0, 0.5); });
      await p.waitForTimeout(1500); r.rain = await shoot(-30, -12, 1, 'blast');
      await p.evaluate(() => { LUNCBattle.v12extras.setWeather('clear'); if (LUNCBattle.rainMud && LUNCBattle.rainMud._set) LUNCBattle.rainMud._set(0, 0, 1, 0); });
      await p.waitForTimeout(1500);
      r.cap = await p.evaluate(async () => { const D = LUNCBattle.dustTrails; await __frames(2); const s0 = D.getState().blasts; for (let i = 0; i < 30; i++) LUNCBattle.engine.effects.explosion(-30, -12, { power: 1, kind: 'blast' }); const s = D.getState(); return { blasts: s.blasts - s0, alive: s.alive, cap: s.cap }; });
    } else r.off = await p.evaluate(() => { try { LUNCBattle.engine.effects.explosion(-30, -12, { power: 1 }); } catch (e) { return String(e); } return 'ok'; });
    r.build = await p.evaluate(() => LUNCBattle.config.BUILD_META.version); r.errs = errs; out[name] = r; await ctx.close();
  }
  await b.close(); console.log(JSON.stringify(out, null, 1));
  for (const k of ['med', 'high', 'phone']) {
    const R = out[k]; if (!R.on) { fails.push(k + ': off'); continue; }
    if (!(R.shell.puffs > 0)) fails.push(k + ': shell raised no dust'); if (!(R.bomb.puffs > R.shell.puffs)) fails.push(k + ': bomb not bigger than shell');
    if (!R.shell.aboveGround) fails.push(k + ': puffs below ground'); if (R.sea.puffs !== 0) fails.push(k + ': dust at sea'); if (R.burn.puffs !== 0) fails.push(k + ': dust from burn');
    if (R.rain.puffs !== 0) fails.push(k + ': dust in rain'); if (!(R.cap.blasts >= 1 && R.cap.blasts <= (k === 'phone' ? 2 : k === 'med' ? 4 : 6)) || R.cap.alive > R.cap.cap) fails.push(k + ': budget/cap ' + JSON.stringify(R.cap));
  }
  if (out.off.on || out.off.off !== 'ok') fails.push('off: ?dust=0 broken ' + JSON.stringify(out.off));
  for (const k in out) if (out[k].errs.length) fails.push(k + ': errors ' + out[k].errs.join(' | '));
  console.log(fails.length ? 'DUST BLAST PROBE FAIL ' + fails.join('; ') : 'DUST BLAST PROBE PASS'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
