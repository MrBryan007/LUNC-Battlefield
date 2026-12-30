// NPC Upgrade Slice (v12.0.88 — npc2body + npc2anim) verification harness
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const PORT = process.env.PORT || '8798';

async function probe(browser, label, qs, tier, mobile) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    userAgent: mobile ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined,
    isMobile: !!mobile, hasTouch: !!mobile
  });
  await ctx.addInitScript((t) => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:' + PORT + '/?play=1' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(4500);
  // Move camera to street level so near soldiers are within promotion radius
  if (!mobile) {
    await page.evaluate(() => {
      var E = window.LUNCBattle && window.LUNCBattle.engine;
      if (E && E.camera) {
        var y = (window.LUNCBattle.groundY ? window.LUNCBattle.groundY(-20, 0) : 0) + 2.1;
        E.camera.position.set(-20, y, 2.2);
        if (E.controls && E.controls.target) { E.controls.target.set(8, y - 0.3, 0); E.controls.update(); }
      }
    });
    await page.waitForTimeout(1200);
  }
  const info = await page.evaluate(() => {
    const LB = window.LUNCBattle || {};
    return LB.npc2 && LB.npc2.getState ? LB.npc2.getState() : null;
  });
  await ctx.close();
  return { label, errs, info };
}

(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
  });
  let failed = 0;
  function check(name, cond, detail) {
    console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (detail ? ' (' + detail + ')' : ''));
    if (!cond) failed++;
  }
  const hi = await probe(b, 'HIGH', '', 'HIGH', false);
  check('HIGH 0 pageErrors', hi.errs.length === 0, hi.errs.join('; '));
  check('HIGH npc2body created realistic soldiers', hi.info && hi.info.bodyOn && hi.info.created > 20, JSON.stringify(hi.info));
  check('HIGH detailed-rig budget set to 96', hi.info && hi.info.budget === 96, 'budget=' + (hi.info && hi.info.budget) + ' promoted=' + (hi.info && hi.info.promoted));
  check('HIGH npc2anim ticking soldiers', hi.info && hi.info.animOn && hi.info.animTicked > 0, 'ticked=' + (hi.info && hi.info.animTicked));

  const off = await probe(b, 'HIGH ?npc2=0', 'npc2=0', 'HIGH', false);
  check('?npc2=0 0 pageErrors', off.errs.length === 0, off.errs.join('; '));
  check('?npc2=0 disables npc2body & npc2anim', off.info && !off.info.enabled && off.info.created === 0);

  const mob = await probe(b, 'iPhone 390x844', '', 'LOW', true);
  check('iPhone 390x844 0 pageErrors', mob.errs.length === 0, mob.errs.join('; '));

  await b.close();
  process.exit(failed ? 1 : 0);
})();
