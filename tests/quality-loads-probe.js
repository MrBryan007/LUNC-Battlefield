const { chromium } = require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const runs = [['HIGH',false,''],['MEDIUM',false,''],['LOW',false,''],['LOW',true,''],['MEDIUM',false,'?ground=0'],['MEDIUM',false,'?jetrevet=0'],['MEDIUM',false,'?revet=0'],['MEDIUM',false,'?roads=0'],['MEDIUM',false,'?silos=0'],['MEDIUM',false,'?flightctl=0'],['MEDIUM',false,'?realism=0'],['MEDIUM',false,'?wind=0'],['MEDIUM',false,'?banners=0'],['MEDIUM',false,'?fires=0'],['MEDIUM',false,'?smoke=0'],['MEDIUM',false,'?los=0'],['MEDIUM',false,'?squads=0'],['MEDIUM',false,'?casualty=0'],['MEDIUM',false,'?medics=0'],['MEDIUM',false,'?casevac=0'],['MEDIUM',false,'?medevac=0'],['MEDIUM',false,'?tracer15=0'],['MEDIUM',false,'?hulks=0'],['MEDIUM',false,'?earthworks=0'],['MEDIUM',false,'?cshadow=0'],['MEDIUM',false,'?shafts=0'],['MEDIUM',false,'?dust=0'],['MEDIUM',false,'?muzzledust=0'],['MEDIUM',false,'?spurts=0']];
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
 const res = [];

 const ONLY = (process.env.LOADS || '').split(',').filter(Boolean);
 for (const [q, mob, qs] of runs) { const nm0 = (mob ? 'iphone' : q) + (qs ? '-' + qs.replace(/\W/g, '') : ''); if (ONLY.length && !ONLY.includes(nm0)) continue; const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
  await ctx.addInitScript(qq => { try { localStorage.setItem('luncBattle.graphicsQuality', qq); } catch (_) {} }, q);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.on('console', m => { const t = m.text(); if (/Shader Error|VALIDATE_STATUS|Program Info Log/i.test(t)) errs.push('shader: ' + t.slice(0, 200)); });
  await p.goto('' + (process.env.BASE || 'http://127.0.0.1:8765/index.html') + '' + qs, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(15000);
  const info = await p.evaluate(() => ({ build: LUNCBattle.config.BUILD_META && LUNCBattle.config.BUILD_META.version, np: !!(LUNCBattle.netplay && LUNCBattle.netplay.isEnabled()), pv: !!document.getElementById('npLook'), q: LUNCBattle.quality && LUNCBattle.quality.get ? LUNCBattle.quality.get() : null }));
  const name = (mob ? 'iphone' : q) + (qs ? '-' + qs.replace(/\W/g, '') : ''); await p.screenshot({ path: (process.env.OUT || '/workspace/lunc-shots/2026-11-30') + '/load-' + name + '.png', timeout: 120000 });
  res.push({ name, errs, info }); await ctx.close(); }
 console.log(JSON.stringify(res)); await b.close(); })().catch(e => { console.error(e); process.exit(2); });
