// Dead Exchange Slice 4 — Roaring Street Fires, Pooled Lights, Smoke & Embers (v12.0.91, ?deadfire=0) harness
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const PORT = process.env.PORT || '8798';

async function probe(browser, label, qs, tier, mobile) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    userAgent: mobile ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined,
    isMobile: !!mobile, hasTouch: !!mobile
  });
  await ctx.addInitScript(t => { try { localStorage.setItem('luncBattle.graphicsQuality', t); } catch (_) {} }, tier);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:' + PORT + '/?play=1' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(4500);
  const info = await page.evaluate(() => {
    const LB = window.LUNCBattle || {};
    const df = LB.deadfire && LB.deadfire.getState ? LB.deadfire.getState() : null;
    const sc = LB.engine && LB.engine.scene;
    let groupFound = false;
    if (sc) sc.traverse(o => { if (o.name === 'deadx-fires') groupFound = true; });
    return { df, groupFound };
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
  check('HIGH fires, pooled lights, smoke & embers built', hi.info.groupFound && hi.info.df && hi.info.df.sites >= 5 && hi.info.df.lights === 3 && hi.info.df.smokes >= 40 && hi.info.df.embers >= 100, JSON.stringify(hi.info.df));

  const off = await probe(b, 'HIGH ?deadfire=0', 'deadfire=0', 'HIGH', false);
  check('?deadfire=0 0 pageErrors', off.errs.length === 0, off.errs.join('; '));
  check('?deadfire=0 disables deadx fires', !off.info.groupFound && off.info.df && off.info.df.enabled === false);

  const mob = await probe(b, 'iPhone 390x844', '', 'LOW', true);
  check('iPhone 390x844 0 pageErrors', mob.errs.length === 0, mob.errs.join('; '));
  check('iPhone LOW 0 point lights', mob.info.df && mob.info.df.lights === 0);

  await b.close();
  process.exit(failed ? 1 : 0);
})();
