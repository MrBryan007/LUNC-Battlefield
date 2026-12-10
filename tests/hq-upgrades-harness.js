// HQ UPGRADES probe (v12.0.80): v12.1 War Systems base building. Each HQ has Barracks / Radar mast / Fuel depot tracks,
// 3 levels each, paid from the war economy, built one at a time with a rising scaffold, then new 3D structures behind the HQ.
// Checks: panel, costs paid, build timing, levels, multipliers (respawn / radar / income), max level, enemy AI upgrades,
// meshes placed on the ground behind the HQ, ?hqup=0 = off (no panel, multipliers 1). 0 page errors.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-live-shots/2026-12-10';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false], ['phone', 'LOW', '?play=1', true], ['off', 'MEDIUM', '?play=1&hqup=0', false]];
  const ONLY = (process.env.RUNS || '').split(',').filter(Boolean);
  for (const [name, tier, qs, mob] of runs) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    await ctx.addInitScript(q => { try { localStorage.setItem('luncBattle.graphicsQuality', q); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|\[hq-upgrades\]/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.LUNCBattle && LUNCBattle.economy && LUNCBattle.economy.isEnabled && (LUNCBattle.economy.isEnabled() || /economy=0|hqup=0/.test(location.search)), null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(6000);
    const r = await p.evaluate((off) => {
      const LB = LUNCBattle, H = LB.hqUpgrades, eco = LB.economy, o = { build: LB.config.BUILD_META && LB.config.BUILD_META.version };
      o.enabled = !!(H && H.isEnabled()); o.panel = !!document.getElementById('hqUpPanel');
      if (off) { o.mults = H ? [H.respawnMult(-1), H.radarMult(-1), H.incomeMult(-1)] : null; o.up = H ? H.upgrade('barracks') : null; return o; }
      const me = eco.playerSide(), en = -me;
      o.side = me; o.base = [H.respawnMult(me), H.radarMult(me), H.incomeMult(me)];
      ['fuel', 'ammo', 'intel'].forEach(x => { eco.grant(me, x, 99); });
      const s0 = eco.getStock(me);
      o.upB = H.upgrade('barracks'); o.stBusy = H.status('barracks'); o.stWait = H.status('radar');
      const s1 = eco.getStock(me); o.paid = { fuel: s0.fuel - s1.fuel, ammo: s0.ammo - s1.ammo };
      o.doubleUp = H.upgrade('radar');
      H._step(5); o.lvMid = H.level(me, 'barracks');
      const scaf = (() => { let v = 0; LB.engine.scene.traverse(n => { if (n.material && n.material.wireframe && n.visible && n.parent && /^hqup-/.test(n.parent.name)) v++; }); return v; })(); o.scaffoldVisible = scaf;
      H._step(8); o.lvB1 = H.level(me, 'barracks'); o.respawn1 = H.respawnMult(me);
      o.upR = H.upgrade('radar'); H._step(13); o.radar1 = H.radarMult(me);
      o.upD = H.upgrade('depot'); H._step(13); o.income1 = H.incomeMult(me);
      ['fuel', 'ammo', 'intel'].forEach(x => { eco.grant(me, x, 99); });
      H.upgrade('barracks'); H._step(19); ['fuel', 'ammo', 'intel'].forEach(x => { eco.grant(me, x, 99); }); H.upgrade('barracks'); H._step(25);
      o.lvB3 = H.level(me, 'barracks'); o.respawn3 = H.respawnMult(me); o.stMax = H.status('barracks'); o.upMax = H.upgrade('barracks');
      ['fuel', 'ammo', 'intel'].forEach(x => { eco.grant(en, x, 99); }); H._step(70);
      const st = H.getState(); o.enemyLv = Object.values(st.levels[String(en)]).reduce((a, c) => a + c, 0); o.aiBuilt = st.stats.aiBuilt;
      // meshes: behind (rear of) the player HQ, on the ground
      const root = LB.engine.scene.getObjectByName('v12080-hq-upgrades'); o.yards = root ? root.children.length : 0;
      const hq = me * ((LB.config.layout && LB.config.layout.hqX) || 96); let bad = 0, n = 0;
      root.children.forEach(g => { if (!/^hqup-/.test(g.name)) return; const side = +g.name.split(':')[0].slice(5); const gx = g.position.x, gy = g.position.y; n++;
        const hx = side * ((LB.config.layout && LB.config.layout.hqX) || 96);
        if (!isFinite(gx) || !isFinite(gy) || (gx - hx) * side < 20) bad++; });
      o.yardChecks = { n, bad, hq };
      // panel text
      const btn = document.querySelector('[data-hqup="barracks"]'); o.btnTxt = btn ? btn.textContent.slice(0, 80) : null; o.btnSt = btn && btn.getAttribute('data-st');
      // fly to the player HQ for the screenshot
      try { LB.theaters.flyToPoint(hq + me * 26, 0, 60); } catch (_) {}
      return o;
    }, name === 'off');
    await p.waitForTimeout(3500);
    await p.screenshot({ path: OUT + '/hqup-' + name + '.png' });
    r.errs = errs; out[name] = r;
    const F = (c, m) => { if (!c) fails.push(name + ': ' + m); };
    F(errs.length === 0, 'page errors ' + errs.join(' | '));
    if (name === 'off') { F(!r.enabled && !r.panel, 'off but enabled/panel'); F(!r.mults || r.mults.every(x => x === 1), 'off multipliers not 1'); F(!r.up, 'off upgrade accepted'); }
    else {
      F(r.enabled && r.panel, 'not enabled / no panel');
      F(r.base.every(x => x === 1), 'base multipliers not 1');
      F(r.upB === true && r.stBusy === 'busy' && r.stWait === 'wait' && r.doubleUp === false, 'busy / one-at-a-time');
      F(r.paid.fuel === 6 && r.paid.ammo === 5, 'L1 barracks cost not paid ' + JSON.stringify(r.paid));
      F(r.lvMid === 0 && r.scaffoldVisible >= 1, 'scaffold / mid-build level');
      F(r.lvB1 === 1 && Math.abs(r.respawn1 - 0.85) < 1e-6, 'barracks L1');
      F(r.upR && Math.abs(r.radar1 - 1.15) < 1e-6, 'radar L1');
      F(r.upD && Math.abs(r.income1 - 1.1) < 1e-6, 'depot L1');
      F(r.lvB3 === 3 && Math.abs(r.respawn3 - 0.6) < 1e-6 && r.stMax === 'max' && r.upMax === false, 'barracks L3 / max');
      F(r.enemyLv >= 1 && r.aiBuilt >= 1, 'enemy AI never upgraded');
      F(r.yardChecks.n >= 4 && r.yardChecks.bad === 0, 'yards misplaced ' + JSON.stringify(r.yardChecks));
      F(/L3\/3/.test(r.btnTxt || '') && r.btnSt === 'done', 'panel text ' + r.btnTxt);
    }
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
