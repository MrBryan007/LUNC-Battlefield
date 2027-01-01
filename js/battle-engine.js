(() => {
    'use strict';

    // =====================================================
    // LUNC ECOSYSTEM BATTLEFIELD v10 — post-FX, atmosphere, IBL, Commander game layer, SFX
    // (v9.4.8 stall diagnostics + LOD/assets preserved)
    // v8.1–v8.8 + v9.1–v9.3 preserved; LOD + asset diagnostics (procedural SAFE FALLBACK)
    // Original procedural art only. No third-party game assets.
    // Graphics-only: never alter market / Battle Strength / liq / burn math.
    // =====================================================

    const tokens = {
      LUNC:  { name: 'LUNC/USDT', base: 0.00005122, color: 0x49d39a, hasBurns: true,  decimals: 8, symbol: 'luncusdt', futures: '1000luncusdt', gecko: 'terra-luna' },
      USTC:  { name: 'USTC/USDT', base: 0.00514,    color: 0x56b9d1, hasBurns: false, decimals: 5, symbol: 'ustcusdt', futures: 'ustcusdt', gecko: 'terrausd' },
      JURIS: { name: 'JURIS',     base: 0.00000245, color: 0xa791dc, hasBurns: false, decimals: 8, symbol: null, futures: null, gecko: 'juris-protocol' }
    };

    const SRC = { GECKO: 'coingecko', BINANCE: 'binance', LLAMA: 'llama', SIM: 'sim', BRIDGE: 'bridge', API: 'api', HOST: 'host', UNKNOWN: 'unknown' };
    // v12.0.53: while an online guest follows the host's market, its own feeds and drift are paused (see LUNCBattle.netplay)
    const remoteMkt = { on: false, live: false, label: 'Host' };
    let current = 'LUNC';
    let price = tokens[current].base;
    let lastPrice = price;
    let rangeLow = price * 0.92;
    let rangeHigh = price * 1.08;
    let buyWall = 1.8;
    let sellWall = 1.6;
    let momentum = 0;
    let targetX = 0;
    let lastRebuild = 0;
    let isLive = false;
    let priceHistory = [];
    let priceSource = SRC.SIM;
    let depthSource = SRC.SIM; // SIM | BINANCE | API
    let depthVendorLabel = 'Unavailable'; // truthful UI label
    let lastPriceTs = Date.now();
    let lastDepthTs = 0;
    let restDepthTimer = null;
    let cameraShake = 0;
    let audioCtx = null;

    const $ = id => document.getElementById(id);
    const feedEl = $('feed');

    function reportQFeed(name, state, detail) {
      try {
        if (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.reportFeed) {
          LUNCBattle.quality.reportFeed(name, state, detail);
        }
      } catch (_) {}
    }
    function classifyFeedHttp(status, errMsg) {
      try {
        if (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.classifyHttp) {
          return LUNCBattle.quality.classifyHttp(status, errMsg);
        }
      } catch (_) {}
      return 'UNAVAILABLE';
    }

    function pushFeed(text, type = '') {
      if (window.LUNCBattle && LUNCBattle.warRoom && typeof LUNCBattle.warRoom.pushText === 'function') {
        LUNCBattle.warRoom.pushText(text, type);
        return;
      }
      if (!feedEl) return;
      const div = document.createElement('div');
      div.className = 'feed-item ' + type;
      div.textContent = text;
      feedEl.prepend(div);
      while (feedEl.children.length > 18) feedEl.lastChild.remove();
    }

    function fmtUsd(v) {
      if (!(v >= 0)) return '$—';
      if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
      if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
      if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
      return '$' + Math.round(v);
    }

    function initAudio() {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    function playTone(freq, dur=.12, type='sine', vol=.035) {
      if (!audioCtx) return;
      try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type; osc.frequency.value = freq; gain.gain.value = vol;
        osc.connect(gain); gain.connect(audioCtx.destination); osc.start();
        gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + dur);
        osc.stop(audioCtx.currentTime + dur);
      } catch (_) {}
    }
    const playBurn = () => { playTone(190,.3,'sawtooth',.035); setTimeout(()=>playTone(315,.22,'triangle',.03),75); };
    const playLiq = () => playTone(155,.12,'square',.025);
    const playVictory = bull => { playTone(bull?410:145,.16,'triangle',.045); setTimeout(()=>playTone(bull?520:108,.26,'sine',.035),110); };
    document.body.addEventListener('pointerdown', initAudio, { once: true });

    // -------------------- Scene --------------------
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c140e);
    scene.fog = new THREE.Fog(0x121a12, 48, 132);

    const stallMod = (window.LUNCBattle && LUNCBattle.stall) ? LUNCBattle.stall : null;
    const mobileGfx = innerWidth < 760 || /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '');

    const camera = new THREE.PerspectiveCamera(mobileGfx ? 48 : 43, innerWidth / innerHeight, .1, 900);
    camera.position.set(0, mobileGfx ? 25 : 27, mobileGfx ? 40 : 55); // v10: lower cinematic 3/4 angle — horizon + sky visible

    // v9.1: renderer abstraction — default WebGL (r128), optional WebGPU try/fallback
    let rendererHandle = null;
    let rendererBackend = 'webgl';
    let rendererFallbackReason = null;
    const wantAA = !mobileGfx && !(stallMod && stallMod.flags && stallMod.flags.aaOff);
    const powerPref = mobileGfx ? 'default' : 'high-performance';
    if (window.LUNCBattle && LUNCBattle.renderer && typeof LUNCBattle.renderer.create === 'function') {
      rendererHandle = LUNCBattle.renderer.create({
        THREE: THREE,
        antialias: wantAA,
        powerPreference: powerPref
      });
    } else {
      rendererHandle = {
        renderer: new THREE.WebGLRenderer({ antialias: wantAA, powerPreference: powerPref }),
        backend: 'webgl',
        webgpuAvailable: null,
        fallbackReason: 'LUNCBattle.renderer missing — direct WebGLRenderer',
        capabilities: null,
        dispose: function () {}
      };
    }
    const renderer = rendererHandle.renderer;
    rendererBackend = rendererHandle.backend || 'webgl';
    rendererFallbackReason = rendererHandle.fallbackReason || null;
    window.LUNCBattle = window.LUNCBattle || {};
    LUNCBattle.activeRendererBackend = rendererBackend;
    LUNCBattle.rendererFallbackReason = rendererFallbackReason;
    renderer.setSize(innerWidth, innerHeight);
    // v8.8/v9.1: pixel ratio + shadowMap via quality.apply (never recreate renderer)
    // Shadow / encoding / toneMapping are WebGLRenderer APIs — safe on default path
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = true;
      if (THREE.PCFSoftShadowMap) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    if ('outputEncoding' in renderer && THREE.sRGBEncoding != null) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    // v9.2: ACES retained but exposure restrained for MeshStandard PBR readability
    if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping != null) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const deadxMode = new URLSearchParams(location.search).get('deadx') === '1' || new URLSearchParams(location.search).get('finrow') === '1';
      renderer.toneMappingExposure = deadxMode ? (mobileGfx ? 0.80 : 0.84) : 1.0; // v12.0.85: Dead Exchange moody exposure
    }
    document.body.insertBefore(renderer.domElement, document.body.firstChild);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = .06;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2.35;
    controls.minPolarAngle = Math.PI / 4.3;
    controls.minDistance = 23;
    controls.maxDistance = 82;
    controls.target.set(0, 1.2, 0);

    const keys = {};
    let cameraCtrl = null;
    let minimapApi = null;
    addEventListener('keydown', e => {
      keys[e.code] = true;
      if (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD' ||
          e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (cameraCtrl) cameraCtrl.notifyUserInput();
      }
    });
    addEventListener('keyup', e => keys[e.code] = false);

    // v9.2 lighting foundation — sun / hemi / fill / rim / faction accents (quality-scaled)
    const deadxRig = new URLSearchParams(location.search).get('deadx') === '1' || new URLSearchParams(location.search).get('finrow') === '1';
    const hemi = new THREE.HemisphereLight(deadxRig ? 0x627890 : 0xb4cbe6, deadxRig ? 0x131a21 : 0x3a3222, deadxRig ? 0.36 : 0.52);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(deadxRig ? 0xc8d9ea : 0xffdcae, deadxRig ? 2.15 : 2.3);
    sun.position.set(deadxRig ? -42 : -38, deadxRig ? 30 : 36, deadxRig ? 22 : 18); // deeper shadows in Dead Exchange
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    // v9.4.5: tighter shadow frustum — fewer casters in map, close visuals intact
    sun.shadow.camera.left = -48; sun.shadow.camera.right = 48; sun.shadow.camera.top = 34; sun.shadow.camera.bottom = -34;
    sun.shadow.camera.near = 5; sun.shadow.camera.far = 130; sun.shadow.bias = -.0006; sun.shadow.normalBias = 0.045; sun.shadow.radius = 3;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(deadxRig ? 0x3b4f66 : 0x7aa0c8, deadxRig ? 0.16 : 0.26);
    fill.position.set(38, 16, -30);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(deadxRig ? 0x7d99b5 : 0xffe6c4, deadxRig ? 0.16 : 0.2);
    rim.position.set(12, 28, 40);
    scene.add(rim);

    // Faction accent points — softer with PBR so bases read without blooming
    const bullLight = new THREE.PointLight(tokens[current].color, 0.85, 42);
    bullLight.position.set(-34, 7, 0);
    bullLight.userData.baseIntensity = 0.85;
    scene.add(bullLight);
    const bearLight = new THREE.PointLight(0xe4675f, 0.75, 42);
    bearLight.position.set(34, 7, 0);
    bearLight.userData.baseIntensity = 0.75;
    scene.add(bearLight);

    // v8.8/v9.2 quality bootstrap (AUTO default; localStorage preference)
    if (window.LUNCBattle && LUNCBattle.quality) {
      LUNCBattle.quality.apply(renderer, scene, sun, {
        fillLight: fill,
        hemiLight: hemi,
        rimLight: rim,
        accentLights: [bullLight, bearLight],
        immediate: true
      });
    } else {
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.35 : 1.8));
    }

    // v10 post-processing (bloom / FXAA or MSAA / grade / vignette). LOW tier = off (v9 direct path).
    const postfx = (window.LUNCBattle && LUNCBattle.postfx && !(stallMod && stallMod.flags && (stallMod.flags.norender || stallMod.flags.canvas)))
      ? LUNCBattle.postfx.init({ THREE, renderer })
      : null;
    function drawFrame() {
      // v11.3: medics run after the sim step so their position overrides win this frame
      if (window.LUNCBattle && LUNCBattle.medics) { try { LUNCBattle.medics.update(); } catch (e) { if (!drawFrame._mdErr) { drawFrame._mdErr = 1; console.warn('[medics]', e); } } }
      // v11: realistic unit skin layer (visual only) — sync instanced models to unit transforms
      if (window.LUNCBattle && LUNCBattle.v11 && LUNCBattle.v11.update) {
        try { LUNCBattle.v11.update(); } catch (e) { if (!drawFrame._v11Err) { drawFrame._v11Err = 1; console.warn('[v11]', e); } }
      }
      if (window.LUNCBattle && LUNCBattle.fires && LUNCBattle.fires.update) {   // v12.0.19 fires that burn out over minutes
        try { LUNCBattle.fires.update(); } catch (e) { if (!drawFrame._fireErr) { drawFrame._fireErr = 1; console.warn('[fires]', e); } }
      }
      if (window.LUNCBattle && LUNCBattle.tracks && LUNCBattle.tracks.update) {   // v12.0.36 tread marks that persist under vehicles
        try { LUNCBattle.tracks.update(); } catch (e) { if (!drawFrame._trkErr) { drawFrame._trkErr = 1; console.warn('[tracks]', e); } }
      }
      if (window.LUNCBattle && LUNCBattle.contactShadows && LUNCBattle.contactShadows.update) {   // v12.0.72 sun-angle contact shadows under the armies
        try { LUNCBattle.contactShadows.update(); } catch (e) { if (!drawFrame._csErr) { drawFrame._csErr = 1; console.warn('[contact-shadows]', e); } }
      }
      if (window.LUNCBattle && LUNCBattle.rainMud && LUNCBattle.rainMud.update) {   // v12.0.57 rain and mud on the armies, puddles
        try { LUNCBattle.rainMud.update(); } catch (e) { if (!drawFrame._mudErr) { drawFrame._mudErr = 1; console.warn('[rain-mud]', e); } }
      }
      if (window.LUNCBattle && LUNCBattle.craters && LUNCBattle.craters.update) {
        try { LUNCBattle.craters.update(); } catch (e) { if (!drawFrame._crErr) { drawFrame._crErr = 1; console.warn('[craters]', e); } }
      }
      // v12 (starter): GLB skins for structures + aircraft (visual only, procedural fallback)
      if (window.LUNCBattle && LUNCBattle.v12 && LUNCBattle.v12.update) {
        try { LUNCBattle.v12.update(); } catch (e) { if (!drawFrame._v12Err) { drawFrame._v12Err = 1; console.warn('[v12]', e); } }
      }
      // v12: theaters of war (wide world, naval + air theaters, fly camera); visual sim only
      if (window.LUNCBattle && LUNCBattle.theaters && LUNCBattle.theaters.update) {
        try { LUNCBattle.theaters.update(); } catch (e) { if (!drawFrame._thErr) { drawFrame._thErr = 1; console.warn('[theaters]', e); } }
        if (LUNCBattle.wind) { try { LUNCBattle.wind.update(); } catch (e) { if (!drawFrame._wdErr) { drawFrame._wdErr = 1; console.warn('[wind]', e); } } }   // v12.0.64 shared wind + windsocks
        if (LUNCBattle.hqBanners) { try { LUNCBattle.hqBanners.update(); } catch (e) { if (!drawFrame._hbErr) { drawFrame._hbErr = 1; console.warn('[hqBanners]', e); } } }   // v12.0.32
        if (LUNCBattle.navalDetail) { try { LUNCBattle.navalDetail.update(); } catch (e) { if (!drawFrame._ndErr) { drawFrame._ndErr = 1; console.warn('[navalDetail]', e); } } }   // v12.0.30
        if (LUNCBattle.v12extras) { try { LUNCBattle.v12extras.update(); } catch (e) { if (!drawFrame._exErr) { drawFrame._exErr = 1; console.warn('[v12-extras]', e); } } }
        if (LUNCBattle.skyLight) { try { LUNCBattle.skyLight.update(); } catch (e) { if (!drawFrame._skyErr) { drawFrame._skyErr = 1; console.warn('[skylight]', e); } } }   // v12.0.51 sun path, sky colour, night lights
        if (LUNCBattle.uav) { try { LUNCBattle.uav.update(); } catch (e) { if (!drawFrame._uavErr) { drawFrame._uavErr = 1; console.warn('[uav]', e); } } }
        if (LUNCBattle.asw) { try { LUNCBattle.asw.update(); } catch (e) { if (!drawFrame._aswErr) { drawFrame._aswErr = 1; console.warn('[asw]', e); } } }
        if (LUNCBattle.ridge) { try { LUNCBattle.ridge.update(); } catch (e) { if (!drawFrame._ridgeErr) { drawFrame._ridgeErr = 1; console.warn('[ridge]', e); } } }
        if (LUNCBattle.supply) { try { LUNCBattle.supply.update(); } catch (e) { if (!drawFrame._supErr) { drawFrame._supErr = 1; console.warn('[supply]', e); } } }
        if (LUNCBattle.economy) { try { LUNCBattle.economy.update(); } catch (e) { if (!drawFrame._ecoErr) { drawFrame._ecoErr = 1; console.warn('[economy]', e); } } }
        if (LUNCBattle.tech) { try { LUNCBattle.tech.update(); } catch (e) { if (!drawFrame._techErr) { drawFrame._techErr = 1; console.warn('[tech]', e); } } }
        if (LUNCBattle.hqUpgrades) { try { LUNCBattle.hqUpgrades.update(); } catch (e) { if (!drawFrame._hquErr) { drawFrame._hquErr = 1; console.warn('[hq-upgrades]', e); } } }   // v12.0.80
        if (LUNCBattle.flares) { try { LUNCBattle.flares.update(); } catch (e) { if (!drawFrame._flrErr) { drawFrame._flrErr = 1; console.warn('[flares]', e); } } }   // v12.0.81
        if (LUNCBattle.forts) { try { LUNCBattle.forts.update(); } catch (e) { if (!drawFrame._fortErr) { drawFrame._fortErr = 1; console.warn('[forts]', e); } } }
        if (LUNCBattle.lines) { try { LUNCBattle.lines.update(); } catch (e) { if (!drawFrame._lnErr) { drawFrame._lnErr = 1; console.warn('[lines]', e); } } }
        if (LUNCBattle.squads) { try { LUNCBattle.squads.update(); } catch (e) { if (!drawFrame._sqErr) { drawFrame._sqErr = 1; console.warn('[squads]', e); } } }
        if (LUNCBattle.smoke) { try { LUNCBattle.smoke.update(); } catch (e) { if (!drawFrame._smkErr) { drawFrame._smkErr = 1; console.warn('[smoke]', e); } } }   // v12.0.65 smoke screens
        if (LUNCBattle.soundscape) { try { LUNCBattle.soundscape.update(); } catch (e) { if (!drawFrame._sndErr) { drawFrame._sndErr = 1; console.warn('[soundscape]', e); } } }
        if (LUNCBattle.wxCombat) { try { LUNCBattle.wxCombat.update(); } catch (e) { if (!drawFrame._wxErr) { drawFrame._wxErr = 1; console.warn('[wx-combat]', e); } } }
        if (LUNCBattle.fow) { try { LUNCBattle.fow.update(); } catch (e) { if (!drawFrame._fowErr) { drawFrame._fowErr = 1; console.warn('[fow]', e); } } }
        if (LUNCBattle.fowGhosts) { try { LUNCBattle.fowGhosts.update(); } catch (e) { if (!drawFrame._fghErr) { drawFrame._fghErr = 1; console.warn('[fow-ghosts]', e); } } }   // v12.0.82
        if (LUNCBattle.contacts) { try { LUNCBattle.contacts.update(); } catch (e) { if (!drawFrame._ctErr) { drawFrame._ctErr = 1; console.warn('[contacts]', e); } } }   // v12.0.83
        if (LUNCBattle.powerups) { try { LUNCBattle.powerups.update(); } catch (e) { if (!drawFrame._puErr) { drawFrame._puErr = 1; console.warn('[powerups]', e); } } }   // v12.0.42
        if (LUNCBattle.brevity) { try { LUNCBattle.brevity.update(); } catch (e) { if (!drawFrame._bErr) { drawFrame._bErr = 1; console.warn('[brevity]', e); } } }   // v12.0.40
        if (LUNCBattle.voice) { try { LUNCBattle.voice.update(); } catch (e) { if (!drawFrame._vErr) { drawFrame._vErr = 1; console.warn('[voice]', e); } } }
        if (LUNCBattle.baseInvasion) { try { LUNCBattle.baseInvasion.update(); } catch (e) { if (!drawFrame._invErr) { drawFrame._invErr = 1; console.warn('[invasion]', e); } } }
      }
      if (window.LUNCBattle && LUNCBattle.dustTrails && LUNCBattle.dustTrails.update) {   // v12.0.74 dust off moving armour + rotor downwash (after wind / rain-mud)
        try { LUNCBattle.dustTrails.update(); } catch (e) { if (!drawFrame._dtErr) { drawFrame._dtErr = 1; console.warn('[dust-trails]', e); } }
      }
      if (window.LUNCBattle && LUNCBattle.lightShafts && LUNCBattle.lightShafts.update) {   // v12.0.73 volumetric light shafts at night — after skyLight + baseInvasion so the beams match this frame's searchlight sweep
        try { LUNCBattle.lightShafts.update(); } catch (e) { if (!drawFrame._lsErr) { drawFrame._lsErr = 1; console.warn('[light-shafts]', e); } }
      }
      // v11.3: Mini Nuke cinematic owns the camera while active (runs even while paused)
      if (window.LUNCBattle && LUNCBattle.cutscene && LUNCBattle.cutscene.isActive()) {
        try { LUNCBattle.cutscene.update(); } catch (e) { console.warn('[cutscene]', e); LUNCBattle.cutscene.skip(); }
      }
      if (window.LUNCBattle && LUNCBattle.photoMode && LUNCBattle.photoMode.isActive && LUNCBattle.photoMode.isActive()) {
        LUNCBattle.photoMode.render(renderer, scene, camera);
      } else if (postfx && postfx.isActive()) postfx.render(scene, camera);
      else renderer.render(scene, camera);
    }

    // Shared PBR material factory → LUNCBattle.materials registry
    if (window.LUNCBattle && LUNCBattle.materials && LUNCBattle.materials.init) {
      LUNCBattle.materials.init(THREE);
      try {
        const qp = LUNCBattle.quality && LUNCBattle.quality.getEffectivePreset
          ? LUNCBattle.quality.getEffectivePreset()
          : null;
        if (qp) LUNCBattle.materials.applyQuality(qp.lightingComplexity || qp.unitDetail || 'high');
      } catch (_) {}
    }

    // v9.3: glTF/GLB asset pipeline — init early; never block first paint
    let assetMode = 'AUTO';
    if (window.LUNCBattle && LUNCBattle.assets && typeof LUNCBattle.assets.init === 'function') {
      try {
        const ainfo = LUNCBattle.assets.init(THREE);
        assetMode = (ainfo && ainfo.mode) || LUNCBattle.assets.getMode() || 'AUTO';
        LUNCBattle.assetMode = assetMode;
      } catch (e) {
        console.warn('[LUNCBattle] asset-loader init failed — procedural only', e);
        assetMode = 'PROCEDURAL';
        LUNCBattle.assetMode = assetMode;
      }
    } else {
      LUNCBattle.assetMode = 'PROCEDURAL';
    }
    function mat(color, rough=.72, metal=.08, emissive=0x000000, intensity=0) {
      if (window.LUNCBattle && LUNCBattle.materials && LUNCBattle.materials.mat) {
        return LUNCBattle.materials.mat(color, rough, metal, emissive, intensity);
      }
      return new THREE.MeshStandardMaterial({ color, roughness:rough, metalness:metal, emissive, emissiveIntensity:intensity });
    }

    // v9.4.8 — cadence + stall / GPU / A-B query hooks (see docs/V9-STALL.md, V9-CADENCE.md)
    const cadence = (window.LUNCBattle && LUNCBattle.cadence) ? LUNCBattle.cadence : null;
    const diagOn = !!(cadence && cadence.enabled);
    const cFlags = (cadence && cadence.flags) ? cadence.flags : {
      enabled: false, scene: 'full', dpr: null, shadowsOff: false,
      fxOff: false, airOff: false, groundOff: false, terrainOff: false, structuresOff: false
    };
    function sceneIncludes(layer) {
      return cadence && typeof cadence.sceneIncludes === 'function'
        ? cadence.sceneIncludes(layer)
        : true;
    }
    if (cadence && typeof cadence.bindRenderer === 'function') cadence.bindRenderer(renderer);
    if (cadence && typeof cadence.setPerfFpsProvider === 'function') {
      cadence.setPerfFpsProvider(function () {
        try {
          return (LUNCBattle.quality && LUNCBattle.quality.getState)
            ? LUNCBattle.quality.getState().fps : null;
        } catch (_) { return null; }
      });
    }
    if (cadence && typeof cadence.applyAbHooks === 'function') {
      cadence.applyAbHooks(renderer, sun);
    }
    if (stallMod && typeof stallMod.bind === 'function') {
      stallMod.bind(renderer, scene);
    }
    if (stallMod && stallMod.flags && stallMod.flags.canvas && typeof stallMod.applyCanvasSize === 'function') {
      stallMod.applyCanvasSize(renderer);
    }
    if (stallMod && typeof stallMod.applyUiOff === 'function') stallMod.applyUiOff();

    // v8.1 — modular terrain + environment (procedural, no GridHelper)
    const terrainApi = (sceneIncludes('terrain') && window.LUNCBattle && LUNCBattle.terrain)
      ? LUNCBattle.terrain.createTerrain({ THREE, scene, mobile: mobileGfx })
      : null;
    if (!terrainApi) console.error('[LUNCBattle] terrain.js failed to load');
    const terrainHeight = terrainApi
      ? terrainApi.terrainHeight
      : function (x, z) { return Math.sin(x * .075) * .4 + Math.cos(z * .1) * .3; };
    const ground = terrainApi ? terrainApi.ground : null;

    const envApi = (sceneIncludes('structures') && window.LUNCBattle && LUNCBattle.environment)
      ? LUNCBattle.environment.createEnvironment({ THREE, scene, terrainHeight, mobile: mobileGfx, mat,
          densityScale: (LUNCBattle.quality && LUNCBattle.quality.getDensityScale) ? LUNCBattle.quality.getDensityScale().env : undefined,
          vegetationDensity: (LUNCBattle.quality && LUNCBattle.quality.getDensityScale) ? LUNCBattle.quality.getDensityScale().vegetation : undefined,
          shadowCast: (LUNCBattle.quality && LUNCBattle.quality.getEffectivePreset) ? LUNCBattle.quality.getEffectivePreset().shadowCast : undefined
        })
      : null;
    if (!envApi) console.error('[LUNCBattle] environment.js failed to load');
    if (envApi && envApi.fog) {
      scene.background = new THREE.Color(envApi.fog.background != null ? envApi.fog.background : 0x0c140e);
      scene.fog = new THREE.Fog(envApi.fog.fogColor, envApi.fog.fogNear, envApi.fog.fogFar);
    }
    // v10 — sky dome, horizon ridges, far ground skirt, haze-matched fog, image-based lighting
    let atmosphereApi = null;
    try {
      if (window.LUNCBattle && LUNCBattle.atmosphere) {
        const tierName = (LUNCBattle.quality && LUNCBattle.quality.getEffectiveName) ? LUNCBattle.quality.getEffectiveName() : 'HIGH';
        atmosphereApi = LUNCBattle.atmosphere.create({ THREE, scene, camera, mobile: mobileGfx, tier: tierName });
        if (tierName !== 'LOW' && THREE.PMREMGenerator) {
          // Bake the procedural sky into a prefiltered env map → soft PBR ambient + metal reflections
          const pm = new THREE.PMREMGenerator(renderer);
          const eq = LUNCBattle.atmosphere.makeEquirect(THREE, atmosphereApi);
          const envRT = pm.fromEquirectangular(eq);
          scene.environment = envRT.texture;
          eq.dispose();
          pm.dispose();
          hemi.intensity *= 0.6;
        }
        sun.position.copy(atmosphereApi.sunDir).multiplyScalar(62);
      }
    } catch (e) {
      console.warn('[LUNCBattle] atmosphere init failed — v9 fog kept', e);
    }
    // v9.2: wood/prop mats come from materials registry inside environment/structures

    // v8.3 — faction bases & structures (procedural, no GridHelper)
    const structuresApi = (sceneIncludes('structures') && window.LUNCBattle && LUNCBattle.structures)
      ? LUNCBattle.structures.createApi({ THREE, scene, terrainHeight, mat, mobile: mobileGfx,
          densityScale: (LUNCBattle.quality && LUNCBattle.quality.getDensityScale) ? LUNCBattle.quality.getDensityScale().structure : undefined,
          shadowCast: (LUNCBattle.quality && LUNCBattle.quality.getEffectivePreset) ? LUNCBattle.quality.getEffectivePreset().shadowCast : undefined
        })
      : null;
    if (sceneIncludes('structures') && !structuresApi) console.error('[LUNCBattle] structures.js failed to load');
    let bullBase = new THREE.Group();
    let bearBase = new THREE.Group();
    if (structuresApi) {
      try {
        bullBase = structuresApi.createFactionBase(-1, tokens[current].color);
        bearBase = structuresApi.createFactionBase(1, 0xe4675f);
      } catch (e) {
        console.error('[LUNCBattle] createFactionBase failed', e);
      }
    }

    // v8.5 — price territory mapping & contested frontline (replaces simple poles/rope)
    const priceTerritoryApi = (sceneIncludes('structures') && window.LUNCBattle && LUNCBattle.priceTerritory)
      ? LUNCBattle.priceTerritory.createApi({
          THREE, scene, terrainHeight, mobile: mobileGfx, pushFeed,
          DataTruth: (window.LUNCBattle && LUNCBattle.DataTruth) || null
        })
      : null;
    if (sceneIncludes('structures') && !priceTerritoryApi) console.error('[LUNCBattle] price-territory.js failed to load');
    else {
      priceTerritoryApi.setToken({
        symbol: current,
        decimals: tokens[current].decimals,
        base: tokens[current].base,
        hasOrderBook: !!tokens[current].symbol
      });
    }

    // -------------------- Units / effects (extracted modules) --------------------
    const bulls=[], bears=[];
    const projectilePool=[], particlePool=[];

    const unitsApi = (window.LUNCBattle && LUNCBattle.units)
      ? LUNCBattle.units.createApi({ THREE, scene, terrainHeight, mat })
      : null;
    const effectsApi = (window.LUNCBattle && LUNCBattle.effects)
      ? LUNCBattle.effects.createApi({
          THREE, scene, terrainHeight, projectilePool, particlePool,
          mobile: mobileGfx,
          structuresApi: structuresApi,
          qualityCaps: (LUNCBattle.quality && LUNCBattle.quality.getEffectCaps) ? LUNCBattle.quality.getEffectCaps() : null,
          onShake: (amp, power, info) => {
            // v9.4.12: only largest nearby arty/bomb (and heavy rocket) shake; distance-attenuated
            const kind = info && info.kind;
            const allowed = kind === 'arty' || kind === 'bomb' || kind === 'burn'
              || (kind === 'rocket' && (power || 0) >= 1.15);
            if (!allowed) return;
            let distScale = 1;
            if (info && camera) {
              const dx = camera.position.x - (info.x || 0);
              const dy = camera.position.y - (info.y || 0);
              const dz = camera.position.z - (info.z || 0);
              const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
              distScale = Math.max(0, 1 - d / 38);
              distScale = distScale * distScale;
            }
            try {
              if (LUNCBattle.sfx) LUNCBattle.sfx.explosion((power || 1) * (kind === 'bomb' ? 1.5 : 1), 1 - Math.sqrt(Math.max(0, distScale)), info ? { x: info.x || 0, y: info.y || 0, z: info.z || 0 } : null);   // v12.0.39 positional
            } catch (_) {}
            if (distScale < 0.08) return;
            const add = Math.min(0.42, (amp || 0) * Math.min(1.2, power || 1) * distScale);
            cameraShake = Math.min(0.48, cameraShake + add);
          },
          getCamera: () => camera
        })
      : null;
    if (!unitsApi || !effectsApi) {
      console.error('[LUNCBattle] units.js / effects.js failed to load');
    }

    function createUnit(color, side, type) { return unitsApi.createUnit(color, side, type); }
    function formationSlots(count, side, type) { return unitsApi.formationSlots(count, side, type); }
    function disposeArmy(arr) { if (unitsApi) unitsApi.disposeArmy(arr); }
    function launchStrike(fromX,toX,z,color,power=1) {
      if (cFlags.fxOff || !sceneIncludes('fx')) return;
      if (effectsApi) effectsApi.launchStrike(fromX,toX,z,color,power);
    }
    function createExplosion(x,z,color,power=1,isBurn=false) {
      if (cFlags.fxOff || !sceneIncludes('fx')) return;
      if (effectsApi) effectsApi.createExplosion(x,z,color,power,isBurn);
    }
    const _muzzleScratch = new THREE.Vector3();
    function muzzleWorld(u) {
      const off = u.userData && u.userData.muzzleOffset;
      if (off && u.localToWorld) {
        // Reuse scratch; fireWeapon reads x/y/z immediately (no alloc / no force matrix rebuild)
        _muzzleScratch.copy(off);
        u.localToWorld(_muzzleScratch);
        return _muzzleScratch;
      }
      const side = u.userData.side || -1;
      return _muzzleScratch.set(
        u.position.x + side * -1.0,
        u.position.y + 1.1,
        u.position.z
      );
    }

    // v11.1: counts() is the unchanged market-driven army-size math, hoisted so the
    // diffed path and the full (token-switch) path share it byte-for-byte.
    // v11.3: ground budget by tier (ULTRA/HIGH 500 · MEDIUM 250 · LOW/mobile 110; ?units=N override).
    // The MARKET still decides the split: each side's share = its order-book wall / (buy + sell walls).
    const unitsOverride = (function () { const v = parseInt(new URLSearchParams(location.search).get('units'), 10); return v > 0 ? Math.min(2000, v) : 0; })();
    function groundBudget() {
      if (unitsOverride) return unitsOverride;
      let t = 'HIGH'; try { t = LUNCBattle.quality.getEffectiveName(); } catch (_) {}
      const wide = !(LUNCBattle.config.layout && LUNCBattle.config.layout.wide === false);
      // v12.0.101 demo perf budgets: ULTRA 560 · HIGH 420 · MEDIUM 240 · LOW/mobile 120 (?wide=0 → compact)
      if (innerWidth < 760 || t === 'LOW') return wide ? 120 : 90;
      if (t === 'MEDIUM') return wide ? 240 : 160;
      return wide ? (t === 'ULTRA' ? 560 : 420) : 260;
    }
    function armyCounts(wall) {
      const mobile=innerWidth<760;
      const maxHeli=mobile?2:4, maxJet=mobile?1:3;
      const tot = Math.max(1e-6, (+buyWall||0) + (+sellWall||0));
      const share = Math.min(0.8, Math.max(0.2, (+wall||0) / tot || 0.5));
      const n = Math.max(24, Math.round(groundBudget() * share));
      return {
        inf: Math.round(n*0.66),
        armor: Math.max(4, Math.round(n*0.22)),
        art: Math.max(2, Math.round(n*0.12)),
        heli: Math.min(maxHeli, Math.max(mobile?1:2, Math.round((mobile?1:2)+wall*0.35))),
        jet: Math.min(maxJet, Math.max(mobile?1:1, Math.round((mobile?1:1)+wall*0.28)))
      };
    }
    let lastArmyKey = '';
    const armyStats = { full: 0, diffs: 0, skips: 0, changed: 0 };
    function armyKey(bc, rc) {
      return [bc.inf,bc.armor,bc.art,bc.heli,bc.jet,rc.inf,rc.armor,rc.art,rc.heli,rc.jet,
        sceneIncludes('ground')&&!cFlags.groundOff?1:0, sceneIncludes('air')&&!cFlags.airOff?1:0].join(',');
    }
    // Full rebuild: startup, token switch (colors change), forced GLTF swap.
    function rebuildUnits() {
      disposeArmy(bulls); disposeArmy(bears);
      const bc=armyCounts(buyWall), rc=armyCounts(sellWall);
      if (unitsApi && sceneIncludes('ground') && !cFlags.groundOff) {
        unitsApi.spawnFormation(-1, tokens[current].color, bc, bulls);
        unitsApi.spawnFormation(1, 0xe4675f, rc, bears);
      }
      if (unitsApi && unitsApi.spawnAirWing && sceneIncludes('air') && !cFlags.airOff) {
        unitsApi.spawnAirWing(-1, tokens[current].color, bc, bulls);
        unitsApi.spawnAirWing(1, 0xe4675f, rc, bears);
      }
      lastArmyKey = armyKey(bc, rc);
      armyStats.full++;
      lastRebuild=Date.now();
    }
    // v11.1: periodic path. No teardown; only the delta is added/removed, and
    // nothing at all happens unless the market-driven counts actually changed.
    function syncArmyCounts() {
      const bc=armyCounts(buyWall), rc=armyCounts(sellWall);
      const key = armyKey(bc, rc);
      lastRebuild=Date.now();
      if (key === lastArmyKey) { armyStats.skips++; return 0; }
      if (!unitsApi || !unitsApi.updateArmy) { rebuildUnits(); return -1; }
      const opts = { ground: sceneIncludes('ground') && !cFlags.groundOff, air: !!unitsApi.spawnAirWing && sceneIncludes('air') && !cFlags.airOff };
      let n = unitsApi.updateArmy(-1, tokens[current].color, bc, bulls, opts);
      n += unitsApi.updateArmy(1, 0xe4675f, rc, bears, opts);
      lastArmyKey = key;
      armyStats.diffs++; armyStats.changed += n;
      return n;
    }
    rebuildUnits();
    // v12.0.101 perf: merge static scenery groups by material after add-ons finish mounting
    setTimeout(function () {
      try {
        if (window.LUNCBattle && LUNCBattle.lod && LUNCBattle.lod.mergeStaticScenery) {
          LUNCBattle.lod.mergeStaticScenery(scene, THREE);
        }
      } catch (_) {}
    }, 2200);

    // v9.3: progressive background preload of tiny asset set (does not block first paint).
    // Hot-swap of live units skipped — next rebuildUnits may pick up ready GLBs safely.
    if (window.LUNCBattle && LUNCBattle.assets && typeof LUNCBattle.assets.preload === 'function') {
      const preloadIds = [
        'unit.bull.infantry', 'unit.bear.infantry',
        'unit.bull.armor', 'unit.bear.armor',
        'unit.bull.artillery', 'unit.bear.artillery',
        'structure.bull.hq', 'structure.bear.hq',
        'prop.crate', 'prop.barrel', 'prop.rock'
      ];
      // Defer to next macrotask so first frame paints procedural scene
      setTimeout(function () {
        try {
          LUNCBattle.assets.preload(preloadIds).then(function (res) {
            const st = LUNCBattle.assets.getStats ? LUNCBattle.assets.getStats() : {};
            pushFeed(
              'Assets ' + (st.effectiveMode || assetMode) +
              ' · loaded ' + (st.loaded || 0) +
              ' · failed ' + (st.failed || 0) +
              ' (procedural fallback forever)',
              'win'
            );
            // Hot-swap of live meshes skipped. In forced GLTF mode, one army rebuild
            // after preload exercises instantiate() without mid-frame mesh surgery.
            if (assetMode === 'GLTF') {
              try { rebuildUnits(); } catch (_) {}
            } else if (LUNCBattle.assets.tryHotSwap) {
              LUNCBattle.assets.tryHotSwap();
            }
          }).catch(function () {});
        } catch (_) {}
      }, 0);
    }

    // v8.6 — classic 3/4 RTS camera + Canvas 2D minimap (after units exist for getUnits)
    cameraCtrl = (window.LUNCBattle && LUNCBattle.cameraCtrl)
      ? LUNCBattle.cameraCtrl.createApi({
          THREE: THREE, camera: camera, controls: controls, renderer: renderer,
          domElement: renderer.domElement,
          getFrontlineX: function () {
            return priceTerritoryApi ? priceTerritoryApi.getFrontlineX() : targetX;
          },
          getWorldBounds: ((LUNCBattle.config.layout && LUNCBattle.config.layout.wide) ? { minX: -130, maxX: 130, minZ: -62, maxZ: 62 } : { minX: -70, maxX: 70, minZ: -45, maxZ: 45 })
        })
      : null;
    if (!cameraCtrl) console.error('[LUNCBattle] camera.js failed to load');

    minimapApi = (window.LUNCBattle && LUNCBattle.minimap)
      ? LUNCBattle.minimap.createApi({
          mobile: mobileGfx,
          drawHz: (LUNCBattle.quality && LUNCBattle.quality.getEffectivePreset) ? LUNCBattle.quality.getEffectivePreset().minimapHz : 10,
          worldBounds: ((LUNCBattle.config.layout && LUNCBattle.config.layout.wide) ? { minX: -130, maxX: 130, minZ: -62, maxZ: 62 } : { minX: -70, maxX: 70, minZ: -45, maxZ: 45 }),
          getFrontlineX: function () {
            return priceTerritoryApi ? priceTerritoryApi.getFrontlineX() : targetX;
          },
          getViewportWorldRect: function () {
            return cameraCtrl ? cameraCtrl.getViewportWorldRect() : null;
          },
          getUnits: function () { return { bulls: bulls, bears: bears }; },
          onFocusWorld: function (x, z, smooth) {
            if (cameraCtrl) cameraCtrl.focusWorld(x, z, smooth);
          },
          onFocusFrontline: function (smooth) {
            if (cameraCtrl) cameraCtrl.focusFrontline(smooth);
          },
          onFocusBull: function (smooth) {
            if (cameraCtrl) cameraCtrl.focusBullBase(smooth);
          },
          onFocusBear: function (smooth) {
            if (cameraCtrl) cameraCtrl.focusBearBase(smooth);
          },
          notifyUserInput: function () {
            if (cameraCtrl) cameraCtrl.notifyUserInput();
          }
        })
      : null;
    if (!minimapApi) console.error('[LUNCBattle] minimap.js failed to load');

    function showVictory(bull) {
      const el=$('victoryFlash'); el.className=bull?'show':'show bear'; setTimeout(()=>el.className='',430); playVictory(bull);
    }

    // -------------------- UI / token switching --------------------
    function updateWallLabels() {
      const liveDepth = depthSource===SRC.BINANCE || depthSource===SRC.API;
      const mark = liveDepth
        ? '<span class="qual live">(live)</span>'
        : '<span class="qual est">(est.)</span>';
      const buyL = $('buyWallLabel');
      const sellL = $('sellWallLabel');
      if (buyL) buyL.innerHTML = 'Buy wall ' + mark;
      if (sellL) sellL.innerHTML = 'Sell wall ' + mark;
    }

    function updateStatusUI() {
      const priceLabel = priceSource===SRC.HOST?(remoteMkt.label + ' via host')
        :priceSource===SRC.GECKO?'CoinGecko'
        :priceSource===SRC.BINANCE?'Binance'
        :priceSource===SRC.LLAMA?'DefiLlama'
        :priceSource===SRC.API?'Backend API'
        :priceSource===SRC.BRIDGE?'Backend API'
        :'Simulation';
      let depthLabel;
      if (depthSource===SRC.BINANCE) depthLabel = 'Binance depth (LIVE)';
      else if (depthSource===SRC.API) depthLabel = (depthVendorLabel || 'Backend API') + ' depth (LIVE)';
      else depthLabel = 'Estimated walls (NOT live order book)';
      const live = priceSource===SRC.HOST ? remoteMkt.live : priceSource!==SRC.SIM;
      const build = (window.LUNCBattle && LUNCBattle.config && LUNCBattle.config.BUILD) || '';
      const dm = $('dataMode');
      if (dm) {
        dm.textContent = live ? ('LIVE · ' + priceLabel.toUpperCase()) : 'SIMULATION — price not live';
        dm.className = live ? 'live' : 'error';
      }
      const ag = $('agentStatus');
      if (ag) ag.textContent = 'Depth: ' + depthLabel + ' · ' + build;
      const pair = $('pair');
      if (pair) pair.textContent = tokens[current].name + ' · ' + priceLabel;
      if (window.LUNCBattle && LUNCBattle.ui) {
        LUNCBattle.ui.lastDepthSourceLabel = depthLabel;
        if (typeof LUNCBattle.ui.updateHealthInput === 'function') {
          const reconnecting = priceSource !== SRC.HOST && !!(reconnectAttempts > 0 && (!spotWs || spotWs.readyState !== 1)
            && tokens[current] && tokens[current].symbol);
          LUNCBattle.ui.updateHealthInput({
            priceLive: live,
            priceSource: priceLabel,
            priceAgeMs: Date.now() - lastPriceTs,
            depthLive: depthSource === SRC.BINANCE || depthSource === SRC.API,
            depthLabel: depthLabel,
            depthAgeMs: lastDepthTs ? (Date.now() - lastDepthTs) : null,
            binanceOk: depthSource === SRC.BINANCE || priceSource === SRC.BINANCE,
            geckoOk: priceSource === SRC.GECKO || priceSource === SRC.LLAMA ? true : null,
            apiOk: depthSource === SRC.API || priceSource === SRC.API || priceSource === SRC.BRIDGE,
            backendExpected: !!(LUNCBattle.config && LUNCBattle.config.apiBase),
            backendOffline: !!(LUNCBattle.config && LUNCBattle.config.apiBase && !live && depthSource === SRC.SIM),
            reconnecting: reconnecting,
            token: current
          });
        }
      }
      updateWallLabels();
    }

    function applySpot(next,source) {
      if(!(next>0)) return;
      if (remoteMkt.on && source!==SRC.HOST) return;   // following the host's market: ignore our own feeds
      // Prefer live exchange ticks; allow Llama/Gecko to refresh when Binance is stale or absent
      const binanceFresh = priceSource===SRC.BINANCE && (Date.now()-lastPriceTs) < 15000;
      if (binanceFresh && source!==SRC.BINANCE) return;
      lastPrice=price; price=next; lastPriceTs=Date.now();
      priceHistory.push(price); if(priceHistory.length>48) priceHistory.shift();
      priceSource=source;
      isLive = source===SRC.HOST ? remoteMkt.live : source!==SRC.SIM;
      if (priceTerritoryApi) {
        const truth = !isLive
          ? ((window.LUNCBattle&&LUNCBattle.DataTruth&&LUNCBattle.DataTruth.SIMULATED)||'SIMULATED')
          : ((window.LUNCBattle&&LUNCBattle.DataTruth&&LUNCBattle.DataTruth.LIVE)||'LIVE');
        const label = source===SRC.HOST?(remoteMkt.label + ' via host'):source===SRC.GECKO?'CoinGecko':source===SRC.BINANCE?'Binance'
          :source===SRC.LLAMA?'DefiLlama':source===SRC.API?'Backend API'
          :source===SRC.BRIDGE?'Backend API':'Simulation';
        priceTerritoryApi.updateCurrentPrice(price, { truth: truth, sourceLabel: label });
        if (priceTerritoryApi.getDisplayedRange) {
          const dr = priceTerritoryApi.getDisplayedRange();
          if (dr && dr.low > 0 && dr.high > dr.low) { rangeLow = dr.low; rangeHigh = dr.high; }
        }
      }
    }


    async function fetchBinanceRestPrice(symbol) {
      if (!symbol || !window.LUNCBattle || !LUNCBattle.market || !LUNCBattle.market.fetchBinanceSpotPrice) {
        return false;
      }
      try {
        const spot = await LUNCBattle.market.fetchBinanceSpotPrice(symbol);
        if (!spot || spot.truth !== LUNCBattle.DataTruth.LIVE || !(spot.mid > 0)) {
          if (spot && spot.reason) console.warn('[Binance REST price]', spot.reason);
          const st = classifyFeedHttp(spot && spot.status, spot && spot.reason);
          reportQFeed('binanceVision', st, (spot && spot.reason) || 'no price');
          return false;
        }
        reportQFeed('binanceVision', 'LIVE', 'spot');
        applySpot(spot.mid, SRC.BINANCE);
        updateStatusUI();
        return true;
      } catch (e) {
        console.warn('[Binance REST price]', e.message || e);
        reportQFeed('binanceVision', classifyFeedHttp(0, e.message || e), String(e.message || e));
        return false;
      }
    }

    function setToken(sym) {
      current=sym; const t=tokens[sym];
      price=t.base; lastPrice=price; rangeLow=price*.92; rangeHigh=price*1.08; priceHistory=[]; momentum=0;
      priceSource=SRC.SIM; isLive=false; lastPriceTs=Date.now();
      depthSource=SRC.SIM; depthVendorLabel='Unavailable';
      bullLight.color.setHex(t.color);
      if (structuresApi && structuresApi.setAccentColor) structuresApi.setAccentColor(-1, t.color);
      if (priceTerritoryApi) {
        priceTerritoryApi.setToken({
          symbol: sym,
          decimals: t.decimals,
          base: t.base,
          hasOrderBook: !!t.symbol
        });
        if (priceTerritoryApi.getDisplayedRange) {
          const dr = priceTerritoryApi.getDisplayedRange();
          if (dr && dr.low > 0 && dr.high > dr.low) { rangeLow = dr.low; rangeHigh = dr.high; }
        }
      }
      document.querySelectorAll('.token-btn').forEach(b=>b.classList.toggle('active',b.dataset.token===sym));
      if (window.LUNCBattle && LUNCBattle.ui && typeof LUNCBattle.ui.clearForTokenSwitch === 'function') {
        LUNCBattle.ui.clearForTokenSwitch(sym);
      }
      rebuildUnits(); pushFeed('Command switched to '+sym,'win');
      if(t.symbol) connectBinance(t.symbol,t.futures); else closeExchangeSockets();
      // Immediate multi-source refresh so USTC/LUNC don't sit on stale base
      fetchBinanceRestPrice(t.symbol);
      fetchLlama(); fetchGecko(); fetchMarketContext(); updateStatusUI();
    }
    document.querySelectorAll('.token-btn').forEach(btn=>btn.addEventListener('click',()=>setToken(btn.dataset.token)));
    // v11.1: clock text updated from the frame loop (see animate) instead of its own timer
    let utcLastSec = -1;
    function tickUtcClock() { const sec = Math.floor(Date.now() / 1000); if (sec !== utcLastSec) { utcLastSec = sec; $('utc').textContent='UTC '+new Date().toISOString().slice(11,19); } }
    setInterval(function () { if (document.hidden) tickUtcClock(); }, 1000);

    // -------------------- Data layer --------------------
    let spotWs=null, futWs=null, reconnectTimer=null, reconnectAttempts=0, geckoTimer=null;
    let localBids={}, localAsks={};

    function closeExchangeSockets() {
      if(spotWs){try{spotWs.onclose=null;spotWs.close();}catch(_){} spotWs=null;}
      if(futWs){try{futWs.onclose=null;futWs.close();}catch(_){} futWs=null;}
      if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=null;}
      depthSource=SRC.SIM; depthVendorLabel='Unavailable';
      reportQFeed('binanceWs', 'OFFLINE', 'sockets closed');
      if(restDepthTimer){clearInterval(restDepthTimer);restDepthTimer=null;}
    }

    async function fetchLlama() {
      const t=tokens[current]; if(!t.gecko) return false;
      try {
        const id='coingecko:'+t.gecko;
        const r=await fetch('https://coins.llama.fi/prices/current/'+id,{cache:'no-store'});
        if(!r.ok) throw new Error('HTTP '+r.status);
        const d=await r.json(), coin=d.coins&&d.coins[id];
        if(!coin||!(coin.price>0)) throw new Error('No price');
        reportQFeed('defillama', 'LIVE', 'price');
        applySpot(coin.price,SRC.LLAMA); updateStatusUI(); return true;
      } catch(e){
        console.warn('[DefiLlama price]',e.message||e);
        const m = String(e.message||e);
        const http = /HTTP\s+(\d+)/i.exec(m);
        reportQFeed('defillama', classifyFeedHttp(http ? http[1] : 0, m), m);
        return false;
      }
    }

    let geckoFails = 0, geckoBackoffUntil = 0, geckoWarned = false;
    async function fetchGecko() {
      if (Date.now() < geckoBackoffUntil) return false;
      const t=tokens[current]; if(!t.gecko) return false;
      try {
        const u='https://api.coingecko.com/api/v3/simple/price?ids='+encodeURIComponent(t.gecko)+'&vs_currencies=usd&include_24hr_vol=true&include_24hr_change=true&include_market_cap=true';
        const r=await fetch(u,{cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status);
        const d=await r.json(), coin=d[t.gecko]; if(!coin||!(coin.usd>0)) throw new Error('No price');
        geckoFails = 0; geckoBackoffUntil = 0; geckoWarned = false;
        reportQFeed('coingecko', 'LIVE', 'simple/price');
        applySpot(coin.usd,SRC.GECKO);
        if(coin.usd_market_cap>0) $('marketCap').textContent=fmtUsd(coin.usd_market_cap);
        if (coin.usd_24h_vol > 0 && window.LUNCBattle && LUNCBattle.market) {
          LUNCBattle.market.setVolume24h(coin.usd_24h_vol, LUNCBattle.DataTruth.LIVE);
          if (LUNCBattle.ui) {
            LUNCBattle.ui.lastVolumeUsd = coin.usd_24h_vol;
            LUNCBattle.ui.lastVolumeTruth = LUNCBattle.DataTruth.LIVE;
          }
          const mv = $('marketVolume'); if (mv) mv.textContent = fmtUsd(coin.usd_24h_vol);
        }
        if (window.LUNCBattle && LUNCBattle.ui && typeof LUNCBattle.ui.setPriceChange === 'function') {
          if (coin.usd_24h_change != null && isFinite(coin.usd_24h_change)) {
            LUNCBattle.ui.setPriceChange(coin.usd_24h_change, LUNCBattle.DataTruth.LIVE);
          }
        }
        // Estimated walls only when no live book — clearly ESTIMATED, never labeled Binance.
        // Deterministic: same volume + price always yields the same walls (no Math.random).
        if(depthSource!==SRC.BINANCE && depthSource!==SRC.API) {
          const vol=coin.usd_24h_vol||5e6, base=Math.max(.7,Math.min(5,vol/3.5e6));
          const seed = Math.abs(Math.sin((vol || 1) * 0.000001 + (price || 1) * 1000));
          buyWall=base*(0.92 + seed * 0.18);
          sellWall=base*(0.90 + (1 - seed) * 0.20);
          depthVendorLabel = 'Estimated (CoinGecko vol proxy)';
        }
        updateStatusUI(); return true;
      } catch(e){
        geckoFails++;
        const m = String(e.message||e);
        const http = /HTTP\s+(\d+)/i.exec(m);
        const waitMs = geckoFails >= 2 ? Math.min(900000, 300000 * (geckoFails - 1)) : 30000;
        geckoBackoffUntil = Date.now() + waitMs;
        if (!geckoWarned) { geckoWarned = true; console.info('[CoinGecko] unavailable/CORS — backing off quietly to fallback feeds'); }
        reportQFeed('coingecko', classifyFeedHttp(http ? http[1] : 0, m), 'backoff');
        return false;
      }
    }

    async function fetchMarketContext() {
      if (Date.now() < geckoBackoffUntil) return;
      const t=tokens[current]; if(!t.gecko) return;
      try {
        const r=await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids='+encodeURIComponent(t.gecko),{cache:'no-store'});
        if(!r.ok) throw new Error('HTTP '+r.status);
        const rows=await r.json(), coin=Array.isArray(rows)?rows[0]:null; if(!coin) return;
        if(coin.market_cap>0) $('marketCap').textContent=fmtUsd(coin.market_cap);
        $('marketRank').textContent=coin.market_cap_rank?('#'+coin.market_cap_rank):'—';
        if (coin.total_volume > 0) {
          const mv = $('marketVolume'); if (mv) mv.textContent = fmtUsd(coin.total_volume);
          if (window.LUNCBattle && LUNCBattle.market) {
            LUNCBattle.market.setVolume24h(coin.total_volume, LUNCBattle.DataTruth.LIVE);
            if (LUNCBattle.ui) {
              LUNCBattle.ui.lastVolumeUsd = coin.total_volume;
              LUNCBattle.ui.lastVolumeTruth = LUNCBattle.DataTruth.LIVE;
            }
          }
        }
        if (coin.circulating_supply > 0) {
          const ms = $('marketSupply');
          if (ms) {
            const s = coin.circulating_supply;
            ms.textContent = s >= 1e12 ? (s/1e12).toFixed(2)+'T'
              : s >= 1e9 ? (s/1e9).toFixed(2)+'B'
              : s >= 1e6 ? (s/1e6).toFixed(2)+'M'
              : String(Math.round(s));
          }
        }
        if (coin.price_change_percentage_24h != null && window.LUNCBattle && LUNCBattle.ui && LUNCBattle.ui.setPriceChange) {
          LUNCBattle.ui.setPriceChange(coin.price_change_percentage_24h, LUNCBattle.DataTruth.LIVE);
        }
      } catch(e){
        console.warn('[Market context]',e.message||e);
        const m = String(e.message||e);
        const http = /HTTP\s+(\d+)/i.exec(m);
        reportQFeed('coingecko', classifyFeedHttp(http ? http[1] : 0, m), 'markets '+m);
      }
    }

    async function fetchChainTvl() {
      try {
        const r=await fetch('https://api.llama.fi/v2/chains',{cache:'no-store'}), rows=await r.json();
        const terra=rows.find(c=>c.name==='Terra Classic');
        if(terra) {
          $('tvlValue').textContent=fmtUsd(terra.tvl);
          reportQFeed('defillama', 'LIVE', 'chains');
          reportQFeed('terra', 'LIVE', 'Terra Classic TVL');
          if (window.LUNCBattle && LUNCBattle.ui) {
            // Ecosystem bias stays neutral — TVL presence is informational LIVE, not directional
            LUNCBattle.ui.lastEcosystemTruth = LUNCBattle.DataTruth.LIVE;
            LUNCBattle.ui.lastEcosystemBias = 0;
            LUNCBattle.ui.lastEcosystemDetail = 'TVL ' + fmtUsd(terra.tvl);
          }
        }
      } catch(e){
        console.warn('[DefiLlama chain]',e.message||e);
        const m = String(e.message||e);
        reportQFeed('defillama', classifyFeedHttp(0, m), 'chains '+m);
        reportQFeed('terra', classifyFeedHttp(0, m), 'TVL '+m);
      }
    }
    async function fetchProtocolTvl(slug,id) {
      try { const r=await fetch('https://api.llama.fi/tvl/'+slug,{cache:'no-store'}); const v=await r.json(); $(id).textContent=fmtUsd(typeof v==='number'?v:null); } catch(_) {}
    }
    function startContextFeeds() {
      const tick=()=>{ fetchChainTvl(); fetchProtocolTvl('terraport','tvlTerraport'); fetchProtocolTvl('garudadefi','tvlGaruda'); fetchProtocolTvl('juris-protocol','tvlJuris'); fetchMarketContext(); };
      tick(); setInterval(tick,60000);
    }

    function applyLiveBook(mid, sourceName, sourceLabel) {
      if (!(mid > 0) || !window.LUNCBattle || !LUNCBattle.market) return;
      sourceName = sourceName || 'binance';
      sourceLabel = sourceLabel || (sourceName === 'binance' ? 'Binance' : sourceName === 'api' ? 'Backend API' : 'Unknown');
      const st = LUNCBattle.market.updateFromMaps(mid, localBids, localAsks, LUNCBattle.DataTruth.LIVE, sourceName, sourceLabel);
      if (st.buyWallM != null && st.buyWallM > 0.01) buyWall = Math.max(0.25, Math.min(12, st.buyWallM));
      if (st.sellWallM != null && st.sellWallM > 0.01) sellWall = Math.max(0.25, Math.min(12, st.sellWallM));
      if (LUNCBattle.ui) {
        LUNCBattle.ui.lastBookImbalance = st.imbalance || 0;
        LUNCBattle.ui.lastBookTruth = (st.zones && st.zones.truth === LUNCBattle.DataTruth.PARTIAL)
          ? LUNCBattle.DataTruth.PARTIAL
          : LUNCBattle.DataTruth.LIVE;
        LUNCBattle.ui.lastZones = st.zones;
      }
      if (priceTerritoryApi && st.zones) {
        priceTerritoryApi.updateLiquidityDefenses(st.zones, mid);
      }
      renderLiquidityHud(st.zones, sourceLabel);
    }

    function renderLiquidityHud(zones, sourceLabel) {
      if (window.LUNCBattle && LUNCBattle.ui && typeof LUNCBattle.ui.renderLiquidityBands === 'function') {
        LUNCBattle.ui.renderLiquidityBands(zones, sourceLabel, { noBook: !(tokens[current] && tokens[current].symbol) });
        return;
      }
      const el = document.getElementById('liquidityZones');
      if (!el) return;
      if (!zones || zones.truth === 'UNAVAILABLE') {
        el.textContent = 'UNAVAILABLE — no live order book';
        return;
      }
      const fmt = u => {
        if (u == null) return '—';
        return u >= 1e6 ? '$'+(u/1e6).toFixed(2)+'M' : '$'+(u/1e3).toFixed(0)+'K';
      };
      const cell = z => {
        const name = z.label.replace(' defense','').replace(' wall','').replace(' liquidity','');
        if (z.truth === 'UNAVAILABLE') return name + ' UNAVAILABLE';
        if (z.truth === 'PARTIAL') return name + ' ' + fmt(z.usd) + ' PARTIAL';
        return name + ' ' + fmt(z.usd);
      };
      const row = (side) => (zones[side] || []).map(cell).join(' · ');
      const cover = 'bid≤' + (zones.maxBidPct||0).toFixed(2) + '% · ask≤' + (zones.maxAskPct||0).toFixed(2) + '%';
      const src = sourceLabel || zones.sourceLabel || 'Unknown';
      const liveDepth = (typeof depthSource !== 'undefined') && (depthSource === SRC.BINANCE || depthSource === SRC.API);
      let badge;
      if (!liveDepth) {
        badge = '<span class="qual est">(ESTIMATED · not live book)</span>';
      } else if (zones.truth === 'PARTIAL') {
        badge = '<span class="qual est">(PARTIAL · ' + src + ')</span>';
      } else {
        badge = '<span class="qual live">(LIVE · ' + src + ')</span>';
      }
      el.innerHTML = '<div class="micro">' + badge + ' · coverage ' + cover + '</div>'
        + '<div class="micro">Bid: ' + row('bids') + '</div>'
        + '<div class="micro">Ask: ' + row('asks') + '</div>';
    }

    /** Merge depth20 snapshot into a deeper local book without wiping far levels. */
    // ---- v11.1 book-apply throttle (application rate only; values unchanged) ----
    const BOOK_APPLY_MS = 125; // 8 Hz
    let bookPendingMid = 0, bookPending = false, bookLastApply = 0, bookTimer = 0, statusPending = false;
    const bookStats = { msgs: 0, applies: 0 };
    function bookMid() {
      let hb = -Infinity, la = Infinity, nb = 0, na = 0;
      for (const k in localBids) { const v = +k; if (v > hb) hb = v; nb++; }
      for (const k in localAsks) { const v = +k; if (v < la) la = v; na++; }
      return (nb && na) ? (hb + la) / 2 : 0;
    }
    function flushBook() {
      bookTimer = 0;
      if (bookPending) {
        bookPending = false; bookLastApply = performance.now(); bookStats.applies++;
        applyLiveBook(bookPendingMid, 'binance', 'Binance');
      }
      if (statusPending) { statusPending = false; updateStatusUI(); }
    }
    function scheduleBookFlush() {
      if (bookTimer) return;
      const wait = Math.max(0, BOOK_APPLY_MS - (performance.now() - bookLastApply));
      bookTimer = setTimeout(flushBook, wait);
    }
    function queueBookApply(mid) { bookStats.msgs++; bookPendingMid = mid; bookPending = true; scheduleBookFlush(); }
    function queueStatusUI() { statusPending = true; scheduleBookFlush(); }

    function mergeDepth20IntoLocal(bids, asks) {
      if (!bids.length || !asks.length) return;
      const bidPrices = bids.map(l => +l[0]).filter(p => p > 0);
      const askPrices = asks.map(l => +l[0]).filter(p => p > 0);
      if (!bidPrices.length || !askPrices.length) return;
      const minBid = Math.min(...bidPrices);
      const maxAsk = Math.max(...askPrices);
      // Drop stale near-side levels inside the WS window, keep deeper REST levels
      Object.keys(localBids).forEach(k => { if (+k >= minBid) delete localBids[k]; });
      Object.keys(localAsks).forEach(k => { if (+k <= maxAsk) delete localAsks[k]; });
      bids.forEach(l => { const p=+l[0], q=+l[1]; if (p>0) { if (q>0) localBids[p]=q; else delete localBids[p]; } });
      asks.forEach(l => { const p=+l[0], q=+l[1]; if (p>0) { if (q>0) localAsks[p]=q; else delete localAsks[p]; } });
    }

    async function seedBinanceRestDepth(symbol) {
      if (!symbol || !window.LUNCBattle || !LUNCBattle.market) return;
      const snap = await LUNCBattle.market.fetchBinanceRestDepth(symbol, LUNCBattle.config.binanceRestDepthLimit || 1000);
      if (snap.truth !== LUNCBattle.DataTruth.LIVE) {
        console.warn('[Binance REST depth]', snap.reason || 'unavailable');
        reportQFeed('binanceVision', classifyFeedHttp(snap && snap.status, snap && snap.reason), (snap && snap.reason) || 'depth unavailable');
        return;
      }
      localBids = {}; localAsks = {};
      (snap.bids || []).forEach(l => { const p=+l[0], q=+l[1]; if (p>0 && q>0) localBids[p]=q; });
      (snap.asks || []).forEach(l => { const p=+l[0], q=+l[1]; if (p>0 && q>0) localAsks[p]=q; });
      const midPx = price > 0 ? price : 0;
      if (midPx > 0) {
        depthSource = SRC.BINANCE;
        depthVendorLabel = 'Binance';
        lastDepthTs = Date.now();
        reportQFeed('binanceVision', 'LIVE', 'REST depth');
        applyLiveBook(midPx, 'binance', 'Binance');
        updateStatusUI();
      }
    }

    function connectBinance(symbol,futuresSymbol=null) {
      if(!symbol) return; closeExchangeSockets(); localBids={}; localAsks={};
      // Seed deep book via REST, then keep near market fresh via WS depth20
      seedBinanceRestDepth(symbol);
      if (restDepthTimer) clearInterval(restDepthTimer);
      restDepthTimer = setInterval(() => {
        if (tokens[current].symbol === symbol) seedBinanceRestDepth(symbol);
      }, 20000);

      const streams=symbol+'@bookTicker/'+symbol+'@depth20@100ms';
      try {
        spotWs=new WebSocket('wss://stream.binance.com:9443/stream?streams='+streams);
        spotWs.onopen=()=>{ reconnectAttempts=0; depthSource=SRC.BINANCE; depthVendorLabel='Binance'; reportQFeed('binanceWs', 'LIVE', 'bookTicker+depth20'); if(window.LUNCBattle&&LUNCBattle.ui&&LUNCBattle.ui.updateHealthInput) LUNCBattle.ui.updateHealthInput({ reconnecting:false, binanceOk:true, depthLive:true }); updateStatusUI(); pushFeed('Binance order book connected','win'); };
        spotWs.onmessage=evt=>{
          try {
            const raw=JSON.parse(evt.data), msg=raw.data||raw;
            if(msg.b!=null&&msg.a!=null&&!Array.isArray(msg.b)) {
              const bid=+msg.b,ask=+msg.a; if(bid>0&&ask>0) applySpot((bid+ask)/2,SRC.BINANCE);
            }
            if(Array.isArray(msg.bids)&&Array.isArray(msg.asks)) {
              if (Object.keys(localBids).length === 0 && Object.keys(localAsks).length === 0) {
                // No REST seed yet — use depth20 alone (will mark deep bands PARTIAL/UNAVAILABLE)
                localBids={}; localAsks={};
                msg.bids.forEach(l=>{const p=+l[0],q=+l[1];if(q>0)localBids[p]=q;});
                msg.asks.forEach(l=>{const p=+l[0],q=+l[1];if(q>0)localAsks[p]=q;});
              } else {
                mergeDepth20IntoLocal(msg.bids, msg.asks);
              }
              // v11.1: book state is still merged on EVERY message (identical book). Only the
              // pure, stateless applyLiveBook() + DOM status refresh are coalesced to <=8 Hz;
              // the flush uses the exact mid captured from the newest message, so the final
              // LIVE values equal what the unthrottled code would have shown.
              const midPx = price > 0 ? price : bookMid();
              queueBookApply(midPx || price);
              lastDepthTs=Date.now(); depthSource=SRC.BINANCE; depthVendorLabel='Binance';
            }
            queueStatusUI();
          } catch(_) {}
        };
        spotWs.onclose=()=>{
          if(depthSource===SRC.BINANCE){ depthSource=SRC.SIM; depthVendorLabel='Unavailable'; }
          if(priceSource===SRC.BINANCE) priceSource=SRC.GECKO;
          // Don't leave a stale LIVE·Binance zones badge when the book socket dies
          const zel=document.getElementById('liquidityZones');
          if(zel && depthSource===SRC.SIM) zel.textContent='UNAVAILABLE — live order book disconnected';
          if(window.LUNCBattle&&LUNCBattle.ui){ LUNCBattle.ui.lastBookTruth=LUNCBattle.DataTruth.UNAVAILABLE; LUNCBattle.ui.lastZones=null; }
          if (priceTerritoryApi) priceTerritoryApi.updateLiquidityDefenses(null, price);
          reportQFeed('binanceWs', 'RECONNECTING', 'socket closed');
          if (window.LUNCBattle && LUNCBattle.ui && LUNCBattle.ui.updateHealthInput) {
            LUNCBattle.ui.updateHealthInput({ reconnecting: true, depthLive: false });
          }
          updateStatusUI(); scheduleReconnect(symbol,futuresSymbol);
        };
        spotWs.onerror=()=>{ reportQFeed('binanceWs', 'DEGRADED', 'socket error'); };
      } catch(_) { scheduleReconnect(symbol,futuresSymbol); }

      // USD-M public liquidation stream → strength score + War Room + battlefield FX
      try {
        if(!futuresSymbol) return;
        futWs=new WebSocket('wss://fstream.binance.com/ws/'+futuresSymbol+'@forceOrder');
        futWs.onmessage=evt=>{
          try {
            const raw=JSON.parse(evt.data),o=(raw.data||raw).o||raw; if(!o||o.q==null) return;
            const amount=parseFloat(o.q);
            const px=parseFloat(o.p||o.ap||0);
            const usd=amount*px; if(!(usd>=800)) return;
            const side=(o.S||'').toUpperCase();
            const sym=(o.s||futuresSymbol||'').toUpperCase();
            const ts = o.T || Date.now();
            const zz=(Math.random()-.5)*14;
            const entry = (window.LUNCBattle && LUNCBattle.ui && LUNCBattle.ui.recordLiquidation)
              ? LUNCBattle.ui.recordLiquidation({
                  symbol: sym, side, amount, usd, timestamp: ts,
                  source: 'Binance Futures'
                })
              : { classification: side==='SELL'?'LONG_LIQ':'SHORT_LIQ' };
            // War Room card emitted by ui.recordLiquidation → warRoom.pushLiquidation
            if(side==='SELL') {
              // Longs liquidated → forced sells → bearish pressure on bulls
              buyWall=Math.max(.25,buyWall*.93);
            } else {
              // Shorts liquidated → forced buys → bullish pressure on bears
              sellWall=Math.max(.25,sellWall*.93);
            }
            if (effectsApi && effectsApi.playLiquidationFX) {
              effectsApi.playLiquidationFX({
                side: side,
                usd: usd,
                classification: entry.classification,
                targetX: targetX,
                z: zz,
                bullColor: tokens[current].color,
                bearColor: 0xe4675f
              });
              // v8.6: brief cinematic ONLY for massive tier — user input cancels
              if (effectsApi.scaleFromUsd && cameraCtrl && cameraCtrl.requestCinematic) {
                const scaled = effectsApi.scaleFromUsd(usd);
                if (scaled && scaled.tier === 'massive') {
                  const cx = targetX + (side === 'SELL' ? -4 : 4);
                  cameraCtrl.requestCinematic({ x: cx, z: zz, duration: 0.85, zoom: 42 });
                }
              }
              if (minimapApi && minimapApi.pulseEvent) {
                minimapApi.pulseEvent({ x: targetX, z: zz, kind: 'liq' });
              }
            } else if (side==='SELL') {
              launchStrike(targetX+12,targetX-6,zz,0xe4675f,Math.min(2.5,.7+usd/500000));
              createExplosion(targetX-6.5,zz,0xe4675f,Math.min(2.5,.7+usd/500000));
            } else {
              launchStrike(targetX-12,targetX+6,zz,tokens[current].color,Math.min(2.5,.7+usd/500000));
              createExplosion(targetX+6.5,zz,tokens[current].color,Math.min(2.5,.7+usd/500000));
            }
            playLiq();
            if (window.LUNCBattle && LUNCBattle.ui && typeof LUNCBattle.ui.tickStrength==='function') {
              LUNCBattle.ui.tickStrength();
            }
          } catch(_) {}
        };
      } catch(_) {}
    }

    function scheduleReconnect(symbol,futuresSymbol=null) {
      if(reconnectTimer) return;
      reconnectAttempts++;
      // v12.0.102: stop spamming Binance WS after 3 failed attempts (e.g. HTTP 451 geo-block); REST fallback stays active
      if (reconnectAttempts > 3) {
        reportQFeed('binanceWs', 'UNAVAILABLE', 'ws blocked/offline — using REST fallback');
        return;
      }
      reportQFeed('binanceWs', 'RECONNECTING', 'attempt ' + reconnectAttempts + '/3');
      const delay = Math.min(45000, 5000 * Math.pow(3, reconnectAttempts - 1));
      reconnectTimer=setTimeout(()=>{reconnectTimer=null; if(tokens[current].symbol===symbol)connectBinance(symbol,futuresSymbol);},delay);
    }

    function startPriceFeeds() {
      const t0 = tokens[current];
      fetchBinanceRestPrice(t0.symbol);
      fetchLlama(); fetchGecko();
      geckoTimer=setInterval(()=>{
        const t = tokens[current];
        // Poll vision REST so USTC/LUNC stay accurate when WS is 451-blocked
        fetchBinanceRestPrice(t.symbol);
        fetchLlama();
        fetchGecko();
      },8000);
      if(t0.symbol) connectBinance(t0.symbol,t0.futures);
    }

    // Primary market bridge: HTTPS ?api=…/snapshot (no localhost on Pages)
    let apiTimer = null;
    async function pollApiSnapshot() {
      if (!window.LUNCBattle || !LUNCBattle.market) return;
      const snap = await LUNCBattle.market.fetchSnapshot();
      if (snap.truth !== LUNCBattle.DataTruth.LIVE || !snap.data) {
        if (!LUNCBattle.config || !LUNCBattle.config.apiBase) {
          reportQFeed('backend', 'UNAVAILABLE', 'no ?api=');
        } else {
          reportQFeed('backend', classifyFeedHttp(0, snap && snap.reason), (snap && snap.reason) || 'snapshot unavailable');
        }
        return;
      }
      reportQFeed('backend', 'LIVE', 'snapshot');
      const s = snap.data;
      try {
        if (s.market && s.market.price > 0) {
          const pSrc = (s.market.source || s.source || '').toLowerCase();
          const pKey = pSrc.includes('binance') ? SRC.BINANCE
            : pSrc.includes('gecko') ? SRC.GECKO
            : pSrc.includes('llama') ? SRC.LLAMA
            : SRC.API;
          applySpot(s.market.price, pKey);
          priceSource = pKey;
        }
        if (s.book && s.book.bids && s.book.asks && s.market && s.market.price > 0) {
          // Preserve truthful vendor from snapshot metadata — never assume Binance
          const bookSrc = (s.book.source || s.source || 'api').toLowerCase();
          const bookLabel = s.book.sourceLabel || s.sourceLabel
            || (bookSrc.includes('binance') ? 'Binance'
              : bookSrc.includes('gecko') ? 'CoinGecko'
              : bookSrc.includes('llama') ? 'DefiLlama'
              : bookSrc.includes('terra') ? 'Terra Classic RPC/API'
              : 'Backend API');
          const srcKey = bookSrc.includes('binance') ? 'binance' : 'api';
          const st = LUNCBattle.market.updateFromBook(
            s.market.price, s.book.bids, s.book.asks,
            LUNCBattle.DataTruth.LIVE, srcKey, bookLabel
          );
          if (st.buyWallM > 0.01) buyWall = Math.max(0.25, Math.min(12, st.buyWallM));
          if (st.sellWallM > 0.01) sellWall = Math.max(0.25, Math.min(12, st.sellWallM));
          depthSource = srcKey === 'binance' ? SRC.BINANCE : SRC.API;
          depthVendorLabel = bookLabel;
          lastDepthTs = Date.now();
          if (LUNCBattle.ui) {
            LUNCBattle.ui.lastBookImbalance = st.imbalance || 0;
            LUNCBattle.ui.lastBookTruth = (st.zones && st.zones.truth === LUNCBattle.DataTruth.PARTIAL)
              ? LUNCBattle.DataTruth.PARTIAL : LUNCBattle.DataTruth.LIVE;
            LUNCBattle.ui.lastZones = st.zones;
          }
          if (priceTerritoryApi && st.zones) {
            priceTerritoryApi.updateLiquidityDefenses(st.zones, s.market.price);
          }
          renderLiquidityHud(st.zones, bookLabel);
        } else if (s.walls) {
          if (s.walls.buyM > 0) buyWall = s.walls.buyM;
          if (s.walls.sellM > 0) sellWall = s.walls.sellM;
          const wSrc = (s.walls.source || s.source || '').toLowerCase();
          const wLabel = s.walls.sourceLabel || s.sourceLabel
            || (wSrc.includes('binance') ? 'Binance' : 'Backend API');
          if (s.walls.quality === 'live') {
            depthSource = wSrc.includes('binance') ? SRC.BINANCE : SRC.API;
            depthVendorLabel = wLabel;
          }
          if (s.walls.zones) renderLiquidityHud(s.walls.zones, wLabel);
        }
        if (s.market && s.market.volume24h > 0) {
          LUNCBattle.market.setVolume24h(s.market.volume24h, LUNCBattle.DataTruth.LIVE);
          if (LUNCBattle.ui) {
            LUNCBattle.ui.lastVolumeUsd = s.market.volume24h;
            LUNCBattle.ui.lastVolumeTruth = LUNCBattle.DataTruth.LIVE;
          }
        }
        if (s.ecosystem) {
          if (s.ecosystem.chainTvlUsd) $('tvlValue').textContent = fmtUsd(s.ecosystem.chainTvlUsd);
          const pr = s.ecosystem.protocols || {};
          if (pr.terraport) $('tvlTerraport').textContent = fmtUsd(pr.terraport.tvlUsd);
          if (pr.garuda) $('tvlGaruda').textContent = fmtUsd(pr.garuda.tvlUsd);
          if (pr.juris) $('tvlJuris').textContent = fmtUsd(pr.juris.tvlUsd);
        }
        updateStatusUI();
      } catch (e) { console.warn('[api snapshot]', e.message || e); }
    }
    function startApiPoll() {
      if (!window.LUNCBattle || !LUNCBattle.config.apiBase || apiTimer) return;
      pollApiSnapshot();
      apiTimer = setInterval(pollApiSnapshot, 3000);
      pushFeed('HTTPS API bridge enabled (' + LUNCBattle.config.apiBase + ')', 'info');
    }



    setInterval(()=>{
      if(Date.now()-lastPriceTs>50000&&priceSource!==SRC.SIM){priceSource=SRC.SIM;isLive=false;updateStatusUI();}
      if((depthSource===SRC.BINANCE||depthSource===SRC.API)&&Date.now()-lastDepthTs>25000){
        depthSource=SRC.SIM; depthVendorLabel='Unavailable';
        const zel=document.getElementById('liquidityZones');
        if(zel) zel.textContent='UNAVAILABLE — order book stale';
        if(window.LUNCBattle&&LUNCBattle.ui){ LUNCBattle.ui.lastBookTruth=LUNCBattle.DataTruth.UNAVAILABLE; LUNCBattle.ui.lastZones=null; }
        if (priceTerritoryApi) priceTerritoryApi.updateLiquidityDefenses(null, price);
        updateStatusUI();
      }
    },3500);

    // -------------------- Battle simulation tied to market --------------------
    function updateBattleLogic() {
      if(priceSource!==SRC.SIM&&priceHistory.length>5) {
        const r=priceHistory.slice(-9), delta=r[r.length-1]-r[0]; momentum=momentum*.73+(delta/(price||1))*34;
      } else if(priceSource===SRC.SIM) {
        momentum+=(Math.random()-.49)*.13; momentum*=.88;
        const speed=current==='LUNC'?.00000010:current==='USTC'?.000009:.00000045;
        price+=momentum*speed;
        price=Math.max(tokens[current].base*.7,Math.min(tokens[current].base*1.4,price));
        lastPriceTs=Date.now();
        if(Math.random()<.1){buyWall=Math.max(.6,Math.min(6,buyWall+(Math.random()-.5)*.35));sellWall=Math.max(.6,Math.min(6,sellWall+(Math.random()-.5)*.35));}
      }

      if (priceTerritoryApi) {
        const truth = (priceSource===SRC.SIM || (priceSource===SRC.HOST && !remoteMkt.live))
          ? ((window.LUNCBattle&&LUNCBattle.DataTruth&&LUNCBattle.DataTruth.SIMULATED)||'SIMULATED')
          : ((window.LUNCBattle&&LUNCBattle.DataTruth&&LUNCBattle.DataTruth.LIVE)||'LIVE');
        priceTerritoryApi.updateCurrentPrice(price, { truth: truth, sourceLabel: priceSource });
        if (priceTerritoryApi.getDisplayedRange) {
          const dr = priceTerritoryApi.getDisplayedRange();
          if (dr && dr.low > 0 && dr.high > dr.low) { rangeLow = dr.low; rangeHigh = dr.high; }
        }
      }

      if(price>rangeHigh) {
        pushFeed('BULLS CAPTURE THE RANGE','win'); showVictory(true); const span=(rangeHigh-rangeLow)*.5; rangeLow=price-span; rangeHigh=price+span; createExplosion(targetX,0,tokens[current].color,1.7); buyWall=Math.min(6,buyWall+.28);
      } else if(price<rangeLow) {
        pushFeed('BEARS CAPTURE THE RANGE','loss'); showVictory(false); const span=(rangeHigh-rangeLow)*.5; rangeLow=price-span; rangeHigh=price+span; createExplosion(targetX,0,0xe4675f,1.7); sellWall=Math.min(6,sellWall+.28);
      }

      const t=tokens[current];
      $('battleRange').textContent='BATTLE '+rangeLow.toFixed(t.decimals)+' – '+rangeHigh.toFixed(t.decimals)+' · BEARS '+rangeLow.toFixed(t.decimals)+' · BULLS '+rangeHigh.toFixed(t.decimals);
      var _brp=document.getElementById('battleRangePanel'); if(_brp)_brp.textContent='BATTLE '+rangeLow.toFixed(t.decimals)+' – '+rangeHigh.toFixed(t.decimals);
      $('price').textContent='$'+price.toFixed(t.decimals);
      const tickVal=(momentum*55).toFixed(2), tick=$('tick'); tick.textContent=(momentum>=0?'+':'')+tickVal+'%'; tick.style.color=momentum>=0?'var(--bull)':'var(--bear)';
      const press=$('pressure'); if(momentum>.07){press.textContent='Buyers advancing';press.className='pressure buyers';}else if(momentum<-.07){press.textContent='Sellers advancing';press.className='pressure sellers';}else{press.textContent='Contested';press.className='pressure contested';}
      $('buyWall').textContent='$'+buyWall.toFixed(2)+'M'; $('sellWall').textContent='$'+sellWall.toFixed(2)+'M';
      if (window.LUNCBattle && LUNCBattle.ui && typeof LUNCBattle.ui.updateFrontlineHud === 'function') {
        let levels = [];
        if (priceTerritoryApi && typeof priceTerritoryApi.getVisiblePriceLevels === 'function') {
          try { levels = priceTerritoryApi.getVisiblePriceLevels() || []; } catch (_) {}
        }
        LUNCBattle.ui.updateFrontlineHud({
          price: price,
          rangeLow: rangeLow,
          rangeHigh: rangeHigh,
          decimals: t.decimals,
          levels: levels,
          frontlineX: priceTerritoryApi ? priceTerritoryApi.getFrontlineX() : targetX
        });
      }

      if(Date.now()-lastRebuild>7000) syncArmyCounts(); // v11.1: diffed, no timer teardown
      if(!isLive&&t.hasBurns&&Math.random()<.055){
        pushFeed('Simulated burn flare · not a chain event','burn');
        if (effectsApi && effectsApi.playBurnFX) {
          const bx = targetX+(Math.random()-.5)*8;
          const bz = (Math.random()-.5)*14;
          const burnScaled = effectsApi.playBurnFX({
            amountLunc: 1e6,
            truth: (window.LUNCBattle && LUNCBattle.DataTruth && LUNCBattle.DataTruth.SIMULATED) || 'SIMULATED',
            x: bx,
            z: bz
          });
          if (minimapApi && minimapApi.pulseEvent) minimapApi.pulseEvent({ x: bx, z: bz, kind: 'burn' });
          // Massive-tier burns only — user input cancels; sim 1e6 flare is not massive
          if (burnScaled && burnScaled.tier === 'massive' && cameraCtrl && cameraCtrl.requestCinematic) {
            cameraCtrl.requestCinematic({ x: bx, z: bz, duration: 0.9, zoom: 40 });
          }
        } else {
          createExplosion(targetX+(Math.random()-.5)*8,(Math.random()-.5)*14,0xffbf47,1.2,true);
        }
        playBurn();
      }
    }
    // v11.1: logic tick is driven from the rAF loop (frame-aligned, same 760 ms cadence).
    // A watchdog interval keeps it running when rAF is suspended (background tab).
    let logicAcc = 0, logicLastRun = performance.now();
    function runBattleLogic() { logicLastRun = performance.now(); updateBattleLogic(); }
    function stepBattleLogic(wallDtSec) {
      logicAcc += Math.min(wallDtSec, 1) * 1000;
      if (logicAcc >= 760) { logicAcc = Math.min(logicAcc - 760, 760); runBattleLogic(); }
    }
    setInterval(function () { if (performance.now() - logicLastRun > 1600) { logicAcc = 0; runBattleLogic(); } }, 800);

    // -------------------- v9.4.11 jet attack choreography --------------------
    let jetRunSeq = 1;
    const JET_MODES = {
      REENTER: 'REENTER', APPROACH: 'APPROACH', ALIGN: 'ALIGN', INGRESS: 'INGRESS',
      RELEASE: 'RELEASE', FLYTHROUGH: 'FLYTHROUGH', EGRESS: 'EGRESS', COOLDOWN: 'COOLDOWN'
    };

    function clearJetRun(ud) {
      if (!ud) return;
      ud.runId = null;
      ud.runAim = null;
      ud.runWeapon = null;
      ud.entryVec = null;
      ud.exitVec = null;
      ud.releaseGate = null;
      ud.attackCorridor = null;
      ud.releaseShotsLeft = 0;
      ud.releaseAcc = 0;
      ud.releaseElapsed = 0;
      ud.releaseDone = false;
      ud.bombsDropped = 0;
      ud.flythroughT = 0;
      ud.alignT = 0;
      ud.pitch = 0;
    }

    function pickJetAim(side, enemies) {
      // O(N) cluster preference: armor → arty → infantry → frontline strip
      let ax1 = 0, az1 = 0, n1 = 0;
      let ax2 = 0, az2 = 0, n2 = 0;
      let ax0 = 0, az0 = 0, n0 = 0;
      const strip = 18;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || !e.userData || e.userData.air) continue;
        const t = e.userData.type | 0;
        const x = e.position.x, z = e.position.z;
        if (Math.abs(x - targetX) > strip) continue;
        // Prefer enemies on the opposing side of frontline relative to this jet's faction
        if (side < 0 && x < targetX - 2) continue;
        if (side > 0 && x > targetX + 2) continue;
        if (t === 1) { ax1 += x; az1 += z; n1++; }
        else if (t === 2) { ax2 += x; az2 += z; n2++; }
        else if (t === 0) { ax0 += x; az0 += z; n0++; }
      }
      let x, z, src;
      if (n1 >= 2) { x = ax1 / n1; z = az1 / n1; src = 'armor'; }
      else if (n2 >= 1) { x = ax2 / n2; z = az2 / n2; src = 'arty'; }
      else if (n0 >= 4) { x = ax0 / n0; z = az0 / n0; src = 'inf'; }
      else {
        x = targetX + (-side) * (2 + Math.random() * 4);
        z = (Math.random() - 0.5) * 16;
        src = 'frontline';
      }
      // Stable ground aim with light lane variation
      z += (Math.random() - 0.5) * 2.5;
      x += (Math.random() - 0.5) * 1.5;
      const y = terrainHeight(x, z);
      return { x: x, y: y, z: z, src: src };
    }

    function beginJetRun(u, side) {
      const ud = u.userData;
      const enemies = side < 0 ? bears : bulls;
      const aim = pickJetAim(side, enemies);
      const runId = 'j' + (jetRunSeq++);
      const weapons = ['strafe', 'bomb', 'rocket'];
      // Slight bias toward strafe for readability, then bomb/rocket
      const roll = Math.random();
      const weapon = roll < 0.42 ? 'strafe' : (roll < 0.72 ? 'bomb' : 'rocket');
      const laneZ = aim.z + (Math.random() - 0.5) * 3;
      const entryX = side * (56 + Math.random() * 10);
      const exitX = -side * (58 + Math.random() * 8);
      const entryZ = laneZ + (Math.random() - 0.5) * 4;
      const exitZ = laneZ + (Math.random() - 0.5) * 6 + (-side) * (Math.random() * 4);
      const dirX = aim.x - entryX;
      const dirZ = aim.z - entryZ;
      const len = Math.max(1e-3, Math.sqrt(dirX * dirX + dirZ * dirZ));
      const nx = dirX / len, nz = dirZ / len;
      // Release before overflying aim (gate along corridor / by x)
      const releaseAlong = Math.max(8, len * (0.62 + Math.random() * 0.12));
      const releaseGateX = entryX + nx * releaseAlong;
      const releaseGateZ = entryZ + nz * releaseAlong;
      ud.runId = runId;
      ud.runAim = { x: aim.x, y: aim.y, z: aim.z, src: aim.src };
      ud.runWeapon = weapon;
      ud.entryVec = { x: nx, z: nz, ox: entryX, oz: entryZ };
      ud.exitVec = {
        x: Math.sign(exitX - aim.x) || -side,
        z: (exitZ - aim.z) * 0.08,
        ox: exitX, oz: exitZ
      };
      ud.releaseGate = { x: releaseGateX, z: releaseGateZ, along: releaseAlong };
      ud.attackCorridor = {
        originX: entryX, originZ: entryZ,
        dirX: nx, dirZ: nz,
        width: 3.2 + Math.random() * 1.4,
        aimX: aim.x, aimZ: aim.z
      };
      ud.variation = {
        cruise: (mobileGfx ? 20 : 28) + Math.random() * 4,
        alt: 8.5 + Math.random() * 2.4,
        bankSign: Math.random() < 0.5 ? -1 : 1
      };
      ud.releaseShotsLeft = weapon === 'strafe' ? (4 + (Math.random() * 5 | 0)) : (weapon === 'bomb' ? (Math.random() < 0.45 ? 2 : 1) : (Math.random() < 0.35 ? 2 : 1));
      ud.releaseAcc = 0;
      ud.releaseElapsed = 0;
      ud.releaseDone = false;
      ud.bombsDropped = 0;
      ud.flythroughT = 0;
      ud.alignT = 0;
      ud.pitch = 0;
      ud.alt = ud.variation.alt;
      // Place at entry for approach
      u.position.x = entryX;
      u.position.z = entryZ;
      u.position.y = ud.alt;
      ud.airMode = JET_MODES.APPROACH;
      ud.facing = Math.atan2(nx, nz);
      // Audio hook points (no audio system in v9.4.11)
      ud.audioHooks = { approach: true, flyby: false, release: false, impact: false };
      return runId;
    }

    function jetAimInvalid(ud, side) {
      if (!ud || !ud.runAim) return true;
      const a = ud.runAim;
      if (!isFinite(a.x) || !isFinite(a.z)) return true;
      // Completely invalid if aim drifted absurdly far from frontline strip
      if (Math.abs(a.x - targetX) > 40) return true;
      return false;
    }

    function fireJetWeapon(u, side) {
      const ud = u.userData;
      if (!ud || !ud.runId || !ud.runAim || !effectsApi || !effectsApi.fireWeapon) return;
      if (cFlags.fxOff || !sceneIncludes('fx')) return;
      const aim = ud.runAim;
      const corr = ud.attackCorridor || {};
      const color = side < 0 ? tokens[current].color : 0xe4675f;
      const muz = muzzleWorld(u);
      const runId = ud.runId;
      const weapon = ud.runWeapon;
      const width = corr.width || 3.5;
      const onHit = function (info) {
        // Null-safe: jet may have been disposed; no throw
        try {
          if (!u || !u.userData) return;
          if (u.userData.runId !== runId && u.userData.runId != null) return;
          u.userData.audioHooks = u.userData.audioHooks || {};
          u.userData.audioHooks.impact = true;
        } catch (_) {}
      };
      if (weapon === 'strafe') {
        if (ud.releaseShotsLeft <= 0) return;
        const t = 1 - ud.releaseShotsLeft / 8;
        const lat = (Math.random() - 0.5) * width * 0.55;
        // Offset along corridor perpendicular (approx world Z if flying mostly ±X)
        const px = - (corr.dirZ || 0);
        const pz = (corr.dirX || 1);
        const plen = Math.max(1e-3, Math.sqrt(px * px + pz * pz));
        const ox = (px / plen) * lat;
        const oz = (pz / plen) * lat;
        const toX = aim.x + ox + (corr.dirX || 0) * (1.5 + t * 4);
        const toZ = aim.z + oz + (corr.dirZ || 0) * (1.5 + t * 4);
        effectsApi.fireWeapon({
          from: { x: muz.x, y: muz.y, z: muz.z },
          to: { x: toX, y: terrainHeight(toX, toZ) + 0.3, z: toZ },
          kind: 'tracer',
          color: color,
          power: mobileGfx ? 0.85 : 1.05,
          side: side,
          runId: runId,
          jetStrike: true,
          onHit: onHit
        });
        ud.releaseShotsLeft--;
      } else if (weapon === 'bomb') {
        if (ud.releaseShotsLeft <= 0) return;
        const stagger = ud.bombsDropped * 0.85;
        const toX = aim.x + (corr.dirX || 0) * stagger + (Math.random() - 0.5) * 0.8;
        const toZ = aim.z + (corr.dirZ || 0) * stagger + (Math.random() - 0.5) * 0.8;
        effectsApi.fireWeapon({
          from: { x: muz.x, y: muz.y - 0.35, z: muz.z },
          to: { x: toX, y: terrainHeight(toX, toZ) + 0.25, z: toZ },
          kind: 'bomb',
          color: color,
          power: mobileGfx ? 1.35 : 1.7,
          side: side,
          runId: runId,
          jetStrike: true,
          onHit: onHit
        });
        ud.bombsDropped++;
        ud.releaseShotsLeft--;
      } else {
        // rocket — 1 or short pair
        if (ud.releaseShotsLeft <= 0) return;
        const pairOff = ud.releaseShotsLeft === 2 ? -0.7 : (ud.bombsDropped ? 0.7 : 0);
        const toX = aim.x + pairOff * 0.3 + (corr.dirX || 0) * 0.5;
        const toZ = aim.z + pairOff + (corr.dirZ || 0) * 0.5;
        effectsApi.fireWeapon({
          from: { x: muz.x, y: muz.y, z: muz.z },
          to: { x: toX, y: terrainHeight(toX, toZ) + 0.35, z: toZ },
          kind: 'rocket',
          color: color,
          power: mobileGfx ? 1.25 : 1.55,
          side: side,
          runId: runId,
          jetStrike: true,
          readableSpeed: 20,
          onHit: onHit
        });
        ud.bombsDropped++;
        ud.releaseShotsLeft--;
      }
      if (unitsApi && unitsApi.setAnimState) {
        unitsApi.setAnimState(u, (window.LUNCBattle && LUNCBattle.animations && LUNCBattle.animations.STATES.FIRE) || 'FIRE', performance.now() * 0.001);
      } else {
        ud.animState = 'FIRE';
        ud.fireUntil = performance.now() * 0.001 + 0.22;
      }
      ud.audioHooks = ud.audioHooks || {};
      ud.audioHooks.release = true;
    }

    let heliRunSeq = 1;
    const HELI_MODES = {
      PATROL: 'PATROL', ALIGN: 'ALIGN', INGRESS: 'INGRESS',
      RELEASE: 'RELEASE', BREAK: 'BREAK', COOLDOWN: 'COOLDOWN'
    };

    function clearHeliRun(ud) {
      if (!ud) return;
      ud.heliRunId = null;
      ud.heliAim = null;
      ud.heliWeapon = null;
      ud.heliShotsLeft = 0;
      ud.heliAcc = 0;
      ud.heliReleaseT = 0;
      ud.heliAlignT = 0;
      ud.heliBreakT = 0;
    }

    function beginHeliRun(u, side) {
      const ud = u.userData;
      const enemies = side < 0 ? bears : bulls;
      const aim = pickJetAim(side, enemies);
      const runId = 'h' + (heliRunSeq++);
      const weapon = Math.random() < 0.58 ? 'rocket' : 'gun';
      ud.heliRunId = runId;
      ud.heliAim = aim;
      ud.heliWeapon = weapon;
      ud.heliShotsLeft = weapon === 'gun' ? (6 + (Math.random() * 5 | 0)) : (1 + (Math.random() < 0.4 ? 1 : 0));
      ud.heliAcc = 0;
      ud.heliReleaseT = 0;
      ud.heliAlignT = 0;
      ud.airMode = HELI_MODES.ALIGN;
      ud.audioHooks = ud.audioHooks || {};
      ud.audioHooks.approach = true;
      return runId;
    }

    function fireHeliWeapon(u, side) {
      const ud = u.userData;
      if (!ud || !ud.heliRunId || !ud.heliAim || !effectsApi || !effectsApi.fireWeapon) return;
      if (cFlags.fxOff || !sceneIncludes('fx')) return;
      const aim = ud.heliAim;
      const muz = muzzleWorld(u);
      const color = side < 0 ? tokens[current].color : 0xe4675f;
      const runId = ud.heliRunId;
      const onHit = function () {
        try {
          if (!u || !u.userData) return;
          if (u.userData.heliRunId !== runId && u.userData.heliRunId != null) return;
          u.userData.audioHooks = u.userData.audioHooks || {};
          u.userData.audioHooks.impact = true;
        } catch (_) {}
      };
      if (ud.heliWeapon === 'gun') {
        const ox = (Math.random() - 0.5) * 2.4;
        const oz = (Math.random() - 0.5) * 2.4;
        const tx = aim.x + ox, tz = aim.z + oz;
        effectsApi.fireWeapon({
          from: { x: muz.x, y: muz.y, z: muz.z },
          to: { x: tx, y: terrainHeight(tx, tz) + 0.3, z: tz },
          kind: 'tracer',
          color: color,
          power: 0.62,
          side: side,
          runId: runId,
          onHit: onHit
        });
      } else {
        effectsApi.fireWeapon({
          from: { x: muz.x, y: muz.y, z: muz.z },
          to: { x: aim.x, y: terrainHeight(aim.x, aim.z) + 0.3, z: aim.z },
          kind: 'rocket',
          color: color,
          power: 0.9,
          side: side,
          visualScale: 0.52,
          trailScale: 0.45,
          runId: runId,
          onHit: onHit
        });
      }
    }

    function tickHeliCombat(u, side, dt, now) {
      const ud = u.userData;
      let mode = ud.airMode || HELI_MODES.PATROL;
      if (mode === 'orbit') {
        mode = HELI_MODES.PATROL;
        ud.airMode = mode;
      }
      const prevX = u.position.x;
      function patrolPose() {
        ud.orbitAngle = (ud.orbitAngle || 0) + dt * (ud.orbitSpeed || 0.4);
        const r = ud.orbitRadius || 12;
        const cx = targetX + side * (3.5 + Math.sin(now * 0.2 + (ud.phase || 0)) * 2);
        const homeZ = ud.homeZ != null ? ud.homeZ : 0;
        u.position.x = cx + Math.cos(ud.orbitAngle) * r * 0.55;
        u.position.z = homeZ + Math.sin(ud.orbitAngle) * r * 0.85;
        u.position.y = (ud.alt || 9) + Math.sin(now * 1.4 + (ud.phase || 0)) * 0.35;
      }

      if (mode === HELI_MODES.PATROL || mode === HELI_MODES.COOLDOWN) {
        patrolPose();
        ud.heliCool = (ud.heliCool != null ? ud.heliCool : 0) - dt;
        if (mode === HELI_MODES.COOLDOWN && ud.heliCool <= 0) {
          ud.airMode = HELI_MODES.PATROL;
          mode = HELI_MODES.PATROL;
        }
        if (mode === HELI_MODES.PATROL && ud.heliCool <= 0) {
          beginHeliRun(u, side);
        }
      } else if (mode === HELI_MODES.ALIGN) {
        const aim = ud.heliAim;
        if (!aim) {
          ud.airMode = HELI_MODES.PATROL;
          patrolPose();
        } else {
          const dx = aim.x - u.position.x, dz = aim.z - u.position.z;
          ud.facing = Math.atan2(dx, dz);
          ud.heliAlignT = (ud.heliAlignT || 0) + dt;
          u.position.y += (8.2 - u.position.y) * Math.min(1, dt * 2);
          if (ud.heliAlignT > 0.55) ud.airMode = HELI_MODES.INGRESS;
        }
      } else if (mode === HELI_MODES.INGRESS) {
        const aim = ud.heliAim;
        if (!aim) { ud.airMode = HELI_MODES.PATROL; patrolPose(); }
        else {
          const dx = aim.x - u.position.x, dz = aim.z - u.position.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          const sp = mobileGfx ? 10 : 14;
          if (dist > 1e-3) {
            u.position.x += (dx / dist) * sp * dt;
            u.position.z += (dz / dist) * sp * dt;
          }
          ud.facing = Math.atan2(dx, dz);
          u.position.y += (7.4 - u.position.y) * Math.min(1, dt * 1.8);
          if (dist < 11) ud.airMode = HELI_MODES.RELEASE;
        }
      } else if (mode === HELI_MODES.RELEASE) {
        const aim = ud.heliAim;
        if (!aim) { ud.airMode = HELI_MODES.BREAK; }
        else {
          const dx = aim.x - u.position.x, dz = aim.z - u.position.z;
          const dist = Math.max(1e-3, Math.sqrt(dx * dx + dz * dz));
          u.position.x += (dx / dist) * 6 * dt;
          u.position.z += (dz / dist) * 6 * dt;
          ud.facing = Math.atan2(dx, dz);
          ud.heliAcc = (ud.heliAcc || 0) + dt;
          ud.heliReleaseT = (ud.heliReleaseT || 0) + dt;
          const interval = ud.heliWeapon === 'gun' ? 0.09 : 0.28;
          if (ud.heliAcc >= interval && ud.heliShotsLeft > 0) {
            ud.heliAcc = 0;
            ud.heliShotsLeft--;
            fireHeliWeapon(u, side);
            ud.audioHooks = ud.audioHooks || {};
            ud.audioHooks.release = true;
          }
          if (ud.heliShotsLeft <= 0 || ud.heliReleaseT > 1.6 || dist < 4.5) {
            ud.airMode = HELI_MODES.BREAK;
            ud.heliBreakT = 0;
            ud.heliBreakSign = Math.random() < 0.5 ? -1 : 1;
          }
        }
      } else if (mode === HELI_MODES.BREAK) {
        ud.heliBreakT = (ud.heliBreakT || 0) + dt;
        const s = ud.heliBreakSign || 1;
        u.position.x += -side * 8 * dt;
        u.position.z += s * 10 * dt;
        u.position.y += 6 * dt;
        ud.facing = Math.atan2(-side, s);
        if (ud.heliBreakT > 1.1) {
          clearHeliRun(ud);
          ud.airMode = HELI_MODES.COOLDOWN;
          ud.heliCool = 4.5 + Math.random() * 3.5;
        }
      }

      const vx = u.position.x - prevX;
      ud.speed = Math.abs(vx) / Math.max(dt, 1e-4);
      u.rotation.y = ud.facing || 0;
      u.rotation.z = THREE.MathUtils.clamp(-vx * 0.08, -0.35, 0.35);
    }

    function tickJetCombat(u, side, dt, now) {
      const ud = u.userData;
      let mode = ud.airMode || JET_MODES.REENTER;
      // Normalize legacy lowercase modes from older spawns
      if (mode === 'ingress' || mode === 'reenter' || mode === 'egress') {
        mode = JET_MODES.REENTER;
        ud.airMode = mode;
      }
      const prevX = u.position.x;
      const prevZ = u.position.z;
      const cruise = (ud.variation && ud.variation.cruise) || (mobileGfx ? 22 : 30);
      const alt = (ud.variation && ud.variation.alt) || ud.alt || 9.5;

      if (mode === JET_MODES.COOLDOWN || mode === JET_MODES.REENTER) {
        ud.runCooldown = (ud.runCooldown != null ? ud.runCooldown : 0) - dt;
        u.position.y = alt + 2;
        // Park far off-map during cooldown
        if (Math.abs(u.position.x) < 50) {
          u.position.x = side * 68;
        }
        if (ud.runCooldown <= 0) {
          beginJetRun(u, side);
        } else if (mode === JET_MODES.REENTER && !ud.runId) {
          beginJetRun(u, side);
        }
      } else if (jetAimInvalid(ud, side) && mode !== JET_MODES.EGRESS && mode !== JET_MODES.COOLDOWN) {
        // Abort safely to egress
        ud.airMode = JET_MODES.EGRESS;
        mode = JET_MODES.EGRESS;
      } else if (mode === JET_MODES.APPROACH) {
        const ev = ud.entryVec || { x: -side, z: 0 };
        const gate = ud.releaseGate || { x: targetX, z: 0 };
        const alignX = gate.x - ev.x * 14;
        const alignZ = gate.z - ev.z * 14;
        const dx = alignX - u.position.x;
        const dz = alignZ - u.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz) || 1;
        const step = cruise * dt;
        if (step >= dist * 0.85 || dist < 6) {
          ud.airMode = JET_MODES.ALIGN;
          ud.alignT = 0;
        } else {
          u.position.x += (dx / dist) * step;
          u.position.z += (dz / dist) * step;
        }
        u.position.y = alt + 0.6;
        ud.facing = Math.atan2(dx, dz);
        ud.pitch = -0.04;
      } else if (mode === JET_MODES.ALIGN) {
        const ev = ud.entryVec || { x: -side, z: 0 };
        ud.alignT = (ud.alignT || 0) + dt;
        // Match corridor heading; nudge onto aim lane
        ud.facing = Math.atan2(ev.x, ev.z || 1e-4);
        const laneZ = (ud.runAim && ud.runAim.z != null) ? ud.runAim.z : u.position.z;
        u.position.z += (laneZ - u.position.z) * Math.min(1, dt * 2.2);
        u.position.x += ev.x * cruise * 0.55 * dt;
        u.position.y = alt + 0.35;
        ud.pitch = -0.06;
        if (ud.alignT > 0.55) {
          ud.airMode = JET_MODES.INGRESS;
        }
      } else if (mode === JET_MODES.INGRESS) {
        const ev = ud.entryVec || { x: -side, z: 0 };
        const gate = ud.releaseGate;
        u.position.x += ev.x * cruise * dt;
        u.position.z += ev.z * cruise * dt;
        // Hold lane toward aim
        if (ud.runAim) {
          u.position.z += (ud.runAim.z - u.position.z) * Math.min(1, dt * 1.2);
        }
        u.position.y = alt;
        ud.facing = Math.atan2(ev.x, ev.z || 1e-4);
        ud.pitch = -0.1;
        // Reach release gate (before overflying aim)
        const gx = gate ? gate.x : (ud.runAim ? ud.runAim.x - ev.x * 6 : targetX);
        const crossed = (ev.x >= 0) ? (u.position.x >= gx) : (u.position.x <= gx);
        if (crossed) {
          ud.airMode = JET_MODES.RELEASE;
          ud.releaseAcc = 0;
        }
      } else if (mode === JET_MODES.RELEASE) {
        const ev = ud.entryVec || { x: -side, z: 0 };
        // Stable attitude, continue forward slowly through release window
        u.position.x += ev.x * cruise * 0.85 * dt;
        u.position.z += ev.z * cruise * 0.85 * dt;
        u.position.y = alt;
        ud.facing = Math.atan2(ev.x, ev.z || 1e-4);
        ud.pitch = -0.02;
        ud.releaseElapsed = (ud.releaseElapsed || 0) + dt;
        ud.releaseAcc = (ud.releaseAcc || 0) + dt;
        const interval = ud.runWeapon === 'strafe' ? 0.07 : (ud.runWeapon === 'bomb' ? 0.22 : 0.16);
        if (!ud.releaseDone && ud.releaseAcc >= interval) {
          ud.releaseAcc = 0;
          fireJetWeapon(u, side);
          if (ud.releaseShotsLeft <= 0) ud.releaseDone = true;
        }
        // End release after burst or timeout
        if (ud.releaseDone || ud.releaseElapsed > 0.85) {
          ud.releaseDone = true;
          ud.airMode = JET_MODES.FLYTHROUGH;
          ud.flythroughT = 0;
        }
      } else if (mode === JET_MODES.FLYTHROUGH) {
        const ev = ud.entryVec || { x: -side, z: 0 };
        ud.flythroughT = (ud.flythroughT || 0) + dt;
        u.position.x += ev.x * cruise * 1.05 * dt;
        u.position.z += ev.z * cruise * dt;
        u.position.y = alt + 0.4 + ud.flythroughT * 0.8;
        ud.facing = Math.atan2(ev.x, ev.z || 1e-4);
        ud.pitch = 0.04;
        ud.audioHooks = ud.audioHooks || {};
        ud.audioHooks.flyby = true;
        if (ud.flythroughT > 0.85) {
          ud.airMode = JET_MODES.EGRESS;
        }
      } else if (mode === JET_MODES.EGRESS) {
        const xv = ud.exitVec || { x: -side, z: 0, ox: -side * 62, oz: 0 };
        const exitX = xv.ox != null ? xv.ox : (-side * 62);
        const exitZ = xv.oz != null ? xv.oz : u.position.z;
        const dx = exitX - u.position.x;
        const dz = (exitZ - u.position.z) * 0.35;
        const dist = Math.sqrt(dx * dx + dz * dz) || 1;
        const step = cruise * 1.15 * dt;
        if (step >= dist || Math.abs(u.position.x) > 55) {
          u.position.x = exitX;
          u.position.z = exitZ;
          clearJetRun(ud);
          ud.airMode = JET_MODES.COOLDOWN;
          ud.runCooldown = mobileGfx ? (5.5 + Math.random() * 3.5) : (3.8 + Math.random() * 2.8);
        } else {
          u.position.x += (dx / dist) * step;
          u.position.z += (dz / dist) * step * 0.85;
        }
        u.position.y = Math.min(14, alt + 1.8 + Math.min(3, Math.abs(u.position.x) * 0.02));
        ud.facing = Math.atan2(dx, dz || 1e-4);
        ud.pitch = 0.12;
        const bankSign = (ud.variation && ud.variation.bankSign) || 1;
        u.rotation.z = THREE.MathUtils.clamp(bankSign * 0.28, -0.45, 0.45);
      }

      // Common orientation: heading + bank from lateral velocity (except EGRESS sets bank)
      const vx = u.position.x - prevX;
      const vz = u.position.z - prevZ;
      ud.speed = Math.sqrt(vx * vx + vz * vz) / Math.max(dt, 1e-4);
      ud.velX = vx / Math.max(dt, 1e-4);
      if (ud.facing == null && (Math.abs(vx) + Math.abs(vz)) > 1e-5) {
        ud.facing = Math.atan2(vx, vz);
      }
      if (mode !== JET_MODES.EGRESS && mode !== JET_MODES.COOLDOWN && mode !== JET_MODES.REENTER) {
        const wantBank = THREE.MathUtils.clamp(-vz * 0.2, -0.4, 0.4);
        u.rotation.z += (wantBank - u.rotation.z) * Math.min(1, dt * 6);
      }
      if (ud.pitch != null) {
        u.rotation.x = THREE.MathUtils.clamp(ud.pitch, -0.2, 0.18);
      }
      u.position.y = Math.max(7.5, u.position.y);
    }

    function maybeFire(u,enemyColor,dt) {
      if (cFlags.fxOff || !sceneIncludes('fx')) return false;
      const type=u.userData.type|0;
      // v9.4.11: jets fire ONLY from RELEASE phase via fireJetWeapon (runId-synced)
      if (type === 4 || type === 3) return false;
      if (u.userData.wounded || u.userData.evac) return false;   // v12.0.68: casualties (down, in CASEVAC / MEDEVAC) don't fire
      u.userData.shot-=dt;
      if(u.userData.shot>0) return false;
      const isAir = type===3 || u.userData.air;
      const front=Math.abs(u.position.x-targetX);
      const base = type===3 ? 1.35 : type===2 ? 3.7 : type===1 ? 2.5 : 1.7;
      u.userData.shot=base+Math.random()*base*(isAir?1.1:1.8);
      const rangeOk = isAir ? (front < 28 && u.position.y > 4) : (front < 24);
      const chance = isAir ? 0.48 : 0.42;
      if(rangeOk && Math.random()<chance) {
        const side=u.userData.side;
        let toX=targetX + (isAir ? (Math.random()-.5)*10 : side*(Math.random()*5-2.5));
        let z=u.position.z+(Math.random()-.5)*(isAir?8:4);
        // v12.0.43: army line of sight — rifles/MBTs engage a visible enemy or hold; SPGs scatter without a spotter
        const ALOS = !isAir && window.LUNCBattle && LUNCBattle.armyLos && LUNCBattle.armyLos.isEnabled() ? LUNCBattle.armyLos : null;
        if (ALOS) {
          if (type===0 || type===1) {
            const aim = ALOS.direct(u, type);
            if (aim.mode === 'hold') { u.userData.shot = 0.6; return false; }
            if (aim.mode === 'engage') { toX = aim.x; z = aim.z; }
          } else if (type===2) {
            const m = ALOS.indirect(u, toX, z);
            if (m > 1) { toX += (Math.random()-.5)*5*(m-1); z += (Math.random()-.5)*5*(m-1); }
          }
        }
        let kind, power;
        if (type===3) { kind = Math.random() < 0.55 ? 'rocket' : 'tracer'; power = kind==='rocket' ? 0.9 : 0.55; }
        else if (type===2) { kind='arty'; power=1.15; }
        else if (type===1) { kind='shell'; power=0.9; }
        else { kind='tracer'; power=0.5; }
        const color = side<0 ? tokens[current].color : 0xe4675f;
        const muz = muzzleWorld(u);
        if (kind === 'tracer' && window.LUNCBattle && LUNCBattle.sfx && Math.random() < 0.35) {
          const ddx = camera.position.x - muz.x, ddz = camera.position.z - muz.z;
          LUNCBattle.sfx.gunfire(Math.min(1, Math.sqrt(ddx * ddx + ddz * ddz) / 90), { x: muz.x, y: muz.y, z: muz.z });   // v12.0.39 positional
        }
        if (effectsApi && effectsApi.fireWeapon) {
          effectsApi.fireWeapon({
            from: { x: muz.x, y: muz.y, z: muz.z },
            to: { x: toX, y: terrainHeight(toX, z) + 0.35, z: z },
            kind: kind,
            color: color,
            power: power,
            side: side,
            visualScale: (type===3 && kind==='rocket') ? 0.52 : 1,
            trailScale: (type===3 && kind==='rocket') ? 0.45 : 1
          });
        } else {
          launchStrike(u.position.x+side*-1.0,toX,z,color,power);
        }
        if (unitsApi && unitsApi.setAnimState) {
          unitsApi.setAnimState(u, (window.LUNCBattle && LUNCBattle.animations && LUNCBattle.animations.STATES.FIRE) || 'FIRE', performance.now()*.001);
        } else {
          u.userData.animState = 'FIRE';
          u.userData.fireUntil = performance.now()*.001 + (type===2?0.28:0.18);
          u.userData.reloadUntil = u.userData.fireUntil + (type===2?1.6:0.7);
          u.userData.recoil = 1;
        }
        return true;
      }
      return false;
    }

    // -------------------- v10 engine bridge (Commander game layer, SFX) --------------------
    const engineState = { paused: false };
    const _ray = new THREE.Raycaster();
    const _ndc = new THREE.Vector2();
    LUNCBattle.engine = {
      THREE: THREE, scene: scene, camera: camera, renderer: renderer, mobile: mobileGfx, controls: controls,
      terrainHeight: terrainHeight,
      getArmies: function () { return { bulls: bulls, bears: bears }; },
      getBookStats: function () { return Object.assign({}, bookStats); },
      getArmyStats: function () { return Object.assign({ key: lastArmyKey }, armyStats); },
      armyCounts: armyCounts,
      getFrontlineX: function () { return priceTerritoryApi ? priceTerritoryApi.getFrontlineX() : targetX; },
      getPrice: function () { return price; },
      getToken: function () { return current; },
      getTokenBase: function (sym) { return tokens[sym] ? tokens[sym].base : 0; },
      isPriceLive: function () { return priceSource !== SRC.SIM && isLive && (Date.now() - lastPriceTs) < 120000; },
      getDisplayedRange: function () { return priceTerritoryApi && priceTerritoryApi.getDisplayedRange ? priceTerritoryApi.getDisplayedRange() : { low: rangeLow, high: rangeHigh }; },
      getPriceSource: function () { return priceSource === SRC.HOST ? 'host' : priceSource; },
      /** v12.0.53 online guest: follow (on) or release (off) the host's market. Release drops back to our own feeds. */
      setRemoteMarket: function (on) {
        on = !!on; if (on === remoteMkt.on) return;
        remoteMkt.on = on;
        if (!on && priceSource === SRC.HOST) { priceSource = SRC.SIM; isLive = false; lastPriceTs = Date.now(); updateStatusUI(); }
      },
      isRemoteMarket: function () { return remoteMkt.on; },
      /** Host spot price (already validated by netplay): goes through the normal price path, truth kept as the host had it. */
      pushRemoteSpot: function (p, live, label, lo, hi) {
        if (!remoteMkt.on || !(p > 0) || !isFinite(p)) return false;
        remoteMkt.live = !!live; remoteMkt.label = String(label || 'Host').slice(0, 20);
        applySpot(p, SRC.HOST);
        if (priceTerritoryApi && priceTerritoryApi.adoptRange && priceTerritoryApi.adoptRange(lo, hi)) { rangeLow = +lo; rangeHigh = +hi; }
        updateStatusUI(); return true;
      },
      getMomentum: function () { return momentum; },
      bullColor: function () { return tokens[current].color; },
      bearColor: function () { return 0xe4675f; },
      effects: effectsApi,
      addShake: function (amt) { cameraShake = Math.min(0.6, cameraShake + (amt || 0)); },
      flash: function (amt) { if (postfx && postfx.isActive()) postfx.pulse(amt); },
      focusWorld: function (x, z, smooth) { if (cameraCtrl) cameraCtrl.focusWorld(x, z, smooth); },
      focusFrontline: function (smooth) { if (cameraCtrl) cameraCtrl.focusFrontline(smooth !== false); },
      notifyUserInput: function () { if (cameraCtrl) cameraCtrl.notifyUserInput(); },
      setPaused: function (p) { engineState.paused = !!p; if (LUNCBattle.sfx) LUNCBattle.sfx.setPaused(!!p); },
      isPaused: function () { return engineState.paused; },
      /** Screen (clientX/Y) → ground point, or null */
      pickGround: function (clientX, clientY) {
        const rect = renderer.domElement.getBoundingClientRect();
        _ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        _ray.setFromCamera(_ndc, camera);
        if (ground) {
          const hit = _ray.intersectObject(ground, false)[0];
          if (hit) return hit.point;
        }
        const t = -_ray.ray.origin.y / (_ray.ray.direction.y || -1e-6);
        if (t > 0) return _ray.ray.origin.clone().addScaledVector(_ray.ray.direction, t);
        return null;
      },
      worldToScreen: function (v) {
        const p = v.clone().project(camera);
        return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight, behind: p.z > 1 };
      },
      postfxState: function () { return postfx ? postfx.getState() : null; },
      // v11.3: cutscene camera save/restore
      getCameraTarget: function () { return controls.target.clone(); },
      setCameraTarget: function (v) { controls.target.copy(v); controls.update(); }
    };
    if (LUNCBattle.v11 && LUNCBattle.v11.init) {
      try { LUNCBattle.v11.init(LUNCBattle.engine); } catch (e) { console.warn('[v11] init', e); }
    }
    if (LUNCBattle.craters && LUNCBattle.craters.init && ground) {
      try { LUNCBattle.craters.init({ THREE, scene, ground }); } catch (e) { console.warn('[craters] init', e); }
    }
    if (LUNCBattle.v12 && LUNCBattle.v12.init) {
      try { LUNCBattle.v12.init(LUNCBattle.engine); } catch (e) { console.warn('[v12] init', e); }
    }

    // -------------------- Animation --------------------
    const clock=new THREE.Clock();
    let activeExplosionApprox = 0;
    if (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.setCountsProvider) {
      LUNCBattle.quality.setCountsProvider(function () {
        let smokeN = 0;
        for (let i = 0; i < particlePool.length; i++) {
          if (particlePool[i].userData && particlePool[i].userData.smoke) smokeN++;
        }
        var matCount = null;
        try {
          if (window.LUNCBattle && LUNCBattle.materials && LUNCBattle.materials.getCount) {
            matCount = LUNCBattle.materials.getCount();
          }
        } catch (_) {}
        return {
          units: bulls.length + bears.length,
          projectiles: projectilePool.length,
          particles: particlePool.length,
          explosions: activeExplosionApprox,
          smoke: smokeN,
          materials: matCount ? matCount.total : null,
          materialsShared: matCount ? matCount.shared : null
        };
      });
    }
    function animate() {
      requestAnimationFrame(animate);
      if (cadence) cadence.markRaf();
      // v9.4.7 CRITICAL: PERF/FPS must use wall-clock RAF interval (performance.now), NOT sim-capped dt.
      // Old path: dt=Math.min(.04,clock.getDelta()) → quality.tick(dt) could never report worse than 25 FPS / 40.0ms.
      const wallNowMs = performance.now();
      let wallDtSec = 1 / 60;
      if (animate._lastWallMs != null) {
        wallDtSec = Math.max(0, (wallNowMs - animate._lastWallMs) / 1000);
      }
      animate._lastWallMs = wallNowMs;
      try { stepBattleLogic(wallDtSec); tickUtcClock(); } catch (e) { if (!animate._logicErr) { animate._logicErr = 1; console.warn('[logic]', e); } }
      // Drain THREE.Clock so getDelta stays consistent if used elsewhere; do not feed it to PERF.
      clock.getDelta();
      const dt = Math.min(0.04, wallDtSec > 0 ? wallDtSec : 0.0167);
      // v10: player pause freezes the sim/FX but keeps camera + render alive (orbit while paused)
      const freezeSim = !!(stallMod && stallMod.flags && stallMod.flags.freeze) || engineState.paused;
      if (atmosphereApi) atmosphereApi.update(dt, performance.now() * 0.001, camera);
      if (window.LUNCBattle && LUNCBattle.wetStreets) LUNCBattle.wetStreets.tick(dt);
      if (window.LUNCBattle && LUNCBattle.finrow) LUNCBattle.finrow.tick(dt);
      if (window.LUNCBattle && LUNCBattle.deadfire) LUNCBattle.deadfire.tick(dt);
      if (window.LUNCBattle && LUNCBattle.commander && LUNCBattle.commander.tick) {
        try { LUNCBattle.commander.tick(engineState.paused ? 0 : dt, wallDtSec); } catch (e) { if (!animate._cmdErr) { animate._cmdErr = 1; console.warn('[commander]', e); } }
      }
      if (cadence && !freezeSim) cadence.markSim();
      if (window.LUNCBattle && LUNCBattle.lod && LUNCBattle.lod.beginFrame) {
        LUNCBattle.lod.beginFrame();
      }
      if (cameraCtrl) cameraShake = cameraCtrl.update(dt, keys, cameraShake);
      else controls.update();
      if (freezeSim) {
        if (window.LUNCBattle && LUNCBattle.lod && LUNCBattle.lod.endFrame) {
          LUNCBattle.lod.endFrame();
        }
        function runQualityFreeze() {
          if (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.tick) {
            LUNCBattle.quality.tick(wallDtSec, renderer);
          }
        }
        if (cadence && cadence.time) cadence.time('quality', runQualityFreeze);
        else runQualityFreeze();
        function runRenderFreeze() {
          if (stallMod && typeof stallMod.timedRender === 'function') {
            stallMod.timedRender(renderer, scene, camera, drawFrame);
          } else if (!(stallMod && stallMod.flags && stallMod.flags.norender)) {
            drawFrame();
          }
          if (cadence) cadence.markRender();
        }
        if (cadence && cadence.time) cadence.time('render', runRenderFreeze);
        else runRenderFreeze();
        if (stallMod && typeof stallMod.endFrame === 'function') stallMod.endFrame(renderer, scene, camera);
        if (cadence && cadence.endFrame) cadence.endFrame(renderer);
        return;
      }
      if (priceTerritoryApi) {
        priceTerritoryApi.updateFrontline(dt);
        targetX = priceTerritoryApi.getFrontlineX();
      } else {
        const mid=(rangeLow+rangeHigh)/2, span=Math.max(rangeHigh-rangeLow,1e-12);
        targetX=THREE.MathUtils.clamp(((price-mid)/span)*28,-25,25);
      }

      const now=performance.now()*.001;
      // v12.0.14 realism pass 2 (armies) hooks — null with ?realism=0
      const ARMY_RZ = (window.LUNCBattle && LUNCBattle.armyRealism && LUNCBattle.armyRealism.postTick) ? LUNCBattle.armyRealism : null;
      function tickAirCombat(u, side, dt, now) {
        const ud = u.userData;
        const type = ud.type | 0;
        const prevX = u.position.x;
        const prevZ = u.position.z;
        if (type === 3) {
          tickHeliCombat(u, side, dt, now);
        } else if (type === 4) {
          // v9.4.11: authoritative jet attack choreography (runId-synced impacts)
          tickJetCombat(u, side, dt, now);
        }
        if (type !== 4) {
          ud.velX = (u.position.x - prevX) / Math.max(dt, 1e-4);
        }
        if (unitsApi && unitsApi.tickUnit) {
          unitsApi.tickUnit(u, dt, now, {
            momentum: momentum, targetX: targetX, mobile: mobileGfx,
            cameraPos: camera.position,
            camera: camera,
            enableLodSwap: false
          });
        }
        // Keep altitude (do not snap to terrain)
        if (type === 3) u.position.y = Math.max(6.5, u.position.y);
        if (type === 4) u.position.y = Math.max(7.5, u.position.y);
      }

      function moveArmy(arr,side) {
        const momAbs = Math.abs(momentum);
        const contested = momAbs < 0.055;
        const urgent = momAbs > 0.12;
        arr.forEach(u=>{
          const type=u.userData.type|0;
          if (type === 3 || type === 4 || u.userData.air) {
            tickAirCombat(u, side, dt, now);
            return;
          }
          const rank=type===0?0:type===1?1:2;
          const depth = (u.userData.home && u.userData.home.depth != null)
            ? u.userData.home.depth
            : (7.8 + rank * 6.2);
          let desired=targetX+side*depth;
          // v11.2-ai: optional autonomous steering (cosmetic; applied BEFORE the frontline clamp)
          if (window.LUNCBattle && LUNCBattle.ai && LUNCBattle.ai.steer) {
            if (u.userData.rdDown) u.userData.shot = Math.max(u.userData.shot || 0, 1);
            const ai = LUNCBattle.ai.steer(u, side, targetX, dt);
            if (ai) { desired += ai.dx; u.position.z += (ai.z - u.position.z) * Math.min(1, dt * ai.rate * 0.6); }
          }
          // Keep staging: bulls west / bears east; infantry may only slightly overrun frontline
          const maxOver = type===0 ? 2.4 : (type===1 ? 1.15 : 0.35);
          if (side < 0) desired = Math.min(desired, targetX - 0.85 + maxOver);
          else desired = Math.max(desired, targetX + 0.85 - maxOver);
          const dx=desired-u.position.x;
          // Speed from momentum urgency: stronger |momentum| → faster approach
          let rate;
          if (type === 0) rate = urgent ? 2.1 : contested ? 0.55 : 1.35;
          else if (type === 1) rate = urgent ? 0.95 : contested ? 0.35 : 0.7;
          else rate = contested ? 0.12 : 0.28; // arty mostly holds rear
          // Near desired + contested → idle more (slow crawl)
          if (contested && Math.abs(dx) < 1.2) rate *= 0.25;
          let step = dx * Math.min(1, dt * rate);
          // v12.0.14 realism (cosmetic): vehicles accelerate/brake toward the SAME desired X (front math untouched)
          if (ARMY_RZ) step = ARMY_RZ.limitStep(u, type, step, dx, dt);
          const prevX = u.position.x;
          u.position.x += step;
          const speed = Math.abs(step) / Math.max(dt, 1e-4);
          u.userData.speed = speed;
          u.userData.velX = (u.position.x - prevX) / Math.max(dt, 1e-4);
          // Orient toward enemy frontline (±x)
          u.userData.facing = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + ((u.userData.home && u.userData.home.yaw) || 0);
          maybeFire(u, side<0?0xe4675f:tokens[current].color, dt);
          if (unitsApi && unitsApi.tickUnit) {
            unitsApi.tickUnit(u, dt, now, {
              momentum: momentum, targetX: targetX, mobile: mobileGfx,
              cameraPos: camera.position,
              camera: camera,
              enableLodSwap: !!(window.LUNCBattle && LUNCBattle.assets && LUNCBattle.assets.getMode && LUNCBattle.assets.getMode() === 'GLTF')
            });
          }
          // v8.3: apply rootBob after tickUnit so infantry bob is same-frame
          u.position.y = terrainHeight(u.position.x, u.position.z) + (u.userData.rootBob || 0);
          if (ARMY_RZ && type !== 0) ARMY_RZ.postTick(u, type, side, dt, now, targetX);
        });
        if (ARMY_RZ) ARMY_RZ.separate(arr, dt);
      }
      function runUnits() {
        // Ground units only timed as "units"; air branch timed separately below.
        function moveGround(arr, side) {
          const momAbs = Math.abs(momentum);
          const contested = momAbs < 0.055;
          const urgent = momAbs > 0.12;
          arr.forEach(u => {
            const type = u.userData.type | 0;
            if (type === 3 || type === 4 || u.userData.air) return;
            const rank = type === 0 ? 0 : type === 1 ? 1 : 2;
            const depth = (u.userData.home && u.userData.home.depth != null)
              ? u.userData.home.depth
              : (7.8 + rank * 6.2);
            let desired = targetX + side * depth;
            // v11.2-ai: optional autonomous steering (cosmetic; applied BEFORE the frontline clamp)
            if (window.LUNCBattle && LUNCBattle.ai && LUNCBattle.ai.steer) {
              if (u.userData.rdDown) u.userData.shot = Math.max(u.userData.shot || 0, 1);
              const ai = LUNCBattle.ai.steer(u, side, targetX, dt);
              if (ai) { desired += ai.dx; u.position.z += (ai.z - u.position.z) * Math.min(1, dt * ai.rate * 0.6); }
            }
            const maxOver = type === 0 ? 2.4 : (type === 1 ? 1.15 : 0.35);
            if (side < 0) desired = Math.min(desired, targetX - 0.85 + maxOver);
            else desired = Math.max(desired, targetX + 0.85 - maxOver);
            const dx = desired - u.position.x;
            let rate;
            if (type === 0) rate = urgent ? 2.1 : contested ? 0.55 : 1.35;
            else if (type === 1) rate = urgent ? 0.95 : contested ? 0.35 : 0.7;
            else rate = contested ? 0.12 : 0.28;
            if (contested && Math.abs(dx) < 1.2) rate *= 0.25;
            let step = dx * Math.min(1, dt * rate);
            if (ARMY_RZ) step = ARMY_RZ.limitStep(u, type, step, dx, dt);
            const prevX = u.position.x;
            u.position.x += step;
            u.userData.speed = Math.abs(step) / Math.max(dt, 1e-4);
            u.userData.velX = (u.position.x - prevX) / Math.max(dt, 1e-4);
            u.userData.facing = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + ((u.userData.home && u.userData.home.yaw) || 0);
            maybeFire(u, side < 0 ? 0xe4675f : tokens[current].color, dt);
            if (unitsApi && unitsApi.tickUnit) {
              unitsApi.tickUnit(u, dt, now, {
                momentum: momentum, targetX: targetX, mobile: mobileGfx,
                cameraPos: camera.position, camera: camera,
                enableLodSwap: !!(window.LUNCBattle && LUNCBattle.assets && LUNCBattle.assets.getMode && LUNCBattle.assets.getMode() === 'GLTF')
              });
            }
            u.position.y = terrainHeight(u.position.x, u.position.z) + (u.userData.rootBob || 0);
            if (ARMY_RZ && type !== 0) ARMY_RZ.postTick(u, type, side, dt, now, targetX);
          });
          if (ARMY_RZ) ARMY_RZ.separate(arr, dt);
        }
        moveGround(bulls, -1); moveGround(bears, 1);
      }
      function runAir() {
        function moveAir(arr, side) {
          arr.forEach(u => {
            const type = u.userData.type | 0;
            if (!(type === 3 || type === 4 || u.userData.air)) return;
            tickAirCombat(u, side, dt, now);
          });
        }
        moveAir(bulls, -1); moveAir(bears, 1);
      }
      if (cadence && cadence.time) {
        cadence.time('units', runUnits);
        cadence.time('air', runAir);
      } else {
        moveArmy(bulls, -1); moveArmy(bears, 1);
      }

      function runEffects() {
        if (effectsApi && typeof effectsApi.tick === 'function') {
          effectsApi.tick(dt, now, camera);
        } else {
          for (let i = projectilePool.length - 1; i >= 0; i--) {
            const b = projectilePool[i], dx = b.userData.tx - b.position.x, step = Math.sign(dx) * b.userData.speed * dt;
            b.position.x += Math.abs(step) > Math.abs(dx) ? dx : step; b.position.y += Math.sin(now * 10 + i) * .015; b.userData.life -= dt;
            if (Math.abs(dx) < .25 || b.userData.life <= 0) { createExplosion(b.position.x, b.position.z, b.userData.color, b.userData.power * .75); scene.remove(b); projectilePool.splice(i, 1); }
          }
          for (let i = particlePool.length - 1; i >= 0; i--) {
            const q = particlePool[i]; q.userData.life -= dt; q.position.x += q.userData.vx * dt; q.position.y += q.userData.vy * dt; q.position.z += q.userData.vz * dt;
            if (!q.userData.smoke) q.userData.vy -= 5.1 * dt; else q.scale.multiplyScalar(1 + dt * .45);
            q.material.opacity = Math.max(0, q.userData.smoke ? q.userData.life * .19 : q.userData.life * 1.2);
            if (q.userData.life <= 0) { scene.remove(q); particlePool.splice(i, 1); }
          }
        }
      }
      if (cadence && cadence.time) cadence.time('effects', runEffects);
      else runEffects();

      // camera shake applied inside cameraCtrl.update (no permanent target drift)
      bullLight.intensity = 1.1 + Math.sin(now * 1.3) * .16; bearLight.intensity = 1.05 + Math.cos(now * 1.25) * .14;

      function runLod() {
        if (envApi && typeof envApi.update === 'function') envApi.update(dt, now, camera);
        if (structuresApi && typeof structuresApi.applyStructureLods === 'function') structuresApi.applyStructureLods(camera);
        if (structuresApi && typeof structuresApi.updateStructures === 'function') structuresApi.updateStructures(dt, now);
        if (window.LUNCBattle && LUNCBattle.lod && LUNCBattle.lod.endFrame) {
          LUNCBattle.lod.endFrame();
        }
        if (window.LUNCBattle && LUNCBattle.lod && LUNCBattle.lod.syncFarInfantry) {
          LUNCBattle.lod.syncFarInfantry(bulls, scene, THREE);
          LUNCBattle.lod.syncFarInfantry(bears, scene, THREE);
        }
      }
      if (cadence && cadence.time) cadence.time('lod', runLod);
      else runLod();

      function runMinimap() {
        if (!minimapApi) return;
        if (!animate._defAcc) animate._defAcc = 0;
        animate._defAcc += dt;
        if (animate._defAcc >= 0.5) {
          animate._defAcc = 0;
          if (priceTerritoryApi && priceTerritoryApi.getDefenseMarkers) {
            minimapApi.setDefenses(priceTerritoryApi.getDefenseMarkers());
          }
        }
        minimapApi.draw();
      }
      if (cadence && cadence.time) cadence.time('minimap', runMinimap);
      else runMinimap();

      function runQuality() {
        if (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.tick) {
          // Wall-clock RAF interval only — never pass Math.min(0.04) sim dt.
          LUNCBattle.quality.tick(wallDtSec, renderer);
        }
      }
      if (cadence && cadence.time) cadence.time('quality', runQuality);
      else runQuality();

      function runRender() {
        if (stallMod && typeof stallMod.timedRender === 'function') {
          stallMod.timedRender(renderer, scene, camera, drawFrame);
        } else if (!(stallMod && stallMod.flags && stallMod.flags.norender)) {
          drawFrame();
        }
        if (cadence) cadence.markRender();
      }
      if (cadence && cadence.time) cadence.time('render', runRender);
      else runRender();

      if (stallMod && typeof stallMod.endFrame === 'function') {
        stallMod.endFrame(renderer, scene, camera);
      }
      if (cadence && cadence.endFrame) cadence.endFrame(renderer);
    }

    addEventListener('resize',()=>{
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
      renderer.setSize(innerWidth,innerHeight);
      if (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.apply) {
        LUNCBattle.quality.apply(renderer, scene, sun, { fillLight: fill, hemiLight: hemi, rimLight: rim, accentLights: [bullLight, bearLight], immediate: false });
      } else {
        renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<760?1.35:1.8));
      }
      if (cadence && typeof cadence.applyAbHooks === 'function') cadence.applyAbHooks(renderer, sun);
    });

    updateStatusUI();
    pushFeed('Battlefield ' + ((window.LUNCBattle && LUNCBattle.config && LUNCBattle.config.BUILD) || 'v8') + ' · post-FX · atmosphere · Commander mode','win');
    pushFeed('Market pressure moves formations and the contested front','info');
    pushFeed('Public build uses HTTPS-safe data feeds','info');

    (function startSoak() {
      var params = new URLSearchParams(location.search);
      if (!params.get('soak') && !params.get('perf')) return;
      var t0 = performance.now();
      var samples = [];
      var gpu = '';
      try {
        var gl = renderer.getContext();
        var ext = gl && gl.getExtension && gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      } catch (_) {}
      function snapshot() {
        var info = renderer.info && renderer.info.render ? renderer.info.render : {};
        var st = (window.LUNCBattle && LUNCBattle.quality && LUNCBattle.quality.getState)
          ? LUNCBattle.quality.getState()
          : null;
        return {
          t: Math.round(performance.now() - t0),
          fps: st ? st.fps : null,
          frameMs: st ? st.frameMs : null,
          calls: info.calls || 0,
          tris: info.triangles || 0,
          units: bulls.length + bears.length
        };
      }
      var iv = setInterval(function () {
        samples.push(snapshot());
        if (performance.now() - t0 < 30000) return;
        clearInterval(iv);
        var fpsVals = samples.map(function (s) { return s.fps; }).filter(function (n) { return n > 0; });
        var avg = 0, min = 0;
        if (fpsVals.length) {
          avg = fpsVals.reduce(function (a, b) { return a + b; }, 0) / fpsVals.length;
          min = Math.min.apply(null, fpsVals);
        }
        var last = samples[samples.length - 1] || {};
        var report = {
          build: (window.LUNCBattle && LUNCBattle.config && LUNCBattle.config.BUILD) || 'v9.4.14',
          durationMs: Math.round(performance.now() - t0),
          avgFps: Math.round(avg * 10) / 10,
          minFps: Math.round(min * 10) / 10,
          calls: last.calls,
          tris: last.tris,
          units: last.units,
          gpu: gpu,
          metal: /metal/i.test(gpu),
          valid: /metal/i.test(gpu) && !/swiftshader|llvmpipe|software/i.test(gpu)
        };
        window.__SOAK__ = report;
        console.info('[LUNC SOAK]', report);
        try {
          var tag = document.getElementById('buildTag');
          if (tag) tag.title = 'SOAK avg ' + report.avgFps + ' min ' + report.minFps + ' · ' + (report.valid ? 'VALID Metal' : 'INVALID (not Metal)');
        } catch (_) {}
      }, 500);
    })();

    animate();
    // Feeds after first frame so a price-helper fault cannot blank the RTS scene
    try { startPriceFeeds(); } catch (e) { console.warn('[startPriceFeeds]', e); }
    try { startContextFeeds(); } catch (e) { console.warn('[startContextFeeds]', e); }
    try { startApiPoll(); } catch (e) { console.warn('[startApiPoll]', e); }

    setInterval(function(){ if(window.LUNCBattle&&LUNCBattle.ui){ LUNCBattle.ui.lastMomentum=Math.max(-1,Math.min(1,momentum)); LUNCBattle.ui.lastMomentumTruth=(priceSource!==SRC.SIM)?LUNCBattle.DataTruth.LIVE:LUNCBattle.DataTruth.SIMULATED; if(depthSource!==SRC.BINANCE && depthSource!==SRC.API){ LUNCBattle.ui.lastBookTruth=LUNCBattle.DataTruth.ESTIMATED; LUNCBattle.ui.lastBookImbalance=(buyWall+sellWall)>0?(buyWall-sellWall)/(buyWall+sellWall):0; } if(typeof LUNCBattle.ui.tickStrength==='function') LUNCBattle.ui.tickStrength(); } }, 2000);
  })();
