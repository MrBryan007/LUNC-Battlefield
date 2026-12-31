/* LUNC Battlefield v12.0.91 — Dead Exchange Slice 4: Flickering Fires, Pooled Point Lights, Smoke & Embers (?deadfire=0)
 * PC-first extreme realism visual layer; never touches market math, armies, frontline or DataTruth labels.
 * - Attaches big roaring layered fires to LUNCBattle.finrow.getFireAnchors() (burning wrecks along the wet avenue)
 * - Constant-count pooled real THREE.PointLight per tier (ULTRA 4, HIGH 3, MEDIUM 2, LOW 0) created ONCE so shaders
 *   never recompile, dynamically bound to the nearest fire anchors with organic multi-frequency flicker
 * - Custom dark-on-top / orange-underneath oily smoke plumes rising & drifting with cross-canyon wind
 * - Preallocated additive rising ember sparks (THREE.Points)
 * Kill switch: ?deadfire=0 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('deadfire') === '1' || qs.get('finrow') === '1';

  var CAPS = {
    LOW:    { lights: 0, smokes: 10, embers: 0,   flamesPerSite: 2 },
    MEDIUM: { lights: 2, smokes: 24, embers: 60,  flamesPerSite: 3 },
    HIGH:   { lights: 3, smokes: 42, embers: 120, flamesPerSite: 4 },
    ULTRA:  { lights: 4, smokes: 56, embers: 180, flamesPerSite: 4 }
  };

  var THREE = null, root = null, built = false, animTime = 0;
  var anchors = [], flameSprites = [], glowMeshes = [], lights = [], smokes = [];
  var emberPts = null, emberData = null;
  var stats = { enabled: enabled, built: false, tier: 'HIGH', sites: 0, lights: 0, smokes: 0, embers: 0 };

  function E() { return LB.engine; }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function tier() { try { var t = LB.quality.getEffectiveName(); return CAPS[t] ? t : 'HIGH'; } catch (_) { return 'HIGH'; } }
  function getCap() {
    var t = tier();
    var mob = !!(E() && E().mobile) || global.innerWidth < 760;
    return mob ? CAPS.LOW : CAPS[t];
  }

  function makeFlameTex() {
    var S = 128;
    var c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    // Layered turbulent flame silhouette (bright white-gold core -> vivid orange -> deep crimson tip)
    var blobs = [
      { x: 64, y: 92, rx: 38, ry: 34, c0: 'rgba(255,250,210,1)', c1: 'rgba(255,150,32,0.85)', c2: 'rgba(220,48,12,0)' },
      { x: 50, y: 68, rx: 28, ry: 42, c0: 'rgba(255,220,120,0.9)', c1: 'rgba(255,110,20,0.7)', c2: 'rgba(180,30,8,0)' },
      { x: 78, y: 64, rx: 26, ry: 44, c0: 'rgba(255,210,110,0.9)', c1: 'rgba(255,105,18,0.68)', c2: 'rgba(170,26,8,0)' },
      { x: 64, y: 40, rx: 22, ry: 36, c0: 'rgba(255,165,45,0.82)', c1: 'rgba(235,68,14,0.45)', c2: 'rgba(140,18,6,0)' }
    ];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      g.save();
      g.translate(b.x, b.y);
      g.scale(1, b.ry / b.rx);
      var gr = g.createRadialGradient(0, 0, 2, 0, 0, b.rx);
      gr.addColorStop(0, b.c0);
      gr.addColorStop(0.45, b.c1);
      gr.addColorStop(1, b.c2);
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, b.rx, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeSmokeTex() {
    // Dark oily charcoal on top, warm orange fire-underlight along the bottom rim!
    var S = 128;
    var c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    var puffs = [
      { x: 64, y: 54, r: 44, col: 'rgba(18,21,26,0.72)' },
      { x: 46, y: 64, r: 34, col: 'rgba(24,26,31,0.62)' },
      { x: 82, y: 62, r: 34, col: 'rgba(22,25,30,0.62)' },
      { x: 64, y: 38, r: 32, col: 'rgba(14,17,22,0.58)' }
    ];
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[i];
      var gr = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      gr.addColorStop(0, p.col);
      gr.addColorStop(0.65, p.col.slice(0, p.col.lastIndexOf(',')) + ',0.32)');
      gr.addColorStop(1, 'rgba(18,21,26,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    // Warm orange bounce glow along lower belly of smoke puff
    var under = g.createRadialGradient(64, 90, 4, 64, 88, 38);
    under.addColorStop(0, 'rgba(255,112,34,0.55)');
    under.addColorStop(0.55, 'rgba(210,72,18,0.22)');
    under.addColorStop(1, 'rgba(180,45,10,0)');
    g.fillStyle = under;
    g.beginPath(); g.arc(64, 88, 38, 0, Math.PI * 2); g.fill();

    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeGlowTex() {
    var S = 64;
    var c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,155,48,0.85)');
    gr.addColorStop(0.42, 'rgba(255,90,22,0.42)');
    gr.addColorStop(1, 'rgba(255,60,12,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function collectAnchors() {
    var list = (LB.finrow && LB.finrow.getFireAnchors) ? LB.finrow.getFireAnchors() : [];
    if (!list || !list.length) {
      // Fallback street anchors if ?finrow=0
      list = [
        { x: -16, y: H(-16, -4.2) + 0.6, z: -4.2, radius: 1.4, intensity: 1.15 },
        { x:  14, y: H( 14,  4.3) + 0.6, z:  4.3, radius: 1.4, intensity: 1.10 },
        { x:  -5, y: H( -5,  4.5) + 0.6, z:  4.5, radius: 1.3, intensity: 1.05 },
        { x: -29, y: H(-29,  4.4) + 0.6, z:  4.4, radius: 1.3, intensity: 1.00 },
        { x:  38, y: H( 38,  4.5) + 0.6, z:  4.5, radius: 1.3, intensity: 1.00 }
      ];
    }
    return list;
  }

  function build() {
    THREE = E().THREE;
    root = new THREE.Group();
    root.name = 'deadx-fires';

    var cap = getCap();
    stats.tier = tier();
    anchors = collectAnchors();
    stats.sites = anchors.length;

    var flameTex = makeFlameTex();
    var smokeTex = makeSmokeTex();
    var glowTex = makeGlowTex();

    var glowGeo = new THREE.PlaneGeometry(1, 1);
    glowGeo.rotateX(-Math.PI / 2);

    // 1. Layered roaring flames & ground fire-spill discs at each burning wreck
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      var baseY = a.y != null ? a.y : (H(a.x, a.z) + 0.8);
      for (var k = 0; k < cap.flamesPerSite; k++) {
        var mat = new THREE.SpriteMaterial({
          map: flameTex,
          color: k === 0 ? 0xffe0a8 : 0xff8a30,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false
        });
        var sp = new THREE.Sprite(mat);
        var ox = (k - (cap.flamesPerSite - 1) * 0.5) * 0.55;
        var oz = ((k % 2) - 0.5) * 0.45;
        var baseW = (1.6 + (k === 0 ? 0.8 : 0.3)) * (a.intensity || 1);
        var baseH = (2.3 + (k === 0 ? 1.1 : 0.45)) * (a.intensity || 1);
        sp.position.set(a.x + ox, baseY + baseH * 0.36, a.z + oz);
        sp.scale.set(baseW, baseH, 1);
        root.add(sp);
        flameSprites.push({
          sprite: sp, baseX: a.x + ox, baseY: baseY + baseH * 0.36, baseZ: a.z + oz,
          baseW: baseW, baseH: baseH, phase: i * 2.13 + k * 1.47
        });
      }

      // Warm additive ground pool reflecting onto wet asphalt beneath burning wreck
      var gm = new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, opacity: 0.62,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
      });
      var gMesh = new THREE.Mesh(glowGeo, gm);
      gMesh.position.set(a.x, H(a.x, a.z) + 0.09, a.z);
      gMesh.scale.set(6.8, 1, 5.4);
      root.add(gMesh);
      glowMeshes.push({ mesh: gMesh, mat: gm, phase: i * 1.91 });
    }

    // 2. Pooled real THREE.PointLights (constant count per tier, created ONCE!)
    for (var li = 0; li < cap.lights; li++) {
      var pl = new THREE.PointLight(0xff7426, 3.6, 20, 1.8);
      var aa = anchors[li % anchors.length];
      pl.position.set(aa.x, (aa.y || H(aa.x, aa.z)) + 1.8, aa.z);
      root.add(pl);
      lights.push({ light: pl, phase: li * 2.71 });
    }
    stats.lights = lights.length;

    // 3. Preallocated dark-on-top / orange-underneath drifting smoke plume pool
    for (var si = 0; si < cap.smokes; si++) {
      var siteIdx = si % anchors.length;
      var sa = anchors[siteIdx];
      var smMat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      var sm = new THREE.Sprite(smMat);
      var age = (si / cap.smokes);
      root.add(sm);
      smokes.push({
        sprite: sm, mat: smMat, site: sa,
        age: age, life: 4.8 + (si % 5) * 0.75,
        seed: si * 3.17
      });
    }
    stats.smokes = smokes.length;

    // 4. Preallocated rising ember sparks (THREE.Points)
    if (cap.embers > 0) {
      var ePos = new Float32Array(cap.embers * 3);
      emberData = [];
      for (var ei = 0; ei < cap.embers; ei++) {
        var ea = anchors[ei % anchors.length];
        var eAge = (ei / cap.embers);
        emberData.push({
          site: ea, age: eAge, life: 2.2 + (ei % 7) * 0.32,
          vx: ((ei % 5) - 2) * 0.28 + 0.55,
          vy: 2.2 + (ei % 4) * 0.55,
          vz: (((ei * 3) % 5) - 2) * 0.22,
          phase: ei * 1.73
        });
        ePos[ei * 3]     = ea.x;
        ePos[ei * 3 + 1] = (ea.y || 0) + 1.0 + eAge * 5.0;
        ePos[ei * 3 + 2] = ea.z;
      }
      var eGeo = new THREE.BufferGeometry();
      eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
      var eMat = new THREE.PointsMaterial({
        color: 0xffa638, size: 0.22, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      });
      emberPts = new THREE.Points(eGeo, eMat);
      emberPts.frustumCulled = false;
      root.add(emberPts);
      stats.embers = cap.embers;
    }

    E().scene.add(root);
    built = true;
    stats.built = true;
  }

  function tick(dt) {
    if (!enabled) return;
    if (!built) {
      if (!E() || !E().scene || !E().THREE) return;
      // Wait 1 tick for finrow to populate its fire anchors if enabled
      if (LB.finrow && LB.finrow.isEnabled && LB.finrow.isEnabled() && !LB.finrow.getState().built) return;
      try { build(); } catch (e) { console.warn('[deadfire]', e); enabled = false; stats.enabled = false; return; }
    }
    var step = Math.min(0.05, dt || 0.016);
    animTime += step;

    // 1. Organic multi-frequency flame flicker & wind dance
    for (var i = 0; i < flameSprites.length; i++) {
      var f = flameSprites[i];
      var flk = 0.84 + Math.sin(animTime * 11.3 + f.phase) * 0.14 + Math.sin(animTime * 23.7 + f.phase * 1.7) * 0.09;
      var sway = Math.sin(animTime * 5.2 + f.phase) * 0.18;
      f.sprite.position.set(f.baseX + sway + 0.12, f.baseY + (flk - 0.85) * 0.45, f.baseZ);
      f.sprite.scale.set(f.baseW * (0.9 + flk * 0.15), f.baseH * flk, 1);
      f.sprite.material.opacity = Math.min(1, 0.72 + flk * 0.24);
    }

    // 2. Ground fire glow pulse
    for (var g = 0; g < glowMeshes.length; g++) {
      var gm = glowMeshes[g];
      var p = 0.52 + Math.sin(animTime * 9.5 + gm.phase) * 0.12 + Math.sin(animTime * 19.1 + gm.phase) * 0.06;
      gm.mat.opacity = p;
    }

    // 3. Pooled real PointLights bound to nearest fire anchors to camera
    if (lights.length && anchors.length) {
      var cam = E().camera;
      var sorted = anchors.slice();
      if (cam) {
        sorted.sort(function (a, b) {
          var da = (a.x - cam.position.x) * (a.x - cam.position.x) + (a.z - cam.position.z) * (a.z - cam.position.z);
          var db = (b.x - cam.position.x) * (b.x - cam.position.x) + (b.z - cam.position.z) * (b.z - cam.position.z);
          return da - db;
        });
      }
      for (var li = 0; li < lights.length; li++) {
        var L = lights[li];
        var tgt = sorted[li % sorted.length];
        var fl = 3.2 + Math.sin(animTime * 13.7 + L.phase) * 0.9 + Math.sin(animTime * 27.3 + L.phase * 1.4) * 0.55;
        L.light.position.set(tgt.x, (tgt.y || H(tgt.x, tgt.z)) + 1.9, tgt.z);
        L.light.intensity = fl * (tgt.intensity || 1);
      }
    }

    // 4. Rising drifting dark-top / orange-bottom smoke plumes
    var windX = 0.85 + Math.sin(animTime * 0.35) * 0.25;
    var windZ = 0.18 + Math.cos(animTime * 0.28) * 0.15;
    for (var si = 0; si < smokes.length; si++) {
      var sm = smokes[si];
      sm.age += step / sm.life;
      if (sm.age >= 1) sm.age -= 1;
      var t = sm.age;
      var sy0 = (sm.site.y != null ? sm.site.y : H(sm.site.x, sm.site.z)) + 1.4;
      var climb = t * 11.5;
      var curl = Math.sin(animTime * 1.4 + sm.seed + t * 5.0) * (0.4 + t * 1.1);
      sm.sprite.position.set(
        sm.site.x + windX * t * 5.2 + curl * 0.45,
        sy0 + climb,
        sm.site.z + windZ * t * 3.8 + curl * 0.35
      );
      var sz = 1.6 + t * 4.4;
      sm.sprite.scale.set(sz, sz * 1.08, 1);
      // Smooth fade-in then long lingering dark column then fade-out
      var op = t < 0.12 ? (t / 0.12) * 0.68 : (1 - Math.pow((t - 0.12) / 0.88, 1.35)) * 0.68;
      sm.mat.opacity = Math.max(0, op);
    }

    // 5. Rising glowing ember sparks
    if (emberPts && emberData) {
      var pos = emberPts.geometry.attributes.position;
      for (var ei = 0; ei < emberData.length; ei++) {
        var ed = emberData[ei];
        ed.age += step / ed.life;
        if (ed.age >= 1) ed.age -= 1;
        var et = ed.age;
        var ey0 = (ed.site.y != null ? ed.site.y : H(ed.site.x, ed.site.z)) + 0.9;
        var sw = Math.sin(animTime * 4.5 + ed.phase + et * 6.0) * 0.55;
        pos.setXYZ(
          ei,
          ed.site.x + (ed.vx + windX * 0.7) * et * 2.8 + sw,
          ey0 + ed.vy * et * 3.2,
          ed.site.z + ed.vz * et * 2.2 + Math.cos(animTime * 3.8 + ed.phase) * 0.35
        );
      }
      pos.needsUpdate = true;
    }
  }

  LB.deadfire = {
    tick: tick,
    isEnabled: function () { return enabled; },
    getState: function () { return Object.assign({}, stats); }
  };
})(window);
