/* LUNC Battlefield v12.0.96 GROUND BLEND — multi-layer PBR grass/mud/rock terrain splat + close-up tufts & clods (?groundblend=0)
 * Purely visual — never touches market data, frontline math, Moon Shot, Commander, or DataTruth.
 * - Patches terrain.ground via onBeforeCompile to blend CC0 Poly Haven brown_mud_02 (no-man's-land & low mud bowls)
 *   and aerial_grass_rock (organic mid-field / high-ground patches) plus camera-distance-faded close-up detail.
 * - Adds altitude-culled 3D frontline grass/weed tufts (2,200 HIGH / 900 MEDIUM / 0 LOW or mobile) and
 *   weathered field stones / mud clods (420 HIGH / 180 MEDIUM / 0 LOW or mobile) for crisp 6 m close-up relief.
 * Kill switch: ?groundblend=0
 * API: LUNCBattle.groundBlend = { getState(), setEnabled(bool) }
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var params; try { params = new URLSearchParams(global.location ? global.location.search : ''); } catch (_) { params = null; }
  var enabled = !(params && params.get('groundblend') === '0');

  var THREE = null;
  var root = null;
  var tuftsInst = null;
  var stonesInst = null;
  var shaderPatched = false;
  var built = false;
  var stats = {
    enabled: enabled,
    shaderPatched: false,
    mudLoaded: false,
    rockLoaded: false,
    tufts: 0,
    stones: 0,
    scatterVisible: false,
    tier: 'HIGH'
  };

  function E() { return LB.engine; }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function tier() { try { return LB.quality.getEffectiveName(); } catch (_) { return 'HIGH'; } }
  function isLowOrMobile() {
    var t = tier();
    var mob = !!(E() && E().mobile) || global.innerWidth < 760;
    return mob || t === 'LOW';
  }
  function seeded(s) {
    var x = Math.sin(s * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function makeFallbackTex(hex) {
    var c = document.createElement('canvas'); c.width = 4; c.height = 4;
    var g = c.getContext('2d');
    g.fillStyle = hex; g.fillRect(0, 0, 4, 4);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function patchTerrainShader() {
    if (shaderPatched || !THREE || isLowOrMobile()) return;
    var gm = LB.materials && LB.materials.get ? LB.materials.get('terrain.ground') : null;
    if (!gm) return;
    shaderPatched = true;

    var mudTex = makeFallbackTex('#3e3326');
    var rockTex = makeFallbackTex('#5c6345');
    var loader = new THREE.TextureLoader();

    var uniforms = {
      uGbMudMap: { value: mudTex },
      uGbRockMap: { value: rockTex },
      uGbStrength: { value: enabled ? 1.0 : 0.0 }
    };

    LB.materials.loadPbrTexture(loader, 'assets/textures/pbr/brown_mud_02_diff_1k.jpg', function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      uniforms.uGbMudMap.value = t;
      stats.mudLoaded = true;
    });
    LB.materials.loadPbrTexture(loader, 'assets/textures/pbr/aerial_grass_rock_diff_1k.jpg', function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      uniforms.uGbRockMap.value = t;
      stats.rockLoaded = true;
    });

    var prevCompile = gm.onBeforeCompile;
    gm.onBeforeCompile = function (shader, renderer) {
      if (typeof prevCompile === 'function') prevCompile.call(this, shader, renderer);
      shader.uniforms.uGbMudMap = uniforms.uGbMudMap;
      shader.uniforms.uGbRockMap = uniforms.uGbRockMap;
      shader.uniforms.uGbStrength = uniforms.uGbStrength;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGbWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGbWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');

      var fragHead = [
        '#include <common>',
        'uniform sampler2D uGbMudMap;',
        'uniform sampler2D uGbRockMap;',
        'uniform float uGbStrength;',
        'varying vec3 vGbWorldPos;',
        'float gbHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float gbNoise(vec2 p) {',
        '  vec2 i = floor(p); vec2 f = fract(p);',
        '  vec2 u = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(gbHash(i), gbHash(i + vec2(1.0, 0.0)), u.x), mix(gbHash(i + vec2(0.0, 1.0)), gbHash(i + vec2(1.0, 1.0)), u.x), u.y);',
        '}'
      ].join('\n');

      var fragBlend = [
        '#include <map_fragment>',
        'float gbMudMask = 0.0;',
        'if (uGbStrength > 0.01) {',
        '  vec2 wp = vGbWorldPos.xz;',
        '  float n1 = gbNoise(wp * 0.14);',
        '  float n2 = gbNoise(wp * 0.42 + vec2(13.7, 7.1));',
        '  float n3 = gbNoise(wp * 1.15 - vec2(4.2, 9.8));',
        '  float fbm = n1 * 0.58 + n2 * 0.30 + n3 * 0.12;',
        '  float noman = 1.0 - smoothstep(3.2, 12.0, abs(wp.x) + (fbm - 0.5) * 6.5);',
        '  float lowBowl = 1.0 - smoothstep(-0.12, 0.18, vGbWorldPos.y);',
        '  float patchMud = smoothstep(0.66, 0.84, fbm);',
        '  gbMudMask = clamp(max(noman * 0.92, max(lowBowl * 0.65, patchMud * 0.48)), 0.0, 1.0) * uGbStrength;',
        '  float rockMask = clamp(smoothstep(0.42, 0.72, gbNoise(wp * 0.11 + vec2(31.4, -19.2))) * (1.0 - gbMudMask * 0.75) * 0.55, 0.0, 0.6) * uGbStrength;',
        '  vec3 mudCol = texture2D(uGbMudMap, wp * 0.24).rgb;',
        '  vec3 rockCol = texture2D(uGbRockMap, wp * 0.17).rgb;',
        '  float camDist = length(cameraPosition - vGbWorldPos);',
        '  float closeW = 1.0 - smoothstep(14.0, 42.0, camDist);',
        '  vec3 mudHi = texture2D(uGbMudMap, wp * 0.62).rgb;',
        '  mudCol = mix(mudCol, mudCol * (0.68 + 0.64 * mudHi), closeW * 0.55);',
        '  vec3 baseCol = diffuseColor.rgb;',
        '  vec3 blended = mix(baseCol, rockCol * vec3(0.88, 0.92, 0.82), rockMask);',
        '  blended = mix(blended, mudCol * vec3(0.76, 0.70, 0.62), gbMudMask * 0.78);',
        '  float micro = (n3 - 0.5) * 0.14 * closeW * uGbStrength;',
        '  diffuseColor.rgb = max(vec3(0.02), blended + vec3(micro, micro * 0.95, micro * 0.8));',
        '}'
      ].join('\n');

      var fragRough = [
        '#include <roughnessmap_fragment>',
        'roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.80, gbMudMask * 0.65), 0.35, 1.0);'
      ].join('\n');

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', fragHead)
        .replace('#include <map_fragment>', fragBlend)
        .replace('#include <roughnessmap_fragment>', fragRough);
    };
    gm.customProgramCacheKey = function () { return 'lunc-ground-blend-v1'; };
    gm.needsUpdate = true;
    gm.userData = gm.userData || {};
    gm.userData.groundBlendUniforms = uniforms;
    stats.shaderPatched = true;
  }

  function makeWildTuftTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 54; i++) {
      var bx = 14 + seeded(i * 4.3 + 2.1) * 228;
      var h = 70 + seeded(i * 7.9 + 5.3) * 165;
      var lean = (seeded(i * 11.7) - 0.5) * 88;
      var w = 3.5 + seeded(i * 6.1) * 6.5;
      var kind = seeded(i * 17.3);
      var grd = g.createLinearGradient(bx, 256, bx + lean, 256 - h);
      if (kind > 0.74) {
        // dry straw/sedge
        grd.addColorStop(0, '#3a3222');
        grd.addColorStop(0.55, '#6f6441');
        grd.addColorStop(1, '#9b8d5f');
      } else if (kind > 0.42) {
        // olive field grass
        grd.addColorStop(0, '#22301a');
        grd.addColorStop(0.55, '#41592c');
        grd.addColorStop(1, '#688242');
      } else {
        // deep lush meadow blade
        grd.addColorStop(0, '#182814');
        grd.addColorStop(0.55, '#2e4a22');
        grd.addColorStop(1, '#4f7034');
      }
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(bx - w * 0.5, 256);
      g.quadraticCurveTo(bx + lean * 0.45 - w * 0.25, 256 - h * 0.55, bx + lean, 256 - h);
      g.quadraticCurveTo(bx + lean * 0.45 + w * 0.3, 256 - h * 0.55, bx + w * 0.5, 256);
      g.closePath();
      g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function buildScatter() {
    var eng = E();
    if (!eng || !eng.scene || built) return;
    built = true;
    var tName = tier();
    stats.tier = tName;
    if (isLowOrMobile()) return;

    root = new THREE.Group();
    root.name = 'ground-blend-scatter';
    eng.scene.add(root);

    // 1. Wide-coverage frontline 3D grass & weed tufts (clustered along mud edges & active combat zone)
    var tuftCount = (tName === 'HIGH' || tName === 'ULTRA') ? 2200 : 900;
    var p1 = new THREE.PlaneGeometry(0.82, 0.58); p1.translate(0, 0.27, 0);
    var p2 = new THREE.PlaneGeometry(0.82, 0.58); p2.rotateY(Math.PI * 0.33); p2.translate(0, 0.27, 0);
    var p3 = new THREE.PlaneGeometry(0.82, 0.58); p3.rotateY(Math.PI * 0.66); p3.translate(0, 0.27, 0);
    var geos = [p1, p2, p3];
    var vCount = 12, iCount = 18;
    var posArr = new Float32Array(vCount * 3), uvArr = new Float32Array(vCount * 2), normArr = new Float32Array(vCount * 3);
    var idxArr = new Uint16Array(iCount);
    for (var gi = 0; gi < 3; gi++) {
      posArr.set(geos[gi].attributes.position.array, gi * 12);
      uvArr.set(geos[gi].attributes.uv.array, gi * 8);
      normArr.set(geos[gi].attributes.normal.array, gi * 12);
      var srcIdx = geos[gi].index.array;
      for (var k = 0; k < 6; k++) idxArr[gi * 6 + k] = srcIdx[k] + gi * 4;
      geos[gi].dispose();
    }
    var tuftGeo = new THREE.BufferGeometry();
    tuftGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    tuftGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    tuftGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    tuftGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));

    var tuftMat = new THREE.MeshStandardMaterial({
      map: makeWildTuftTexture(),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.32
    });
    tuftsInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    tuftsInst.receiveShadow = true;
    tuftsInst.castShadow = false;

    var dummy = new THREE.Object3D();
    var palette = [
      new THREE.Color(0x88a468),
      new THREE.Color(0x6e8954),
      new THREE.Color(0x9e9767),
      new THREE.Color(0x5b6c44)
    ];
    var placed = 0;
    for (var i = 0; i < tuftCount * 2 && placed < tuftCount; i++) {
      var sd = i * 3.17 + 19.3;
      var edgeCluster = seeded(sd + 1.1) < 0.42;
      var gx, gz;
      if (edgeCluster) {
        // Cluster right along no-man's-land mud edges where 6 m soldier close-ups happen
        var side = seeded(sd + 2.3) < 0.5 ? -1 : 1;
        gx = side * (3.2 + seeded(sd + 3.7) * 14.0);
        gz = (seeded(sd + 5.1) - 0.5) * 44;
      } else {
        gx = (seeded(sd + 4.1) - 0.5) * 88;
        gz = (seeded(sd + 6.7) - 0.5) * 52;
      }
      if (Math.abs(gx) < 2.6 && seeded(sd + 8.9) < 0.82) continue; // keep center mud road mostly churned
      var gy = H(gx, gz);
      var sc = 0.52 + seeded(sd + 10.3) * 0.85;
      dummy.position.set(gx, gy - 0.03, gz);
      dummy.rotation.set((seeded(sd + 12.1) - 0.5) * 0.18, seeded(sd + 14.7) * Math.PI * 2, (seeded(sd + 16.3) - 0.5) * 0.18);
      dummy.scale.set(sc, sc * (0.65 + seeded(sd + 18.1) * 0.65), sc);
      dummy.updateMatrix();
      tuftsInst.setMatrixAt(placed, dummy.matrix);
      if (tuftsInst.setColorAt) tuftsInst.setColorAt(placed, palette[Math.floor(seeded(sd + 20.9) * palette.length)]);
      placed++;
    }
    tuftsInst.count = placed;
    tuftsInst.instanceMatrix.needsUpdate = true;
    if (tuftsInst.instanceColor) tuftsInst.instanceColor.needsUpdate = true;
    root.add(tuftsInst);
    stats.tufts = placed;

    // 2. 3D mud clods & weathered field stones for close-up micro-relief
    var stoneCount = (tName === 'HIGH' || tName === 'ULTRA') ? 420 : 180;
    var stoneGeo = new THREE.DodecahedronGeometry(0.18, 0);
    var sp = stoneGeo.attributes.position;
    for (var vi = 0; vi < sp.count; vi++) {
      var sx = sp.getX(vi), sy = sp.getY(vi), sz = sp.getZ(vi);
      var j = 0.78 + seeded(vi * 9.3 + 1.7) * 0.44;
      sp.setXYZ(vi, sx * j * 1.25, sy * j * 0.55, sz * j * 1.1);
    }
    stoneGeo.computeVertexNormals();
    var stoneMat = new THREE.MeshStandardMaterial({
      color: 0x5c5546,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.34
    });
    stonesInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
    stonesInst.receiveShadow = true;
    stonesInst.castShadow = false;
    var stoneCols = [
      new THREE.Color(0x4b4235), // dark mud clod
      new THREE.Color(0x696458), // weathered field stone
      new THREE.Color(0x575243), // dusty earth clod
      new THREE.Color(0x787366)  // pale limestone pebble
    ];
    for (var s = 0; s < stoneCount; s++) {
      var ssd = s * 7.31 + 101.7;
      var inMud = seeded(ssd + 1.3) < 0.6;
      var rx = inMud ? (seeded(ssd + 2.7) - 0.5) * 24 : (seeded(ssd + 2.7) - 0.5) * 82;
      var rz = (seeded(ssd + 4.9) - 0.5) * 48;
      var ry = H(rx, rz);
      var rsc = 0.45 + seeded(ssd + 6.1) * 1.35;
      dummy.position.set(rx, ry + 0.02 * rsc, rz);
      dummy.rotation.set(seeded(ssd + 8.3) * 0.6, seeded(ssd + 10.1) * Math.PI * 2, seeded(ssd + 12.7) * 0.6);
      dummy.scale.set(rsc * (0.8 + seeded(ssd + 14.3) * 0.6), rsc * 0.75, rsc * (0.8 + seeded(ssd + 16.9) * 0.6));
      dummy.updateMatrix();
      stonesInst.setMatrixAt(s, dummy.matrix);
      if (stonesInst.setColorAt) stonesInst.setColorAt(s, stoneCols[Math.floor(seeded(ssd + 18.7) * stoneCols.length)]);
    }
    stonesInst.instanceMatrix.needsUpdate = true;
    if (stonesInst.instanceColor) stonesInst.instanceColor.needsUpdate = true;
    root.add(stonesInst);
    stats.stones = stoneCount;
    stats.scatterVisible = true;
    root.visible = enabled;
  }

  function hookCull() {
    var eng = E();
    if (!eng || !eng.scene) return;
    var sc = eng.scene;
    var prevB = sc.onBeforeRender;
    sc.onBeforeRender = function (r, s, c, rt) {
      if (typeof prevB === 'function') prevB.call(this, r, s, c, rt);
      if (root && c && !c.isOrthographicCamera && c.position) {
        var vis = enabled && c.position.y < 42;
        root.visible = vis;
        stats.scatterVisible = vis;
      }
    };
  }

  function boot(tries) {
    if (!enabled) return;
    THREE = global.THREE;
    var eng = E();
    if (!THREE || !eng || !eng.scene || !LB.materials || !LB.materials.get || !LB.materials.get('terrain.ground')) {
      if (tries < 80) setTimeout(function () { boot(tries + 1); }, 250);
      return;
    }
    patchTerrainShader();
    buildScatter();
    hookCull();
  }

  if (enabled) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { boot(0); }, 200); });
    else setTimeout(function () { boot(0); }, 200);
  }

  LB.groundBlend = {
    getState: function () { return Object.assign({}, stats); },
    setEnabled: function (v) {
      enabled = !!v;
      stats.enabled = enabled;
      if (root) root.visible = enabled;
      var gm = LB.materials && LB.materials.get ? LB.materials.get('terrain.ground') : null;
      if (gm && gm.userData && gm.userData.groundBlendUniforms) {
        gm.userData.groundBlendUniforms.uGbStrength.value = enabled ? 1.0 : 0.0;
      }
      if (enabled && !built) boot(0);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
