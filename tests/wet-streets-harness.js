// Dead Exchange Slice 2 — Wet Streets (v12.0.87) verification harness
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
  const info = await page.evaluate(() => {
    const LB = window.LUNCBattle || {};
    const ws = LB.wetStreets && LB.wetStreets.getState ? LB.wetStreets.getState() : null;
    const sc = LB.engine && LB.engine.scene;
    let aveFound = false;
    if (sc) sc.traverse(o => { if (o.name === 'deadx-wet-avenue') aveFound = true; });
    return { ws, aveFound };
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
  check('HIGH wet avenue & PBR maps built', hi.info.aveFound && hi.info.ws && hi.info.ws.pbrMaps, JSON.stringify(hi.info.ws));
  check('HIGH reflection streaks active', hi.info.ws && hi.info.ws.streaks >= 12, 'streaks=' + (hi.info.ws && hi.info.ws.streaks));
  check('HIGH quarter-res planar reflection active', hi.info.ws && hi.info.ws.planarActive && hi.info.ws.planarSize !== '0x0', hi.info.ws && hi.info.ws.planarSize);

  const off = await probe(b, 'HIGH ?wetstreets=0', 'wetstreets=0', 'HIGH', false);
  check('?wetstreets=0 0 pageErrors', off.errs.length === 0, off.errs.join('; '));
  check('?wetstreets=0 disables wet streets', !off.info.aveFound && off.info.ws && off.info.ws.enabled === false);

  const mob = await probe(b, 'iPhone 390x844', '', 'LOW', true);
  check('iPhone 390x844 0 pageErrors', mob.errs.length === 0, mob.errs.join('; '));
  check('iPhone LOW planar reflection off', mob.info.ws && mob.info.ws.planarActive === false);

  await b.close();
  process.exit(failed ? 1 : 0);
})();
