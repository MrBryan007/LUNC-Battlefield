// LAST KNOWN probe (v12.0.82): fog-of-war contact memory + in-world last-known markers. Fog on (Spectator off) →
// an enemy you have seen that slips into fog leaves a ghost at its last seen spot (with heading if it was moving);
// a never-seen enemy leaves none; re-sighting clears it; a gone target drops it; ghosts fade with age; pooled markers
// show up to the tier cap (LOW / phone 8 · MEDIUM 16 · HIGH 24) and hide in Spectator / Hide UI clean; ?ghosts=0 = off.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots/2026-12-15';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false, 16], ['high', 'HIGH', '?play=1', false, 24], ['phone', 'LOW', '?play=1', true, 8], ['off', 'MEDIUM', '?play=1&ghosts=0', false, 0]];
  const ONLY = (process.env.RUNS || '').split(',').filter(Boolean);
  for (const [name, tier, qs, mob, cap] of runs) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    await ctx.addInitScript(q => { try { localStorage.setItem('luncBattle.graphicsQuality', q); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|\[fow-ghosts\]|\[fow\]/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.LUNCBattle && LUNCBattle.fow && LUNCBattle.fow.isEnabled && LUNCBattle.fow.isEnabled() && LUNCBattle.squads && LUNCBattle.squads.list, null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(5000);
    const ev = (fn, arg) => p.evaluate(fn, arg);
    // set-up: fog on, fake enemy squads injected through squads.list (the only hook) + helpers
    let r = await ev(() => {
      const LB = LUNCBattle, o = { build: LB.config.BUILD_META && LB.config.BUILD_META.version, rich: !!(LB.fow.isRich && LB.fow.isRich()), ghostsMod: !!(LB.fowGhosts && LB.fowGhosts.isEnabled()) };
      LB.v12extras.setSpectator(false); LB.fow._compute(); o.active = LB.fow.isActive();
      const me = LB.commander.getState().profile.side === 'bull' ? -1 : 1; o.me = me;
      window.__fake = []; const real = LB.squads.list; LB.squads.list = function () { return real.call(LB.squads).concat(window.__fake); };
      const B = LB.theaters.bounds, vis = [], inv = []; let fx = 0; try { fx = LB.engine.getFrontlineX(); } catch (_) {}
      for (let z = B.minZ + 6; z < B.maxZ - 6; z += 8) for (let x = B.minX + 6; x < B.maxX - 6; x += 8) {
        if (LB.fow.visible(x, z)) { if (LB.fow.visible(x + 3, z)) vis.push([x, z]); } else inv.push([x, z]);
      }
      const near = (a, P) => a.slice().sort((u, v) => Math.hypot(u[0] - P[0], u[1] - P[1]) - Math.hypot(v[0] - P[0], v[1] - P[1]));
      // logic checks use stable cells (own HQ radar / far enemy rear); the screenshot uses cells near the front
      window.__vis = near(vis, [me * 205, -55]); window.__inv = near(inv, [-me * 240, -100]); window.__visF = near(vis, [fx, 0]); o.nVis = vis.length; o.nInv = inv.length;
      window.__sq = (name, x, z) => ({ side: -me, name: name, x: x, z: z, dead: false, alive: 4, n: 4, mode: 'hold' });
      return o;
    });
    const Fl = (c, m) => { if (!c) fails.push(name + ': ' + m); };
    if (name === 'off') {
      Fl(!r.rich && !r.ghostsMod, 'off but rich / markers module enabled');
      await p.screenshot({ path: OUT + '/ghosts-off.png' });
    } else {
      Fl(r.rich && r.active && r.nVis > 0 && r.nInv > 0, 'setup ' + JSON.stringify(r));
      r = Object.assign(r, await ev(() => {
        const LB = LUNCBattle, F = LB.fow, V = window.__vis[0], I = window.__inv[0], o = {}, mine = () => F.ghosts().filter(g => g.id && g.id.indexOf('TEST') >= 0);
        window.__fake = [window.__sq('TEST', V[0], V[1])]; F._compute(); o.seenG = mine().length;
        window.__fake = [window.__sq('TEST', V[0] + 3, V[1])]; F._compute();
        window.__fake = [window.__sq('TEST', I[0], I[1])]; F._compute(); const g = mine(); o.ghost = g[0] || null; o.nG = g.length;
        o.atLastSeen = !!(g[0] && Math.abs(g[0].x - (V[0] + 3)) < 0.01 && Math.abs(g[0].z - V[1]) < 0.01);
        o.hd0 = g[0] && g[0].hd != null ? Math.abs(Math.atan2(Math.sin(g[0].hd), Math.cos(g[0].hd))) < 0.05 : false;
        window.__fake = [window.__sq('TEST', V[0], V[1])]; F._compute(); o.reSeen = mine().length;
        window.__fake = [window.__sq('TEST', I[0], I[1])]; F._compute(); o.again = mine().length;
        window.__fake = []; F._compute(); o.gone = mine().length;
        window.__fake = [window.__sq('TESTNEVER', I[0], I[1])]; F._compute(); o.never = mine().length;
        o.ttl = F.TTL; o.stats = F.getStats();
        return o;
      }));
      Fl(r.seenG === 0 && r.nG === 1 && r.atLastSeen, 'ghost at last seen spot ' + JSON.stringify(r.ghost));
      Fl(r.ghost && r.ghost.k === 'squad' && r.hd0, 'kind / heading ' + JSON.stringify(r.ghost));
      Fl(r.reSeen === 0 && r.again === 1 && r.gone === 0 && r.never === 0, 'resight / gone / never-seen ' + [r.reSeen, r.again, r.gone, r.never]);
      Fl(r.ttl && r.ttl.jet === 25000 && r.ttl.fort === 120000 && r.ttl.squad === 45000, 'ttl');
      // fade + markers, then cap with 30 contacts lost
      r = Object.assign(r, await ev(() => {
        const F = LUNCBattle.fow, V = window.__vis, I = window.__inv[0];
        window.__fake = []; for (let i = 0; i < 30; i++) { const v = V[i % V.length]; window.__fake.push(window.__sq('TEST' + i, v[0], v[1])); }
        F._compute(); window.__fake = window.__fake.map(s => Object.assign({}, s, { x: I[0], z: I[1] })); F._compute();
        return { many: F.ghosts().filter(g => g.id.indexOf('TEST') >= 0).length };
      }));
      await p.waitForTimeout(2500);
      r = Object.assign(r, await ev(() => {
        const LB = LUNCBattle, s = LB.fowGhosts.getState(), g = LB.fow.ghosts(); let spr = 0, ring = 0, root = null;
        LB.engine.scene.traverse(x => { if (x.name === 'v12082-fow-ghosts') root = x; });
        if (root) root.children.forEach(c => { if (c.visible && c.isSprite && c.material.opacity > 0) spr++; if (c.visible && c.isMesh && c.material.opacity > 0) ring++; });
        const o = { st: s, spr: spr, ring: ring, minA: Math.min.apply(null, g.map(x => x.a)), maxAge: Math.max.apply(null, g.map(x => x.age)) };
        document.body.setAttribute('data-ui', 'clean'); return o;
      }));
      await p.waitForFunction(() => !LUNCBattle.fowGhosts.getState().visible, null, { timeout: 8000 }).catch(() => {});
      r.clean = await ev(() => LUNCBattle.fowGhosts.getState().visible);
      await ev(() => { document.body.removeAttribute('data-ui'); LUNCBattle.v12extras.setSpectator(true); });
      await p.waitForFunction(() => !LUNCBattle.fowGhosts.getState().visible, null, { timeout: 8000 }).catch(() => {});
      r.spec = await ev(() => LUNCBattle.fowGhosts.getState().visible);
      Fl(r.many === 30 && r.st.ready && r.st.pool === 24 && r.st.cap === cap && r.st.shown === cap && r.spr === cap && r.ring === cap, 'cap / pool ' + JSON.stringify(r.st) + ' spr ' + r.spr + ' ring ' + r.ring);
      Fl(r.minA < 1 && r.maxAge >= 2, 'no age fade ' + r.minA + ' ' + r.maxAge);
      Fl(r.clean === false && r.spec === false, 'hide in clean UI / spectator ' + r.clean + ' ' + r.spec);
      // screenshot: fog on, 5 ghosts near the camera focus
      await ev(() => {
        const LB = LUNCBattle, F = LB.fow, V = window.__visF, I = window.__inv[0]; LB.v12extras.setSpectator(false);
        window.__fake = []; F._compute();
        const kinds = 6; window.__fake = []; for (let i = 0; i < kinds; i++) { const v = V[i * 3 % V.length]; window.__fake.push(window.__sq('SHOT' + i, v[0], v[1])); }
        F._compute(); window.__fake = window.__fake.map((s, i) => Object.assign({}, s, { x: s.x + 2 + i, z: s.z })); F._compute();
        window.__fake = window.__fake.map(s => Object.assign({}, s, { x: I[0], z: I[1] })); F._compute();
        const g = F.ghosts()[0]; if (g && LB.engine.controls) { LB.engine.controls.target.set(g.x, 0, g.z); LB.engine.camera.position.set(g.x - 30, 34, g.z + 46); LB.engine.controls.update && LB.engine.controls.update(); }
      });
      await p.waitForTimeout(2500);
      await p.screenshot({ path: OUT + '/ghosts-' + name + '.png' });
    }
    r.errs = errs; out[name] = r;
    Fl(errs.length === 0, 'page errors ' + errs.join(' | '));
    await ctx.close();
  }
  console.log(JSON.stringify(out));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
