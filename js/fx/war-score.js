/* LUNC Battlefield v12.0.78 — WAR SCORE: adaptive music layers (v12.1 War Systems, "Sound design and music").
 * Replaces the single v12 drone pad with an original, fully procedural WebAudio score (no audio files, no borrowed
 * themes). Four stems on one music bus that feeds the js/sfx.js compressor, so mute, the master volume, pause and the
 * iOS unlock-on-tap all apply:
 *   PAD      detuned low strings holding the chord (always on)
 *   OSTINATO low string 8ths on root / fifth (tension and up)
 *   DRUMS    timpani on the downbeats, field-drum snare with ghost notes, a taiko hit every bar (combat and up)
 *   BRASS    horn-like swells that open their filter with the bar (climax; also the stingers)
 * An intensity state machine CALM → TENSION → COMBAT → CLIMAX (hysteresis + 6 s dwell) fades the stems in and out and
 * sets the tempo (64 / 84 / 104 / 116 bpm). Inputs are game events only: sfx.combat() intensity, theater strikes, big
 * blasts, the base-under-attack siren. The harmonic colour follows the LIVE market momentum: D Dorian while the player's
 * side holds momentum, D Aeolian (minor) otherwise. Music only reads market data; it never alters price, armies or the
 * front. Stingers: ALARM (base under attack), IMPACT (huge blast), ADVANCE (the front moves your way). The bus ducks
 * under radio voice. LOW / phones run two stems (pad + drums) with one oscillator per tone.
 * Settings → WORLD: "Adaptive music" checkbox (now honoured) and a separate Music volume slider (saved).
 * ?music=0 → the old v12 drone pad. API: LUNCBattle.warScore.getState(). */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {}, doc = global.document;
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('music') !== '0';
  var VKEY = 'luncBattle.musicVolume';
  var STATES = ['CALM', 'TENSION', 'COMBAT', 'CLIMAX'];
  var BPM = { CALM: 64, TENSION: 84, COMBAT: 104, CLIMAX: 116 };
  var UP = [0.16, 0.42, 0.74], DOWN = [0.09, 0.32, 0.6], DWELL = 6;
  var LAYERS = {   // stem gain per state (0..1)
    CALM: { pad: 1, ost: 0, drums: 0, brass: 0 },
    TENSION: { pad: 0.85, ost: 0.8, drums: 0.22, brass: 0 },
    COMBAT: { pad: 0.65, ost: 1, drums: 1, brass: 0.3 },
    CLIMAX: { pad: 0.7, ost: 1, drums: 1, brass: 1 }
  };
  var STEM_LEVEL = { pad: 0.05, ost: 0.045, drums: 0.11, brass: 0.04 };
  var ROOT = 73.42;   // D2
  var AEOLIAN = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
  var PROG = { aeolian: [0, 5, 2, 6], dorian: [0, 3, 0, 6] };   // scale-degree roots per two-bar chord (i VI III VII / i IV i VII)

  var ctx = null, bus = null, duck = null, stems = {}, noiseBuf = null, ui = {};
  var musicVol = 0.6, musicVolSet = false; try { var mv = parseFloat(localStorage.getItem(VKEY)); if (mv >= 0 && mv <= 1) { musicVol = mv; musicVolSet = true; } } catch (_) {}
  var state = 'CALM', stateT = 0, holdState = null, holdT = 0, energy = 0, nextBeat = 0, beat = 0, chordIdx = 0;
  var mode = 'aeolian', lastFront = null, frontRef = null, frontRefT = 0, lastStinger = -99, radioT = -99, lastTick = 0;
  var stats = { notes: 0, beats: 0, bars: 0, stingers: { ALARM: 0, IMPACT: 0, ADVANCE: 0, MOON: 0, NUKE: 0 }, changes: 0, lastStinger: '', ducked: false };
  var wrapped = false;

  function S() { return LB.sfx; }
  function low() { try { return LB.quality.getEffectiveName() === 'LOW' || (LB.engine && LB.engine.mobile); } catch (_) { return false; } }
  function optOn() { try { var o = LB.v12extras && LB.v12extras.getOptions ? LB.v12extras.getOptions() : null; return !o || o.music !== false; } catch (_) { return true; } }
  function playerSide() { try { return LB.commander.getState().profile.side === 'bull' ? -1 : 1; } catch (_) { return -1; } }
  function hz(semi) { return ROOT * Math.pow(2, semi / 12); }
  function scale() { return mode === 'dorian' ? DORIAN : AEOLIAN; }
  function degree(d, oct) { var sc = scale(), n = sc.length, o = Math.floor(d / n); return sc[((d % n) + n) % n] + 12 * (o + (oct || 0)); }
  function chordRoot() { return PROG[mode][chordIdx % 4]; }

  function build() {
    var a = S() && S().audio ? S().audio() : null; if (!a || !a.ctx || !a.comp) return false;
    ctx = a.ctx;
    duck = ctx.createGain(); duck.gain.value = 1; duck.connect(a.comp);
    bus = ctx.createGain(); bus.gain.value = 0; bus.connect(duck);
    ['pad', 'ost', 'drums', 'brass'].forEach(function (k) { var g = ctx.createGain(); g.gain.value = 0; g.connect(bus); stems[k] = g; });
    var len = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    nextBeat = ctx.currentTime + 0.3;
    return true;
  }

  // ---------------------------------------------------------------- instruments (all scheduled on the audio clock)
  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  function padChord(t, dur) {
    var r = chordRoot(), tones = [degree(r, 0), degree(r + 2, 0), degree(r + 4, 0), degree(r, 1)], lo = low();
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lo ? 520 : 760; f.Q.value = 0.4; f.connect(stems.pad);
    tones.forEach(function (s, i) {
      if (lo && i === 3) return;
      var voices = lo ? 1 : 2;
      for (var v = 0; v < voices; v++) {
        var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(s + 12); o.detune.value = (v ? 7 : -7) + (Math.random() - 0.5) * 4;
        var g = ctx.createGain(); env(g, t, dur * 0.3, 0.22 / voices, dur * 0.45, dur * 0.4);
        o.connect(g); g.connect(f); o.start(t); o.stop(t + dur * 1.2); stats.notes++;
      }
    });
  }
  function ostNote(t, semi, len) {
    var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(semi);
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(260, t + len);
    var g = ctx.createGain(); env(g, t, 0.008, 0.5, len * 0.3, len * 0.6);
    o.connect(f); f.connect(g); g.connect(stems.ost); o.start(t); o.stop(t + len + 0.05); stats.notes++;
  }
  function timpani(t, semi, vel) {
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(hz(semi) * 1.5, t); o.frequency.exponentialRampToValueAtTime(hz(semi), t + 0.08);
    var g = ctx.createGain(); env(g, t, 0.004, 0.9 * vel, 0.02, 0.9);
    o.connect(g); g.connect(stems.drums); o.start(t); o.stop(t + 1.0);
    noiseHit(t, 'lowpass', 300, 0.35 * vel, 0.12); stats.notes++;
  }
  function noiseHit(t, type, freq, vol, dur, q) {
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    var g = ctx.createGain(); env(g, t, 0.002, vol, 0.005, dur);
    src.connect(f); f.connect(g); g.connect(stems.drums); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }
  function snare(t, vel) { noiseHit(t, 'bandpass', 1900, 0.55 * vel, 0.14, 0.9); noiseHit(t, 'highpass', 5200, 0.18 * vel, 0.06); stats.notes++; }
  function taiko(t) {
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
    var g = ctx.createGain(); env(g, t, 0.003, 1.0, 0.03, 0.5); o.connect(g); g.connect(stems.drums); o.start(t); o.stop(t + 0.6);
    noiseHit(t, 'lowpass', 180, 0.5, 0.2); stats.notes++;
  }
  function brass(t, semis, dur, dest, vol) {
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.55); f.frequency.exponentialRampToValueAtTime(500, t + dur);
    f.connect(dest || stems.brass);
    semis.forEach(function (s) {
      [-5, 5].forEach(function (dt) {
        var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(s); o.detune.value = dt;
        var g = ctx.createGain(); env(g, t, dur * 0.35, (vol || 0.32) / semis.length, dur * 0.35, dur * 0.3);
        o.connect(g); g.connect(f); o.start(t); o.stop(t + dur + 0.05); stats.notes++;
      });
    });
  }

  // ---------------------------------------------------------------- sequencer
  function stemOn(k) { return LAYERS[state][k] > 0.01 && !(low() && (k === 'ost' || k === 'brass')); }
  function scheduleBeat(t) {
    var spb = 60 / BPM[state], b = beat % 8, barBeat = beat % 4;   // two bars of 4/4 per chord
    if (b === 0) { padChord(t, spb * 8); stats.bars++; }
    if (barBeat === 0 && b === 0) stats.chord = chordRoot();
    var r = chordRoot();
    if (stemOn('ost')) {   // 8ths: root, root, fifth, root (octave above on the last beat of the phrase)
      var pat = [degree(r, 0), degree(r, 0), degree(r + 4, 0), degree(r, b === 7 ? 1 : 0)];
      ostNote(t, pat[barBeat] + 12, spb * 0.45); ostNote(t + spb / 2, pat[(barBeat + 1) % 4] + 12, spb * 0.4);
    }
    if (stemOn('drums')) {
      var full = LAYERS[state].drums > 0.5;
      if (barBeat === 0 || barBeat === 2) timpani(t, degree(r, 0), barBeat === 0 ? 1 : 0.7);
      if (full) {
        if (barBeat === 1 || barBeat === 3) snare(t, 1);
        if (!low()) { snare(t + spb * 0.75, 0.25); if (b === 7) { for (var i = 1; i < 4; i++) snare(t + spb * i / 4, 0.35 + i * 0.15); } }
        if (barBeat === 0) taiko(t);
      }
    }
    if (stemOn('brass') && (b === 0 || b === 4)) brass(t, [degree(r, 1), degree(r + 4, 1), degree(r, 2)], spb * 4);
    beat++; stats.beats++;
    if (beat % 8 === 0) chordIdx++;
    return spb;
  }

  // ---------------------------------------------------------------- intensity, mode, stingers
  function setState(s) { if (s === state) return; state = s; stateT = 0; stats.changes++; applyLayers(); paint(); }
  function applyLayers() {
    if (!ctx) return; var L = LAYERS[state], t = ctx.currentTime, lo = low();
    for (var k in stems) { var v = L[k] * STEM_LEVEL[k]; if (lo && (k === 'ost' || k === 'brass')) v = 0; stems[k].gain.setTargetAtTime(v, t, 1.6); }
  }
  // The master SFX volume slider scales the music too, unless the player set the separate Music slider (then that one rules).
  function sfxVol() { try { var v = S() && S().getVolume ? S().getVolume() : 1; return (typeof v === 'number' && isFinite(v)) ? Math.max(0, Math.min(1, v)) : 1; } catch (_) { return 1; } }
  function musicGain() { return musicVolSet ? musicVol : musicVol * sfxVol(); }
  function busTarget() { var sm = S(); var muted = sm && sm.isMuted && sm.isMuted(); return (muted || !optOn()) ? 0 : musicGain(); }
  function score() { var si = 0; try { si = S().getIntensity() || 0; } catch (_) {} return Math.min(1, Math.max(si, energy)); }
  function updateState(dt) {
    stateT += dt; energy *= Math.pow(0.93, dt * 2);
    if (holdT > 0) { holdT -= dt; if (holdT <= 0) holdState = null; }
    var x = score(), i = STATES.indexOf(state), want = i;
    if (i < 3 && x > UP[i]) want = i + 1;
    else if (i > 0 && x < DOWN[i - 1] && stateT > DWELL) want = i - 1;
    if (holdState && STATES.indexOf(holdState) > want) want = STATES.indexOf(holdState);
    if (want !== i) setState(STATES[want]);
  }
  function updateMode() {   // reads LIVE momentum (never writes it)
    var m = 0; try { m = LB.engine.getMomentum() || 0; } catch (_) {}
    var mine = playerSide() < 0 ? m : -m, next = mode;
    if (mine > 0.004) next = 'dorian'; else if (mine < -0.001) next = 'aeolian';
    if (next !== mode) { mode = next; paint(); }
    var fx = null; try { fx = LB.engine.getFrontlineX(); } catch (_) {}
    if (typeof fx === 'number' && isFinite(fx)) {
      var now = ctx ? ctx.currentTime : 0;
      if (frontRef == null || now - frontRefT > 15) { frontRef = fx; frontRefT = now; }
      var gain = (fx - frontRef) * (playerSide() < 0 ? 1 : -1);   // bulls push east (+x), bears push west
      if (gain > 5) { stinger('ADVANCE'); frontRef = fx; frontRefT = now; }
      lastFront = fx;
    }
  }
  function stinger(kind) {
    if (!ctx || !enabled) return false;
    var t = ctx.currentTime; if (t - lastStinger < 8) return false; lastStinger = t;
    stats.stingers[kind] = (stats.stingers[kind] || 0) + 1; stats.lastStinger = kind;
    var r = degree(chordRoot(), 1), q = t + 0.05;
    if (busTarget() > 0) {
      if (kind === 'ALARM') { brass(q, [r, r + 1, r + 7], 2.6, bus, 0.5); for (var i = 0; i < 10; i++) timpani(q + i * 0.07, r - 12, 0.25 + i * 0.06); }
      else if (kind === 'IMPACT') { taiko(q); timpani(q, r - 12, 1); brass(q, [r - 12, r - 5, r], 3.2, bus, 0.55); }
      else if (kind === 'ADVANCE') { brass(q, [r, r + 7], 0.9, bus, 0.35); brass(q + 0.45, [r + 7, r + 12], 1.8, bus, 0.4); }
      else if (kind === 'MOON') {   // rising gold fanfare: root → fifth → octave, then the full chord held
        brass(q, [r, r + 7], 0.7, bus, 0.35); brass(q + 0.35, [r + 7, r + 12], 0.7, bus, 0.4); brass(q + 0.7, [r, r + 4, r + 7, r + 12], 3.0, bus, 0.5);
        timpani(q + 0.7, r - 12, 1);
      }
      else if (kind === 'NUKE') {   // low cluster (minor second) over a taiko roll
        brass(q, [r - 12, r - 11, r - 5], 4.0, bus, 0.55); taiko(q); for (var k = 1; k < 6; k++) timpani(q + k * 0.12, r - 12, 0.3 + k * 0.1);
      }
    }
    if (kind === 'ALARM') { holdState = 'COMBAT'; holdT = 20; energy = Math.max(energy, 0.55); }
    if (kind === 'IMPACT') { holdState = 'CLIMAX'; holdT = 12; energy = Math.max(energy, 0.85); }
    if (kind === 'MOON') { holdState = 'CLIMAX'; holdT = 14; energy = Math.max(energy, 0.9); }
    if (kind === 'NUKE') { holdState = 'CLIMAX'; holdT = 18; energy = Math.max(energy, 0.95); }
    paint(); return true;
  }
  function wrap() {
    var sm = S();
    if (sm && sm.siren && !sm.siren._ws) { var s0 = sm.siren, f = function () { try { stinger('ALARM'); } catch (_) {} return s0.apply(this, arguments); }; f._ws = true; sm.siren = f; }
    if (sm && sm.explosion && !sm.explosion._ws) { var e0 = sm.explosion, g = function (power) { try { if (power >= 3.5) stinger('IMPACT'); else energy = Math.min(1, energy + 0.03 * (power || 1)); } catch (_) {} return e0.apply(this, arguments); }; g._ws = true; sm.explosion = g; }
    if (sm && sm.radio && !sm.radio._ws) { var r0 = sm.radio, h = function () { try { radioT = ctx ? ctx.currentTime : 0; } catch (_) {} return r0.apply(this, arguments); }; h._ws = true; sm.radio = h; }
    var th = LB.theaters;
    if (th && th.onStrike && !th.onStrike._ws) { var o = th.onStrike, k = function (x, z, power) { try { energy = Math.min(1, energy + 0.06 * Math.min(3, power || 1)); } catch (_) {} return o.apply(this, arguments); }; k._ws = true; th.onStrike = k; }
    // Commander's own strikes (incl. Moon Shot / Mini Nuke) are logged through replay.event('strike', ability) even with ?replay=0.
    var rp = LB.replay;
    if (rp && rp.event && !rp.event._ws) { var p0 = rp.event, w = function (kind, a) { try { if (kind === 'strike') strikeCue(a); } catch (_) {} return p0.apply(this, arguments); }; w._ws = true; rp.event = w; }
    wrapped = !!(sm && sm.siren && sm.siren._ws && LB.replay && LB.replay.event && LB.replay.event._ws);
  }
  function strikeCue(ability) {
    if (ability === 'moon') { stinger('MOON'); return; }
    if (ability === 'nuke') { stinger('NUKE'); return; }
    var heavy = ability === 'moab' || ability === 'cbomb';
    energy = Math.min(1, energy + (heavy ? 0.3 : 0.12));
  }
  function updateDuck() {
    var speaking = false; try { speaking = !!(global.speechSynthesis && global.speechSynthesis.speaking); } catch (_) {}
    var d = speaking || (ctx.currentTime - radioT < 1.4); stats.ducked = d;
    duck.gain.setTargetAtTime(d ? 0.35 : 1, ctx.currentTime, d ? 0.08 : 0.6);
  }

  // ---------------------------------------------------------------- UI (Settings → WORLD)
  function buildUi() {
    if (ui.done) return; var host = doc.getElementById('v12Opts'); if (!host) return;
    ui.done = true;
    var row = doc.createElement('div'); row.className = 'war-score';
    row.innerHTML = '<label>Music <input type="range" id="wsVol" min="0" max="1" step="0.05"></label>' +
      '<div class="micro" id="wsState" aria-live="off"></div>';
    var vol = doc.getElementById('v12Vol'); var lab = vol && vol.closest ? vol.closest('label') : null;
    if (lab && lab.parentNode === host) host.insertBefore(row, lab.nextSibling); else host.appendChild(row);
    ui.vol = doc.getElementById('wsVol'); ui.state = doc.getElementById('wsState');
    ui.vol.value = musicVol;
    ui.vol.addEventListener('input', function (e) { setMusicVolume(e.target.value); });
    paint();
  }
  function paint() {
    if (!ui.state) return;
    ui.state.textContent = '♪ ' + state + ' · ' + BPM[state] + ' bpm · D ' + (mode === 'dorian' ? 'Dorian (your side has momentum)' : 'minor') +
      (stats.lastStinger ? ' · last cue ' + stats.lastStinger : '') + ' — game audio, mood reads LIVE momentum';
  }
  function setMusicVolume(v) { musicVol = Math.max(0, Math.min(1, +v || 0)); musicVolSet = true; try { localStorage.setItem(VKEY, String(musicVol)); } catch (_) {} if (ui.vol && +ui.vol.value !== musicVol) ui.vol.value = musicVol; }

  // ---------------------------------------------------------------- tick (own timer: the audio clock keeps time even at low FPS)
  function tick() {
    if (!enabled) return;
    try {
      buildUi();
      if (!ctx) { if (!S() || !S().ready || !S().ready()) return; if (!build()) return; applyLayers(); }
      if (!wrapped) wrap();
      var now = ctx.currentTime, dt = Math.min(1, Math.max(0, now - (lastTick || now))); lastTick = now;
      if (ctx.state !== 'running') return;   // paused (P / Esc) or locked: the score holds its place
      updateState(dt); updateMode(); updateDuck();
      bus.gain.setTargetAtTime(busTarget(), now, 0.4);
      if (busTarget() <= 0) { nextBeat = Math.max(nextBeat, now + 0.1); return; }   // silent: don't build nodes
      if (nextBeat < now - 0.2) nextBeat = now + 0.05;
      var guard = 0; while (nextBeat < now + 0.6 && guard++ < 8) nextBeat += scheduleBeat(nextBeat);
    } catch (err) { if (!tick._err) { tick._err = 1; console.warn('[war-score]', err); } }
  }
  if (enabled) setInterval(tick, 150);

  LB.warScore = {
    isEnabled: function () { return enabled; }, isRunning: function () { return !!ctx; },
    getState: function () {
      var g = {}; for (var k in stems) g[k] = +stems[k].gain.value.toFixed(4);
      return { enabled: enabled, running: !!ctx, state: state, bpm: BPM[state], mode: mode, intensity: +score().toFixed(3), energy: +energy.toFixed(3),
        hold: holdState, stems: g, bus: bus ? +bus.gain.value.toFixed(3) : 0, busTarget: busTarget(), duck: duck ? +duck.gain.value.toFixed(3) : 1,
        low: low(), musicVolume: musicVol, musicVolumeSet: musicVolSet, musicGain: +musicGain().toFixed(3), sfxVolume: +sfxVol().toFixed(3), optOn: optOn(), wrapped: wrapped, notes: stats.notes, beats: stats.beats, bars: stats.bars,
        changes: stats.changes, stingers: Object.assign({}, stats.stingers), lastStinger: stats.lastStinger, ducked: stats.ducked };
    },
    setMusicVolume: setMusicVolume, getMusicVolume: function () { return musicVol; },
    event: function (kind) { if (kind === 'alarm') return stinger('ALARM'); if (kind === 'impact') return stinger('IMPACT'); if (kind === 'advance') return stinger('ADVANCE'); if (kind === 'moon') return stinger('MOON'); if (kind === 'nuke') return stinger('NUKE'); energy = Math.min(1, energy + 0.1); return true; },
    strikeCue: strikeCue,
    _energy: function (v) { energy = Math.max(0, Math.min(1, +v || 0)); }, _resetStinger: function () { lastStinger = -99; }, _tick: tick
  };
})(window);
