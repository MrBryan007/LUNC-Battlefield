/* LUNC Battlefield v12.0.72 — CONTACT SHADOWS: sun-angle ground shadows for every unit on the LOW-safe path
 * (realism checklist, lighting: "dynamic sun-angle shadows on LOW-safe path").
 *
 * Cosmetic only (game/visual layer). Never touches market data, the price→X mapping, the frontline math, army counts
 * or data-truth labels.
 *  - LOW and phones have no shadow map and MEDIUM only shadows the bases, so the armies floated on the ground. Every
 *    soldier, MBT, SPG and helicopter / jet now gets a soft ground shadow from ONE InstancedMesh (one draw call,
 *    multiply blend so it darkens whatever soil is underneath, polygon offset against z-fighting, no shadow map).
 *  - Sun-angle: the shadow is cast away from the real sun (the directional light, which follows the v12.0.51 sun
 *    path): it stretches with low sun (length = height / tan(elevation), capped), points west in the morning and east
 *    in the evening, and fades out at night, in fog and under rain clouds (moonlight leaves a faint contact patch).
 *    Vehicles keep their footprint and heading; soldiers get a narrow body shadow.
 *  - Aircraft: the shadow lands on the ground below, displaced along the sun ray by the altitude, and grows softer
 *    and fainter with height (gone above ~120 m).
 *  - Terrain-aware: y from engine.terrainHeight and tilted to the local slope (normal re-sampled after ~0.3 m of
 *    travel or every 30 frames, staggered). Nothing on the water. Wrecks / hidden units cast nothing.
 *  - HIGH / ULTRA keep their real shadow maps; there only a small, faint ambient-occlusion contact patch is drawn
 *    under each unit (no sun offset), so nothing is double-shadowed.
 *  - Only units within a tier radius of the camera focus are drawn (LOW 130 m … ULTRA 260 m), capped per tier.
 * Kill switch: ?cshadow=0 (also off with ?realism=0). API: LUNCBattle.contactShadows.getState().
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('cshadow') !== '0' && qs.get('realism') !== '0';

  // sun: full sun-angle shadows; ao: faint contact patch only (tier already has real shadow maps for units)
  var CAPS = {
    LOW: { n: 700, near: 130, every: 2, mode: 'sun' },
    MEDIUM: { n: 1400, near: 170, every: 1, mode: 'sun' },
    HIGH: { n: 2000, near: 220, every: 1, mode: 'ao' },
    ULTRA: { n: 2600, near: 260, every: 1, mode: 'ao' }
  };
  // per unit type: footprint width / length (m, before unit scale), body height used for the sun offset, darkness
  var KIND = {
    0: { w: 0.5, l: 0.5, h: 1.7, k: 0.42 },    // infantry
    1: { w: 2.4, l: 3.8, h: 1.6, k: 0.56 },     // MBT
    2: { w: 1.9, l: 3.5, h: 1.4, k: 0.52 },     // SPG
    3: { w: 1.6, l: 3.2, h: 0, k: 0.4, air: true },   // helicopter
    4: { w: 2.2, l: 2.8, h: 0, k: 0.36, air: true }   // jet
  };
  var SHORE_Z = 56, AIR_MAX = 120, MAX_STRETCH = 3.2;

  var THREE = null, mesh = null, geo = null, mat = null, capT = '', cap = CAPS.HIGH, sun = null, frame = 0, tierAcc = 0, last = 0;
  var state = { enabled: enabled, ready: false, tier: '', mode: '', cap: 0, drawn: 0, ground: 0, air: 0, skippedFar: 0, skippedWreck: 0, skippedWater: 0,
    sunElevDeg: 0, sunAzDeg: 0, skyK: null, strength: 0, stretch: 0, offX: 0, offZ: 0, weather: 'clear', night: 0, maxSlopeDeg: 0 };
  var _m, _q, _q2, _p, _s, _up, _n, _e, _c, _d;

  function E() { return LB.engine; }
  function H(x, z) { try { return E().terrainHeight(x, z) || 0; } catch (_) { return 0; } }
  function tierName() {
    try { var t = LB.quality.getEffectiveName(); if (E().mobile) t = 'LOW'; return CAPS[t] ? t : 'HIGH'; } catch (_) { return 'HIGH'; }
  }
  function weather() { try { return LB.v12extras.getOptions().weather || 'clear'; } catch (_) { return 'clear'; } }
  function findSun(scene) {
    var dirs = []; scene.traverse(function (o) { if (o.isDirectionalLight) dirs.push(o); });
    return dirs.filter(function (d) { return d.castShadow; })[0] || dirs[0] || null;
  }

  function build() {
    var e = E(); THREE = e.THREE;
    _m = new THREE.Matrix4(); _q = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _p = new THREE.Vector3(); _s = new THREE.Vector3();
    _up = new THREE.Vector3(0, 1, 0); _n = new THREE.Vector3(); _e = new THREE.Euler(); _c = new THREE.Color(); _d = new THREE.Vector3();
    geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    // soft rounded-rectangle shadow baked into a small canvas: white = untouched soil, dark core with a wide penumbra
    var tex = null;
    try {
      var S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; var g = cv.getContext('2d');
      var img = g.createImageData(S, S), D = img.data;
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1;
        var r = Math.pow(Math.pow(Math.abs(u), 3) + Math.pow(Math.abs(v), 3), 1 / 3);   // superellipse: boxy core, round corners
        var a = r >= 1 ? 0 : (r < 0.45 ? 1 : 1 - (r - 0.45) / 0.55); a = a * a * (3 - 2 * a);
        var c = Math.round(255 * (1 - a)), i = (y * S + x) * 4; D[i] = D[i + 1] = D[i + 2] = c; D[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    } catch (_) { tex = null; }
    // instance colour = 1 - darkness*(1 - texel): the texture is lerped toward white by the instance colour in the shader below
    mat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: false,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false, toneMapped: false });
    mat.onBeforeCompile = function (sh) {   // shadow strength per instance: mix(texel, white, 1 - k) with k in the instance colour's red
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
        '#ifdef USE_MAP\n vec4 texelColor = texture2D( map, vUv );\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n float csK = vColor.r;\n#else\n float csK = 1.0;\n#endif\n diffuseColor.rgb = mix( vec3( 1.0 ), texelColor.rgb, csK );\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '');
    };
    mat.name = 'contactShadows';
    sun = findSun(e.scene);
    alloc(tierName());
    state.ready = true;
  }
  function alloc(t) {
    var e = E(); capT = t; cap = CAPS[t];
    if (mesh) { e.scene.remove(mesh); mesh.dispose && mesh.dispose(); }
    mesh = new THREE.InstancedMesh(geo, mat, cap.n);
    mesh.name = 'contactShadows'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.instanceMatrix.setUsage && mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap.n * 3), 3);
    mesh.count = 0; e.scene.add(mesh);
    state.tier = t; state.cap = cap.n; state.mode = cap.mode;
  }

  // sun direction (towards the sun), elevation, and a global strength from night / weather
  function sunInfo() {
    var dx = 0.4, dy = 0.8, dz = 0.3;
    if (sun) { _d.copy(sun.position); if (sun.target) _d.sub(sun.target.position); if (_d.lengthSq() > 1e-6) { _d.normalize(); dx = _d.x; dy = _d.y; dz = _d.z; } }
    var elev = Math.asin(Math.max(-1, Math.min(1, dy)));
    var night = 0; state.skyK = null; try { var sl = LB.skyLight && LB.skyLight.getState(); if (sl && sl.active) { night = sl.night || 0; state.skyK = sl.k; } } catch (_) {}
    var wx = weather(), wk = wx === 'fog' ? 0.35 : wx === 'rain' ? 0.5 : wx === 'storm' ? 0.4 : 1;
    var sunUp = Math.max(0, Math.min(1, (elev * 57.3 - 2) / 10));   // fades as the sun sets below ~12°
    var direct = 0.7 + 0.3 * Math.min(1, Math.max(0, Math.sin(elev)) / 0.574);   // weaker direct sun at low elevation → lower-contrast shadows
    var strength = Math.max(0.12, (1 - night * 0.85) * wk * (0.35 + 0.65 * sunUp) * direct);
    var horiz = Math.hypot(dx, dz) || 1;
    var stretch = Math.min(MAX_STRETCH, 1 / Math.tan(Math.max(0.12, elev))) * wk * (1 - night) * sunUp;   // shadow length per metre of height
    state.sunElevDeg = +(elev * 57.3).toFixed(1); state.sunAzDeg = +(Math.atan2(dx, dz) * 57.3).toFixed(1); state.night = +night.toFixed(2); state.weather = wx;
    state.strength = +strength.toFixed(3); state.stretch = +stretch.toFixed(3);
    return { ax: -dx / horiz, az: -dz / horiz, stretch: stretch, strength: strength, elev: elev };
  }

  var idx = 0;
  function put(x, z, y, nx, ny, nz, yaw, w, l, k) {
    if (idx >= cap.n) return false;
    _p.set(x, y, z); _s.set(w, 1, l);
    _e.set(0, yaw, 0); _q.setFromEuler(_e); _q2.setFromUnitVectors(_up, _n.set(nx, ny, nz)); _q.premultiply(_q2);
    _m.compose(_p, _q, _s); mesh.setMatrixAt(idx, _m);
    _c.setRGB(k, k, k); mesh.setColorAt ? mesh.setColorAt(idx, _c) : mesh.instanceColor.setXYZ(idx, k, k, k);
    idx++; return true;
  }
  function normalAt(ud, x, z, force) {
    var cs = ud._cs || (ud._cs = { nx: 0, ny: 1, nz: 0, x: 1e9, z: 1e9, t: (Math.random() * 30) | 0 });
    cs.t++;
    if (force || (cs.t % 30) === 0 || Math.abs(cs.x - x) + Math.abs(cs.z - z) > 0.3) {   // re-sample after ~0.3 m of travel (berm slopes change fast)
      var d = 0.8, hx = (H(x + d, z) - H(x - d, z)) / (2 * d), hz = (H(x, z + d) - H(x, z - d)) / (2 * d);
      var L = Math.hypot(hx, 1, hz); cs.nx = -hx / L; cs.ny = 1 / L; cs.nz = -hz / L; cs.x = x; cs.z = z;
      var sl = Math.acos(Math.min(1, cs.ny)) * 57.3; if (sl > state.maxSlopeDeg) state.maxSlopeDeg = +sl.toFixed(1);
    }
    return cs;
  }
  function shade(u, S, fx, fz, near2) {
    var ud = u.userData, t = ud.utype != null ? ud.utype : ud.type, K = KIND[t];
    if (!K) return;
    if (ud.wreckUntil || ud.dead || !u.visible || u.scale.x < 0.05) { state.skippedWreck++; return; }
    var p = u.position, dfx = p.x - fx, dfz = p.z - fz;
    if (dfx * dfx + dfz * dfz > near2) { state.skippedFar++; return; }
    var sc = u.scale.x || 1, ao = cap.mode === 'ao';
    var w = K.w * sc, l = K.l * sc, yaw = u.rotation.y, k = K.k * S.strength, x = p.x, z = p.z;
    if (K.air) {
      var gy = H(x, z), alt = Math.max(0, p.y - gy);
      if (ao || alt > AIR_MAX || S.stretch <= 0.01 && alt > 4) { return; }
      x += S.ax * alt * S.stretch; z += S.az * alt * S.stretch;   // follow the sun ray down to the ground
      var f = alt / AIR_MAX; k *= (1 - f) * (1 - f) * 0.9; w *= 1 + f * 1.4; l *= 1 + f * 1.4;
      if (k < 0.02) return;
      state.air++;
    } else if (ao) {
      w *= 1.05; l *= 1.05; k *= 0.55; state.ground++;
    } else {
      // lay the shadow along the sun axis: the footprint projected onto (along, across) the sun direction, plus the
      // cast length height × stretch on the far side (centre shifts by half of it). Overlaps stay rare at this size.
      var ext = K.h * sc * S.stretch;
      if (ext > 0.05) {
        var syaw = Math.atan2(S.ax, S.az), dd = yaw - syaw, cd = Math.abs(Math.cos(dd)), sd = Math.abs(Math.sin(dd));
        var lenAlong = l * cd + w * sd, wAcross = w * cd + l * sd;
        if (t === 0) { wAcross = Math.min(wAcross, 0.5 * sc); lenAlong = Math.min(lenAlong, 0.5 * sc); }   // a soldier's body is a narrow column
        l = lenAlong + ext; w = wAcross * (1 + 0.06 * ext); yaw = syaw;   // penumbra widens a little with distance from the caster
        x += S.ax * ext * 0.5; z += S.az * ext * 0.5;
        k *= 1 / (1 + 0.05 * ext);   // long, low-sun shadows are softer and lighter (more skylight fill)
      }
      state.ground++;
    }
    if (z > SHORE_Z) { state.skippedWater++; return; }
    var cs = normalAt(ud, x, z, false);
    put(x, z, H(x, z) + 0.05, cs.nx, cs.ny, cs.nz, yaw, w, l, Math.min(0.6, k));
  }
  function update() {
    if (!enabled) return;
    var e = E(); if (!e || !e.THREE || !e.scene || !e.getArmies) return;
    if (!state.ready) { try { build(); } catch (err) { enabled = false; state.enabled = false; console.warn('[contact-shadows]', err); return; } }
    var now = performance.now(), dt = Math.min(0.25, (now - (last || now)) / 1000); last = now;
    tierAcc += dt; if (tierAcc > 2) { tierAcc = 0; var t = tierName(); if (t !== capT) alloc(t); if (!sun || !sun.parent) sun = findSun(e.scene); }
    if ((++frame % cap.every) !== 0) return;
    var A = e.getArmies(), S = sunInfo();
    var f = e.controls && e.controls.target ? e.controls.target : e.camera.position, near2 = cap.near * cap.near;
    idx = 0; state.ground = 0; state.air = 0; state.skippedFar = 0; state.skippedWreck = 0; state.skippedWater = 0;
    state.offX = +(S.ax * S.stretch).toFixed(3); state.offZ = +(S.az * S.stretch).toFixed(3);
    [A.bulls, A.bears].forEach(function (list) { if (list) for (var i = 0; i < list.length && idx < cap.n; i++) shade(list[i], S, f.x, f.z, near2); });
    mesh.count = idx; state.drawn = idx;
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  LB.contactShadows = {
    version: 'v12.0.72', isEnabled: function () { return enabled && state.ready; }, update: update,
    getState: function () { return Object.assign({}, state); },
    _mesh: function () { return mesh; }
  };
})(window);
