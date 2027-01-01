/* LUNC Battlefield v10 — sky, horizon and atmosphere (procedural, original)
 * - Gradient sky dome with sun glow + drifting procedural cloud bands (one draw call)
 * - Far ground skirt so the battlefield no longer ends in a black void
 * - Low-poly distant ridge ring that fades into haze
 * - Fog tuned to the sky horizon colour (aerial perspective)
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};

  var SKY_VERT = [
    'varying vec3 vDir;',
    'void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '  gl_Position = p.xyww; }'
  ].join('\n');

  var SKY_FRAG = [
    'uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor;',
    'uniform float time; uniform float clouds; uniform float horizonHaze; uniform vec3 cloudTint; varying vec3 vDir;',
    'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += vn(p) * a; p *= 2.03; a *= 0.5; } return s; }',
    'void main(){',
    '  vec3 d = normalize(vDir); float y = d.y;',
    '  float t = clamp(y, 0.0, 1.0);',
    '  vec3 col = mix(horizon, zenith, pow(t, 0.55));',
    '  col = mix(col, ground, 1.0 - smoothstep(-0.12, 0.0, y));',
    '  if (horizonHaze > 0.0) { float hz = pow(1.0 - clamp(abs(y), 0.0, 1.0), 5.5); col = mix(col, horizon * 1.18, hz * horizonHaze); }',
    '  float sd = max(dot(d, normalize(sunDir)), 0.0);',
    '  col += sunColor * (pow(sd, 6.0) * 0.28 + pow(sd, 64.0) * 0.6 + pow(sd, 900.0) * 6.0);',
    '  if (clouds > 0.0 && y > 0.0) {',
    '    vec2 uv = d.xz / (y + 0.18) * 1.6 + vec2(time * 0.006, time * 0.002);',
    '    float c = smoothstep(0.48, 0.82, fbm(uv));',
    '    float lit = 0.75 + 0.25 * pow(sd, 3.0);',
    '    col = mix(col, mix(horizon * 1.05, cloudTint, 0.55) * lit, c * clouds * smoothstep(0.0, 0.25, y));',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function seeded(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function create(opts) {
    var THREE = opts.THREE, scene = opts.scene, camera = opts.camera;
    var mobile = !!opts.mobile;
    var tier = opts.tier || 'HIGH';
    var group = new THREE.Group();
    group.name = 'atmosphere-v10';

    var deadx = false;
    try { var _q = new URLSearchParams(global.location.search); deadx = _q.get('deadx') === '1' || _q.get('finrow') === '1'; } catch (_) {}
    var palette = deadx ? {
      zenith: new THREE.Color(0x111922),
      horizon: new THREE.Color(0xaab9c7),
      ground: new THREE.Color(0x0c1117),
      sun: new THREE.Color(0xd2e2f0),
      fog: new THREE.Color(0x5d6d7c)
    } : {
      zenith: new THREE.Color(0x3d6a9a),
      horizon: new THREE.Color(0xd8c7a2),
      ground: new THREE.Color(0x6d6a55),
      sun: new THREE.Color(0xffd7a0),
      fog: new THREE.Color(0xb9b294)
    };
    // Sky shader colours are written directly (linear → output via sRGB in post or renderer)
    var sunDir = new THREE.Vector3(-0.55, 0.42, 0.25).normalize();

    var skyMat = new THREE.ShaderMaterial({
      uniforms: {
        zenith: { value: palette.zenith.clone().convertSRGBToLinear() },
        horizon: { value: palette.horizon.clone().convertSRGBToLinear() },
        ground: { value: palette.ground.clone().convertSRGBToLinear() },
        sunDir: { value: sunDir },
        sunColor: { value: palette.sun.clone().convertSRGBToLinear() },
        time: { value: 0 },
        clouds: { value: deadx ? (tier === 'LOW' ? 0.62 : 0.92) : (tier === 'LOW' ? 0.55 : 0.85) },
        horizonHaze: { value: deadx ? 0.52 : 0.0 },
        cloudTint: { value: new THREE.Color(deadx ? 0x3b4856 : 0xfff5e6).convertSRGBToLinear() }
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false
    });
    // r128 ShaderMaterial skips output encoding — convert in-shader when drawing straight to screen
    var directToScreen = !(LB.postfx && LB.postfx.isActive && LB.postfx.isActive());
    function patchEncoding(toScreen) {
      skyMat.fragmentShader = toScreen
        ? SKY_FRAG.replace('gl_FragColor = vec4(col, 1.0);', 'gl_FragColor = vec4(pow(max(col, 0.0), vec3(1.0/2.2)), 1.0);')
        : SKY_FRAG;
      skyMat.needsUpdate = true;
    }
    patchEncoding(directToScreen);
    var sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    sky.name = 'sky';
    group.add(sky);

    // Far ground skirt — sits just under the battlefield and dissolves into fog
    var Mats = LB.materials;
    var PT = LB.proctex;
    var skirtMat = new THREE.MeshStandardMaterial({
      color: deadx ? 0x1b2229 : 0x55603f, roughness: 1, metalness: 0,
      map: PT ? PT.groundDetail(THREE, 60, 60) : null
    });
    var skirt = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1), skirtMat);
    skirt.rotation.x = -Math.PI / 2;
    skirt.position.y = -0.55;
    skirt.receiveShadow = false;
    skirt.name = 'ground-skirt';
    group.add(skirt);

    // v12.0.93: Realistic multi-octave FBM heightfield mountain range (replaces flat triangle ridges)
    function fbmAngle(a, seed) {
      var v = 0, amp = 0.5, freq = 2.0;
      for (var o = 0; o < 5; o++) {
        v += amp * (0.5 + 0.5 * Math.sin(a * freq + seed * (o + 1) * 1.73 + Math.cos(a * (freq * 0.61) - seed)));
        freq *= 2.08; amp *= 0.48;
      }
      return v;
    }
    function ridge(radius, height, baseHex, peakHex, seed, segs) {
      var hSegs = mobile ? 4 : 8;
      var geo = new THREE.CylinderGeometry(radius * 0.94, radius * 1.06, height, segs, hSegs, true);
      var pos = geo.attributes.position;
      var colors = new Float32Array(pos.count * 3);
      var cBase = new THREE.Color(baseHex), cRock = new THREE.Color(deadx ? 0x2a343e : 0x4d534b), cPeak = new THREE.Color(peakHex), tmp = new THREE.Color();
      for (var i = 0; i < pos.count; i++) {
        var vy = pos.getY(i);
        var t = (vy + height * 0.5) / height; // 0 = base, 1 = ridge crest
        var a = Math.atan2(pos.getZ(i), pos.getX(i));
        var hNoise = fbmAngle(a, seed);
        var ridgeH = height * (0.22 + 0.88 * Math.pow(hNoise, 1.25));
        // Displace radially for realistic sloping mountain flanks instead of a vertical wall
        var flank = (1.0 - t) * (12.0 + 18.0 * hNoise);
        var rad = Math.hypot(pos.getX(i), pos.getZ(i));
        var nx = pos.getX(i) / (rad || 1), nz = pos.getZ(i) / (rad || 1);
        pos.setX(i, pos.getX(i) - nx * flank);
        pos.setZ(i, pos.getZ(i) - nz * flank);
        pos.setY(i, -height * 0.5 + t * ridgeH);
        tmp.copy(cBase).lerp(cRock, Math.min(1, t * 1.35)).lerp(cPeak, Math.max(0, (t - 0.58) * 2.1));
        colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, metalness: 0, side: THREE.DoubleSide });
      var mesh = new THREE.Mesh(geo, m);
      mesh.position.y = height * 0.45 - 2.2;
      mesh.name = 'fbm-mountain-ridge';
      return mesh;
    }
    if (tier !== 'LOW' || !mobile) {
      group.add(ridge(225, 30, deadx ? 0x1c252d : 0x34442e, deadx ? 0x2e3b47 : 0x626b66, 1.7, mobile ? 56 : 144));
    }
    group.add(ridge(315, 52, deadx ? 0x24303a : 0x3f4e45, deadx ? 0x3a4854 : 0x7b8588, 4.1, mobile ? 48 : 128));

    // Dead Exchange ground-hugging height fog cards (low-cost volumetric haze near the street)
    var heightFogCards = [];
    if (deadx) {
      var fc = document.createElement('canvas'); fc.width = 128; fc.height = 128;
      var fg = fc.getContext('2d');
      var fgr = fg.createRadialGradient(64, 64, 4, 64, 64, 62);
      fgr.addColorStop(0, 'rgba(154,168,182,0.52)');
      fgr.addColorStop(0.55, 'rgba(125,140,154,0.22)');
      fgr.addColorStop(1, 'rgba(125,140,154,0)');
      fg.fillStyle = fgr; fg.fillRect(0, 0, 128, 128);
      var fogTex = new THREE.CanvasTexture(fc);
      var nCards = (tier === 'LOW' || mobile) ? 2 : 6;
      var cardGeo = new THREE.PlaneGeometry(58, 13);
      for (var ci = 0; ci < nCards; ci++) {
        var cm = new THREE.MeshBasicMaterial({
          map: fogTex, transparent: true, opacity: (tier === 'LOW' || mobile) ? 0.09 : (0.08 + (ci % 2) * 0.03),
          depthWrite: false, side: THREE.DoubleSide, fog: true
        });
        var card = new THREE.Mesh(cardGeo, cm);
        var cx = -42 + ci * (nCards > 2 ? 17 : 84);
        var cz = (ci % 2 === 0 ? -1 : 1) * (16 + (ci % 3) * 8);
        card.position.set(cx, 3.4 + (ci % 2) * 1.1, cz);
        card.rotation.y = (ci % 2 === 0 ? 0.25 : -0.25) + ci * 0.4;
        card.userData = { baseX: cx, baseZ: cz, phase: ci * 1.37 };
        card.name = 'deadx-height-fog-' + ci;
        group.add(card);
        heightFogCards.push(card);
      }
    }

    scene.add(group);

    // Fog + background matched to horizon haze
    scene.background = palette.fog.clone();
    var fogDensity = mobile ? 0.0046 : 0.0038;
    scene.fog = deadx
      ? new THREE.FogExp2(palette.fog.getHex(), fogDensity)
      : new THREE.Fog(palette.fog.getHex(), mobile ? 95 : 115, mobile ? 320 : 400);
    if (camera) {
      camera.far = Math.max(camera.far, 900);
      camera.updateProjectionMatrix();
    }

    var lastScreenMode = directToScreen;
    function update(dt, now, cam) {
      skyMat.uniforms.time.value = now || 0;
      if (cam) sky.position.copy(cam.position);
      var toScreen = !(LB.postfx && LB.postfx.isActive && LB.postfx.isActive());
      if (toScreen !== lastScreenMode) { lastScreenMode = toScreen; patchEncoding(toScreen); }
      if (heightFogCards.length) {
        var t = now || 0;
        for (var hi = 0; hi < heightFogCards.length; hi++) {
          var hc = heightFogCards[hi];
          hc.position.x = hc.userData.baseX + Math.sin(t * 0.09 + hc.userData.phase) * 3.2;
          hc.position.z = hc.userData.baseZ + Math.cos(t * 0.07 + hc.userData.phase) * 2.1;
        }
      }
    }

    return {
      group: group, sky: sky, sunDir: sunDir, palette: palette, update: update, deadExchange: deadx, heightFogCount: heightFogCards.length,
      fog: { fogColor: palette.fog.getHex(), background: palette.fog.getHex(), exp2: deadx, density: deadx ? fogDensity : null }
    };
  }

  /** Small equirect canvas of the same sky (for PMREM image-based lighting) */
  function makeEquirect(THREE, atmo) {
    var W = 256, H = 128;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var pal = atmo.palette;
    function css(col, k) { var cc = col.clone().multiplyScalar((k || 1) * 0.6); /* IBL kept subtle — sun stays the key light */ return 'rgb(' + Math.min(255, cc.r * 255 | 0) + ',' + Math.min(255, cc.g * 255 | 0) + ',' + Math.min(255, cc.b * 255 | 0) + ')'; }
    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, css(pal.zenith));
    grd.addColorStop(0.42, css(pal.horizon, 0.95));
    grd.addColorStop(0.5, css(pal.horizon, 0.85));
    grd.addColorStop(0.56, css(pal.ground, 0.8));
    grd.addColorStop(1, css(pal.ground, 0.45));
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // sun glow at sunDir
    var d = atmo.sunDir;
    var u = 0.5 + Math.atan2(d.z, d.x) / (2 * Math.PI);
    var v = 0.5 - Math.asin(d.y) / Math.PI;
    var sx = (1 - u) * W, sy = v * H;
    var sg = g.createRadialGradient(sx, sy, 0, sx, sy, 40);
    var isDx = !!atmo.deadExchange;
    sg.addColorStop(0, isDx ? 'rgba(205,222,238,0.85)' : 'rgba(255,240,210,1)');
    sg.addColorStop(0.15, isDx ? 'rgba(165,186,206,0.45)' : 'rgba(255,220,170,0.6)');
    sg.addColorStop(1, isDx ? 'rgba(165,186,206,0)' : 'rgba(255,220,170,0)');
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    var t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  LB.atmosphere = { create: create, makeEquirect: makeEquirect };
})(window);
