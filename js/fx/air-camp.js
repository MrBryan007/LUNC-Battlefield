/* LUNC Battlefield v12.0.97 AIR & CAMP — multi-variant PBR attack helicopters, field tents & soft smoke (?aircamp=0)
 * Purely visual — never touches market data, frontline math, Moon Shot, Commander, or DataTruth.
 * - Replaces boxy BoxGeometry helicopters (type === 3) with multi-variant PBR gunships:
 *   Bull "Valiant Gunship" (tandem angular attack heli, 3 woodland/olive/weathered camo variants) and
 *   Bear "Viper Hind" (armored assault gunship, 3 ash-grey/slate/charcoal variants), with animated
 *   4-blade main rotor, blurred rotor disc, spinning tail rotor, stub wings, rocket pods, ATGMs, chin gun.
 * - Adds multi-variant PBR field command, supply, and medical tents for both factions (ridge-pole & arched
 *   canopies, weathered canvas weave, guy-lines, sandbag skirts, interior warm glow, AO decals).
 * - Adds soft radial-noise volumetric billboard smoke plumes at frontline burn points (no low-poly spheres).
 * Kill switch: ?aircamp=0
 * API: LUNCBattle.airCamp = { getState(), setEnabled(bool) }
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var params; try { params = new URLSearchParams(global.location ? global.location.search : ''); } catch (_) { params = null; }
  var enabled = !(params && params.get('aircamp') === '0');

  var THREE = null, root = null, built = false;
  var heliPool = { bull: [], bear: [] };
  var hiddenHelis = new Set();
  var smokePuffs = [];
  var metalPbr = { normalMap: null, armMap: null };
  var stats = {
    enabled: enabled, built: false, tier: 'HIGH',
    helisActive: 0, heliVariants: 6, tents: 0, smokePuffs: 0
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

  function makeCamoCanvasTex(palette, seedOff, weave) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = palette[0]; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 48; i++) {
      g.fillStyle = palette[1 + (i % (palette.length - 1))];
      g.beginPath();
      g.ellipse(
        seeded(i * 4.7 + seedOff) * 256,
        seeded(i * 8.1 + seedOff) * 256,
        14 + seeded(i * 3.3 + seedOff) * 38,
        9 + seeded(i * 6.9 + seedOff) * 24,
        seeded(i * 2.5 + seedOff) * Math.PI, 0, Math.PI * 2
      );
      g.fill();
    }
    if (weave) {
      g.fillStyle = 'rgba(14,16,12,0.14)';
      for (var w = 0; w < 256; w += 4) { g.fillRect(w, 0, 1, 256); g.fillRect(0, w, 256, 1); }
    } else {
      g.strokeStyle = 'rgba(10,12,12,0.34)'; g.lineWidth = 1.5;
      for (var p = 32; p < 256; p += 64) {
        g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
        g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke();
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function makeSoftSmokeTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    for (var i = 0; i < 14; i++) {
      var cx = 64 + (seeded(i * 5.3 + 1.1) - 0.5) * 36;
      var cy = 64 + (seeded(i * 8.7 + 2.3) - 0.5) * 36;
      var r = 24 + seeded(i * 3.9 + 4.7) * 28;
      var grd = g.createRadialGradient(cx, cy, 2, cx, cy, r);
      grd.addColorStop(0, 'rgba(65,64,60,0.22)');
      grd.addColorStop(0.5, 'rgba(52,51,48,0.12)');
      grd.addColorStop(1, 'rgba(40,40,38,0.0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeAoTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 10, 64, 64, 60);
    grd.addColorStop(0, 'rgba(8,10,8,0.65)');
    grd.addColorStop(0.6, 'rgba(8,10,8,0.28)');
    grd.addColorStop(1, 'rgba(8,10,8,0.0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function makeRotorDiscTex() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    grd.addColorStop(0, 'rgba(30,32,30,0.42)');
    grd.addColorStop(0.7, 'rgba(38,40,38,0.20)');
    grd.addColorStop(0.92, 'rgba(20,22,20,0.34)');
    grd.addColorStop(1, 'rgba(20,22,20,0.0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // ---- Multi-Variant Attack Helicopter (Bull "Valiant Gunship" & Bear "Viper Hind") ----
  var heliMats = [];
  function createGunship(faction, variant) {
    var g = new THREE.Group();
    var isBull = faction === 'bull';
    var bullPalettes = [
      ['#2d3b24', '#1f2a19', '#455034', '#3d3728'], // woodland
      ['#3b442d', '#293020', '#545b3e', '#4c4634'], // olive weathered
      ['#464a34', '#313624', '#635c44', '#262b1f']  // field dusty
    ];
    var bearPalettes = [
      ['#36393e', '#26292d', '#4c5057', '#1e2024'], // urban ash
      ['#3f4246', '#2b2e33', '#5a5d62', '#35312e'], // weathered slate
      ['#2c2e32', '#1c1e22', '#44464c', '#3d3230']  // dark charcoal
    ];
    var pal = (isBull ? bullPalettes : bearPalettes)[variant % 3];
    var hullMat = new THREE.MeshStandardMaterial({
      map: makeCamoCanvasTex(pal, (isBull ? 11 : 73) + variant * 19, false),
      roughness: 0.56 + variant * 0.06,
      metalness: 0.44 - variant * 0.04,
      envMapIntensity: 0.85
    });
    heliMats.push(hullMat);

    var darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.58, metalness: 0.62, envMapIntensity: 0.9 });
    var glassMat = new THREE.MeshStandardMaterial({ color: 0x182630, roughness: 0.14, metalness: 0.82, envMapIntensity: 1.35 });
    var accentMat = new THREE.MeshStandardMaterial({
      color: isBull ? 0x2e8b57 : 0xa33232, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.6
    });

    // Forward is +Z
    // Armored fuselage core
    var hull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 2.75), hullMat);
    hull.position.set(0, 0.12, 0.1);
    hull.castShadow = true;
    g.add(hull);

    // Tapered armored nose & sensor turret
    var nose = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.52, 1.15), hullMat);
    nose.position.set(0, -0.02, 1.75);
    nose.rotation.x = 0.18;
    g.add(nose);

    var sensor = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 8), darkMat);
    sensor.position.set(0, -0.04, 2.32);
    g.add(sensor);

    // Chin 30mm chain-gun turret
    var chinGun = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 6), darkMat);
    chinGun.rotation.x = Math.PI * 0.5;
    chinGun.position.set(0, -0.34, 1.68);
    g.add(chinGun);

    // Tandem cockpit canopy
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 1.48), glassMat);
    canopy.position.set(0, 0.48, 0.95);
    canopy.rotation.x = 0.22;
    g.add(canopy);

    // Twin turbine nacelles & exhausts
    [-0.56, 0.56].forEach(function (sx) {
      var nac = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 1.35, 8), hullMat);
      nac.rotation.x = Math.PI * 0.5;
      nac.position.set(sx, 0.32, -0.15);
      g.add(nac);
      var exh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 8), darkMat);
      exh.rotation.x = Math.PI * 0.5;
      exh.position.set(sx, 0.32, -0.88);
      g.add(exh);
    });

    // Stub weapon wings + rocket pods + ATGMs
    var wingSpan = isBull ? 2.5 : 2.8;
    var wing = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.10, 0.58), hullMat);
    wing.position.set(0, 0.04, 0.15);
    g.add(wing);

    [-1, 1].forEach(function (s) {
      var pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.78, 8), darkMat);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(s * (wingSpan * 0.34), -0.16, 0.22);
      g.add(pod);
      var missile = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 6), hullMat);
      missile.rotation.x = Math.PI * 0.5;
      missile.position.set(s * (wingSpan * 0.48), -0.14, 0.25);
      g.add(missile);
    });

    // Faction stripe
    var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.11, 0.45), accentMat);
    stripe.position.set(0, 0.24, -0.95);
    g.add(stripe);

    // Tapered tail boom + vertical fin + horizontal stabilizer
    var boom = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 2.65), hullMat);
    boom.position.set(0, 0.18, -2.35);
    g.add(boom);

    var vFin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.95, 0.48), hullMat);
    vFin.position.set(0, 0.58, -3.55);
    vFin.rotation.x = -0.25;
    g.add(vFin);

    var hStab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.28), hullMat);
    hStab.position.set(0, 0.18, -3.25);
    g.add(hStab);

    // Landing skids
    [-0.52, 0.52].forEach(function (sx) {
      var skid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.05, 6), darkMat);
      skid.rotation.x = Math.PI * 0.5;
      skid.position.set(sx, -0.52, 0.25);
      g.add(skid);
      [-0.45, 0.75].forEach(function (sz) {
        var strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 5), darkMat);
        strut.position.set(sx * 0.84, -0.32, sz);
        strut.rotation.z = sx > 0 ? -0.35 : 0.35;
        g.add(strut);
      });
    });

    // Main rotor mast + 4 spinning blades + blurred rotor disc
    var rotorG = new THREE.Group();
    rotorG.position.set(0, 0.76, 0.10);
    var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 8), darkMat);
    mast.position.y = -0.12;
    rotorG.add(mast);
    for (var b = 0; b < 4; b++) {
      var blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 3.2), darkMat);
      blade.rotation.y = (b * Math.PI) * 0.5;
      rotorG.add(blade);
    }
    var discMat = new THREE.MeshBasicMaterial({
      map: makeRotorDiscTex(), transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide
    });
    var disc = new THREE.Mesh(new THREE.CircleGeometry(3.25, 24), discMat);
    disc.rotation.x = -Math.PI * 0.5;
    rotorG.add(disc);
    g.add(rotorG);

    // Tail rotor
    var tailRotor = new THREE.Group();
    tailRotor.position.set(0.16, 0.62, -3.65);
    for (var tb = 0; tb < 2; tb++) {
      var tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.78, 0.09), darkMat);
      tBlade.rotation.x = tb * Math.PI * 0.5;
      tailRotor.add(tBlade);
    }
    g.add(tailRotor);

    g.scale.setScalar(0.68);
    g.visible = false;
    g.userData = { rotor: rotorG, tailRotor: tailRotor, faction: faction, variant: variant };
    root.add(g);
    return g;
  }

  // ---- Multi-Variant Field Tents (Command, Logistics, Medical Aid) ----
  function buildFieldTents() {
    var aoMat = new THREE.MeshBasicMaterial({
      map: makeAoTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    });
    var bullMats = [
      new THREE.MeshStandardMaterial({ map: makeCamoCanvasTex(['#2f3e25', '#212d1a', '#465236', '#3d3728'], 3.1, true), roughness: 0.94, envMapIntensity: 0.34, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ map: makeCamoCanvasTex(['#3b462c', '#29321f', '#52593b', '#4d4633'], 8.4, true), roughness: 0.95, envMapIntensity: 0.32, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ map: makeCamoCanvasTex(['#464b36', '#323626', '#5e5a44', '#2c3022'], 15.7, true), roughness: 0.94, envMapIntensity: 0.34, side: THREE.DoubleSide })
    ];
    var bearMats = [
      new THREE.MeshStandardMaterial({ map: makeCamoCanvasTex(['#3c3f44', '#2b2e33', '#52565c', '#23262a'], 21.3, true), roughness: 0.94, envMapIntensity: 0.34, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ map: makeCamoCanvasTex(['#47494d', '#34363a', '#5d5f63', '#393330'], 29.8, true), roughness: 0.95, envMapIntensity: 0.32, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ map: makeCamoCanvasTex(['#34373c', '#222428', '#494c52', '#3f2e2c'], 37.2, true), roughness: 0.94, envMapIntensity: 0.34, side: THREE.DoubleSide })
    ];
    var poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3024, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.35 });
    var bagMat = new THREE.MeshStandardMaterial({ color: 0x675d46, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.30 });
    var glowMat = new THREE.MeshBasicMaterial({ color: 0xffd18a, transparent: true, opacity: 0.55 });

    var sites = [
      // Bull forward camps (west side)
      { x: -24, z: -15, rot: 0.25, faction: 'bull', style: 'ridge', v: 0 },
      { x: -29, z: -11, rot: -0.18, faction: 'bull', style: 'arch', v: 1 },
      { x: -23, z: 16, rot: 0.42, faction: 'bull', style: 'aid', v: 2 },
      // Bear forward camps (east side)
      { x: 24, z: -14, rot: Math.PI - 0.22, faction: 'bear', style: 'ridge', v: 0 },
      { x: 29, z: -9, rot: Math.PI + 0.15, faction: 'bear', style: 'arch', v: 1 },
      { x: 23, z: 15, rot: Math.PI - 0.38, faction: 'bear', style: 'aid', v: 2 }
    ];

    sites.forEach(function (s) {
      var tg = new THREE.Group();
      var ty = H(s.x, s.z);
      var mat = (s.faction === 'bull' ? bullMats : bearMats)[s.v % 3];

      // Contact AO decal
      var ao = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.6), aoMat);
      ao.rotation.x = -Math.PI * 0.5;
      ao.position.y = 0.04;
      tg.add(ao);

      if (s.style === 'arch') {
        // Arched GP-Medium logistics tent
        var arch = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 4.4, 10, 1, true, 0, Math.PI), mat);
        arch.rotation.z = Math.PI * 0.5;
        arch.rotation.y = Math.PI * 0.5;
        arch.position.y = 0.55;
        arch.castShadow = true; arch.receiveShadow = true;
        tg.add(arch);
        var wallL = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.7), mat);
        wallL.position.set(0, 0.35, 1.9); tg.add(wallL);
        var wallR = wallL.clone(); wallR.position.z = -1.9; tg.add(wallR);
      } else {
        // Ridge-pole command / aid tent
        var roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.55, 4), mat);
        roof.rotation.y = Math.PI * 0.25;
        roof.scale.set(1.25, 1.0, 0.92);
        roof.position.y = 1.92;
        roof.castShadow = true; roof.receiveShadow = true;
        tg.add(roof);
        var walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.25, 3.0), mat);
        walls.position.y = 0.62;
        walls.castShadow = true; walls.receiveShadow = true;
        tg.add(walls);
      }

      // Corner poles + warm interior lantern glow at doorway
      [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]].forEach(function (pt) {
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.5, 5), poleMat);
        pole.position.set(pt[0], 0.75, pt[1]);
        tg.add(pole);
      });
      var doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.05), glowMat);
      doorGlow.position.set(2.12, 0.58, 0);
      doorGlow.rotation.y = Math.PI * 0.5;
      tg.add(doorGlow);

      // Sandbag skirt along front corners
      for (var sb = 0; sb < 5; sb++) {
        var bag = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.28), bagMat);
        bag.position.set(-1.4 + sb * 0.7, 0.11, 1.72);
        bag.rotation.y = (seeded(sb * 7.1 + s.x) - 0.5) * 0.18;
        tg.add(bag);
      }

      tg.position.set(s.x, ty, s.z);
      tg.rotation.y = s.rot;
      root.add(tg);
      stats.tents++;
    });
  }

  // ---- Soft Volumetric Billboard Smoke Plumes ----
  function buildSoftSmoke() {
    var smokeTex = makeSoftSmokeTexture();
    var emitters = [
      { x: -11.5, z: 3.5 },
      { x: 10.5, z: -4.2 },
      { x: -3.2, z: -12.5 },
      { x: 4.0, z: 11.8 }
    ];
    var puffsPer = (tier() === 'HIGH' || tier() === 'ULTRA') ? 8 : 4;
    emitters.forEach(function (em, ei) {
      var ey = H(em.x, em.z);
      for (var p = 0; p < puffsPer; p++) {
        var mat = new THREE.SpriteMaterial({
          map: smokeTex,
          color: 0x625f58,
          transparent: true,
          opacity: 0.34,
          depthWrite: false
        });
        var sp = new THREE.Sprite(mat);
        var age = p / puffsPer;
        sp.position.set(em.x, ey + 0.6 + age * 6.5, em.z);
        root.add(sp);
        smokePuffs.push({
          sprite: sp,
          ox: em.x, oy: ey + 0.5, oz: em.z,
          age: age,
          speed: 0.11 + seeded(ei * 13 + p * 3.7) * 0.05,
          driftX: 0.7 + seeded(ei * 5 + p) * 0.5,
          driftZ: (seeded(ei * 9 + p * 2.1) - 0.5) * 0.6
        });
        stats.smokePuffs++;
      }
    });
  }

  function setHeliHidden(u, hide) {
    if (!u || !u.userData) return;
    var layer = hide ? 1 : 0;
    if (u._airCampHidden === hide) return;
    u._airCampHidden = hide;
    u.traverse(function (o) { if (o.layers) o.layers.set(layer); });
    if (hide) hiddenHelis.add(u); else hiddenHelis.delete(u);
  }

  function build() {
    var eng = E();
    if (!eng || !eng.scene || built) return;
    built = true;
    stats.tier = tier();
    if (isLowOrMobile()) { stats.built = true; return; }

    root = new THREE.Group();
    root.name = 'air-camp-2026';
    eng.scene.add(root);

    var perSide = (stats.tier === 'HIGH' || stats.tier === 'ULTRA') ? 6 : 3;
    ['bull', 'bear'].forEach(function (f) {
      for (var i = 0; i < perSide; i++) heliPool[f].push(createGunship(f, i % 3));
    });

    // Apply CC0 Poly Haven metal PBR maps asynchronously
    var loader = new THREE.TextureLoader();
    LB.materials.loadSharedMetalTexture(loader, 'assets/textures/pbr/rusty_metal_02_nor_gl_1k.jpg', function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
      metalPbr.normalMap = t;
      heliMats.forEach(function (m) { m.normalMap = t; m.normalScale = new THREE.Vector2(0.28, 0.28); m.needsUpdate = true; });
    });
    LB.materials.loadSharedMetalTexture(loader, 'assets/textures/pbr/rusty_metal_02_arm_1k.jpg', function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
      metalPbr.armMap = t;
      heliMats.forEach(function (m) { m.roughnessMap = t; m.needsUpdate = true; });
    });

    buildFieldTents();
    buildSoftSmoke();
    stats.built = true;
  }

  function tick(dt) {
    if (!enabled || !built || !root) return;
    var eng = E();
    if (!eng || !eng.camera || !eng.getArmies) return;
    var armies = eng.getArmies();
    if (!armies) return;

    var camPos = eng.camera.position;
    var newlyBound = new Set();
    var active = 0;

    var placedHelis = [];
    ['bull', 'bear'].forEach(function (faction) {
      var list = armies[faction + 's'] || armies[faction] || [];
      var helis = [];
      for (var i = 0; i < list.length; i++) {
        var u = list[i];
        if (!u || !u.position || !u.userData || u.userData.dead) continue;
        if ((u.userData.type | 0) === 3) {
          var dx = u.position.x - camPos.x, dz = u.position.z - camPos.z;
          helis.push({ u: u, d2: dx * dx + dz * dz });
        }
      }
      helis.sort(function (a, b) { return a.d2 - b.d2; });
      var pool = heliPool[faction];
      for (var hi = 0; hi < pool.length; hi++) {
        var hm = pool[hi];
        if (hi < helis.length) {
          var hu = helis[hi].u;
          hm.visible = true;
          hm.position.copy(hu.position);
          // v12.0.102: echelon separation so gunships never clip/overlap each other
          for (var pi = 0; pi < placedHelis.length; pi++) {
            var ph = placedHelis[pi];
            var hdx = hm.position.x - ph.x, hdz = hm.position.z - ph.z;
            if (hdx * hdx + hdz * hdz < 42) {
              hm.position.z += (pi % 2 === 0 ? 5.5 : -5.5);
              hm.position.y += 1.4;
            }
          }
          placedHelis.push(hm.position);
          hm.rotation.set(0.08, hu.rotation ? hu.rotation.y : (faction === 'bull' ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
          if (hm.userData.rotor) hm.userData.rotor.rotation.y += dt * 26;
          if (hm.userData.tailRotor) hm.userData.tailRotor.rotation.x += dt * 34;
          setHeliHidden(hu, true);
          newlyBound.add(hu);
          active++;
        } else {
          hm.visible = false;
        }
      }
    });

    hiddenHelis.forEach(function (u) {
      if (!newlyBound.has(u)) setHeliHidden(u, false);
    });
    stats.helisActive = active;

    // Animate soft volumetric smoke plumes
    for (var s = 0; s < smokePuffs.length; s++) {
      var p = smokePuffs[s];
      p.age = (p.age + dt * p.speed) % 1.0;
      p.sprite.position.set(
        p.ox + p.age * p.driftX * 3.0,
        p.oy + p.age * 7.2,
        p.oz + p.age * p.driftZ * 3.0
      );
      var sc = 1.4 + p.age * 4.2;
      p.sprite.scale.set(sc, sc, 1);
      p.sprite.material.opacity = Math.sin(p.age * Math.PI) * 0.36;
    }
  }

  var lastTime = 0;
  function raf(now) {
    if (!enabled) return;
    var dt = lastTime ? Math.min(0.1, (now - lastTime) * 0.001) : 0.016;
    lastTime = now;
    try { tick(dt); } catch (_) {}
    global.requestAnimationFrame(raf);
  }

  function boot(tries) {
    if (!enabled) return;
    THREE = global.THREE;
    var eng = E();
    if (!THREE || !eng || !eng.scene || !eng.getArmies) {
      if (tries < 80) setTimeout(function () { boot(tries + 1); }, 250);
      return;
    }
    build();
    global.requestAnimationFrame(raf);
  }

  if (enabled) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { boot(0); }, 300); });
    else setTimeout(function () { boot(0); }, 300);
  }

  LB.airCamp = {
    getState: function () { return Object.assign({}, stats); },
    setEnabled: function (v) {
      enabled = !!v;
      stats.enabled = enabled;
      if (root) root.visible = enabled;
      if (!enabled) {
        hiddenHelis.forEach(function (u) { setHeliHidden(u, false); });
      } else if (!built) {
        boot(0);
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
