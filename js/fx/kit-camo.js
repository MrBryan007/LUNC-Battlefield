/* LUNC Battlefield v12.0.94 FIELD KIT — faction camo for the rigged LOD0 soldiers (?kitcamo=0 kill switch)
 *
 * Fixes the v12.0.93 review item "rigged LOD0 soldiers render orange/bronze": the stock rigged soldier
 * atlas has tan armor plates and red stripes. At load time this module repaints that atlas on a canvas:
 *   - tan armor plates  -> faction camo (Bull: woodland olive/green/brown/black; Bear: ash-grey urban)
 *   - olive fabric      -> faction fabric tone (Bull olive drab; Bear charcoal ash)
 *   - red stripes       -> faction insignia (Bull emerald; Bear crimson)
 *   - dark straps, metal, chips and scratches keep their original value, so the wear detail survives.
 * Luminance from the original texel shades every recolor, so seams, folds and edge wear stay readable.
 * Two wear variants per faction (clean / field-dusty), so neighbouring soldiers are not clones.
 * No new binary assets: everything is derived at runtime from the already-licensed model texture.
 * API: LUNCBattle.kitCamo = { enabled(), material(srcMat, faction, variant), getState() }
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var params; try { params = new URLSearchParams(global.location ? global.location.search : ''); } catch (_) { params = null; }
  var on = !(params && params.get('kitcamo') === '0');

  var PALETTES = {
    bull: { camo: ['#56633b', '#34402a', '#6b6046', '#1f2419'], fabric: '#4a5233', insignia: '#2fb36a' },
    bear: { camo: ['#5f6262', '#3c3f42', '#77756e', '#232528'], fabric: '#3f4246', insignia: '#c3322c' }
  };
  var DUST = [138, 127, 102];
  var cache = {};      // key -> material
  var texCache = {};   // key -> texture
  var stats = { enabled: on, textures: 0, materials: 0, ms: 0, failed: 0, lastError: null };

  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Smooth value-noise grid (bilinear, smoothstep) used for the camo blobs.
  function makeNoise(n, rnd) {
    var g = new Float32Array(n * n); for (var i = 0; i < g.length; i++) g[i] = rnd();
    return function (u, v) {
      var x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = g[((y0 % n) * n + (x0 % n))], b = g[((y0 % n) * n + ((x0 + 1) % n))], c = g[(((y0 + 1) % n) * n + (x0 % n))], d = g[(((y0 + 1) % n) * n + ((x0 + 1) % n))];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
  }

  function buildTexture(srcTex, faction, variant) {
    var THREE = global.THREE;
    var img = srcTex && srcTex.image;
    if (!img || !img.width) return null;
    var W = Math.min(1024, img.width), H = Math.min(1024, img.height);
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    var id = ctx.getImageData(0, 0, W, H), px = id.data;
    var pal = PALETTES[faction] || PALETTES.bull;
    var camo = pal.camo.map(hex), fab = hex(pal.fabric), ins = hex(pal.insignia);
    var rnd = mulberry((faction === 'bull' ? 101 : 707) + variant * 31);
    var n1 = makeNoise(9, rnd), n2 = makeNoise(23, rnd), n3 = makeNoise(17, rnd);
    var dust = variant === 1 ? 0.2 : 0.04;
    for (var y = 0; y < H; y++) {
      var v = y / H;
      for (var x = 0; x < W; x++) {
        var o = (y * W + x) * 4, r = px[o], g = px[o + 1], b = px[o + 2];
        var lum = 0.299 * r + 0.587 * g + 0.114 * b;
        var col = null, shade = 1;
        if (r > 110 && r > g * 1.7 && r > b * 1.7) {               // red stripe -> faction insignia
          col = ins; shade = Math.min(1.25, Math.max(0.35, lum / 70));
        } else if (r > 120 && r > g && g > b && (r - b) > 40) {     // tan armor plate -> camo
          var u = x / W, f = 0.62 * n1(u, v) + 0.38 * n2(u, v), k = n3(u, v);
          var idx = f < 0.36 ? 1 : f < 0.52 ? 0 : f < 0.66 ? 2 : 3;
          if (idx === 3 && k < 0.45) idx = 0;
          col = camo[idx]; shade = Math.min(1.15, Math.max(0.3, lum / 205));
        } else if (g >= r * 0.92 && g > b + 6 && lum > 30 && lum < 140) { // olive fabric -> faction fabric
          col = fab; shade = Math.min(1.3, Math.max(0.35, lum / 78));
        }
        if (col) {
          var cr = col[0] * shade, cg = col[1] * shade, cb = col[2] * shade;
          cr += (DUST[0] - cr) * dust; cg += (DUST[1] - cg) * dust; cb += (DUST[2] - cb) * dust;
          px[o] = cr > 255 ? 255 : cr; px[o + 1] = cg > 255 ? 255 : cg; px[o + 2] = cb > 255 ? 255 : cb;
        } else if (dust > 0.1 && lum > 25) {
          px[o] += (DUST[0] - px[o]) * 0.08; px[o + 1] += (DUST[1] - px[o + 1]) * 0.08; px[o + 2] += (DUST[2] - px[o + 2]) * 0.08;
        }
      }
    }
    ctx.putImageData(id, 0, 0);
    var t = new THREE.CanvasTexture(cv);
    t.flipY = srcTex.flipY; t.encoding = srcTex.encoding; t.wrapS = srcTex.wrapS; t.wrapT = srcTex.wrapT;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    t.name = 'kitcamo-' + faction + '-' + variant;
    t.needsUpdate = true;
    stats.textures++;
    return t;
  }

  function material(srcMat, faction, variant) {
    if (!on || !srcMat || !srcMat.map || !global.THREE || typeof document === 'undefined') return null;
    variant = variant ? 1 : 0;
    var key = (srcMat.name || 'm') + '|' + faction + '|' + variant;
    if (cache[key]) return cache[key];
    try {
      var t0 = performance.now();
      var tkey = srcMat.map.uuid + '|' + faction + '|' + variant;
      var tex = texCache[tkey] || (texCache[tkey] = buildTexture(srcMat.map, faction, variant));
      if (!tex) return null;
      var m = srcMat.clone();
      m.map = tex;
      m.color.setHex(0xffffff);
      m.roughness = 0.88; m.metalness = 0.06; m.envMapIntensity = 0.4;
      m.name = 'kitcamo.' + faction + '.' + variant;
      m.needsUpdate = true;
      cache[key] = m; stats.materials++;
      stats.ms += Math.round(performance.now() - t0);
      return m;
    } catch (e) {
      stats.failed++; stats.lastError = String(e && e.message || e);
      return null;
    }
  }

  LB.kitCamo = {
    enabled: function () { return on; },
    material: material,
    getState: function () { return Object.assign({}, stats); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
