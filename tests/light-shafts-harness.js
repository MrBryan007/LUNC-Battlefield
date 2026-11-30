// LIGHT SHAFTS probe (v12.0.73): volumetric cones from flood masts / checkpoint floodlights / HQ searchlights at night,
// hidden by day, stronger in fog and rain, searchlight beams follow the SpotLight sweep; ?shafts=0 = v12.0.72 (none).
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots-2026-11-29';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  for (const [name, tier, qs, mob] of [['med', 'MEDIUM', '?play=1', false], ['off', 'MEDIUM', '?play=1&shafts=0', false], ['high', 'HIGH', '?play=1', false], ['phone', 'LOW', '?play=1', true]]) {
    const ctx = await b.newContext(mob ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|Program Info Log|light-shafts/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(14000);
    const LS = () => (LUNCBattle.lightShafts ? LUNCBattle.lightShafts.getState() : null);
    const at = async (k, wx) => {
      await p.evaluate(([k, wx]) => { LUNCBattle.v12extras.setWeather(wx); LUNCBattle.v12extras.setTimeLock(k); }, [k, wx]);
      for (let i = 0; i < 30; i++) {
        await p.waitForTimeout(500);
        const ok = await p.evaluate(([k, wx]) => { const s = LUNCBattle.skyLight && LUNCBattle.skyLight.getState(); const L = LUNCBattle.lightShafts; if (!s || Math.abs(s.k - k) > 0.002) return false; if (!L || !L.isEnabled()) return true; const st = L.getState(); return st.ready && st.weather === wx && Math.abs(st.night - (s.lightsOn || 0)) < 0.02; }, [k, wx]);
        if (ok) break;
      }
      await p.waitForTimeout(1500); return p.evaluate(LS);
    };
    const r = { noon: await at(0.5, 'clear'), night: await at(0.02, 'clear'), rain: await at(0.02, 'rain'), fog: await at(0.02, 'fog') };
    r.scene = await p.evaluate(() => { const sc = LUNCBattle.engine.scene, f = n => { const o = sc.getObjectByName(n); return o ? { vis: o.visible, count: o.count != null ? o.count : null } : null; };
      return { cones: f('lightShafts-cones'), beams: f('lightShafts-beams'), glare: f('lightShafts-glare'), heads: f('lightShafts-heads') }; });
    // beams must follow the real SpotLight sweep: instance axis (−Y) vs lamp → target direction
    r.track = await p.evaluate(async () => {
      const LB = LUNCBattle, M = LB.lightShafts && LB.lightShafts._meshes(), bm = M && M.beams; if (!bm) return null;
      const T = LB.engine.THREE, m4 = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), s = new T.Vector3(), a = new T.Vector3(), w = new T.Vector3();
      const one = () => { let worst = 0; const L = LB.baseInvasion._searchlights(); for (let i = 0; i < bm.count; i++) { bm.getMatrixAt(i, m4); m4.decompose(pos, q, s); const ax = new T.Vector3(0, -1, 0).applyQuaternion(q); L[i].light.getWorldPosition(a); L[i].light.target.getWorldPosition(w); const d = w.sub(a).normalize(); worst = Math.max(worst, Math.acos(Math.min(1, ax.dot(d))) * 57.3); } return worst; };
      const t0 = one(); const L0 = LB.baseInvasion._searchlights()[0]; const p0 = L0.light.target.position.clone();
      await new Promise(r => setTimeout(r, 2500)); const moved = L0.light.target.position.distanceTo(p0);
      LB.lightShafts.update();   // same-frame sync: the probe reads matrices between frames, the sweep may have stepped since the last draw
      return { worst0: +t0.toFixed(2), worst1: +one().toFixed(2), moved: +moved.toFixed(2) };
    });
    r.build = await p.evaluate(() => LUNCBattle.config.BUILD_META.version);
    r.errs = errs; out[name] = r;
    if (name !== 'off' || true) {
      // night + fog shot over an HQ (flood masts + searchlight)
      await p.evaluate(() => { const LB = LUNCBattle, E = LB.engine, ms = LB.skyLight._masts(), m = ms[ms.length - 1]; const c = E.camera.position, t = E.controls && E.controls.target;
        if (t) { t.set(m.px, m.py + 3, m.pz); c.set(m.px - 30, m.py + 14, m.pz + 34); E.camera.lookAt(t); } });
      await p.waitForTimeout(2500); await p.screenshot({ path: OUT + '/shafts-' + name + '-fog.png', timeout: 120000 });
      await p.evaluate(() => LUNCBattle.v12extras.setWeather('clear')); await p.waitForTimeout(2000); await p.screenshot({ path: OUT + '/shafts-' + name + '-clear.png', timeout: 120000 });
    }
    await ctx.close();
  }
  const m = out.med, off = out.off, hi = out.high, ph = out.phone;
  if (!m.noon || !m.noon.ready || m.noon.visible) fails.push('med: shafts should be hidden by day ' + JSON.stringify(m.noon));
  if (!m.night || !m.night.visible || m.night.cones < 10 || m.night.beams < 2 || !(m.night.scatter > 0.1)) fails.push('med: night shafts missing ' + JSON.stringify(m.night));
  if (!(m.fog.scatter > m.night.scatter * 1.8 && m.rain.scatter > m.night.scatter * 1.3)) fails.push('med: fog / rain should scatter more ' + [m.night.scatter, m.rain.scatter, m.fog.scatter]);
  if (!m.track || m.track.worst0 > 2 || m.track.worst1 > 2) fails.push('med: beams not tracking the searchlights ' + JSON.stringify(m.track));
  if (!m.scene.cones || !m.scene.beams || !m.scene.heads) fails.push('med: meshes missing ' + JSON.stringify(m.scene));
  if (off.night && off.night.enabled || off.scene.cones || off.scene.beams) fails.push('off: expected no shafts ' + JSON.stringify([off.night, off.scene]));
  if (!hi.night || !hi.night.visible || hi.night.beams < 4) fails.push('high: expected 2 searchlights per side ' + JSON.stringify(hi.night));
  if (!ph.night || ph.night.tier !== 'LOW' || !ph.night.visible || ph.night.cones < 10 || ph.night.beams !== 0) fails.push('phone: expected cones without beams ' + JSON.stringify(ph.night));
  for (const k of ['med', 'off', 'high', 'phone']) if (out[k].errs.length) fails.push(k + ' errors ' + JSON.stringify(out[k].errs));
  console.log(JSON.stringify(out, null, 1));
  console.log(fails.length ? 'LIGHT SHAFTS PROBE FAIL ' + fails.join('; ') : 'LIGHT SHAFTS PROBE PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})();
