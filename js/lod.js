/* LUNC Battlefield v9.4.9 — true LOD + impostor-only LOD3 + authored armor stubs
 * LUNCBattle.lod — camera distance → LOD0–3; never despawns simulation state.
 * Missing LOD / GLB → procedural SAFE FALLBACK forever. No black canvas.
 */
(function (global) {
  'use strict';
  const LB = global.LUNCBattle || (global.LUNCBattle = {});

  /**
   * Emergency fallback only (HIGH). Authoritative values live in quality.js presets.
   * lod.js reads LB.quality.getEffectivePreset().lod — no duplicate QUALITY_ENTER table.
   */
  var DEFAULT_ENTER = Object.freeze({ LOD0: 24, LOD1: 44, LOD2: 70, LOD3: 999 });
  var DEFAULT_HYST = 4;

  /** Anim update period multipliers by LOD (1 = every frame). Quality scales further. */
  var ANIM_PERIOD = Object.freeze({
    0: 1,   // full
    1: 2,   // reduced-freq
    2: 4,   // simple / sparse
    3: 0    // no limb anim
  });

  var _scratchCam = null;
  var _cullSphere = null;
  var _frustum = null;
  var _projScreen = null;
  var _counts = { lod0: 0, lod1: 0, lod2: 0, lod3: 0, culled: 0, units: 0, structures: 0, props: 0 };
  var _displayCounts = { lod0: 0, lod1: 0, lod2: 0, lod3: 0, culled: 0, units: 0, structures: 0, props: 0 };
  var _frameId = 0;
  var _envLodFrame = 0;
  var _infBatch = null;
  var _infDummy = null;
  var _stubGeo = null;
  var _stubMatBull = null;
  var _stubMatBear = null;

  function ensureInfBatch(scene, THREE) {
    if (_infBatch) return _infBatch;
    if (!scene || !THREE) return null;
    var geos = getStubGeos(THREE);
    function make(geo, mat, max, name) {
      var m = new THREE.InstancedMesh(geo, mat, max);
      m.name = name;
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      m.count = 0;
      scene.add(m);
      return m;
    }
    var mBull = getStubMat(THREE, -1);
    var mBear = getStubMat(THREE, 1);
    _infBatch = {
      bull: make(geos.infPlane, mBull, 450, 'lod-inst-inf-bull'),
      bear: make(geos.infPlane, mBear, 450, 'lod-inst-inf-bear'),
      tankBull: make(geos.tankHull, mBull, 180, 'lod-inst-tank-bull'),
      tankBear: make(geos.tankHull, mBear, 180, 'lod-inst-tank-bear'),
      artyBull: make(geos.artyCarriage, mBull, 100, 'lod-inst-arty-bull'),
      artyBear: make(geos.artyCarriage, mBear, 100, 'lod-inst-arty-bear')
    };
    _infDummy = new THREE.Object3D();
    return _infBatch;
  }

  function syncFarInfantry(units, scene, THREE) {
    if (!units || !scene || !THREE) return;
    var batch = ensureInfBatch(scene, THREE);
    if (!batch) return;
    // Detect which side(s) are present in this call so calling once per faction never wipes the other faction
    var hasBull = false, hasBear = false;
    for (var s = 0; s < units.length; s++) {
      var su = units[s];
      if (!su || !su.userData) continue;
      if (su.userData.side < 0) hasBull = true; else hasBear = true;
      if (hasBull && hasBear) break;
    }
    var nb = 0, ne = 0, tb = 0, te = 0, ab = 0, ae = 0;
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (!u || !u.userData) continue;
      var ud = u.userData;
      var type = ud.type | 0;
      if (ud.air || type === 3 || type === 4) continue;
      var band = ud.lodBand | 0;
      if (band < 2 || u.visible === false || ud.v11Hidden || ud.realismHidden) {
        if (ud._instBatched) {
          ud._instBatched = false;
          applyProceduralLodVisibility(u, band);
        }
        continue;
      }
      var isBull = ud.side < 0;
      var inst = null, idx = 0, yOff = 0.75;
      if (type === 0) {
        if (isBull) { if (nb >= 450) continue; inst = batch.bull; idx = nb++; }
        else { if (ne >= 450) continue; inst = batch.bear; idx = ne++; }
        yOff = 0.75;
      } else if (type === 1) {
        if (isBull) { if (tb >= 180) continue; inst = batch.tankBull; idx = tb++; }
        else { if (te >= 180) continue; inst = batch.tankBear; idx = te++; }
        yOff = 0.42;
      } else if (type === 2) {
        if (isBull) { if (ab >= 100) continue; inst = batch.artyBull; idx = ab++; }
        else { if (ae >= 100) continue; inst = batch.artyBear; idx = ae++; }
        yOff = 0.36;
      } else {
        continue;
      }
      _infDummy.position.copy(u.position);
      _infDummy.position.y += yOff;
      _infDummy.rotation.set(0, u.rotation ? u.rotation.y : (ud.facing || 0), 0);
      _infDummy.scale.setScalar(1);
      _infDummy.updateMatrix();
      inst.setMatrixAt(idx, _infDummy.matrix);
      if (!ud._instBatched) {
        ud._instBatched = true;
        setProceduralChildrenVisible(u, false);
        if (ud.impostorStub) ud.impostorStub.visible = false;
      }
    }
    if (hasBull) {
      batch.bull.count = nb; batch.bull.instanceMatrix.needsUpdate = true;
      batch.tankBull.count = tb; batch.tankBull.instanceMatrix.needsUpdate = true;
      batch.artyBull.count = ab; batch.artyBull.instanceMatrix.needsUpdate = true;
    }
    if (hasBear) {
      batch.bear.count = ne; batch.bear.instanceMatrix.needsUpdate = true;
      batch.tankBear.count = te; batch.tankBear.instanceMatrix.needsUpdate = true;
      batch.artyBear.count = ae; batch.artyBear.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Merge static decorative scenery groups by material to slash draw calls without changing look.
   * Only touches explicitly whitelisted static scene groups; skips animated/skinned/instanced children.
   */
  var STATIC_MERGE_NAMES = Object.freeze({
    'environment-v81': 1,
    'vis2026-field-showcase': 1,
    'v12-jet-revet': 1,
    'v12-revetments': 1,
    'warzone-look': 1,
    'battlefield-look': 1,
    'v12-roads': 1,
    'marks-livedin': 1,
    'ccp-points': 1,
    'v12-silos': 1,
    'base-invasion': 1,
    'v12-sam': 1
  });
  var SKIP_NAME_RE = /rotor|prop|turret|barrel|heli|jet|plane|ship|banner|flag|smoke|flame|fire|muzzle|glow|light|radar|dish|missile|rocket|wheel|track/i;

  function mergeStaticGroup(group, THREE) {
    if (!group || !THREE || group.userData._luncMerged) return 0;
    group.updateMatrixWorld(true);
    var invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
    var byMat = new Map();
    var meshesToRemove = [];
    group.traverse(function (o) {
      if (!o || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
      if (!o.geometry || !o.material || Array.isArray(o.material)) return;
      if (!o.visible) return;
      if (o.userData && (o.userData.dynamic || o.userData.animated || o.userData.luncImpostor)) return;
      if (o.name && SKIP_NAME_RE.test(o.name)) return;
      // Check parents up to group for skip names or visibility
      var p = o.parent;
      while (p && p !== group) {
        if (!p.visible) return;
        if (p.userData && (p.userData.dynamic || p.userData.animated)) return;
        if (p.name && SKIP_NAME_RE.test(p.name)) return;
        p = p.parent;
      }
      var list = byMat.get(o.material);
      if (!list) { list = []; byMat.set(o.material, list); }
      list.push(o);
    });
    var saved = 0;
    var relMat = new THREE.Matrix4();
    byMat.forEach(function (meshes, mat) {
      if (meshes.length < 3) return;
      var totalVerts = 0, hasUv = true, hasColor = true, castSh = false, recvSh = false;
      var geos = [];
      for (var i = 0; i < meshes.length; i++) {
        var m = meshes[i];
        var g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        relMat.multiplyMatrices(invRoot, m.matrixWorld);
        g0.applyMatrix4(relMat);
        if (!g0.attributes.normal) g0.computeVertexNormals();
        if (!g0.attributes.uv) hasUv = false;
        if (!g0.attributes.color) hasColor = false;
        totalVerts += g0.attributes.position.count;
        if (m.castShadow) castSh = true;
        if (m.receiveShadow) recvSh = true;
        geos.push(g0);
      }
      if (!totalVerts) { geos.forEach(function (g) { g.dispose(); }); return; }
      var pos = new Float32Array(totalVerts * 3);
      var norm = new Float32Array(totalVerts * 3);
      var uv = hasUv ? new Float32Array(totalVerts * 2) : null;
      var col = hasColor ? new Float32Array(totalVerts * 3) : null;
      var off = 0;
      for (var k = 0; k < geos.length; k++) {
        var gk = geos[k];
        var c = gk.attributes.position.count;
        pos.set(gk.attributes.position.array, off * 3);
        norm.set(gk.attributes.normal.array, off * 3);
        if (uv && gk.attributes.uv) uv.set(gk.attributes.uv.array, off * 2);
        if (col && gk.attributes.color) col.set(gk.attributes.color.array, off * 3);
        off += c;
        gk.dispose();
      }
      var outGeo = new THREE.BufferGeometry();
      outGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      outGeo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
      if (uv) outGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (col) outGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      var merged = new THREE.Mesh(outGeo, mat);
      merged.name = (group.name || 'scenery') + '-merged';
      merged.castShadow = castSh;
      merged.receiveShadow = recvSh;
      group.add(merged);
      for (var r = 0; r < meshes.length; r++) meshesToRemove.push(meshes[r]);
      saved += meshes.length - 1;
    });
    for (var j = 0; j < meshesToRemove.length; j++) {
      if (meshesToRemove[j].parent) meshesToRemove[j].parent.remove(meshesToRemove[j]);
    }
    group.userData._luncMerged = true;
    return saved;
  }

  function mergeStaticScenery(scene, THREE) {
    if (!scene || !THREE) return 0;
    var totalSaved = 0;
    for (var i = 0; i < scene.children.length; i++) {
      var ch = scene.children[i];
      if (!ch || !ch.name || !STATIC_MERGE_NAMES[ch.name]) continue;
      try { totalSaved += mergeStaticGroup(ch, THREE); } catch (_) {}
    }
    return totalSaved;
  }

  function getStubGeos(THREE) {
    if (_stubGeo) return _stubGeo;
    _stubGeo = {
      tankHull: new THREE.BoxGeometry(1.15, 0.4, 1.45),
      tankTurret: new THREE.BoxGeometry(0.72, 0.28, 0.62),
      tankBarrel: new THREE.CylinderGeometry(0.035, 0.045, 0.95, 5),
      artyCarriage: new THREE.BoxGeometry(0.75, 0.26, 1.35),
      artyBarrel: new THREE.CylinderGeometry(0.04, 0.06, 1.55, 5),
      heliCabin: new THREE.BoxGeometry(0.7, 0.32, 0.45),
      heliRotor: new THREE.CylinderGeometry(0.85, 0.85, 0.03, 10),
      jetFuse: new THREE.BoxGeometry(1.5, 0.22, 0.28),
      jetWing: new THREE.BoxGeometry(0.4, 0.04, 1.1),
      infPlane: new THREE.PlaneGeometry(0.9, 1.4)
    };
    return _stubGeo;
  }

  function getStubMat(THREE, side) {
    // v12.0.14 realism: dark camo silhouettes for far LOD stubs (?realism=0 → classic faction pastel)
    var RZS = (LB.armyRealism && LB.armyRealism.stubColor && LB.armyRealism.isEnabled()) ? LB.armyRealism : null;
    if (side < 0) {
      if (!_stubMatBull) {
        _stubMatBull = new THREE.MeshBasicMaterial({
          color: RZS ? RZS.stubColor(-1) : 0x49d39a, transparent: true, opacity: RZS ? 0.5 : 0.62,
          depthWrite: false, side: THREE.DoubleSide
        });
        _stubMatBull.userData = { luncOwned: true, luncSharedStub: true };
      }
      return _stubMatBull;
    }
    if (!_stubMatBear) {
      _stubMatBear = new THREE.MeshBasicMaterial({
        color: RZS ? RZS.stubColor(1) : 0xe4675f, transparent: true, opacity: RZS ? 0.5 : 0.62,
        depthWrite: false, side: THREE.DoubleSide
      });
      _stubMatBear.userData = { luncOwned: true, luncSharedStub: true };
    }
    return _stubMatBear;
  }

  /**
   * Stagger distant LOD eval: LOD0–1 every frame; LOD2 every 2; LOD3 every 4.
   * Bucketed by unit index so the field does not update in one pop.
   */
  function shouldEvalLod(unit, force) {
    if (force) return true;
    if (!unit || !unit.userData) return true;
    var prev = unit.userData.lodBand;
    if (prev == null || prev <= 1) return true;
    var period = prev >= 3 ? 4 : 2;
    var idx = unit.userData.index | 0;
    return ((_frameId + idx) % period) === 0;
  }

  /** Distance shadow policy — only near LOD0–1 cast; never detail spam. */
  function applyShadowPolicy(root, band) {
    if (!root || !root.userData) return;
    var casters = root.userData.shadowCasters;
    var allow = (band | 0) === 0;
    if (casters && casters.length) {
      for (var i = 0; i < casters.length; i++) {
        if (casters[i]) casters[i].castShadow = allow;
      }
      return;
    }
    // Fallback: only toggle root-level meshes once tagged
    if (root.userData._shadowWalked) {
      root.traverse(function (o) {
        if (o.isMesh && o.userData && o.userData.luncShadowCaster) {
          o.castShadow = allow;
        }
      });
    }
  }


  function qualityKey() {
    try {
      if (LB.quality && LB.quality.getEffectiveName) {
        return String(LB.quality.getEffectiveName() || 'HIGH').toUpperCase();
      }
      if (LB.quality && LB.quality.getState) {
        return String(LB.quality.getState().effective || 'HIGH').toUpperCase();
      }
      if (LB.quality && LB.quality.getEffectivePreset) {
        var p = LB.quality.getEffectivePreset();
        if (p && p.unitDetail) {
          var ud = String(p.unitDetail).toLowerCase();
          if (ud === 'low') return 'LOW';
          if (ud === 'medium') return 'MEDIUM';
          if (ud === 'ultra') return 'ULTRA';
        }
      }
    } catch (_) {}
    return 'HIGH';
  }

  function getEnterThresholds() {
    try {
      if (LB.quality && LB.quality.getEffectivePreset) {
        var lod = LB.quality.getEffectivePreset().lod;
        if (lod && lod.LOD0 != null) {
          return {
            LOD0: lod.LOD0,
            LOD1: lod.LOD1,
            LOD2: lod.LOD2,
            LOD3: lod.LOD3 != null ? lod.LOD3 : 999
          };
        }
      }
    } catch (_) {}
    return DEFAULT_ENTER;
  }

  function getHysteresis() {
    try {
      if (LB.quality && LB.quality.getEffectivePreset) {
        var lod = LB.quality.getEffectivePreset().lod;
        if (lod && lod.hysteresis != null) return lod.hysteresis | 0;
      }
    } catch (_) {}
    // Fallback matching quality.js if preset missing hysteresis
    var q = qualityKey();
    if (q === 'LOW') return 3;
    if (q === 'ULTRA') return 5;
    return DEFAULT_HYST;
  }

  /**
   * Band from distance without hysteresis (raw).
   * d ≤ LOD0 → 0; ≤ LOD1 → 1; ≤ LOD2 → 2; else 3.
   */
  function bandFromDistance(distance, enter) {
    var d = +distance || 0;
    enter = enter || getEnterThresholds();
    if (d <= enter.LOD0) return 0;
    if (d <= enter.LOD1) return 1;
    if (d <= enter.LOD2) return 2;
    return 3;
  }

  /**
   * Hysteresis-aware LOD: keep previous band until leave threshold crossed.
   * Example: LOD0→1 when d ≥ 24; LOD1→0 when d < 20 (24 − 4).
   */
  function resolveLod(distance, previousLod, opts) {
    opts = opts || {};
    var enter = opts.enter || getEnterThresholds();
    var hyst = opts.hysteresis != null ? opts.hysteresis : getHysteresis();
    var prev = previousLod == null ? bandFromDistance(distance, enter) : (previousLod | 0);
    if (prev < 0) prev = 0;
    if (prev > 3) prev = 3;
    var d = +distance || 0;
    var raw = bandFromDistance(d, enter);

    if (raw > prev) {
      var promoteAt;
      if (prev === 0) promoteAt = enter.LOD0;
      else if (prev === 1) promoteAt = enter.LOD1;
      else promoteAt = enter.LOD2;
      if (d >= promoteAt) return Math.min(3, prev + 1);
      return prev;
    }
    if (raw < prev) {
      var leaveAt;
      if (prev === 1) leaveAt = enter.LOD0 - hyst;
      else if (prev === 2) leaveAt = enter.LOD1 - hyst;
      else if (prev === 3) leaveAt = enter.LOD2 - hyst;
      else leaveAt = -1;
      if (d < leaveAt) return Math.max(0, prev - 1);
      return prev;
    }
    return raw;
  }

  function distanceXZ(ax, az, bx, bz) {
    var dx = ax - bx;
    var dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
  }

  function distanceToCamera(obj, camera) {
    if (!obj || !obj.position || !camera || !camera.position) return 0;
    return distanceXZ(obj.position.x, obj.position.z, camera.position.x, camera.position.z);
  }

  function setVis(obj, on) {
    if (obj) obj.visible = !!on;
  }

  /** Toggle an array or single Object3D. */
  function setGroupVis(list, on) {
    if (!list) return;
    if (Array.isArray(list)) {
      for (var i = 0; i < list.length; i++) setVis(list[i], on);
    } else {
      setVis(list, on);
    }
  }

  /**
   * Register semantic LOD groups on a procedural mesh root.
   * groups: { core|silhouette, major, detail, limbs } → Object3D | Object3D[]
   */
  function registerLodGroups(root, groups) {
    if (!root) return null;
    root.userData = root.userData || {};
    var g = groups || {};
    root.userData.lodGroups = {
      core: g.core || g.silhouette || null,
      silhouette: g.silhouette || g.core || null,
      major: g.major || null,
      detail: g.detail || null,
      limbs: g.limbs || null
    };
    return root.userData.lodGroups;
  }

  /**
   * Update unit LOD on userData; returns new band.
   * Preserves simulation — never despawns.
   */
  function updateUnitLod(unit, camera, opts) {
    if (!unit || !unit.userData) return 0;
    opts = opts || {};
    if (!shouldEvalLod(unit, opts.force)) {
      applyShadowPolicy(unit, unit.userData.lodBand);
      return unit.userData.lodBand | 0;
    }
    var dist = distanceToCamera(unit, camera);
    var prev = unit.userData.lodBand;
    var band = resolveLod(dist, prev, opts);
    unit.userData.lodBand = band;
    unit.userData.lodDistance = dist;
    unit.userData.lodKind = 'unit';
    applyProceduralLodVisibility(unit, band);
    applyShadowPolicy(unit, band);
    return band;
  }

  function updateStructureLod(building, camera, opts) {
    if (!building || !building.userData) return 0;
    opts = opts || {};
    if (!shouldEvalLod(building, opts.force)) {
      return building.userData.lodBand | 0;
    }
    var dist = distanceToCamera(building, camera);
    var prev = building.userData.lodBand;
    var band = resolveLod(dist, prev, opts);
    building.userData.lodBand = band;
    building.userData.lodDistance = dist;
    building.userData.lodKind = 'structure';
    applyStructureLodVisibility(building, band);
    applyShadowPolicy(building, band);
    return band;
  }

  function updatePropLod(prop, camera, opts) {
    if (!prop || !prop.userData) return 0;
    var dist = distanceToCamera(prop, camera);
    var prev = prop.userData.lodBand;
    var band = resolveLod(dist, prev, opts);
    prop.userData.lodBand = band;
    prop.userData.lodDistance = dist;
    prop.userData.lodKind = 'prop';
    var groups = prop.userData.lodGroups;
    if (band >= 3) {
      if (prop.userData.lodHideAt3 !== false) prop.visible = false;
    } else if (band >= 2) {
      prop.visible = true;
      if (groups && groups.detail) setGroupVis(groups.detail, false);
      else if (prop.userData.lodDetail) prop.userData.lodDetail.visible = false;
    } else {
      prop.visible = true;
      if (groups && groups.detail) setGroupVis(groups.detail, band === 0);
      else if (prop.userData.lodDetail) prop.userData.lodDetail.visible = true;
    }
    return band;
  }

  /**
   * Semantic procedural LOD (preferred):
   * LOD0 full · LOD1 hide detail · LOD2 core/silhouette (armor keeps hull+turret) · LOD3 shaped stub.
   * Falls back to lodGroups; never relies on fragile mesh-name aliases.
   */
  function applyProceduralLodVisibility(unit, band) {
    var ud = unit.userData;
    if (!ud) return;
    var THREE = global.THREE;

    // GLTF smoke / production mesh: impostor stub only at LOD3 (no name-based hide)
    if (ud.luncAssetSource === 'gltf' && !ud.luncProcedural) {
      if (band >= 3) {
        ud.impostorReady = true;
        ensureImpostorStub(unit, THREE);
        setProceduralChildrenVisible(unit, false);
        if (ud.impostorStub) ud.impostorStub.visible = true;
      } else {
        ud.impostorReady = false;
        if (ud.impostorStub) ud.impostorStub.visible = false;
        setProceduralChildrenVisible(unit, true);
      }
      return;
    }

    var groups = ud.lodGroups;
    var showDetail = band === 0;
    var showMajor = band <= 1;
    var showLimbs = band <= 1;
    var showCore = band <= 2;

    if (groups) {
      if (band >= 3) {
        // LOD3: hide all procedural groups; show impostor stub only (v9.4.6: no ground blob)
        setGroupVis(groups.detail, false);
        setGroupVis(groups.major, false);
        setGroupVis(groups.limbs, false);
        setGroupVis(groups.core, false);
        setGroupVis(groups.silhouette, false);
        setProceduralChildrenVisible(unit, false, { keepGroundShadow: false });
        ensureImpostorStub(unit, THREE);
        if (ud.impostorStub) ud.impostorStub.visible = true;
        ud.impostorReady = true;
        unit.visible = true;
      } else {
        ud.impostorReady = false;
        if (ud.impostorStub) ud.impostorStub.visible = false;
        // Restore any children hidden at LOD3 (ground blob shadow, etc.)
        setProceduralChildrenVisible(unit, true, { keepGroundShadow: true });
        setGroupVis(groups.detail, showDetail);
        setGroupVis(groups.major, showMajor);
        setGroupVis(groups.limbs, showLimbs);
        setGroupVis(groups.core, showCore);
        setGroupVis(groups.silhouette, showCore);
        unit.visible = true;
      }
      return;
    }

    // Legacy parts fallback (only if builders forgot lodGroups) — map real builder names
    var parts = ud.parts;
    if (!parts) return;
    setVis(parts.L_upperLeg || parts.leftLeg, showLimbs);
    setVis(parts.R_upperLeg || parts.rightLeg, showLimbs);
    setVis(parts.L_upperArm || parts.leftArm, showLimbs);
    setVis(parts.R_upperArm || parts.rightArm, showLimbs);
    setVis(parts.head, showMajor);
    setVis(parts.backpack || parts.pack, showDetail);
    setVis(parts.antenna, showDetail);
    if (parts.wheels) {
      for (var i = 0; i < parts.wheels.length; i++) setVis(parts.wheels[i], showDetail);
    }
    if (parts.tracks) {
      for (var j = 0; j < parts.tracks.length; j++) setVis(parts.tracks[j], showLimbs);
    }
    if (parts.trails) {
      for (var t = 0; t < parts.trails.length; t++) setVis(parts.trails[t], showDetail);
    }
    setVis(parts.turretDetail, showDetail);
    setVis(parts.barrelDetail, showDetail);
    setVis(parts.banner, showDetail);
    setVis(parts.turret, showMajor);
    setVis(parts.cannon, showMajor);
    setVis(parts.barrel, showMajor);
    setVis(parts.body || parts.hull || parts.torso || parts.carriage, showCore);
    setVis(parts.hull, showCore);
    setVis(parts.torso, showCore);
    setVis(parts.carriage, showCore);
    setVis(parts.hips, showCore);

    if (band >= 3) {
      unit.visible = true;
      ud.impostorReady = true;
      ensureImpostorStub(unit, THREE);
      if (ud.impostorStub) ud.impostorStub.visible = true;
      // Hide high-detail procedural; keep unit root for sim
      setProceduralChildrenVisible(unit, false);
      if (ud.impostorStub) ud.impostorStub.visible = true;
    } else {
      ud.impostorReady = false;
      if (ud.impostorStub) ud.impostorStub.visible = false;
      setProceduralChildrenVisible(unit, true);
      // Re-apply group-less visibility already set above
    }
  }

  /** Hide/show non-impostor children (procedural or GLTF visual) without removing from scene.
   *  v9.4.6: LOD3 impostor-only — hide ground blob too (opts.keepGroundShadow).
   */
  function setProceduralChildrenVisible(unit, on, opts) {
    opts = opts || {};
    var keepShadow = opts.keepGroundShadow !== false && !!on;
    if (!on) keepShadow = !!opts.keepGroundShadow; // default false when hiding
    if (!unit || !unit.children) return;
    for (var i = 0; i < unit.children.length; i++) {
      var ch = unit.children[i];
      if (ch && ch.userData && ch.userData.luncImpostor) continue;
      if (ch && ch.isMesh && ch.material && ch.material.transparent && ch.rotation &&
          Math.abs(ch.rotation.x + Math.PI / 2) < 0.01) {
        ch.visible = keepShadow;
        continue;
      }
      if (ch) ch.visible = !!on;
    }
  }

  /**
   * Structure LOD: semantic groups preferred; decorative/blinker fallback.
   * Keep HQ silhouette + faction identity at LOD0–2.
   */
  function applyStructureLodVisibility(building, band) {
    var ud = building.userData;
    if (!ud) return;
    var groups = ud.lodGroups;
    if (groups) {
      setGroupVis(groups.detail, band === 0);
      setGroupVis(groups.major, band <= 1);
      setGroupVis(groups.limbs, band <= 1);
      setGroupVis(groups.core || groups.silhouette, band <= 2);
    }
    var decor = ud.decorative || ud.lodDecor;
    if (decor && !groups) {
      var showDecor = band <= 1;
      if (Array.isArray(decor)) {
        for (var i = 0; i < decor.length; i++) if (decor[i]) decor[i].visible = showDecor;
      } else {
        decor.visible = showDecor;
      }
    } else if (decor && groups && !groups.detail) {
      // If decor collected but not folded into groups.detail
      var showD = band <= 1;
      if (Array.isArray(decor)) {
        for (var d = 0; d < decor.length; d++) if (decor[d]) decor[d].visible = showD;
      } else decor.visible = showD;
    }
    if (ud.blinkerMeshes) {
      var showBlink = band === 0;
      for (var b = 0; b < ud.blinkerMeshes.length; b++) {
        if (ud.blinkerMeshes[b]) ud.blinkerMeshes[b].visible = showBlink;
      }
    }
    if (ud.banner) ud.banner.visible = band <= 1;
    // LOD0–2 keep faction identity; LOD3 = impostor stub only (no accent beside stub)
    if (ud.factionAccent) ud.factionAccent.visible = band <= 2;
    if (ud.silhouette) ud.silhouette.visible = band <= 2;
    ud.impostorReady = band >= 3;
    if (band >= 3) {
      ensureImpostorStub(building, global.THREE);
      // Stub only — hide non-impostor children (including accent/core that may not be in groups)
      setProceduralChildrenVisible(building, false);
      if (ud.impostorStub) ud.impostorStub.visible = true;
    } else if (ud.impostorStub) {
      ud.impostorStub.visible = false;
    }
  }

  /** Ensure a cheap LOD3 impostor stub — tank/arty/air shaped when possible (not a building slab). */
  function ensureImpostorStub(unit, THREE) {
    if (!unit) return null;
    if (!THREE) THREE = global.THREE;
    if (!THREE) return null;
    var ud = unit.userData || (unit.userData = {});
    if (ud.impostorStub && ud.impostorStub.parent === unit) return ud.impostorStub;
    // Stale ref (reparented / disposed) — recreate
    if (ud.impostorStub && ud.impostorStub.parent !== unit) {
      try { if (ud.impostorStub.parent) ud.impostorStub.parent.remove(ud.impostorStub); } catch (_) {}
      ud.impostorStub = null;
    }
    var stub = new THREE.Group();
    stub.name = 'lod3-impostor-stub';
    stub.visible = false;
    stub.userData.luncImpostor = true;
    try {
      var mat = getStubMat(THREE, ud.side < 0 ? -1 : 1);
      var geos = getStubGeos(THREE);
      var type = ud.type | 0;
      function addMesh(geo, y, z, rx) {
        var m = new THREE.Mesh(geo, mat);
        m.castShadow = false;
        m.receiveShadow = false;
        m.position.y = y || 0;
        if (z) m.position.z = z;
        if (rx) m.rotation.x = rx;
        stub.add(m);
        return m;
      }
      if (type === 1) {
        addMesh(geos.tankHull, 0.4);
        addMesh(geos.tankTurret, 0.72, 0.08);
        addMesh(geos.tankBarrel, 0.72, 0.7, Math.PI / 2);
      } else if (type === 2) {
        addMesh(geos.artyCarriage, 0.34);
        var bar = addMesh(geos.artyBarrel, 0.62, 0.55, Math.PI / 2);
        bar.rotation.z = -0.28;
      } else if (type === 3) {
        addMesh(geos.heliCabin, 0.5);
        addMesh(geos.heliRotor, 0.72);
      } else if (type === 4) {
        addMesh(geos.jetFuse, 0.45);
        addMesh(geos.jetWing, 0.42);
      } else {
        var mesh = new THREE.Mesh(geos.infPlane, mat);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.position.y = 0.75;
        stub.add(mesh);
      }
    } catch (_) {}
    unit.add(stub);
    ud.impostorStub = stub;
    return stub;
  }

  /**
   * Anim update policy for a LOD band.
   * Returns { skipLimbAnim, period, simple }.
   */
  function animPolicy(lodBand, qualityComplexity) {
    var band = lodBand == null ? 0 : (lodBand | 0);
    var period = ANIM_PERIOD[band] != null ? ANIM_PERIOD[band] : 1;
    var q = String(qualityComplexity || qualityKey()).toLowerCase();
    if (q === 'low' && period > 0) period = Math.max(period, band >= 1 ? 3 : 2);
    if (q === 'medium' && band >= 1 && period > 0) period = Math.max(period, 2);
    if (q === 'ultra' && band <= 1) period = 1;
    return {
      lodBand: band,
      period: period,
      skipLimbAnim: band >= 3 || period === 0,
      simple: band >= 2,
      full: band === 0 && period === 1
    };
  }

  /** Should this unit run expensive limb anim this frame? */
  function shouldUpdateAnim(unit, frameCounter, qualityComplexity) {
    if (!unit || !unit.userData) return true;
    var pol = animPolicy(unit.userData.lodBand, qualityComplexity);
    if (pol.skipLimbAnim) return false;
    if (pol.period <= 1) return true;
    var idx = unit.userData.index || 0;
    return ((frameCounter + idx) % pol.period) === 0;
  }

  /** Frustum / off-camera check — skip expensive work; never despawn. */
  function isInView(obj, camera, THREE) {
    if (!obj || !camera) return true;
    try {
      if (!THREE) THREE = global.THREE;
      if (!THREE || !THREE.Frustum) return true;
      if (!_frustum) _frustum = new THREE.Frustum();
      if (!_projScreen) _projScreen = new THREE.Matrix4();
      _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreen);
      if (obj.geometry && obj.geometry.boundingSphere) {
        return _frustum.intersectsObject(obj);
      }
      if (!_scratchCam) _scratchCam = new THREE.Vector3();
      obj.getWorldPosition(_scratchCam);
      // Test a bounding sphere: a vehicle whose base is just off-screen can still be partly visible.
      var ud = obj.userData;
      if (ud && ud.type != null && THREE.Sphere) {
        var type = ud.type | 0;
        if (!_cullSphere) _cullSphere = new THREE.Sphere();
        var radius = type === 0 ? 2.5 : (type === 3 || type === 4 ? 5 : 4.5);
        var scale = Math.max(Math.abs(obj.scale.x), Math.abs(obj.scale.y), Math.abs(obj.scale.z), 1);
        _scratchCam.y += type === 0 ? 0.7 : 0.6;
        _cullSphere.set(_scratchCam, radius * scale);
        return _frustum.intersectsSphere(_cullSphere);
      }
      return _frustum.containsPoint(_scratchCam);
    } catch (_) {
      return true;
    }
  }

  /** Far FX skip: when camera far from event, skip cosmetic updates. */
  function shouldUpdateFx(worldX, worldZ, camera, maxDist) {
    if (!camera || !camera.position) return true;
    maxDist = maxDist != null ? maxDist : 90;
    var d = distanceXZ(worldX, worldZ, camera.position.x, camera.position.z);
    return d <= maxDist;
  }

  function beginFrame() {
    _frameId++;
    _counts.lod0 = 0;
    _counts.lod1 = 0;
    _counts.lod2 = 0;
    _counts.lod3 = 0;
    _counts.culled = 0;
    _counts.units = 0;
    _counts.structures = 0;
    _counts.props = 0;
  }

  /**
   * Tally one object for PERF.
   * lod0–3 = visible/processed this frame (not frustum/far-skipped).
   * culled = skipped expensive work (still simulated; not in lod0–3).
   */
  function tally(band, kind, culled) {
    if (kind === 'unit') _counts.units++;
    else if (kind === 'structure') _counts.structures++;
    else if (kind === 'prop') _counts.props++;
    if (culled) {
      _counts.culled++;
      return;
    }
    if (band === 0) _counts.lod0++;
    else if (band === 1) _counts.lod1++;
    else if (band === 2) _counts.lod2++;
    else _counts.lod3++;
  }

  function endFrame() {
    // Snapshot for PERF overlay — beginFrame zeros working counts at the start of
    // the next frame; quality.tick reads display snapshot after endFrame (v9.4.1+).
    _displayCounts.lod0 = _counts.lod0;
    _displayCounts.lod1 = _counts.lod1;
    _displayCounts.lod2 = _counts.lod2;
    _displayCounts.lod3 = _counts.lod3;
    _displayCounts.culled = _counts.culled;
    _displayCounts.units = _counts.units;
    _displayCounts.structures = _counts.structures;
    _displayCounts.props = _counts.props;
  }

  function getCounts() {
    return {
      lod0: _displayCounts.lod0,
      lod1: _displayCounts.lod1,
      lod2: _displayCounts.lod2,
      lod3: _displayCounts.lod3,
      culled: _displayCounts.culled,
      units: _displayCounts.units,
      structures: _displayCounts.structures,
      props: _displayCounts.props,
      frameId: _frameId,
      live: {
        lod0: _counts.lod0,
        lod1: _counts.lod1,
        lod2: _counts.lod2,
        lod3: _counts.lod3,
        culled: _counts.culled
      }
    };
  }

  /**
   * Resolve registry lod path for a given band.
   * lodPaths: { lod0, lod1, lod2, lod3 } — missing → fall back to lower, then entry.path.
   */
  function resolveLodPath(entry, lodBand) {
    if (!entry) return null;
    var band = lodBand == null ? 0 : (lodBand | 0);
    var paths = entry.lodPaths;
    if (!paths) return entry.path || null;
    function pick(n) {
      if (n <= 0) return paths.lod0 || entry.path || null;
      if (n === 1) return paths.lod1 || paths.lod0 || entry.path || null;
      if (n === 2) return paths.lod2 || paths.lod1 || paths.lod0 || entry.path || null;
      return paths.lod3 || paths.lod2 || paths.lod1 || paths.lod0 || entry.path || null;
    }
    return pick(band);
  }

  /**
   * Environment LOD pass: reduce/hide far props by camera distance.
   * Props tagged userData.envKind; terrain untouched.
   */
  function updateEnvironmentLod(envGroup, camera, opts) {
    if (!envGroup || !camera) return;
    opts = opts || {};
    _envLodFrame++;
    // Stagger full env traverse (~every 3 frames) — no visible pop with hysteresis
    if (!opts.force && (_envLodFrame % 3) !== 0) return;
    var enter = opts.enter || getEnterThresholds();
    var hideBeyond = enter.LOD2;
    var clusterBeyond = enter.LOD1;
    envGroup.traverse(function (obj) {
      if (!obj.userData || !obj.userData.envKind) return;
      var dist = distanceToCamera(obj, camera);
      var kind = obj.userData.envKind;
      var band = resolveLod(dist, obj.userData.lodBand, opts);
      obj.userData.lodBand = band;
      if (band >= 3 || dist > hideBeyond * 1.15) {
        obj.visible = false;
        tally(3, 'prop', true);
        return;
      }
      obj.visible = true;
      if (band >= 2 || dist > clusterBeyond) {
        if (obj.userData.lodDetail) obj.userData.lodDetail.visible = false;
        if (obj.userData.lodGroups && obj.userData.lodGroups.detail) {
          setGroupVis(obj.userData.lodGroups.detail, false);
        }
        if (kind === 'tree' || kind === 'bush') {
          if (obj.userData.baseScale == null && obj.scale) {
            obj.userData.baseScale = obj.scale.x;
          }
        }
      } else {
        if (obj.userData.lodDetail) obj.userData.lodDetail.visible = true;
        if (obj.userData.lodGroups && obj.userData.lodGroups.detail) {
          setGroupVis(obj.userData.lodGroups.detail, band === 0);
        }
      }
      tally(band, 'prop', false);
    });
  }

  /**
   * Structure list LOD pass — decorative cull, keep silhouette + faction.
   */
  function updateStructuresLod(buildings, camera, opts) {
    if (!buildings || !camera) return;
    for (var i = 0; i < buildings.length; i++) {
      var b = buildings[i];
      if (!b) continue;
      var band = updateStructureLod(b, camera, opts);
      var inView = isInView(b, camera, global.THREE);
      if (!inView && band >= 2) {
        b.userData.lodSkipFx = true;
        b.visible = false;
        tally(band, 'structure', true);
      } else {
        b.userData.lodSkipFx = false;
        if (!b.visible) b.visible = true;
        tally(band, 'structure', false);
      }
    }
  }

  function getThresholdInfo() {
    var enter = getEnterThresholds();
    var hyst = getHysteresis();
    return {
      quality: qualityKey(),
      enter: {
        LOD0: enter.LOD0,
        LOD1: enter.LOD1,
        LOD2: enter.LOD2,
        LOD3: enter.LOD3
      },
      leave: {
        to0: enter.LOD0 - hyst,
        to1: enter.LOD1 - hyst,
        to2: enter.LOD2 - hyst
      },
      hysteresis: hyst,
      animPeriod: {
        LOD0: ANIM_PERIOD[0],
        LOD1: ANIM_PERIOD[1],
        LOD2: ANIM_PERIOD[2],
        LOD3: ANIM_PERIOD[3]
      }
    };
  }

  function getLodBand(distance) {
    return bandFromDistance(distance, getEnterThresholds());
  }

  LB.lod = {
    version: 'v9.4.14',
    DEFAULT_ENTER: DEFAULT_ENTER,
    getEnterThresholds: getEnterThresholds,
    getHysteresis: getHysteresis,
    bandFromDistance: bandFromDistance,
    resolveLod: resolveLod,
    getLodBand: getLodBand,
    distanceToCamera: distanceToCamera,
    updateUnitLod: updateUnitLod,
    updateStructureLod: updateStructureLod,
    updatePropLod: updatePropLod,
    applyProceduralLodVisibility: applyProceduralLodVisibility,
    applyStructureLodVisibility: applyStructureLodVisibility,
    applyShadowPolicy: applyShadowPolicy,
    shouldEvalLod: shouldEvalLod,
    registerLodGroups: registerLodGroups,
    ensureImpostorStub: ensureImpostorStub,
    getFrameId: function () { return _frameId; },
    animPolicy: animPolicy,
    shouldUpdateAnim: shouldUpdateAnim,
    isInView: isInView,
    shouldUpdateFx: shouldUpdateFx,
    beginFrame: beginFrame,
    endFrame: endFrame,
    tally: tally,
    getCounts: getCounts,
    syncFarInfantry: syncFarInfantry,
    mergeStaticScenery: mergeStaticScenery,
    resolveLodPath: resolveLodPath,
    updateEnvironmentLod: updateEnvironmentLod,
    updateStructuresLod: updateStructuresLod,
    getThresholdInfo: getThresholdInfo
  };
})(window);
