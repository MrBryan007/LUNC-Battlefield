// AMMO RUN probe (v12.0.84): an AMMO supply crate captured by either side pulls that side's next reinforcement wave
// forward by 40 % of the time left (never below 3 s); the result line and radio say when the next wave comes; your side
// keeps the 30 % cooldown cut; fuel crates don't touch waves; ?ammorun=0 = old behaviour.
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/index.html';
const OUT = process.env.OUT || '/workspace/lunc-shots/2026-12-17';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const fails = [], out = {};
  const runs = [['med', 'MEDIUM', '?play=1', false], ['phone', 'LOW', '?play=1', true], ['off', 'MEDIUM', '?play=1&ammorun=0', false]];
  for (const [name, tier, qs, mob] of runs) {
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    await ctx.addInitScript(q => { try { localStorage.setItem('luncBattle.graphicsQuality', q); } catch (_) {} }, tier);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|\[supply\]|\[lines\]/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
    await p.goto(BASE + qs, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.LUNCBattle && LUNCBattle.supply && LUNCBattle.supply.isEnabled() && LUNCBattle.lines && LUNCBattle.lines.isEnabled(), null, { timeout: 120000 }).catch(() => {});
    await p.waitForTimeout(4000);
    const r = await p.evaluate(async () => {
      const LB = LUNCBattle, o = { build: LB.config.BUILD_META.version, api: typeof LB.lines.hastenWave === 'function' };
      const me = LB.commander.getState().profile.side === 'bull' ? -1 : 1, foe = -me;
      const sleep = ms => new Promise(res => setTimeout(res, ms));
      // capture a crate of `kind` for `side` through the real sim: spawn, fast-forward until landed, then hold the ring
      async function capture(kind, side) {
        for (let i = 0; i < 40 && LB.supply.getStats().active.length; i++) LB.supply._step(5);   // clear active drops
        let d = null; for (let i = 0; i < 10 && !d; i++) { d = LB.supply.spawn({ kind: kind, x: 0, z: 0 }); if (!d) LB.supply._step(5); }
        if (!d) return { err: 'no drop' };
        for (let i = 0; i < 60 && d.st !== 'landed'; i++) LB.supply._step(1);
        if (d.st !== 'landed') return { err: 'not landed ' + d.st };
        d.squads[-side].forEach(r => { r.x = d.x - side * 60; r.z = d.z + 60; });   // keep the other side out of the ring
        for (let i = 0; i < 200 && d.st === 'landed'; i++) { d.squads[side].forEach(r => { r.x = d.x + (Math.random() - 0.5); r.z = d.z + (Math.random() - 0.5); }); d.squads[-side].forEach(r => { r.x = d.x - side * 60; r.z = d.z + 60; }); LB.supply._step(0.5); }
        return { st: d.st, winner: d.winner };
      }
      const wave = s => LB.lines.getStats().waveT[String(s)];
      // 1) your side captures ammo
      const cds = LB.commander.getState().cds; for (const k in cds) cds[k] = 10;
      const w0 = wave(me), f0 = wave(foe);
      o.me = me; o.mine = await capture('ammo', me); o.mineW0 = w0; o.mineW1 = wave(me); o.foeSame = Math.abs(wave(foe) - f0) < 6;
      o.cd = LB.commander.getState().cds; o.last = LB.supply.getStats().lastResult; o.ammoRuns = LB.supply.getStats().ammoRuns || 0;
      // 2) enemy captures ammo
      const e0 = wave(foe); o.theirs = await capture('ammo', foe); o.theirsW0 = e0; o.theirsW1 = wave(foe); o.last2 = LB.supply.getStats().lastResult;
      // 3) fuel crate: waves untouched
      const u0 = wave(me); o.fuel = await capture('fuel', me); o.fuelW0 = u0; o.fuelW1 = wave(me);
      // 4) floor at 3 s
      if (o.api) { for (let i = 0; i < 6; i++) LB.lines.hastenWave(me, 0.9); o.floor = wave(me); }
      o.note = (document.querySelector('#supplyPanel .th-note') || {}).textContent || '';
      try { LB.dock.open('map'); } catch (_) {}
      await sleep(800);
      return o;
    });
    await p.screenshot({ path: OUT + '/ammorun-' + name + '.png' });
    const Fl = (c, m) => { if (!c) fails.push(name + ': ' + m); };
    Fl(r.api, 'no hastenWave api');
    Fl(r.mine && r.mine.winner === (r.mine.winner) && !r.mine.err, 'capture mine ' + JSON.stringify(r.mine));
    if (name === 'off') {
      Fl(Math.abs(r.mineW1 - r.mineW0) < 3 && !/Next reinforcement/.test(r.last), 'off but wave hastened ' + r.mineW0 + '->' + r.mineW1 + ' ' + r.last);
      Fl(!/40% sooner/.test(r.note), 'off but panel note claims 40% sooner');
    } else {
      const exp = Math.max(Math.min(r.mineW0, 3), r.mineW0 * 0.6);
      Fl(r.mineW0 > 6 && Math.abs(r.mineW1 - exp) < 3, 'my ammo wave ' + r.mineW0 + ' -> ' + r.mineW1 + ' expected ~' + exp.toFixed(1));
      Fl(/Cooldowns cut 30%/.test(r.last) && /Next reinforcement wave in \d+ s/.test(r.last), 'my result ' + r.last);
      const exp2 = Math.max(Math.min(r.theirsW0, 3), r.theirsW0 * 0.6);
      Fl(r.theirsW0 > 6 && Math.abs(r.theirsW1 - exp2) < 3, 'enemy ammo wave ' + r.theirsW0 + ' -> ' + r.theirsW1 + ' expected ~' + exp2.toFixed(1));
      Fl(/Next reinforcement wave in \d+ s/.test(r.last2), 'enemy result ' + r.last2);
      Fl(!/\.(Next|Cooldowns)/.test(r.last) && !/\.(Next|Cooldowns)/.test(r.last2), 'result spacing ' + r.last + ' | ' + r.last2);
      Fl(Math.abs(r.fuelW1 - r.fuelW0) < 3, 'fuel changed wave ' + r.fuelW0 + ' -> ' + r.fuelW1);
      Fl(r.floor >= 2.9 && r.floor <= 3.2, 'floor ' + r.floor);
      Fl(/40% sooner/.test(r.note), 'panel note');
      Fl(r.ammoRuns >= 1, 'ammoRuns ' + r.ammoRuns);
    }
    r.errs = errs; out[name] = r;
    Fl(errs.length === 0, 'page errors ' + errs.join(' | '));
    await ctx.close();
  }
  console.log(JSON.stringify(out));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
