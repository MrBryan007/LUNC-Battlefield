// Dead Exchange Slice 3 — Ruined Financial-District Street (v12.0.89, ?finrow=0) verification harness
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
    const fr = LB.finrow && LB.finrow.getState ? LB.finrow.getState() : null;
    const anchors = LB.finrow && LB.finrow.getFireAnchors ? LB.finrow.getFireAnchors() : [];
    const sc = LB.engine && LB.engine.scene;
    let groupFound = false;
    if (sc) sc.traverse(o => { if (o.name === 'deadx-finrow') groupFound = true; });
    return { fr, anchorsCount: anchors.length, groupFound };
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
  check('HIGH finrow street built with towers & marquees', hi.info.groupFound && hi.info.fr && hi.info.fr.buildings >= 20 && hi.info.fr.marquees >= 6, JSON.stringify(hi.info.fr));
  check('HIGH wrecks, barricades & fire anchors ready', hi.info.fr && hi.info.fr.wrecks >= 6 && hi.info.fr.barricades >= 12 && hi.info.anchorsCount >= 4, 'anchors=' + hi.info.anchorsCount);
  check('HIGH liveTickerTruth is valid DataTruth', hi.info.fr && ['LIVE','CALCULATED','ESTIMATED','SIMULATED','PARTIAL','UNAVAILABLE'].includes(hi.info.fr.liveTickerTruth), hi.info.fr && hi.info.fr.liveTickerTruth);

  const off = await probe(b, 'HIGH ?finrow=0', 'finrow=0', 'HIGH', false);
  check('?finrow=0 0 pageErrors', off.errs.length === 0, off.errs.join('; '));
  check('?finrow=0 disables ruined financial district', !off.info.groupFound && off.info.fr && off.info.fr.enabled === false);

  const mob = await probe(b, 'iPhone 390x844', '', 'LOW', true);
  check('iPhone 390x844 0 pageErrors', mob.errs.length === 0, mob.errs.join('; '));

  await b.close();
  process.exit(failed ? 1 : 0);
})();
