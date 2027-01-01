/* LUNC Battlefield v12.0.92 — 2026 Open-World Field Visual Overhaul (?vis2026=0)
 * Visual layer only: never touches market data, frontline math, Moon Shot, Commander or DataTruth labels.
 * - Real CC0 1K Poly Haven outdoor sky HDRI (kloofendal_48d_partly_cloudy_puresky_1k.hdr) via pure-JS RGBE loader -> PMREM
 * - Real CC0 1K Poly Haven PBR maps (Diffuse + Normal + packed ARM AO/Roughness/Metalness) on open-world terrain, mud, concrete & rusted steel
 * - Natural olive-earth terrain balance (no over-orange dirt from Drone view) + normalScale 0.28 (zero row striping)
 * - Multi-variant Frontline Field Showcase Patch (no copy-paste: distinct shape/wear/color/damage variants with per-instance randomization):
 *   * 1,400 altitude-culled 3D grass tufts with per-instance color/height variation
 *   * 3 sandbag wear/color variants + per-bag slump/tilt jitter
 *   * 2 outpost/tent variants (camo tarp OP + A-frame woodland supply tent)
 *   * 3 crate variants, 3 fuel drum variants (upright/dented/tipped), 3 barrier variants, 3 boulder variants
 *   * 3 pine tree variants (spruce, wide battered, damaged/charred)
 *   * 2 distinct armored wreck variants (blown-turret tank + overturned charred scout vehicle)
 * - Martin-style pixel budget cap (~2.3M px on HIGH) & 'V' showcase camera toggle
 * Kill switch: ?vis2026=0 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('vis2026') !== '0';

  var THREE = null, root = null, built = false;
  var grassInst = null, beaconLight = null, emberPts = null, emberData = null;
  var animTime = 0, showcaseCamOn = false, savedCam = null;
  var stats = {
    enabled: enabled, built: false, hdriLoaded: false, pbrLoaded: 0,
    grassTufts: 0, grassVisible: false, props: 0, variantsUsed: true,
    tier: 'HIGH', pixelCapApplied: false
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
  function pick(arr, s) { return arr[Math.floor(seeded(s) * arr.length) % arr.length]; }

  // ---- Pure-JS Radiance RGBE (.hdr) Decoder -> THREE.DataTexture ----
  function decodeRGBE(buffer) {
    var bytes = new Uint8Array(buffer);
    var pos = 0, len = bytes.length;
    function readLine() {
      var s = '';
      while (pos < len) {
        var c = bytes[pos++];
        if (c === 10) break;
        if (c !== 13) s += String.fromCharCode(c);
      }
      return s;
    }
    var line = readLine();
    if (line.indexOf('#?') !== 0) return null;
    while (pos < len) {
      line = readLine();
      if (line.length === 0) break;
    }
    var resLine = readLine();
    var m = /^-Y\s+(\d+)\s+\+X\s+(\d+)/.exec(resLine);
    if (!m) return null;
    var height = parseInt(m[1], 10), width = parseInt(m[2], 10);
    var out = new Uint8Array(width * height * 4);
    var scanline = new Uint8Array(width * 4);

    for (var y = 0; y < height; y++) {
      if (pos + 4 > len) break;
      var b0 = bytes[pos], b1 = bytes[pos + 1], b2 = bytes[pos + 2], b3 = bytes[pos + 3];
      if (b0 === 2 && b1 === 2 && ((b2 << 8) | b3) === width) {
        pos += 4;
        for (var ch = 0; ch < 4; ch++) {
          var x = 0;
          while (x < width && pos < len) {
            var count = bytes[pos++];
            if (count > 128) {
              count -= 128;
              var val = bytes[pos++];
              for (var k = 0; k < count && x < width; k++, x++) scanline[x * 4 + ch] = val;
            } else {
              for (var k2 = 0; k2 < count && x < width && pos < len; k2++, x++) scanline[x * 4 + ch] = bytes[pos++];
            }
          }
        }
      } else {
        for (var u = 0; u < width * 4 && pos < len; u++) scanline[u] = bytes[pos++];
      }
      var rowOff = (height - 1 - y) * width * 4;
      for (var px = 0; px < width; px++) {
        var e = scanline[px * 4 + 3];
        var r = 0, g = 0, b = 0;
        if (e > 0) {
          var f = Math.pow(2.0, e - 128.0) / 256.0;
          r = scanline[px * 4] * f;
          g = scanline[px * 4 + 1] * f;
          b = scanline[px * 4 + 2] * f;
        }
        r *= 0.40; g *= 0.40; b *= 0.40;
        r = r / (1.0 + r * 0.85);
        g = g / (1.0 + g * 0.85);
        b = b / (1.0 + b * 0.85);
        out[rowOff + px * 4]     = Math.min(255, Math.max(0, Math.pow(r, 1 / 2.2) * 255) | 0);
        out[rowOff + px * 4 + 1] = Math.min(255, Math.max(0, Math.pow(g, 1 / 2.2) * 255) | 0);
        out[rowOff + px * 4 + 2] = Math.min(255, Math.max(0, Math.pow(b, 1 / 2.2) * 255) | 0);
        out[rowOff + px * 4 + 3] = 255;
      }
    }
    var tex = new THREE.DataTexture(out, width, height, THREE.RGBAFormat);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function loadHdriEnv() {
    var eng = E();
    if (!eng || !eng.renderer || !eng.scene || !THREE.PMREMGenerator) return;
    if (isLowOrMobile()) return;
    fetch('assets/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr')
      .then(function (r) { if (!r.ok) throw new Error('hdri ' + r.status); return r.arrayBuffer(); })
      .then(function (buf) {
        var eq = decodeRGBE(buf);
        if (!eq) return;
        var pm = new THREE.PMREMGenerator(eng.renderer);
        pm.compileEquirectangularShader();
        var rt = pm.fromEquirectangular(eq);
        eng.scene.environment = rt.texture;
        eq.dispose();
        pm.dispose();
        stats.hdriLoaded = true;
      })
      .catch(function (err) {
        console.warn('[LUNCBattle.vis2026] HDRI fallback kept:', err && err.message);
      });
  }

  // ---- CC0 1K Poly Haven PBR Texture Loader ----
  var pbrSets = {};
  function loadPbrSet(name, rx, ry, onReady) {
    var loader = new THREE.TextureLoader();
    var aniso = tier() === 'MEDIUM' ? 4 : 8;
    var base = 'assets/textures/pbr/' + name + '_';
    var set = { map: null, normalMap: null, armMap: null };
    var left = 3;
    function done() {
      left--;
      if (left <= 0) {
        stats.pbrLoaded++;
        if (onReady) try { onReady(set); } catch (_) {}
      }
    }
    function prep(tex, isSrgb) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.anisotropy = aniso;
      if (isSrgb && THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      return tex;
    }
    LB.materials.loadPbrTexture(loader, base + 'diff_1k.jpg', function (t) { set.map = prep(t, true); done(); }, undefined, done);
    LB.materials.loadPbrTexture(loader, base + 'nor_gl_1k.jpg', function (t) { set.normalMap = prep(t, false); done(); }, undefined, done);
    LB.materials.loadPbrTexture(loader, base + 'arm_1k.jpg', function (t) { set.armMap = prep(t, false); done(); }, undefined, done);
    pbrSets[name] = set;
    return set;
  }

  function ensureUv2(geo) {
    if (geo && geo.attributes && geo.attributes.uv && !geo.attributes.uv2) {
      geo.setAttribute('uv2', new THREE.BufferAttribute(geo.attributes.uv.array, 2));
    }
  }

  function applyPbrToMat(m, set, opts) {
    if (!m || !set) return;
    opts = opts || {};
    if (set.map && opts.useDiffuse !== false) m.map = set.map;
    if (set.normalMap) {
      m.normalMap = set.normalMap;
      var ns = opts.normalScale != null ? opts.normalScale : 0.65;
      m.normalScale = new THREE.Vector2(ns, ns);
    }
    if (set.armMap) {
      m.roughnessMap = set.armMap;
      m.aoMap = set.armMap;
      m.aoMapIntensity = opts.ao != null ? opts.ao : 0.65;
      if (opts.metal) m.metalnessMap = set.armMap;
    }
    if (opts.roughness != null) m.roughness = opts.roughness;
    if (opts.metalness != null) m.metalness = opts.metalness;
    if (opts.env != null) m.envMapIntensity = opts.env;
    m.needsUpdate = true;
  }

  function upgradeExistingMaterials() {
    var eng = E();
    if (!eng || !eng.scene || isLowOrMobile()) return;

    // 1. Open-world field terrain: real 1K CC0 Poly Haven leafy_grass PBR + varied meadow/dry-grass/dark-mud vertex tinting (realistic aerial battlefield!)
    loadPbrSet('leafy_grass', 24, 16, function (set) {
      try {
        var gm = LB.materials && LB.materials.get ? LB.materials.get('terrain.ground') : null;
        if (gm) {
          if (gm.color && gm.color.setHex) gm.color.setHex(0xcedec2);
          applyPbrToMat(gm, set, { useDiffuse: true, normalScale: 0.26, ao: 0.52, roughness: 0.96, metalness: 0.02, env: 0.34 });
        }
        eng.scene.traverse(function (o) {
          if (o && o.isMesh && o.material === gm) {
            ensureUv2(o.geometry);
            var colAttr = o.geometry.attributes && o.geometry.attributes.color;
            var posAttr = o.geometry.attributes && o.geometry.attributes.position;
            if (colAttr && posAttr) {
              var cLush = new THREE.Color(0x4f6b3a), cDry = new THREE.Color(0x73744d), cMud = new THREE.Color(0x3a3428), tmp = new THREE.Color();
              for (var i = 0; i < posAttr.count; i++) {
                var vx = posAttr.getX(i), vz = posAttr.getZ(i);
                var patch = 0.5 + 0.5 * Math.sin(vx * 0.075 + 1.2) * Math.cos(vz * 0.095 - 0.8) + 0.25 * Math.sin(vx * 0.19 - vz * 0.14);
                var dryW = Math.max(0, Math.min(1, (patch - 0.38) * 1.35));
                var mudW = Math.max(0, 1.0 - Math.abs(vx) / 7.5);
                tmp.copy(cLush).lerp(cDry, dryW * 0.62).lerp(cMud, mudW * 0.78);
                colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
              }
              colAttr.needsUpdate = true;
            }
          }
        });
      } catch (_) {}
    });
    loadPbrSet('pine_bark', 1, 2, null);

    // 2. Concrete bunkers, barricades & stone structures
    loadPbrSet('concrete_wall_008', 2, 2, function (set) {
      try {
        var keys = ['structure.concreteBull', 'structure.concreteBear', 'structure.sandbag', 'prop.rock', 'prop.rockB'];
        if (LB.materials && LB.materials.get) {
          keys.forEach(function (k) {
            var m = LB.materials.get(k);
            if (m) applyPbrToMat(m, set, { useDiffuse: k !== 'prop.sandbag', normalScale: 0.72, ao: 0.68, roughness: 0.9, env: 0.55 });
          });
        }
      } catch (_) {}
    });

    // 3. Rusted steel / armor / metal props
    loadPbrSet('rusty_metal_02', 2, 2, function (set) {
      try {
        var keys = ['structure.metal', 'structure.metalDark', 'unit.metal', 'unit.metalDark'];
        if (LB.materials && LB.materials.get) {
          keys.forEach(function (k) {
            var m = LB.materials.get(k);
            if (m) applyPbrToMat(m, set, { useDiffuse: k.indexOf('unit.') !== 0, normalScale: 0.42, ao: 0.5, roughness: 0.62, metalness: 0.42, env: 1.0 });
          });
        }
      } catch (_) {}
    });

    // 4. Mud / trench earthworks
    loadPbrSet('brown_mud_02', 3, 3, null);
  }

  function makeGrassTuftTexture() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 44; i++) {
      var bx = 18 + seeded(i * 3.7) * 220;
      var h = 90 + seeded(i * 7.1) * 150;
      var lean = (seeded(i * 11.3) - 0.5) * 72;
      var w = 4 + seeded(i * 5.3) * 6;
      var grd = g.createLinearGradient(bx, 256, bx + lean, 256 - h);
      var dry = seeded(i * 13.7) > 0.72;
      grd.addColorStop(0, dry ? '#3d3927' : '#25381e');
      grd.addColorStop(0.55, dry ? '#736a46' : '#446030');
      grd.addColorStop(1, dry ? '#9f9466' : '#6e8c48');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(bx - w * 0.5, 256);
      g.quadraticCurveTo(bx + lean * 0.45 - w * 0.2, 256 - h * 0.55, bx + lean, 256 - h);
      g.quadraticCurveTo(bx + lean * 0.45 + w * 0.3, 256 - h * 0.55, bx + w * 0.5, 256);
      g.closePath();
      g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // Procedural woodland/olive camo canvas texture for outpost canopies & tents
  function makeCamoTexture(seedOff, palette) {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = palette[0];
    g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 65; i++) {
      g.fillStyle = palette[1 + (i % (palette.length - 1))];
      g.beginPath();
      var x = seeded(i * 4.1 + seedOff) * 256;
      var y = seeded(i * 7.3 + seedOff) * 256;
      var rx = 14 + seeded(i * 9.7 + seedOff) * 34;
      var ry = 10 + seeded(i * 5.9 + seedOff) * 24;
      g.ellipse(x, y, rx, ry, seeded(i * 2.3) * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // subtle fabric weave/dirt wear
    g.fillStyle = 'rgba(18,20,14,0.12)';
    for (var w = 0; w < 256; w += 6) g.fillRect(w, 0, 1, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeContactAoTexture() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    grd.addColorStop(0, 'rgba(6,10,6,0.72)');
    grd.addColorStop(0.55, 'rgba(8,12,8,0.34)');
    grd.addColorStop(1, 'rgba(8,12,8,0.0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // ---- Build Multi-Variant High-Density Open-World Frontline Field Showcase Patch ----
  function buildShowcasePatch() {
    var eng = E();
    if (!eng || !eng.scene || built) return;
    built = true;
    root = new THREE.Group();
    root.name = 'vis2026-field-showcase';
    eng.scene.add(root);

    var tName = tier();
    stats.tier = tName;
    if (isLowOrMobile()) { stats.built = true; return; }

    var aoTex = makeContactAoTexture();
    var aoMat = new THREE.MeshBasicMaterial({
      map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    });
    function addAoDecal(x, z, sx, sz) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), aoMat);
      m.rotation.x = -Math.PI * 0.5;
      m.position.set(x, H(x, z) + 0.045, z);
      root.add(m);
    }

    // ---- Multi-variant PBR material palettes (wear, color, damage diversity!) ----
    var concMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c605a, roughness: 0.92, metalness: 0.04, envMapIntensity: 0.42 }),
      new THREE.MeshStandardMaterial({ color: 0x4b5049, roughness: 0.95, metalness: 0.03, envMapIntensity: 0.36 }), // mossy/dark concrete
      new THREE.MeshStandardMaterial({ color: 0x6c685e, roughness: 0.91, metalness: 0.04, envMapIntensity: 0.44 })  // dusty weathered stone
    ];
    var metalMats = [
      new THREE.MeshStandardMaterial({ color: 0x4e4136, roughness: 0.66, metalness: 0.52, envMapIntensity: 0.85 }), // rusted steel
      new THREE.MeshStandardMaterial({ color: 0x364132, roughness: 0.72, metalness: 0.44, envMapIntensity: 0.75 }), // weathered olive military metal
      new THREE.MeshStandardMaterial({ color: 0x2a2928, roughness: 0.82, metalness: 0.38, envMapIntensity: 0.65 })  // scorched/charred steel
    ];
    var sandbagMats = [
      new THREE.MeshStandardMaterial({ color: 0x6e644a, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.34 }), // khaki burlap
      new THREE.MeshStandardMaterial({ color: 0x524c38, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.30 }), // mud-stained olive
      new THREE.MeshStandardMaterial({ color: 0x807558, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.36 })  // sun-bleached tan
    ];
    var woodMats = [
      new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.34 }), // dark timber
      new THREE.MeshStandardMaterial({ color: 0x3d4830, roughness: 0.90, metalness: 0.04, envMapIntensity: 0.36 }), // olive ammo crate
      new THREE.MeshStandardMaterial({ color: 0x5f4e39, roughness: 0.93, metalness: 0.02, envMapIntensity: 0.34 })  // weathered pine crate
    ];
    var camoMatA = new THREE.MeshStandardMaterial({
      map: makeCamoTexture(1.3, ['#2e3d24', '#1f2b18', '#465236', '#3d3626']),
      roughness: 0.94, metalness: 0.0, envMapIntensity: 0.34, side: THREE.DoubleSide
    });
    var camoMatB = new THREE.MeshStandardMaterial({
      map: makeCamoTexture(9.7, ['#3a422b', '#262e1e', '#59513c', '#22261c']),
      roughness: 0.95, metalness: 0.0, envMapIntensity: 0.32, side: THREE.DoubleSide
    });
    var foliageMats = [
      new THREE.MeshStandardMaterial({ color: 0x1a3017, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.30 }), // deep spruce
      new THREE.MeshStandardMaterial({ color: 0x283e1f, roughness: 0.91, metalness: 0.0, envMapIntensity: 0.32 }), // olive pine
      new THREE.MeshStandardMaterial({ color: 0x2c3622, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.28 })  // dusty/scorched evergreen
    ];

    setTimeout(function () {
      if (pbrSets.concrete_wall_008) {
        concMats.forEach(function (m) { applyPbrToMat(m, pbrSets.concrete_wall_008, { normalScale: 0.82, ao: 0.72, roughness: 0.92, env: 0.42 }); });
      }
      if (pbrSets.rusty_metal_02) {
        metalMats.forEach(function (m, idx) { applyPbrToMat(m, pbrSets.rusty_metal_02, { useDiffuse: idx === 0, normalScale: 0.72, ao: 0.68, roughness: 0.66 + idx * 0.06, metalness: 0.5 - idx * 0.06, env: 0.8 }); });
      }
      if (pbrSets.brown_mud_02) {
        sandbagMats.forEach(function (m) { applyPbrToMat(m, pbrSets.brown_mud_02, { useDiffuse: false, normalScale: 0.55, ao: 0.55, roughness: 0.95 }); });
      }
    }, 1200);

    // 1. Instanced 3D Field Grass Tufts with per-instance color/scale variation (altitude-culled for Drone view!)
    var tuftCount = (tName === 'HIGH' || tName === 'ULTRA') ? 1400 : 600;
    var grassTex = makeGrassTuftTexture();
    var p1 = new THREE.PlaneGeometry(0.95, 0.72); p1.translate(0, 0.34, 0);
    var p2 = new THREE.PlaneGeometry(0.95, 0.72); p2.rotateY(Math.PI * 0.5); p2.translate(0, 0.34, 0);
    var tuftGeo = new THREE.BufferGeometry();
    var pos1 = p1.attributes.position.array, pos2 = p2.attributes.position.array;
    var uv1 = p1.attributes.uv.array, uv2 = p2.attributes.uv.array;
    var norm1 = p1.attributes.normal.array, norm2 = p2.attributes.normal.array;
    var posAll = new Float32Array(pos1.length + pos2.length); posAll.set(pos1, 0); posAll.set(pos2, pos1.length);
    var uvAll = new Float32Array(uv1.length + uv2.length); uvAll.set(uv1, 0); uvAll.set(uv2, uv1.length);
    var normAll = new Float32Array(norm1.length + norm2.length); normAll.set(norm1, 0); normAll.set(norm2, norm1.length);
    var idx1 = p1.index.array, idx2 = p2.index.array;
    var idxAll = new Uint16Array(idx1.length + idx2.length); idxAll.set(idx1, 0);
    for (var ii = 0; ii < idx2.length; ii++) idxAll[idx1.length + ii] = idx2[ii] + 4;
    tuftGeo.setAttribute('position', new THREE.BufferAttribute(posAll, 3));
    tuftGeo.setAttribute('uv', new THREE.BufferAttribute(uvAll, 2));
    tuftGeo.setAttribute('normal', new THREE.BufferAttribute(normAll, 3));
    tuftGeo.setIndex(new THREE.BufferAttribute(idxAll, 1));
    p1.dispose(); p2.dispose();

    var grassMat = new THREE.MeshStandardMaterial({
      map: grassTex, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.93, metalness: 0.0, envMapIntensity: 0.35
    });
    grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
    grassInst.receiveShadow = true;
    grassInst.castShadow = false;
    var dummy = new THREE.Object3D();
    var gColors = [new THREE.Color(0x9ab37c), new THREE.Color(0x7c9662), new THREE.Color(0xb0a876)];
    var placed = 0;
    for (var g = 0; g < tuftCount * 2 && placed < tuftCount; g++) {
      var gx = (seeded(g * 4.13 + 1) - 0.5) * 66;
      var gz = (seeded(g * 8.27 + 7) - 0.5) * 44;
      if (Math.abs(gx) < 2.2 && seeded(g * 19.1) < 0.72) continue;
      var gy = H(gx, gz);
      var sc = 0.6 + seeded(g * 13.3) * 1.0;
      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set((seeded(g * 5.1) - 0.5) * 0.16, seeded(g * 9.7) * Math.PI * 2, (seeded(g * 3.3) - 0.5) * 0.16);
      dummy.scale.set(sc, sc * (0.72 + seeded(g * 6.7) * 0.6), sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(placed, dummy.matrix);
      if (grassInst.setColorAt) grassInst.setColorAt(placed, pick(gColors, g * 17.3));
      placed++;
    }
    grassInst.count = placed;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    root.add(grassInst);
    stats.grassTufts = placed;
    stats.grassVisible = true;

    // 2. Multi-Variant Sandbag Firing Bunkers (3 wear/color mats + per-bag size/slump/gap randomization)
    var bagGeos = [
      new THREE.BoxGeometry(0.68, 0.23, 0.34),
      new THREE.BoxGeometry(0.60, 0.26, 0.36),
      new THREE.BoxGeometry(0.74, 0.20, 0.32)
    ];
    bagGeos.forEach(ensureUv2);
    function addSandbagArc(cx, cz, radius, startAng, endAng, rows, seedBase) {
      addAoDecal(cx, cz, radius * 2.5, radius * 2.5);
      for (var r = 0; r < rows; r++) {
        var steps = Math.max(5, Math.floor((endAng - startAng) * radius * 1.45));
        for (var s = 0; s <= steps; s++) {
          var sd = seedBase + r * 31 + s * 7.3;
          // Occasional battle-damaged gap on top row
          if (r === rows - 1 && seeded(sd + 3.1) > 0.84) continue;
          var a = startAng + (endAng - startAng) * (s / steps) + (r % 2) * 0.06 + (seeded(sd) - 0.5) * 0.04;
          var rr = radius + (seeded(sd + 1.7) - 0.5) * 0.12;
          var bx = cx + Math.cos(a) * rr;
          var bz = cz + Math.sin(a) * rr;
          var bag = new THREE.Mesh(pick(bagGeos, sd + 2.1), pick(sandbagMats, sd + 5.7));
          bag.position.set(bx, H(bx, bz) + 0.11 + r * 0.20, bz);
          bag.rotation.set((seeded(sd + 4.3) - 0.5) * 0.12, -a + Math.PI * 0.5 + (seeded(sd + 6.1) - 0.5) * 0.16, (seeded(sd + 8.9) - 0.5) * 0.1);
          bag.castShadow = true; bag.receiveShadow = true;
          root.add(bag);
        }
      }
      stats.props++;
    }
    addSandbagArc(-9.5, 6.2, 2.2, -0.9, 1.35, 3, 11);
    addSandbagArc(-5.2, 1.5, 1.9, -1.1, 1.1, 3, 47);
    addSandbagArc(7.8, 4.8, 2.1, Math.PI - 1.2, Math.PI + 1.1, 3, 83);
    addSandbagArc(9.4, -5.5, 2.0, Math.PI - 1.0, Math.PI + 1.2, 2, 119);

    // 3A. Outpost Variant A: Bull Camo-Netted Forward Observation Post (-10.5, 2.8)
    var opX = -10.5, opZ = 2.8, opY = H(opX, opZ);
    addAoDecal(opX, opZ, 6.8, 5.4);
    var postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.6, 8);
    [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]].forEach(function (p, i) {
      var m = new THREE.Mesh(postGeo, woodMats[0]);
      m.position.set(opX + p[0], H(opX + p[0], opZ + p[1]) + 1.25, opZ + p[1]);
      m.rotation.z = (seeded(i * 5.3) - 0.5) * 0.08;
      m.castShadow = true; m.receiveShadow = true;
      root.add(m);
    });
    var canopyGeo = new THREE.PlaneGeometry(4.8, 3.4, 6, 4);
    var cPos = canopyGeo.attributes.position;
    for (var vi = 0; vi < cPos.count; vi++) {
      var vx = cPos.getX(vi), vy = cPos.getY(vi);
      cPos.setZ(vi, -0.22 * (1 - (vx * vx) / 6.5) * (1 - (vy * vy) / 3.5) + (seeded(vi * 3.1) - 0.5) * 0.06);
    }
    canopyGeo.computeVertexNormals();
    var canopy = new THREE.Mesh(canopyGeo, camoMatA);
    canopy.rotation.x = -Math.PI * 0.5;
    canopy.rotation.z = 0.05;
    canopy.position.set(opX, opY + 2.52, opZ);
    canopy.castShadow = true; canopy.receiveShadow = true;
    root.add(canopy);

    // 3B. Outpost Variant B: A-Frame Woodland Field Supply Tent on opposite flank (12.2, 6.4)
    var tx = 12.2, tz = 6.4, ty = H(tx, tz);
    addAoDecal(tx, tz, 5.2, 4.2);
    var tentGeo = new THREE.CylinderGeometry(0.05, 1.9, 3.8, 3);
    tentGeo.rotateZ(Math.PI * 0.5);
    tentGeo.scale(1, 0.85, 1.05);
    var tent = new THREE.Mesh(tentGeo, camoMatB);
    tent.position.set(tx, ty + 0.95, tz);
    tent.rotation.y = -0.35;
    tent.castShadow = true; tent.receiveShadow = true;
    root.add(tent);
    stats.props += 2;

    // 4. Multi-Variant Crates (3 distinct shapes & 3 materials) + Multi-Variant Fuel Drums (upright, dented olive, tipped-over)
    var crateVariants = [
      { geo: new THREE.BoxGeometry(0.95, 0.42, 0.48), mat: woodMats[1] }, // long olive ammo chest
      { geo: new THREE.BoxGeometry(0.68, 0.62, 0.58), mat: woodMats[2] }, // tall weathered supply crate
      { geo: new THREE.BoxGeometry(0.56, 0.34, 0.44), mat: woodMats[0] }  // small dark ration box
    ];
    crateVariants.forEach(function (cv) { ensureUv2(cv.geo); });
    [
      [opX + 0.65, opZ + 0.45, 0, 0.15, 0],
      [opX + 1.15, opZ + 0.62, 1, -0.42, 0],
      [opX + 0.85, opZ + 0.48, 2, 0.65, 0.42], // stacked on top
      [tx - 1.8, tz + 1.1, 1, 0.35, 0],
      [tx - 1.1, tz + 1.35, 0, -0.18, 0]
    ].forEach(function (cp, idx) {
      var cv = crateVariants[cp[2]];
      var cm = new THREE.Mesh(cv.geo, cv.mat);
      cm.position.set(cp[0], H(cp[0], cp[1]) + 0.24 + cp[4], cp[1]);
      cm.rotation.set(idx === 2 ? 0.04 : 0, cp[3], idx === 4 ? -0.06 : 0);
      cm.castShadow = true; cm.receiveShadow = true;
      root.add(cm);
    });

    var drumGeoA = new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12);
    var drumGeoB = new THREE.CylinderGeometry(0.30, 0.33, 0.86, 10); // slightly dented silhouette
    ensureUv2(drumGeoA); ensureUv2(drumGeoB);
    [
      { x: opX - 1.35, z: opZ + 0.55, g: drumGeoA, m: metalMats[0], tipped: false, yaw: 0.2 },
      { x: opX - 0.62, z: opZ + 0.88, g: drumGeoB, m: metalMats[1], tipped: false, yaw: 1.4 },
      { x: opX + 1.55, z: opZ - 0.65, g: drumGeoA, m: metalMats[2], tipped: true,  yaw: 0.7 }, // tipped on its side!
      { x: tx + 1.6,   z: tz - 1.2,   g: drumGeoB, m: metalMats[0], tipped: false, yaw: 2.1 }
    ].forEach(function (dp) {
      var dr = new THREE.Mesh(dp.g, dp.m);
      dr.position.set(dp.x, H(dp.x, dp.z) + (dp.tipped ? 0.31 : 0.45), dp.z);
      dr.rotation.set(dp.tipped ? Math.PI * 0.5 : 0, dp.yaw, dp.tipped ? 0.35 : 0);
      dr.castShadow = true; dr.receiveShadow = true;
      root.add(dr);
    });

    // Timber duckboards + radio mast + blinking beacon
    var boardGeo = new THREE.BoxGeometry(2.4, 0.08, 0.52); ensureUv2(boardGeo);
    for (var d = 0; d < 4; d++) {
      var db = new THREE.Mesh(boardGeo, woodMats[d % 2 === 0 ? 0 : 2]);
      db.position.set(opX + 1.7 + d * 0.64, H(opX + 1.7 + d * 0.64, opZ - 1.45) + 0.04, opZ - 1.45);
      db.rotation.y = Math.PI * 0.5 + (seeded(d * 4.3) - 0.5) * 0.08;
      db.receiveShadow = true;
      root.add(db);
    }
    var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 5.4, 8), metalMats[1]);
    mast.position.set(opX - 2.3, opY + 2.7, opZ - 1.5);
    mast.castShadow = true;
    root.add(mast);
    beaconLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff5522, toneMapped: false })
    );
    beaconLight.position.set(opX - 2.3, opY + 5.45, opZ - 1.5);
    root.add(beaconLight);
    stats.props += 10;

    // 5. Multi-Variant Anti-Tank Barriers (intact pyramid, chipped/tilted tooth, low concrete Jersey slab)
    var toothIntact = new THREE.ConeGeometry(0.72, 1.22, 4);
    var toothChipped = new THREE.CylinderGeometry(0.24, 0.74, 0.96, 4);
    var jerseySlab = new THREE.BoxGeometry(1.65, 0.78, 0.52);
    [toothIntact, toothChipped, jerseySlab].forEach(ensureUv2);
    var barrierSpecs = [
      [-4.2, 8.4, 0], [-2.5, 8.8, 1], [-0.8, 8.3, 0], [-3.3, 10.3, 2], [-1.5, 10.6, 1],
      [3.8, -4.6, 0], [5.4, -4.9, 2], [7.2, -4.4, 1], [4.6, -6.3, 0]
    ];
    barrierSpecs.forEach(function (tc, idx) {
      var geo = tc[2] === 0 ? toothIntact : (tc[2] === 1 ? toothChipped : jerseySlab);
      var tm = new THREE.Mesh(geo, concMats[idx % concMats.length]);
      tm.position.set(tc[0], H(tc[0], tc[1]) + (tc[2] === 2 ? 0.38 : 0.48), tc[1]);
      tm.rotation.set(tc[2] === 1 ? 0.14 : 0, Math.PI * 0.25 + (seeded(idx * 3.1) - 0.5) * 0.35, tc[2] === 1 ? -0.12 : 0);
      tm.castShadow = true; tm.receiveShadow = true;
      root.add(tm);
      addAoDecal(tc[0], tc[1], 2.0, 2.0);
    });
    stats.props += barrierSpecs.length;

    // 6. Multi-Variant Field Boulders (3 distinct rock geometries & stone/moss tints)
    var rockGeos = [
      new THREE.DodecahedronGeometry(0.85, 1),
      new THREE.IcosahedronGeometry(0.78, 0),
      new THREE.OctahedronGeometry(0.92, 1)
    ];
    // Irregular, darker boulders instead of smooth pale egg-shaped solids.
    rockGeos = rockGeos.map(function (src, gi) {
      var g = src.index ? src.toNonIndexed() : src;
      var p = g.attributes.position;
      for (var vi = 0; vi < p.count; vi++) {
        var x = p.getX(vi), y = p.getY(vi), z = p.getZ(vi);
        var k = 1 + 0.16 * Math.sin(x * 5.1 + y * 3.7 + gi) + 0.12 * Math.cos(z * 6.3 - y * 4.1);
        p.setXYZ(vi, x * k, y * k, z * k);
      }
      g.computeVertexNormals();
      return g;
    });
    rockGeos.forEach(ensureUv2);
    var boulderMats = concMats.map(function (m) {
      var b = m.clone();
      b.color.multiplyScalar(0.38);
      b.flatShading = true;
      return b;
    });
    setTimeout(function () {
      if (pbrSets.concrete_wall_008) {
        boulderMats.forEach(function (m) { applyPbrToMat(m, pbrSets.concrete_wall_008, { normalScale: 0.82, ao: 0.72, roughness: 0.96, env: 0.3 }); });
      }
    }, 1200);
    [
      [-14.5, 4.2, 1.15, 0], [-7.8, 12.2, 0.9, 1], [2.2, 9.6, 1.25, 2], [11.5, 8.2, 1.05, 0],
      [-16.2, -7.4, 1.4, 2], [14.2, -8.8, 1.3, 1], [-3.5, -9.2, 0.95, 0]
    ].forEach(function (rc, idx) {
      var rk = new THREE.Mesh(rockGeos[rc[3]], boulderMats[idx % boulderMats.length]);
      rk.position.set(rc[0], H(rc[0], rc[1]) + rc[2] * 0.34, rc[1]);
      rk.scale.set(rc[2] * (1.1 + seeded(idx * 4.1) * 0.4), rc[2] * (0.55 + seeded(idx * 6.3) * 0.35), rc[2] * (0.9 + seeded(idx * 8.7) * 0.35));
      rk.rotation.set(seeded(idx * 5.2), seeded(idx * 9.1), seeded(idx * 2.7));
      rk.castShadow = true; rk.receiveShadow = true;
      root.add(rk);
      addAoDecal(rc[0], rc[1], rc[2] * 2.6, rc[2] * 2.4);
    });

    // 7. Multi-Variant Realistic Pines (Poly Haven pine_bark PBR trunk + layered alpha-tested needle-card boughs — ZERO ConeGeometry!)
    var needleTex = (function () {
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
      var gx = cv.getContext('2d'); gx.clearRect(0, 0, 256, 256);
      for (var bi = 0; bi < 16; bi++) {
        var ang = (bi / 16) * Math.PI * 2 + (bi % 2) * 0.12;
        var len = 76 + ((bi * 41) % 42);
        gx.save(); gx.translate(128, 128); gx.rotate(ang);
        gx.strokeStyle = '#382718'; gx.lineWidth = 4.2;
        gx.beginPath(); gx.moveTo(0, 0); gx.lineTo(len * 0.85, 0); gx.stroke();
        for (var ni = 8; ni < len; ni += 4.5) {
          var sp = (1 - ni / len) * 28 + 7;
          gx.strokeStyle = (ni % 9 < 4) ? '#1b3116' : '#2b4721';
          gx.lineWidth = 2.5;
          gx.beginPath(); gx.moveTo(ni, 0); gx.lineTo(ni + 7, -sp);
          gx.moveTo(ni, 0); gx.lineTo(ni + 7, sp); gx.stroke();
        }
        gx.restore();
      }
      var tx = new THREE.CanvasTexture(cv);
      if (THREE.sRGBEncoding != null) tx.encoding = THREE.sRGBEncoding;
      tx.anisotropy = 4;
      return tx;
    })();
    var barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3928, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.3 });
    setTimeout(function () {
      if (pbrSets.pine_bark) applyPbrToMat(barkMat, pbrSets.pine_bark, { normalScale: 0.85, ao: 0.72, roughness: 0.94, env: 0.3 });
    }, 1200);
    var needleMats = [
      new THREE.MeshStandardMaterial({ map: needleTex, color: 0x9bb88c, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.92, envMapIntensity: 0.32 }),
      new THREE.MeshStandardMaterial({ map: needleTex, color: 0xb0be96, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.92, envMapIntensity: 0.32 }),
      new THREE.MeshStandardMaterial({ map: needleTex, color: 0x8d9676, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.28 })
    ];
    function addPineVariant(px, pz, sc, variant, seed) {
      var py = H(px, pz);
      addAoDecal(px, pz, 4.0 * sc, 4.0 * sc);
      var lean = (seeded(seed + 1.1) - 0.5) * 0.1;
      var trunkH = (variant === 0 ? 6.2 : (variant === 2 ? 5.4 : 5.2)) * sc;
      var trunkGeo = new THREE.CylinderGeometry(0.08 * sc, 0.26 * sc, trunkH, 8);
      ensureUv2(trunkGeo);
      var trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.position.set(px, py + trunkH * 0.48, pz);
      trunk.rotation.z = lean;
      trunk.castShadow = true; trunk.receiveShadow = true;
      root.add(trunk);

      var tiers = variant === 2 ? 4 : (variant === 0 ? 7 : 6);
      var nMat = needleMats[variant % needleMats.length];
      for (var tIdx = 0; tIdx < tiers; tIdx++) {
        var frac = tIdx / Math.max(1, tiers - 1);
        var rad = ((variant === 0 ? 2.15 : 2.65) * (1.0 - frac * 0.68)) * sc;
        var yPos = py + ((variant === 2 ? 2.6 : 1.55) + frac * (trunkH * 0.72));
        var card = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2, rad * 2), nMat);
        card.position.set(px + lean * frac * 0.45, yPos, pz);
        card.rotation.set(-Math.PI * 0.5 + (seeded(seed + tIdx * 3.1) - 0.5) * 0.34, tIdx * 1.25 + seeded(seed), (seeded(seed + tIdx * 7.3) - 0.5) * 0.28);
        card.castShadow = true; card.receiveShadow = true;
        root.add(card);
      }
      stats.props++;
    }
    [
      [-19.5, 6.5, 1.18, 0, 1], [-21.0, 11.2, 0.95, 2, 2], [-16.8, -11.5, 1.22, 1, 3],
      [17.5, 9.8, 1.08, 1, 4], [19.8, -10.5, 1.26, 0, 5], [-8.5, -13.2, 0.98, 2, 6]
    ].forEach(function (pt) { addPineVariant(pt[0], pt[1], pt[2], pt[3], pt[4]); });

    // 8A. Wreck Variant A: Burned-Out Tank Hull with Blown-Off Tilted Turret (1.8, 2.6)
    var wx = 1.8, wz = 2.6, wy = H(wx, wz);
    addAoDecal(wx, wz, 5.2, 3.6);
    var hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 1.85), metalMats[0]); ensureUv2(hull.geometry);
    hull.position.set(wx, wy + 0.42, wz);
    hull.rotation.set(0.08, 0.42, -0.11);
    hull.castShadow = true; hull.receiveShadow = true;
    root.add(hull);
    var turret = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.58, 1.25), metalMats[2]); ensureUv2(turret.geometry);
    turret.position.set(wx - 0.45, wy + 0.98, wz + 0.42);
    turret.rotation.set(-0.18, 1.15, 0.24);
    turret.castShadow = true;
    root.add(turret);
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.1, 8), metalMats[2]);
    barrel.rotation.z = Math.PI * 0.5;
    barrel.position.set(wx + 0.45, wy + 1.05, wz + 0.55);
    barrel.rotation.y = 0.7;
    root.add(barrel);
    var glowCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.7, toneMapped: false })
    );
    glowCore.position.set(wx + 0.25, wy + 0.82, wz - 0.15);
    root.add(glowCore);

    // 8B. Wreck Variant B: Charred Overturned Armored Scout Vehicle (-2.8, -3.4)
    var sx = -2.8, sz = -3.4, sy = H(sx, sz);
    addAoDecal(sx, sz, 4.2, 2.8);
    var scoutBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 1.38), metalMats[1]); ensureUv2(scoutBody.geometry);
    scoutBody.position.set(sx, sy + 0.46, sz);
    scoutBody.rotation.set(0.28, -0.65, 2.72); // overturned on its side/roof!
    scoutBody.castShadow = true; scoutBody.receiveShadow = true;
    root.add(scoutBody);
    var wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
    [[-0.8, 0.65], [0.85, 0.65], [-0.8, -0.65]].forEach(function (wp) { // 3 wheels (1 missing!)
      var wh = new THREE.Mesh(wheelGeo, metalMats[2]);
      wh.position.set(sx + wp[0] * 0.75, sy + 0.55, sz + wp[1] * 0.7);
      wh.rotation.set(0.4, 0.3, 1.2);
      root.add(wh);
    });
    stats.props += 2;

    var eCount = 36;
    var ePos = new Float32Array(eCount * 3);
    emberData = [];
    for (var ei = 0; ei < eCount; ei++) {
      emberData.push({ phase: seeded(ei * 4.7), rx: (seeded(ei * 8.1) - 0.5) * 1.6, rz: (seeded(ei * 6.3) - 0.5) * 1.2, spd: 0.45 + seeded(ei * 3.9) * 0.65 });
      ePos[ei * 3] = wx; ePos[ei * 3 + 1] = wy + 0.8; ePos[ei * 3 + 2] = wz;
    }
    var eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    var eMat = new THREE.PointsMaterial({ color: 0xff9438, size: 0.16, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    emberPts = new THREE.Points(eGeo, eMat);
    root.add(emberPts);

    stats.built = true;
  }

  function applyPixelBudget() {
    try {
      var eng = E();
      if (!eng || !eng.renderer || isLowOrMobile()) return;
      var t = tier();
      var maxPx = t === 'ULTRA' ? 3100000 : (t === 'HIGH' ? 2304000 : 1296000);
      var vw = Math.max(1, global.innerWidth), vh = Math.max(1, global.innerHeight);
      var curDpr = eng.renderer.getPixelRatio ? eng.renderer.getPixelRatio() : 1;
      var px = vw * vh * curDpr * curDpr;
      if (px > maxPx) {
        var cappedDpr = Math.max(1.0, Math.sqrt(maxPx / (vw * vh)));
        eng.renderer.setPixelRatio(Math.min(curDpr, cappedDpr));
        stats.pixelCapApplied = true;
      }
    } catch (_) {}
  }

  function tick(dt) {
    if (!enabled || !built) return;
    animTime += Math.min(dt || 0.016, 0.05);
    var eng = E();
    if (grassInst && eng && eng.camera) {
      var vis = eng.camera.position.y < 44;
      if (grassInst.visible !== vis) {
        grassInst.visible = vis;
        stats.grassVisible = vis;
      }
    }
    if (beaconLight) {
      beaconLight.visible = (Math.sin(animTime * 4.2) > 0.15);
    }
    if (emberPts && emberData) {
      var arr = emberPts.geometry.attributes.position.array;
      var wy = H(1.8, 2.6);
      for (var i = 0; i < emberData.length; i++) {
        var d = emberData[i];
        var t = (animTime * d.spd + d.phase) % 1.0;
        arr[i * 3]     = 1.8 + d.rx + Math.sin(animTime * 1.8 + i) * 0.25 + t * 0.85;
        arr[i * 3 + 1] = wy + 0.75 + t * 4.8;
        arr[i * 3 + 2] = 2.6 + d.rz + Math.cos(animTime * 1.5 + i) * 0.2;
      }
      emberPts.geometry.attributes.position.needsUpdate = true;
    }
  }

  function toggleShowcaseCamera() {
    var eng = E();
    if (!eng || !eng.camera) return;
    if (!showcaseCamOn) {
      savedCam = {
        pos: eng.camera.position.clone(),
        target: eng.controls && eng.controls.target ? eng.controls.target.clone() : new THREE.Vector3(0, 0, 0)
      };
      var gy = H(-16, 14.5);
      eng.camera.position.set(-16, gy + 5.8, 14.5);
      if (eng.controls && eng.controls.target) {
        eng.controls.target.set(6, gy + 1.0, -3.0);
        eng.controls.update();
      }
      showcaseCamOn = true;
    } else if (savedCam) {
      eng.camera.position.copy(savedCam.pos);
      if (eng.controls && eng.controls.target) {
        eng.controls.target.copy(savedCam.target);
        eng.controls.update();
      }
      showcaseCamOn = false;
    }
  }

  function bindKeys() {
    global.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'v' || e.key === 'V') toggleShowcaseCamera();
    });
  }

  function boot() {
    if (!enabled) return;
    var eng = E();
    if (!eng || !eng.scene || !global.THREE) {
      setTimeout(boot, 180);
      return;
    }
    THREE = global.THREE;
    applyPixelBudget();
    loadHdriEnv();
    upgradeExistingMaterials();
    buildShowcasePatch();
    bindKeys();
    global.addEventListener('lunc-quality-change', function () {
      setTimeout(applyPixelBudget, 80);
    });
    if (eng.onTick) eng.onTick(tick);
    else {
      var last = performance.now();
      (function loop() {
        var now = performance.now();
        tick((now - last) * 0.001);
        last = now;
        requestAnimationFrame(loop);
      })();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    setTimeout(boot, 60);
  }

  LB.vis2026 = {
    getState: function () { return Object.assign({}, stats); },
    toggleShowcaseCamera: toggleShowcaseCamera
  };
})(typeof window !== 'undefined' ? window : globalThis);
