// CONTACT SHADOWS probe (v12.0.72): sun-angle ground shadows under the armies on LOW / MEDIUM (AO patch on HIGH),
// stretched away from the sun and faded at night / in fog; ?cshadow=0 = v12.0.71 (no contact shadows).
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots/2026-11-28';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  for (const [name, tier, qs, mob] of [['med', 'MEDIUM', '?play=1', false], ['off', 'MEDIUM', '?play=1&cshadow=0', false], ['high', 'HIGH', '?play=1', false], ['phone', 'LOW', '?play=1', true]]) {
    const ctx = await b.newContext(mob ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|Program Info Log|contact-shadows/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(14000);
    const CS = () => (LUNCBattle.contactShadows ? LUNCBattle.contactShadows.getState() : null);
    const at = async k => {   // lock the time of day, then wait until the shadow layer has picked up the new sun (slow swiftshader frames)
      await p.evaluate(k => { LUNCBattle.v12extras.setTimeLock(k); }, k);
      for (let i = 0; i < 40; i++) {
        await p.waitForTimeout(500);
        const ok = await p.evaluate(k => { const c = LUNCBattle.contactShadows, s = LUNCBattle.skyLight && LUNCBattle.skyLight.getState(); if (!s || Math.abs(s.k - k) > 0.002) return false; if (!c || !c.isEnabled()) return true; const st = c.getState(); return st.skyK != null && Math.abs(st.skyK - k) < 0.002 && Math.abs(st.sunElevDeg - s.elev) < 0.3; }, k);
        if (ok) break;
      }
      await p.waitForTimeout(800); return p.evaluate(CS);
    };
    const r = { noon: await at(0.5), morning: await at(0.12), evening: await at(0.88), night: await at(0.02) };
    await p.evaluate(() => LUNCBattle.v12extras.setWeather('fog')); await p.waitForTimeout(1500); r.fog = await p.evaluate(CS);
    await p.evaluate(() => LUNCBattle.v12extras.setWeather('clear'));
    r.morning2 = await at(0.3);
    r.align = await p.evaluate(() => {
      const LB = LUNCBattle, m = LB.contactShadows && LB.contactShadows._mesh && LB.contactShadows._mesh(); if (!m || !m.count) return null;
      const E = LB.engine, T = E.THREE, M = new T.Matrix4(), pos = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), up = new T.Vector3(), n = new T.Vector3();
      let worst = 0, dy = 0, c = 0;
      for (let i = 0; i < m.count; i += Math.max(1, (m.count / 60) | 0)) {
        m.getMatrixAt(i, M); M.decompose(pos, q, s);
        const d = 0.8, hx = (E.terrainHeight(pos.x + d, pos.z) - E.terrainHeight(pos.x - d, pos.z)) / (2 * d), hz = (E.terrainHeight(pos.x, pos.z + d) - E.terrainHeight(pos.x, pos.z - d)) / (2 * d);
        n.set(-hx, 1, -hz).normalize(); up.set(0, 1, 0).applyQuaternion(q);
        worst = Math.max(worst, Math.acos(Math.min(1, up.dot(n))) * 57.3); dy = Math.max(dy, Math.abs(pos.y - E.terrainHeight(pos.x, pos.z) - 0.05)); c++;
      }
      return { worst: +worst.toFixed(2), dy: +dy.toFixed(3), c, name: m.name, inScene: !!E.scene.getObjectByName('contactShadows') };
    });
    r.build = await p.evaluate(() => LUNCBattle.config.BUILD_META.version);
    r.errs = errs; out[name] = r;
    if (name === 'med' || name === 'off' || name === 'phone') {
      await p.evaluate(() => { const E = LUNCBattle.engine, c = E.camera.position, t = E.controls && E.controls.target; if (t) { c.set(t.x + 18, t.y + 22, t.z + 30); E.camera.lookAt(t); } });
      await p.waitForTimeout(2000); await p.screenshot({ path: OUT + '/cshadow-' + name + '.png', timeout: 120000 });
    }
    await ctx.close();
  }
  const m = out.med, off = out.off, hi = out.high, ph = out.phone;
  if (!m.noon || !m.noon.enabled || m.noon.mode !== 'sun' || m.noon.drawn < 50 || m.noon.ground < 50) fails.push('med: shadows missing ' + JSON.stringify(m.noon));
  if (!(m.morning.stretch > m.noon.stretch + 0.3 && m.evening.stretch > m.noon.stretch + 0.3)) fails.push('med: low sun should stretch shadows ' + [m.noon.stretch, m.morning.stretch, m.evening.stretch]);
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a.offX * b.offX + a.offZ * b.offZ) / (Math.hypot(a.offX, a.offZ) * Math.hypot(b.offX, b.offZ) || 1)))) * 57.3;
  if (!(ang(m.morning, m.evening) > 40)) fails.push('med: morning/evening shadows should swing with the sun ' + JSON.stringify([m.morning.offX, m.morning.offZ, m.evening.offX, m.evening.offZ]));
  if (!(m.night.strength < m.noon.strength * 0.5 && m.night.stretch < 0.05)) fails.push('med: night should fade shadows ' + JSON.stringify([m.night.strength, m.night.stretch]));
  if (!(m.fog.strength < m.noon.strength * 0.6)) fails.push('med: fog should soften shadows ' + m.fog.strength);
  if (!m.align || m.align.worst > 6 || m.align.dy > 0.02) fails.push('med: shadows not on the terrain ' + JSON.stringify(m.align));
  if (!off.noon || off.noon.enabled || off.align) fails.push('off: expected no contact shadows ' + JSON.stringify(off.noon));
  if (!hi.noon || hi.noon.mode !== 'ao' || hi.noon.drawn < 50) fails.push('high: expected AO contact patches ' + JSON.stringify(hi.noon));
  if (!ph.noon || ph.noon.tier !== 'LOW' || ph.noon.mode !== 'sun' || ph.noon.drawn < 20) fails.push('phone: shadows missing ' + JSON.stringify(ph.noon));
  for (const k of ['med', 'off', 'high', 'phone']) if (out[k].errs.length) fails.push(k + ' errors ' + JSON.stringify(out[k].errs));
  console.log(JSON.stringify(out, null, 1));
  console.log(fails.length ? 'CONTACT SHADOWS PROBE FAIL ' + fails.join('; ') : 'CONTACT SHADOWS PROBE PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})();
