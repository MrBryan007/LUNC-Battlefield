/* LUNC Battlefield v12.0.81 — ILLUM FLARES: parachute illumination flares. Game/view layer.
 * Fog of war (v12.0.8) promised reveals from flares; at night the field was just dark. A flare pops high over a point,
 * hangs under a small parachute and drifts down over ~28 s, swaying, burning white-hot with a smoke wisp:
 *  · MEDIUM / HIGH / ULTRA: a pooled PointLight per active flare (1 / 2 / 3, created once with intensity 0, so the
 *    light count never changes and nothing recompiles) lights the ground, units and bases under it, flickering.
 *  · LOW / phones: no real lights; an additive light pool on the ground under the flare instead.
 *  · Your flares reveal the area in fog of war (LUNCBattle.supply.addReveal) for 25 s.
 *  · At night (body.night) both sides' mortars fire illumination over the front every 18–30 s (SIMULATED).
 *  · Commander: Map → WAR SYSTEMS · ECONOMY → "Illum flare" (3 ammo) puts one over the camera focus.
 * Never alters price, the market-driven armies or the frontline. ?flares=0 turns it off (also ?theaters=0). */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {}, doc = global.document;
  var qs = new URLSearchParams(global.location.search);
  var enabled = qs.get('flares') !== '0' && qs.get('theaters') !== '0';
  var TOP = 52, FALL = 1.55, LIFE = 30, REVEAL_T = 25;
  var CAPS = { LOW: { n: 3, lights: 0 }, MEDIUM: { n: 4, lights: 1 }, HIGH: { n: 6, lights: 2 }, ULTRA: { n: 8, lights: 3 } };
  var THREE, root, ready = false, last = 0, tex = null, smokeTex = null, flares = [], lights = [], autoT = { '-1': 9, '1': 14 };
  var stats = { fired: 0, autoFired: 0, playerFired: 0, reveals: 0, capped: 0, last: '' };
  function E() { return LB.engine; }
  function playerSide() { try { return LB.commander.getState().profile.side === 'bull' ? -1 : 1; } catch (_) { return -1; } }
  function sideName(s) { return s < 0 ? 'BULL' : 'BEAR'; }
  function tierName() { try { var t = LB.quality.getEffectiveName(); if (E().mobile) t = 'LOW'; return CAPS[t] ? t : 'HIGH'; } catch (_) { return 'HIGH'; } }
  function cap() { return CAPS[tierName()]; }
  function night() { return !!(doc.body && doc.body.classList.contains('night')); }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function frontX() { try { return E().getFrontlineX() || 0; } catch (_) { return 0; } }
  function radio(side, text) { if (LB.ai && LB.ai.send) try { LB.ai.send({ side: side, type: 'flare', text: text }); } catch (_) {} }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // Commander action in the war economy (economy.js builds its buttons from ACTIONS on its first update)
  if (enabled && LB.economy && LB.economy.ACTIONS && !LB.economy.ACTIONS.flare) LB.economy.ACTIONS.flare = { label: 'Illum flare', cost: { ammo: 3 }, tip: 'Parachute flare over the camera focus: lights the ground at night and reveals the area in fog of war for 25 s' };

  function radial(inner, outer) {
    var c = doc.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, inner); gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); var t = new THREE.CanvasTexture(c); return t;
  }
  function build() {
    THREE = E().THREE; root = new THREE.Group(); root.name = 'v12081-illum-flares'; E().scene.add(root);
    tex = radial('rgba(255,246,222,1)', 'rgba(255,220,160,0)');
    smokeTex = radial('rgba(200,200,196,0.55)', 'rgba(200,200,196,0)');
    var nl = cap().lights;
    for (var i = 0; i < nl; i++) { var L = new THREE.PointLight(0xfff0d0, 0, 80, 1.4); L.castShadow = false; L.position.set(0, -50, 0); root.add(L); lights.push({ L: L, f: null }); }
  }
  function make(side, x, z, auto) {
    var g = new THREE.Group(); g.position.set(x, H(x, z) + TOP, z); root.add(g);
    var core = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xfff6e0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.set(7, 7, 1); g.add(core);
    var ember = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.add(ember);
    var chute = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x332e26 }));
    chute.position.y = 3.0; g.add(chute);
    var smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xb8b8b2, transparent: true, opacity: 0, depthWrite: false }));
    smoke.position.y = 3.5; g.add(smoke);
    var pool = null;
    if (!cap().lights) {
      pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0xffe9c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      pool.rotation.x = -Math.PI / 2; root.add(pool);
    }
    var f = { side: side, g: g, core: core, chute: chute, smoke: smoke, pool: pool, x: x, z: z, t: 0, ph: Math.random() * 6, auto: !!auto, light: null };
    flares.push(f); return f;
  }
  function dispose(f) {
    root.remove(f.g); if (f.pool) { root.remove(f.pool); f.pool.geometry.dispose(); f.pool.material.dispose(); }
    f.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    if (f.light) { f.light.f = null; f.light.L.intensity = 0; f.light.L.position.y = -50; f.light = null; }
  }
  function assignLights() {
    // newest flares get the pooled lights
    var want = flares.slice().sort(function (a, b) { return a.t - b.t; }).slice(0, lights.length);
    lights.forEach(function (s) { if (s.f && want.indexOf(s.f) < 0) { s.f.light = null; s.f = null; s.L.intensity = 0; s.L.position.y = -50; } });
    want.forEach(function (f) { if (f.light) return; for (var i = 0; i < lights.length; i++) if (!lights[i].f) { lights[i].f = f; f.light = lights[i]; break; } });
  }
  function fire(side, x, z, auto) {
    if (!ready) return false;
    side = side == null ? playerSide() : side;
    if (x == null || z == null) {
      try { var T = E().getCameraTarget(); x = T.x; z = T.z; } catch (_) { x = frontX(); z = 0; }
    }
    var B = LB.theaters && LB.theaters.bounds ? LB.theaters.bounds : { minX: -260, maxX: 260, minZ: -120, maxZ: 230 };
    x = Math.max(B.minX + 5, Math.min(B.maxX - 5, x)); z = Math.max(B.minZ + 5, Math.min(B.maxZ - 5, z));
    if (flares.length >= cap().n) { var oldest = flares.shift(); dispose(oldest); stats.capped++; }
    make(side, x, z, auto); assignLights();
    stats.fired++; if (auto) stats.autoFired++; if (side === playerSide()) { stats.playerFired += auto ? 0 : 1; if (LB.supply && LB.supply.addReveal) { LB.supply.addReveal(x, z, REVEAL_T); stats.reveals++; } }
    stats.last = sideName(side) + (auto ? ' mortar illum' : ' Commander flare');
    if (!auto) radio(side, sideName(side) + ' FIRE SUPPORT: "Illumination, over the target. Flare is up." (SIMULATED · game FX)');
    return true;
  }
  function step(dt) {
    var nt = night(), tm = performance.now() / 1000;
    for (var i = flares.length - 1; i >= 0; i--) {
      var f = flares[i]; f.t += dt;
      var life = f.t / LIFE, burn = f.t < 0.6 ? f.t / 0.6 : life > 0.88 ? Math.max(0, (1 - life) / 0.12) : 1;
      var gy = H(f.x, f.z), y = Math.max(gy + 4, gy + TOP - f.t * FALL);
      var sx = Math.sin(f.t * 0.7 + f.ph) * 1.6, sz = Math.cos(f.t * 0.5 + f.ph) * 1.1;
      f.g.position.set(f.x + sx, y, f.z + sz);
      f.g.rotation.z = Math.sin(f.t * 0.9 + f.ph) * 0.12;
      var flick = 0.82 + 0.18 * Math.sin(tm * 23 + f.ph * 7) * Math.sin(tm * 9.3 + f.ph);
      f.core.scale.setScalar((5.5 + 2.5 * flick) * burn + 0.01); f.core.material.opacity = burn;
      f.chute.visible = f.t > 0.8;
      f.smoke.material.opacity = Math.min(0.5, f.t * 0.08) * (1 - life); f.smoke.scale.set(2 + f.t * 0.12, 3 + f.t * 0.5, 1); f.smoke.position.y = 3.5 + f.t * 0.25;
      if (f.light) { f.light.L.position.set(f.g.position.x, y - 0.5, f.g.position.z); f.light.L.intensity = (nt ? 2.6 : 0.7) * burn * flick; }
      if (f.pool) { var r = 16 + (y - gy) * 0.45; f.pool.scale.set(r * 2, r * 2, 1); f.pool.position.set(f.g.position.x, gy + 0.25, f.g.position.z); f.pool.material.opacity = (nt ? 0.5 : 0.1) * burn * flick * Math.max(0.35, 1 - (y - gy) / (TOP * 1.4)); }
      if (f.t >= LIFE) { dispose(f); flares.splice(i, 1); assignLights(); }
    }
    if (nt) [-1, 1].forEach(function (s) {
      var k = String(s); autoT[k] -= dt;
      if (autoT[k] <= 0) { autoT[k] = rnd(18, 30); var fx = frontX(); fire(s, fx - s * rnd(-6, 26), rnd(-60, 60), true); }
    });
  }
  function update() {
    if (!enabled) return;
    var e = E(); if (!e || !e.THREE || !e.scene) return;
    if (!ready) { try { build(); ready = true; } catch (err) { enabled = false; console.warn('[flares] disabled', err); return; } }
    var now = performance.now(), dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
    if (e.isPaused() || (LB.cutscene && LB.cutscene.isActive && LB.cutscene.isActive())) return;
    step(dt);
  }
  LB.flares = {
    isEnabled: function () { return enabled && ready; }, update: update, fire: function (side, x, z) { return fire(side, x, z, false); },
    getState: function () { return { active: flares.length, lights: lights.length, lit: lights.filter(function (s) { return s.f && s.L.intensity > 0; }).length, cap: cap().n, night: night(), ys: flares.map(function (f) { return +f.g.position.y.toFixed(2); }), stats: Object.assign({}, stats) }; },
    _step: function (sec) { if (!ready) return; for (var t = 0; t < sec; t += 0.1) step(0.1); }
  };
})(window);
