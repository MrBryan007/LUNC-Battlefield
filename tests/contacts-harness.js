// CONTACT REPORT probe (v12.0.83): Intel-sheet CONTACTS card, lost-contact radio and Intel dock badge on top of the
// v12.0.82 fog-of-war contact memory. Fog on → in-sight chips; a seen enemy lost in fog → LAST KNOWN row (grid, heading,
// age), a SIMULATED "Lost contact" radio call (throttled), badge count; tap row → camera flies + tactical-map ping;
// Spectator → card says fog is off and badge hides; hostile-looking names are escaped; ?contacts=0 = off.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots/2026-12-16';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false], ['phone', 'LOW', '?play=1', true], ['off', 'MEDIUM', '?play=1&contacts=0', false]];
  const ONLY = (process.env.RUNS || '').split(',').filter(Boolean);
  for (const [name, tier, qs, mob] of runs) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    await ctx.addInitScript(q => { try { localStorage.setItem('luncBattle.graphicsQuality', q); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|\[contacts\]|\[fow/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.LUNCBattle && LUNCBattle.fow && LUNCBattle.fow.isEnabled && LUNCBattle.fow.isEnabled() && LUNCBattle.dock && LUNCBattle.squads, null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(5000);
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Fl = (c, m) => { if (!c) fails.push(name + ': ' + m); };
    let r = await ev(() => {
      const LB = LUNCBattle, o = { build: LB.config.BUILD_META && LB.config.BUILD_META.version, en: !!(LB.contacts && LB.contacts.isEnabled()), card: !!document.getElementById('contactsCard'), badge: !!document.querySelector('[data-dock="intel"] .ct-badge') };
      if (!o.en) return o;
      LB.v12extras.setSpectator(true); LB.contacts._render(); o.offText = (document.querySelector('#contactsCard .ct-sight') || {}).textContent || '';
      LB.v12extras.setSpectator(false); LB.fow._compute();
      const me = LB.commander.getState().profile.side === 'bull' ? -1 : 1;
      window.__fake = []; const real = LB.squads.list; LB.squads.list = function () { return real.call(LB.squads).concat(window.__fake); };
      const B = LB.theaters.bounds, vis = [], inv = [];
      for (let z = B.minZ + 6; z < B.maxZ - 6; z += 8) for (let x = B.minX + 6; x < B.maxX - 6; x += 8) { if (LB.fow.visible(x, z)) { if (LB.fow.visible(x + 3, z)) vis.push([x, z]); } else inv.push([x, z]); }
      const near = (a, P) => a.slice().sort((u, v) => Math.hypot(u[0] - P[0], u[1] - P[1]) - Math.hypot(v[0] - P[0], v[1] - P[1]));
      const V = near(vis, [me * 205, -55]), I = near(inv, [-me * 240, -100])[0];
      const sq = (n, x, z) => ({ side: -me, name: n, x: x, z: z, dead: false, alive: 4, n: 4, mode: 'hold' });
      // 1) in sight
      window.__fake = [sq('A<img src=x onerror=window.__pwn=1>', V[0][0], V[0][1]), sq('B', V[1][0], V[1][1])]; LB.fow._compute();
      o.sighted = LB.fow.sighted().filter(c => c.k === 'squad').length; LB.dock.open('intel'); LB.contacts._render();
      o.chip = (document.querySelector('#contactsCard .ct-sight') || {}).textContent || '';
      // 2) lose them, moving north-east → ghosts + radio + badge
      window.__fake = window.__fake.map(s => Object.assign({}, s, { x: s.x + 3, z: s.z - 3 })); LB.fow._compute();
      window.__fake = window.__fake.map(s => Object.assign({}, s, { x: I[0], z: I[1] })); LB.fow._compute();
      LB.contacts._reset(); window.__said = []; const s0 = LB.voice && LB.voice.say; if (s0) LB.voice.say = function (m) { window.__said.push(m); return s0.apply(this, arguments); };
      return o;
    });
    if (name === 'off') {
      Fl(!r.en && !r.card && !r.badge, 'off but card / badge');
    } else {
      Fl(r.en && r.card && r.badge, 'not enabled / no card / no badge ' + JSON.stringify(r));
      Fl(/Fog of war is off/.test(r.offText), 'spectator text ' + r.offText);
      Fl(r.sighted >= 2 && /IN SIGHT/.test(r.chip) && /Infantry squad/.test(r.chip), 'in sight ' + r.sighted + ' ' + r.chip);
      await p.waitForFunction(() => LUNCBattle.contacts.getState().calls >= 1 && LUNCBattle.contacts.getState().badge >= 2, null, { timeout: 15000 }).catch(() => {});
      r = Object.assign(r, await ev(() => {
        const LB = LUNCBattle, s = LB.contacts.getState(); LB.contacts._render();
        const rows = [...document.querySelectorAll('#contactsCard .ct-row')], said = window.__said.filter(m => /Lost contact/.test(m.text));
        const o = { st: s, rows: rows.length, rowText: rows[0] ? rows[0].textContent : '', said: said.map(m => m.text), tag: said[0] && said[0].tag, badgeTxt: document.querySelector('[data-dock="intel"] .ct-badge').textContent, badgeHidden: document.querySelector('[data-dock="intel"] .ct-badge').hidden, pwn: !!window.__pwn, imgs: document.querySelectorAll('#contactsCard img').length };
        const cam0 = LB.engine.controls.target.clone(); if (rows[0]) rows[0].click(); o.flights = LB.contacts.getState().flights; o.cx = +rows[0].getAttribute('data-cx'); o.cz = +rows[0].getAttribute('data-cz'); window.__cam0 = [cam0.x, cam0.z];
        return o;
      }));
      await p.waitForTimeout(2500);
      r.camMoved = await ev(() => { const t = LUNCBattle.engine.controls.target, c0 = window.__cam0; return Math.hypot(t.x - c0[0], t.z - c0[1]); });
      await p.screenshot({ path: OUT + '/contacts-' + name + '.png' });
      r.spec = await ev(async () => { LUNCBattle.v12extras.setSpectator(true); await new Promise(res => setTimeout(res, 2500)); return { badgeHidden: document.querySelector('[data-dock="intel"] .ct-badge').hidden, off: document.getElementById('contactsCard').classList.contains('off') }; });
      Fl(r.rows >= 2 && /grid/.test(r.rowText) && /heading northeast/.test(r.rowText) && /Fly/.test(r.rowText), 'rows ' + r.rows + ' ' + r.rowText);
      Fl(r.said.length === 1 && /grid .+ last heading northeast/.test(r.said[0]) && r.tag === 'SIMULATED' && r.st.throttled >= 1, 'radio (one call, the other throttled) ' + JSON.stringify(r.said) + ' thr ' + r.st.throttled);
      Fl(!r.badgeHidden && +r.badgeTxt >= 2, 'badge ' + r.badgeTxt);
      Fl(!r.pwn && r.imgs === 0, 'escape');
      Fl(r.flights === 1 && r.camMoved > 1, 'fly-to ' + r.flights + ' moved ' + r.camMoved);
      Fl(r.spec.badgeHidden && r.spec.off, 'spectator badge / card ' + JSON.stringify(r.spec));
    }
    r.errs = errs; out[name] = r;
    Fl(errs.length === 0, 'page errors ' + errs.join(' | '));
    await ctx.close();
  }
  console.log(JSON.stringify(out));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
