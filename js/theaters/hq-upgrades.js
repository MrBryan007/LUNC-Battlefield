/* LUNC Battlefield v12.0.80 — v12.1 "War Systems": HQ upgrades (RTS base building). Game/sim layer.
 * Each side's HQ gets three upgrade tracks, three levels each, paid from the war economy (js/theaters/economy.js) and
 * built one at a time (12 / 18 / 24 s, scaffold rising on the spot behind the HQ compound):
 *  · Barracks  — extra barracks huts; squad replacements (js/theaters/squads.js) and HQ barracks infantry
 *                (js/theaters/base-invasion.js) arrive 15 / 28 / 40 % sooner.
 *  · Radar mast — a lattice mast that grows with a turning dish; HQ / airbase radar vision in fog of war +15 % per level.
 *  · Fuel depot — fuel tanks and a pump shed; war-economy income +10 % per level (ESTIMATED · SIMULATED like the rest).
 * The enemy AI upgrades its HQ too. Never alters price, the market-driven armies or the frontline. ?hqup=0 turns it off
 * (also off with ?economy=0 or ?theaters=0). */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {}, doc = global.document;
  var qs = new URLSearchParams(global.location.search);
  var enabled = qs.get('hqup') !== '0' && qs.get('economy') !== '0' && qs.get('theaters') !== '0';
  var MAXL = 3;
  var TRACKS = {
    barracks: { label: 'Barracks', tip: 'Replacements 15 / 28 / 40 % sooner', cost: function (L) { return { fuel: 4 + 2 * L, ammo: 3 + 2 * L }; } },
    radar: { label: 'Radar mast', tip: 'HQ radar vision +15 % per level', cost: function (L) { return { intel: 3 + 2 * L, fuel: 2 + L }; } },
    depot: { label: 'Fuel depot', tip: 'Economy income +10 % per level', cost: function (L) { return { ammo: 3 + 2 * L, intel: 2 + L }; } }
  };
  var ORDER = ['barracks', 'radar', 'depot'], RESPAWN = [1, 0.85, 0.72, 0.6];
  var lv = { '-1': { barracks: 0, radar: 0, depot: 0 }, '1': { barracks: 0, radar: 0, depot: 0 } };
  var busy = { '-1': null, '1': null };   // { id, t, dur }
  var THREE, root, ready = false, last = 0, uiT = 0, aiT = 35, el = {}, mat = {}, yards = {}, dishes = [];
  var stats = { built: 0, aiBuilt: 0, meshes: 0, last: '' };
  function E() { return LB.engine; }
  function ECO() { return LB.economy; }
  function playerSide() { try { return LB.commander.getState().profile.side === 'bull' ? -1 : 1; } catch (_) { return -1; } }
  function sideName(s) { return s < 0 ? 'BULL' : 'BEAR'; }
  function low() { try { return LB.quality.getEffectiveName() === 'LOW' || E().mobile; } catch (_) { return false; } }
  function hqX() { try { var c = LB.config; return (c && c.layout && c.layout.hqX) || 96; } catch (_) { return 96; } }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function radio(side, text) { if (LB.ai && LB.ai.send) try { LB.ai.send({ side: side, type: 'tech', text: text }); } catch (_) {} }
  function level(side, id) { return ((lv[String(side)] || {})[id]) || 0; }
  function dur(L) { return 6 + 6 * L; }
  function costOf(side, id) { return TRACKS[id].cost(level(side, id) + 1); }
  function affordable(side, id) { var st = ECO() ? ECO().getStock(side) : {}, c = costOf(side, id); for (var r in c) if ((st[r] || 0) < c[r]) return false; return true; }
  function status(side, id) { var k = String(side); return level(side, id) >= MAXL ? 'max' : busy[k] && busy[k].id === id ? 'busy' : busy[k] ? 'wait' : affordable(side, id) ? 'ready' : 'poor'; }

  // ------------------------------------------------------------ 3D
  function M(key, color, rough, metal, extra) {
    if (mat[key]) return mat[key];
    var o = Object.assign({ color: new THREE.Color(color).convertSRGBToLinear(), roughness: rough, metalness: metal || 0 }, extra || {});
    return (mat[key] = new THREE.MeshStandardMaterial(o));
  }
  function mesh(geo, m, x, y, z, parent) { var o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = !low(); o.receiveShadow = true; parent.add(o); stats.meshes++; return o; }
  function spot(side, id) {
    var bx = side * hqX(), back = side;   // rear = away from the front
    if (id === 'barracks') return { x: bx + back * 27, z: 11 };
    if (id === 'radar') return { x: bx + back * 27, z: -11 };
    return { x: bx + back * 34, z: 0 };
  }
  function yard(side, id) {
    var key = side + ':' + id; if (yards[key]) return yards[key];
    var p = spot(side, id), g = new THREE.Group(); g.position.set(p.x, H(p.x, p.z), p.z); g.name = 'hqup-' + key; root.add(g);
    var pad = mesh(new THREE.BoxGeometry(id === 'depot' ? 10 : 9, 0.12, id === 'barracks' ? 12 : 8), M('pad', 0x6e6a60, 0.97), 0, 0.06, 0, g); pad.castShadow = false;
    var sc = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M('scaf', 0xd7b56d, 0.6, 0.3, { wireframe: true, transparent: true, opacity: 0.85 }));
    sc.visible = false; g.add(sc);
    return (yards[key] = { g: g, side: side, id: id, parts: [], scaf: sc });
  }
  function addLevel(side, id, L) {
    var Y = yard(side, id), g = Y.g, fc = side < 0 ? 0x2f8f5f : 0xb8443c, part = new THREE.Group(); g.add(part); Y.parts.push(part);
    if (id === 'barracks') {
      var z = -4 + (L - 1) * 4;
      mesh(new THREE.BoxGeometry(5, 2.2, 3.2), M('hut', 0x4f4a3e, 0.9), 0, 1.1, z, part);
      mesh(new THREE.BoxGeometry(5.4, 0.22, 3.6), M('roof' + side, fc, 0.75, 0.15), 0, 2.32, z, part);
      mesh(new THREE.BoxGeometry(0.12, 1.5, 1.0), M('door', 0x2a2824, 0.9), -side * 2.56, 0.75, z, part);
      if (!low()) for (var s = -1; s <= 1; s += 2) mesh(new THREE.BoxGeometry(1.2, 0.45, 0.5), M('bag', 0x8a7d5c, 1), -side * 3.1, 0.23, z + s * 1.0, part);
    } else if (id === 'radar') {
      var h0 = 3 * (L - 1), hgt = 3;
      for (var c = 0; c < 4; c++) { var a = c * Math.PI / 2 + Math.PI / 4; mesh(new THREE.CylinderGeometry(0.07, 0.09, hgt, 5), M('steel', 0x8d9296, 0.45, 0.7), Math.cos(a) * 0.9, h0 + hgt / 2, Math.sin(a) * 0.9, part); }
      if (!low()) { var br = mesh(new THREE.BoxGeometry(1.8, 0.06, 0.06), M('steel', 0x8d9296, 0.45, 0.7), 0, h0 + hgt - 0.2, 0.64, part); br.castShadow = false; var br2 = mesh(new THREE.BoxGeometry(0.06, 0.06, 1.8), M('steel', 0x8d9296, 0.45, 0.7), 0.64, h0 + hgt - 0.2, 0, part); br2.castShadow = false; }
      Y.parts.forEach(function (p) { if (p.userData.dish) { p.remove(p.userData.dish); dishes = dishes.filter(function (d) { return d !== p.userData.dish; }); p.userData.dish = null; } });
      var head = new THREE.Group(); head.position.y = h0 + hgt + 0.15; part.add(head); part.userData.dish = head; dishes.push(head);
      mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.3, 8), M('steel', 0x8d9296, 0.45, 0.7), 0, 0, 0, head);
      var dish = mesh(new THREE.SphereGeometry(1.1 + 0.25 * L, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3), M('dish', 0xd9dcd6, 0.5, 0.35, { side: THREE.DoubleSide }), 0, 0.9, 0.35, head);
      dish.rotation.x = -Math.PI / 2 + 0.35;
      mesh(new THREE.SphereGeometry(0.12, 8, 6), M('lamp' + side, fc, 0.4, 0.1, { emissive: new THREE.Color(fc), emissiveIntensity: 0.8 }), 0, 0.5, 0, head);
    } else {
      var tz = -3 + (L - 1) * 3;
      mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.6, low() ? 10 : 16), M('tank', 0xb9b6a6, 0.55, 0.45), 1.2, 1.4, tz, part);
      mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.18, low() ? 10 : 16), M('band' + side, fc, 0.6, 0.2), 1.2, 2.0, tz, part);
      for (var q = -1; q <= 1; q += 2) mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), M('steel', 0x8d9296, 0.45, 0.7), 1.2 + q * 0.7, 0.25, tz, part);
      if (L === 1) { mesh(new THREE.BoxGeometry(2, 1.8, 2.2), M('hut', 0x4f4a3e, 0.9), -2.6, 0.9, 0, part); mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), M('steel', 0x8d9296, 0.45, 0.7), -1.4, 1.2, 0, part).rotation.z = Math.PI / 2; }
    }
  }
  function scaffold(side, id, frac) {
    var Y = yard(side, id), sc = Y.scaf, L = level(side, id) + 1;
    if (frac == null) { sc.visible = false; return; }
    var w = id === 'radar' ? 2.4 : id === 'depot' ? 2.8 : 5.6, d = id === 'radar' ? 2.4 : id === 'depot' ? 2.8 : 3.6;
    var full = id === 'radar' ? 3 * L + 1 : id === 'depot' ? 2.8 : 2.6, h = Math.max(0.2, full * frac);
    var cx = id === 'depot' ? 1.2 : 0, cz = id === 'barracks' ? -4 + (L - 1) * 4 : id === 'depot' ? -3 + (L - 1) * 3 : 0;
    sc.visible = true; sc.scale.set(w, h, d); sc.position.set(cx, h / 2, cz);
  }

  // ------------------------------------------------------------ logic
  function upgrade(id, side) {
    side = side == null ? playerSide() : side; var k = String(side), me = side === playerSide();
    if (!ready || !TRACKS[id] || status(side, id) !== 'ready' || !ECO().pay(side, costOf(side, id))) { if (me && LB.sfx && LB.sfx.ui) try { LB.sfx.ui('deny'); } catch (_) {} return false; }
    var L = level(side, id) + 1; busy[k] = { id: id, t: 0, dur: dur(L) };
    if (me && LB.sfx && LB.sfx.ui) try { LB.sfx.ui('arm'); } catch (_) {}
    radio(side, sideName(side) + ' HQ: "Engineers building ' + TRACKS[id].label + ' level ' + L + '." (SIMULATED · game FX)');
    renderUi(); return true;
  }
  function complete(side) {
    var k = String(side), id = busy[k].id, L = level(side, id) + 1; lv[k][id] = L; busy[k] = null;
    try { scaffold(side, id, null); addLevel(side, id, L); } catch (err) { console.warn('[hq-upgrades] mesh', err); }
    if (side === playerSide()) stats.built++; else stats.aiBuilt++;
    stats.last = sideName(side) + ' · ' + TRACKS[id].label + ' L' + L;
    if (LB.voice && LB.voice.event) try { LB.voice.event('tech', side, TRACKS[id].label + ' level ' + L); } catch (_) {}
    radio(side, sideName(side) + ' HQ: "' + TRACKS[id].label + ' level ' + L + ' complete." ' + TRACKS[id].tip + ' (SIMULATED · game FX)');
    if (side === playerSide() && LB.sfx && LB.sfx.ui) try { LB.sfx.ui('arm'); } catch (_) {}
    renderUi();
  }
  function step(dt) {
    [-1, 1].forEach(function (s) { var b = busy[String(s)]; if (b) { b.t += dt; try { scaffold(s, b.id, Math.min(1, b.t / b.dur)); } catch (_) {} if (b.t >= b.dur) complete(s); } });
    for (var i = 0; i < dishes.length; i++) dishes[i].rotation.y += dt * 0.9;
    var me = playerSide(), en = -me;
    aiT -= dt; if (aiT <= 0) { aiT = 30 + Math.random() * 20; if (!busy[String(en)]) { var opts = ORDER.filter(function (id) { return status(en, id) === 'ready'; }).sort(function (a, b) { return level(en, a) - level(en, b); }); if (opts.length) upgrade(opts[0], en); } }
    uiT -= dt; if (uiT <= 0) { uiT = 0.5; renderUi(); }
  }

  // ------------------------------------------------------------ UI
  function buildUi() {
    var p = doc.createElement('div'); p.id = 'hqUpPanel'; p.className = 'supply-panel tech-panel hqup-panel';
    p.innerHTML = '<div class="th-title">WAR SYSTEMS · HQ UPGRADES <span class="qual sim">SIMULATED</span></div><div class="tech-tree">' +
      ORDER.map(function (id) { var t = TRACKS[id];
        return '<button type="button" class="tech-node hqup-node" data-hqup="' + id + '" title="' + t.tip + '"><b>' + t.label + ' <span class="hqup-lv"></span></b><small>' + t.tip + '</small><em class="hqup-cost"></em><i class="tech-bar"><span></span></i></button>'; }).join('') +
      '</div><div class="th-note" id="hqUpEnemy"></div>';
    el.p = p; el.enemy = p.querySelector('#hqUpEnemy');
    p.addEventListener('click', function (ev) { var b = ev.target.closest('button[data-hqup]'); if (b) upgrade(b.getAttribute('data-hqup')); });
    placeUi();
  }
  function placeUi() {
    var anchor = doc.getElementById('techPanel') || doc.getElementById('economyPanel'), p = el.p;
    if (anchor && anchor.parentNode && p.previousSibling !== anchor) { anchor.parentNode.insertBefore(p, anchor.nextSibling); p.classList.toggle('floating', anchor.classList.contains('floating')); }
    else if (!p.parentNode) doc.body.appendChild(p);
    if (anchor) p.hidden = anchor.hidden;
  }
  function renderUi() {
    if (!el.p) return; placeUi();
    var me = playerSide(), k = String(me);
    ORDER.forEach(function (id) {
      var b = el.p.querySelector('[data-hqup="' + id + '"]'), st = status(me, id), L = level(me, id); if (!b) return;
      b.setAttribute('data-st', st === 'max' ? 'done' : st); b.disabled = st !== 'ready';
      b.querySelector('.hqup-lv').textContent = 'L' + L + '/' + MAXL;
      var c = costOf(me, id); b.querySelector('.hqup-cost').textContent = st === 'max' ? 'max level' : 'L' + (L + 1) + ': ' + Object.keys(c).map(function (r) { return c[r] + ' ' + r; }).join(' + ') + ' · ' + dur(L + 1) + ' s';
      var bar = b.querySelector('.tech-bar span'); bar.style.width = (st === 'max' ? 100 : st === 'busy' ? Math.round(busy[k].t / busy[k].dur * 100) : Math.round(L / MAXL * 100)) + '%';
    });
    var en = String(-me), tot = ORDER.reduce(function (a, id) { return a + lv[en][id]; }, 0), b2 = busy[en];
    el.enemy.textContent = 'Enemy HQ: ' + tot + '/9 upgrade levels' + (b2 ? ' · building ' + TRACKS[b2.id].label : '') + '. A game layer: never changes price, armies or the front.';
  }

  function update() {
    if (!enabled) return;
    var eco = ECO(); if (!eco || !eco.isEnabled()) return;
    var e = E(); if (!e || !e.THREE || !e.scene) return;
    if (!ready) { try { THREE = e.THREE; root = new THREE.Group(); root.name = 'v12080-hq-upgrades'; e.scene.add(root); buildUi(); ready = true; } catch (err) { enabled = false; console.warn('[hq-upgrades] disabled', err); return; } }
    var now = performance.now(), dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
    if (e.isPaused() || (LB.cutscene && LB.cutscene.isActive && LB.cutscene.isActive())) return;
    step(dt);
  }
  function on() { return enabled && ready; }
  LB.hqUpgrades = {
    isEnabled: on, update: update, upgrade: upgrade, level: level,
    status: function (id, s) { return status(s == null ? playerSide() : s, id); },
    respawnMult: function (side) { return on() ? RESPAWN[level(side, 'barracks')] : 1; },
    radarMult: function (side) { return on() ? 1 + 0.15 * level(side, 'radar') : 1; },
    incomeMult: function (side) { return on() ? 1 + 0.1 * level(side, 'depot') : 1; },
    getState: function () { return { levels: JSON.parse(JSON.stringify(lv)), busy: JSON.parse(JSON.stringify(busy)), stats: Object.assign({}, stats), meshes: root ? root.children.length : 0 }; },
    TRACKS: TRACKS, _step: function (sec) { if (!ready) return; for (var t = 0; t < sec; t += 0.1) step(0.1); }
  };
})(window);
