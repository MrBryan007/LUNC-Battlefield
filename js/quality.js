/* LUNC Battlefield v10 — graphics quality (v10: postFx tiers + brighter key light) + stall-aware PERF (throttled UI) */
(function (global) {
  'use strict';

  var LB = global.LUNCBattle = global.LUNCBattle || {};

  var STORAGE_KEY = 'luncBattle.graphicsQuality';
  var PERF_KEY = 'luncBattle.perfOverlay';

  var MODES = Object.freeze({
    AUTO: 'AUTO',
    LOW: 'LOW',
    MEDIUM: 'MEDIUM',
    HIGH: 'HIGH',
    ULTRA: 'ULTRA'
  });

  var FEED_STATES = Object.freeze({
    LIVE: 'LIVE',
    DEGRADED: 'DEGRADED',
    STALE: 'STALE',
    RATE_LIMITED: 'RATE_LIMITED',
    CORS_BLOCKED: 'CORS_BLOCKED',
    OFFLINE: 'OFFLINE',
    UNAVAILABLE: 'UNAVAILABLE',
    RECONNECTING: 'RECONNECTING'
  });

  /**
   * Authoritative LOD enter distances + hysteresis (world units).
   * lod.js MUST read these via getEffectivePreset().lod — do not retune elsewhere.
   * LOW 16/32/55 h3 · MED 20/40/65 h4 · HIGH 24/44/70 h4 · ULTRA 30/52/82 h5
   */
  var DEFAULT_LOD = Object.freeze({
    LOD0: 24,
    LOD1: 44,
    LOD2: 70,
    LOD3: 999,
    hysteresis: 4
  });

  function clonePreset(p) {
    return {
      pixelRatioCap: p.pixelRatioCap,
      renderScale: p.renderScale,
      shadows: p.shadows,
      shadowMapSize: p.shadowMapSize,
      unitDetail: p.unitDetail,
      envDensity: p.envDensity,
      vegetationDensity: p.vegetationDensity,
      particles: p.particles,
      smoke: p.smoke,
      explosions: p.explosions,
      projectiles: p.projectiles,
      scorches: p.scorches,
      debris: p.debris,
      aftermath: p.aftermath,
      shockwaves: p.shockwaves,
      minimapHz: p.minimapHz,
      animComplexity: p.animComplexity,
      lightingComplexity: p.lightingComplexity,
      structureDetail: p.structureDetail,
      effectDurationScale: p.effectDurationScale,
      unitUpdateDivisor: p.unitUpdateDivisor,
      shadowCast: p.shadowCast,
      lod: Object.assign({}, p.lod || DEFAULT_LOD),
      postFxHooks: p.postFxHooks || { bloom: false, ao: false, sharpen: false },
      textureLodHooks: p.textureLodHooks || { maxAnisotropy: 1, preferCompressed: false }
    };
  }

  var PRESETS = Object.freeze({
    LOW: Object.freeze(clonePreset({
      // v10: was 1.0 × 0.72 (≈0.72 DPR on a 3× iPhone — very blurry). Dyn-res still drops to 0.55 if FPS sags.
      pixelRatioCap: 1.5,
      renderScale: 0.82,
      shadows: 'off',
      shadowMapSize: 512,
      unitDetail: 'low',
      envDensity: 0.35,
      vegetationDensity: 0.30,
      particles: 36,
      smoke: 4,
      explosions: 3,
      projectiles: 20,
      scorches: 8,
      debris: 6,
      aftermath: 1,
      shockwaves: 2,
      minimapHz: 7,
      animComplexity: 'low',
      lightingComplexity: 'low',
      structureDetail: 'low',
      effectDurationScale: 0.72,
      unitUpdateDivisor: 2,
      shadowCast: 'major',
      lod: { LOD0: 12, LOD1: 22, LOD2: 38, LOD3: 999, hysteresis: 3 },
      postFxHooks: { bloom: false, ao: false, sharpen: false, aa: 'none' },
      textureLodHooks: { maxAnisotropy: 1, preferCompressed: true }
    })),
    MEDIUM: Object.freeze(clonePreset({
      pixelRatioCap: 1.35,
      renderScale: 0.88,
      shadows: 'basic',
      shadowMapSize: 1024,
      unitDetail: 'medium',
      envDensity: 0.60,
      vegetationDensity: 0.55,
      particles: 55,
      smoke: 6,
      explosions: 4,
      projectiles: 28,
      scorches: 12,
      debris: 12,
      aftermath: 2,
      shockwaves: 4,
      minimapHz: 8,
      animComplexity: 'medium',
      lightingComplexity: 'medium',
      structureDetail: 'medium',
      effectDurationScale: 0.9,
      unitUpdateDivisor: 1,
      shadowCast: 'bases',
      lod: { LOD0: 15, LOD1: 28, LOD2: 46, LOD3: 999, hysteresis: 4 },
      postFxHooks: { bloom: true, ao: false, sharpen: false, aa: 'fxaa', levels: 3, strength: 0.55, threshold: 0.86 },
      textureLodHooks: { maxAnisotropy: 2, preferCompressed: false }
    })),
    HIGH: Object.freeze(clonePreset({
      pixelRatioCap: 1.5,
      renderScale: 1.0,
      shadows: 'soft',
      shadowMapSize: 2048,
      unitDetail: 'high',
      envDensity: 0.85,
      vegetationDensity: 0.85,
      particles: 90,
      smoke: 10,
      explosions: 6,
      projectiles: 40,
      scorches: 18,
      debris: 22,
      aftermath: 4,
      shockwaves: 6,
      minimapHz: 8,
      animComplexity: 'high',
      lightingComplexity: 'high',
      structureDetail: 'high',
      effectDurationScale: 1.0,
      unitUpdateDivisor: 1,
      shadowCast: 'rich',
      lod: { LOD0: 18, LOD1: 34, LOD2: 52, LOD3: 999, hysteresis: 4 },
      postFxHooks: { bloom: true, ao: false, sharpen: false, aa: 'msaa', msaa: 4, levels: 5, strength: 0.62, threshold: 0.84 },
      textureLodHooks: { maxAnisotropy: 4, preferCompressed: false }
    })),
    ULTRA: Object.freeze(clonePreset({
      pixelRatioCap: 1.75,
      renderScale: 1.0,
      shadows: 'soft',
      shadowMapSize: 2048,
      unitDetail: 'ultra',
      envDensity: 1.0,
      vegetationDensity: 1.0,
      particles: 120,
      smoke: 14,
      explosions: 8,
      projectiles: 48,
      scorches: 22,
      debris: 28,
      aftermath: 5,
      shockwaves: 8,
      minimapHz: 10,
      animComplexity: 'ultra',
      lightingComplexity: 'ultra',
      structureDetail: 'ultra',
      effectDurationScale: 1.05,
      unitUpdateDivisor: 1,
      shadowCast: 'rich',
      lod: { LOD0: 30, LOD1: 52, LOD2: 82, LOD3: 999, hysteresis: 5 },
      postFxHooks: { bloom: true, ao: false, sharpen: false, aa: 'msaa', msaa: 4, levels: 5, strength: 0.72, threshold: 0.8 },
      textureLodHooks: { maxAnisotropy: 8, preferCompressed: false }
    }))
  });

  var PRESET_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];

  function isMobileFlag() {
    try {
      return !!(global.matchMedia && global.matchMedia('(max-width: 760px)').matches) ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    } catch (_) {
      return (global.innerWidth || 1024) < 760;
    }
  }

  function detectGpuName(renderer) {
    try {
      var gl = renderer && renderer.getContext ? renderer.getContext() : null;
      if (!gl) return '';
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
    } catch (_) { return ''; }
  }

  function hardwareScore(renderer) {
    var dpr = global.devicePixelRatio || 1;
    var w = global.innerWidth || 1280;
    var h = global.innerHeight || 720;
    var cores = (navigator && navigator.hardwareConcurrency) || 4;
    var mobile = isMobileFlag();
    var mem = (navigator && navigator.deviceMemory) || 0;
    var ua = (navigator && navigator.userAgent) || '';
    var isMacDesktop = !mobile && /Macintosh|Mac OS X/i.test(ua);
    var gpu = detectGpuName(renderer);
    var isAppleSilicon = /Apple M[1-9]|Apple GPU/i.test(gpu) || (isMacDesktop && cores >= 8);
    var isDesktopGpu = /NVIDIA|GeForce|RTX|GTX|Radeon|AMD|Apple M[1-9]/i.test(gpu);
    var score = 0;
    if (mobile) score -= 2;
    // PC-first Retina tuning: DPR is capped at 1.5 on HIGH so Apple Silicon / desktop GPUs hold 60 fps
    if (isAppleSilicon || isDesktopGpu) score += 2;
    else if (dpr >= 1.5 && cores < 8) score -= 1;
    else if (dpr <= 1.25) score += 1;
    if (w * h >= 1920 * 1080) score += 1;
    if (w * h < 1280 * 720) score -= 1;
    if (cores >= 8) score += 1;
    if (cores <= 4) score -= 1;
    if (mem && mem <= 4) score -= 1;
    if (mem && mem >= 8) score += 1;
    return { score: score, dpr: dpr, cores: cores, mobile: mobile, mem: mem, res: w + 'x' + h, gpu: gpu, appleSilicon: isAppleSilicon };
  }

  function pickInitialAuto(renderer) {
    var hw = hardwareScore(renderer);
    var score = hw.score;
    try {
      if (renderer && renderer.info && renderer.info.memory) {
        var geo = renderer.info.memory.geometries || 0;
        if (geo > 400) score -= 1;
      }
    } catch (_) {}
    // AUTO max HIGH for interactive headroom (ULTRA stays manual via dropdown)
    if (hw.mobile || score <= -2) return 'LOW';
    if (score <= 0) return 'MEDIUM';
    return 'HIGH'; // never auto-select ULTRA
  }

  function readStoredMode() {
    try {
      var v = localStorage.getItem(STORAGE_KEY);
      if (v && (v === 'AUTO' || PRESETS[v])) return v;
    } catch (_) {}
    return 'AUTO';
  }

  function writeStoredMode(mode) {
    try { localStorage.setItem(STORAGE_KEY, mode); } catch (_) {}
  }

  function wantPerfOverlay() {
    try {
      var sp = new URLSearchParams(location.search);
      if (sp.get('ui') === '0') return false;
      if (sp.get('perf') === '1') return true;
      if (sp.get('diag') === '1' || sp.get('cadence') === '1' || sp.get('stall') === '1') return true;
      if (localStorage.getItem(PERF_KEY) === '1') return true;
    } catch (_) {}
    return false;
  }

  // ---- mutable runtime state ----
  var userMode = readStoredMode();
  var autoLevel = 'MEDIUM';
  var effectiveName = userMode === 'AUTO' ? autoLevel : userMode;
  var applied = clonePreset(PRESETS[effectiveName] || PRESETS.MEDIUM);
  var currentRenderScale = applied.renderScale;
  var targetRenderScale = applied.renderScale;
  var currentPixelRatio = Math.min(global.devicePixelRatio || 1, applied.pixelRatioCap) * currentRenderScale;

  var rendererRef = null;
  var sceneRef = null;
  var sunRef = null;
  var fillRef = null;
  var hemiRef = null;
  var rimRef = null;
  var accentLightsRef = null;

  // FPS / dyn-res adaptation
  var frameTimes = [];
  var frameAccum = 0;
  var frameCount = 0;
  var lastAdaptAt = 0;
  var lastLevelChangeAt = 0;
  var adaptCooldownMs = 8000;
  var levelCooldownMs = 12000;
  var fpsEma = 60;
  var frameMsEma = 16.7;
  var low1pctMs = 16.7;
  var sortedBuf = [];
  var ADAPT_HYST_DOWN = 28; // sustained below → drop
  var ADAPT_HYST_UP = 54;   // sustained above → raise
  var SCALE_STEP = 0.04;
  var SCALE_MIN = 0.55;
  var SCALE_MAX = 1.0;

  // Feed health (diagnostics only — never a graphics failure)
  var feeds = Object.create(null);
  var FEED_NAMES = [
    'binanceWs', 'binanceVision', 'coingecko', 'defillama', 'backend', 'terra'
  ];
  FEED_NAMES.forEach(function (n) {
    feeds[n] = { state: FEED_STATES.UNAVAILABLE, detail: '', updatedAt: 0 };
  });

  // Counts callback for overlay
  var countsProvider = null;

  // Overlay DOM
  var overlayEl = null;
  var overlayVisible = false;
  var overlayAccum = 0;

  function getEffectiveName() {
    return userMode === 'AUTO' ? autoLevel : userMode;
  }

  function getEffectivePreset() {
    return clonePreset(PRESETS[getEffectiveName()] || PRESETS.MEDIUM);
  }

  function syncAppliedFromEffective() {
    var name = getEffectiveName();
    effectiveName = name;
    var p = PRESETS[name] || PRESETS.MEDIUM;
    applied = clonePreset(p);
    targetRenderScale = applied.renderScale;
    // Don't jump scale instantly — tick() eases toward target
  }

  function classifyHttp(status, errMsg) {
    var msg = String(errMsg || '');
    var s = +status || 0;
    if (!s) {
      var m = /HTTP\s+(\d+)/i.exec(msg);
      if (m) s = +m[1];
    }
    if (s === 429) return FEED_STATES.RATE_LIMITED;
    if (s === 451) return FEED_STATES.CORS_BLOCKED; // geo/legal block — feed diagnostic, not graphics failure
    if (/CORS|Failed to fetch|NetworkError|blocked by CORS/i.test(msg)) return FEED_STATES.CORS_BLOCKED;
    if (s === 0 && /fetch|network|offline/i.test(msg)) return FEED_STATES.OFFLINE;
    if (s >= 500) return FEED_STATES.DEGRADED;
    if (s >= 400) return FEED_STATES.UNAVAILABLE;
    return FEED_STATES.UNAVAILABLE;
  }

  function reportFeed(name, state, detail) {
    if (!name) return;
    var key = String(name);
    if (!feeds[key]) feeds[key] = { state: FEED_STATES.UNAVAILABLE, detail: '', updatedAt: 0 };
    var st = String(state || FEED_STATES.UNAVAILABLE).toUpperCase();
    if (!FEED_STATES[st]) {
      // allow aliases
      if (st === 'OK' || st === 'CONNECTED') st = FEED_STATES.LIVE;
      else if (st === 'ERROR') st = FEED_STATES.OFFLINE;
      else if (st === 'GEO_BLOCKED' || st === 'HTTP_451') st = FEED_STATES.CORS_BLOCKED;
      else if (st === 'HTTP_429') st = FEED_STATES.RATE_LIMITED;
      else st = FEED_STATES.UNAVAILABLE;
    }
    feeds[key].state = st;
    feeds[key].detail = detail != null ? String(detail) : '';
    feeds[key].updatedAt = Date.now();
  }

  function getFeedHealth() {
    var out = {};
    Object.keys(feeds).forEach(function (k) {
      out[k] = Object.assign({}, feeds[k]);
    });
    return out;
  }

  function getLodBand(distance) {
    // Prefer true LOD module (v9.4) when present — hysteresis is per-object via lod.resolveLod
    try {
      if (LB.lod && LB.lod.getLodBand) return LB.lod.getLodBand(distance);
    } catch (_) {}
    var d = +distance || 0;
    var lod = applied.lod || DEFAULT_LOD;
    if (d <= lod.LOD0) return 0;
    if (d <= lod.LOD1) return 1;
    if (d <= lod.LOD2) return 2;
    return 3;
  }

  /**
   * Apply graphics settings to an existing WebGLRenderer — NEVER recreates it.
   */
  function apply(renderer, scene, sun, opts) {
    opts = opts || {};
    rendererRef = renderer || rendererRef;
    sceneRef = scene || sceneRef;
    sunRef = sun || sunRef;
    if (opts.fillLight) fillRef = opts.fillLight;
    if (opts.hemiLight) hemiRef = opts.hemiLight;
    if (opts.rimLight) rimRef = opts.rimLight;
    if (opts.accentLights) accentLightsRef = opts.accentLights;

    syncAppliedFromEffective();
    var p = applied;
    var dpr = global.devicePixelRatio || 1;
    var capped = Math.min(dpr, p.pixelRatioCap);
    targetRenderScale = p.renderScale;
    // Initial apply may set immediately; subsequent AUTO ticks ease
    if (opts.immediate !== false && currentRenderScale === applied.renderScale) {
      currentRenderScale = p.renderScale;
    }
    currentPixelRatio = Math.max(0.5, capped * currentRenderScale);

    if (rendererRef) {
      try {
        if (LB.renderer && typeof LB.renderer.applyPixelRatio === 'function') {
          LB.renderer.applyPixelRatio(rendererRef, currentPixelRatio);
        } else {
          rendererRef.setPixelRatio(currentPixelRatio);
        }
        // Keep buffer size at CSS pixels; pixel ratio carries dyn-res
        rendererRef.setSize(global.innerWidth, global.innerHeight, false);
      } catch (_) {}

      if (p.shadows === 'off') {
        rendererRef.shadowMap.enabled = false;
      } else {
        rendererRef.shadowMap.enabled = true;
        // Basic = hard PCF; soft = PCFSoft
        try {
          var THREE = global.THREE;
          if (THREE) {
            rendererRef.shadowMap.type = (p.shadows === 'soft' && THREE.PCFSoftShadowMap)
              ? THREE.PCFSoftShadowMap
              : (THREE.PCFShadowMap || THREE.BasicShadowMap || THREE.PCFSoftShadowMap);
          }
        } catch (_) {}
      }
      rendererRef.shadowMap.needsUpdate = true;
    }

    if (sunRef) {
      if (p.shadows === 'off') {
        sunRef.castShadow = false;
      } else {
        sunRef.castShadow = true;
        var sz = p.shadowMapSize || 1024;
        try {
          if (sunRef.shadow && sunRef.shadow.mapSize) {
            if (sunRef.shadow.mapSize.x !== sz || sunRef.shadow.mapSize.y !== sz) {
              sunRef.shadow.mapSize.set(sz, sz);
              if (sunRef.shadow.map) {
                sunRef.shadow.map.dispose();
                sunRef.shadow.map = null;
              }
            }
          }
        } catch (_) {}
      }
    }

    // Lighting complexity: scale fill / hemi / rim / accents for PBR (v9.2; Dead Exchange heavier shadows v12.0.85)
    var dxLight = false;
    try { var _q = new URLSearchParams(global.location.search); dxLight = _q.get('deadx') === '1' || _q.get('finrow') === '1'; } catch (_) {}
    if (fillRef) {
      if (p.lightingComplexity === 'low') fillRef.intensity = 0.14;
      else if (p.lightingComplexity === 'medium') fillRef.intensity = 0.2;
      else if (p.lightingComplexity === 'ultra') fillRef.intensity = 0.3;
      else fillRef.intensity = 0.26;
      if (dxLight) fillRef.intensity *= 0.68;
    }
    if (hemiRef) {
      if (p.lightingComplexity === 'low') hemiRef.intensity = 0.62;
      else if (p.lightingComplexity === 'medium') hemiRef.intensity = 0.5;
      else if (p.lightingComplexity === 'ultra') hemiRef.intensity = 0.48;
      else hemiRef.intensity = 0.48;
      if (dxLight) hemiRef.intensity *= 0.70;
    }
    if (rimRef) {
      if (p.lightingComplexity === 'low') rimRef.intensity = 0.08;
      else if (p.lightingComplexity === 'medium') rimRef.intensity = 0.16;
      else if (p.lightingComplexity === 'ultra') rimRef.intensity = 0.22;
      else rimRef.intensity = 0.2;
    }
    if (sunRef && sunRef.isDirectionalLight) {
      if (p.lightingComplexity === 'low') sunRef.intensity = 1.75;
      else if (p.lightingComplexity === 'medium') sunRef.intensity = 1.8;
      else if (p.lightingComplexity === 'ultra') sunRef.intensity = 2.0;
      else sunRef.intensity = 1.9;
    }
    if (accentLightsRef && accentLightsRef.length) {
      var accentScale = 1;
      if (p.lightingComplexity === 'low') accentScale = 0.55;
      else if (p.lightingComplexity === 'medium') accentScale = 0.8;
      else if (p.lightingComplexity === 'ultra') accentScale = 1.15;
      for (var ai = 0; ai < accentLightsRef.length; ai++) {
        var al = accentLightsRef[ai];
        if (!al) continue;
        if (al.userData && al.userData.baseIntensity == null) {
          al.userData.baseIntensity = al.intensity;
        }
        var base = (al.userData && al.userData.baseIntensity != null) ? al.userData.baseIntensity : al.intensity;
        al.intensity = base * accentScale;
      }
    }

    // Keep materials registry quality clamps in sync
    try {
      if (LB.materials && typeof LB.materials.applyQuality === 'function') {
        LB.materials.applyQuality(p.lightingComplexity || p.unitDetail || 'high');
      }
    } catch (_) {}

    // Notify listeners (effects/minimap/etc.)
    try {
      var ev = new CustomEvent('lunc-quality-change', {
        detail: { mode: userMode, effective: getEffectiveName(), preset: getEffectivePreset() }
      });
      global.dispatchEvent(ev);
    } catch (_) {}

    return getState();
  }

  function easeRenderScale(dt) {
    var diff = targetRenderScale - currentRenderScale;
    if (Math.abs(diff) < 0.005) {
      currentRenderScale = targetRenderScale;
      return false;
    }
    var step = Math.min(Math.abs(diff), SCALE_STEP * Math.max(1, dt * 60 * 0.35));
    currentRenderScale += Math.sign(diff) * step;
    return true;
  }

  function pushFrameSample(frameMs) {
    frameTimes.push(frameMs);
    if (frameTimes.length > 120) frameTimes.shift();
    if (frameTimes.length === 1) {
      frameMsEma = frameMs;
    } else {
      frameMsEma = frameMsEma * 0.85 + frameMs * 0.15;
    }
    // Derive FPS directly from frameMsEma so FPS and avg ms never contradict each other
    fpsEma = frameMsEma > 0.1 ? Math.min(240, 1000 / frameMsEma) : 60;
    // approx 1% low (worst frame in recent window, always >= avg frameMsEma)
    if (frameTimes.length >= 6) {
      sortedBuf = frameTimes.slice().sort(function (a, b) { return b - a; });
      var idx = Math.max(0, Math.floor(sortedBuf.length * 0.01));
      low1pctMs = Math.max(frameMsEma, sortedBuf[idx]);
    } else {
      low1pctMs = Math.max(frameMsEma, frameMs);
    }
  }

  function maybeAdaptAuto(now) {
    if (userMode !== 'AUTO') return;
    if (now - lastLevelChangeAt < levelCooldownMs) return;
    if (now - lastAdaptAt < 2500) return;
    lastAdaptAt = now;

    var fps = fpsEma;
    var idx = PRESET_ORDER.indexOf(autoLevel);
    if (idx < 0) idx = 1;

    // Dynamic resolution first (finer grain) before changing preset level
    if (fps < ADAPT_HYST_DOWN && currentRenderScale > SCALE_MIN + 0.02) {
      targetRenderScale = Math.max(SCALE_MIN, targetRenderScale - SCALE_STEP);
    } else if (fps > ADAPT_HYST_UP && currentRenderScale < Math.min(SCALE_MAX, applied.renderScale) - 0.02) {
      targetRenderScale = Math.min(Math.min(SCALE_MAX, applied.renderScale), targetRenderScale + SCALE_STEP);
    }

    // Sustained very low → drop preset (hysteresis: need fps well below)
    if (fps < ADAPT_HYST_DOWN - 4 && targetRenderScale <= SCALE_MIN + 0.03 && idx > 0) {
      autoLevel = PRESET_ORDER[idx - 1];
      lastLevelChangeAt = now;
      syncAppliedFromEffective();
      apply(rendererRef, sceneRef, sunRef, { immediate: false, fillLight: fillRef, hemiLight: hemiRef, rimLight: rimRef, accentLights: accentLightsRef });
      try { updateQualityUi(); } catch (_) {}
      return;
    }
    // Sustained high with scale near preset → raise (AUTO ceiling HIGH; never climb to ULTRA)
    var maxIdx = PRESET_ORDER.indexOf('HIGH');
    if (fps > ADAPT_HYST_UP + 4 && currentRenderScale >= Math.min(SCALE_MAX, applied.renderScale) - 0.02 && idx < maxIdx) {
      autoLevel = PRESET_ORDER[idx + 1];
      lastLevelChangeAt = now;
      syncAppliedFromEffective();
      apply(rendererRef, sceneRef, sunRef, { immediate: false, fillLight: fillRef, hemiLight: hemiRef, rimLight: rimRef, accentLights: accentLightsRef });
      try { updateQualityUi(); } catch (_) {}
    }
  }

  function tick(dt, renderer) {
    if (renderer) rendererRef = renderer;
    // FPS from wall-clock delta (caller must NOT pass sim-capped dt — see battle-engine Math.min(.04) note).
    // Accept real frames up to 10s; skip tab-hidden gaps (>=10s) instead of faking 16.7ms (60 FPS).
    if (dt > 0 && dt < 10) {
      pushFrameSample(dt * 1000);
    }
    frameAccum += dt;
    frameCount++;

    var now = performance.now();
    maybeAdaptAuto(now);

    var changed = easeRenderScale(dt);
    if (changed && rendererRef) {
      var dpr = global.devicePixelRatio || 1;
      var capped = Math.min(dpr, applied.pixelRatioCap);
      currentPixelRatio = Math.max(0.5, capped * currentRenderScale);
      try {
        if (LB.renderer && typeof LB.renderer.applyPixelRatio === 'function') {
          LB.renderer.applyPixelRatio(rendererRef, currentPixelRatio);
        } else {
          rendererRef.setPixelRatio(currentPixelRatio);
        }
      } catch (_) {}
    }

    if (overlayVisible) {
      overlayAccum += dt;
      if (overlayAccum >= 0.5) {
        overlayAccum = 0;
        refreshOverlay();
      }
    }
  }

  function setMode(mode) {
    var m = String(mode || 'AUTO').toUpperCase();
    if (m !== 'AUTO' && !PRESETS[m]) m = 'AUTO';
    userMode = m;
    writeStoredMode(m);
    if (m === 'AUTO') {
      autoLevel = pickInitialAuto(rendererRef);
    }
    syncAppliedFromEffective();
    currentRenderScale = applied.renderScale;
    targetRenderScale = applied.renderScale;
    apply(rendererRef, sceneRef, sunRef, { immediate: true, fillLight: fillRef, hemiLight: hemiRef, rimLight: rimRef, accentLights: accentLightsRef });
    updateQualityUi();
    return getState();
  }

  function getState() {
    return {
      mode: userMode,
      effective: getEffectiveName(),
      label: userMode === 'AUTO' ? ('AUTO · ' + getEffectiveName()) : getEffectiveName(),
      preset: getEffectivePreset(),
      renderScale: +currentRenderScale.toFixed(3),
      targetRenderScale: +targetRenderScale.toFixed(3),
      pixelRatio: +currentPixelRatio.toFixed(3),
      fps: +fpsEma.toFixed(1),
      frameMs: +frameMsEma.toFixed(2),
      low1pctMs: +low1pctMs.toFixed(2),
      feeds: getFeedHealth()
    };
  }

  function setCountsProvider(fn) {
    countsProvider = typeof fn === 'function' ? fn : null;
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement('div');
    overlayEl.id = 'perfOverlay';
    overlayEl.className = 'perf-overlay';
    overlayEl.setAttribute('aria-hidden', 'true');
    overlayEl.innerHTML =
      '<div class="perf-title">PERF · ' + ((LB.config && LB.config.BUILD) || 'v12') + '</div>' +
      '<div class="perf-section" id="perfGfx"></div>' +
      '<div class="perf-section" id="perfAssets"></div>' +
      '<div class="perf-section perf-feeds" id="perfFeeds"></div>';
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function refreshOverlay() {
    if (!overlayEl) return;
    var st = getState();
    var info = (rendererRef && rendererRef.info) ? rendererRef.info : null;
    var counts = countsProvider ? (countsProvider() || {}) : {};
    var gfx = document.getElementById('perfGfx');
    var feedEl = document.getElementById('perfFeeds');
    if (gfx) {
      var rs = (LB.renderer && LB.renderer.getState) ? LB.renderer.getState() : null;
      var gpuAvail = rs ? rs.webgpuAvailable : null;
      var gpuLabel = gpuAvail === true ? 'yes' : (gpuAvail === false ? 'no' : 'unknown');
      var activeBackend = (rs && rs.activeBackend) || LB.activeRendererBackend || 'webgl';
      var preferLabel = (rs && rs.rendererType) || (rs && rs.preferResolved) || 'webgl';
      var fb = (rs && rs.fallbackReason) || LB.rendererFallbackReason || '';
      if (fb && fb.length > 72) fb = fb.slice(0, 69) + '…';
      var infoSrc = info;
      if (!infoSrc && LB.renderer && LB.renderer.getInfo) infoSrc = LB.renderer.getInfo(rendererRef);
      var stallHtml = '';
      try {
        if (LB.stall && LB.stall.getGpuStats) {
          var gs = LB.stall.getGpuStats();
          var sc = LB.stall.getLastScene && LB.stall.getLastScene();
          var gpart = gs.supported
            ? ('GPU <b>' + (gs.lastMs != null ? (+gs.lastMs).toFixed(2) : '…') + 'ms</b> · CPU submit <b>' + (gs.cpuSubmitMs != null ? (+gs.cpuSubmitMs).toFixed(2) : '—') + 'ms</b>')
            : 'GPU <b>n/a</b>';
          var vpart = sc ? (' · visMesh <b>' + sc.visibleMeshes + '</b>/' + sc.meshes + ' · near/far <b>' + sc.nearMeshes + '</b>/<b>' + sc.farMeshes + '</b>') : '';
          stallHtml = '<div>' + gpart + vpart + '</div>';
        }
      } catch (_) { stallHtml = ''; }
      gfx.innerHTML =
        '<div>FPS <b>' + st.fps.toFixed(0) + '</b> · avg <b>' + st.frameMs.toFixed(1) + 'ms</b> · 1%low≈ <b>' + st.low1pctMs.toFixed(1) + 'ms</b></div>' +
        '<div>Tier <b>' + st.label + '</b> · Scale <b>' + st.renderScale.toFixed(2) + '</b> · dPR <b>' + (global.devicePixelRatio || 1).toFixed(2) + ' → ' + st.pixelRatio.toFixed(2) + '</b></div>' +
        '<div>Renderer prefer <b>' + preferLabel + '</b> · Active <b>' + activeBackend + '</b></div>' +
        '<div>WebGPU available <b>' + gpuLabel + '</b></div>' +
        (fb ? '<div>Fallback <b>' + String(fb).replace(/[<>]/g, '') + '</b></div>' : '') +
        '<div>Calls <b>' + (infoSrc && infoSrc.render ? infoSrc.render.calls : '—') + '</b> · Tris <b>' + (infoSrc && infoSrc.render ? infoSrc.render.triangles : '—') + '</b>' +
        ' · Pts <b>' + (infoSrc && infoSrc.render && infoSrc.render.points != null ? infoSrc.render.points : '—') + '</b>' +
        ' · Lines <b>' + (infoSrc && infoSrc.render && infoSrc.render.lines != null ? infoSrc.render.lines : '—') + '</b></div>' +
        '<div>Prog <b>' + (infoSrc && infoSrc.programs ? infoSrc.programs.length : '—') + '</b>' +
        ' · Tex <b>' + (infoSrc && infoSrc.memory ? infoSrc.memory.textures : '—') + '</b> · Geo <b>' + (infoSrc && infoSrc.memory ? infoSrc.memory.geometries : '—') + '</b>' +
        ' · autoReset <b>' + (infoSrc ? (infoSrc.autoReset !== false ? 'on' : 'off') : '—') + '</b></div>' +
        '<div>Units <b>' + (counts.units != null ? counts.units : '—') + '</b> · Proj <b>' + (counts.projectiles != null ? counts.projectiles : '—') + '</b></div>' +
        '<div>Parts <b>' + (counts.particles != null ? counts.particles : '—') + '</b> · Expl <b>' + (counts.explosions != null ? counts.explosions : '—') + '</b> · Smoke <b>' + (counts.smoke != null ? counts.smoke : '—') + '</b></div>' +
        '<div>Mats <b>' + (counts.materials != null ? counts.materials : (LB.materials && LB.materials.count ? LB.materials.count() : '—')) + '</b>' +
        (counts.materialsShared != null ? (' · shared <b>' + counts.materialsShared + '</b>') : '') + '</div>' +
        stallHtml +
        '<div>Minimap <b>' + (st.preset.minimapHz || '—') + ' Hz</b></div>';
    }
    var assetsEl = document.getElementById('perfAssets');
    if (assetsEl) {
      var aMode = '—', loaded = '—', failed = '—', pending = '—', tris = '—';
      var glbSp = '—', procSp = '—', spawnNote = '';
      var lodLine = 'LOD0–3 —';
      try {
        if (LB.assets && LB.assets.getStats) {
          var as = LB.assets.getStats();
          aMode = as.effectiveMode || as.mode || '—';
          loaded = as.loaded != null ? as.loaded : (as.assetsLoaded != null ? as.assetsLoaded : '—');
          failed = as.failed != null ? as.failed : '—';
          pending = as.pending != null ? as.pending : '—';
          tris = as.approxTris != null ? as.approxTris : '—';
          glbSp = as.glbSpawned != null ? as.glbSpawned : (as.gltfSpawns != null ? as.gltfSpawns : 0);
          try {
            if (LB.v11 && LB.v11.getStats) {
              var vs = LB.v11.getStats();
              if (vs && vs.loaded) glbSp += (vs.soldiers | 0) + (vs.tanks | 0) + (vs.ifv | 0) + (vs.technicals | 0) + (vs.mortars | 0);
            }
            if (LB.realismModels && LB.realismModels.getStats) {
              var rs = LB.realismModels.getStats();
              if (rs && rs.soldiersLoaded) glbSp += (rs.soldiersActive | 0);
            }
          } catch (_) {}
          procSp = as.proceduralSpawned != null ? as.proceduralSpawned : (as.proceduralSpawns != null ? as.proceduralSpawns : 0);
          if (as.spawnNote) spawnNote = String(as.spawnNote);
        }
        if (LB.lod && LB.lod.getCounts) {
          var lc = LB.lod.getCounts();
          lodLine = 'LOD0 <b>' + lc.lod0 + '</b> · LOD1 <b>' + lc.lod1 + '</b> · LOD2 <b>' + lc.lod2 + '</b> · LOD3 <b>' + lc.lod3 + '</b>' +
            ' · cull <b>' + (lc.culled || 0) + '</b>';
        }
      } catch (_) {}
      assetsEl.innerHTML =
        '<div class="perf-feed-title">ASSETS</div>' +
        '<div>Mode <b>' + String(aMode).replace(/[<>]/g, '') + '</b></div>' +
        '<div>ASSETS LOADED (cache) <b>' + loaded + '</b> · fail <b>' + failed + '</b> · pend <b>' + pending + '</b></div>' +
        '<div>ASSETS SPAWNED · GLB <b>' + glbSp + '</b> · procedural <b>' + procSp + '</b></div>' +
        '<div>Approx tris (cached) <b>' + tris + '</b></div>' +
        '<div>' + lodLine + '</div>' +
        (spawnNote ? '<div class="micro">' + spawnNote.replace(/[<>]/g, '') + '</div>' : '');
    }
    if (feedEl) {
      var fh = st.feeds;
      var lines = ['<div class="perf-feed-title">FEEDS (diagnostics)</div>'];
      var labels = {
        binanceWs: 'Binance WS',
        binanceVision: 'Binance Vision REST',
        coingecko: 'CoinGecko',
        defillama: 'DefiLlama',
        backend: 'Backend/API',
        terra: 'Terra feeds'
      };
      Object.keys(labels).forEach(function (k) {
        var f = fh[k] || { state: 'UNAVAILABLE', detail: '' };
        lines.push(
          '<div class="feed-row state-' + f.state + '"><span>' + labels[k] + '</span><b>' + f.state + '</b>' +
          (f.detail ? ' <i>' + f.detail.replace(/[<>]/g, '') + '</i>' : '') + '</div>'
        );
      });
      // any extra feeds
      Object.keys(fh).forEach(function (k) {
        if (labels[k]) return;
        var f = fh[k];
        lines.push('<div class="feed-row state-' + f.state + '"><span>' + k + '</span><b>' + f.state + '</b></div>');
      });
      feedEl.innerHTML = lines.join('');
    }
  }

  function setOverlayVisible(on) {
    overlayVisible = !!on;
    ensureOverlay();
    overlayEl.classList.toggle('visible', overlayVisible);
    overlayEl.setAttribute('aria-hidden', overlayVisible ? 'false' : 'true');
    if (overlayVisible) refreshOverlay();
    try { localStorage.setItem(PERF_KEY, overlayVisible ? '1' : '0'); } catch (_) {}
  }

  function toggleOverlay() {
    setOverlayVisible(!overlayVisible);
  }

  function updateQualityUi() {
    var label = document.getElementById('qualityLabel');
    var chip = document.getElementById('qualityChip');
    var sel = document.getElementById('qualitySelect');
    var st = getState();
    if (label) label.textContent = st.label;
    if (chip) chip.textContent = st.label;
    if (sel && sel.value !== userMode) sel.value = userMode;
  }

  function mountQualityUi() {
    if (document.getElementById('qualityPicker')) return;
    // Fixed top-right — must stay above minimap/statusTray (was occluded in tray)
    var wrap = document.createElement('div');
    wrap.id = 'qualityPicker';
    wrap.className = 'quality-picker quality-picker-fixed';
    wrap.innerHTML =
      '<button type="button" id="qualityGear" class="quality-gear" title="Graphics quality" aria-label="Graphics quality" aria-expanded="false">⚙</button>' +
      '<span class="quality-chip" id="qualityChip" aria-hidden="true">AUTO</span>' +
      '<div class="quality-menu" id="qualityMenu" hidden>' +
      '<label class="quality-menu-label">Graphics</label>' +
      '<select id="qualitySelect" aria-label="Graphics quality mode">' +
      '<option value="AUTO">AUTO (recommended)</option>' +
      '<option value="LOW">LOW</option>' +
      '<option value="MEDIUM">MEDIUM</option>' +
      '<option value="HIGH">HIGH</option>' +
      '<option value="ULTRA">ULTRA</option>' +
      '</select>' +
      '<div class="quality-active" id="qualityLabel">AUTO · MEDIUM</div>' +
      '</div>';
    document.body.appendChild(wrap);

    var gear = document.getElementById('qualityGear');
    var menu = document.getElementById('qualityMenu');
    var sel = document.getElementById('qualitySelect');
    gear.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var open = menu.hasAttribute('hidden');
      if (open) {
        menu.removeAttribute('hidden');
        gear.setAttribute('aria-expanded', 'true');
      } else {
        menu.setAttribute('hidden', '');
        gear.setAttribute('aria-expanded', 'false');
      }
    });
    sel.value = userMode;
    sel.addEventListener('change', function () {
      setMode(sel.value);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!wrap.contains(e.target)) {
        menu.setAttribute('hidden', '');
        gear.setAttribute('aria-expanded', 'false');
      }
    });
    updateQualityUi();
  }

  function initBootstrap() {
    // AUTO initial pick before renderer exists uses HW only
    if (userMode === 'AUTO') {
      autoLevel = pickInitialAuto(null);
    }
    syncAppliedFromEffective();
    currentRenderScale = applied.renderScale;
    targetRenderScale = applied.renderScale;

    function onReady() {
      mountQualityUi();
      if (wantPerfOverlay()) setOverlayVisible(true);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', onReady);
    } else {
      onReady();
    }

    addEventListener('keydown', function (e) {
      if (e.code === 'KeyP' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var t = e.target;
        var tag = t && t.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
        e.preventDefault();
        toggleOverlay();
      }
    });
  }

  // Caps helper for effects.js
  function getEffectCaps() {
    var p = applied;
    return {
      projectiles: p.projectiles,
      particles: p.particles,
      explosions: p.explosions,
      smoke: p.smoke,
      scorches: p.scorches,
      debris: p.debris,
      aftermath: p.aftermath,
      shockwaves: p.shockwaves,
      effectDurationScale: p.effectDurationScale
    };
  }

  function getDensityScale() {
    return {
      env: applied.envDensity,
      vegetation: applied.vegetationDensity,
      structure: applied.structureDetail === 'low' ? 0.55
        : applied.structureDetail === 'medium' ? 0.75
        : applied.structureDetail === 'high' ? 0.9 : 1
    };
  }

  // Public API
  var api = {
    version: 'v12.0.103',
    getEffectiveName: getEffectiveName,
    MODES: MODES,
    PRESETS: PRESETS,
    FEED_STATES: FEED_STATES,
    STORAGE_KEY: STORAGE_KEY,
    apply: apply,
    tick: tick,
    getState: getState,
    setMode: setMode,
    getEffectivePreset: getEffectivePreset,
    getLodBand: getLodBand,
    reportFeed: reportFeed,
    classifyHttp: classifyHttp,
    getFeedHealth: getFeedHealth,
    getEffectCaps: getEffectCaps,
    getDensityScale: getDensityScale,
    setCountsProvider: setCountsProvider,
    setOverlayVisible: setOverlayVisible,
    toggleOverlay: toggleOverlay,
    updateQualityUi: updateQualityUi,
    pickInitialAuto: pickInitialAuto,
    hardwareScore: hardwareScore,
    /** v9 hooks — documented, no-op stubs for post-FX / texture LOD pipelines */
    postFxHooks: function () { return (applied.postFxHooks || {}); },
    textureLodHooks: function () { return (applied.textureLodHooks || {}); }
  };

  LB.quality = api;
  initBootstrap();
})(window);
