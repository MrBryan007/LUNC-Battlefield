// NPC2 Opt-in & Palette Fix (v12.0.89) verification harness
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
    return { npc2: LB.npc2 && LB.npc2.getState ? LB.npc2.getState() : null };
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
  const def = await probe(b, 'HIGH default', '', 'HIGH', false);
  check('HIGH default 0 pageErrors', def.errs.length === 0, def.errs.join('; '));
  check('Default keeps classic rigged CC0 soldier (npc2 opt-in off)', def.info.npc2 && def.info.npc2.enabled === false && def.info.npc2.bodyOn === false, JSON.stringify(def.info.npc2));

  const opt = await probe(b, 'HIGH ?npc2=1', 'npc2=1', 'HIGH', false);
  check('?npc2=1 0 pageErrors', opt.errs.length === 0, opt.errs.join('; '));
  check('?npc2=1 enables sRGB camo npc2body + npc2anim', opt.info.npc2 && opt.info.npc2.enabled === true && opt.info.npc2.created > 10, JSON.stringify(opt.info.npc2));

  const mob = await probe(b, 'iPhone 390x844', '', 'LOW', true);
  check('iPhone 390x844 0 pageErrors', mob.errs.length === 0, mob.errs.join('; '));

  await b.close();
  process.exit(failed ? 1 : 0);
})();
