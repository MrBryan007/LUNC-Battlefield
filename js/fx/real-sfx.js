/* LUNC Battlefield v12.0.92-sfx — REAL SFX: recorded CC0 battlefield sound + 3D positional audio (?realsfx=0 turns it off)
 * - Recorded firearm shots per weapon class (pistol, rifle/AR, LMG, sniper, shotgun, heavy MG, suppressed), tank cannon,
 *   shell impacts, explosions, grenades, rockets, mortars/artillery (launch, incoming whistle, impact), ricochets,
 *   impacts by surface, casings, reloads, near-miss cracks/whiz, distant battle, open-field ambience, radio squelch.
 * - Wraps LUNCBattle.sfx.gunfire / explosion / radio / blip. When a sample is not loaded yet (or ?realsfx=0) the original
 *   synthesized sound plays, so nothing goes silent.
 * - 3D: Web Audio PannerNode (HRTF for headphones, equalpower for speakers / LOW tier), listener follows the camera each frame.
 * - Distance: air-absorption low-pass, delayed arrival (d / 343 m/s), separate distant "boom" layer for far shots.
 * - Variation: round-robin samples, random pitch and gain. Open-field reflections off hills / treelines (generated IR),
 *   short slap-back from nearby bunkers and wrecks. Street echo only on the opt-in ?finrow=1 street.
 * - Voice limit with priority stealing, master compressor + limiter.
 * Audio only: never touches armies, the frontline, market data or labels. */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs = new URLSearchParams(global.location.search);
  var enabled = qs.get('realsfx') !== '0';
  var CITY = qs.get('finrow') === '1';            // Dead Exchange street is opt-in for sound: city echo/ambience only then
  var BASE = 'assets/audio/';
  var SOS = 343;
  var stats = { enabled: enabled, city: CITY, loaded: 0, failed: 0, bytes: 0, played: {}, stolen: 0, dropped: 0, fallback: 0,
    cracks: 0, whistles: 0, distantBooms: 0, hrtf: null, voicesPeak: 0, hooked: false, errors: 0 };
  if (!enabled) { LB.realSfx = { isEnabled: function () { return false; }, getStats: function () { return stats; } }; return; }

  var manifest = null, buffers = {}, loading = {}, rr = {};
  var ctx = null, out = null, limiter = null, comp = null, sfxBus = null, ambBus = null, revSend = null, slapSend = null;
  var voices = [], MAXV = 28;
  var mode = 'headphones';
  try { mode = localStorage.getItem('luncBattle.sfxOutput') || 'headphones'; } catch (_) {}
  if (qs.get('sfxout') === 'speakers' || qs.get('sfxout') === 'headphones') mode = qs.get('sfxout');

  function tier() { try { return LB.quality.getEffectiveName(); } catch (_) { return 'HIGH'; } }
  function cam() { try { return LB.engine.camera; } catch (_) { return null; } }
  function camPos() { var c = cam(); return c ? c.position : { x: 0, y: 20, z: 60 }; }
  function distTo(p) { var c = camPos(); return Math.hypot((p.x || 0) - c.x, (p.y || 0) - c.y, (p.z || 0) - c.z); }
  function count(k) { stats.played[k] = (stats.played[k] || 0) + 1; }

  // ---------------------------------------------------------------- loading (lazy, after the audio context exists)
  function loadManifest() {
    if (manifest) return Promise.resolve(manifest);
    return fetch(BASE + 'manifest.json').then(function (r) { return r.json(); }).then(function (m) { manifest = m; return m; });
  }
  function loadGroup(g) {
    if (!manifest || !manifest[g] || loading[g]) return;
    loading[g] = true;
    manifest[g].forEach(function (f) {
      fetch(BASE + f).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function (ab) { stats.bytes += ab.byteLength; return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
        .then(function (buf) {
          // positional sounds are mono; downmix to save memory and make panning correct
          if (buf.numberOfChannels > 1 && g.indexOf('amb_') !== 0) {
            var m = ctx.createBuffer(1, buf.length, buf.sampleRate), o = m.getChannelData(0);
            for (var c = 0; c < buf.numberOfChannels; c++) { var d = buf.getChannelData(c); for (var i = 0; i < o.length; i++) o[i] += d[i] / buf.numberOfChannels; }
            buf = m;
          }
          buffers[f] = buf; stats.loaded++;
        })
        .catch(function () { stats.failed++; });
    });
  }
  var CORE = ['rifle', 'rifle_mid', 'pistol', 'lmg', 'lmg_burst', 'hmg', 'hmg_burst', 'sniper', 'sniper_mid', 'shotgun', 'cannon', 'explosion',
    'shell_impact', 'distant_boom', 'crack', 'whiz', 'impact_dirt', 'impact_concrete', 'impact_metal', 'ricochet', 'casing'];
  var LATE = ['suppressed', 'grenade', 'rocket', 'mortar_launch', 'whistle', 'impact_glass', 'reload', 'radio', 'tank_engine', 'tank_tracks',
    'amb_wind', 'amb_birds', 'amb_grass', 'amb_fire'];
  function startLoading() {
    loadManifest().then(function () {
      CORE.forEach(loadGroup);
      setTimeout(function () { LATE.forEach(loadGroup); }, 2500);
    }).catch(function () { stats.failed++; });
  }
  function pick(g) {
    var list = manifest && manifest[g]; if (!list) return null;
    var avail = list.filter(function (f) { return buffers[f]; });
    if (!avail.length) return null;
    var i = rr[g] = ((rr[g] == null ? (Math.random() * avail.length) | 0 : rr[g] + 1)) % avail.length;
    // avoid immediate repeats when possible
    if (avail.length > 1 && rr['last_' + g] === avail[i]) i = rr[g] = (i + 1) % avail.length;
    rr['last_' + g] = avail[i];
    return buffers[avail[i]];
  }

  // ---------------------------------------------------------------- graph
  function impulse(kind) {
    // Generated impulse responses. Field: sparse reflections from hills / treelines (70–420 ms), soft diffuse tail.
    // Slap: one short reflection off a nearby bunker / wreck. City (opt-in street): dense early reflections off facades.
    var sr = ctx.sampleRate, len = kind === 'slap' ? 0.25 : kind === 'city' ? 1.6 : 2.6;
    var n = Math.floor(sr * len), buf = ctx.createBuffer(2, n, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      if (kind === 'slap') {
        var t0 = Math.floor(sr * (0.045 + ch * 0.006));
        for (var i = 0; i < sr * 0.03 && t0 + i < n; i++) d[t0 + i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.008)) * 0.9;
      } else if (kind === 'city') {
        for (var k = 0; k < 28; k++) { var t = Math.floor(sr * (0.012 + Math.random() * 0.25)); if (t < n) d[t] += (Math.random() * 2 - 1) * (1 - t / (sr * 0.3)) * 0.8; }
        for (var j = Math.floor(sr * 0.02); j < n; j++) d[j] += (Math.random() * 2 - 1) * Math.exp(-j / (sr * 0.35)) * 0.25;
      } else {
        var taps = [0.075, 0.13, 0.21, 0.29, 0.38, 0.52, 0.7, 0.95, 1.25];
        taps.forEach(function (tt, idx) {
          var t = Math.floor(sr * (tt * (ch ? 1.07 : 1) + Math.random() * 0.015));
          var amp = 0.55 * Math.exp(-idx / 3.2);
          for (var i = 0; i < sr * 0.05 && t + i < n; i++) d[t + i] += (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.012)) * amp;
        });
        for (var j2 = Math.floor(sr * 0.08); j2 < n; j2++) d[j2] += (Math.random() * 2 - 1) * Math.exp(-j2 / (sr * 0.55)) * 0.06;
      }
      // soften: simple low-pass
      var p = 0, a = kind === 'field' ? 0.25 : 0.45;
      for (var q = 0; q < n; q++) { p += a * (d[q] - p); d[q] = p; }
    }
    return buf;
  }
  function setup() {
    if (ctx) return true;
    var a = LB.sfx && LB.sfx.audio ? LB.sfx.audio() : null;
    if (!a || !a.ctx) return false;
    ctx = a.ctx;
    var mobile = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent || '');
    MAXV = mobile ? 16 : 28;
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.12;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(limiter); limiter.connect(a.comp || ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.95; sfxBus.connect(comp);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.8; ambBus.connect(comp);
    var rev = ctx.createConvolver(); rev.buffer = impulse(CITY ? 'city' : 'field');
    var revG = ctx.createGain(); revG.gain.value = CITY ? 0.55 : 0.38;
    var revLp = ctx.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = CITY ? 3500 : 2200;
    revSend = ctx.createGain(); revSend.gain.value = 1;
    revSend.connect(rev); rev.connect(revLp); revLp.connect(revG); revG.connect(comp);
    var slap = ctx.createConvolver(); slap.buffer = impulse('slap');
    var slapG = ctx.createGain(); slapG.gain.value = 0.22;
    slapSend = ctx.createGain(); slapSend.connect(slap); slap.connect(slapG); slapG.connect(comp);
    startLoading();
    makeToggle();
    return true;
  }

  // ---------------------------------------------------------------- voice management
  function alloc(priority, dur) {
    var now = ctx.currentTime;
    voices = voices.filter(function (v) { return v.end > now; });
    if (voices.length >= MAXV) {
      var worst = null;
      voices.forEach(function (v) { if (!worst || v.priority < worst.priority || (v.priority === worst.priority && v.end < worst.end)) worst = v; });
      if (!worst || worst.priority > priority) { stats.dropped++; return false; }
      try { worst.src.stop(); } catch (_) {}
      voices.splice(voices.indexOf(worst), 1); stats.stolen++;
    }
    var v = { priority: priority, end: now + dur, src: null };
    voices.push(v);
    if (voices.length > stats.voicesPeak) stats.voicesPeak = voices.length;
    return v;
  }

  function listener() {
    var c = cam(); if (!c || !ctx) return;
    c.updateMatrixWorld();
    var e = c.matrixWorld.elements, L = ctx.listener, p = c.position;
    var fx = -e[8], fy = -e[9], fz = -e[10], ux = e[4], uy = e[5], uz = e[6];
    var t = ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setValueAtTime(fx, t); L.forwardY.setValueAtTime(fy, t); L.forwardZ.setValueAtTime(fz, t);
      L.upX.setValueAtTime(ux, t); L.upY.setValueAtTime(uy, t); L.upZ.setValueAtTime(uz, t);
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
  }
  function panModel() { return (mode === 'headphones' && tier() !== 'LOW') ? 'HRTF' : 'equalpower'; }

  /** Play a buffer. o: {pos, gain, rate, priority, delay, lp, ref, rolloff, send, slap, bus, loop, flat} */
  function play(buf, o) {
    if (!buf || !ctx) return null;
    o = o || {};
    var dur = buf.duration / (o.rate || 1);
    var v = alloc(o.priority == null ? 2 : o.priority, dur + (o.delay || 0) + 0.1);
    if (!v) return null;
    var t = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource(); src.buffer = buf;
    src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.pitchVar == null ? 0.07 : o.pitchVar));
    if (o.loop) src.loop = true;
    v.src = src;
    var g = ctx.createGain();
    g.gain.value = (o.gain == null ? 1 : o.gain) * (1 + (Math.random() - 0.5) * (o.gainVar == null ? 0.18 : o.gainVar));
    var node = src;
    var d = o.pos ? distTo(o.pos) : 0;
    if (o.lp || o.pos) {
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4;
      var cut = o.lp || 20000;
      if (o.pos) cut = Math.min(cut, 900 + 19000 * Math.exp(-d / 110));   // air absorption
      lp.frequency.value = Math.max(300, cut);
      node.connect(lp); node = lp;
    }
    node.connect(g); node = g;
    var tail = node;
    if (o.pos && !o.flat && ctx.createPanner) {
      var pn = ctx.createPanner();
      pn.panningModel = panModel(); pn.distanceModel = 'inverse';
      pn.refDistance = o.ref || 14; pn.maxDistance = 1500; pn.rolloffFactor = o.rolloff == null ? 0.9 : o.rolloff;
      if (pn.positionX) { pn.positionX.value = o.pos.x || 0; pn.positionY.value = o.pos.y || 0; pn.positionZ.value = o.pos.z || 0; }
      else pn.setPosition(o.pos.x || 0, o.pos.y || 0, o.pos.z || 0);
      if (o.follow) v.panner = { pn: pn, follow: o.follow };
      node.connect(pn); tail = pn;
    }
    tail.connect(o.bus || sfxBus);
    var send = o.send == null ? (o.pos ? Math.min(0.9, 0.25 + d / 250) : 0.3) : o.send;
    if (send > 0 && revSend) { var s = ctx.createGain(); s.gain.value = send; tail.connect(s); s.connect(revSend); }
    if (o.pos && d < 45 && slapSend) { var s2 = ctx.createGain(); s2.gain.value = 0.5 * (1 - d / 45) + 0.1; tail.connect(s2); s2.connect(slapSend); }
    src.start(t);
    if (!o.loop) src.stop(t + dur + 0.05);
    src.onended = function () { try { src.disconnect(); } catch (_) {} };
    v.end = o.loop ? Infinity : t + dur + 0.1;
    return v;
  }

  // ---------------------------------------------------------------- combat sounds
  var lastGun = 0, gunBudget = 0, lastBoom = 0;
  var WEAPONS = ['rifle', 'rifle', 'rifle', 'rifle', 'lmg', 'hmg', 'sniper', 'shotgun', 'pistol'];
  function weaponFor(pos, hint) {
    if (hint && manifest && manifest[hint]) return hint;
    if (!pos) return 'rifle';
    // stable per-location weapon so one firing position keeps its gun sound
    var h = Math.abs(Math.sin((pos.x || 0) * 12.9898 + (pos.z || 0) * 78.233) * 43758.5453) % 1;
    return WEAPONS[Math.floor(h * WEAPONS.length)];
  }
  function arrival(d, noDelay) { return noDelay ? 0 : Math.min(2.5, d / SOS); }

  function gun(dist, pos, hint) {
    var d = pos ? distTo(pos) : (dist == null ? 40 : dist * 180);
    if (d > 700) return true;
    var now = performance.now();
    // allow denser fire than the old 90 ms gate, but keep a budget so 500 units don't pile up
    if (now - lastGun > 250) gunBudget = 0;
    if (now - lastGun < 28 || gunBudget >= 6) return true;
    lastGun = now; gunBudget++;
    var w = weaponFor(pos, hint);
    var far = d > 160;
    var g = far && (w === 'rifle' || w === 'sniper') && manifest && manifest[w + '_mid'] ? w + '_mid' : w;
    var buf = pick(g) || pick(w);
    if (!buf) return false;
    var delay = arrival(d, pos && pos.noDelay);
    var gain = w === 'sniper' ? 1.0 : w === 'hmg' ? 0.95 : w === 'shotgun' ? 0.95 : w === 'pistol' ? 0.7 : 0.85;
    var prio = d < 40 ? 5 : d < 150 ? 3 : 1;
    play(buf, { pos: pos, gain: gain, delay: delay, priority: prio, ref: w === 'sniper' || w === 'hmg' ? 20 : 14 });
    if (far) {
      var db = pick('distant_boom');
      if (db) { play(db, { pos: pos, gain: 0.22, delay: delay + 0.05, priority: 1, lp: 700, rate: w === 'sniper' ? 0.8 : 1.1, ref: 60, send: 0.5 }); stats.distantBooms++; }
    }
    // near miss: rounds landing near the listener crack / whiz past
    if (pos && d < 70 && Math.random() < 0.22) nearMiss();
    if (pos && d < 25 && Math.random() < 0.35) { var cs = pick('casing'); if (cs) play(cs, { pos: { x: pos.x + 0.6, y: (pos.y || 0) - 0.8, z: pos.z }, gain: 0.25, delay: delay + 0.35 + Math.random() * 0.2, priority: 1, ref: 4 }); }
    if ((w === 'lmg' || w === 'hmg') && Math.random() < 0.5) { var b = pick(w + '_burst'); if (b) play(b, { pos: pos, gain: gain * 0.8, delay: delay + 0.12, priority: prio - 1 }); }
    count('gun_' + w);
    return true;
  }
  function nearMiss() {
    var c = camPos();
    var side = Math.random() < 0.5 ? -1 : 1;
    var p = { x: c.x + side * (1.5 + Math.random() * 3), y: c.y - 1, z: c.z + (Math.random() - 0.5) * 4 };
    var cr = pick('crack'); if (cr) play(cr, { pos: p, gain: 0.8, priority: 6, ref: 3, send: 0.15 });
    var wz = pick('whiz'); if (wz) play(wz, { pos: p, gain: 0.45, delay: 0.01, priority: 5, ref: 3, send: 0.1 });
    stats.cracks++;
  }
  function impactNear(pos, kind) {
    // bullet striking ground near its target: surface from kind / location
    var surf = kind === 'metal' ? 'metal' : kind === 'glass' ? 'glass' : (CITY ? 'concrete' : 'dirt');
    if (Math.random() < 0.18) { var r = pick('ricochet'); if (r) { play(r, { pos: pos, gain: 0.35, priority: 2, ref: 8 }); return; } }
    var b = pick('impact_' + surf); if (b) play(b, { pos: pos, gain: 0.4, priority: 2, ref: 8 });
  }

  function boom(power, dist, pos, kind) {
    var d = pos ? distTo(pos) : (dist == null ? 60 : dist * 260);
    if (d > 1400) return true;
    var now = performance.now();
    if (now - lastBoom < 45) return true;
    var p = Math.max(0.4, Math.min(3, power || 1));
    var grp = kind === 'shell' ? 'shell_impact' : kind === 'grenade' ? 'grenade' : 'explosion';
    var buf = pick(grp) || pick('explosion');
    if (!buf) return false;
    lastBoom = now;
    var delay = arrival(d, pos && pos.noDelay);
    var far = d > 220;
    play(buf, { pos: pos, gain: (far ? 0.7 : 1.0) * Math.min(1.3, 0.7 + p * 0.25), delay: delay, priority: d < 80 ? 7 : 4, ref: 30, rolloff: 0.7,
      rate: kind === 'grenade' ? 1.1 : 1 / Math.min(1.25, 0.85 + p * 0.12), lp: far ? 1800 : 20000 });
    if (d > 90) {
      var db = pick('distant_boom');
      if (db) { play(db, { pos: pos, gain: 0.55 * Math.min(1.3, p), delay: delay + 0.08, priority: 3, lp: 900, ref: 80, rolloff: 0.6, send: 0.6 }); stats.distantBooms++; }
    }
    count('boom_' + (kind || 'explosion'));
    return true;
  }
  function cannon(pos) {
    var d = pos ? distTo(pos) : 60;
    var buf = pick('cannon'); if (!buf) return false;
    var delay = arrival(d, pos && pos.noDelay);
    play(buf, { pos: pos, gain: 1.15, delay: delay, priority: d < 100 ? 7 : 4, ref: 28, rolloff: 0.7, lp: d > 250 ? 1600 : 20000 });
    if (d > 120) { var db = pick('distant_boom'); if (db) { play(db, { pos: pos, gain: 0.5, delay: delay + 0.06, priority: 3, lp: 700, rate: 0.8, ref: 80, send: 0.6 }); stats.distantBooms++; } }
    count('cannon');
    return true;
  }
  function rocket(pos) {
    var buf = pick('rocket'); if (!buf) return false;
    var d = pos ? distTo(pos) : 60;
    play(buf, { pos: pos, gain: 0.8, delay: arrival(d, pos && pos.noDelay), priority: 4, ref: 18 });
    count('rocket'); return true;
  }
  function mortar(from, to) {
    var d = from ? distTo(from) : 80;
    var ml = pick('mortar_launch');
    if (ml) play(ml, { pos: from, gain: 0.8, delay: arrival(d), priority: 4, ref: 16, lp: 3000 });
    var w = pick('whistle');
    if (w && to) {
      var dt = distTo(to), flight = Math.max(1.2, Math.min(2.6, w.duration));
      // whistle is heard as the shell comes down near the target, arriving with the speed of sound
      play(w, { pos: { x: to.x, y: (to.y || 0) + 25, z: to.z }, gain: dt < 250 ? 0.5 : 0.2, delay: arrival(dt) + 0.4, priority: 4, ref: 30, send: 0.3 });
      stats.whistles++;
    }
    count('mortar');
    return !!ml || !!w;
  }

  // ---------------------------------------------------------------- hooks into the existing sound + effects
  function hookSfx() {
    var S = LB.sfx; if (!S || S.__realSfx) return;
    S.__realSfx = true;
    var g0 = S.gunfire, e0 = S.explosion, r0 = S.radio, b0 = S.blip;
    S.gunfire = function (dist, pos) {
      try { if (setup() && !S.isMuted() && gun(dist, pos)) return; } catch (e) { stats.errors++; }
      stats.fallback++; return g0.apply(S, arguments);
    };
    S.explosion = function (power, dist, pos) {
      try { if (setup() && !S.isMuted() && boom(power, dist, pos)) return; } catch (e) { stats.errors++; }
      stats.fallback++; return e0.apply(S, arguments);
    };
    if (r0) S.radio = function () { var r = r0.apply(S, arguments); try { radioTail(); } catch (_) {} return r; };
    if (b0) S.blip = function () { var r = b0.apply(S, arguments); try { if (Math.random() < 0.5) radioTail(); } catch (_) {} return r; };
    stats.hooked = true;
  }
  function radioTail() {
    if (!setup() || LB.sfx.isMuted()) return;
    var s = pick('radio'); if (s) play(s, { gain: 0.25, priority: 3, flat: true, send: 0.05, pitchVar: 0.1 });
  }
  function hookEffects() {
    var fx = LB.engine && LB.engine.effects; if (!fx || fx.__realSfx || !fx.fireWeapon) return;
    fx.__realSfx = true;
    var fw = fx.fireWeapon, im = fx.impact;
    fx.fireWeapon = function (o) {
      var r = fw.apply(fx, arguments);
      try {
        if (o && setup() && !LB.sfx.isMuted()) {
          if (o.kind === 'shell') cannon(o.from);
          else if (o.kind === 'arty') mortar(o.from, o.to);
          else if (o.kind === 'rocket') rocket(o.from);
        }
      } catch (e) { stats.errors++; }
      return r;
    };
    if (im) fx.impact = function (x, z, kind) {
      var r = im.apply(fx, arguments);
      try {
        if (setup() && !LB.sfx.isMuted() && kind === 'tracer') {
          var p = { x: x, y: 0.2, z: z };
          if (distTo(p) < 120 && Math.random() < 0.5) impactNear(p);
        }
      } catch (e) { stats.errors++; }
      return r;
    };
  }

  // ---------------------------------------------------------------- tank engines / tracks (nearest tanks only)
  var tankVoices = [];
  function tanks() {
    if (!manifest || !buffers['tank_engine_1.mp3'] || LB.sfx.isMuted()) return;
    var list = [];
    try {
      var A = LB.engine.getArmies();
      [A.bulls, A.bears].forEach(function (arr) { (arr || []).forEach(function (u) { if (u && u.userData && u.userData.type === 1 && u.visible !== false) list.push(u); }); });
    } catch (_) { return; }
    list.forEach(function (u) { u.__d = distTo(u.position); });
    list.sort(function (a, b) { return a.__d - b.__d; });
    var want = list.filter(function (u) { return u.__d < 160; }).slice(0, tier() === 'LOW' ? 2 : 4);
    // stop voices whose tank is no longer wanted
    tankVoices = tankVoices.filter(function (tv) {
      if (want.indexOf(tv.u) >= 0) return true;
      try { tv.e.src.stop(); tv.t && tv.t.src.stop(); } catch (_) {}
      return false;
    });
    want.forEach(function (u) {
      var tv = tankVoices.filter(function (x) { return x.u === u; })[0];
      if (!tv) {
        var e = play(buffers['tank_engine_1.mp3'], { pos: u.position, gain: 0.32, loop: true, priority: 2, ref: 12, send: 0.15, pitchVar: 0.06, follow: u });
        var t = buffers['tank_tracks_1.mp3'] ? play(buffers['tank_tracks_1.mp3'], { pos: u.position, gain: 0.16, loop: true, priority: 1, ref: 10, send: 0.15, follow: u }) : null;
        if (e) { tv = { u: u, e: e, t: t }; tankVoices.push(tv); }
      }
      if (tv) {
        [tv.e, tv.t].forEach(function (v) {
          if (v && v.panner) { var pn = v.panner.pn, p = u.position; if (pn.positionX) { pn.positionX.setTargetAtTime(p.x, ctx.currentTime, 0.05); pn.positionY.setTargetAtTime(p.y, ctx.currentTime, 0.05); pn.positionZ.setTargetAtTime(p.z, ctx.currentTime, 0.05); } else pn.setPosition(p.x, p.y, p.z); }
        });
      }
    });
  }

  // ---------------------------------------------------------------- ambience: open field (wind, grass, birds), distant artillery;
  // city fire ambience only on the opt-in ?finrow=1 street
  var amb = {}, ambStarted = false, nextDistant = 0, nextBird = 0;
  function loopAmb(key, file, gain) {
    var b = buffers[file]; if (!b || amb[key]) return;
    var src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
    var g = ctx.createGain(); g.gain.value = 0;
    src.connect(g); g.connect(ambBus); src.start();
    amb[key] = { src: src, g: g, base: gain };
  }
  function ambience(now) {
    if (!manifest) return;
    loopAmb('wind', 'amb_wind_1.mp3', 0.5);
    loopAmb('grass', 'amb_grass_1.mp3', 0.18);
    loopAmb('birds', 'amb_birds_1.mp3', 0.22);
    if (CITY) loopAmb('fire', 'amb_fire_1.mp3', 0.3);
    var inten = 0; try { inten = LB.sfx.getIntensity ? LB.sfx.getIntensity() : 0; } catch (_) {}
    var muted = LB.sfx.isMuted();
    var calm = Math.max(0, 1 - inten * 1.4);       // birds fade out as fighting picks up
    Object.keys(amb).forEach(function (k) {
      var a = amb[k], tgt = muted ? 0 : a.base * (k === 'birds' ? calm : k === 'wind' ? 1 : 0.6 + 0.4 * calm);
      a.g.gain.setTargetAtTime(tgt, ctx.currentTime, 1.5);
    });
    // distant artillery rolling across open terrain
    if (!muted && now > nextDistant) {
      nextDistant = now + 3500 + Math.random() * 7000 * (1.2 - Math.min(1, inten));
      var db = pick('distant_boom');
      if (db) {
        var c = cam(), e = c.matrixWorld.elements, ang = Math.random() * Math.PI * 2, r = 450 + Math.random() * 500;
        var p = { x: c.position.x + Math.cos(ang) * r, y: 0, z: c.position.z + Math.sin(ang) * r };
        play(db, { pos: p, gain: 0.35, priority: 1, lp: 500, rate: 0.75 + Math.random() * 0.2, ref: 200, rolloff: 0.5, send: 0.7 });
        stats.distantBooms++;
      }
    }
  }

  // ---------------------------------------------------------------- headphones / speakers toggle (desktop)
  function makeToggle() {
    if (document.getElementById('realSfxOut')) return;
    var b = document.createElement('button');
    b.id = 'realSfxOut'; b.type = 'button';
    b.style.cssText = 'position:fixed;right:8px;bottom:6px;z-index:40;font:11px/1.2 monospace;padding:3px 6px;background:rgba(10,14,20,.55);color:#cfd8e3;border:1px solid rgba(255,255,255,.18);border-radius:4px;cursor:pointer;opacity:.75';
    function label() { b.textContent = mode === 'headphones' ? '🎧 3D audio: headphones' : '🔈 3D audio: speakers'; b.title = 'Switch 3D audio between headphones (HRTF) and speakers. ?realsfx=0 turns realistic sound off.'; }
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      mode = mode === 'headphones' ? 'speakers' : 'headphones';
      try { localStorage.setItem('luncBattle.sfxOutput', mode); } catch (_) {}
      label();
    });
    label();
    document.body.appendChild(b);
  }

  // ---------------------------------------------------------------- frame
  var lastTank = 0, lastAmb = 0;
  function frame(ts) {
    try {
      if (!ctx) { if (LB.sfx && LB.sfx.ready && LB.sfx.ready()) setup(); }
      if (ctx) {
        hookEffects();
        listener();
        stats.hrtf = panModel();
        if (ts - lastTank > 400) { lastTank = ts; tanks(); }
        if (ts - lastAmb > 1000) { lastAmb = ts; ambience(ts); }
      }
      hookSfx();
    } catch (e) { stats.errors++; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  LB.realSfx = {
    isEnabled: function () { return true; },
    getStats: function () { stats.voices = voices.length; stats.tanks = tankVoices.length; stats.amb = Object.keys(amb); stats.mode = mode; stats.ctx = ctx && ctx.state; return JSON.parse(JSON.stringify(stats)); },
    play: function (group, pos, opts) { if (!setup()) return false; var b = pick(group); if (!b) return false; opts = opts || {}; opts.pos = pos; play(b, opts); return true; },
    setOutput: function (m) { mode = m === 'speakers' ? 'speakers' : 'headphones'; },
    groups: function () { return manifest; }
  };
})(window);
