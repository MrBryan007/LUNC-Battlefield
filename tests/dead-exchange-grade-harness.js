// Dead Exchange Slice 1 (grade & atmosphere) verification harness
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
  await page.waitForTimeout(5500);
  const info = await page.evaluate(() => {
    const LB = window.LUNCBattle || {};
    const sc = LB.engine && LB.engine.scene;
    let heightFog = 0;
    if (sc) sc.traverse(o => { if (o.name && o.name.startsWith('deadx-height-fog-')) heightFog++; });
    return {
      tier: LB.quality && LB.quality.getEffectiveName && LB.quality.getEffectiveName(),
      postfx: LB.postfx && LB.postfx.getState && LB.postfx.getState(),
      fogType: sc && sc.fog ? (sc.fog.isFogExp2 ? 'FogExp2' : 'Fog') : 'none',
      fogHex: sc && sc.fog && sc.fog.color ? sc.fog.color.getHexString() : null,
      heightFog
    };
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
  const rHigh = await probe(b, 'HIGH default', '', 'HIGH', false);
  check('HIGH 0 pageErrors', rHigh.errs.length === 0, rHigh.errs.join('; '));
  check('HIGH Dead Exchange active in postfx', !!(rHigh.info.postfx && rHigh.info.postfx.deadExchange));
  const rCol = parseInt((rHigh.info.fogHex || '000000').slice(0,2), 16), bCol = parseInt((rHigh.info.fogHex || '000000').slice(4,6), 16);
  check('HIGH FogExp2 cool blue-gray', rHigh.info.fogType === 'FogExp2' && bCol > rCol, rHigh.info.fogType + ' #' + rHigh.info.fogHex);
  check('HIGH height fog cards present', rHigh.info.heightFog === 6, 'count=' + rHigh.info.heightFog);

  const rOff = await probe(b, 'HIGH ?deadx=0', 'deadx=0', 'HIGH', false);
  check('?deadx=0 0 pageErrors', rOff.errs.length === 0, rOff.errs.join('; '));
  check('?deadx=0 disables postfx grade', !!(rOff.info.postfx && rOff.info.postfx.deadExchange === false));
  check('?deadx=0 restores linear Fog', rOff.info.fogType === 'Fog', rOff.info.fogType + ' #' + rOff.info.fogHex);
  check('?deadx=0 removes height fog cards', rOff.info.heightFog === 0, 'count=' + rOff.info.heightFog);

  const rMob = await probe(b, 'iPhone 390x844 LOW', '', 'LOW', true);
  check('iPhone 390x844 0 pageErrors', rMob.errs.length === 0, rMob.errs.join('; '));
  check('iPhone LOW postfx off + FogExp2 fallback', rMob.info.postfx && !rMob.info.postfx.active && rMob.info.fogType === 'FogExp2' && rMob.info.heightFog === 2, JSON.stringify(rMob.info));

  await b.close();
  process.exit(failed ? 1 : 0);
})();
