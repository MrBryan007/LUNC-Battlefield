/* LUNC Battlefield v12.0.93 — REALISM MODELS (?models2026=0)
 * Purely visual LOD0 realism upgrade — never touches market data, frontline math, Moon Shot, Commander or DataTruth.
 * - Replaces nearest 24 boxy tanks/APCs with detailed multi-part PBR Main Battle Tanks (Bull M1A2/Leopard-style &
 *   Bear T-90-style, 3 camo/wear/damage variants each: sloped composite hull, 6 roadwheel pairs, tracks, ERA bricks,
 *   angular turret, mantlet, 120mm bore-evacuator gun, thermal sight, commander cupola + heavy MG, bustle stowage, antennas)
 * - Replaces nearest 20 close/midground blocky soldiers with real rigged SkinnedMesh human soldiers
 *   (assets/models/vis2026/soldier_rigged.glb, real AnimationMixer Idle/Walk/Run) wearing FULL TACTICAL KIT attached
 *   directly to skeleton bones: primary rifle/DMR in right hand, holstered sidearm on hip, plate carrier + mag pouches +
 *   2 frag grenades on chest, ballistic helmet + NVG mount on head, tactical pack + role-based 3rd weapon (AT-4 rocket
 *   launcher / sniper rifle / medic trauma pack)!
 * - Hides replaced unit's old v11/procedural mesh cleanly; distant crowd stays on fast instanced layer for 60 FPS.
 * - LOW tier / mobile / ?models2026=0: disabled cleanly (procedural/v11 fallback forever).
 * Kill switch: ?models2026=0 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('models2026') !== '0';

  var THREE = null, root = null, built = false;
  var tankPool = { bull: [], bear: [] };
  var soldierPool = { bull: [], bear: [] };
  var soldierGltf = null, soldierLoading = false;
  var metalPbr = { normalMap: null, armMap: null };
  var hiddenUnits = new Set();
  var stats = {
    enabled: enabled, built: false, tier: 'HIGH',
    tanksActive: 0, soldiersLoaded: false, soldiersActive: 0,
    tankVariants: 6, soldierRoles: 4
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

  // ---- Camo & Weathered PBR Texture Generator for Tanks & Tactical Gear ----
  function makeArmorCamoTex(palette, seedOff, dusty) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = palette[0]; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 42; i++) {
      g.fillStyle = palette[1 + (i % (palette.length - 1))];
      g.beginPath();
      g.ellipse(seeded(i * 5.1 + seedOff) * 256, seeded(i * 8.3 + seedOff) * 256, 16 + seeded(i * 3.7) * 42, 10 + seeded(i * 7.1) * 28, seeded(i * 2.9) * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Panel seam lines & grime
    g.strokeStyle = 'rgba(12,14,12,0.38)'; g.lineWidth = 2;
    for (var p = 32; p < 256; p += 64) {
      g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke();
    }
    if (dusty) {
      var grd = g.createLinearGradient(0, 140, 0, 256);
      grd.addColorStop(0, 'rgba(92,82,64,0)');
      grd.addColorStop(1, 'rgba(92,82,64,0.45)');
      g.fillStyle = grd; g.fillRect(0, 140, 256, 116);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function loadMetalPbr(onDone) {
    var loader = new THREE.TextureLoader();
    var left = 2;
    function step() { if (--left <= 0 && onDone) onDone(); }
    LB.materials.loadSharedMetalTexture(loader, 'assets/textures/pbr/rusty_metal_02_nor_gl_1k.jpg', function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); metalPbr.normalMap = t; step();
    }, undefined, step);
    LB.materials.loadSharedMetalTexture(loader, 'assets/textures/pbr/rusty_metal_02_arm_1k.jpg', function (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); metalPbr.armMap = t; step();
    }, undefined, step);
  }

  // ---- Build Realistic Multi-Part PBR Main Battle Tank (Bull M1A2/Leopard-style vs Bear T-90-style, 3 variants each) ----
  var tankArmorMats = [];
  function createMbtMesh(faction, variantIdx) {
    var g = new THREE.Group();
    var isBull = faction === 'bull';
    var palettes = isBull ? [
      ['#3e4c32', '#2b3722', '#525c3e', '#24291f'], // NATO woodland camo
      ['#4b533b', '#3d4530', '#5b6148'],            // weathered olive drab
      ['#6b624c', '#534c3a', '#7c735a', '#3d3a30']  // dusty battle-worn tan/olive
    ] : [
      ['#394044', '#262c30', '#4d5250', '#1d2124'], // dark urban/alpine slate camo
      ['#3e453b', '#2d332b', '#4d5247'],            // dark Russian olive
      ['#4a413b', '#322b28', '#5c4d43', '#262322']  // scorched battle-worn
    ];
    var armorMat = new THREE.MeshStandardMaterial({
      map: makeArmorCamoTex(palettes[variantIdx % 3], (isBull ? 1 : 20) + variantIdx * 7, variantIdx === 2),
      roughness: 0.68, metalness: 0.34, envMapIntensity: 0.85
    });
    if (metalPbr.normalMap) { armorMat.normalMap = metalPbr.normalMap; armorMat.normalScale = new THREE.Vector2(0.35, 0.35); }
    if (metalPbr.armMap) { armorMat.roughnessMap = metalPbr.armMap; }
    tankArmorMats.push(armorMat);

    var darkSteel = new THREE.MeshStandardMaterial({ color: 0x25282a, roughness: 0.58, metalness: 0.62, envMapIntensity: 0.9 });
    var rubberMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1d, roughness: 0.92, metalness: 0.08 });
    var eraMat = new THREE.MeshStandardMaterial({ color: isBull ? 0x3b4430 : 0x2e3536, roughness: 0.78, metalness: 0.25 });
    var opticMat = new THREE.MeshStandardMaterial({ color: 0x183442, roughness: 0.12, metalness: 0.85, envMapIntensity: 1.5 });
    var stowMat = new THREE.MeshStandardMaterial({ color: 0x5c523c, roughness: 0.94, metalness: 0.02 });

    // Lower & upper sloped composite hull (oriented along +X forward)
    var lowerHull = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.52, 1.88), armorMat);
    lowerHull.position.set(0, 0.58, 0);
    lowerHull.castShadow = true; lowerHull.receiveShadow = true;
    g.add(lowerHull);

    // Sloped front glacis plate
    var glacis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 1.84), armorMat);
    glacis.position.set(1.58, 0.76, 0);
    glacis.rotation.z = -0.34;
    glacis.castShadow = true;
    g.add(glacis);

    // Rear engine deck louvers
    var deck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.62), darkSteel);
    deck.position.set(-1.12, 0.86, 0);
    g.add(deck);

    // Side ballistic skirts (variant 2 has a battle-damaged missing front skirt panel!)
    for (var side = -1; side <= 1; side += 2) {
      var skirtLen = (variantIdx === 2 && side === 1) ? 2.65 : 3.55;
      var skirtX = (variantIdx === 2 && side === 1) ? -0.35 : 0;
      var skirt = new THREE.Mesh(new THREE.BoxGeometry(skirtLen, 0.36, 0.08), armorMat);
      skirt.position.set(skirtX, 0.62, side * 0.98);
      skirt.castShadow = true;
      g.add(skirt);

      // Track band + 6 rubber-rimmed roadwheels + drive sprockets
      var track = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.52, 0.34), rubberMat);
      track.position.set(0, 0.32, side * 0.82);
      track.castShadow = true;
      g.add(track);
      var wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 10);
      wheelGeo.rotateX(Math.PI * 0.5);
      for (var w = 0; w < 6; w++) {
        var wh = new THREE.Mesh(wheelGeo, darkSteel);
        wh.position.set(-1.35 + w * 0.54, 0.28, side * 0.83);
        g.add(wh);
      }

      // ERA reactive armor bricks along side skirt
      var eraGeo = new THREE.BoxGeometry(0.32, 0.22, 0.07);
      for (var eb = 0; eb < 5; eb++) {
        if (variantIdx === 2 && eb === 3 && side === -1) continue; // battle-damaged missing brick
        var brick = new THREE.Mesh(eraGeo, eraMat);
        brick.position.set(-0.6 + eb * 0.44, 0.68, side * 1.04);
        g.add(brick);
      }
    }

    // Bear T-90 external rear fuel drums
    if (!isBull) {
      var fdGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 10); fdGeo.rotateX(Math.PI * 0.5);
      [-0.48, 0.48].forEach(function (fz) {
        var fd = new THREE.Mesh(fdGeo, armorMat);
        fd.position.set(-1.86, 0.78, fz);
        g.add(fd);
      });
    }

    // Turret group (rotates independently slightly for life!)
    var turret = new THREE.Group();
    turret.position.set(isBull ? 0.12 : 0.05, 0.88, 0);
    g.add(turret);

    // Main turret body (angular composite for Bull, low-profile rounded-cheek for Bear)
    var tMain = new THREE.Mesh(
      isBull ? new THREE.BoxGeometry(2.05, 0.52, 1.48) : new THREE.CylinderGeometry(0.76, 0.92, 0.46, 8),
      armorMat
    );
    tMain.position.set(isBull ? -0.1 : 0, 0.26, 0);
    if (!isBull) tMain.scale.set(1.18, 1, 0.96);
    tMain.castShadow = true; tMain.receiveShadow = true;
    turret.add(tMain);

    // Sloped turret cheek armor wedges
    for (var cs = -1; cs <= 1; cs += 2) {
      var cheek = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.44), isBull ? armorMat : eraMat);
      cheek.position.set(0.78, 0.24, cs * 0.44);
      cheek.rotation.y = cs * 0.42;
      cheek.castShadow = true;
      turret.add(cheek);
    }

    // Armored gun mantlet + 120mm/125mm barrel + bore evacuator + muzzle reference
    var mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.52), darkSteel);
    mantlet.position.set(1.02, 0.27, 0);
    turret.add(mantlet);

    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 3.05, 10), darkSteel);
    barrel.rotation.z = -Math.PI * 0.5;
    barrel.position.set(2.48, 0.28, 0);
    barrel.castShadow = true;
    turret.add(barrel);

    var evac = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.52, 10), armorMat);
    evac.rotation.z = -Math.PI * 0.5;
    evac.position.set(2.15, 0.28, 0);
    turret.add(evac);

    // Thermal gunner sight + commander cupola + pintle-mounted heavy MG
    var sight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.24), opticMat);
    sight.position.set(0.62, 0.58, 0.36);
    turret.add(sight);

    var cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 10), armorMat);
    cupola.position.set(-0.18, 0.58, -0.32);
    turret.add(cupola);

    var mg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.72, 6), darkSteel);
    mg.rotation.z = -Math.PI * 0.5;
    mg.position.set(0.12, 0.72, -0.32);
    turret.add(mg);

    // Rear bustle rack + rolled stowage packs + dual whip antennas
    var bustle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 1.32), darkSteel);
    bustle.position.set(-1.22, 0.3, 0);
    turret.add(bustle);
    var pack1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.48), stowMat);
    pack1.position.set(-1.26, 0.36, 0.32);
    turret.add(pack1);
    var pack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.52, 8), stowMat);
    pack2.rotation.x = Math.PI * 0.5;
    pack2.position.set(-1.28, 0.38, -0.34);
    turret.add(pack2);

    var antGeo = new THREE.CylinderGeometry(0.008, 0.012, 1.65, 4);
    [-0.55, 0.55].forEach(function (az) {
      var ant = new THREE.Mesh(antGeo, darkSteel);
      ant.position.set(-1.15, 1.28, az);
      ant.rotation.z = 0.12;
      turret.add(ant);
    });

    // Subtle faction ID stripe on turret cheek (keeps Bulls vs Bears immediately readable)
    var idStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.14, 0.42),
      new THREE.MeshBasicMaterial({ color: isBull ? 0x5bd47a : 0xd94b43 })
    );
    idStripe.position.set(-0.85, 0.4, 0.75);
    turret.add(idStripe);

    // v12.0.101 perf: merge static child meshes by material (cuts ~45 draw calls/tank -> ~5)
    mergeGroupChildrenByMaterial(g, turret);
    mergeGroupChildrenByMaterial(turret, null);
    g.scale.setScalar(0.88);
    g.userData.turret = turret;
    g.visible = false;
    root.add(g);
    return g;
  }

  // ---- Pure Three.js r128 static mesh merger by material (preserves excluded dynamic child like turret) ----
  function mergeGroupChildrenByMaterial(group, excludeChild) {
    try {
      group.updateMatrixWorld(true);
      var byMat = new Map();
      var toRemove = [];
      for (var i = 0; i < group.children.length; i++) {
        var ch = group.children[i];
        if (!ch || ch === excludeChild || !ch.isMesh || !ch.geometry || !ch.material) continue;
        var list = byMat.get(ch.material);
        if (!list) { list = []; byMat.set(ch.material, list); }
        list.push(ch);
        toRemove.push(ch);
      }
      if (toRemove.length < 2) return;
      var mergedAny = false;
      byMat.forEach(function (meshes, mat) {
        if (meshes.length < 2) {
          var idx = toRemove.indexOf(meshes[0]);
          if (idx >= 0) toRemove.splice(idx, 1);
          return;
        }
        var totalVerts = 0, hasUv = true, castSh = false, recvSh = false;
        var geos = [];
        for (var j = 0; j < meshes.length; j++) {
          var m = meshes[j];
          var g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          m.updateMatrix();
          g0.applyMatrix4(m.matrix);
          if (!g0.attributes.normal) g0.computeVertexNormals();
          if (!g0.attributes.uv) hasUv = false;
          totalVerts += g0.attributes.position.count;
          if (m.castShadow) castSh = true;
          if (m.receiveShadow) recvSh = true;
          geos.push(g0);
        }
        var pos = new Float32Array(totalVerts * 3);
        var norm = new Float32Array(totalVerts * 3);
        var uv = hasUv ? new Float32Array(totalVerts * 2) : null;
        var off = 0;
        for (var k = 0; k < geos.length; k++) {
          var gk = geos[k];
          var c = gk.attributes.position.count;
          pos.set(gk.attributes.position.array, off * 3);
          norm.set(gk.attributes.normal.array, off * 3);
          if (uv && gk.attributes.uv) uv.set(gk.attributes.uv.array, off * 2);
          off += c;
          gk.dispose();
        }
        var outGeo = new THREE.BufferGeometry();
        outGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        outGeo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
        if (uv) outGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        var merged = new THREE.Mesh(outGeo, mat);
        merged.castShadow = castSh;
        merged.receiveShadow = recvSh;
        group.add(merged);
        mergedAny = true;
      });
      if (mergedAny) {
        for (var r = 0; r < toRemove.length; r++) group.remove(toRemove[r]);
      }
    } catch (_) {}
  }

  // ---- ES5 Skeleton-Preserving Clone for Three.js r128 (no external SkeletonUtils needed!) ----
  function cloneSkinned(source) {
    var sourceLookup = new Map();
    var cloneLookup = new Map();
    var clone = source.clone(true);
    function parallelTraverse(a, b, cb) {
      cb(a, b);
      for (var i = 0; i < a.children.length; i++) parallelTraverse(a.children[i], b.children[i], cb);
    }
    parallelTraverse(source, clone, function (sNode, cNode) {
      sourceLookup.set(cNode, sNode);
      cloneLookup.set(sNode, cNode);
    });
    clone.traverse(function (node) {
      if (!node.isSkinnedMesh) return;
      var sMesh = sourceLookup.get(node);
      var sBones = sMesh.skeleton.bones;
      var cBones = sBones.map(function (b) { return cloneLookup.get(b); });
      var cInv = sMesh.skeleton.boneInverses.map(function (m) { return m.clone(); });
      node.skeleton = new THREE.Skeleton(cBones, cInv);
      node.bindMatrix.copy(sMesh.bindMatrix);
      node.bind(node.skeleton, node.bindMatrix);
      node.frustumCulled = false;
    });
    return clone;
  }

  // ---- Attach FULL TACTICAL KIT to real rigged human soldier skeleton bones! ----
  // Role: 0 = Rifleman, 1 = Anti-Tank (slung AT-4 launcher), 2 = Marksman (scoped DMR), 3 = Combat Medic (trauma pack)
  function attachFullTacticalKit(soldierObj, faction, roleIdx, wearVariant) {
    var isBull = faction === "bull";
    var gunMat     = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.45, metalness: 0.72, envMapIntensity: 0.7 });
    var vestMat    = new THREE.MeshStandardMaterial({ color: isBull ? 0x353b29 : 0x202226, roughness: 0.94, metalness: 0.04, envMapIntensity: 0.3 });
    var pouchMat   = new THREE.MeshStandardMaterial({ color: isBull ? 0x3f3928 : 0x292b2e, roughness: 0.95, metalness: 0.03, envMapIntensity: 0.3 });
    var grenadeMat = new THREE.MeshStandardMaterial({ color: 0x27351e, roughness: 0.78, metalness: 0.25, envMapIntensity: 0.35 });
    var packMat    = new THREE.MeshStandardMaterial({ color: isBull ? 0x333022 : 0x222428, roughness: 0.96, metalness: 0.02, envMapIntensity: 0.25 });
    var atMat      = new THREE.MeshStandardMaterial({ color: 0x293320, roughness: 0.85, metalness: 0.20, envMapIntensity: 0.35 });
    var medCrossMat = new THREE.MeshBasicMaterial({ color: 0xb82824 });

    // Tint the underlying rigged soldier uniform per faction (grounded military tone, no neon)
    soldierObj.traverse(function (o) {
      if (o.isSkinnedMesh && o.material) {
        // v12.0.94 FIELD KIT: repaint the atlas into Bull/Bear camo (?kitcamo=0 falls back to the v12.0.93 tint)
        var kc = LB.kitCamo && LB.kitCamo.enabled() ? LB.kitCamo.material(o.material, faction, wearVariant) : null;
        if (kc) { o.material = kc; o.castShadow = true; o.receiveShadow = true; return; }
        o.material = o.material.clone();
        o.material.color.setHex(isBull ? 0x6f7a62 : 0x5c626a);
        o.material.roughness = 0.86;
        o.material.metalness = 0.14;
        o.material.envMapIntensity = 0.42;
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    function findBone(substr) {
      var found = null;
      soldierObj.traverse(function (o) {
        if (!found && o.isBone && o.name && o.name.toLowerCase().indexOf(substr) >= 0) found = o;
      });
      return found;
    }

    // Mixamo Soldier.glb is authored in cm (root Character scale = 0.01), so bone-local units are 100x meters
    var S = 100;

    // 1. Primary Rifle / Scoped DMR in Right Hand
    var rHand = findBone("righthand");
    if (rHand) {
      var rifle = new THREE.Group();
      var isDmr = roleIdx === 2;
      var rec = new THREE.Mesh(new THREE.BoxGeometry(0.046 * S, 0.078 * S, (isDmr ? 0.38 : 0.30) * S), gunMat);
      rifle.add(rec);
      var brl = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * S, 0.013 * S, (isDmr ? 0.52 : 0.34) * S, 8), gunMat);
      brl.rotation.x = Math.PI * 0.5;
      brl.position.set(0, 0.016 * S, (isDmr ? 0.40 : 0.28) * S);
      rifle.add(brl);
      var stock = new THREE.Mesh(new THREE.BoxGeometry(0.038 * S, 0.074 * S, 0.20 * S), pouchMat);
      stock.position.set(0, -0.008 * S, -0.22 * S);
      rifle.add(stock);
      var mag = new THREE.Mesh(new THREE.BoxGeometry(0.026 * S, 0.12 * S, 0.055 * S), gunMat);
      mag.position.set(0, -0.075 * S, 0.06 * S);
      mag.rotation.x = 0.18;
      rifle.add(mag);
      var optic = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * S, 0.018 * S, (isDmr ? 0.20 : 0.09) * S, 8), gunMat);
      optic.rotation.x = Math.PI * 0.5;
      optic.position.set(0, 0.062 * S, 0.02 * S);
      rifle.add(optic);
      rifle.position.set(0.015 * S, 0.065 * S, 0.065 * S);
      rifle.rotation.set(-0.18, 0.08, 0.0);
      rHand.add(rifle);
    }

    // 2. Holstered Sidearm on Right Hip/Thigh
    var rLeg = findBone("rightupleg") || findBone("hips");
    if (rLeg) {
      var holster = new THREE.Group();
      var hBody = new THREE.Mesh(new THREE.BoxGeometry(0.044 * S, 0.13 * S, 0.082 * S), pouchMat);
      var grip = new THREE.Mesh(new THREE.BoxGeometry(0.032 * S, 0.075 * S, 0.044 * S), gunMat);
      grip.position.set(0, 0.06 * S, -0.035 * S); grip.rotation.x = -0.35;
      holster.add(hBody); holster.add(grip);
      holster.position.set(-0.115 * S, 0.05 * S, 0.015 * S);
      rLeg.add(holster);
    }

    // 3. Fitted Plate Carrier + 3 Mag Pouches + 2 Frag Grenades + Tactical Rucksack + Role 3rd Weapon on Spine2
    var chest = findBone("spine2") || findBone("spine1");
    if (chest) {
      var plateF = new THREE.Mesh(new THREE.BoxGeometry(0.24 * S, 0.28 * S, 0.048 * S), vestMat);
      plateF.position.set(0, 0.035 * S, 0.112 * S);
      chest.add(plateF);
      var plateB = new THREE.Mesh(new THREE.BoxGeometry(0.23 * S, 0.28 * S, 0.045 * S), vestMat);
      plateB.position.set(0, 0.035 * S, -0.105 * S);
      chest.add(plateB);

      // 3 front rifle mag pouches
      for (var mp = -1; mp <= 1; mp++) {
        var pouch = new THREE.Mesh(new THREE.BoxGeometry(0.062 * S, 0.105 * S, 0.042 * S), pouchMat);
        pouch.position.set(mp * 0.072 * S, -0.04 * S, 0.148 * S);
        chest.add(pouch);
      }
      // 2 fragmentation grenades clipped to upper vest
      [-0.088, 0.088].forEach(function (gx) {
        var gr = new THREE.Mesh(new THREE.SphereGeometry(0.028 * S, 7, 7), grenadeMat);
        gr.scale.set(0.9, 1.25, 0.9);
        gr.position.set(gx * S, 0.065 * S, 0.148 * S);
        chest.add(gr);
      });

      // Fitted tactical assault pack on back
      var pack = new THREE.Mesh(new THREE.BoxGeometry(0.23 * S, 0.31 * S, 0.13 * S), packMat);
      pack.position.set(0, 0.025 * S, -0.185 * S);
      chest.add(pack);

      // Role-specific 3rd weapon / gear
      if (roleIdx === 1) {
        // Anti-Tank: slung AT-4 rocket launcher diagonally across back
        var atTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * S, 0.042 * S, 0.84 * S, 10), atMat);
        atTube.position.set(0.05 * S, 0.12 * S, -0.235 * S);
        atTube.rotation.z = -0.40;
        chest.add(atTube);
      } else if (roleIdx === 3) {
        // Combat Medic: dark red-cross trauma pouch on pack
        var hBar = new THREE.Mesh(new THREE.BoxGeometry(0.095 * S, 0.026 * S, 0.018 * S), medCrossMat);
        var vBar = new THREE.Mesh(new THREE.BoxGeometry(0.026 * S, 0.095 * S, 0.018 * S), medCrossMat);
        hBar.position.set(0, 0.065 * S, -0.258 * S);
        vBar.position.set(0, 0.065 * S, -0.258 * S);
        chest.add(hBar); chest.add(vBar);
      }
    }

    // 4. Dual-Tube NVG Mount on Soldier.glb's built-in ballistic helmet (no clipping dome!)
    var head = findBone("head");
    if (head) {
      var shroud = new THREE.Mesh(new THREE.BoxGeometry(0.052 * S, 0.044 * S, 0.036 * S), gunMat);
      shroud.position.set(0, 0.145 * S, 0.122 * S);
      head.add(shroud);
      [-0.022, 0.022].forEach(function (nx) {
        var tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * S, 0.014 * S, 0.062 * S, 7), gunMat);
        tube.rotation.x = Math.PI * 0.5;
        tube.position.set(nx * S, 0.145 * S, 0.155 * S);
        head.add(tube);
      });
    }
  }

  function loadRiggedSoldierPool() {
    if (soldierLoading || soldierGltf || !THREE.GLTFLoader) return;
    soldierLoading = true;
    new THREE.GLTFLoader().load('assets/models/vis2026/soldier_rigged.glb', function (gltf) {
      soldierGltf = gltf;
      var clips = gltf.animations || [];
      function findClip(name) {
        return clips.find(function (c) { return c.name && c.name.toLowerCase().indexOf(name) >= 0; }) || clips[0] || null;
      }
      var idleClip = findClip('idle'), walkClip = findClip('walk'), runClip = findClip('run');
      var perSide = (tier() === 'HIGH' || tier() === 'ULTRA') ? 16 : 8;

      ['bull', 'bear'].forEach(function (faction) {
        for (var i = 0; i < perSide; i++) {
          var clone = cloneSkinned(gltf.scene);
          // Soldier.glb is ~1.8m tall at scale 1.0 (life-size!)
          var sc = 0.96 + seeded(i * 4.7 + (faction === 'bull' ? 1 : 9)) * 0.09;
          clone.scale.setScalar(sc);
          attachFullTacticalKit(clone, faction, i % 4, (i >> 1) % 2);
          var mixer = new THREE.AnimationMixer(clone);
          var actions = {
            idle: idleClip ? mixer.clipAction(idleClip) : null,
            walk: walkClip ? mixer.clipAction(walkClip) : null,
            run:  runClip ? mixer.clipAction(runClip) : null
          };
          if (actions.idle) { actions.idle.play(); actions.idle.time = seeded(i * 7.1) * 2.0; }
          clone.visible = false;
          root.add(clone);
          soldierPool[faction].push({
            mesh: clone, mixer: mixer, actions: actions, curAnim: 'idle',
            lastX: 0, lastZ: 0, role: i % 4
          });
        }
      });
      stats.soldiersLoaded = true;
    }, undefined, function (err) {
      console.warn('[LUNCBattle.realismModels] soldier_rigged.glb failed:', err && err.message);
    });
  }

  function buildPools() {
    var eng = E();
    if (!eng || !eng.scene || built) return;
    built = true;
    stats.tier = tier();
    if (isLowOrMobile()) { stats.built = true; return; }

    root = new THREE.Group();
    root.name = 'vis2026-realism-models';
    eng.scene.add(root);

    loadMetalPbr(function () {
      tankArmorMats.forEach(function (m) {
        if (metalPbr.normalMap) { m.normalMap = metalPbr.normalMap; m.normalScale = new THREE.Vector2(0.35, 0.35); }
        if (metalPbr.armMap) { m.roughnessMap = metalPbr.armMap; }
        m.needsUpdate = true;
      });
    });

    var tanksPerSide = (tier() === 'HIGH' || tier() === 'ULTRA') ? 12 : 6;
    ['bull', 'bear'].forEach(function (faction) {
      for (var i = 0; i < tanksPerSide; i++) {
        tankPool[faction].push(createMbtMesh(faction, i % 3));
      }
    });

    loadRiggedSoldierPool();
    stats.built = true;
  }

  function setUnitHidden(u, hide) {
    if (!u || !u.userData) return;
    u.userData._realismModelReplaced = !!hide;
    var layer = hide ? 1 : 0;
    if (u._m2026Hidden === hide) return;
    u._m2026Hidden = hide;
    u.traverse(function (o) {
      if (!o.layers) return;
      // Keep procedural parts hidden when the v11 instanced layer still replaces this unit.
      var keepHidden = !hide && u.userData.v11Hidden && o !== u &&
        !(o.userData && o.userData.groundBlob) && (o.isMesh || o.isSprite || o.isLine);
      o.layers.set(keepHidden ? 1 : layer);
    });
    if (hide) hiddenUnits.add(u); else hiddenUnits.delete(u);
  }

  function tick(dt) {
    if (!enabled || !built || !root) return;
    var eng = E();
    if (!eng || !eng.camera || !eng.getArmies) return;
    var armies = eng.getArmies();
    if (!armies) return;

    var camPos = eng.camera.position;
    var newlyBound = new Set();
    var activeTanks = 0, activeSoldiers = 0;
    var showRiggedSoldiers = stats.soldiersLoaded && camPos.y < 48;

    ["bull", "bear"].forEach(function (faction) {
      var list = armies[faction + "s"] || armies[faction] || [];
      var tanks = [], infs = [];
      for (var i = 0; i < list.length; i++) {
        var u = list[i];
        if (!u || !u.position || !u.userData) continue;
        var ud = u.userData;
        if (ud.air || ud.dead) continue;
        var t = ud.type | 0;
        var dx = u.position.x - camPos.x;
        var dz = u.position.z - camPos.z;
        var d2 = dx * dx + dz * dz;
        if (t === 1) tanks.push({ u: u, d2: d2 });
        else if (t === 0 && showRiggedSoldiers && d2 < 2000) infs.push({ u: u, d2: d2 });
      }
      tanks.sort(function (a, b) { return a.d2 - b.d2; });
      infs.sort(function (a, b) { return a.d2 - b.d2; });

      // Bind detailed PBR MBTs to nearest armor units
      var tPool = tankPool[faction];
      for (var ti = 0; ti < tPool.length; ti++) {
        var tm = tPool[ti];
        if (ti < tanks.length) {
          var tu = tanks[ti].u;
          tm.visible = true;
          var tx = tu.position.x, tz = tu.position.z;
          tm.position.set(tx, H(tx, tz) + 0.02, tz);
          // Our MBT hull points along +X; u.rotation.y has forward = +Z, so subtract PI/2
          tm.rotation.y = (tu.rotation ? tu.rotation.y - Math.PI * 0.5 : (faction === "bull" ? 0 : Math.PI));
          setUnitHidden(tu, true);
          newlyBound.add(tu);
          activeTanks++;
        } else {
          tm.visible = false;
        }
      }

      // Bind rigged full-kit LOD0 soldiers to nearest close/midground infantry
      var sPool = soldierPool[faction];
      for (var si = 0; si < sPool.length; si++) {
        var sp = sPool[si];
        if (showRiggedSoldiers && si < infs.length) {
          var su = infs[si].u;
          sp.mesh.visible = true;
          var sx = su.position.x, sz = su.position.z;
          var moved = Math.hypot(sx - sp.lastX, sz - sp.lastZ);
          sp.lastX = sx; sp.lastZ = sz;
          sp.mesh.position.set(sx, H(sx, sz), sz);
          // Soldier.glb faces -Z natively; unit forward is +Z -> add Math.PI
          sp.mesh.rotation.y = (su.rotation ? su.rotation.y + Math.PI : (faction === "bull" ? -Math.PI * 0.5 : Math.PI * 0.5));
          var wantAnim = moved > 0.09 ? "run" : (moved > 0.015 ? "walk" : "idle");
          if (wantAnim !== sp.curAnim && sp.actions[wantAnim]) {
            if (sp.actions[sp.curAnim]) sp.actions[sp.curAnim].fadeOut(0.2);
            sp.actions[wantAnim].reset().fadeIn(0.2).play();
            sp.curAnim = wantAnim;
          }
          sp.mixer.update(Math.min(dt || 0.016, 0.05));
          setUnitHidden(su, true);
          newlyBound.add(su);
          activeSoldiers++;
        } else {
          sp.mesh.visible = false;
        }
      }
    });

    hiddenUnits.forEach(function (u) {
      if (!newlyBound.has(u)) setUnitHidden(u, false);
    });

    stats.tanksActive = activeTanks;
    stats.soldiersActive = activeSoldiers;
  }

  function boot() {
    if (!enabled) return;
    var eng = E();
    if (!eng || !eng.scene || !global.THREE) {
      setTimeout(boot, 200);
      return;
    }
    THREE = global.THREE;
    buildPools();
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 80);

  LB.realismModels = {
    getState: function () { return Object.assign({}, stats); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
