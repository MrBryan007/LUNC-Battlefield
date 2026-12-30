/* LUNC Battlefield v12.0.88 — NPC Upgrade Slice (npc2body + npc2anim, PC-first realism).
 * Opt-in flag: ?npc2=1 (default OFF until rigged CC0 upgrade beats classic soldier). Sub-flags: ?npc2body=0, ?npc2anim=0.
 * Visual/animation layer only: never touches market data, armies, frontline or DataTruth labels.
 * - Realistic 1.82 m human proportions with connected hierarchical skeleton (hips -> legs/boots + spine -> torso/head/arms/hands)
 * - PBR woven fabric & matte tactical gear materials; distinct Bull (dark charcoal-olive + emerald IFF) vs Bear (urban-ash + crimson IFF) uniforms
 * - Per-unit deterministic variation: height (0.94-1.07x), build, 4 skin tones, FAST tactical helmet vs officer cap, plate carrier pouches, rucksack/radio
 * - Foot-speed-matched procedural walk/run cycles (no sliding feet), hip bob & weight shift, crouch/suppression, aim/recoil, reload, hit stagger,
 *   idle breathing + look-around fidgets, head threat tracking, and officer point/wave orders
 * - Hybrid PC-first promotion budget: up to 96 detailed rigs on HIGH, 128 on ULTRA, 48 on MEDIUM, 16 on LOW (with 4 m hysteresis + offscreen anim culling)
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  // Default OFF (opt-in via ?npc2=1) until rigged CC0 upgrade beats the classic v11 rigged soldier at 6 m close-up
  var masterOn = qs.get('npc2') === '1';
  var bodyOn = masterOn && qs.get('npc2body') !== '0';
  var animOn = masterOn && qs.get('npc2anim') !== '0';

  var GEO = null, MATS = null, fabricTex = null;
  var promotedSet = new WeakSet();
  var stats = { enabled: masterOn, bodyOn: bodyOn, animOn: animOn, created: 0, promoted: 0, budget: 96, animTicked: 0, animCulled: 0 };
  var budgetCaps = { LOW: 16, MEDIUM: 48, HIGH: 96, ULTRA: 128 };
  var promoteRadius = { LOW: 22, MEDIUM: 34, HIGH: 46, ULTRA: 58 };
  var framePromoted = 0;

  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dampAngle(cur, tgt, dt, rate) {
    var d = tgt - cur;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return cur + d * clamp(dt * rate, 0, 1);
  }

  function srgbCol(THREE, hex) {
    var c = new THREE.Color(hex);
    if (c.convertSRGBToLinear) c.convertSRGBToLinear();
    return c;
  }

  function makeCamoTex(THREE, faction) {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    // Authentic faction palettes in sRGB (texture.encoding = sRGBEncoding so r128 decodes linearly)
    var pal = faction === 'bull'
      ? ['#3b4d33', '#273623', '#4e5e3d', '#1c2419', '#5a6345']   // Bulls: rich olive / woodland green camo
      : ['#9b8362', '#6f5940', '#b39a76', '#3d2e24', '#7a352e'];  // Bears: desert tan / umber camo + subtle crimson-earth tone
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);

    // Organic blotch camo patches (deterministic)
    for (var i = 0; i < 68; i++) {
      var s = i * 7.13 + (faction === 'bull' ? 1.7 : 9.3);
      var cx = hash(s) * 256;
      var cy = hash(s + 1.9) * 256;
      var rx = 14 + hash(s + 3.1) * 34;
      var ry = 10 + hash(s + 4.7) * 24;
      var rot = hash(s + 6.3) * Math.PI;
      var colIdx = 1 + ((i * 3) % (pal.length - 1));
      g.fillStyle = pal[colIdx];
      // Tile-wrap across 256px edges
      for (var ox = -256; ox <= 256; ox += 256) {
        for (var oy = -256; oy <= 256; oy += 256) {
          g.save();
          g.translate(cx + ox, cy + oy);
          g.rotate(rot);
          g.beginPath();
          g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
    }

    // Subtle ripstop fabric weave & dirt micro-grain
    var img = g.getImageData(0, 0, 256, 256);
    for (var y = 0; y < 256; y++) {
      for (var x = 0; x < 256; x++) {
        var wv = ((x + y) & 1) ? 7 : -7;
        var gr = ((x % 4 === 0) || (y % 4 === 0)) ? -5 : 0;
        var p = (y * 256 + x) * 4;
        img.data[p]     = clamp(img.data[p]     + wv + gr, 10, 235) | 0;
        img.data[p + 1] = clamp(img.data[p + 1] + wv + gr, 10, 235) | 0;
        img.data[p + 2] = clamp(img.data[p + 2] + wv + gr, 10, 235) | 0;
      }
    }
    g.putImageData(img, 0, 0);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.2, 2.2);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function initAssets(THREE) {
    if (GEO) return;
    var bullCamo = makeCamoTex(THREE, 'bull');
    var bearCamo = makeCamoTex(THREE, 'bear');
    fabricTex = bullCamo;
    GEO = {
      pelvis:    new THREE.BoxGeometry(0.32, 0.15, 0.21),
      thigh:     new THREE.CylinderGeometry(0.082, 0.068, 0.42, 8),
      knee:      new THREE.SphereGeometry(0.068, 7, 6),
      shin:      new THREE.CylinderGeometry(0.064, 0.052, 0.40, 8),
      boot:      new THREE.BoxGeometry(0.11, 0.10, 0.24),
      abdomen:   new THREE.CylinderGeometry(0.155, 0.145, 0.24, 9),
      chest:     new THREE.BoxGeometry(0.33, 0.32, 0.19),
      vest:      new THREE.BoxGeometry(0.36, 0.29, 0.23),
      molleBar:  new THREE.BoxGeometry(0.32, 0.022, 0.244),
      strap:     new THREE.BoxGeometry(0.068, 0.15, 0.242),
      pouch:     new THREE.BoxGeometry(0.085, 0.12, 0.065),
      belt:      new THREE.BoxGeometry(0.35, 0.068, 0.245),
      holster:   new THREE.BoxGeometry(0.065, 0.14, 0.11),
      neck:      new THREE.CylinderGeometry(0.058, 0.064, 0.10, 7),
      head:      new THREE.SphereGeometry(0.112, 10, 8),
      jaw:       new THREE.BoxGeometry(0.13, 0.085, 0.14),
      goggles:   new THREE.BoxGeometry(0.18, 0.055, 0.072),
      helmet:    new THREE.SphereGeometry(0.134, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmRim:   new THREE.TorusGeometry(0.130, 0.012, 6, 14),
      helmRail:  new THREE.BoxGeometry(0.024, 0.028, 0.14),
      chinStrap: new THREE.BoxGeometry(0.155, 0.022, 0.03),
      nvgMount:  new THREE.BoxGeometry(0.048, 0.048, 0.044),
      capCrown:  new THREE.CylinderGeometry(0.116, 0.118, 0.085, 9),
      capBrim:   new THREE.BoxGeometry(0.17, 0.02, 0.12),
      shoulder:  new THREE.SphereGeometry(0.074, 7, 6),
      upperArm:  new THREE.CylinderGeometry(0.062, 0.054, 0.28, 7),
      forearm:   new THREE.CylinderGeometry(0.052, 0.044, 0.26, 7),
      hand:      new THREE.BoxGeometry(0.062, 0.075, 0.082),
      pack:      new THREE.BoxGeometry(0.23, 0.30, 0.11),
      antenna:   new THREE.CylinderGeometry(0.006, 0.009, 0.52, 5),
      iffPatch:  new THREE.BoxGeometry(0.024, 0.075, 0.095),
      // Tactical assault rifle parts
      rifleBody: new THREE.BoxGeometry(0.048, 0.095, 0.42),
      rifleBar:  new THREE.CylinderGeometry(0.014, 0.016, 0.34, 6),
      rifleStk:  new THREE.BoxGeometry(0.042, 0.105, 0.22),
      rifleMag:  new THREE.BoxGeometry(0.036, 0.14, 0.068),
      rifleOpt:  new THREE.BoxGeometry(0.036, 0.046, 0.095)
    };
    // Shift limb geometries so origin is at the joint pivot!
    GEO.thigh.translate(0, -0.21, 0);
    GEO.shin.translate(0, -0.20, 0);
    GEO.boot.translate(0, -0.41, 0.05);
    GEO.upperArm.translate(0, -0.14, 0);
    GEO.forearm.translate(0, -0.13, 0);
    GEO.hand.translate(0, -0.27, 0.01);
    GEO.rifleBar.rotateX(Math.PI / 2);
    GEO.helmRim.rotateX(Math.PI / 2);

    // Every sRGB hex converted to linear for r128 PBR + capped envMapIntensity (0.35-0.45)
    // so bright sky IBL + Dead Exchange grade NEVER wash soldiers into pale gray mannequins.
    var skinColors = [0xd4a07a, 0xb67e58, 0x8a5838, 0x5c3924];
    MATS = {
      // Bulls: olive/woodland green camo, dark ranger-green plate carrier & pouches, olive matte FAST helmet, emerald IFF
      bullBdu:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0xc8d2be), map: bullCamo, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.36 }),
      bullPant:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0xaab4a0), map: bullCamo, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.34 }),
      bullVest:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x263126), roughness: 0.80, metalness: 0.08, envMapIntensity: 0.38 }),
      bullWeb:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x171e18), roughness: 0.86, metalness: 0.06, envMapIntensity: 0.32 }),
      bullHelm:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x32402e), roughness: 0.68, metalness: 0.14, envMapIntensity: 0.42 }),
      bullIff:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x2ee08a), roughness: 0.45, metalness: 0.08, emissive: srgbCol(THREE, 0x0f5c34), emissiveIntensity: 0.85, envMapIntensity: 0.4 }),

      // Bears: desert tan/khaki camo with crimson tactical accents, dark umber/charcoal vest, matte dark-tan helmet, crimson IFF
      bearBdu:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0xd8ccb8), map: bearCamo, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.36 }),
      bearPant:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0xbaa992), map: bearCamo, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.34 }),
      bearVest:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x332722), roughness: 0.80, metalness: 0.08, envMapIntensity: 0.38 }),
      bearWeb:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x6b221e), roughness: 0.84, metalness: 0.06, envMapIntensity: 0.34 }),
      bearHelm:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x4f4034), roughness: 0.68, metalness: 0.14, envMapIntensity: 0.42 }),
      bearIff:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0xe8443a), roughness: 0.45, metalness: 0.08, emissive: srgbCol(THREE, 0x6e1410), emissiveIntensity: 0.85, envMapIntensity: 0.4 }),

      boot:      new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x1a1816), roughness: 0.76, metalness: 0.08, envMapIntensity: 0.32 }),
      glove:     new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x22201e), roughness: 0.82, metalness: 0.06, envMapIntensity: 0.32 }),
      goggles:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x141e26), roughness: 0.22, metalness: 0.55, envMapIntensity: 0.55 }),
      gunMetal:  new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x181b1f), roughness: 0.44, metalness: 0.68, envMapIntensity: 0.46 }),
      packMat:   new THREE.MeshStandardMaterial({ color: srgbCol(THREE, 0x34382c), roughness: 0.88, metalness: 0.04, envMapIntensity: 0.34 }),
      skins:     skinColors.map(function (c) { return new THREE.MeshStandardMaterial({ color: srgbCol(THREE, c), roughness: 0.78, metalness: 0.01, envMapIntensity: 0.32 }); })
    };
  }

  var serial = 1;
  function createSoldier(THREE, color, side) {
    initAssets(THREE);
    var id = serial++;
    var r1 = hash(id * 1.37), r2 = hash(id * 2.91), r3 = hash(id * 4.17), r4 = hash(id * 6.53);
    var isBull = side < 0;
    var mBdu  = isBull ? MATS.bullBdu  : MATS.bearBdu;
    var mPant = isBull ? MATS.bullPant : MATS.bearPant;
    var mVest = isBull ? MATS.bullVest : MATS.bearVest;
    var mWeb  = isBull ? MATS.bullWeb  : MATS.bearWeb;
    var mHelm = isBull ? MATS.bullHelm : MATS.bearHelm;
    var mIff  = isBull ? MATS.bullIff  : MATS.bearIff;
    var mSkin = MATS.skins[(id % MATS.skins.length)];

    var root = new THREE.Group();
    root.name = 'npc2-soldier';
    var parts = {};
    var casters = [];
    function mk(geo, mat, cast) {
      var m = new THREE.Mesh(geo, mat);
      if (cast) { m.castShadow = true; casters.push(m); }
      return m;
    }

    // Hips at realistic ~0.92 m above ground (thigh 0.42 + shin 0.40 + boot 0.10 = 0.92 m)
    var hips = new THREE.Group();
    hips.position.y = 0.92;
    hips.userData.baseY = 0.92;
    hips.add(mk(GEO.pelvis, mPant, false));
    var belt = mk(GEO.belt, MATS.boot, false);
    belt.position.y = 0.06;
    hips.add(belt);
    var hols = mk(GEO.holster, mWeb, false);
    hols.position.set(0.185, -0.02, 0.02);
    hips.add(hols);
    root.add(hips);
    parts.hips = hips;

    // Legs (connected at hip socket, knee pivot at -0.42)
    function makeLeg(xOff) {
      var upper = new THREE.Group();
      upper.position.set(xOff, -0.02, 0);
      upper.add(mk(GEO.thigh, mPant, true));
      var knee = mk(GEO.knee, mVest, false);
      knee.position.y = -0.42;
      upper.add(knee);
      var lower = new THREE.Group();
      lower.position.y = -0.42;
      lower.add(mk(GEO.shin, mPant, false));
      lower.add(mk(GEO.boot, MATS.boot, false));
      upper.add(lower);
      return { upper: upper, lower: lower };
    }
    var L_leg = makeLeg(-0.105), R_leg = makeLeg(0.105);
    hips.add(L_leg.upper, R_leg.upper);
    parts.L_upperLeg = L_leg.upper; parts.R_upperLeg = R_leg.upper;
    parts.L_lowerLeg = L_leg.lower; parts.R_lowerLeg = R_leg.lower;

    // Torso parented to hips (ZERO floating gap!)
    var torso = new THREE.Group();
    torso.position.y = 0.08;
    torso.userData.baseY = 0.08;
    var abd = mk(GEO.abdomen, mBdu, false); abd.position.y = 0.12; torso.add(abd);
    var ch = mk(GEO.chest, mBdu, true); ch.position.y = 0.36; torso.add(ch);
    var vst = mk(GEO.vest, mVest, true); vst.position.y = 0.35; torso.add(vst);
    // Visible MOLLE webbing bars & shoulder straps at close range
    var mb1 = mk(GEO.molleBar, mWeb, false); mb1.position.y = 0.42; torso.add(mb1);
    var mb2 = mk(GEO.molleBar, mWeb, false); mb2.position.y = 0.34; torso.add(mb2);
    var stL = mk(GEO.strap, mWeb, false); stL.position.set(-0.135, 0.47, 0); torso.add(stL);
    var stR = mk(GEO.strap, mWeb, false); stR.position.set( 0.135, 0.47, 0); torso.add(stR);
    // 3 tactical magazine pouches on front of vest
    for (var pi = -1; pi <= 1; pi++) {
      var po = mk(GEO.pouch, mWeb, false);
      po.position.set(pi * 0.105, 0.27, 0.15);
      torso.add(po);
    }
    // Faction IFF shoulder patches (readable in Dead Exchange grade!)
    var iffL = mk(GEO.iffPatch, mIff, false); iffL.position.set(-0.225, 0.44, 0); torso.add(iffL);
    var iffR = mk(GEO.iffPatch, mIff, false); iffR.position.set(0.225, 0.44, 0); torso.add(iffR);

    // Optional rucksack & comms whip antenna
    var hasPack = r2 > 0.32;
    if (hasPack) {
      var pk = mk(GEO.pack, MATS.packMat, false);
      pk.position.set(0, 0.35, -0.19);
      torso.add(pk);
      parts.backpack = pk;
      if (r3 > 0.72) {
        var ant = mk(GEO.antenna, MATS.gunMetal, false);
        ant.position.set(0.11, 0.68, -0.22);
        torso.add(ant);
      }
    }
    hips.add(torso);
    parts.torso = torso;

    // Head & Neck (at top of torso: y = 0.56 -> total standing height ~1.80 m)
    var headG = new THREE.Group();
    headG.position.y = 0.56;
    var nk = mk(GEO.neck, mSkin, false); nk.position.y = 0.04; headG.add(nk);
    var hd = mk(GEO.head, mSkin, true); hd.position.y = 0.15; hd.scale.set(0.92, 1.06, 0.98); headG.add(hd);
    var jaw = mk(GEO.jaw, mSkin, false); jaw.position.set(0, 0.095, 0.032); headG.add(jaw);
    var gog = mk(GEO.goggles, MATS.goggles, false); gog.position.set(0, 0.165, 0.088); headG.add(gog);

    // Variation: FAST helmet (78%) vs tactical patrol cap (22%)
    var useCap = r4 > 0.78;
    if (useCap) {
      var cr = mk(GEO.capCrown, mHelm, false); cr.position.y = 0.21; headG.add(cr);
      var br = mk(GEO.capBrim, mHelm, false); br.position.set(0, 0.19, 0.095); headG.add(br);
      parts.helmet = cr;
    } else {
      var hm = mk(GEO.helmet, mHelm, true); hm.position.y = 0.16; headG.add(hm);
      var nv = mk(GEO.nvgMount, MATS.gunMetal, false); nv.position.set(0, 0.22, 0.125); headG.add(nv);
      var rim = mk(GEO.helmRim, mWeb, false); rim.position.y = 0.162; headG.add(rim);
      var railL = mk(GEO.helmRail, MATS.gunMetal, false); railL.position.set(-0.124, 0.175, 0.01); headG.add(railL);
      var railR = mk(GEO.helmRail, MATS.gunMetal, false); railR.position.set( 0.124, 0.175, 0.01); headG.add(railR);
      var cs = mk(GEO.chinStrap, MATS.boot, false); cs.position.set(0, 0.072, 0.03); headG.add(cs);
      parts.helmet = hm;
    }
    torso.add(headG);
    parts.head = headG;

    // Arms (shoulder socket -> upper arm -> elbow -> forearm + gloved hand)
    function makeArm(xOff) {
      var upper = new THREE.Group();
      upper.position.set(xOff, 0.48, 0);
      upper.add(mk(GEO.shoulder, mBdu, false));
      upper.add(mk(GEO.upperArm, mBdu, false));
      var lower = new THREE.Group();
      lower.position.y = -0.28;
      lower.add(mk(GEO.forearm, mBdu, false));
      lower.add(mk(GEO.hand, MATS.glove, false));
      upper.add(lower);
      return { upper: upper, lower: lower };
    }
    var L_arm = makeArm(-0.235), R_arm = makeArm(0.235);
    torso.add(L_arm.upper, R_arm.upper);
    parts.L_upperArm = L_arm.upper; parts.R_upperArm = R_arm.upper;
    parts.L_lowerArm = L_arm.lower; parts.R_lowerArm = R_arm.lower;

    // Detailed Tactical Assault Rifle attached to right hand
    var rifle = new THREE.Group();
    rifle.add(mk(GEO.rifleBody, MATS.gunMetal, false));
    var rBar = mk(GEO.rifleBar, MATS.gunMetal, false); rBar.position.set(0, 0.012, 0.34); rifle.add(rBar);
    var rStk = mk(GEO.rifleStk, mVest, false); rStk.position.set(0, -0.012, -0.28); rifle.add(rStk);
    var rMag = mk(GEO.rifleMag, MATS.boot, false); rMag.position.set(0, -0.10, 0.05); rMag.rotation.x = 0.22; rifle.add(rMag);
    var rOpt = mk(GEO.rifleOpt, MATS.boot, false); rOpt.position.set(0, 0.068, 0.02); rifle.add(rOpt);
    rifle.position.set(-0.02, -0.24, 0.14);
    rifle.userData.baseZ = 0.14;
    R_arm.lower.add(rifle);
    parts.weapon = rifle;

    // Per-unit height & build variation (realistic 1.72 m .. 1.94 m)
    var hScale = 0.94 + r1 * 0.13;
    var wScale = 0.95 + r3 * 0.11;
    root.scale.set(wScale, hScale, wScale);
    var lodGroups = {
      core: [hips, torso, headG, L_leg.upper, R_leg.upper, L_arm.upper, R_arm.upper],
      silhouette: [hips, torso, headG],
      major: [],
      detail: parts.backpack ? [parts.backpack] : [],
      limbs: []
    };
    if (LB.lod && LB.lod.registerLodGroups) LB.lod.registerLodGroups(root, lodGroups);
    root.userData = Object.assign(root.userData || {}, {
      type: 0,
      side: side,
      phase: r1 * Math.PI * 2,
      shot: r2 * 3,
      animState: 'IDLE',
      parts: parts,
      shadowCasters: casters,
      lodGroups: (root.userData && root.userData.lodGroups) || lodGroups,
      speed: 0,
      facing: side < 0 ? Math.PI / 2 : -Math.PI / 2,
      weaponRef: rifle,
      muzzleOffset: new THREE.Vector3(side * 0.16, 1.32, 0.52),
      weapon: rifle,
      rootBob: 0
    });
    root.userData.npc2 = {
      id: id, stridePhase: r1 * Math.PI * 2, fidgetAt: 2 + r2 * 5,
      crouch: 0, lookYaw: 0, gestureUntil: 0, isOfficerCap: useCap,
      lastX: 0, lastZ: 0, hasPos: false
    };
    stats.created++;
    return root;
  }

  // Foot-speed-matched realistic procedural animation + crouch/aim/recoil/reload/hit/head-look/officer-wave
  function tickSoldier(unit, dt, now, ctx) {
    if (!animOn) return false;
    var ud = unit.userData;
    var p = ud.parts;
    var n2 = ud.npc2;
    if (!p || !n2) return false;

    // Offscreen / far distance animation culling to keep 500-1400 unit battles at 60 fps
    var cam = ctx && ctx.camera ? ctx.camera : (LB.engine && LB.engine.camera);
    if (cam) {
      var dSq = unit.position.distanceToSquared(cam.position);
      if (dSq > 68 * 68) { stats.animCulled++; return true; }
    }
    stats.animTicked++;

    var state = ud.animState || 'IDLE';
    var side = ud.side || -1;
    var speed = ud.speed || 0;

    // Measure actual world displacement so feet NEVER slide!
    if (n2.hasPos && dt > 0.0001) {
      var dx = unit.position.x - n2.lastX, dz = unit.position.z - n2.lastZ;
      var dist = Math.hypot(dx, dz);
      var worldSp = Math.min(dist / dt, 7.5);
      if (worldSp > 0.05) speed = Math.max(speed * 0.4, worldSp);
      if (dist > 0.0005) {
        var strideLen = state === 'RUN' ? 1.55 : 1.05;
        n2.stridePhase += (dist / strideLen) * Math.PI * 2;
      }
    }
    n2.lastX = unit.position.x; n2.lastZ = unit.position.z; n2.hasPos = true;

    // Face movement or enemy frontline
    var wantYaw = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    if (ud.vx || ud.vz) {
      var sp2 = Math.hypot(ud.vx || 0, ud.vz || 0);
      if (sp2 > 0.25) wantYaw = Math.atan2(ud.vx || 0, ud.vz || 0);
    }
    unit.rotation.y = dampAngle(unit.rotation.y, wantYaw, dt, 7.5);

    // Determine tactical crouch (suppressed or aiming while stationary)
    var suppressed = !!(ud.suppressed || (ud.hitUntil && now < ud.hitUntil + 1.2));
    var wantCrouch = (suppressed || (state === 'AIM' && speed < 0.25 && (n2.id % 3 === 0))) ? 1 : 0;
    n2.crouch = lerp(n2.crouch, wantCrouch, clamp(dt * 6, 0, 1));

    var baseHipY = p.hips.userData.baseY || 0.92;
    var ph = n2.stridePhase;
    var moving = speed > 0.22;
    var running = state === 'RUN' || speed > 2.3;
    var amp = moving ? (running ? 0.72 : 0.46) : 0;

    // Legs & knees (realistic gait with knee flexion on swing phase)
    var lSw = Math.sin(ph) * amp;
    var rSw = Math.sin(ph + Math.PI) * amp;
    var lKnee = moving ? Math.max(0, -Math.cos(ph)) * (running ? 0.95 : 0.58) : 0;
    var rKnee = moving ? Math.max(0, -Math.cos(ph + Math.PI)) * (running ? 0.95 : 0.58) : 0;

    // Blend in crouch bend
    var cr = n2.crouch;
    p.L_upperLeg.rotation.x = lerp(lSw, -0.82, cr);
    p.R_upperLeg.rotation.x = lerp(rSw, -0.58, cr);
    p.L_lowerLeg.rotation.x = lerp(lKnee, 1.15, cr);
    p.R_lowerLeg.rotation.x = lerp(rKnee, 0.95, cr);

    // Hip vertical bob, lateral weight shift, and pelvis twist
    var bob = moving ? Math.abs(Math.sin(ph)) * (running ? 0.065 : 0.036) : Math.sin(now * 2.1 + n2.id) * 0.008;
    p.hips.position.y = baseHipY - cr * 0.28 + bob;
    p.hips.position.x = moving ? Math.sin(ph) * 0.025 : 0;
    p.hips.rotation.y = moving ? Math.sin(ph) * 0.14 : 0;
    p.hips.rotation.z = moving ? -Math.sin(ph) * 0.045 : 0;

    // Torso lean, breathing, recoil, hit stagger
    var recoil = ud.recoil || 0;
    if (recoil > 0) ud.recoil = Math.max(0, recoil - dt * 6.5);
    var torsoPitch = (moving ? (running ? 0.18 : 0.08) : 0.02) + cr * 0.24;
    var torsoYaw = moving ? -Math.sin(ph) * 0.12 : 0;
    var torsoRoll = 0;

    if (state === 'AIM' || state === 'FIRE') {
      torsoYaw = -0.32;
      torsoPitch = 0.10 + cr * 0.18 - recoil * 0.14;
    } else if (state === 'HIT') {
      torsoPitch = -0.26;
      torsoRoll = Math.sin(now * 28 + n2.id) * 0.18;
    }
    p.torso.rotation.x = lerp(p.torso.rotation.x, torsoPitch, clamp(dt * 10, 0, 1));
    p.torso.rotation.y = lerp(p.torso.rotation.y, torsoYaw, clamp(dt * 10, 0, 1));
    p.torso.rotation.z = lerp(p.torso.rotation.z, torsoRoll, clamp(dt * 10, 0, 1));

    // Head look-around fidgets & threat tracking
    if (now > n2.fidgetAt && !moving && state === 'IDLE') {
      n2.lookYaw = (hash(Math.floor(now) + n2.id) - 0.5) * 0.85;
      n2.fidgetAt = now + 2.5 + hash(n2.id + now) * 4.0;
    } else if (state === 'AIM' || state === 'FIRE') {
      n2.lookYaw = 0.26; // align cheek weld with rifle
    } else if (moving) {
      n2.lookYaw = 0;
    }
    p.head.rotation.y = lerp(p.head.rotation.y, n2.lookYaw, clamp(dt * 5.5, 0, 1));
    p.head.rotation.x = lerp(p.head.rotation.x, state === 'HIT' ? -0.32 : (state === 'FIRE' ? -recoil * 0.12 : 0), clamp(dt * 10, 0, 1));

    // Arms & Rifle poses (AIM/FIRE shouldered, RELOAD mag swap, Officer wave, or walk/run rifle carry)
    var officerWave = !!(ud.isOfficer || n2.isOfficerCap) && !moving && state === 'IDLE' && (Math.sin(now * 0.55 + n2.id) > 0.82);
    if (state === 'FIRE' || state === 'AIM') {
      p.R_upperArm.rotation.set(-1.32 - recoil * 0.22, -0.18, 0.08);
      p.R_lowerArm.rotation.set(-0.35 + recoil * 0.15, 0, 0);
      p.L_upperArm.rotation.set(-1.18, 0.45, -0.12);
      p.L_lowerArm.rotation.set(-0.55, 0, 0);
    } else if (state === 'RELOAD') {
      var rel = Math.sin(now * 7.5 + n2.id);
      p.R_upperArm.rotation.set(-0.85, -0.25, 0.12);
      p.R_lowerArm.rotation.set(-0.65, 0, 0);
      p.L_upperArm.rotation.set(-0.75 + rel * 0.35, 0.48, -0.15);
      p.L_lowerArm.rotation.set(-0.95 + rel * 0.30, 0, 0);
    } else if (officerWave) {
      // Officer points & waves squad forward!
      p.L_upperArm.rotation.set(-2.25 + Math.sin(now * 6.0) * 0.28, 0.15, -0.25);
      p.L_lowerArm.rotation.set(-0.35, 0, 0);
      p.R_upperArm.rotation.set(-0.55, -0.15, 0.05);
      p.R_lowerArm.rotation.set(-0.55, 0, 0);
    } else if (moving) {
      // Tactical low-ready rifle carry with natural counter-swing
      p.R_upperArm.rotation.set(-0.68 + rSw * 0.25, -0.20, 0.06);
      p.R_lowerArm.rotation.set(-0.62, 0, 0);
      p.L_upperArm.rotation.set(-0.55 + lSw * 0.35, 0.36, -0.10);
      p.L_lowerArm.rotation.set(-0.72, 0, 0);
    } else {
      var br = Math.sin(now * 1.9 + n2.id) * 0.04;
      p.R_upperArm.rotation.set(-0.58 + br, -0.18, 0.05);
      p.R_lowerArm.rotation.set(-0.65, 0, 0);
      p.L_upperArm.rotation.set(-0.52 - br, 0.34, -0.08);
      p.L_lowerArm.rotation.set(-0.68, 0, 0);
    }

    if (p.weapon) {
      p.weapon.position.z = (p.weapon.userData.baseZ || 0.14) - recoil * 0.075;
    }
    return true;
  }

  function beginFrame() {
    framePromoted = 0;
    stats.animTicked = 0;
    stats.animCulled = 0;
    var t = 'HIGH';
    try { t = LB.quality.getEffectiveName(); } catch (_) {}
    stats.budget = budgetCaps[t] || 96;
  }

  function shouldPromote(u, cam) {
    if (!bodyOn || !u || !u.userData || !u.userData.npc2 || !cam) return false;
    var t = 'HIGH';
    try { t = LB.quality.getEffectiveName(); } catch (_) {}
    var cap = budgetCaps[t] || 96;
    var rad = promoteRadius[t] || 46;
    var wasPromoted = promotedSet.has(u);
    var dist = u.position.distanceTo(cam.position);
    // 4 m hysteresis so rigs never pop back and forth
    var want = wasPromoted ? (dist < rad + 4) : (dist < rad);
    if (want && framePromoted < cap) {
      framePromoted++;
      promotedSet.add(u);
      stats.promoted = framePromoted;
      return true;
    }
    if (wasPromoted) promotedSet.delete(u);
    return false;
  }

  LB.npc2 = {
    version: 'v12.0.88',
    isEnabled: function () { return masterOn; },
    isBodyOn: function () { return bodyOn; },
    isAnimOn: function () { return animOn; },
    createSoldier: createSoldier,
    tickSoldier: tickSoldier,
    beginFrame: beginFrame,
    shouldPromote: shouldPromote,
    getState: function () { return Object.assign({}, stats); }
  };
})(window);
