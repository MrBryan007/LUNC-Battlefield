/* LUNC Battlefield v12.0.77 — DUST TRAILS + BULLET STRIKES + DUST BLAST + MUZZLE BLAST: dust kicked up by moving armour, rotor downwash,
 * shell impacts and gun / rocket blast
 * (realism checklist, FX: "dust kicked up by vehicles"; Motion: vehicles read as heavy machines on dry ground).
 *
 * Cosmetic only (game/visual layer). Never touches market data, the price→X mapping, the frontline math, army counts,
 * combat or data-truth labels.
 *  - Moving MBTs and SPGs near the camera focus throw billowing tan dust off their tracks on dry ground: the amount
 *    grows with ground speed, the clouds rise, spread and thin over 2–4 s and drift downwind with the shared
 *    SIMULATED wind (v12.0.64 js/fx/wind.js).
 *  - Helicopters hovering or flying low (under ~16 m) raise a rotor-downwash ring of dust under the rotor (brownout),
 *    stronger the lower they are; never over water.
 *  - The ground has to be dry: dust stops while it rains and only comes back as the v12.0.57 wet / mud model dries
 *    out (wet ground → the existing mud spray instead). Fog (humid air) halves it.
 *  - Lit by the v12.0.51 sun path: bright tan at noon, warm at golden hour, dim blue-grey at night; scene fog applies.
 *  - One InstancedMesh of camera-facing billboards (one draw call, CPU particles, no lights, no shadow map), capped per
 *    tier (LOW / phones 140 … ULTRA 720) and only within a tier radius of the camera focus.
 *  - Bullet strikes (v12.0.77): small-arms rounds landing on dry ground kick a small dirt spurt along their travel; ?spurts=0 turns just this off.
 *  - Guns firing on dry ground (v12.0.76): MBT main guns raise a dust fan ahead of the muzzle, howitzers add a ground
 *    slap ring, rocket launchers a backblast cone behind. Ground launches only; ?muzzledust=0 turns just this off.
 * Kill switch: ?dust=0 (also off with ?realism=0). API: LUNCBattle.dustTrails.getState().
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('dust') !== '0' && qs.get('realism') !== '0';
  var muzzleOn = qs.get('muzzledust') !== '0';
  var spurtOn = qs.get('spurts') !== '0';

  var CAPS = {
    LOW: { spurt: 2, blast: 0.5, blastMax: 2, n: 140, near: 80, rate: 2.2, heli: 7, emitters: 10 },
    MEDIUM: { spurt: 5, blast: 0.8, blastMax: 4, n: 320, near: 115, rate: 4, heli: 12, emitters: 18 },
    HIGH: { spurt: 9, blast: 1, blastMax: 6, n: 520, near: 150, rate: 5.5, heli: 16, emitters: 26 },
    ULTRA: { spurt: 14, blast: 1.3, blastMax: 8, n: 720, near: 190, rate: 7, heli: 20, emitters: 34 }
  };
  // per unit type: half track gauge, rear offset (m, before unit scale), puff size
  var KIND = { 1: { half: 1.05, rear: 1.9, size: 1.0 }, 2: { half: 0.85, rear: 1.7, size: 0.85 } };
  var HELI_ALT = 16, SHORE_Z = 56, MAX_V = 15, MIN_V = 0.7;
  var DUST_A = [0.72, 0.63, 0.48], DUST_B = [0.55, 0.47, 0.35];   // sRGB-ish tan / darker earth, converted to linear in build()

  var THREE = null, mesh = null, geo = null, mat = null, capT = '', cap = CAPS.HIGH, last = 0, tierAcc = 0, uiAcc = 0;
  var P = null, alive = 0, aPos = null, aSize = null, aAlpha = null, aTint = null, aRot = null;
  var state = { enabled: enabled, ready: false, tier: '', cap: 0, alive: 0, spawned: 0, ground: 0, heli: 0, blasts: 0, blastPuffs: 0, muzzleOn: muzzleOn, spurtOn: spurtOn, spurts: 0, spurtPuffs: 0, spurtSkipped: 0, muzzles: 0, muzzlePuffs: 0, muzzleSkipped: 0, dryness: 1, weather: 'clear', light: 1, wind: 0 };
  var _w = { x: 0, z: 0 }, _lc = null;
  var STRIDE = 14;   // x y z vx vy vz age life s0 s1 rot rotv a0 tint

  function E() { return LB.engine; }
  function H(x, z) { try { return E().terrainHeight(x, z) || 0; } catch (_) { return 0; } }
  function tierName() { try { var t = LB.quality.getEffectiveName(); if (E().mobile) t = 'LOW'; return CAPS[t] ? t : 'HIGH'; } catch (_) { return 'HIGH'; } }
  function weather() { try { return LB.v12extras.getOptions().weather || 'clear'; } catch (_) { return 'clear'; } }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function dryness() {
    var w = weather(), d;
    if (LB.rainMud && LB.rainMud.isEnabled && LB.rainMud.isEnabled() && LB.rainMud.levels) {
      var L = LB.rainMud.levels(); d = clamp01(1 - L.wet * 2.2) * (1 - 0.5 * clamp01(L.mud - L.dry));
      if (w === 'rain') d = 0;
    } else d = w === 'rain' ? 0 : 1;
    if (w === 'fog') d *= 0.5;
    state.weather = w;
    return d;
  }
  function lightLevel() {
    // follow the v12.0.51 sun path; without it, the fixed daytime look
    var r = 1, g = 1, b = 1;
    try {
      var s = LB.skyLight && LB.skyLight.getState ? LB.skyLight.getState() : null;
      if (s && s.k != null) {
        var sun = clamp01(+s.sun || 0), gold = clamp01(+s.golden || 0), k = 0.16 + 0.84 * sun;
        r = k * (1 + 0.18 * gold); g = k * (1 + 0.02 * gold); b = k * (1 - 0.2 * gold) + 0.05 * (1 - sun);
      }
    } catch (_) {}
    if (state.weather === 'fog' || state.weather === 'rain') { r *= 0.85; g *= 0.86; b *= 0.9; }
    return [r, g, b];
  }

  function build() {
    var e = E(); THREE = e.THREE;
    var lin = function (c) { return c.map(function (v) { return Math.pow(v, 2.2); }); };
    var A = lin(DUST_A), B = lin(DUST_B);
    var tex = LB.proctex && LB.proctex.smokePuff ? LB.proctex.smokePuff(THREE) : null;
    var uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uMap: { value: tex }, uHasMap: { value: tex ? 1 : 0 },
      uColA: { value: new THREE.Vector3(A[0], A[1], A[2]) }, uColB: { value: new THREE.Vector3(B[0], B[1], B[2]) },
      uLight: { value: new THREE.Vector3(1, 1, 1) }
    }]);
    mat = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, fog: true,
      vertexShader: [
        'attribute vec3 iPos; attribute float iSize; attribute float iAlpha; attribute float iTint; attribute float iRot;',
        'varying vec2 vUv; varying float vAlpha; varying float vTint;',
        '#include <fog_pars_vertex>',
        'void main() {',
        '  vUv = uv; vAlpha = iAlpha; vTint = iTint;',
        '  vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.0);',
        '  float c = cos(iRot), s = sin(iRot);',
        '  mvPosition.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iSize;',
        '  gl_Position = projectionMatrix * mvPosition;',
        '  #include <fog_vertex>',
        '}'].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap; uniform float uHasMap; uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uLight;',
        'varying vec2 vUv; varying float vAlpha; varying float vTint;',
        '#include <fog_pars_fragment>',
        'void main() {',
        '  vec2 d = vUv - 0.5; float soft = smoothstep(0.5, 0.12, length(d));',
        '  float a = uHasMap > 0.5 ? texture2D(uMap, vUv).a * soft : soft * soft;',
        '  a *= vAlpha; if (a < 0.004) discard;',
        '  gl_FragColor = vec4(mix(uColA, uColB, vTint) * uLight, a);',
        '  #include <fog_fragment>',
        '}'].join('\n')
    });
    mat.name = 'dustTrails';
    state.ready = true;
    alloc(tierName());
  }

  function alloc(t) {
    capT = t; cap = CAPS[t]; state.tier = t; state.cap = cap.n;
    var keep = P && alive ? Math.min(alive, cap.n) : 0, old = P;
    P = new Float32Array(cap.n * STRIDE);
    if (old && keep) P.set(old.subarray(0, keep * STRIDE));
    alive = keep;
    if (mesh) { mesh.parent && mesh.parent.remove(mesh); geo.dispose(); }
    var base = new THREE.PlaneBufferGeometry ? new THREE.PlaneBufferGeometry(1, 1) : new THREE.PlaneGeometry(1, 1);
    geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
    aPos = new THREE.InstancedBufferAttribute(new Float32Array(cap.n * 3), 3);
    aSize = new THREE.InstancedBufferAttribute(new Float32Array(cap.n), 1);
    aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(cap.n), 1);
    aTint = new THREE.InstancedBufferAttribute(new Float32Array(cap.n), 1);
    aRot = new THREE.InstancedBufferAttribute(new Float32Array(cap.n), 1);
    [aPos, aSize, aAlpha, aTint, aRot].forEach(function (a) { if (a.setUsage) a.setUsage(THREE.DynamicDrawUsage); });
    geo.setAttribute('iPos', aPos); geo.setAttribute('iSize', aSize); geo.setAttribute('iAlpha', aAlpha); geo.setAttribute('iTint', aTint); geo.setAttribute('iRot', aRot);
    geo.instanceCount = 0;
    mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'dustTrails'; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false;
    E().scene.add(mesh);
  }

  function spawn(x, y, z, vx, vy, vz, life, s0, s1, a0, tint) {
    if (alive >= cap.n) return false;
    var o = alive * STRIDE; alive++;
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz; P[o + 6] = 0; P[o + 7] = life;
    P[o + 8] = s0; P[o + 9] = s1; P[o + 10] = Math.random() * 6.283; P[o + 11] = (Math.random() - 0.5) * 0.5; P[o + 12] = a0; P[o + 13] = tint;
    state.spawned++;
    return true;
  }


  // Shell / bomb / mortar impacts on dry ground throw up a low, fast dust ring and a rising billow (v12.0.75).
  // Heavier blasts throw more; capped per frame and per tier; same dryness / wind / light rules as the trails.
  var blastBudget = 0;
  function blast(x, z, power, kind) {
    if (!enabled || !state.ready || kind === 'burn' || z > SHORE_Z - 2) return 0;
    var dry = state.dryness; if (!(dry > 0.05) || blastBudget <= 0) return 0;
    var e = E(), f = e.controls && e.controls.target ? e.controls.target : e.camera.position, dx = x - f.x, dz = z - f.z;
    if (dx * dx + dz * dz > cap.near * cap.near) return 0;
    blastBudget--;
    var pw = Math.max(0.3, Math.min(3, power || 1)) * (kind === 'bomb' ? 1.5 : 1), gy = H(x, z), n = 0;
    var ring = Math.round((5 + 5 * pw) * cap.blast * dry), up = Math.round((2 + 3 * pw) * cap.blast * dry);
    for (var i = 0; i < ring; i++) {
      var a = (i / ring) * 6.283 + Math.random() * 0.5, sp = (3.2 + Math.random() * 2.6) * (0.7 + 0.3 * pw), ca = Math.cos(a), sa = Math.sin(a);
      if (spawn(x + ca * 0.8, gy + (0.9 + 0.3 * pw) * 0.3 + 0.05, z + sa * 0.8, ca * sp, 0.25 + Math.random() * 0.4, sa * sp, 1.8 + Math.random() * 1.4, 0.9 + 0.3 * pw, 3.4 + 1.6 * pw, 0.42, 0.2 + Math.random() * 0.6)) n++;
    }
    for (var j = 0; j < up; j++) {
      var a2 = Math.random() * 6.283, r = Math.random() * 0.9;
      if (spawn(x + Math.cos(a2) * r, gy + (1.1 + 0.4 * pw) * 0.3 + 0.05, z + Math.sin(a2) * r, Math.cos(a2) * 0.6, (1.6 + Math.random() * 1.6) * (0.7 + 0.3 * pw), Math.sin(a2) * 0.6, 2.6 + Math.random() * 1.8, 1.1 + 0.4 * pw, 4.2 + 2 * pw, 0.5, 0.3 + Math.random() * 0.5)) n++;
    }
    state.blasts++; state.blastPuffs += n;
    return n;
  }

  // Gun blast on dry ground (v12.0.76 MUZZLE BLAST): an MBT main gun throws a low fan of dust ahead of the muzzle
  // (the obscuration tank crews fight on dry terrain), a howitzer also slaps the ground all round the gun, and a rocket
  // launcher kicks a backblast cone out behind. Ground launches only (muzzle < 3.5 m above terrain), never at sea, same
  // dryness / wind / light / tier rules as the trails, plus its own per-frame budget. ?muzzledust=0 turns just this off.
  var muzzleBudget = 0, MUZZLE_KINDS = { shell: 1, arty: 1, rocket: 1 };
  function muzzle(x, y, z, tx, tz, kind) {
    if (!enabled || !muzzleOn || !state.ready || !MUZZLE_KINDS[kind] || z > SHORE_Z - 2) return 0;
    var dry = state.dryness, gy = H(x, z);
    if (!(dry > 0.05) || !(y - gy < 3.5) || muzzleBudget <= 0) { state.muzzleSkipped++; return 0; }
    var e = E(), f = e.controls && e.controls.target ? e.controls.target : e.camera.position, fx = x - f.x, fz = z - f.z;
    if (fx * fx + fz * fz > cap.near * cap.near) { state.muzzleSkipped++; return 0; }
    muzzleBudget--;
    var dx = tx - x, dz = tz - z, L = Math.hypot(dx, dz);
    if (!(L > 0.01)) { dx = 1; dz = 0; L = 1; }
    dx /= L; dz /= L;
    var rear = kind === 'rocket', dir = rear ? -1 : 1, ax = dx * dir, az = dz * dir, n = 0, k = cap.blast * dry;
    var big = kind === 'arty' ? 1.6 : kind === 'rocket' ? 1.15 : 1;
    var cone = Math.round((4 + 4 * big) * k), spread = rear ? 0.45 : 0.6;
    for (var i = 0; i < cone; i++) {
      var a = (Math.random() - 0.5) * 2 * spread, ca = Math.cos(a), sa = Math.sin(a);
      var vx = ax * ca - az * sa, vz = az * ca + ax * sa, off = (rear ? 0.6 : 1.4) + Math.random() * 1.8 * big, sp = (4 + Math.random() * 4) * big;
      var px = x + vx * off, pz = z + vz * off;
      if (pz > SHORE_Z) continue;
      if (spawn(px, H(px, pz) + 0.25 + 0.15 * big, pz, vx * sp, 0.3 + Math.random() * 0.5, vz * sp, 1.6 + Math.random() * 1.4 * big, 0.8 * big, (3 + 1.6 * Math.random()) * big, 0.4, 0.15 + Math.random() * 0.6)) n++;
    }
    if (kind === 'arty') {   // ground slap: the blast wave hits the ground all round the gun
      var ring = Math.round(7 * k);
      for (var j = 0; j < ring; j++) {
        var b = (j / Math.max(1, ring)) * 6.283 + Math.random() * 0.4, cb = Math.cos(b), sb = Math.sin(b), rx = x + cb * 1.2, rz = z + sb * 1.2;
        if (rz > SHORE_Z) continue;
        if (spawn(rx, H(rx, rz) + 0.3, rz, cb * (2.6 + Math.random() * 1.6), 0.25 + Math.random() * 0.35, sb * (2.6 + Math.random() * 1.6), 1.5 + Math.random(), 1.0, 3.6, 0.34, 0.3 + Math.random() * 0.5)) n++;
      }
    }
    state.muzzles++; state.muzzlePuffs += n;
    return n;
  }

  // Bullet strikes (v12.0.77 BULLET STRIKES): small-arms rounds hitting dry ground kick up a quick, low dirt spurt (a few
  // small fast puffs thrown up and slightly forward along the round's travel). Same dryness / wind / light / tier rules as the
  // other dust, plus a small per-frame spurt budget; near the camera focus only. ?spurts=0 turns just this off.
  var spurtBudget = 0;
  function spurt(x, z, dirx, dirz) {
    if (!enabled || !spurtOn || !state.ready || z > SHORE_Z - 2) return 0;
    var dry = state.dryness;
    if (!(dry > 0.05) || spurtBudget <= 0) { state.spurtSkipped++; return 0; }
    var e = E(), f = e.controls && e.controls.target ? e.controls.target : e.camera.position, dx = x - f.x, dz = z - f.z;
    if (dx * dx + dz * dz > cap.near * cap.near) { state.spurtSkipped++; return 0; }
    spurtBudget--;
    var L = Math.hypot(dirx || 0, dirz || 0), fx = L > 0.01 ? dirx / L : 0, fz = L > 0.01 ? dirz / L : 0;
    var gy = H(x, z), n = 0, cnt = Math.max(1, Math.round((2 + Math.random() * 2) * Math.min(1, cap.blast + 0.3) * (0.5 + 0.5 * dry)));
    for (var i = 0; i < cnt; i++) {
      var sp = 0.8 + Math.random() * 1.6, a = (Math.random() - 0.5) * 1.2, ca = Math.cos(a), sa = Math.sin(a);
      var off = 0.12 + Math.random() * 0.3;   // dirt leaves the strike point downrange of the round
      if (spawn(x + fx * off + (Math.random() - 0.5) * 0.2, gy + 0.12, z + fz * off + (Math.random() - 0.5) * 0.2, (fx * ca - fz * sa) * sp * 0.6 + (Math.random() - 0.5) * 0.8, 0.9 + Math.random() * 1.1, (fz * ca + fx * sa) * sp * 0.6 + (Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.7, 0.18, 0.7 + Math.random() * 0.5, 0.34, 0.2 + Math.random() * 0.6)) n++;
    }
    state.spurts++; state.spurtPuffs += n;
    return n;
  }

  function emitGround(u, K, v, dt, dry) {
    var ud = u.userData, p = u.position, sc = u.scale.x || 1;
    var want = cap.rate * clamp01((v - MIN_V) / 4) * dry * dt + (ud._dustAcc || 0);
    var n = Math.floor(want); ud._dustAcc = want - n;
    if (!n) return;
    var mp = ud._dustP, yaw = Math.atan2(p.x - mp.x, p.z - mp.z), sy = Math.sin(yaw), cy = Math.cos(yaw);
    for (var i = 0; i < n; i++) {
      var side = (ud._dustSide = -(ud._dustSide || 1)), half = K.half * sc, rear = K.rear * sc * (0.85 + Math.random() * 0.3);
      var bx = p.x - sy * rear + cy * half * side, bz = p.z - cy * rear - sy * half * side;
      if (bz > SHORE_Z) continue;
      var sp = Math.min(v, 9), s = K.size * sc * (0.8 + Math.random() * 0.5) * (0.75 + 0.25 * Math.min(1, v / 5));
      spawn(bx, H(bx, bz) + 0.35 * sc, bz,
        -sy * sp * 0.22 + cy * side * (0.3 + Math.random() * 0.5), 0.45 + Math.random() * 0.55, -cy * sp * 0.22 - sy * side * (0.3 + Math.random() * 0.5),
        2.2 + Math.random() * 1.6, s, s * (3 + Math.random() * 1.4), 0.34 + 0.12 * Math.min(1, v / 6), Math.random());
    }
    state.ground++;
  }

  function emitHeli(u, dt, dry) {
    var p = u.position, gy = H(p.x, p.z), alt = p.y - gy;
    if (alt > HELI_ALT || alt < -1 || p.z > SHORE_Z - 3) return;
    var k = 1 - Math.max(0, alt) / HELI_ALT, ud = u.userData;
    var want = cap.heli * k * dry * dt + (ud._dustAcc || 0), n = Math.floor(want); ud._dustAcc = want - n;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, r = 1.4 + Math.random() * 2.2, ca = Math.cos(a), sa = Math.sin(a), x = p.x + ca * r, z = p.z + sa * r;
      var out = 2.6 + Math.random() * 2.4 * k;
      spawn(x, H(x, z) + 0.3, z, ca * out, 0.25 + Math.random() * 0.45, sa * out, 1.6 + Math.random() * 1.2, 0.9, 3.2 + Math.random() * 1.6, 0.42 * k + 0.08, Math.random() * 0.6);
    }
    if (n) state.heli++;
  }

  function step(dt) {
    var WD = LB.wind && LB.wind.isEnabled && LB.wind.isEnabled() ? LB.wind : null, w = 0;
    for (var i = alive - 1; i >= 0; i--) {
      var o = i * STRIDE;
      P[o + 6] += dt;
      if (P[o + 6] >= P[o + 7]) {   // swap-remove
        alive--; if (i !== alive) P.copyWithin(o, alive * STRIDE, alive * STRIDE + STRIDE);
        continue;
      }
      var drag = Math.pow(0.35, dt);   // dust is light: launch speed bleeds off fast
      P[o + 3] *= drag; P[o + 5] *= drag; P[o + 4] = P[o + 4] * Math.pow(0.6, dt) + 0.05 * dt;
      var ramp = Math.min(1, P[o + 6] / 0.6);
      if (WD) { WD.drift(P[o + 1], _w); P[o] += _w.x * ramp * dt; P[o + 2] += _w.z * ramp * dt; w = Math.hypot(_w.x, _w.z); }
      P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
      var kk = P[o + 6] / P[o + 7], gy = H(P[o], P[o + 2]) + (P[o + 8] + (P[o + 9] - P[o + 8]) * Math.sqrt(kk)) * 0.3;
      if (P[o + 1] < gy) { P[o + 1] = gy; if (P[o + 4] < 0) P[o + 4] = 0; }   // dust rolls up a slope instead of sinking into it
      P[o + 10] += P[o + 11] * dt;
    }
    state.wind = +w.toFixed(2);
  }

  function upload() {
    var pa = aPos.array, sa = aSize.array, aa = aAlpha.array, ta = aTint.array, ra = aRot.array;
    for (var i = 0; i < alive; i++) {
      var o = i * STRIDE, k = P[o + 6] / P[o + 7], a0 = P[o + 12], tint = P[o + 13];
      var s = P[o + 8] + (P[o + 9] - P[o + 8]) * Math.sqrt(k);
      pa[i * 3] = P[o]; pa[i * 3 + 1] = P[o + 1]; pa[i * 3 + 2] = P[o + 2];
      sa[i] = s; aa[i] = a0 * Math.min(1, k * 7) * Math.pow(1 - k, 1.6); ta[i] = clamp01(tint); ra[i] = P[o + 10];
    }
    geo.instanceCount = alive;
    [aPos, aSize, aAlpha, aTint, aRot].forEach(function (a) { a.needsUpdate = true; });
    mesh.visible = alive > 0;
  }

  function update() {
    if (!enabled) return;
    var e = E(); if (!e || !e.THREE || !e.scene || !e.getArmies) return;
    if (!state.ready) { try { build(); } catch (err) { enabled = false; state.enabled = false; console.warn('[dust-trails]', err); return; } }
    var now = performance.now(), dt = Math.min(0.25, (now - (last || now)) / 1000); last = now;
    if (e.isPaused && e.isPaused()) return;
    tierAcc += dt; if (tierAcc > 2) { tierAcc = 0; var t = tierName(); if (t !== capT) alloc(t); }
    var dry = dryness(); state.dryness = +dry.toFixed(3);
    state.ground = 0; state.heli = 0; blastBudget = cap.blastMax; muzzleBudget = cap.blastMax + 2; spurtBudget = cap.spurt;
    if (dt > 0) {
      var A = e.getArmies(), f = e.controls && e.controls.target ? e.controls.target : e.camera.position, near2 = cap.near * cap.near, budget = cap.emitters;
      [A.bulls, A.bears].forEach(function (list) {
        if (!list) return;
        for (var i = 0; i < list.length; i++) {
          var u = list[i], ud = u.userData, t = ud.utype != null ? ud.utype : ud.type;
          if (t !== 1 && t !== 2 && t !== 3) continue;
          var p = u.position, mp = ud._dustP;
          if (!mp) mp = ud._dustP = { x: p.x, z: p.z };
          var v = Math.hypot(p.x - mp.x, p.z - mp.z) / dt;
          if (budget > 0 && dry > 0.02 && !ud.wreckUntil && !ud.dead && u.visible) {
            var dx = p.x - f.x, dz = p.z - f.z;
            if (dx * dx + dz * dz <= near2) {
              if (t === 3) { budget--; emitHeli(u, dt, dry); }
              else if (v >= MIN_V && v <= MAX_V) { budget--; emitGround(u, KIND[t], v, dt, dry); }
            }
          }
          mp.x = p.x; mp.z = p.z;
        }
      });
      step(dt);
    }
    var L = lightLevel(); mat.uniforms.uLight.value.set(L[0], L[1], L[2]); state.light = +((L[0] + L[1] + L[2]) / 3).toFixed(3);
    upload();
    state.alive = alive;
  }

  LB.dustTrails = {
    version: 'v12.0.77', isEnabled: function () { return enabled && state.ready; }, update: update, blast: blast, muzzle: muzzle, spurt: spurt,
    getState: function () { state.alive = alive; return Object.assign({}, state); },
    _mesh: function () { return mesh; },
    // test hooks: a burst of n puffs at (x, z) (bypasses the emitters, still obeys the cap), and a step of the sim
    // (tagged=true marks the puffs with tint −1 so a probe can follow exactly those; the shader clamps the tint)
    _burst: function (x, z, n, tagged, life) { if (!state.ready) return 0; var c = 0; for (var i = 0; i < (n || 20); i++) if (spawn(x + (Math.random() - 0.5) * 4, H(x, z) + 0.5, z + (Math.random() - 0.5) * 4, 0, 0.6, 0, life || 3, 1, 4, 0.4, tagged ? -1 : Math.random())) c++; return c; },
    _particles: function (tagged) { var out = []; for (var i = 0; i < alive; i++) { var o = i * STRIDE; if (tagged && P[o + 13] !== -1) continue; out.push({ x: P[o], y: P[o + 1], z: P[o + 2], age: P[o + 6], life: P[o + 7], s: P[o + 8] + (P[o + 9] - P[o + 8]) * Math.sqrt(P[o + 6] / P[o + 7]) }); } return out; }
    , _refillSpurts: function () { spurtBudget = cap.spurt; }
  };
})(window);
