/* LUNC Battlefield v12.0.95 DRONE HAZE — altitude-aware aerial perspective (?dronehaze=0 kill switch)
 *
 * From full zoom-out (Commander top-down / drone altitude) the warm ground-level fog washed the whole map
 * into a flat pale cream. This module adjusts the fog only for the duration of each render, based on the
 * rendering camera's altitude:
 *   - camera y <= 30 m: untouched (ground-level look, weather fog and dusk/night tints stay exactly as before)
 *   - 30..90 m: fog near/far are pushed out (up to x2.4 far, x1.8 near; FogExp2 density / 2.4) so the field keeps
 *     its natural greens and browns, and the fog color drifts toward a cool blue-grey aerial haze.
 * The original fog values are saved in scene.onBeforeRender and restored in scene.onAfterRender, so sky-light,
 * weather, theaters and battlefield-look fog logic never see a changed value. Heavy-fog weather is respected:
 * the push-out is reduced when the base fog is already dense (far < 140).
 * Far-ground harmonize: ground skirt + ridge foothills get the field's sky-light level (they were lit pale cream
 * from altitude); the skirt also gets the field's CC0 leafy_grass albedo when that texture is loaded.
 * API: LUNCBattle.droneHaze = { getState(), setEnabled(bool) }
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var params; try { params = new URLSearchParams(global.location ? global.location.search : ''); } catch (_) { params = null; }
  var on = !(params && params.get('dronehaze') === '0');
  var stats = { enabled: on, hooked: false, t: 0, camY: 0, near: 0, far: 0 };
  var saved = { has: false, near: 0, far: 0, density: 0, r: 0, g: 0, b: 0 };
  var HAZE = { r: 0.62, g: 0.69, b: 0.76 }; // cool aerial blue-grey (linear-ish working values)

  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function before(renderer, scene, camera) {
    saved.has = false;
    if (!on || !scene || !scene.fog || !camera) return;
    var f = scene.fog, y = camera.position ? camera.position.y : 0;
    if (camera.isOrthographicCamera) return; // minimap / shadow-style ortho views keep their own fog
    var t = smooth(30, 90, y);
    stats.camY = Math.round(y); stats.t = Math.round(t * 100) / 100;
    if (t <= 0) return;
    saved.has = true;
    saved.r = f.color.r; saved.g = f.color.g; saved.b = f.color.b;
    if (f.isFog) {
      saved.near = f.near; saved.far = f.far;
      var dense = f.far < 140 ? 0.45 : 1; // weather fog stays heavy
      f.far = f.far * (1 + 1.4 * t * dense);
      f.near = f.near * (1 + 0.8 * t * dense);
      stats.near = Math.round(f.near); stats.far = Math.round(f.far);
    } else if (f.isFogExp2) {
      saved.density = f.density;
      f.density = f.density / (1 + 1.4 * t);
    }
    var k = 0.38 * t;
    f.color.r += (HAZE.r - f.color.r) * k * (f.color.r > HAZE.r ? 1 : 0.5);
    f.color.g += (HAZE.g - f.color.g) * k * (f.color.g > HAZE.g ? 1 : 0.5);
    f.color.b += (HAZE.b - f.color.b) * k;
  }
  function after(renderer, scene) {
    if (!saved.has || !scene || !scene.fog) return;
    var f = scene.fog;
    f.color.setRGB(saved.r, saved.g, saved.b);
    if (f.isFog) { f.near = saved.near; f.far = saved.far; } else if (f.isFogExp2) f.density = saved.density;
    saved.has = false;
  }

  function hook() {
    var E = LB.engine;
    if (!E || !E.scene) { setTimeout(hook, 250); return; }
    var sc = E.scene;
    var prevB = sc.onBeforeRender, prevA = sc.onAfterRender;
    sc.onBeforeRender = function (r, s, c, rt) { if (typeof prevB === 'function') prevB.call(this, r, s, c, rt); before(r, s, c); };
    sc.onAfterRender = function (r, s, c) { after(r, s); if (typeof prevA === 'function') prevA.call(this, r, s, c); };
    stats.hooked = true;
    harmonize(0);
  }

  // Far-ground harmonize: the ground skirt outside the playfield and the ridge foothills used envMapIntensity 1.0
  // under the HDRI sky light (the field terrain uses 0.34), so from altitude they lit up pale cream. Match them to
  // the field: lower sky-light, and give the skirt the same CC0 leafy_grass albedo + a natural olive tint.
  function harmonize(tries) {
    var E = LB.engine; if (!E || !E.scene) return;
    var T = global.THREE, gm = LB.materials && LB.materials.get ? LB.materials.get('terrain.ground') : null;
    var skirt = null, ridges = [];
    E.scene.traverse(function (o) { if (!o.isMesh) return; if (o.name === 'ground-skirt') skirt = o; else if (o.name === 'ridge-terrain') ridges.push(o); });
    var ready = skirt && gm && gm.map && gm.map.image && gm.map.image.width;
    if (!ready && tries < 60) { setTimeout(function () { harmonize(tries + 1); }, 500); if (!skirt) return; }
    if (skirt && skirt.material && !skirt.userData.droneHaze && skirt.material.color && skirt.material.color.getHex() === 0x55603f) {
      var m = skirt.material;
      m.envMapIntensity = 0.3;
      if (ready && T) {
        var tex = gm.map.clone(); tex.needsUpdate = true;
        tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(160, 160);
        m.map = tex; m.color.setHex(0x55663c);
        skirt.userData.droneHaze = true; stats.skirt = 'leafy';
      } else stats.skirt = 'env';
      m.needsUpdate = true;
    }
    ridges.forEach(function (r) { if (r.material && !r.userData.droneHaze && r.material.envMapIntensity > 0.5) { r.material.envMapIntensity = 0.45; r.userData.droneHaze = true; stats.ridges = (stats.ridges || 0) + 1; } });
  }
  if (on) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else setTimeout(hook, 60); }

  LB.droneHaze = {
    getState: function () { return Object.assign({}, stats); },
    setEnabled: function (v) { on = !!v; stats.enabled = on; if (on && !stats.hooked) hook(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
