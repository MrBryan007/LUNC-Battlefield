/* LUNC Battlefield v12.0.86 — PC & MacBook Ready controls, trackpad, Retina & macOS ergonomics.
 * PC-first foundation: full keyboard + mouse, pointer-lock API for FPS/sniper slices, MacBook trackpad
 * pinch/two-finger zoom & Ctrl+click right-click, fullscreen (F), keybinds & mouse settings overlay (?),
 * Safari/Chrome macOS audio unlock & no page bounce/scroll, DPR change + ultrawide resize guard.
 * Kill switch: ?desktop=0. Never touches market data, armies, frontline or DataTruth labels. */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var doc = global.document;
  var enabled = true;
  try { enabled = new URLSearchParams(global.location.search).get('desktop') !== '0'; } catch (_) {}

  var STORAGE_KEY = 'luncBattle.desktopSettings';
  var DEFAULT_SETTINGS = { sensitivity: 1.0, invertY: false };
  var settings = Object.assign({}, DEFAULT_SETTINGS);

  function loadSettings() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.sensitivity === 'number' && isFinite(parsed.sensitivity)) {
          settings.sensitivity = Math.max(0.25, Math.min(2.5, parsed.sensitivity));
        }
        if (parsed && typeof parsed.invertY === 'boolean') {
          settings.invertY = parsed.invertY;
        }
      }
    } catch (_) {}
  }

  function saveSettings() {
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  loadSettings();

  var pointerLocked = false;
  var lookListeners = [];
  var rightClickListeners = [];
  var modalEl = null;
  var audioUnlocked = false;
  var lastDpr = global.devicePixelRatio || 1;
  var rotKeys = { q: false, e: false };

  function isTypingTarget(t) {
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }

  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      if (LB.sfx && typeof LB.sfx.unlock === 'function') LB.sfx.unlock();
      if (LB.sfx && LB.sfx.ctx && LB.sfx.ctx.state === 'suspended') LB.sfx.ctx.resume();
    } catch (_) {}
  }

  function toggleFullscreen() {
    try {
      var fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
      if (fsEl) {
        var ex = doc.exitFullscreen || doc.webkitExitFullscreen;
        if (ex) { var p = ex.call(doc); if (p && p.catch) p.catch(function () {}); }
      } else {
        var root = doc.documentElement;
        var req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (req) { var p2 = req.call(root); if (p2 && p2.catch) p2.catch(function () {}); }
      }
    } catch (_) {}
  }

  function requestPointerLock(el) {
    try {
      var target = el || (LB.engine && LB.engine.renderer && LB.engine.renderer.domElement) || doc.body;
      var fn = target && (target.requestPointerLock || target.webkitRequestPointerLock);
      if (fn) {
        var res = fn.call(target);
        if (res && typeof res.catch === 'function') res.catch(function () {});
        return true;
      }
    } catch (_) {}
    return false;
  }

  function exitPointerLock() {
    try {
      var fn = doc.exitPointerLock || doc.webkitExitPointerLock;
      if (fn && (doc.pointerLockElement || doc.webkitPointerLockElement)) fn.call(doc);
    } catch (_) {}
  }

  function syncPointerLock() {
    pointerLocked = !!(doc.pointerLockElement || doc.webkitPointerLockElement);
    try {
      global.dispatchEvent(new CustomEvent('lunc-pointerlock-change', { detail: { locked: pointerLocked } }));
    } catch (_) {}
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = doc.createElement('div');
    modalEl.id = 'desktopKeybindsModal';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'PC & MacBook Controls');
    modalEl.innerHTML =
      '<div class="dk-card">' +
      '<h2><span>PC &amp; MacBook Controls</span><button type="button" class="dk-close" id="dkCloseBtn">Esc</button></h2>' +
      '<div class="dk-grid">' +
      '<div class="dk-row"><span>Move / Pan camera</span><kbd>W A S D</kbd></div>' +
      '<div class="dk-row"><span>Rotate camera</span><kbd>Q / E</kbd></div>' +
      '<div class="dk-row"><span>Zoom (mouse / trackpad)</span><kbd>Scroll / Pinch</kbd></div>' +
      '<div class="dk-row"><span>Reset camera</span><kbd>0 / Home</kbd></div>' +
      '<div class="dk-row"><span>Commander strikes</span><kbd>1 / 2 / 3</kbd></div>' +
      '<div class="dk-row"><span>Tactical Map</span><kbd>M</kbd></div>' +
      '<div class="dk-row"><span>Hide UI</span><kbd>H</kbd></div>' +
      '<div class="dk-row"><span>Focus Frontline</span><kbd>F</kbd></div>' +
        '<div class="dk-row"><span>Fullscreen</span><kbd>Shift+F</kbd></div>' +
      '<div class="dk-row"><span>Perf overlay</span><kbd>Shift + P</kbd></div>' +
      '<div class="dk-row"><span>Pause / Release mouse</span><kbd>P / Esc</kbd></div>' +
      '<div class="dk-row"><span>Right-click (MacBook)</span><kbd>2-finger / Ctrl+Click</kbd></div>' +
      '<div class="dk-row"><span>FPS Dual Pistols / Reload</span><kbd>LMB / RMB · R / Q / E</kbd></div>' +
      '<div class="dk-row"><span>Scoped Rifle Zoom / Breath</span><kbd>Hold RMB · Shift</kbd></div>' +
      '<div class="dk-row"><span>Controls overlay</span><kbd>?</kbd></div>' +
      '</div>' +
      '<div class="dk-prefs">' +
      '<div class="dk-pref-row"><label for="dkSensSlider">Mouse Sensitivity (<strong id="dkSensVal">' + settings.sensitivity.toFixed(2) + '×</strong>)</label>' +
      '<input id="dkSensSlider" type="range" min="0.25" max="2.5" step="0.05" value="' + settings.sensitivity + '"></div>' +
      '<div class="dk-pref-row"><label for="dkInvertY">Invert Y-Axis (FPS / Look)</label>' +
      '<input id="dkInvertY" type="checkbox"' + (settings.invertY ? ' checked' : '') + '></div>' +
      '</div></div>';
    doc.body.appendChild(modalEl);
    modalEl.addEventListener('click', function (e) { if (e.target === modalEl) setModalOpen(false); });
    var closeBtn = doc.getElementById('dkCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', function () { setModalOpen(false); });
    var slider = doc.getElementById('dkSensSlider');
    var valEl = doc.getElementById('dkSensVal');
    if (slider) {
      slider.addEventListener('input', function () {
        settings.sensitivity = Math.max(0.25, Math.min(2.5, parseFloat(slider.value) || 1.0));
        if (valEl) valEl.textContent = settings.sensitivity.toFixed(2) + '×';
        saveSettings();
      });
    }
    var inv = doc.getElementById('dkInvertY');
    if (inv) {
      inv.addEventListener('change', function () {
        settings.invertY = !!inv.checked;
        saveSettings();
      });
    }
    return modalEl;
  }

  function setModalOpen(on) {
    var m = ensureModal();
    m.classList.toggle('open', !!on);
  }

  function isModalOpen() {
    return !!(modalEl && modalEl.classList.contains('open'));
  }

  function toggleHideUi() {
    var btn = doc.getElementById('hideUiBtn') || doc.querySelector('[data-action="hide-ui"]');
    if (btn && typeof btn.click === 'function') { btn.click(); return; }
    var off = doc.body.getAttribute('data-ui') === 'off';
    if (off) doc.body.removeAttribute('data-ui');
    else doc.body.setAttribute('data-ui', 'off');
  }

  function toggleTacMap() {
    try {
      var btn = doc.querySelector('[data-dock="map"], [data-sheet="map"]');
      if (btn && typeof btn.click === 'function') btn.click();
    } catch (_) {}
  }

  function resetCamera() {
    try {
      var E = LB.engine;
      if (E && E.camera && E.controls && E.controls.target) {
        E.camera.position.set(0, 26, 46);
        E.controls.target.set(0, 1.2, 0);
        E.controls.update();
      }
    } catch (_) {}
  }

  function handleCameraZoom(delta) {
    try {
      var E = LB.engine;
      if (!E || !E.camera || !E.controls || !E.controls.target) return;
      var offset = E.camera.position.clone().sub(E.controls.target);
      var dist = offset.length();
      var minD = E.controls.minDistance || 18;
      var maxD = E.controls.maxDistance || 90;
      var next = Math.max(minD, Math.min(maxD, dist * (1 + delta)));
      offset.setLength(next);
      E.camera.position.copy(E.controls.target).add(offset);
      E.controls.update();
    } catch (_) {}
  }

  function handleResizeAndDpr() {
    try {
      var E = LB.engine;
      if (!E || !E.renderer || !E.camera) return;
      var w = global.innerWidth || 1280;
      var h = Math.max(1, global.innerHeight || 720);
      E.camera.aspect = w / h;
      E.camera.updateProjectionMatrix();
      E.renderer.setSize(w, h, false);
      var curDpr = global.devicePixelRatio || 1;
      if (curDpr !== lastDpr && LB.quality && LB.quality.apply) {
        lastDpr = curDpr;
        LB.quality.apply(E.renderer, E.scene, null, { immediate: true });
      }
    } catch (_) {}
  }

  function init() {
    if (!enabled) return;

    // Audio unlock on first interaction (Safari & Chrome macOS)
    ['pointerdown', 'keydown', 'click'].forEach(function (ev) {
      global.addEventListener(ev, unlockAudio, { passive: true, once: true });
    });

    // Pointer lock listeners
    doc.addEventListener('pointerlockchange', syncPointerLock);
    doc.addEventListener('webkitpointerlockchange', syncPointerLock);
    doc.addEventListener('pointerlockerror', function () { pointerLocked = false; });

    // Mouse look delta (pointer-lock consumers)
    global.addEventListener('mousemove', function (e) {
      if (!pointerLocked || !lookListeners.length) return;
      var dx = (e.movementX || 0) * settings.sensitivity;
      var dy = (e.movementY || 0) * settings.sensitivity * (settings.invertY ? -1 : 1);
      for (var i = 0; i < lookListeners.length; i++) {
        try { lookListeners[i](dx, dy, e); } catch (_) {}
      }
    });

    // Trackpad pinch-zoom & smooth wheel (prevent macOS browser zoom / bounce)
    global.addEventListener('wheel', function (e) {
      if (isModalOpen()) return;
      var t = e.target;
      if (t && t.closest && t.closest('.sheet, .panel, #leftPanel, #rightPanel, .dk-card')) return;
      if (e.ctrlKey) {
        // Trackpad pinch gesture on macOS Chrome/Safari
        e.preventDefault();
        handleCameraZoom(Math.max(-0.22, Math.min(0.22, e.deltaY * 0.008)));
      }
    }, { passive: false });

    // Ctrl+click and two-finger click -> unified right-click event on canvas
    global.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.tagName === 'CANVAS') {
        e.preventDefault();
        for (var i = 0; i < rightClickListeners.length; i++) {
          try { rightClickListeners[i](e); } catch (_) {}
        }
        try { global.dispatchEvent(new CustomEvent('lunc-right-click', { detail: { clientX: e.clientX, clientY: e.clientY } })); } catch (_) {}
      }
    });
    global.addEventListener('mousedown', function (e) {
      if (e.target && e.target.tagName === 'CANVAS' && e.button === 0 && e.ctrlKey) {
        e.preventDefault();
        for (var i = 0; i < rightClickListeners.length; i++) {
          try { rightClickListeners[i](e); } catch (_) {}
        }
        try { global.dispatchEvent(new CustomEvent('lunc-right-click', { detail: { clientX: e.clientX, clientY: e.clientY, ctrlClick: true } })); } catch (_) {}
      }
    });

    // Keyboard shortcuts
    global.addEventListener('keydown', function (e) {
      if (isTypingTarget(e.target)) return;
      if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) {
        e.preventDefault();
        setModalOpen(!isModalOpen());
        return;
      }
      if (e.code === 'Escape') {
        if (pointerLocked) { exitPointerLock(); return; }
        if (isModalOpen()) { setModalOpen(false); e.stopImmediatePropagation(); return; }
      }
      if (isModalOpen()) return;
      if (e.code === 'KeyF' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'KeyF' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (LB.engine && typeof LB.engine.focusFrontline === 'function') LB.engine.focusFrontline(true);
      } else if (e.code === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleHideUi();
      } else if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        toggleTacMap();
      } else if (e.code === 'Digit0' || e.code === 'Home') {
        resetCamera();
      } else if (e.code === 'KeyQ' && !pointerLocked) {
        rotKeys.q = true;
      } else if (e.code === 'KeyE' && !pointerLocked) {
        rotKeys.e = true;
      }
    });

    global.addEventListener('keyup', function (e) {
      if (e.code === 'KeyQ') rotKeys.q = false;
      if (e.code === 'KeyE') rotKeys.e = false;
    });

    // Frame-rate independent Q/E camera orbit loop (120 Hz ProMotion safe)
    var prevT = performance.now();
    function tickRot(now) {
      var dt = Math.min(0.05, Math.max(0, (now - prevT) * 0.001));
      prevT = now;
      if ((rotKeys.q || rotKeys.e) && !pointerLocked && LB.engine && LB.engine.camera && LB.engine.controls) {
        var dir = (rotKeys.q ? 1 : 0) - (rotKeys.e ? 1 : 0);
        if (dir !== 0) {
          var E = LB.engine;
          var off = E.camera.position.clone().sub(E.controls.target);
          var ang = dir * 1.15 * dt;
          var cs = Math.cos(ang), sn = Math.sin(ang);
          var nx = off.x * cs - off.z * sn;
          var nz = off.x * sn + off.z * cs;
          off.x = nx; off.z = nz;
          E.camera.position.copy(E.controls.target).add(off);
          E.controls.update();
        }
      }
      global.requestAnimationFrame(tickRot);
    }
    global.requestAnimationFrame(tickRot);

    // Resize & ultrawide guard
    global.addEventListener('resize', handleResizeAndDpr);
  }

  LB.desktop = {
    isEnabled: function () { return enabled; },
    getSettings: function () { return Object.assign({}, settings); },
    setSettings: function (patch) {
      if (patch && typeof patch.sensitivity === 'number' && isFinite(patch.sensitivity)) {
        settings.sensitivity = Math.max(0.25, Math.min(2.5, patch.sensitivity));
      }
      if (patch && typeof patch.invertY === 'boolean') settings.invertY = patch.invertY;
      saveSettings();
      return Object.assign({}, settings);
    },
    toggleKeybinds: function () { setModalOpen(!isModalOpen()); },
    isKeybindsOpen: isModalOpen,
    toggleFullscreen: toggleFullscreen,
    requestPointerLock: requestPointerLock,
    exitPointerLock: exitPointerLock,
    isPointerLocked: function () { return pointerLocked; },
    onMouseLook: function (fn) { if (typeof fn === 'function') lookListeners.push(fn); },
    onRightClick: function (fn) { if (typeof fn === 'function') rightClickListeners.push(fn); }
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
