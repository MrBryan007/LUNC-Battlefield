/* LUNC Battlefield v12.0.92 — 2026 Post-Processing Pipeline (Three r128 WebGL2)
 *
 * Scene -> HDR half-float target (+ WebGL2 DepthTexture when ?vis2026 active) ->
 * dual-Kawase bloom mip chain -> one composite pass:
 *   - 10-tap golden-angle Screen-Space Ambient Occlusion (SSAO) from linearized depth
 *   - FXAA + bloom + AgX-inspired highlight-preserving outdoor filmic tone curve
 *   - subtle contrast-adaptive micro-sharpen (CAS-lite) + dither
 *
 * Kill switches: ?postfx=0 disables post-FX; ?vis2026=0 restores v10/v12.0.91 post-FX.
 * LOW tier = off (direct render). Auto-falls back on any GPU quirk.
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};

  var VERT = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  var PREFILTER = [
    'uniform sampler2D tMap; uniform vec2 texel; uniform float threshold; uniform float knee;',
    'varying vec2 vUv;',
    'vec3 pf(vec3 c){ float br = max(c.r, max(c.g, c.b));',
    '  float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee); rq = (rq * rq) / (4.0 * knee + 1e-4);',
    '  float w = max(rq, br - threshold) / max(br, 1e-4); return c * w; }',
    'void main(){',
    '  vec3 a = texture2D(tMap, vUv + texel * vec2(-1.0,-1.0)).rgb;',
    '  vec3 b = texture2D(tMap, vUv + texel * vec2( 1.0,-1.0)).rgb;',
    '  vec3 c = texture2D(tMap, vUv + texel * vec2(-1.0, 1.0)).rgb;',
    '  vec3 d = texture2D(tMap, vUv + texel * vec2( 1.0, 1.0)).rgb;',
    '  vec3 col = pf((a + b + c + d) * 0.25);',
    '  gl_FragColor = vec4(min(col, vec3(16.0)), 1.0); }'
  ].join('\n');

  var DOWN = [
    'uniform sampler2D tMap; uniform vec2 texel; varying vec2 vUv;',
    'void main(){',
    '  vec3 s = texture2D(tMap, vUv).rgb * 4.0;',
    '  s += texture2D(tMap, vUv - texel).rgb;',
    '  s += texture2D(tMap, vUv + texel).rgb;',
    '  s += texture2D(tMap, vUv + vec2(texel.x, -texel.y)).rgb;',
    '  s += texture2D(tMap, vUv - vec2(texel.x, -texel.y)).rgb;',
    '  gl_FragColor = vec4(s / 8.0, 1.0); }'
  ].join('\n');

  var UP = [
    'uniform sampler2D tMap; uniform sampler2D tAdd; uniform vec2 texel; uniform float radius; varying vec2 vUv;',
    'void main(){',
    '  vec2 o = texel * radius;',
    '  vec3 s = texture2D(tMap, vUv + vec2(-o.x * 2.0, 0.0)).rgb;',
    '  s += texture2D(tMap, vUv + vec2(-o.x, o.y)).rgb * 2.0;',
    '  s += texture2D(tMap, vUv + vec2(0.0, o.y * 2.0)).rgb;',
    '  s += texture2D(tMap, vUv + vec2(o.x, o.y)).rgb * 2.0;',
    '  s += texture2D(tMap, vUv + vec2(o.x * 2.0, 0.0)).rgb;',
    '  s += texture2D(tMap, vUv + vec2(o.x, -o.y)).rgb * 2.0;',
    '  s += texture2D(tMap, vUv + vec2(0.0, -o.y * 2.0)).rgb;',
    '  s += texture2D(tMap, vUv + vec2(-o.x, -o.y)).rgb * 2.0;',
    '  gl_FragColor = vec4(s / 12.0 + texture2D(tAdd, vUv).rgb, 1.0); }'
  ].join('\n');

  var COMPOSITE = [
    'uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tDepth; uniform vec2 texel;',
    'uniform float bloomStrength; uniform float useBloom; uniform float useFxaa;',
    'uniform float useSsao; uniform float aoStrength; uniform float camNear; uniform float camFar;',
    'uniform float vis2026; uniform float sharpenAmt;',
    'uniform float vignette; uniform float saturation; uniform float contrast; uniform float time;',
    'uniform vec3 lift; uniform vec3 gain; uniform float flash; uniform float deadExchange; uniform float grain;',
    'varying vec2 vUv;',
    'vec3 filmicDeadX(vec3 x){',
    '  x = max(x, vec3(0.0));',
    '  vec3 num = x * (2.51 * x + 0.03);',
    '  vec3 den = x * (2.43 * x + 0.59) + 0.14;',
    '  return clamp(num / max(den, vec3(1e-4)), 0.0, 1.0); }',
    'vec3 agxOutdoor(vec3 x){',
    '  x = max(x, vec3(0.0));',
    '  float l = dot(x, vec3(0.2126, 0.7152, 0.0722));',
    '  float hi = smoothstep(0.68, 2.2, l);',
    '  x = mix(x, vec3(l), hi * 0.26);',
    '  vec3 a = x * (2.32 * x + 0.045);',
    '  vec3 b = x * (2.26 * x + 0.54) + 0.12;',
    '  return clamp(a / max(b, vec3(1e-4)), 0.0, 1.0); }',
    'vec3 toSRGB(vec3 c){ c = max(c, vec3(0.0));',
    '  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }',
    'float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
    'vec3 fetch(vec2 uv){ return texture2D(tScene, uv).rgb; }',
    'float linDepth(vec2 uv){',
    '  float z = texture2D(tDepth, uv).r;',
    '  float zn = z * 2.0 - 1.0;',
    '  return (2.0 * camNear * camFar) / max(camFar + camNear - zn * (camFar - camNear), 1e-4); }',
    'float computeSSAO(vec2 uv){',
    '  float d0 = linDepth(uv);',
    '  if (d0 >= camFar * 0.92) return 1.0;',
    '  float radPx = clamp(24.0 / max(sqrt(d0), 1.5), 2.5, 13.0);',
    '  float bias = max(0.06, d0 * 0.006);',
    '  float maxRange = max(1.8, d0 * 0.11);',
    '  float occ = 0.0;',
    '  float ang = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283185;',
    '  for (int i = 0; i < 10; i++) {',
    '    float fi = float(i) + 0.5;',
    '    float r = sqrt(fi / 10.0) * radPx;',
    '    float a = ang + fi * 2.3999632;',
    '    vec2 off = vec2(cos(a), sin(a)) * r * texel;',
    '    float ds = linDepth(clamp(uv + off, vec2(0.001), vec2(0.999)));',
    '    float diff = d0 - ds;',
    '    float rangeW = 1.0 - smoothstep(maxRange * 0.35, maxRange, abs(diff));',
    '    occ += smoothstep(bias, bias + maxRange * 0.35, diff) * rangeW;',
    '  }',
    '  float fade = 1.0 - smoothstep(95.0, 210.0, d0);',
    '  return clamp(1.0 - (occ / 10.0) * aoStrength * fade, 0.44, 1.0); }',
    'vec3 fxaa(vec2 uv){',
    '  vec3 rgbM = fetch(uv);',
    '  vec3 rgbNW = fetch(uv + vec2(-1.0,-1.0) * texel); vec3 rgbNE = fetch(uv + vec2(1.0,-1.0) * texel);',
    '  vec3 rgbSW = fetch(uv + vec2(-1.0, 1.0) * texel); vec3 rgbSE = fetch(uv + vec2(1.0, 1.0) * texel);',
    '  float lM = luma(toSRGB(min(rgbM, vec3(1.0)))); float lNW = luma(toSRGB(min(rgbNW, vec3(1.0))));',
    '  float lNE = luma(toSRGB(min(rgbNE, vec3(1.0)))); float lSW = luma(toSRGB(min(rgbSW, vec3(1.0))));',
    '  float lSE = luma(toSRGB(min(rgbSE, vec3(1.0))));',
    '  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));',
    '  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));',
    '  if (lMax - lMin < max(0.0312, lMax * 0.125)) return rgbM;',
    '  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));',
    '  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0/128.0);',
    '  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);',
    '  dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * texel;',
    '  vec3 a = 0.5 * (fetch(uv + dir * (1.0/3.0 - 0.5)) + fetch(uv + dir * (2.0/3.0 - 0.5)));',
    '  vec3 b = a * 0.5 + 0.25 * (fetch(uv - dir * 0.5) + fetch(uv + dir * 0.5));',
    '  float lB = luma(toSRGB(min(b, vec3(1.0))));',
    '  return (lB < lMin || lB > lMax) ? a : b; }',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }',
    'void main(){',
    '  vec3 col = useFxaa > 0.5 ? fxaa(vUv) : fetch(vUv);',
    '  if (sharpenAmt > 0.001) {',
    '    vec3 n1 = fetch(vUv + vec2(texel.x, 0.0)); vec3 n2 = fetch(vUv - vec2(texel.x, 0.0));',
    '    vec3 n3 = fetch(vUv + vec2(0.0, texel.y)); vec3 n4 = fetch(vUv - vec2(0.0, texel.y));',
    '    vec3 blur = (n1 + n2 + n3 + n4) * 0.25;',
    '    vec3 detail = clamp(col - blur, vec3(-0.18), vec3(0.18));',
    '    col = max(col + detail * sharpenAmt, vec3(0.0));',
    '  }',
    '  float ao = useSsao > 0.5 ? computeSSAO(vUv) : 1.0;',
    '  col *= mix(vec3(ao * ao * 0.96 + 0.04), vec3(ao), 0.72);',
    '  if (useBloom > 0.5) col += texture2D(tBloom, vUv).rgb * bloomStrength;',
    '  col += flash * vec3(1.0, 0.92, 0.75);',
    '  if (vis2026 > 0.5 && deadExchange < 0.001) {',
    '    col = agxOutdoor(col * 0.96);',
    '    col = col * vec3(1.03, 1.01, 0.98) + vec3(0.004, 0.008, 0.014) * (1.0 - col);',
    '  } else {',
    '    col = col / (1.0 + max(col - 1.0, 0.0) * 0.6);',
    '    col = col * gain + lift * (1.0 - col);',
    '  }',
    '  vec3 c = toSRGB(col);',
    '  float l = luma(c);',
    '  float satVal = (vis2026 > 0.5 && deadExchange < 0.001) ? 1.14 : saturation;',
    '  float conVal = (vis2026 > 0.5 && deadExchange < 0.001) ? 1.14 : contrast;',
    '  c = mix(vec3(l), c, satVal);',
    '  c = (c - 0.5) * conVal + 0.5;',
    '  vec2 q = vUv - 0.5; float v = 1.0 - dot(q, q) * (vis2026 > 0.5 && deadExchange < 0.001 ? 0.48 : vignette);',
    '  if (deadExchange > 0.001) {',
    '    float dx = clamp(deadExchange, 0.0, 1.0);',
    '    vec3 fcol = filmicDeadX(c * 0.96);',
    '    float fl = luma(fcol);',
    '    float mx = max(fcol.r, max(fcol.g, fcol.b));',
    '    float mn = min(fcol.r, min(fcol.g, fcol.b));',
    '    float sat = (mx - mn) / max(mx, 1e-4);',
    '    float warm = smoothstep(0.03, 0.20, fcol.r - fcol.b) * smoothstep(0.14, 0.45, fcol.r);',
    '    float neon = smoothstep(0.38, 0.74, sat) * smoothstep(0.28, 0.68, mx);',
    '    float keep = clamp(max(warm * 1.25, neon * 1.05), 0.0, 1.0);',
    '    vec3 desat = mix(vec3(fl), fcol, mix(0.28, 1.24, keep));',
    '    float sh = pow(1.0 - clamp(fl, 0.0, 1.0), 1.75);',
    '    desat = pow(max(desat, vec3(0.0)), vec3(1.26));',
    '    desat = desat * vec3(0.88, 0.96, 1.08) + vec3(-0.016, 0.002, 0.022) * sh;',
    '    desat = mix(desat, desat * desat * 0.92, sh * 0.52);',
    '    desat += fcol * vec3(0.28, 0.11, 0.01) * warm * 0.55;',
    '    c = mix(c, clamp(desat, 0.0, 1.0), dx);',
    '    v = mix(v, v * (1.0 - smoothstep(0.22, 1.02, length((vUv - 0.5) * vec2(1.45, 1.15))) * 0.38), dx);',
    '  }',
    '  c *= clamp(v, 0.0, 1.0);',
    '  float gr = (hash(gl_FragCoord.xy) - 0.5) * (deadExchange > 0.001 ? grain : (vis2026 > 0.5 ? 0.006 : (1.0 / 255.0)));',
    '  c += gr;',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }'
  ].join('\n');

  var THREE = null, renderer = null;
  var quadScene = null, quadCam = null, quad = null;
  var mats = {};
  var sceneRT = null, mips = [], upRTs = [];
  var w = 0, h = 0;
  var active = false;
  var cfg = { bloom: false, aa: 'fxaa', levels: 4, strength: 0.65, threshold: 0.82, msaa: 0 };
  var hdrType = null;
  var disabled = false;
  var deadExchangeOn = false;
  var vis2026On = true;
  try {
    var _qs = new URLSearchParams(location.search);
    deadExchangeOn = _qs.get('deadx') === '1' || _qs.get('finrow') === '1';
    vis2026On = _qs.get('vis2026') !== '0';
  } catch (_) {}
  var ssaoReady = false;
  var lastError = null;
  var flashAmt = 0;
  var tmpSize = null;
  var t0 = performance.now();

  function urlDisabled() {
    try { return new URLSearchParams(location.search).get('postfx') === '0'; } catch (_) { return false; }
  }

  function shader(frag, uniforms) {
    return new THREE.ShaderMaterial({
      uniforms: uniforms, vertexShader: VERT, fragmentShader: frag,
      depthTest: false, depthWrite: false, toneMapped: false
    });
  }

  function pickType() {
    if (hdrType != null) return hdrType;
    hdrType = THREE.UnsignedByteType;
    try {
      var caps = renderer.capabilities;
      var ext = renderer.extensions;
      var half = (caps.isWebGL2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'))) ||
        (!caps.isWebGL2 && ext.has('OES_texture_half_float') && ext.has('EXT_color_buffer_half_float'));
      if (half) hdrType = THREE.HalfFloatType;
    } catch (_) {}
    return hdrType;
  }

  function canDepthTex() {
    try {
      if (!THREE.DepthTexture) return false;
      return !!(renderer.capabilities.isWebGL2 || renderer.extensions.has('WEBGL_depth_texture'));
    } catch (_) { return false; }
  }

  function makeRT(rw, rh, depth, samples, wantDepthTex) {
    var opts = {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, type: pickType(),
      depthBuffer: !!depth, stencilBuffer: false
    };
    var rt;
    if (wantDepthTex && depth && canDepthTex()) {
      rt = new THREE.WebGLRenderTarget(rw, rh, opts);
      rt.depthTexture = new THREE.DepthTexture(rw, rh);
      rt.depthTexture.type = THREE.UnsignedIntType;
      rt.depthTexture.minFilter = THREE.NearestFilter;
      rt.depthTexture.magFilter = THREE.NearestFilter;
      ssaoReady = true;
    } else if (samples && THREE.WebGLMultisampleRenderTarget && renderer.capabilities.isWebGL2) {
      rt = new THREE.WebGLMultisampleRenderTarget(rw, rh, opts);
      rt.samples = samples;
      ssaoReady = false;
    } else {
      rt = new THREE.WebGLRenderTarget(rw, rh, opts);
      ssaoReady = false;
    }
    rt.texture.generateMipmaps = false;
    return rt;
  }

  function disposeTargets() {
    if (sceneRT) {
      if (sceneRT.depthTexture) { try { sceneRT.depthTexture.dispose(); } catch (_) {} }
      sceneRT.dispose();
    }
    sceneRT = null;
    ssaoReady = false;
    mips.forEach(function (r) { r.dispose(); });
    upRTs.forEach(function (r) { r.dispose(); });
    mips = []; upRTs = [];
  }

  function buildTargets() {
    disposeTargets();
    var wantSsao = vis2026On && cfg.aa === 'msaa' && canDepthTex();
    sceneRT = makeRT(w, h, true, wantSsao ? 0 : (cfg.aa === 'msaa' ? (cfg.msaa || 4) : 0), wantSsao);
    if (!cfg.bloom) return;
    var mw = Math.max(1, w >> 1), mh = Math.max(1, h >> 1);
    for (var i = 0; i < cfg.levels; i++) {
      mips.push(makeRT(mw, mh, false, 0, false));
      if (i < cfg.levels - 1) upRTs.push(makeRT(mw, mh, false, 0, false));
      mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1);
    }
  }

  function verifyTarget() {
    try {
      var gl = renderer.getContext();
      renderer.setRenderTarget(sceneRT);
      var st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      renderer.setRenderTarget(null);
      if (st !== gl.FRAMEBUFFER_COMPLETE) {
        if (ssaoReady) {
          ssaoReady = false;
          disposeTargets();
          sceneRT = makeRT(w, h, true, 0, false);
          if (cfg.bloom) {
            var mw = Math.max(1, w >> 1), mh = Math.max(1, h >> 1);
            for (var i = 0; i < cfg.levels; i++) {
              mips.push(makeRT(mw, mh, false, 0, false));
              if (i < cfg.levels - 1) upRTs.push(makeRT(mw, mh, false, 0, false));
              mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1);
            }
          }
        } else if (hdrType !== THREE.UnsignedByteType) {
          hdrType = THREE.UnsignedByteType;
          buildTargets();
        }
      }
    } catch (e) { lastError = String(e && e.message || e); }
  }

  function ensureSize() {
    if (!tmpSize) tmpSize = new THREE.Vector2();
    renderer.getDrawingBufferSize(tmpSize);
    var nw = Math.max(1, tmpSize.x | 0), nh = Math.max(1, tmpSize.y | 0);
    if (nw !== w || nh !== h || !sceneRT) {
      w = nw; h = nh;
      buildTargets();
      verifyTarget();
    }
  }

  function init(opts) {
    THREE = opts.THREE || global.THREE;
    renderer = opts.renderer;
    disabled = urlDisabled();
    quadScene = new THREE.Scene();
    quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    quad = new THREE.Mesh(geo, null);
    quad.frustumCulled = false;
    quadScene.add(quad);
    mats.pre = shader(PREFILTER, { tMap: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 0.82 }, knee: { value: 0.35 } });
    mats.down = shader(DOWN, { tMap: { value: null }, texel: { value: new THREE.Vector2() } });
    mats.up = shader(UP, { tMap: { value: null }, tAdd: { value: null }, texel: { value: new THREE.Vector2() }, radius: { value: 1.0 } });
    mats.comp = shader(COMPOSITE, {
      tScene: { value: null }, tBloom: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2() },
      bloomStrength: { value: 0.52 }, useBloom: { value: 0 }, useFxaa: { value: 1 },
      useSsao: { value: 0 }, aoStrength: { value: 1.08 }, camNear: { value: 0.3 }, camFar: { value: 500 },
      vis2026: { value: vis2026On ? 1.0 : 0.0 }, sharpenAmt: { value: 0.24 },
      vignette: { value: 0.9 }, saturation: { value: 1.06 }, contrast: { value: 1.17 }, time: { value: 0 },
      lift: { value: new THREE.Vector3(0.004, 0.015, 0.026) }, gain: { value: new THREE.Vector3(1.05, 1.0, 0.93) },
      flash: { value: 0 },
      deadExchange: { value: deadExchangeOn ? 1.0 : 0.0 },
      grain: { value: 0.022 }
    });
    global.addEventListener('lunc-quality-change', function (e) {
      try { configureFromPreset(e && e.detail && e.detail.preset); } catch (_) {}
    });
    try {
      if (LB.quality && LB.quality.getEffectivePreset) configureFromPreset(LB.quality.getEffectivePreset());
    } catch (_) {}
    return api;
  }

  function configureFromPreset(p) {
    var hooks = (p && p.postFxHooks) || {};
    var want = !!(hooks.bloom || (hooks.aa && hooks.aa !== 'none')) && !disabled;
    var next = {
      bloom: !!hooks.bloom,
      aa: hooks.aa || 'none',
      levels: hooks.levels || 4,
      strength: hooks.strength != null ? hooks.strength : 0.55,
      threshold: hooks.threshold != null ? hooks.threshold : 0.85,
      msaa: hooks.msaa || 4
    };
    var rebuild = next.bloom !== cfg.bloom || next.aa !== cfg.aa || next.levels !== cfg.levels;
    cfg = next;
    active = want;
    if (!active) { disposeTargets(); w = h = 0; return; }
    if (rebuild) { w = h = 0; }
  }

  function blit(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }

  function render(scene, camera) {
    if (!active) { renderer.render(scene, camera); return; }
    try {
      ensureSize();
      var info = renderer.info;
      var prevAuto = info.autoReset;
      info.autoReset = false;
      info.reset();
      var prevTM = renderer.toneMapping;

      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);

      if (cfg.bloom && mips.length) {
        mats.pre.uniforms.tMap.value = sceneRT.texture;
        mats.pre.uniforms.texel.value.set(1 / w, 1 / h);
        mats.pre.uniforms.threshold.value = deadExchangeOn ? Math.max(cfg.threshold, 0.96) : (vis2026On ? Math.max(cfg.threshold, 0.92) : cfg.threshold);
        blit(mats.pre, mips[0]);
        for (var i = 1; i < mips.length; i++) {
          mats.down.uniforms.tMap.value = mips[i - 1].texture;
          mats.down.uniforms.texel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height);
          blit(mats.down, mips[i]);
        }
        var src = mips[mips.length - 1];
        for (var j = mips.length - 2; j >= 0; j--) {
          var dst = upRTs[j];
          if (dst.width !== mips[j].width) dst.setSize(mips[j].width, mips[j].height);
          mats.up.uniforms.tMap.value = src.texture;
          mats.up.uniforms.tAdd.value = mips[j].texture;
          mats.up.uniforms.texel.value.set(1 / src.width, 1 / src.height);
          blit(mats.up, dst);
          src = dst;
        }
        mats.comp.uniforms.tBloom.value = src.texture;
      }
      var cu = mats.comp.uniforms;
      cu.tScene.value = sceneRT.texture;
      cu.tDepth.value = (ssaoReady && sceneRT.depthTexture) ? sceneRT.depthTexture : null;
      cu.texel.value.set(1 / w, 1 / h);
      cu.useBloom.value = (cfg.bloom && mips.length) ? 1 : 0;
      cu.bloomStrength.value = deadExchangeOn ? (cfg.strength * 0.92) : (vis2026On ? (cfg.strength * 0.72) : cfg.strength);
      cu.deadExchange.value = deadExchangeOn ? 1.0 : 0.0;
      cu.vis2026.value = vis2026On ? 1.0 : 0.0;
      cu.useSsao.value = (vis2026On && ssaoReady && sceneRT.depthTexture) ? 1.0 : 0.0;
      cu.aoStrength.value = 1.08;
      cu.camNear.value = (camera && camera.near) ? camera.near : 0.3;
      cu.camFar.value = (camera && camera.far) ? camera.far : 500;
      cu.sharpenAmt.value = vis2026On ? 0.24 : 0.0;
      cu.grain.value = cfg.aa === 'msaa' ? 0.022 : 0.015;
      cu.useFxaa.value = (cfg.aa === 'fxaa' || (ssaoReady && cfg.aa === 'msaa')) ? 1 : 0;
      cu.time.value = ((performance.now() - t0) * 0.001) % 100;
      flashAmt *= 0.86;
      if (flashAmt < 0.002) flashAmt = 0;
      cu.flash.value = flashAmt;
      blit(mats.comp, null);
      renderer.toneMapping = prevTM;
      info.autoReset = prevAuto;
    } catch (e) {
      lastError = String(e && e.message || e);
      console.warn('[LUNCBattle.postfx] disabled after error', e);
      active = false; disabled = true;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  }

  function pulse(amount) { flashAmt = Math.min(0.18, Math.max(flashAmt, amount || 0.14)); }
  function setDeadExchange(on) { deadExchangeOn = !!on; }
  function getDeadExchange() { return deadExchangeOn; }
  function setVis2026(on) {
    var next = !!on;
    if (next !== vis2026On) { vis2026On = next; w = h = 0; }
  }
  function getVis2026() { return vis2026On; }

  function getState() {
    return {
      active: active, bloom: cfg.bloom, aa: cfg.aa, levels: cfg.levels,
      hdr: hdrType === (THREE && THREE.HalfFloatType),
      size: w + 'x' + h, disabled: disabled, error: lastError,
      deadExchange: deadExchangeOn,
      vis2026: vis2026On,
      ssao: !!(vis2026On && ssaoReady)
    };
  }

  var api = {
    init: init, render: render, configure: configureFromPreset, configureFromPreset: configureFromPreset,
    isActive: function () { return active; },
    pulse: pulse, getState: getState,
    setDeadExchange: setDeadExchange, getDeadExchange: getDeadExchange,
    setVis2026: setVis2026, getVis2026: getVis2026
  };
  LB.postfx = api;
})(typeof window !== 'undefined' ? window : globalThis);
