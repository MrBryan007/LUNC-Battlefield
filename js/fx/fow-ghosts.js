/* LUNC Battlefield v12.0.82 — LAST KNOWN: in-world fog-of-war contact markers (v12.1 War Systems, game/view layer).
 * Reads LB.fow.ghosts() (contact memory in js/theaters/fow.js) and draws a pooled marker at each last-known enemy
 * position: a dashed ground ring with a heading tick (direction it was moving when you lost it) and a floating
 * "LAST KNOWN" glyph card for the kind (SHIP / JET / SUB / FORT / COLUMN / SQUAD). Markers fade with age and go when
 * the contact is re-sighted, destroyed or ages out. One pool built once (24 sprites + 24 rings, MeshBasic / Sprite,
 * no lights → nothing recompiles); per-tier cap LOW / phone 8 · MEDIUM 16 · HIGH / ULTRA 24, newest first.
 * Hidden in Spectator full vision, cutscenes and Hide UI clean view. Never touches the market armies, frontline or
 * data-truth labels (those are always shown). ?ghosts=0 (or ?fow=0 / ?theaters=0) → off. */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {}, doc = global.document;
  var qs = new URLSearchParams(global.location.search);
  var enabled = qs.get('ghosts') !== '0' && qs.get('fow') !== '0' && qs.get('theaters') !== '0';
  var POOL = 24, CAPS = { LOW: 8, MEDIUM: 16, HIGH: 24, ULTRA: 24 };
  var KIND = { ship: { t: 'SHIP', r: 11, y: 7, s: 7 }, jet: { t: 'JET', r: 7, y: 16, s: 6 }, sub: { t: 'SUB', r: 9, y: 6, s: 6 }, fort: { t: 'FORT', r: 6, y: 7, s: 5.5 }, column: { t: 'COLUMN', r: 8, y: 6, s: 6 }, squad: { t: 'SQUAD', r: 5, y: 4.5, s: 4.6 } };
  var ready = false, root, slots = [], cardTex = {}, ringTick, ringPlain, THREE, st = { shown: 0, cap: 0, ghosts: 0, tier: '' };
  function E() { return LB.engine; }
  function H(x, z) { try { return Math.max(0, (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0); } catch (_) { return 0; } }
  function tierName() { try { var t = LB.quality.getEffectiveName(); if (E().mobile) t = 'LOW'; return CAPS[t] ? t : 'HIGH'; } catch (_) { return 'HIGH'; } }
  function canvas(w, h) { var c = doc.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c) { var t = new THREE.CanvasTexture(c); if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; t.anisotropy = 1; return t; }
  function makeCard(label) {
    var c = canvas(128, 64), g = c.getContext('2d');
    g.fillStyle = 'rgba(10,12,16,0.72)'; g.strokeStyle = 'rgba(255,120,104,0.95)'; g.lineWidth = 3; g.setLineDash([7, 5]);
    g.beginPath(); g.rect(4, 4, 120, 56); g.fill(); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffb0a4'; g.font = 'bold 13px Rajdhani, Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('LAST KNOWN', 64, 23);
    g.fillStyle = '#ffffff'; g.font = 'bold 22px Rajdhani, Inter, Arial, sans-serif'; g.fillText(label, 64, 49);
    return tex(c);
  }
  function makeRing(tick) {
    var c = canvas(128, 128), g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,128,110,1)'; g.lineWidth = 6; g.setLineDash([12, 10]);
    g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,128,110,0.9)'; g.beginPath(); g.arc(64, 64, 5, 0, Math.PI * 2); g.fill();
    if (tick) { g.beginPath(); g.moveTo(124, 64); g.lineTo(100, 52); g.lineTo(100, 76); g.closePath(); g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,128,110,0.8)'; g.beginPath(); g.moveTo(70, 64); g.lineTo(100, 64); g.stroke(); }
    return tex(c);
  }
  function build() {
    THREE = E().THREE;
    root = new THREE.Group(); root.name = 'v12082-fow-ghosts'; root.visible = false;
    for (var k in KIND) cardTex[k] = makeCard(KIND[k].t);
    ringTick = makeRing(true); ringPlain = makeRing(false);
    var geo = new THREE.PlaneGeometry(1, 1);
    for (var i = 0; i < POOL; i++) {
      var sm = new THREE.SpriteMaterial({ map: cardTex.ship, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, fog: false });
      var sp = new THREE.Sprite(sm); sp.scale.set(7, 3.5, 1); sp.renderOrder = 6; sp.visible = false;
      var rm = new THREE.MeshBasicMaterial({ map: ringPlain, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
      var ring = new THREE.Mesh(geo, rm); ring.rotation.order = 'YXZ'; ring.rotation.x = -Math.PI / 2; ring.renderOrder = 5; ring.visible = false;
      root.add(sp); root.add(ring); slots.push({ sp: sp, ring: ring, id: null });
    }
    E().scene.add(root);
  }
  function hideFrom(n) { for (var i = n; i < slots.length; i++) { slots[i].sp.visible = false; slots[i].ring.visible = false; slots[i].id = null; } }
  function update() {
    if (!enabled) return;
    var e = E(); if (!e || !e.THREE || !e.scene || !LB.fow || !LB.fow.isEnabled || !LB.fow.isEnabled()) return;
    if (!ready) { try { build(); ready = true; } catch (err) { enabled = false; console.warn('[fow-ghosts] disabled', err); return; } }
    var on = LB.fow.isActive() && !doc.body.hasAttribute('data-cutscene') && doc.body.getAttribute('data-ui') !== 'clean';
    root.visible = on; if (!on) { st.shown = 0; return; }
    var gh = LB.fow.ghosts(); st.ghosts = gh.length; st.tier = tierName(); st.cap = CAPS[st.tier];
    gh.sort(function (a, b) { return a.age - b.age; });   // newest losses first
    var n = Math.min(gh.length, st.cap), now = performance.now();
    for (var i = 0; i < n; i++) {
      var G = gh[i], S = slots[i], K = KIND[G.k] || KIND.squad, y = H(G.x, G.z), a = Math.max(0.12, G.a);
      var pulse = 0.85 + 0.15 * Math.sin(now / 420 + i);
      if (S.id !== G.id) { S.id = G.id; S.sp.material.map = cardTex[G.k] || cardTex.squad; S.ring.material.map = G.hd == null ? ringPlain : ringTick; }
      S.sp.scale.set(K.s, K.s / 2, 1); S.sp.position.set(G.x, y + K.y, G.z); S.sp.material.opacity = 0.9 * a * pulse; S.sp.visible = true;
      var sc = K.r * 2 * (1 + (1 - G.a) * 0.25); S.ring.scale.set(sc, sc, 1);
      S.ring.position.set(G.x, y + 0.7, G.z); S.ring.rotation.y = G.hd == null ? 0 : G.hd; S.ring.material.opacity = 0.75 * a; S.ring.visible = true;
    }
    hideFrom(n); st.shown = n;
  }
  LB.fowGhosts = {
    isEnabled: function () { return enabled && ready; }, update: update,
    getState: function () { return Object.assign({ enabled: enabled, ready: ready, pool: slots.length, visible: !!(root && root.visible) }, st); }
  };
})(window);
