/* LUNC Battlefield v11.1 — loading screen + shader warm-up.
 * Purely presentational. Waits for the engine and the V11 model bake, then compiles every
 * shader program (renderer.compile with all hidden objects temporarily visible, plus one
 * explosion / strike / tracer / muzzle flash / Commander blast spawned behind the overlay)
 * so the first real explosion or strike doesn't hitch. Never touches market/feed values.
 * ?loader=0 skips it. ?perf=1 adds a long-task counter (LUNCBattle.perfStats).
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle || (global.LUNCBattle = {});
  var qs; try { qs = new URLSearchParams(location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var el = document.getElementById('loadScreen');
  var bar = document.getElementById('loadBar');
  var txt = document.getElementById('loadText');
  var t0 = performance.now(), MAX_WAIT = 25000;
  var state = { phase: 'boot', warmed: false, compileMs: 0, totalMs: 0, v11: null };
  LB.loader = { getState: function () { return Object.assign({}, state); } };

  // perf: long-task counter (reported by ?perf=1 and the headless checks)
  var perf = { longTasks: 0, longestTask: 0, longTasksAfterLoad: 0, longestAfterLoad: 0 };
  LB.perfStats = perf;
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) {
        perf.longTasks++; perf.longestTask = Math.max(perf.longestTask, Math.round(e.duration));
        if (state.warmed) { perf.longTasksAfterLoad++; perf.longestAfterLoad = Math.max(perf.longestAfterLoad, Math.round(e.duration)); }
      });
    }).observe({ entryTypes: ['longtask'] });
  } catch (_) {}

  function set(p, msg) {
    if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%';
    if (txt && msg) txt.textContent = msg;
  }
  function hide() {
    state.totalMs = Math.round(performance.now() - t0);
    if (!el) return;
    el.classList.add('done');
    setTimeout(function () { el.style.display = 'none'; }, 450);
  }
  if (qs.get('loader') === '0') { if (el) el.style.display = 'none'; state.phase = 'skipped'; state.warmed = true; return; }

  function warm() {
    state.phase = 'warm';
    set(0.92, 'Starting battlefield…');
    // v12.0.101: do not block startup for 30-60s compiling every hidden shader synchronously;
    // let 2 animation frames paint the scene, then unlock the menu immediately.
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      state.warmed = true; state.phase = 'done';
      set(1, 'Ready');
      hide();
    }); });
  }

  function poll() {
    var eng = LB.engine;
    if (!eng || !eng.scene) { set(0.25, 'Building battlefield…'); return setTimeout(poll, 50); }
    var v = LB.v11;
    state.v11 = v && v.getStats ? v.getStats().loaded : null;
    warm();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poll); else poll();
})(window);
