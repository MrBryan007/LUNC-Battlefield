/* LUNC Battlefield v12.0.99 FIELD COVER — barbed wire / concertina lines + steel hedgehog tank traps (?fieldcover=0)
 * Arsenal build-order slice 4 (quick field cover). Purely cosmetic: never touches frontline math, armies,
 * market data, Moon Shot, Commander or DataTruth. Procedural geometry only (no new binary assets).
 * - Barbed-wire belts: timber/steel posts, 3 sagging strands with small barbs, concertina coils; 3 wear variants.
 * - Hedgehog tank traps: 3 crossed steel beams, 3 wear variants (fresh steel, rusted, mud-caked).
 * - Placed in no-man's-land bands beside the central road on both sides, Bull (west) and Bear (east) sectors.
 * Kill switch: ?fieldcover=0. LOW/mobile: fewer instances.
 * API: LUNCBattle.fieldCover = { getState(), setEnabled(bool) }
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var params; try { params = new URLSearchParams(global.location ? global.location.search : ''); } catch (_) { params = null; }
  var enabled = !(params && params.get('fieldcover') === '0');
  var THREE = null, root = null, built = false;
  var stats = { enabled: enabled, built: false, tier: 'HIGH', wirePosts: 0, coils: 0, hedgehogs: 0, variants: 3 };

  function E() { return LB.engine; }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function tier() { try { return LB.quality.getEffectiveName(); } catch (_) { return 'HIGH'; } }
  function isMobile() { return !!(E() && E().mobile) || global.innerWidth < 760; }
  function seeded(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }

  function build() {
    var eng = E();
    if (!eng || !eng.scene || built) return;
    built = true;
    var t = tier(); stats.tier = t;
    var low = t === 'LOW' || isMobile();
    root = new THREE.Group();
    root.name = 'field-cover-2026';
    eng.scene.add(root);

    var postMats = [
      new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.92, metalness: 0.02 }),
      new THREE.MeshStandardMaterial({ color: 0x3a3d3a, roughness: 0.7, metalness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0x55483a, roughness: 0.95, metalness: 0.05 })
    ];
    var wireMats = [
      new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.45, metalness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0x6e5238, roughness: 0.8, metalness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: 0x5a5c58, roughness: 0.6, metalness: 0.7 })
    ];
    var steelMats = [
      new THREE.MeshStandardMaterial({ color: 0x5d6166, roughness: 0.5, metalness: 0.75 }),
      new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.85, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x4a4436, roughness: 0.95, metalness: 0.2 })
    ];

    var postGeo = new THREE.CylinderGeometry(0.045, 0.06, 1.15, 6);
    var strandGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4);
    var barbGeo = new THREE.BoxGeometry(0.07, 0.012, 0.012);
    var coilGeo = new THREE.TorusGeometry(0.42, 0.018, 4, 14);
    var beamGeo = new THREE.BoxGeometry(0.09, 1.5, 0.09);

    var dummy = new THREE.Object3D();
    var posts = [], strands = [], barbs = [], coils = [], beams = [];

    // Wire belts: two belts per side (west = Bull sector, east = Bear sector), running along z.
    var belts = [
      { x: -12.5, z0: -30, z1: 30, v: 0 },
      { x: -17.5, z0: -22, z1: 8, v: 2 },
      { x: 12.5, z0: -30, z1: 30, v: 1 },
      { x: 17.5, z0: -6, z1: 24, v: 2 }
    ];
    var spacing = low ? 3.2 : 2.2;
    belts.forEach(function (b, bi) {
      var prev = null;
      for (var z = b.z0; z <= b.z1; z += spacing) {
        var x = b.x + (seeded(bi * 31 + z) - 0.5) * 0.5;
        var y = H(x, z);
        var lean = (seeded(bi * 17 + z * 3.1) - 0.5) * 0.18;
        posts.push({ x: x, y: y, z: z, lean: lean, v: b.v });
        if (prev) {
          [0.42, 0.72, 1.0].forEach(function (h, si) {
            var sag = 0.05 + seeded(z * 2.3 + si) * 0.05;
            strands.push({ a: prev, b: { x: x, y: y, z: z }, h: h - sag, v: b.v });
            var nb = low ? 2 : 4;
            for (var k = 1; k <= nb; k++) {
              var f = k / (nb + 1);
              barbs.push({ x: prev.x + (x - prev.x) * f, y: prev.y + (y - prev.y) * f + h - sag * Math.sin(f * Math.PI), z: prev.z + (z - prev.z) * f, r: seeded(z + k) * Math.PI, v: b.v });
            }
          });
          if (!low || seeded(z) > 0.5) coils.push({ x: (prev.x + x) * 0.5 + 0.55, y: (prev.y + y) * 0.5, z: (prev.z + z) * 0.5, v: b.v, r: seeded(z * 1.7) });
        }
        prev = { x: x, y: y, z: z };
      }
    });

    function inst(geo, mats, list, place) {
      var groups = [[], [], []];
      list.forEach(function (it) { groups[it.v % 3].push(it); });
      groups.forEach(function (g, vi) {
        if (!g.length) return;
        var im = new THREE.InstancedMesh(geo, mats[vi], g.length);
        im.castShadow = !low; im.receiveShadow = true;
        g.forEach(function (it, i) { place(it, dummy); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
        im.instanceMatrix.needsUpdate = true;
        root.add(im);
      });
    }
    inst(postGeo, postMats, posts, function (p, d) {
      d.position.set(p.x, p.y + 0.55, p.z); d.rotation.set(p.lean, 0, p.lean * 0.7); d.scale.set(1, 1, 1);
    });
    inst(strandGeo, wireMats, strands, function (s, d) {
      var ax = s.a.x, ay = s.a.y + s.h, az = s.a.z, bx = s.b.x, by = s.b.y + s.h, bz = s.b.z;
      var dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      d.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
      d.scale.set(1, len, 1);
    });
    inst(barbGeo, wireMats, barbs, function (b, d) {
      d.position.set(b.x, b.y, b.z); d.rotation.set(b.r, b.r * 0.5, b.r * 1.3); d.scale.set(1, 1, 1);
    });
    inst(coilGeo, wireMats, coils, function (c, d) {
      d.position.set(c.x, c.y + 0.42, c.z); d.rotation.set(Math.PI / 2, 0, c.r * 0.6); d.scale.set(1, 1, 1);
    });

    // Hedgehog tank traps: rows in front of each wire belt, offset toward the road.
    var rows = [
      { x: -9.2, z0: -26, z1: 26 }, { x: 9.2, z0: -26, z1: 26 }
    ];
    var hStep = low ? 4.5 : 3.0;
    rows.forEach(function (r, ri) {
      for (var z = r.z0; z <= r.z1; z += hStep) {
        if (seeded(ri * 7 + z * 1.3) < 0.18) continue; // gaps / knocked-aside traps
        var x = r.x + (seeded(ri * 5 + z) - 0.5) * 1.2;
        var v = Math.floor(seeded(ri * 11 + z * 2.9) * 3);
        var rot = seeded(z * 4.1) * Math.PI;
        var y = H(x, z);
        for (var bIdx = 0; bIdx < 3; bIdx++) {
          beams.push({ x: x, y: y, z: z, b: bIdx, rot: rot, v: v, s: 0.85 + seeded(z + bIdx) * 0.3 });
        }
        stats.hedgehogs++;
      }
    });
    inst(beamGeo, steelMats, beams, function (bm, d) {
      var tilt = [0.62, -0.62, 0.0][bm.b];
      var yaw = bm.rot + bm.b * Math.PI / 3;
      d.position.set(bm.x, bm.y + 0.55 * bm.s, bm.z);
      d.rotation.set(0, 0, 0);
      d.rotateY(yaw);
      d.rotateZ(bm.b === 2 ? 1.15 : tilt);
      d.rotateX(bm.b === 2 ? 0.5 : 0.25 * (bm.b ? -1 : 1));
      d.scale.set(bm.s, bm.s, bm.s);
    });

    stats.wirePosts = posts.length; stats.coils = coils.length;
    stats.built = true;
    root.visible = enabled;
  }

  function boot(tries) {
    if (!enabled) return;
    THREE = global.THREE;
    var eng = E();
    if (!THREE || !eng || !eng.scene) { if (tries < 80) setTimeout(function () { boot(tries + 1); }, 250); return; }
    try { build(); } catch (e) { stats.error = String(e && e.message || e); }
  }
  if (enabled) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { boot(0); }, 400); });
    else setTimeout(function () { boot(0); }, 400);
  }
  LB.fieldCover = {
    getState: function () { return Object.assign({}, stats); },
    setEnabled: function (v) { enabled = !!v; stats.enabled = enabled; if (root) root.visible = enabled; if (enabled && !built) boot(0); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
