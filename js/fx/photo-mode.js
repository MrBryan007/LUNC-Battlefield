/* LUNC Battlefield v12.0.100 — CHARACTER PHOTO MODE (?photomode=0 kill switch)
 * Dedicated character close-up & photo mode for Hero Bull (BULL-01) and Hero Bear (BEAR-01).
 * Purely visual & cosmetic: never touches market data, frontline math, Moon Shot, Commander or DataTruth.
 * Features:
 *   - Rigged Soldier.glb base body (MIT/Mixamo) + high-detail sculpted anatomical hero head, neck & ears
 *   - MeshPhysicalMaterial skin with 1024x1024 micro-pore normal/roughness/albedo maps, sheen, clearcoat,
 *     and custom onBeforeCompile subsurface scattering (SSS) wrap-lighting + rim translucency
 *   - Multi-layer photoreal eyes (sclera, 512x512 radial iris, glossy cornea dome for crisp catchlights)
 *   - Alpha-tested strand-style hair, eyebrow, eyelash & beard cards
 *   - High-detail FAST ballistic helmet (contoured NVG shroud, ARC rails, fitted chinstrap), woven neck gaiter,
 *     MOLLE plate carrier with stitched faction patch, and brushed-metal PBR dog tags on 3D beaded chain
 *   - Studio 3-point key/fill/rim lighting + existing CC0 Poly Haven HDRI
 *   - Cinematic Vogel-disk Depth-of-Field (bokeh) post-pass (DepthTexture with graceful fallback),
 *     AgX-inspired film grade, vignette & 35mm grain (disabled cleanly on LOW tier)
 * Entry: top-right "Photo" HUD button or F6 key (default ON, never auto-entered; ?photomode=0 disables).
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var doc = global.document;
  var qs;
  try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('photomode') !== '0';

  var THREE = null;
  var active = false;
  var currentFaction = 'bull';
  var currentPreset = 'portrait';
  var heroes = { bull: null, bear: null };
  var heroRoot = null;
  var lightRig = null;
  var keyLight = null, fillLight = null, rimLight = null, underBounce = null;
  var savedCam = null;
  var savedLights = [];
  var orbitState = { yaw: 0.15, pitch: 0.02, dist: 0.86, targetY: 1.52, fov: 32, dragging: false, lastX: 0, lastY: 0 };
  var ui = { btn: null, panel: null };
  var settings = { aperture: 0.72, keyAngle: -38, grain: 0.024, dofEnabled: true };
  var clock = { last: 0, elapsed: 0 };

  var post = { inited: false, depthOk: false, rt: null, scene: null, cam: null, mat: null, w: 0, h: 0 };

  function E() { return LB.engine; }
  function tier() { try { return LB.quality.getEffectiveName(); } catch (_) { return 'HIGH'; } }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function seeded(s) {
    var x = Math.sin(s * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function gauss(dx, dy, sx, sy) {
    return Math.exp(-0.5 * ((dx * dx) / (sx * sx) + (dy * dy) / (sy * sy)));
  }

  function makeSkinTextures(faction) {
    var W = 512, Hh = 512;
    var isBull = faction === 'bull';

    var cA = doc.createElement('canvas'); cA.width = W; cA.height = Hh;
    var gA = cA.getContext('2d');
    var baseCol = isBull ? [164, 124, 102] : [172, 138, 120];
    gA.fillStyle = 'rgb(' + baseCol[0] + ',' + baseCol[1] + ',' + baseCol[2] + ')';
    gA.fillRect(0, 0, W, Hh);

    function radialZone(u, v, rx, ry, rgba) {
      gA.save();
      gA.translate(u * W, v * Hh);
      gA.scale(1, ry / rx);
      var gr = gA.createRadialGradient(0, 0, 0, 0, 0, rx * W);
      gr.addColorStop(0, rgba);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      gA.fillStyle = gr;
      gA.beginPath(); gA.arc(0, 0, rx * W, 0, Math.PI * 2); gA.fill();
      gA.restore();
    }

    radialZone(0.50, 0.52, 0.12, 0.08, isBull ? 'rgba(150,82,66,0.14)' : 'rgba(158,92,78,0.12)');
    radialZone(0.43, 0.54, 0.08, 0.065, 'rgba(148,80,66,0.12)');
    radialZone(0.57, 0.54, 0.08, 0.065, 'rgba(148,80,66,0.12)');
    radialZone(0.50, 0.37, 0.15, 0.08, 'rgba(162,96,68,0.22)');
    radialZone(0.452, 0.460, 0.032, 0.022, 'rgba(54,32,28,0.50)');
    radialZone(0.548, 0.460, 0.032, 0.022, 'rgba(54,32,28,0.50)');
    radialZone(0.452, 0.486, 0.036, 0.014, 'rgba(68,44,44,0.30)');
    radialZone(0.548, 0.486, 0.036, 0.014, 'rgba(68,44,44,0.30)');
    radialZone(0.448, 0.415, 0.042, 0.012, isBull ? 'rgba(28,18,12,0.70)' : 'rgba(44,38,32,0.58)');
    radialZone(0.552, 0.415, 0.042, 0.012, isBull ? 'rgba(28,18,12,0.70)' : 'rgba(44,38,32,0.58)');
    radialZone(0.488, 0.554, 0.010, 0.008, 'rgba(48,20,16,0.78)');
    radialZone(0.512, 0.554, 0.010, 0.008, 'rgba(48,20,16,0.78)');
    radialZone(0.50, 0.614, 0.042, 0.012, isBull ? 'rgba(128,78,72,0.52)' : 'rgba(136,86,80,0.48)');
    radialZone(0.50, 0.630, 0.038, 0.013, isBull ? 'rgba(142,88,80,0.48)' : 'rgba(150,96,88,0.45)');
    gA.strokeStyle = 'rgba(54,20,18,0.72)';
    gA.lineWidth = 3.0;
    gA.beginPath();
    gA.moveTo(0.464 * W, 0.622 * Hh);
    gA.quadraticCurveTo(0.50 * W, 0.625 * Hh, 0.536 * W, 0.622 * Hh);
    gA.stroke();

    // Rich beard / stubble shadow on jaw, chin & upper lip
    radialZone(0.50, 0.705, 0.135, 0.105, isBull ? 'rgba(30,22,18,0.55)' : 'rgba(50,46,44,0.36)');
    radialZone(0.50, 0.590, 0.046, 0.015, isBull ? 'rgba(32,22,16,0.50)' : 'rgba(54,48,46,0.30)');

    for (var i = 0; i < 800; i++) {
      var fu = 0.28 + seeded(i * 3.7 + (isBull ? 1 : 99)) * 0.44;
      var fv = 0.28 + seeded(i * 5.9 + 17) * 0.52;
      var fr = 0.8 + seeded(i * 9.3) * 2.8;
      var dark = seeded(i * 11.7) > 0.32;
      gA.fillStyle = dark ? 'rgba(96,54,36,0.13)' : 'rgba(222,178,150,0.09)';
      gA.beginPath(); gA.arc(fu * W, fv * Hh, fr, 0, Math.PI * 2); gA.fill();
    }
    radialZone(0.41, 0.55, 0.055, 0.032, 'rgba(62,48,36,0.18)');
    if (!isBull) {
      gA.strokeStyle = 'rgba(182,118,108,0.68)'; gA.lineWidth = 3.2;
      gA.beginPath(); gA.moveTo(0.420 * W, 0.505 * Hh); gA.lineTo(0.452 * W, 0.562 * Hh); gA.stroke();
    }

    var N = 512;
    var hBuf = new Float32Array(N * N);
    for (var y = 0; y < N; y++) {
      var v = y / N;
      for (var x = 0; x < N; x++) {
        var u = x / N;
        var faceMask = gauss(u - 0.5, v - 0.52, 0.16, 0.22);
        var noseMask = gauss(u - 0.5, v - 0.52, 0.042, 0.060);
        // Organic isotropic micro-pores (zero grid banding)
        var n1 = seeded(Math.floor(x * 0.5) * 19.3 + Math.floor(y * 0.5) * 73.1);
        var n2 = seeded(x * 13.7 + y * 97.3);
        var pore = Math.pow(n1, 3.0) * 0.85;
        var grain = (n2 - 0.5) * 0.16;
        var fhLine = gauss(u - 0.5, v - 0.36, 0.10, 0.032) * Math.sin(v * 230.0) * 0.18;
        var lipLine = gauss(u - 0.5, v - 0.622, 0.036, 0.014) * Math.sin(u * 460.0) * 0.24;
        hBuf[y * N + x] = -pore * (0.28 + 0.45 * faceMask + 0.40 * noseMask) + grain * 0.28 + fhLine + lipLine;
      }
    }

    var cN = doc.createElement('canvas'); cN.width = N; cN.height = N;
    var gN = cN.getContext('2d');
    var imgN = gN.createImageData(N, N);
    var dN = imgN.data;
    var strength = 0.78;
    for (var ny = 0; ny < N; ny++) {
      var ym = (ny - 1 + N) % N, yp = (ny + 1) % N;
      for (var nx = 0; nx < N; nx++) {
        var xm = (nx - 1 + N) % N, xp = (nx + 1) % N;
        var dx = (hBuf[ny * N + xp] - hBuf[ny * N + xm]) * strength;
        var dy = (hBuf[yp * N + nx] - hBuf[ym * N + nx]) * strength;
        var dz = 1.0;
        var inv = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
        var idx = (ny * N + nx) * 4;
        dN[idx]     = clamp(Math.round((-dx * inv * 0.5 + 0.5) * 255), 0, 255);
        dN[idx + 1] = clamp(Math.round((dy * inv * 0.5 + 0.5) * 255), 0, 255);
        dN[idx + 2] = clamp(Math.round((dz * inv * 0.5 + 0.5) * 255), 0, 255);
        dN[idx + 3] = 255;
      }
    }
    gN.putImageData(imgN, 0, 0);

    var cR = doc.createElement('canvas'); cR.width = N; cR.height = N;
    var gR = cR.getContext('2d');
    var imgR = gR.createImageData(N, N);
    var dR = imgR.data;
    for (var ry = 0; ry < N; ry++) {
      var rv = ry / N;
      for (var rx = 0; rx < N; rx++) {
        var ru = rx / N;
        var baseRough = 0.60;
        baseRough -= gauss(ru - 0.5, rv - 0.52, 0.030, 0.055) * 0.24;
        baseRough -= gauss(ru - 0.5, rv - 0.36, 0.090, 0.048) * 0.16;
        baseRough -= gauss(ru - 0.43, rv - 0.53, 0.044, 0.034) * 0.13;
        baseRough -= gauss(ru - 0.57, rv - 0.53, 0.044, 0.034) * 0.13;
        baseRough -= gauss(ru - 0.5, rv - 0.624, 0.036, 0.013) * 0.24;
        baseRough -= hBuf[ry * N + rx] * 0.06;
        var val = clamp(Math.round(baseRough * 255), 60, 225);
        var ri = (ry * N + rx) * 4;
        dR[ri] = dR[ri + 1] = dR[ri + 2] = val; dR[ri + 3] = 255;
      }
    }
    gR.putImageData(imgR, 0, 0);

    var map = new THREE.CanvasTexture(cA); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
    var normalMap = new THREE.CanvasTexture(cN); normalMap.anisotropy = 4;
    var roughnessMap = new THREE.CanvasTexture(cR); roughnessMap.anisotropy = 4;
    return { map: map, normalMap: normalMap, roughnessMap: roughnessMap };
  }

  function makeSkinMaterial(faction) {
    var tex = makeSkinTextures(faction);
    var mat = new THREE.MeshPhysicalMaterial({
      map: tex.map,
      normalMap: tex.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: tex.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.38,
      sheen: new THREE.Color(faction === 'bull' ? 0xe8b496 : 0xe2b8a6),
      envMapIntensity: 0.38
    });
    mat.onBeforeCompile = function (shader) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        [
          '#include <lights_fragment_end>',
          '{',
          '  vec3 sssN = normalize(normal);',
          '  vec3 sssV = normalize(vViewPosition);',
          '  float rimF = pow(1.0 - clamp(dot(sssN, sssV), 0.0, 1.0), 3.0);',
          '  vec3 sssTint = vec3(0.92, 0.28, 0.14);',
          '  reflectedLight.directDiffuse += diffuseColor.rgb * sssTint * (0.045 + 0.11 * rimF);',
          '  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.14, 0.05, 0.03) * rimF;',
          '}'
        ].join('\n')
      );
    };
    return mat;
  }

  function makeEyeTexture(faction) {
    var S = 512;
    var c = doc.createElement('canvas'); c.width = S; c.height = S;
    var g = c.getContext('2d');
    g.fillStyle = '#e8e0d8'; g.fillRect(0, 0, S, S);
    var radS = g.createRadialGradient(S * 0.5, S * 0.5, S * 0.16, S * 0.5, S * 0.5, S * 0.5);
    radS.addColorStop(0, 'rgba(235,228,220,0)');
    radS.addColorStop(0.55, 'rgba(210,162,155,0.25)');
    radS.addColorStop(1, 'rgba(170,98,92,0.55)');
    g.fillStyle = radS; g.fillRect(0, 0, S, S);

    var cx = S * 0.5, cy = S * 0.5, ir = S * 0.165;
    var irisGrad = g.createRadialGradient(cx, cy, ir * 0.26, cx, cy, ir);
    if (faction === 'bull') {
      irisGrad.addColorStop(0.0, '#2e180a'); irisGrad.addColorStop(0.35, '#7e4d20');
      irisGrad.addColorStop(0.74, '#56351a'); irisGrad.addColorStop(0.92, '#1e130c'); irisGrad.addColorStop(1.0, '#100a06');
    } else {
      irisGrad.addColorStop(0.0, '#1e2830'); irisGrad.addColorStop(0.35, '#6a8aa2');
      irisGrad.addColorStop(0.74, '#445e74'); irisGrad.addColorStop(0.92, '#18222c'); irisGrad.addColorStop(1.0, '#0d141a');
    }
    g.fillStyle = irisGrad;
    g.beginPath(); g.arc(cx, cy, ir, 0, Math.PI * 2); g.fill();

    for (var i = 0; i < 180; i++) {
      var a = (i / 180) * Math.PI * 2 + seeded(i * 3.1) * 0.03;
      var r0 = ir * (0.34 + seeded(i * 7.3) * 0.12);
      var r1 = ir * (0.84 + seeded(i * 5.7) * 0.10);
      g.strokeStyle = faction === 'bull'
        ? (i % 3 === 0 ? 'rgba(196,138,68,0.45)' : 'rgba(46,26,12,0.40)')
        : (i % 3 === 0 ? 'rgba(176,214,238,0.45)' : 'rgba(28,44,58,0.40)');
      g.lineWidth = 1.3 + seeded(i * 11.1) * 1.4;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
    g.fillStyle = '#060506';
    g.beginPath(); g.arc(cx, cy, ir * 0.35, 0, Math.PI * 2); g.fill();

    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }

  function makeHairStrandTextures(faction) {
    var S = 512;
    var cC = doc.createElement('canvas'); cC.width = S; cC.height = S;
    var gC = cC.getContext('2d');
    var cA = doc.createElement('canvas'); cA.width = S; cA.height = S;
    var gA = cA.getContext('2d');

    gC.fillStyle = faction === 'bull' ? '#1a120d' : '#2a2826'; gC.fillRect(0, 0, S, S);
    gA.fillStyle = '#000000'; gA.fillRect(0, 0, S, S);

    for (var i = 0; i < 240; i++) {
      var x0 = (0.06 + seeded(i * 3.7) * 0.88) * S;
      var bend = (seeded(i * 7.1) - 0.5) * 65;
      var len = (0.58 + seeded(i * 11.3) * 0.40) * S;
      var w = 1.8 + seeded(i * 5.3) * 3.5;
      var tone = seeded(i * 17.9);
      var col = faction === 'bull'
        ? (tone > 0.72 ? '#4d3826' : (tone > 0.30 ? '#2b1e14' : '#160f0a'))
        : (tone > 0.74 ? '#807970' : (tone > 0.34 ? '#4a4642' : '#242220'));
      var gr = gC.createLinearGradient(x0, 0, x0 + bend, len);
      gr.addColorStop(0, '#100c09'); gr.addColorStop(0.45, col); gr.addColorStop(1, col);
      gC.strokeStyle = gr; gC.lineWidth = w; gC.lineCap = 'round';
      gC.beginPath(); gC.moveTo(x0, 4); gC.quadraticCurveTo(x0 + bend * 0.45, len * 0.5, x0 + bend, len); gC.stroke();

      var ag = gA.createLinearGradient(x0, 0, x0 + bend, len);
      ag.addColorStop(0, 'rgba(255,255,255,0.35)');
      ag.addColorStop(0.18, 'rgba(255,255,255,0.98)');
      ag.addColorStop(0.75, 'rgba(255,255,255,0.88)');
      ag.addColorStop(1, 'rgba(255,255,255,0.0)');
      gA.strokeStyle = ag; gA.lineWidth = w * 1.15; gA.lineCap = 'round';
      gA.beginPath(); gA.moveTo(x0, 4); gA.quadraticCurveTo(x0 + bend * 0.45, len * 0.5, x0 + bend, len); gA.stroke();
    }

    var map = new THREE.CanvasTexture(cC); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
    var alphaMap = new THREE.CanvasTexture(cA); alphaMap.anisotropy = 4;
    return { map: map, alphaMap: alphaMap };
  }

  function makeWovenTextures(baseHex, scale) {
    var S = 256;
    var cC = doc.createElement('canvas'); cC.width = S; cC.height = S;
    var gC = cC.getContext('2d');
    var cN = doc.createElement('canvas'); cN.width = S; cN.height = S;
    var gN = cN.getContext('2d');
    gC.fillStyle = baseHex; gC.fillRect(0, 0, S, S);
    var imgN = gN.createImageData(S, S);
    var dN = imgN.data;
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var wx = Math.sin(x * scale) * 0.5;
        var wy = Math.sin(y * scale) * 0.5;
        var weave = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0) ? wx : wy;
        var idx = (y * S + x) * 4;
        dN[idx] = clamp(Math.round((weave * 0.45 + 0.5) * 255), 0, 255);
        dN[idx + 1] = clamp(Math.round(((-weave) * 0.45 + 0.5) * 255), 0, 255);
        dN[idx + 2] = 235; dN[idx + 3] = 255;
        if ((x + y) % 4 === 0) {
          gC.fillStyle = weave > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
          gC.fillRect(x, y, 2, 2);
        }
      }
    }
    gN.putImageData(imgN, 0, 0);
    var map = new THREE.CanvasTexture(cC); map.encoding = THREE.sRGBEncoding; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3);
    var normalMap = new THREE.CanvasTexture(cN); normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping; normalMap.repeat.set(3, 3);
    return { map: map, normalMap: normalMap };
  }

  function makeDogTagTextures(faction) {
    var W = 512, Hh = 256;
    var cC = doc.createElement('canvas'); cC.width = W; cC.height = Hh;
    var gC = cC.getContext('2d');
    var cB = doc.createElement('canvas'); cB.width = W; cB.height = Hh;
    var gB = cB.getContext('2d');
    gC.fillStyle = '#b4bcc4'; gC.fillRect(0, 0, W, Hh);
    gB.fillStyle = '#808080'; gB.fillRect(0, 0, W, Hh);
    for (var i = 0; i < 420; i++) {
      var yy = seeded(i * 4.3) * Hh;
      gC.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(35,42,48,0.16)';
      gC.lineWidth = 1;
      gC.beginPath(); gC.moveTo(0, yy); gC.lineTo(W, yy + (seeded(i * 9.1) - 0.5) * 4); gC.stroke();
      gB.strokeStyle = i % 2 === 0 ? 'rgba(165,165,165,0.35)' : 'rgba(90,90,90,0.35)';
      gB.beginPath(); gB.moveTo(0, yy); gB.lineTo(W, yy); gB.stroke();
    }
    var lines = faction === 'bull'
      ? ['LUNC // BULL-01', 'TERRA CLASSIC', 'FRONTLINE HQ', 'O POS · 2026']
      : ['LUNC // BEAR-01', 'TERRA CLASSIC', 'VANGUARD DIV', 'A NEG · 2026'];
    gC.font = 'bold 34px monospace';
    gB.font = 'bold 34px monospace';
    for (var li = 0; li < lines.length; li++) {
      gC.fillStyle = 'rgba(38,44,50,0.78)'; gC.fillText(lines[li], 54, 68 + li * 46);
      gC.fillStyle = 'rgba(245,250,255,0.58)'; gC.fillText(lines[li], 52, 66 + li * 46);
      gB.fillStyle = '#ffffff'; gB.fillText(lines[li], 52, 66 + li * 46);
    }
    var map = new THREE.CanvasTexture(cC); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
    var bumpMap = new THREE.CanvasTexture(cB); bumpMap.anisotropy = 4;
    return { map: map, bumpMap: bumpMap };
  }

  function makeFactionPatchTex(faction) {
    var S = 256;
    var c = doc.createElement('canvas'); c.width = S; c.height = S;
    var g = c.getContext('2d');
    g.fillStyle = '#181d19'; g.fillRect(0, 0, S, S);
    g.strokeStyle = faction === 'bull' ? '#22c55e' : '#ef4444';
    g.lineWidth = 12; g.strokeRect(10, 10, S - 20, S - 20);
    g.fillStyle = faction === 'bull' ? '#22c55e' : '#ef4444';
    if (faction === 'bull') {
      g.beginPath();
      g.moveTo(46, 76); g.quadraticCurveTo(60, 118, 92, 114);
      g.lineTo(164, 114); g.quadraticCurveTo(196, 118, 210, 76);
      g.quadraticCurveTo(208, 134, 174, 146); g.lineTo(154, 198);
      g.lineTo(102, 198); g.lineTo(82, 146);
      g.quadraticCurveTo(48, 134, 46, 76);
      g.fill();
    } else {
      for (var k = -1; k <= 1; k++) {
        g.beginPath();
        g.ellipse(128 + k * 42, 130 + Math.abs(k) * 10, 14, 54, k * 0.18, 0, Math.PI * 2);
        g.fill();
      }
    }
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  function buildSculptedHead(faction) {
    var headGroup = new THREE.Group();
    headGroup.name = 'hero-head-' + faction;
    var skinMat = makeSkinMaterial(faction);

    var geo = new THREE.SphereGeometry(0.118, 40, 32);
    var pos = geo.attributes.position;
    var uv = geo.attributes.uv;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      var len = Math.sqrt(x * x + y * y + z * z) || 1;
      var nx = x / len, ny = y / len, nz = z / len;
      var az = Math.atan2(nx, nz);
      var el = Math.asin(clamp(ny, -1, 1));
      uv.setXY(i, 0.5 + (az / (Math.PI * 2)), 1.0 - (0.5 - (el / Math.PI)));

      x *= 0.87; y *= 1.18; z *= 1.00;
      var front = Math.max(0, nz);
      if (ny < -0.1) {
        var jawT = clamp((-ny - 0.1) / 0.78, 0, 1);
        x *= (1.0 - jawT * 0.34);
        z += gauss(az, el + 0.72, 0.24, 0.22) * 0.020 * front;
        x += Math.sign(x) * gauss(Math.abs(az) - 0.62, el + 0.42, 0.22, 0.20) * 0.009;
      }
      if (front > 0.05) {
        z += gauss(az, el - 0.26, 0.42, 0.10) * 0.015 * front;
        var eyeL = gauss(az + 0.31, el - 0.11, 0.15, 0.11);
        var eyeR = gauss(az - 0.31, el - 0.11, 0.15, 0.11);
        z -= (eyeL + eyeR) * 0.024 * front;
        var chkL = gauss(az + 0.44, el + 0.06, 0.22, 0.15);
        var chkR = gauss(az - 0.44, el + 0.06, 0.22, 0.15);
        z += (chkL + chkR) * 0.014 * front;
        x += (chkR - chkL) * 0.007;
        z -= (gauss(az + 0.46, el + 0.27, 0.18, 0.14) + gauss(az - 0.46, el + 0.27, 0.18, 0.14)) * 0.008 * front;
        var noseBridge = gauss(az, el + 0.02, 0.090, 0.22);
        var noseTip = gauss(az, el + 0.135, 0.082, 0.082);
        var alarL = gauss(az + 0.11, el + 0.155, 0.058, 0.052);
        var alarR = gauss(az - 0.11, el + 0.155, 0.058, 0.052);
        var nostrilL = gauss(az + 0.075, el + 0.180, 0.036, 0.028);
        var nostrilR = gauss(az - 0.075, el + 0.180, 0.036, 0.028);
        z += (noseBridge * 0.019 + noseTip * 0.028 + (alarL + alarR) * 0.012 - (nostrilL + nostrilR) * 0.009) * front;
        y -= noseTip * 0.005;
        z -= gauss(az, el + 0.27, 0.045, 0.06) * 0.004 * front;
        var upLip = gauss(az, el + 0.365, 0.20, 0.040) * (1.0 - 0.22 * gauss(az, el + 0.35, 0.05, 0.03));
        var loLip = gauss(az, el + 0.435, 0.18, 0.044);
        var mouthSeam = gauss(az, el + 0.402, 0.20, 0.014);
        var chinCrease = gauss(az, el + 0.52, 0.18, 0.045);
        z += (upLip * 0.014 + loLip * 0.015 - mouthSeam * 0.009 - chinCrease * 0.007) * front;
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    var headMesh = new THREE.Mesh(geo, skinMat);
    headMesh.castShadow = true; headMesh.receiveShadow = true;
    headGroup.add(headMesh);

    [-1, 1].forEach(function (side) {
      var ear = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0075, 12, 20, Math.PI * 1.45), skinMat);
      ear.scale.set(0.65, 1.35, 0.58);
      ear.position.set(side * 0.098, -0.002, -0.012);
      ear.rotation.set(0.12, side * 1.28, side * -0.15);
      ear.castShadow = true;
      headGroup.add(ear);
      var lobe = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), skinMat);
      lobe.scale.set(0.55, 1.1, 0.7);
      lobe.position.set(side * 0.096, -0.024, -0.008);
      headGroup.add(lobe);
    });

    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.15, 32, 10), skinMat);
    neck.position.set(0, -0.155, -0.012);
    neck.castShadow = true; neck.receiveShadow = true;
    headGroup.add(neck);

    var eyeTex = makeEyeTexture(faction);
    var eyeMat = new THREE.MeshPhysicalMaterial({
      map: eyeTex, roughness: 0.12, metalness: 0.0, clearcoat: 0.90, clearcoatRoughness: 0.03, envMapIntensity: 1.5
    });
    var corneaMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, transparent: true, opacity: 0.15, roughness: 0.02, metalness: 0.0,
      clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.8, depthWrite: false
    });
    var lashMat = new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 0.7 });
    [-1, 1].forEach(function (side) {
      var eyeGrp = new THREE.Group();
      eyeGrp.position.set(side * 0.031, 0.013, 0.097);
      var ball = new THREE.Mesh(new THREE.SphereGeometry(0.0138, 28, 24), eyeMat);
      ball.rotation.y = -Math.PI * 0.5;
      eyeGrp.add(ball);
      var cornea = new THREE.Mesh(new THREE.SphereGeometry(0.0144, 24, 20), corneaMat);
      eyeGrp.add(cornea);
      var upHood = new THREE.Mesh(new THREE.SphereGeometry(0.0154, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), skinMat);
      upHood.rotation.set(0.24, side * 0.12, side * -0.08);
      upHood.position.set(0, 0.0012, 0.0012);
      eyeGrp.add(upHood);
      var lashLine = new THREE.Mesh(new THREE.TorusGeometry(0.0148, 0.0015, 6, 18, Math.PI * 0.95), lashMat);
      lashLine.rotation.set(0.22, side * 0.12, side * -0.08);
      lashLine.position.set(0, 0.0020, 0.0042);
      eyeGrp.add(lashLine);
      var loLid = new THREE.Mesh(new THREE.TorusGeometry(0.0144, 0.0030, 10, 20, Math.PI * 0.92), skinMat);
      loLid.rotation.set(-0.14, side * 0.15, Math.PI + 0.05 * side);
      loLid.position.set(0, -0.0032, 0.0020);
      eyeGrp.add(loLid);
      headGroup.add(eyeGrp);
    });

    var hairTex = makeHairStrandTextures(faction);
    var hairMat = new THREE.MeshStandardMaterial({
      map: hairTex.map, alphaMap: hairTex.alphaMap, alphaTest: 0.22,
      transparent: true, side: THREE.DoubleSide, roughness: 0.56, metalness: 0.05
    });

    function makeCurvedCard(w, h, bend) {
      var cg = new THREE.PlaneGeometry(w, h, 3, 5);
      var cp = cg.attributes.position;
      for (var k = 0; k < cp.count; k++) {
        var cy = cp.getY(k) / h;
        cp.setZ(k, -Math.pow(Math.max(0, cy + 0.5), 1.7) * bend);
      }
      cg.computeVertexNormals();
      return cg;
    }

    var browGeo = makeCurvedCard(0.020, 0.013, 0.003);
    [-1, 1].forEach(function (side) {
      for (var b = 0; b < 8; b++) {
        var t = b / 7;
        var card = new THREE.Mesh(browGeo, hairMat);
        card.position.set(side * (0.013 + t * 0.036), 0.029 + Math.sin(t * Math.PI) * 0.003, 0.115 - t * 0.014);
        card.rotation.set(0.10, side * (0.18 + t * 0.36), side * (-0.32 - t * 0.20));
        headGroup.add(card);
      }
    });

    var strandGeo = makeCurvedCard(0.028, 0.056, 0.016);
    for (var h = 0; h < 48; h++) {
      var ang = -Math.PI * 0.85 + (h / 47) * Math.PI * 1.7;
      var isFront = Math.abs(ang) < 0.85;
      var rad = isFront ? 0.110 : 0.108;
      var yH = isFront ? 0.058 : (0.022 - Math.abs(ang) * 0.016);
      var sc = new THREE.Mesh(strandGeo, hairMat);
      sc.position.set(Math.sin(ang) * rad, yH + (seeded(h * 4.1) - 0.5) * 0.012, Math.cos(ang) * rad);
      sc.rotation.set(0.22 + (seeded(h * 6.7) - 0.5) * 0.20, ang + (seeded(h * 9.3) - 0.5) * 0.26, (seeded(h * 11.7) - 0.5) * 0.32);
      sc.scale.set(0.82 + seeded(h * 2.3) * 0.52, isFront ? (0.58 + seeded(h * 8.1) * 0.32) : (0.85 + seeded(h * 5.9) * 0.42), 1);
      headGroup.add(sc);
    }

    var beardGeo = makeCurvedCard(0.024, faction === 'bull' ? 0.032 : 0.019, 0.008);
    var beardCount = faction === 'bull' ? 68 : 40;
    for (var bd = 0; bd < beardCount; bd++) {
      var bang = -1.16 + (bd / (beardCount - 1)) * 2.32;
      var row = bd % 3;
      var bY = -0.064 - row * 0.016 + Math.abs(bang) * 0.018;
      var bR = (0.100 - row * 0.007) * (1.0 - Math.abs(bang) * 0.06);
      var bCard = new THREE.Mesh(beardGeo, hairMat);
      bCard.position.set(Math.sin(bang) * bR * 0.88, bY, Math.cos(bang) * bR + 0.008);
      bCard.rotation.set(0.36 + row * 0.12, bang, (seeded(bd * 5.3) - 0.5) * 0.22);
      bCard.scale.set(0.88 + seeded(bd * 7.7) * 0.4, 0.85 + seeded(bd * 3.9) * 0.45, 1);
      headGroup.add(bCard);
    }
    var stacheGeo = makeCurvedCard(0.016, 0.015, 0.004);
    for (var ms = 0; ms < 13; ms++) {
      var mt = (ms / 12) * 2 - 1;
      var mCard = new THREE.Mesh(stacheGeo, hairMat);
      mCard.position.set(mt * 0.035, -0.032 - Math.abs(mt) * 0.005, 0.114 - Math.abs(mt) * 0.011);
      mCard.rotation.set(0.14, mt * 0.42, mt * -0.25);
      headGroup.add(mCard);
    }

    var helmCol = faction === 'bull' ? '#3a442f' : '#32363c';
    var kevlarTex = makeWovenTextures(helmCol, 1.45);
    var helmMat = new THREE.MeshStandardMaterial({
      map: kevlarTex.map, normalMap: kevlarTex.normalMap, normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.74, metalness: 0.08
    });
    var darkMetal = new THREE.MeshPhysicalMaterial({
      color: 0x22262a, metalness: 0.82, roughness: 0.36, clearcoat: 0.15, envMapIntensity: 1.15
    });

    // v12.0.102: tactical polarized ballistic glasses (reduces cartoon eye read, grounded operator look)
    var glassFrameMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.45, metalness: 0.35 });
    var lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d1216, roughness: 0.08, metalness: 0.25, clearcoat: 1.0, clearcoatRoughness: 0.04,
      transparent: true, opacity: 0.90, envMapIntensity: 1.8
    });
    var visorGrp = new THREE.Group();
    visorGrp.position.set(0, 0.014, 0.116);
    var lensL = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.022, 0.006), lensMat);
    lensL.position.set(-0.028, 0, -0.003); lensL.rotation.y = -0.18;
    var lensR = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.022, 0.006), lensMat);
    lensR.position.set(0.028, 0, -0.003); lensR.rotation.y = 0.18;
    var bridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.007), glassFrameMat);
    bridge.position.set(0, 0.004, 0.001);
    var browBar = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.004, 0.006), glassFrameMat);
    browBar.position.set(0, 0.012, -0.002);
    visorGrp.add(lensL, lensR, bridge, browBar);
    headGroup.add(visorGrp);

    var helmGroup = new THREE.Group();
    helmGroup.position.set(0, 0.026, -0.005);
    var shell = new THREE.Mesh(new THREE.SphereGeometry(0.130, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.54), helmMat);
    shell.scale.set(0.94, 1.02, 1.08);
    shell.rotation.x = -0.14;
    shell.castShadow = true; shell.receiveShadow = true;
    helmGroup.add(shell);

    var rimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.127, 0.0042, 8, 44), darkMetal);
    rimTrim.scale.set(0.94, 1.07, 1.0);
    rimTrim.rotation.x = Math.PI * 0.5 - 0.14;
    rimTrim.position.set(0, -0.011, 0.003);
    helmGroup.add(rimTrim);

    var shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.029, 0.048, 6), darkMetal);
    shroud.scale.set(1.0, 1.0, 0.32);
    shroud.position.set(0, 0.042, 0.130);
    shroud.rotation.x = -0.26;
    shroud.castShadow = true;
    helmGroup.add(shroud);
    var shroudRecess = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.012), new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.55, metalness: 0.72 }));
    shroudRecess.position.set(0, 0.042, 0.133);
    shroudRecess.rotation.x = -0.26;
    helmGroup.add(shroudRecess);

    [-1, 1].forEach(function (side) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.022, 0.112), darkMetal);
      rail.position.set(side * 0.119, 0.008, 0.004);
      rail.rotation.y = side * 0.14;
      rail.rotation.z = side * -0.14;
      helmGroup.add(rail);
    });

    var strapMat = new THREE.MeshStandardMaterial({ color: faction === 'bull' ? 0x2a3122 : 0x26292e, roughness: 0.88 });
    var chinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.098, -0.014, 0.012),
      new THREE.Vector3(-0.078, -0.086, 0.042),
      new THREE.Vector3(-0.036, -0.132, 0.068),
      new THREE.Vector3(0.0, -0.140, 0.072),
      new THREE.Vector3(0.036, -0.132, 0.068),
      new THREE.Vector3(0.078, -0.086, 0.042),
      new THREE.Vector3(0.098, -0.014, 0.012)
    ]);
    helmGroup.add(new THREE.Mesh(new THREE.TubeGeometry(chinCurve, 32, 0.0036, 6, false), strapMat));
    headGroup.add(helmGroup);

    return headGroup;
  }

  function buildHeroChestGear(faction) {
    var gear = new THREE.Group();
    gear.name = 'hero-gear-' + faction;
    var isBull = faction === 'bull';
    var fabricCol = isBull ? '#3a432e' : '#32363b';
    var fabricTex = makeWovenTextures(fabricCol, 1.9);
    var fabricMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map, normalMap: fabricTex.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.86, metalness: 0.02
    });
    var trimMat = new THREE.MeshStandardMaterial({
      color: isBull ? 0x293020 : 0x23262a, roughness: 0.84, metalness: 0.06
    });

    var gaiter1 = new THREE.Mesh(new THREE.TorusGeometry(0.080, 0.025, 16, 36), fabricMat);
    gaiter1.rotation.x = Math.PI * 0.5 + 0.14;
    gaiter1.position.set(0, 1.448, 0.008);
    gaiter1.castShadow = true; gaiter1.receiveShadow = true;
    gear.add(gaiter1);
    var gaiter2 = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.027, 16, 36), fabricMat);
    gaiter2.rotation.x = Math.PI * 0.5 + 0.18;
    gaiter2.position.set(0, 1.416, 0.014);
    gaiter2.castShadow = true; gaiter2.receiveShadow = true;
    gear.add(gaiter2);

    var shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.215, 0.36, 28), fabricMat);
    shoulders.scale.set(1.18, 1.0, 0.72);
    shoulders.position.set(0, 1.24, 0.0);
    shoulders.castShadow = true; shoulders.receiveShadow = true;
    gear.add(shoulders);

    var plate = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.33, 0.055), fabricMat);
    plate.position.set(0, 1.23, 0.135);
    plate.castShadow = true; plate.receiveShadow = true;
    gear.add(plate);
    for (var m = 0; m < 4; m++) {
      var strap = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.022, 0.012), trimMat);
      strap.position.set(0, 1.12 + m * 0.054, 0.165);
      gear.add(strap);
    }
    [-1, 1].forEach(function (side) {
      var sStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.16, 14), fabricMat);
      sStrap.scale.set(1.0, 1.0, 0.55);
      sStrap.position.set(side * 0.112, 1.365, 0.085);
      sStrap.rotation.x = 0.52;
      sStrap.rotation.z = side * -0.18;
      sStrap.castShadow = true;
      gear.add(sStrap);
    });

    var patchTex = makeFactionPatchTex(faction);
    var patch = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.072, 0.008),
      new THREE.MeshStandardMaterial({ map: patchTex, roughness: 0.78 })
    );
    patch.position.set(0.088, 1.318, 0.168);
    gear.add(patch);

    // Brushed-Metal PBR Dog Tags + 3D Beaded Ball-Chain
    var chainMat = new THREE.MeshPhysicalMaterial({
      color: 0xd0d7de, metalness: 0.95, roughness: 0.20, clearcoat: 0.4, clearcoatRoughness: 0.14, envMapIntensity: 1.9
    });
    var chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.076, 1.448, 0.024),
      new THREE.Vector3(-0.066, 1.418, 0.100),
      new THREE.Vector3(-0.034, 1.385, 0.162),
      new THREE.Vector3(-0.012, 1.360, 0.176),
      new THREE.Vector3(0.018, 1.385, 0.162),
      new THREE.Vector3(0.062, 1.418, 0.100),
      new THREE.Vector3(0.076, 1.448, 0.024)
    ]);
    var beadGeo = new THREE.SphereGeometry(0.0030, 8, 8);
    for (var bi = 0; bi <= 44; bi++) {
      var bead = new THREE.Mesh(beadGeo, chainMat);
      bead.position.copy(chainCurve.getPoint(bi / 44));
      gear.add(bead);
    }

    var tagTex = makeDogTagTextures(faction);
    var tagMat = new THREE.MeshPhysicalMaterial({
      map: tagTex.map, bumpMap: tagTex.bumpMap, bumpScale: 0.0018,
      metalness: 0.93, roughness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.16, envMapIntensity: 1.9
    });
    var tagGeo = new THREE.BoxGeometry(0.032, 0.054, 0.0022);
    var silencerMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.92 });
    var tag1 = new THREE.Mesh(tagGeo, tagMat);
    tag1.position.set(-0.014, 1.335, 0.176);
    tag1.rotation.set(-0.08, 0.06, -0.09);
    tag1.castShadow = true;
    gear.add(tag1);
    var sil1 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.057, 0.0016), silencerMat);
    sil1.position.copy(tag1.position); sil1.position.z -= 0.0005; sil1.rotation.copy(tag1.rotation);
    gear.add(sil1);

    var tag2 = new THREE.Mesh(tagGeo, tagMat);
    tag2.position.set(-0.001, 1.326, 0.172);
    tag2.rotation.set(-0.06, -0.10, 0.12);
    tag2.castShadow = true;
    gear.add(tag2);

    return gear;
  }

  function createHero(faction) {
    var container = new THREE.Group();
    container.name = 'photomode-hero-' + faction;

    var head = buildSculptedHead(faction);
    head.position.set(0, 1.615, 0.015);
    container.add(head);

    var gear = buildHeroChestGear(faction);
    container.add(gear);

    var rec = { group: container, head: head, gear: gear, mixer: null, glbLoaded: false };

    if (THREE.GLTFLoader) {
      new THREE.GLTFLoader().load('assets/models/vis2026/soldier_rigged.glb', function (gltf) {
        try {
          var body = gltf.scene;
          body.scale.setScalar(0.96);
          body.position.set(0, 0, -0.02);
          body.traverse(function (o) {
            if (o.isMesh) {
              o.castShadow = true; o.receiveShadow = true;
              if (LB.kitCamo && LB.kitCamo.applyToMaterial && o.material) {
                try { LB.kitCamo.applyToMaterial(o.material, faction, 0); } catch (_) {}
              }
            }
          });
          body.traverse(function (b) {
            if (b.isBone && /head/i.test(b.name)) b.scale.setScalar(0.01);
          });
          container.add(body);
          var clips = gltf.animations || [];
          var idle = clips.find(function (c) { return /idle/i.test(c.name || ''); }) || clips[0];
          if (idle) {
            var mixer = new THREE.AnimationMixer(body);
            mixer.clipAction(idle).play();
            rec.mixer = mixer;
          }
          rec.glbLoaded = true;
        } catch (err) {
          console.warn('[LUNCBattle.photoMode] hero glb attach warn:', err && err.message);
        }
      }, undefined, function () {});
    }
    return rec;
  }

  function ensureRig() {
    var eng = E();
    if (!eng || !eng.scene || heroRoot) return;
    heroRoot = new THREE.Group();
    heroRoot.name = 'lunc-photomode-root';
    heroRoot.visible = false;
    eng.scene.add(heroRoot);

    // v12.0.102: build Bull first; build Bear lazily when selected to halve entry freeze
    heroes.bull = createHero('bull');
    heroRoot.add(heroes.bull.group);

    lightRig = new THREE.Group();
    lightRig.name = 'lunc-photomode-lights';
    keyLight = new THREE.DirectionalLight(0xfff0df, 1.35);
    keyLight.castShadow = (tier() !== 'LOW');
    if (keyLight.shadow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.2; keyLight.shadow.camera.far = 8;
      keyLight.shadow.camera.left = -1.2; keyLight.shadow.camera.right = 1.2;
      keyLight.shadow.camera.top = 1.4; keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
    }
    fillLight = new THREE.DirectionalLight(0xaec8ec, 0.36);
    rimLight = new THREE.DirectionalLight(0xffe0b8, 1.85);
    underBounce = new THREE.PointLight(0xc8a484, 0.22, 3.0);
    lightRig.add(keyLight, keyLight.target, fillLight, fillLight.target, rimLight, rimLight.target, underBounce);
    heroRoot.add(lightRig);
  }

  function positionHeroInOpenField() {
    if (!heroRoot) return;
    var hx = -22, hz = 54;
    var hy = H(hx, hz);
    heroRoot.position.set(hx, hy, hz);
    heroRoot.rotation.set(0, 0, 0);
    updateLights();
  }

  function updateLights() {
    if (!keyLight) return;
    var rad = (settings.keyAngle * Math.PI) / 180;
    keyLight.position.set(Math.sin(rad) * 2.4, 2.25, Math.cos(rad) * 2.4);
    keyLight.target.position.set(0, 1.54, 0);
    fillLight.position.set(-Math.sin(rad) * 2.2 + 0.8, 1.60, 1.8);
    fillLight.target.position.set(0, 1.52, 0);
    rimLight.position.set(-Math.sin(rad) * 1.9, 2.20, -1.9);
    rimLight.target.position.set(0, 1.56, 0);
    rimLight.color.setHex(currentFaction === 'bull' ? 0xffe0b8 : 0xcce4ff);
    underBounce.position.set(0.15, 1.15, 0.75);
  }

  function initPost(renderer) {
    if (post.inited) return;
    post.inited = true;
    var gl = renderer.getContext();
    var isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext);
    var hasDepthExt = isWebGL2 || !!gl.getExtension('WEBGL_depth_texture');

    var dpr = Math.min(global.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.floor(global.innerWidth * dpr));
    var h = Math.max(2, Math.floor(global.innerHeight * dpr));
    post.w = w; post.h = h;

    try {
      var rtOpts = {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
        depthBuffer: true, stencilBuffer: false
      };
      if (hasDepthExt) {
        rtOpts.depthTexture = new THREE.DepthTexture(w, h);
        rtOpts.depthTexture.type = isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
      }
      post.rt = new THREE.WebGLRenderTarget(w, h, rtOpts);
      post.depthOk = !!rtOpts.depthTexture;
    } catch (_) {
      post.rt = null; post.depthOk = false; return;
    }

    post.scene = new THREE.Scene();
    post.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    post.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: post.rt.texture },
        tDepth: { value: post.rt.depthTexture || null },
        uHasDepth: { value: post.depthOk ? 1.0 : 0.0 },
        uResolution: { value: new THREE.Vector2(w, h) },
        uNear: { value: 0.06 },
        uFar: { value: 900.0 },
        uFocusDist: { value: 0.86 },
        uAperture: { value: settings.aperture },
        uGrain: { value: settings.grain },
        uTime: { value: 0.0 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D tDiffuse;',
        'uniform sampler2D tDepth;',
        'uniform float uHasDepth;',
        'uniform vec2 uResolution;',
        'uniform float uNear;',
        'uniform float uFar;',
        'uniform float uFocusDist;',
        'uniform float uAperture;',
        'uniform float uGrain;',
        'uniform float uTime;',
        'varying vec2 vUv;',
        'float linDepth(float z) {',
        '  float ndc = z * 2.0 - 1.0;',
        '  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - ndc * (uFar - uNear)));',
        '}',
        'float hash12(vec2 p) {',
        '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
        '  p3 += dot(p3, p3.yzx + 33.33);',
        '  return fract((p3.x + p3.y) * p3.z);',
        '}',
        'vec3 agxCurve(vec3 x) {',
        '  x = max(x, vec3(0.0));',
        '  vec3 a = x * (2.51 * x + 0.03);',
        '  vec3 b = x * (2.43 * x + 0.59) + 0.14;',
        '  return clamp(a / b, 0.0, 1.0);',
        '}',
        'void main() {',
        '  float coc = 0.0;',
        '  if (uHasDepth > 0.5) {',
        '    float d = linDepth(texture2D(tDepth, vUv).r);',
        '    float diff = abs(d - uFocusDist);',
        '    coc = clamp((diff - 0.30) * uAperture * 1.45, 0.0, 1.0);',
        '  } else {',
        '    float r = length((vUv - vec2(0.5, 0.48)) * vec2(1.35, 1.0));',
        '    coc = smoothstep(0.28, 0.68, r) * uAperture;',
        '  }',
        '  vec2 texel = 1.0 / uResolution;',
        '  vec3 col = texture2D(tDiffuse, vUv).rgb;',
        '  if (coc > 0.015) {',
        '    vec3 acc = col;',
        '    float wSum = 1.0;',
        '    float radius = coc * 16.0;',
        '    for (int i = 1; i <= 16; i++) {',
        '      float fi = float(i);',
        '      float r = sqrt(fi / 16.0) * radius;',
        '      float a = fi * 2.39996323;',
        '      vec2 off = vec2(cos(a), sin(a)) * r * texel;',
        '      vec3 s = texture2D(tDiffuse, clamp(vUv + off, vec2(0.002), vec2(0.998))).rgb;',
        '      float lum = dot(s, vec3(0.299, 0.587, 0.114));',
        '      float w = 1.0 + smoothstep(0.60, 1.10, lum) * 1.4;',
        '      acc += s * w; wSum += w;',
        '    }',
        '    col = acc / wSum;',
        '  }',
        '  col = agxCurve(col * 0.96);',
        '  float luma = dot(col, vec3(0.299, 0.587, 0.114));',
        '  col = mix(col, col * vec3(0.95, 0.98, 1.04), (1.0 - smoothstep(0.0, 0.42, luma)) * 0.25);',
        '  col = mix(col, col * vec3(1.04, 1.00, 0.95), smoothstep(0.48, 0.95, luma) * 0.20);',
        '  vec2 vc = vUv - 0.5;',
        '  col *= 1.0 - dot(vc, vc) * 0.44;',
        '  float g = (hash12(vUv * uResolution + fract(uTime) * 137.0) - 0.5) * uGrain;',
        '  col = clamp(col + g, 0.0, 1.0);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n'),
      depthTest: false, depthWrite: false
    });
    post.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post.mat));
  }

  function resizePost() {
    if (!post.rt) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.floor(global.innerWidth * dpr));
    var h = Math.max(2, Math.floor(global.innerHeight * dpr));
    if (w !== post.w || h !== post.h) {
      post.w = w; post.h = h;
      post.rt.setSize(w, h);
      if (post.mat) post.mat.uniforms.uResolution.value.set(w, h);
    }
  }

  var PRESETS = {
    portrait: { yaw: 0.24, pitch: 0.03, dist: 1.28, targetY: 1.48, fov: 35 },
    detail:   { yaw: -0.06, pitch: -0.02, dist: 0.42, targetY: 1.34, fov: 28 },
    fullkit:  { yaw: 0.28, pitch: 0.05, dist: 1.72, targetY: 1.28, fov: 34 }
  };

  function applyPreset(name) {
    var p = PRESETS[name] || PRESETS.portrait;
    currentPreset = name;
    orbitState.yaw = p.yaw; orbitState.pitch = p.pitch;
    orbitState.dist = p.dist; orbitState.targetY = p.targetY; orbitState.fov = p.fov;
    syncUiState();
  }

  function setFaction(f) {
    currentFaction = (f === 'bear') ? 'bear' : 'bull';
    if (currentFaction === 'bear' && !heroes.bear && heroRoot) {
      heroes.bear = createHero('bear');
      heroRoot.add(heroes.bear.group);
    }
    if (heroes.bull) heroes.bull.group.visible = (currentFaction === 'bull');
    if (heroes.bear) heroes.bear.group.visible = (currentFaction === 'bear');
    updateLights();
    syncUiState();
  }

  function updatePhotoCamera(camera) {
    if (!heroRoot || !camera) return;
    var base = heroRoot.position;
    var ty = base.y + orbitState.targetY;
    var d = orbitState.dist;
    var cp = Math.cos(orbitState.pitch), sp = Math.sin(orbitState.pitch);
    var sy = Math.sin(orbitState.yaw), cy = Math.cos(orbitState.yaw);
    camera.fov = orbitState.fov;
    camera.near = 0.06;
    camera.updateProjectionMatrix();
    camera.position.set(base.x + sy * cp * d, ty + sp * d, base.z + cy * cp * d);
    camera.lookAt(base.x, ty, base.z + 0.02);
  }

  function enter(opts) {
    if (!enabled || active) return;
    var eng = E();
    if (!eng || !eng.scene || !eng.camera) return;
    THREE = global.THREE;
    if (!THREE) return;
    ensureRig();
    positionHeroInOpenField();

    savedLights = [];
    eng.scene.traverse(function (o) {
      if (o.isLight && !lightRig.getObjectById(o.id) && o !== keyLight && o !== fillLight && o !== rimLight && o !== underBounce) {
        savedLights.push({ light: o, intensity: o.intensity });
        o.intensity *= 0.28;
      }
    });

    var cam = eng.camera;
    savedCam = {
      pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov, near: cam.near,
      target: (eng.controls && eng.controls.target) ? eng.controls.target.clone() : null
    };

    if (opts && opts.faction) setFaction(opts.faction);
    if (opts && opts.preset) applyPreset(opts.preset);
    else applyPreset(currentPreset);

    heroRoot.visible = true;
    active = true;
    clock.last = performance.now();
    doc.body.setAttribute('data-photomode', '1');
    if (ui.panel) ui.panel.style.display = 'flex';
    if (ui.btn) ui.btn.classList.add('active');
    syncUiState();
  }

  function exit() {
    if (!active) return;
    active = false;
    if (heroRoot) heroRoot.visible = false;
    doc.body.removeAttribute('data-photomode');
    if (ui.panel) ui.panel.style.display = 'none';
    if (ui.btn) ui.btn.classList.remove('active');

    for (var i = 0; i < savedLights.length; i++) {
      try { savedLights[i].light.intensity = savedLights[i].intensity; } catch (_) {}
    }
    savedLights = [];

    var eng = E();
    if (eng && eng.camera && savedCam) {
      eng.camera.position.copy(savedCam.pos);
      eng.camera.quaternion.copy(savedCam.quat);
      eng.camera.fov = savedCam.fov;
      eng.camera.near = savedCam.near;
      eng.camera.updateProjectionMatrix();
      if (eng.controls && savedCam.target) {
        eng.controls.target.copy(savedCam.target);
        eng.controls.update();
      }
    }
    savedCam = null;
  }

  function toggle() { if (active) exit(); else enter(); }

  function render(renderer, scene, camera) {
    if (!active || !renderer || !scene || !camera) return;
    var now = performance.now();
    var dt = Math.min(0.05, Math.max(0.001, (now - (clock.last || now)) * 0.001));
    clock.last = now; clock.elapsed += dt;

    var cur = heroes[currentFaction];
    if (cur) {
      if (cur.mixer) cur.mixer.update(dt * 0.65);
      if (cur.head) {
        cur.head.rotation.y = Math.sin(clock.elapsed * 0.55) * 0.032;
        cur.head.rotation.x = Math.sin(clock.elapsed * 0.85) * 0.012;
      }
    }

    updatePhotoCamera(camera);

    var useDof = settings.dofEnabled && tier() !== 'LOW';
    if (useDof) { initPost(renderer); resizePost(); }
    if (useDof && post.rt && post.mat) {
      var prevTarget = renderer.getRenderTarget();
      renderer.setRenderTarget(post.rt);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(prevTarget);

      post.mat.uniforms.uNear.value = camera.near;
      post.mat.uniforms.uFar.value = camera.far;
      post.mat.uniforms.uFocusDist.value = orbitState.dist;
      post.mat.uniforms.uAperture.value = settings.aperture;
      post.mat.uniforms.uGrain.value = settings.grain;
      post.mat.uniforms.uTime.value = clock.elapsed;
      renderer.render(post.scene, post.cam);
    } else {
      renderer.render(scene, camera);
    }
  }

  function injectStyles() {
    if (doc.getElementById('lunc-photomode-css')) return;
    var st = doc.createElement('style');
    st.id = 'lunc-photomode-css';
    st.textContent = [
      '#photoModeBtn { background: rgba(16,22,28,0.82); color: #e2f1e8; border: 1px solid rgba(110,231,183,0.35); border-radius: 999px; padding: 4px 10px; font: 600 12px/1.3 system-ui,sans-serif; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; transition: background 0.15s; }',
      '#photoModeBtn:hover, #photoModeBtn.active { background: rgba(22,101,52,0.88); border-color: #4ade80; color: #fff; }',
      'body[data-ui="0"] #photoModeBtn { display: none !important; }',
      '#photoModePanel { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 9500; display: none; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 14px; background: rgba(10,14,18,0.84); backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,0.14); color: #eef2f5; font: 500 12px/1.2 system-ui,sans-serif; box-shadow: 0 12px 32px rgba(0,0,0,0.45); max-width: 94vw; }',
      '#photoModePanel button { background: rgba(255,255,255,0.08); color: #eef2f5; border: 1px solid rgba(255,255,255,0.16); border-radius: 8px; padding: 5px 10px; font: 600 12px/1 system-ui,sans-serif; cursor: pointer; }',
      '#photoModePanel button.on { background: #166534; border-color: #4ade80; color: #fff; }',
      '#photoModePanel button.bear.on { background: #7f1d1d; border-color: #f87171; }',
      '#photoModePanel label { display: inline-flex; align-items: center; gap: 5px; color: #cbd5e1; font-size: 11px; }',
      '#photoModePanel input[type=range] { width: 70px; accent-color: #4ade80; }',
      '#photoModePanel .pm-sep { width: 1px; height: 20px; background: rgba(255,255,255,0.14); }',
      'body[data-photomode="1"] #dockBottom, body[data-photomode="1"] #minimapWrap, body[data-photomode="1"] #cmdMission, body[data-photomode="1"] .cmd-mission { opacity: 0 !important; pointer-events: none !important; }'
    ].join('\n');
    doc.head.appendChild(st);
  }

  function syncUiState() {
    if (!ui.panel) return;
    ui.panel.querySelectorAll('[data-pm-faction]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-pm-faction') === currentFaction);
    });
    ui.panel.querySelectorAll('[data-pm-preset]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-pm-preset') === currentPreset);
    });
  }

  function buildUi() {
    injectStyles();
    var btn = doc.createElement('button');
    btn.id = 'photoModeBtn';
    btn.type = 'button';
    btn.title = 'Character Photo Mode (F6)';
    btn.textContent = 'Photo';
    btn.addEventListener('click', function () { toggle(); btn.blur(); });
    ui.btn = btn;

    function mountBtn() {
      var host = doc.querySelector('#dockTop .dt-right') || doc.getElementById('hudTopRight') || doc.body;
      if (host && btn.parentNode !== host) {
        if (host === doc.body) {
          btn.style.position = 'fixed'; btn.style.top = '10px'; btn.style.right = '112px'; btn.style.zIndex = '9000';
        }
        host.insertBefore(btn, host.firstChild);
      }
    }
    mountBtn();
    setTimeout(mountBtn, 1200);

    var panel = doc.createElement('div');
    panel.id = 'photoModePanel';
    panel.innerHTML = [
      '<button type="button" data-pm-faction="bull" class="on">Bull Hero</button>',
      '<button type="button" data-pm-faction="bear" class="bear">Bear Hero</button>',
      '<span class="pm-sep"></span>',
      '<button type="button" data-pm-preset="portrait" class="on">Portrait</button>',
      '<button type="button" data-pm-preset="detail">Dog Tags</button>',
      '<button type="button" data-pm-preset="fullkit">Full Kit</button>',
      '<span class="pm-sep"></span>',
      '<label>Bokeh <input id="pmBokeh" type="range" min="0" max="1" step="0.05" value="0.72"></label>',
      '<label>Key <input id="pmKey" type="range" min="-85" max="85" step="5" value="-38"></label>',
      '<label>Grain <input id="pmGrain" type="range" min="0" max="0.07" step="0.005" value="0.024"></label>',
      '<span class="pm-sep"></span>',
      '<button type="button" id="pmSnap">Save PNG</button>',
      '<button type="button" id="pmExit">Exit (Esc)</button>'
    ].join('');
    doc.body.appendChild(panel);
    ui.panel = panel;

    panel.addEventListener('click', function (e) {
      var f = e.target.getAttribute && e.target.getAttribute('data-pm-faction');
      if (f) { setFaction(f); return; }
      var pr = e.target.getAttribute && e.target.getAttribute('data-pm-preset');
      if (pr) { applyPreset(pr); return; }
      if (e.target.id === 'pmExit') { exit(); return; }
      if (e.target.id === 'pmSnap') {
        try {
          var cvs = E() && E().renderer && E().renderer.domElement;
          if (cvs) {
            var a = doc.createElement('a');
            a.download = 'lunc-battlefield-' + currentFaction + '-photomode.png';
            a.href = cvs.toDataURL('image/png');
            a.click();
          }
        } catch (_) {}
      }
    });
    panel.querySelector('#pmBokeh').addEventListener('input', function (e) { settings.aperture = parseFloat(e.target.value) || 0; });
    panel.querySelector('#pmKey').addEventListener('input', function (e) { settings.keyAngle = parseFloat(e.target.value) || 0; updateLights(); });
    panel.querySelector('#pmGrain').addEventListener('input', function (e) { settings.grain = parseFloat(e.target.value) || 0; });

    global.addEventListener('pointerdown', function (e) {
      if (!active || (ui.panel && ui.panel.contains(e.target))) return;
      orbitState.dragging = true; orbitState.lastX = e.clientX; orbitState.lastY = e.clientY;
    });
    global.addEventListener('pointermove', function (e) {
      if (!active || !orbitState.dragging) return;
      var dx = e.clientX - orbitState.lastX, dy = e.clientY - orbitState.lastY;
      orbitState.lastX = e.clientX; orbitState.lastY = e.clientY;
      orbitState.yaw = clamp(orbitState.yaw - dx * 0.006, -1.8, 1.8);
      orbitState.pitch = clamp(orbitState.pitch + dy * 0.005, -0.45, 0.55);
    });
    global.addEventListener('pointerup', function () { orbitState.dragging = false; });
    global.addEventListener('wheel', function (e) {
      if (!active) return;
      orbitState.dist = clamp(orbitState.dist + e.deltaY * 0.0008, 0.36, 2.6);
    }, { passive: true });

    global.addEventListener('keydown', function (e) {
      if (!enabled) return;
      var tag = (e.target && e.target.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'F6') { e.preventDefault(); toggle(); }
      else if (e.code === 'Escape' && active) { e.preventDefault(); e.stopImmediatePropagation(); exit(); }
    }, true);
  }

  function boot() {
    if (!enabled) return;
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', buildUi);
    else buildUi();
  }

  LB.photoMode = {
    enabled: enabled,
    isActive: function () { return active; },
    enter: enter,
    exit: exit,
    toggle: toggle,
    setFaction: setFaction,
    setPreset: applyPreset,
    setHidePanel: function (hide) { if (ui.panel) ui.panel.style.display = (active && !hide) ? 'flex' : 'none'; },
    render: render,
    getState: function () {
      return {
        enabled: enabled, active: active, faction: currentFaction, preset: currentPreset,
        tier: tier(), depthBokeh: post.depthOk, aperture: settings.aperture, grain: settings.grain,
        heroesReady: { bull: !!(heroes.bull), bear: !!(heroes.bear) }
      };
    }
  };

  boot();
})(window);
