/* LUNC Battlefield v12.0.92 — 2026 Open-World Field Visual Overhaul (?vis2026=0)
 * Visual layer only: never touches market data, frontline math, Moon Shot, Commander or DataTruth labels.
 * - Real CC0 1K Poly Haven outdoor sky HDRI (kloofendal_48d_partly_cloudy_puresky_1k.hdr) via pure-JS RGBE loader -> PMREM
 * - Real CC0 1K Poly Haven PBR maps (Diffuse + Normal + packed ARM AO/Roughness/Metalness) on open-world terrain, mud, concrete & rusted steel
 * - High-density Frontline Field Showcase Patch: instanced altitude-culled 3D grass tufts, stacked sandbag bunkers,
 *   camo-netted forward command post, dragon's-teeth anti-tank blocks, weathered boulders, multi-tiered pines,
 *   smoking armored wreck, and ground-contact AO decals
 * - Martin-style pixel budget cap (~2.3M px on HIGH) so Retina MacBooks stay smooth
 * - Showcase camera toggle ('V' key) without altering existing WASD/orbit/zoom/top-down Drone controls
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
    grassTufts: 0, grassVisible: false, props: 0, tier: 'HIGH', pixelCapApplied: false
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

  // ---- Pure-JS Radiance RGBE (.hdr) Decoder -> THREE.DataTexture (no external RGBELoader needed) ----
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
      // Convert RGBE -> tone-compressed sRGB-friendly equirect RGBA8 (high dynamic sun + soft sky bounce)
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
        // Dim HDRI (0.40x) + soft Reinhard compress so PMREM gives crisp directional reflections without washing out matte materials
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
    loader.load(base + 'diff_1k.jpg', function (t) { set.map = prep(t, true); done(); }, undefined, done);
    loader.load(base + 'nor_gl_1k.jpg', function (t) { set.normalMap = prep(t, false); done(); }, undefined, done);
    loader.load(base + 'arm_1k.jpg', function (t) { set.armMap = prep(t, false); done(); }, undefined, done);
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

    // 1. Open-world field terrain: real 1K CC0 grass/earth/rock PBR blended with vertex colors
    loadPbrSet('aerial_grass_rock', 22, 14, function (set) {
      try {
        var gm = LB.materials && LB.materials.get ? LB.materials.get('terrain.ground') : null;
        if (gm) {
          applyPbrToMat(gm, set, { useDiffuse: true, normalScale: 0.28, ao: 0.62, roughness: 0.96, metalness: 0.02, env: 0.42 });
        }
        eng.scene.traverse(function (o) {
          if (o && o.isMesh && o.material === gm) ensureUv2(o.geometry);
        });
      } catch (_) {}
    });

    // 2. Concrete bunkers, barricades & stone structures: real 1K CC0 concrete PBR
    loadPbrSet('concrete_wall_008', 2, 2, function (set) {
      try {
        var keys = ['structure.concrete', 'structure.bunker', 'prop.rock', 'prop.sandbag'];
        if (LB.materials && LB.materials.get) {
          keys.forEach(function (k) {
            var m = LB.materials.get(k);
            if (m) applyPbrToMat(m, set, { useDiffuse: k !== 'prop.sandbag', normalScale: 0.75, ao: 0.7, roughness: 0.88, env: 0.85 });
          });
        }
      } catch (_) {}
    });

    // 3. Rusted steel / armor / metal props: real 1K CC0 metal PBR (normal + roughness/AO)
    loadPbrSet('rusty_metal_02', 2, 2, function (set) {
      try {
        var keys = ['prop.metal', 'structure.metal', 'unit.bullArmor', 'unit.bearArmor'];
        if (LB.materials && LB.materials.get) {
          keys.forEach(function (k) {
            var m = LB.materials.get(k);
            if (m) applyPbrToMat(m, set, { useDiffuse: k.indexOf('unit.') !== 0, normalScale: 0.45, ao: 0.5, roughness: 0.62, metalness: 0.42, env: 1.25 });
          });
        }
      } catch (_) {}
    });

    // 4. Mud / trench earthworks
    loadPbrSet('brown_mud_02', 3, 3, null);
  }

  // ---- Procedural Alpha-Tested Grass Blade Card Texture (crisp multi-blade tuft) ----
  function makeGrassTuftTexture() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 42; i++) {
      var bx = 18 + seeded(i * 3.7) * 220;
      var h = 95 + seeded(i * 7.1) * 145;
      var lean = (seeded(i * 11.3) - 0.5) * 68;
      var w = 4 + seeded(i * 5.3) * 6;
      var grd = g.createLinearGradient(bx, 256, bx + lean, 256 - h);
      var dry = seeded(i * 13.7) > 0.68;
      grd.addColorStop(0, dry ? '#3d3822' : '#2a3b1f');
      grd.addColorStop(0.55, dry ? '#7c7042' : '#4f6a34');
      grd.addColorStop(1, dry ? '#b3a368' : '#7b994c');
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

  // ---- Soft Ground-Contact AO Decal Texture ----
  function makeContactAoTexture() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    grd.addColorStop(0, 'rgba(6,10,6,0.72)');
    grd.addColorStop(0.55, 'rgba(8,12,8,0.36)');
    grd.addColorStop(1, 'rgba(8,12,8,0.0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // ---- Build High-Density Open-World Frontline Field Showcase Patch ----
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

    // Shared showcase PBR materials (populated immediately & upgraded as 1K Poly Haven maps arrive)
    var concMat = new THREE.MeshStandardMaterial({ color: 0x565a54, roughness: 0.92, metalness: 0.04, envMapIntensity: 0.45 });
    var metalMat = new THREE.MeshStandardMaterial({ color: 0x4e4237, roughness: 0.64, metalness: 0.52, envMapIntensity: 0.85 });
    var mudMat = new THREE.MeshStandardMaterial({ color: 0x44392b, roughness: 0.96, metalness: 0.02, envMapIntensity: 0.35 });
    var sandbagMat = new THREE.MeshStandardMaterial({ color: 0x6b6046, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.35 });
    var woodMat = new THREE.MeshStandardMaterial({ color: 0x433222, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.35 });
    var camoMat = new THREE.MeshStandardMaterial({ color: 0x26351e, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.35, side: THREE.DoubleSide });
    var foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b3018, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.32 });

    // Bind 1K Poly Haven PBR maps once loaded
    setTimeout(function () {
      if (pbrSets.concrete_wall_008) applyPbrToMat(concMat, pbrSets.concrete_wall_008, { normalScale: 0.85, ao: 0.75, roughness: 0.92, env: 0.45 });
      if (pbrSets.rusty_metal_02) applyPbrToMat(metalMat, pbrSets.rusty_metal_02, { normalScale: 0.75, ao: 0.7, roughness: 0.62, metalness: 0.52, env: 0.85 });
      if (pbrSets.brown_mud_02) {
        applyPbrToMat(mudMat, pbrSets.brown_mud_02, { normalScale: 0.8, ao: 0.65, roughness: 0.95, env: 0.6 });
        applyPbrToMat(sandbagMat, pbrSets.brown_mud_02, { useDiffuse: false, normalScale: 0.55, ao: 0.55, roughness: 0.94 });
      }
    }, 1200);

    // 1. Instanced 3D Field Grass Tufts (1400 on HIGH/ULTRA, 600 on MEDIUM; altitude-culled for Drone view!)
    var tuftCount = (tName === 'HIGH' || tName === 'ULTRA') ? 1400 : 600;
    var grassTex = makeGrassTuftTexture();
    // Crossed 2-plane tuft geometry
    var p1 = new THREE.PlaneGeometry(0.95, 0.72);
    p1.translate(0, 0.34, 0);
    var p2 = new THREE.PlaneGeometry(0.95, 0.72);
    p2.rotateY(Math.PI * 0.5);
    p2.translate(0, 0.34, 0);
    var tuftGeo = new THREE.BufferGeometry();
    var pos1 = p1.attributes.position.array, pos2 = p2.attributes.position.array;
    var uv1 = p1.attributes.uv.array, uv2 = p2.attributes.uv.array;
    var norm1 = p1.attributes.normal.array, norm2 = p2.attributes.normal.array;
    var posAll = new Float32Array(pos1.length + pos2.length);
    posAll.set(pos1, 0); posAll.set(pos2, pos1.length);
    var uvAll = new Float32Array(uv1.length + uv2.length);
    uvAll.set(uv1, 0); uvAll.set(uv2, uv1.length);
    var normAll = new Float32Array(norm1.length + norm2.length);
    normAll.set(norm1, 0); normAll.set(norm2, norm1.length);
    var idx1 = p1.index.array, idx2 = p2.index.array;
    var idxAll = new Uint16Array(idx1.length + idx2.length);
    idxAll.set(idx1, 0);
    for (var ii = 0; ii < idx2.length; ii++) idxAll[idx1.length + ii] = idx2[ii] + 4;
    tuftGeo.setAttribute('position', new THREE.BufferAttribute(posAll, 3));
    tuftGeo.setAttribute('uv', new THREE.BufferAttribute(uvAll, 2));
    tuftGeo.setAttribute('normal', new THREE.BufferAttribute(normAll, 3));
    tuftGeo.setIndex(new THREE.BufferAttribute(idxAll, 1));
    p1.dispose(); p2.dispose();

    var grassMat = new THREE.MeshStandardMaterial({
      map: grassTex, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.92, metalness: 0.0
    });
    grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
    grassInst.receiveShadow = true;
    grassInst.castShadow = false;
    var dummy = new THREE.Object3D();
    var placed = 0;
    for (var g = 0; g < tuftCount * 2 && placed < tuftCount; g++) {
      // Dense around the frontline showcase patch (-32..+32, -22..+22)
      var gx = (seeded(g * 4.13 + 1) - 0.5) * 66;
      var gz = (seeded(g * 8.27 + 7) - 0.5) * 44;
      // Leave muddy no-man's-land center trench slightly sparser
      if (Math.abs(gx) < 2.2 && seeded(g * 19.1) < 0.72) continue;
      var gy = H(gx, gz);
      var sc = 0.65 + seeded(g * 13.3) * 0.95;
      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set((seeded(g * 5.1) - 0.5) * 0.14, seeded(g * 9.7) * Math.PI * 2, (seeded(g * 3.3) - 0.5) * 0.14);
      dummy.scale.set(sc, sc * (0.75 + seeded(g * 6.7) * 0.55), sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(placed++, dummy.matrix);
    }
    grassInst.count = placed;
    grassInst.instanceMatrix.needsUpdate = true;
    root.add(grassInst);
    stats.grassTufts = placed;
    stats.grassVisible = true;

    // 2. Curved Sandbag Firing Bunkers & Trench Emplacements in Showcase Patch
    var bagGeo = new THREE.BoxGeometry(0.68, 0.24, 0.34);
    ensureUv2(bagGeo);
    function addSandbagArc(cx, cz, radius, startAng, endAng, rows) {
      addAoDecal(cx, cz, radius * 2.5, radius * 2.5);
      for (var r = 0; r < rows; r++) {
        var steps = Math.max(5, Math.floor((endAng - startAng) * radius * 1.45));
        for (var s = 0; s <= steps; s++) {
          var a = startAng + (endAng - startAng) * (s / steps) + (r % 2) * 0.06;
          var bx = cx + Math.cos(a) * radius;
          var bz = cz + Math.sin(a) * radius;
          var bag = new THREE.Mesh(bagGeo, sandbagMat);
          bag.position.set(bx, H(bx, bz) + 0.12 + r * 0.21, bz);
          bag.rotation.y = -a + Math.PI * 0.5;
          bag.castShadow = true; bag.receiveShadow = true;
          root.add(bag);
        }
      }
      stats.props++;
    }
    addSandbagArc(-9.5, 6.2, 2.2, -0.9, 1.35, 3);
    addSandbagArc(-5.2, 1.5, 1.9, -1.1, 1.1, 3);
    addSandbagArc(7.8, 4.8, 2.1, Math.PI - 1.2, Math.PI + 1.1, 3);
    addSandbagArc(9.4, -5.5, 2.0, Math.PI - 1.0, Math.PI + 1.2, 3);

    // 3. Bull Forward Observation Outpost (Camo Netting Canopy + Radio Mast + Fuel Drums + Ammo Crates + Duckboards)
    var opX = -10.5, opZ = 2.8, opY = H(opX, opZ);
    addAoDecal(opX, opZ, 6.8, 5.4);
    var postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.6, 8);
    [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]].forEach(function (p) {
      var m = new THREE.Mesh(postGeo, woodMat);
      m.position.set(opX + p[0], H(opX + p[0], opZ + p[1]) + 1.25, opZ + p[1]);
      m.castShadow = true; m.receiveShadow = true;
      root.add(m);
    });
    var canopyGeo = new THREE.PlaneGeometry(4.8, 3.4, 6, 4);
    var cPos = canopyGeo.attributes.position;
    for (var vi = 0; vi < cPos.count; vi++) {
      var vx = cPos.getX(vi), vy = cPos.getY(vi);
      cPos.setZ(vi, -0.18 * (1 - (vx * vx) / 6.5) * (1 - (vy * vy) / 3.5));
    }
    canopyGeo.computeVertexNormals();
    var canopy = new THREE.Mesh(canopyGeo, camoMat);
    canopy.rotation.x = -Math.PI * 0.5;
    canopy.position.set(opX, opY + 2.52, opZ);
    canopy.castShadow = true; canopy.receiveShadow = true;
    root.add(canopy);

    // Timber duckboards + ammo crates + steel fuel drums
    var boardGeo = new THREE.BoxGeometry(2.6, 0.08, 0.55);
    ensureUv2(boardGeo);
    for (var d = 0; d < 4; d++) {
      var db = new THREE.Mesh(boardGeo, woodMat);
      db.position.set(opX + 1.8 + d * 0.65, H(opX + 1.8 + d * 0.65, opZ - 1.5) + 0.04, opZ - 1.5);
      db.rotation.y = Math.PI * 0.5;
      db.receiveShadow = true;
      root.add(db);
    }
    var drumGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12);
    ensureUv2(drumGeo);
    [[-1.3, 0.6], [-0.55, 0.85], [1.4, -0.6]].forEach(function (dp) {
      var dr = new THREE.Mesh(drumGeo, metalMat);
      dr.position.set(opX + dp[0], H(opX + dp[0], opZ + dp[1]) + 0.46, opZ + dp[1]);
      dr.castShadow = true; dr.receiveShadow = true;
      root.add(dr);
    });
    var crateGeo = new THREE.BoxGeometry(0.85, 0.48, 0.52);
    ensureUv2(crateGeo);
    for (var cr = 0; cr < 3; cr++) {
      var cm = new THREE.Mesh(crateGeo, woodMat);
      cm.position.set(opX + 0.6 + cr * 0.35, opY + 0.24 + (cr === 2 ? 0.48 : 0), opZ + 0.45);
      cm.rotation.y = cr * 0.22;
      cm.castShadow = true; cm.receiveShadow = true;
      root.add(cm);
    }
    // Radio mast + blinking amber-red tactical beacon
    var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 5.4, 8), metalMat);
    mast.position.set(opX - 2.3, opY + 2.7, opZ - 1.5);
    mast.castShadow = true;
    root.add(mast);
    var beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5522, toneMapped: false });
    beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), beaconMat);
    beaconLight.position.set(opX - 2.3, opY + 5.45, opZ - 1.5);
    root.add(beaconLight);
    stats.props += 8;

    // 4. Concrete Dragon's-Teeth Anti-Tank Obstacles (PBR concrete_wall_008)
    var toothGeo = new THREE.ConeGeometry(0.72, 1.22, 4);
    ensureUv2(toothGeo);
    var teethCoords = [
      [-4.2, 8.4], [-2.5, 8.8], [-0.8, 8.3], [-3.4, 10.2], [-1.6, 10.5],
      [3.8, -4.6], [5.4, -4.9], [7.0, -4.4], [4.6, -6.3]
    ];
    teethCoords.forEach(function (tc, idx) {
      var tm = new THREE.Mesh(toothGeo, concMat);
      tm.position.set(tc[0], H(tc[0], tc[1]) + 0.52, tc[1]);
      tm.rotation.y = Math.PI * 0.25 + (seeded(idx * 3.1) - 0.5) * 0.2;
      tm.castShadow = true; tm.receiveShadow = true;
      root.add(tm);
      addAoDecal(tc[0], tc[1], 2.0, 2.0);
    });
    stats.props += teethCoords.length;

    // 5. Weathered Field Boulders & Earth Berms
    var rockGeo = new THREE.DodecahedronGeometry(0.85, 1);
    ensureUv2(rockGeo);
    var rockCoords = [
      [-14.5, 4.2, 1.15], [-7.8, 12.2, 0.9], [2.2, 9.6, 1.25], [11.5, 8.2, 1.05],
      [-16.2, -7.4, 1.4], [14.2, -8.8, 1.3], [-3.5, -9.2, 0.95]
    ];
    rockCoords.forEach(function (rc, idx) {
      var rk = new THREE.Mesh(rockGeo, concMat);
      rk.position.set(rc[0], H(rc[0], rc[1]) + rc[2] * 0.35, rc[1]);
      rk.scale.set(rc[2] * 1.25, rc[2] * 0.72, rc[2] * 1.05);
      rk.rotation.set(seeded(idx * 5.2), seeded(idx * 9.1), seeded(idx * 2.7));
      rk.castShadow = true; rk.receiveShadow = true;
      root.add(rk);
      addAoDecal(rc[0], rc[1], rc[2] * 2.6, rc[2] * 2.4);
    });

    // 6. Multi-Tiered Natural Field Pines & Scrub Bushes around Showcase Flanks
    function addPine(px, pz, sc) {
      var py = H(px, pz);
      addAoDecal(px, pz, 3.6 * sc, 3.6 * sc);
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * sc, 0.2 * sc, 2.2 * sc, 7), woodMat);
      trunk.position.set(px, py + 1.05 * sc, pz);
      trunk.castShadow = true;
      root.add(trunk);
      for (var tierIdx = 0; tierIdx < 4; tierIdx++) {
        var r = (1.65 - tierIdx * 0.34) * sc;
        var h = (1.75 - tierIdx * 0.22) * sc;
        var cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), foliageMat);
        cone.position.set(px, py + (2.0 + tierIdx * 1.05) * sc, pz);
        cone.rotation.y = tierIdx * 0.55;
        cone.castShadow = true; cone.receiveShadow = true;
        root.add(cone);
      }
      stats.props++;
    }
    [
      [-19.5, 6.5, 1.15], [-21.0, 11.2, 0.95], [-16.8, -11.5, 1.2],
      [17.5, 9.8, 1.1], [19.8, -10.5, 1.25], [-8.5, -13.2, 1.0]
    ].forEach(function (pt) { addPine(pt[0], pt[1], pt[2]); });

    // 7. Smoking Burned-Out Armored Wreck in No-Man's-Land (x = 1.8, z = 2.6) with warm ember sparks
    var wx = 1.8, wz = 2.6, wy = H(wx, wz);
    addAoDecal(wx, wz, 5.2, 3.6);
    var hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 1.85), metalMat);
    ensureUv2(hull.geometry);
    hull.position.set(wx, wy + 0.42, wz);
    hull.rotation.set(0.08, 0.42, -0.11);
    hull.castShadow = true; hull.receiveShadow = true;
    root.add(hull);
    var turret = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.58, 1.25), metalMat);
    turret.position.set(wx - 0.15, wy + 1.02, wz + 0.12);
    turret.rotation.set(-0.06, 0.95, 0.14);
    turret.castShadow = true;
    root.add(turret);
    var glowCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.72, toneMapped: false })
    );
    glowCore.position.set(wx + 0.25, wy + 0.82, wz - 0.15);
    root.add(glowCore);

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

  // ---- Martin-Style Pixel Budget Cap (~2.3M pixels on HIGH) ----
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

  // ---- Per-Frame Update (Altitude-Culled Grass LOD + Beacon + Wreck Embers) ----
  function tick(dt) {
    if (!enabled || !built) return;
    animTime += Math.min(dt || 0.016, 0.05);
    var eng = E();
    if (grassInst && eng && eng.camera) {
      // Smoothly hide 3D grass tufts when zoomed way out in Bird's-Eye / Drone view for crisp perf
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

  // ---- Showcase Field Camera Toggle ('V' key, non-destructive) ----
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
