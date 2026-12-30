/* LUNC Battlefield v12.0.87 — Dead Exchange Slice 2: Wet Reflective Streets (PC-first realism).
 * Visual layer only: never touches market data, armies, frontline or DataTruth labels.
 * - Dark low-roughness wet asphalt boulevard along the central front (z = 0) with crosswalks & lane lines
 * - 512x512 procedural PBR albedo, puddle-masked roughness, and aggregate-vs-flat-puddle normal maps
 * - Stretched blurred additive reflection streaks under active fires & street light anchors (all tiers)
 * - Quarter-resolution planar reflection rendered every other frame on HIGH/ULTRA desktop, blended via
 *   puddle mask + Fresnel grazing angle + subtle ripple distortion
 * Kill switch: ?wetstreets=0 (also respects ?deadx=0 for baseline dry look if desired). */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('wetstreets') !== '0';

  var THREE = null, root = null, built = false, frame = 0;
  var avenueMesh = null, reflMesh = null, reflRT = null, reflCam = null, reflMat = null;
  var puddleTex = null, streaks = [], streakGroup = null;
  var planeY = 0.06, rtW = 0, rtH = 0;
  var stats = { enabled: enabled, built: false, pbrMaps: false, streaks: 0, planarActive: false, planarSize: '0x0', puddles: true };

  function E() { return LB.engine; }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function tier() { try { return LB.quality.getEffectiveName(); } catch (_) { return 'HIGH'; } }
  function isHighDesktop() {
    var t = tier();
    var mob = !!(E() && E().mobile) || global.innerWidth < 760;
    return !mob && (t === 'HIGH' || t === 'ULTRA');
  }

  // Deterministic value noise for puddle mask & asphalt grit
  function h2(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vn(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y) { return vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.30 + vn(x * 4.3, y * 4.3) * 0.15; }

  function buildPbrMaps() {
    var S = 512;
    var cAlb = document.createElement('canvas'); cAlb.width = cAlb.height = S;
    var cRgh = document.createElement('canvas'); cRgh.width = cRgh.height = S;
    var cNrm = document.createElement('canvas'); cNrm.width = cNrm.height = S;
    var cPud = document.createElement('canvas'); cPud.width = cPud.height = S;
    var gA = cAlb.getContext('2d'), gR = cRgh.getContext('2d'), gN = cNrm.getContext('2d'), gP = cPud.getContext('2d');
    var imgA = gA.createImageData(S, S), imgR = gR.createImageData(S, S), imgN = gN.createImageData(S, S), imgP = gP.createImageData(S, S);
    var heightBuf = new Float32Array(S * S);
    var pudBuf = new Float32Array(S * S);

    for (var y = 0; y < S; y++) {
      var v = y / S;
      // Tire tracks along v = 0.30 and 0.70 (across road width Z)
      var track = Math.exp(-Math.pow((v - 0.30) * 9.5, 2)) + Math.exp(-Math.pow((v - 0.70) * 9.5, 2));
      for (var x = 0; x < S; x++) {
        var u = x / S;
        var idx = y * S + x;
        var nLarge = fbm(u * 10.0, v * 5.0);
        var nFine = h2(x * 0.73, y * 0.73);
        // Puddle mask: smooth pools biased into wheel tracks and low patches
        var pRaw = nLarge + track * 0.18 - 0.56;
        var puddle = Math.max(0, Math.min(1, pRaw * 5.2));
        pudBuf[idx] = puddle;

        // Height for normal map (flat inside puddles, gritty on damp asphalt)
        var grit = (nFine * 0.65 + vn(u * 48, v * 96) * 0.35);
        heightBuf[idx] = grit * (1 - puddle * 0.94);

        // Albedo: dark charcoal-slate wet asphalt, even darker in puddles
        var base = (24 + grit * 20) * (1 - puddle * 0.42) * (1 - track * 0.12);
        var p4 = idx * 4;
        imgA.data[p4]     = Math.max(8, Math.min(255, base * 0.88 | 0));
        imgA.data[p4 + 1] = Math.max(10, Math.min(255, base * 0.96 | 0));
        imgA.data[p4 + 2] = Math.max(13, Math.min(255, base * 1.12 | 0));
        imgA.data[p4 + 3] = 255;

        // Roughness: puddles ~0.04 (mirror), damp tracks ~0.24, damp asphalt ~0.62
        var rgh = (0.64 - track * 0.24) * (1 - puddle) + 0.04 * puddle;
        var rByte = Math.max(8, Math.min(255, (rgh * 255) | 0));
        imgR.data[p4] = imgR.data[p4 + 1] = imgR.data[p4 + 2] = rByte; imgR.data[p4 + 3] = 255;

        var pByte = Math.max(0, Math.min(255, (puddle * 255) | 0));
        imgP.data[p4] = imgP.data[p4 + 1] = imgP.data[p4 + 2] = pByte; imgP.data[p4 + 3] = 255;
      }
    }
    // Sobel-lite normal map from heightBuf
    for (var ny = 0; ny < S; ny++) {
      var ym = (ny - 1 + S) % S, yp = (ny + 1) % S;
      for (var nx = 0; nx < S; nx++) {
        var xm = (nx - 1 + S) % S, xp = (nx + 1) % S;
        var dx = (heightBuf[ny * S + xp] - heightBuf[ny * S + xm]) * 2.2;
        var dy = (heightBuf[yp * S + nx] - heightBuf[ym * S + nx]) * 2.2;
        var inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        var p4n = (ny * S + nx) * 4;
        imgN.data[p4n]     = (((-dx * inv) * 0.5 + 0.5) * 255) | 0;
        imgN.data[p4n + 1] = (((-dy * inv) * 0.5 + 0.5) * 255) | 0;
        imgN.data[p4n + 2] = (((inv) * 0.5 + 0.5) * 255) | 0;
        imgN.data[p4n + 3] = 255;
      }
    }
    gA.putImageData(imgA, 0, 0);
    gR.putImageData(imgR, 0, 0);
    gN.putImageData(imgN, 0, 0);
    gP.putImageData(imgP, 0, 0);

    // Draw subtle worn road markings along u (road length X), centered at v = 0.5
    gA.fillStyle = 'rgba(186, 148, 54, 0.58)';
    gA.fillRect(0, S * 0.484, S, S * 0.012);
    gA.fillRect(0, S * 0.504, S, S * 0.012);
    gA.fillStyle = 'rgba(185, 198, 210, 0.36)';
    gA.fillRect(0, S * 0.055, S, S * 0.014);
    gA.fillRect(0, S * 0.931, S, S * 0.014);

    function wrap(c, srgb) {
      var t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(14, 1);
      t.anisotropy = 4;
      if (srgb && THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
      return t;
    }
    return {
      albedo: wrap(cAlb, true),
      roughness: wrap(cRgh, false),
      normal: wrap(cNrm, false),
      puddle: wrap(cPud, false)
    };
  }

  function makeStreakTex() {
    var c = document.createElement('canvas'); c.width = 64; c.height = 128;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 64, 2, 32, 64, 58);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.32, 'rgba(255,255,255,0.48)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.12)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    return new THREE.CanvasTexture(c);
  }

  function buildAvenueGeo(len, width, segX, segZ, yOff) {
    var geo = new THREE.PlaneGeometry(len, width, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var ySum = 0;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var y = H(x, z) + yOff;
      pos.setY(i, y);
      ySum += y;
    }
    planeY = ySum / Math.max(1, pos.count);
    geo.computeVertexNormals();
    return geo;
  }

  function build() {
    THREE = E().THREE;
    root = new THREE.Group();
    root.name = 'deadx-wet-streets';

    var maps = buildPbrMaps();
    puddleTex = maps.puddle;
    stats.pbrMaps = true;

    // 1. Central Dead Exchange Wet Avenue (z = 0, x = -74..74, width 7.6 m)
    var aveGeo = buildAvenueGeo(148, 7.6, 64, 6, 0.055);
    var aveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: maps.albedo,
      roughnessMap: maps.roughness,
      normalMap: maps.normal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 1.0,
      metalness: 0.14,
      envMapIntensity: 1.45,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    avenueMesh = new THREE.Mesh(aveGeo, aveMat);
    avenueMesh.name = 'deadx-wet-avenue';
    avenueMesh.receiveShadow = true;
    root.add(avenueMesh);

    // Crosswalk stripes at x = -22, 0, +22
    var cwMat = new THREE.MeshStandardMaterial({
      color: 0xb8c4cf, roughness: 0.35, metalness: 0.06, transparent: true, opacity: 0.52,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    [-22, 0, 22].forEach(function (cx) {
      for (var s = -3; s <= 3; s++) {
        var cz = s * 0.95;
        var stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.42), cwMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(cx, H(cx, cz) + 0.072, cz);
        root.add(stripe);
      }
    });

    // 2. Stretched blurred additive reflection streaks (all tiers)
    streakGroup = new THREE.Group();
    streakGroup.name = 'deadx-wet-streaks';
    var stTex = makeStreakTex();
    var stGeo = new THREE.PlaneGeometry(1, 1);
    stGeo.rotateX(-Math.PI / 2);
    var t = tier();
    var maxStreaks = t === 'LOW' ? 6 : t === 'MEDIUM' ? 12 : t === 'ULTRA' ? 26 : 18;
    // Anchored warm orange fire streaks + cool cyan/red/amber exchange sign spill along the wet boulevard
    var anchors = [
      { x: -16, z: -2.4, col: 0xff6e24, sx: 6.5, sz: 2.2, op: 0.36 },
      { x:  14, z:  2.3, col: 0xff5a1f, sx: 7.0, sz: 2.4, op: 0.34 },
      { x:  -5, z:  2.6, col: 0xffaa33, sx: 5.5, sz: 1.8, op: 0.28 },
      { x:   6, z: -2.5, col: 0x3ec8ff, sx: 6.0, sz: 1.9, op: 0.26 },
      { x: -28, z:  2.2, col: 0xff4238, sx: 5.8, sz: 1.8, op: 0.26 },
      { x:  28, z: -2.2, col: 0xffc844, sx: 5.8, sz: 1.9, op: 0.28 },
      { x: -38, z: -2.3, col: 0x45e0a8, sx: 5.2, sz: 1.7, op: 0.22 },
      { x:  38, z:  2.3, col: 0xff5040, sx: 5.2, sz: 1.7, op: 0.22 },
      { x: -10, z:  0.0, col: 0xff7c2e, sx: 8.5, sz: 2.6, op: 0.24 },
      { x:  10, z:  0.0, col: 0x62b8ff, sx: 8.0, sz: 2.4, op: 0.20 },
      { x: -48, z:  1.8, col: 0xff9438, sx: 5.5, sz: 1.8, op: 0.20 },
      { x:  48, z: -1.8, col: 0xff6633, sx: 5.5, sz: 1.8, op: 0.20 }
    ];
    for (var i = 0; i < maxStreaks; i++) {
      var a = anchors[i % anchors.length];
      var jitter = i >= anchors.length ? ((i - anchors.length) * 3.1 - 12) : 0;
      var sx = a.x + jitter;
      var sz = a.z * (i >= anchors.length ? -0.7 : 1);
      var sm = new THREE.MeshBasicMaterial({
        map: stTex, color: a.col, transparent: true, opacity: a.op,
        blending: THREE.AdditiveBlending, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
      });
      var m = new THREE.Mesh(stGeo, sm);
      m.position.set(sx, H(sx, sz) + 0.082, sz);
      m.scale.set(a.sx, 1, a.sz);
      m.userData = { baseOp: a.op, baseSx: a.sx, phase: i * 1.13 };
      streakGroup.add(m);
      streaks.push(m);
    }
    root.add(streakGroup);
    stats.streaks = streaks.length;

    // 3. Quarter-res planar reflection overlay (HIGH/ULTRA desktop only)
    var reflGeo = buildAvenueGeo(148, 7.4, 48, 4, 0.068);
    reflMat = new THREE.ShaderMaterial({
      uniforms: {
        tRefl: { value: null },
        tPuddle: { value: puddleTex },
        uTime: { value: 0 },
        uStrength: { value: 0.52 }
      },
      vertexShader: [
        'varying vec2 vUv; varying vec4 vClip; varying vec3 vWorldPos;',
        'void main(){',
        '  vUv = uv;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vClip = projectionMatrix * viewMatrix * wp;',
        '  gl_Position = vClip;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D tRefl; uniform sampler2D tPuddle; uniform float uTime; uniform float uStrength;',
        'varying vec2 vUv; varying vec4 vClip; varying vec3 vWorldPos;',
        'void main(){',
        '  vec2 pUv = vec2(vUv.x * 14.0, vUv.y);',
        '  float pud = texture2D(tPuddle, pUv).r;',
        '  if (pud < 0.05) discard;',
        '  vec2 ndc = (vClip.xy / max(vClip.w, 1e-4)) * 0.5 + 0.5;',
        '  vec2 rUv = vec2(ndc.x, 1.0 - ndc.y);',
        '  float rip = sin(vWorldPos.x * 1.9 + uTime * 2.2) * 0.0025 + cos(vWorldPos.z * 2.7 - uTime * 1.7) * 0.002;',
        '  vec3 col = texture2D(tRefl, clamp(rUv + vec2(rip, rip * 0.6), 0.002, 0.998)).rgb;',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.4);',
        '  float alpha = clamp(pud * (0.28 + 0.62 * fres) * uStrength, 0.0, 0.72);',
        '  gl_FragColor = vec4(col * 0.92, alpha);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    reflMesh = new THREE.Mesh(reflGeo, reflMat);
    reflMesh.name = 'deadx-planar-reflection';
    reflMesh.visible = false;
    root.add(reflMesh);

    E().scene.add(root);
    built = true;
    stats.built = true;
  }

  function ensurePlanarRT() {
    var renderer = E() && E().renderer;
    if (!renderer) return false;
    if (!isHighDesktop()) {
      if (reflRT) { reflRT.dispose(); reflRT = null; rtW = rtH = 0; }
      if (reflMesh) reflMesh.visible = false;
      stats.planarActive = false; stats.planarSize = '0x0';
      return false;
    }
    var sz = new THREE.Vector2();
    renderer.getDrawingBufferSize(sz);
    var nw = Math.max(64, (sz.x >> 2) | 0), nh = Math.max(64, (sz.y >> 2) | 0);
    if (!reflRT || nw !== rtW || nh !== rtH) {
      if (reflRT) reflRT.dispose();
      rtW = nw; rtH = nh;
      reflRT = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false
      });
      reflRT.texture.generateMipmaps = false;
      if (reflMat) reflMat.uniforms.tRefl.value = reflRT.texture;
    }
    if (!reflCam) reflCam = new THREE.PerspectiveCamera();
    stats.planarActive = true;
    stats.planarSize = rtW + 'x' + rtH;
    return true;
  }

  function renderPlanarPass() {
    var eng = E();
    if (!eng || !eng.renderer || !eng.scene || !eng.camera || !reflRT || !reflCam) return;
    var cam = eng.camera;
    reflCam.fov = cam.fov;
    reflCam.aspect = cam.aspect;
    reflCam.near = cam.near;
    reflCam.far = Math.min(cam.far, 260);
    reflCam.position.copy(cam.position);
    reflCam.position.y = 2 * planeY - cam.position.y;
    var lookTarget = (eng.controls && eng.controls.target) ? eng.controls.target.clone() : new THREE.Vector3(0, planeY, 0);
    lookTarget.y = 2 * planeY - lookTarget.y;
    reflCam.up.set(0, 1, 0);
    reflCam.lookAt(lookTarget);
    reflCam.updateProjectionMatrix();
    reflCam.updateMatrixWorld();

    var prevVis = reflMesh.visible;
    var prevAve = avenueMesh.visible;
    var prevTarget = eng.renderer.getRenderTarget();
    reflMesh.visible = false;
    avenueMesh.visible = false;
    try {
      eng.renderer.setRenderTarget(reflRT);
      eng.renderer.clear();
      eng.renderer.render(eng.scene, reflCam);
    } catch (_) {
    } finally {
      eng.renderer.setRenderTarget(prevTarget);
      avenueMesh.visible = prevAve;
      reflMesh.visible = true;
    }
  }

  function tick(dt) {
    if (!enabled) return;
    if (!built) {
      if (!E() || !E().scene || !E().THREE || !E().terrainHeight) return;
      try { build(); } catch (err) { console.warn('[wet-streets]', err); built = true; enabled = false; return; }
    }
    frame++;
    var t = performance.now() * 0.001;
    // Animate shimmer on additive reflection streaks
    for (var i = 0; i < streaks.length; i++) {
      var m = streaks[i], ud = m.userData;
      var pulse = 0.82 + 0.18 * Math.sin(t * 2.4 + ud.phase);
      m.material.opacity = ud.baseOp * pulse;
      m.scale.x = ud.baseSx * (0.94 + 0.06 * Math.cos(t * 1.9 + ud.phase));
    }
    // Quarter-res planar reflection every other frame on HIGH/ULTRA desktop
    if (ensurePlanarRT()) {
      if (reflMat) reflMat.uniforms.uTime.value = t;
      if (frame % 2 === 0) renderPlanarPass();
    }
  }

  LB.wetStreets = {
    version: 'v12.0.87',
    isEnabled: function () { return enabled; },
    tick: tick,
    getState: function () { return Object.assign({}, stats); }
  };
})(window);
