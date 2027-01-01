// PC & MacBook Ready (v12.0.86) verification harness across MacBook & desktop resolutions
const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');

const PORT = process.env.PORT || '8798';

async function checkRes(browser, label, w, h, dpr, qs, mobile) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: dpr,
    userAgent: mobile
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_3_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15',
    isMobile: !!mobile,
    hasTouch: !!mobile
  });
  if (!mobile) {
    await ctx.addInitScript(() => {
      try {
        Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
        localStorage.setItem('luncBattle.graphicsQuality', 'AUTO');
      } catch (_) {}
    });
  }
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('http://127.0.0.1:' + PORT + '/?play=1' + (qs ? '&' + qs : ''), { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);
  const readState = () => page.evaluate(() => {
    const LB = window.LUNCBattle || {};
    const q = LB.quality && LB.quality.getState ? LB.quality.getState() : null;
    const perfEl = document.getElementById('perfGfx');
    return {
      tier: q && q.effective, label: q && q.label, pixelRatio: q && q.pixelRatio,
      renderScale: q && q.renderScale, fps: q && q.fps,
      perfText: perfEl ? perfEl.textContent : '',
      desktopEnabled: LB.desktop ? LB.desktop.isEnabled() : null,
      aspect: LB.engine && LB.engine.camera ? +LB.engine.camera.aspect.toFixed(2) : null
    };
  });
  const info = await readState();
  let interactive = null;
  let resizes = [];
  if (label === 'M1-MBP-1280x800@2x') {
    await page.keyboard.press('Shift+/');
    await page.waitForTimeout(200);
    const opened = await page.evaluate(() => window.LUNCBattle.desktop.isKeybindsOpen());
    await page.evaluate(() => {
      window.LUNCBattle.desktop.setSettings({ sensitivity: 1.45, invertY: true });
      window.LUNCBattle.desktop.requestPointerLock();
      window.LUNCBattle.desktop.exitPointerLock();
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const closed = await page.evaluate(() => !window.LUNCBattle.desktop.isKeybindsOpen());
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('luncBattle.desktopSettings') || '{}'));
    interactive = { opened, closed, stored };
    // Test resize handler across MacBook Air, MacBook Pro, 1080p, and 1440p
    for (const [rw, rh, rname] of [[1440,900,'MBA-1440x900'],[1512,982,'MBP-1512x982@2x'],[1728,1117,'MBP-1728x1117@2x'],[1920,1080,'Desktop-1920x1080'],[2560,1440,'Desktop-2560x1440']]) {
      await page.setViewportSize({ width: rw, height: rh });
      await page.waitForTimeout(180);
      const rs = await readState();
      resizes.push({ rname, rw, rh, aspect: rs.aspect, tier: rs.tier, pixelRatio: rs.pixelRatio });
    }
  }
  if (resizes.length) { await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(100); }
  await ctx.close();
  return { label, errs, info, interactive, resizes };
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

  const m1 = await checkRes(b, 'M1-MBP-1280x800@2x', 1280, 800, 2, 'perf=1', false);
  check('M1 MBP 1280x800@2x 0 pageErrors', m1.errs.length === 0, m1.errs.join('; '));
  check('M1 MBP AUTO lands on HIGH (never ULTRA)', m1.info.tier === 'HIGH', m1.info.label);
  check('M1 MBP effective DPR capped <= 1.5', m1.info.pixelRatio <= 1.51, 'dpr=' + m1.info.pixelRatio);
  check('?perf=1 shows FPS, Tier, Scale, dPR', /FPS/.test(m1.info.perfText) && /Tier/.test(m1.info.perfText) && /Scale/.test(m1.info.perfText) && /dPR/.test(m1.info.perfText));
  check('? keybinds modal opens/closes + settings persist', m1.interactive && m1.interactive.opened && m1.interactive.closed && m1.interactive.stored.sensitivity === 1.45 && m1.interactive.stored.invertY === true);
  for (const r of m1.resizes) {
    const exp = +(r.rw / r.rh).toFixed(2);
    check(r.rname + ' resize aspect & DPR <= 1.5', Math.abs(r.aspect - exp) <= 0.02 && r.pixelRatio <= 1.51 && r.tier !== 'ULTRA', 'aspect=' + r.aspect + ' dpr=' + r.pixelRatio);
  }

  const off = await checkRes(b, 'Desktop-off', 1280, 720, 1, 'desktop=0', false);
  check('?desktop=0 0 pageErrors & disables module', off.errs.length === 0 && off.info.desktopEnabled === false);

  const mob = await checkRes(b, 'iPhone-390x844', 390, 844, 2, '', true);
  check('iPhone 390x844 0 pageErrors', mob.errs.length === 0, mob.errs.join('; '));

  await b.close();
  process.exit(failed ? 1 : 0);
})();
