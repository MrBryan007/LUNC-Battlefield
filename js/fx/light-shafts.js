/* LUNC Battlefield v12.0.73 — LIGHT SHAFTS: volumetric light beams from searchlights and flood masts at night
 * (realism checklist, lighting & atmosphere: "volumetric light shafts").
 *
 * Cosmetic only (game/visual layer). Never touches market data, the price→X mapping, the frontline math, army counts,
 * combat or data-truth labels.
 *  - At night the sodium flood masts (v12.0.51 sky-light), the checkpoint floodlights (v12.0.61 revetments) and the
 *    sweeping HQ searchlights (v12.0.12 base invasion) lit the ground but the air between lamp and ground stayed empty,
 *    so the lights read as painted pools. Each now draws a soft volumetric cone of scattered light: brightest at the
 *    lamp, fading with distance down the beam, soft at the silhouette edges (view-angle falloff, so the cone never
 *    shows a hard outline), with slow drifting dust / moisture noise inside the beam.
 *  - Scattering follows the air: faint in clear air, much stronger in fog (thick white shafts) and rain (streaky,
 *    flickering), and fades with the night lights at dawn (zero cost by day: meshes hidden).
 *  - Searchlight beams follow the real SpotLight sweep every frame, and the lamp itself gets a glare point that flares
 *    when the beam swings toward the camera. Flood mast / checkpoint cones are static (matrices written once).
 *  - Two instanced draw calls (static cones, dynamic beams) + one Points draw for the lamp glare. No real lights, no
 *    shadow maps, no shader recompiles of other materials, so LOW / phones get the flood cones too (fewer, coarser).
 * Kill switch: ?shafts=0 (also off with ?realism=0). API: LUNCBattle.lightShafts.getState().
 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('shafts') !== '0' && qs.get('realism') !== '0';

  var CAPS = { LOW: { seg: 10, beams: false, maxCones: 24 }, MEDIUM: { seg: 14, beams: true, maxCones: 48 }, HIGH: { seg: 20, beams: true, maxCones: 64 }, ULTRA: { seg: 24, beams: true, maxCones: 80 } };
  var AIR = { clear: 1, rain: 1.75, storm: 1.9, fog: 2.6 };
  var SODIUM = [1.0, 0.62, 0.3], HALOGEN = [1.0, 0.93, 0.78], XENON = [0.9, 0.95, 1.0];

  var THREE = null, coneMesh = null, beamMesh = null, glare = null, poles = null, heads = null, hwMat = null, mat = null, gMat = null, capT = '', cap = CAPS.HIGH, last = 0, tierAcc = 0, srcAcc = 0;
  var cones = [], beams = [], glareSrc = [];
  var state = { enabled: enabled, ready: false, tier: '', cones: 0, beams: 0, glare: 0, night: 0, weather: 'clear', scatter: 0, visible: false, sources: { masts: 0, checkpoints: 0, searchlights: 0 } };
  var _m, _q, _p, _s, _d, _dn, _v, _w;

  function E() { return LB.engine; }
  function tierName() { try { var t = LB.quality.getEffectiveName(); if (E().mobile) t = 'LOW'; return CAPS[t] ? t : 'HIGH'; } catch (_) { return 'HIGH'; } }
  function weather() { try { return LB.v12extras.getOptions().weather || 'clear'; } catch (_) { return 'clear'; } }
  function nightLevel() {
    try { var sk = LB.skyLight && LB.skyLight.getState ? LB.skyLight.getState() : null; if (sk && sk.active) return Math.max(0, Math.min(1, +sk.lightsOn || 0)); } catch (_) {}
    try { var bi = LB.baseInvasion && LB.baseInvasion._searchlights ? LB.baseInvasion._searchlights() : null; if (bi && bi.length && bi[0].light.intensity > 0) return 1; } catch (_) {}
    return 0;
  }

  // ----------------------------------------------------------------------------------- the scattering shader
  var VS = [
    'varying float vAlong; varying float vEdge; varying vec3 vCol; varying float vDist; varying vec3 vWp;',
    'void main() {',
    '  vec4 lp = vec4(position, 1.0); vec3 nn = normal;',
    '#ifdef USE_INSTANCING',
    '  lp = instanceMatrix * lp; nn = mat3(instanceMatrix) * nn;',
    '#endif',
    '#ifdef USE_INSTANCING_COLOR',
    '  vCol = instanceColor;',
    '#else',
    '  vCol = vec3(1.0);',
    '#endif',
    '  vec4 wp = modelMatrix * lp; vWp = wp.xyz;',
    '  vec4 mv = viewMatrix * wp;',
    '  vec3 n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * nn);',
    '  vec3 v = normalize(-mv.xyz);',
    '  vEdge = abs(dot(n, v));',
    '  vAlong = -position.y;',   // cone geometry: apex at y = 0, mouth at y = -1
    '  vDist = -mv.z;',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');
  var FS = [
    'uniform float uI; uniform float uTime; uniform float uRain; uniform float uFar;',
    'varying float vAlong; varying float vEdge; varying vec3 vCol; varying float vDist; varying vec3 vWp;',
    'float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }',
    'float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),',
    '             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }',
    'void main() {',
    '  float a = clamp(vAlong, 0.0, 1.0);',
    '  float fall = pow(1.0 - a, 1.6) * smoothstep(0.0, 0.06, a);',   // inverse-square-ish falloff down the beam, soft at the lamp
    '  float edge = pow(vEdge, 2.2);',                                 // no hard silhouette: the thin rims fade out
    '  vec3 q = vWp * 0.35 + vec3(0.0, uTime * 0.12, uTime * 0.05);',
    '  float dust = 0.72 + 0.38 * n3(q) + 0.2 * n3(q * 2.7 - vec3(uTime * 0.3));',
    '  float streak = 1.0 + uRain * (n3(vec3(vWp.x * 3.0, vWp.y * 0.25 + uTime * 5.0, vWp.z * 3.0)) - 0.45) * 0.9;',   // falling rain through the beam
    '  float far = 1.0 - smoothstep(uFar * 0.55, uFar, vDist);',
    '  float k = uI * fall * edge * dust * streak * far;',
    '  if (k < 0.002) discard;',
    '  gl_FragColor = vec4(vCol * k, 1.0);',
    '}'
  ].join('\n');

  function glowTex() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); var t = new THREE.CanvasTexture(cv); return t;
  }
  function coneGeo(seg) {
    // open cone, apex at the origin, unit mouth radius at y = -1 (scaled per instance: radius, length, radius)
    var g = new THREE.CylinderGeometry(0.035, 1, 1, seg, 6, true); g.translate(0, -0.5, 0); return g;
  }

  // ---------------------------------------------------------------------------------------- source discovery
  function gatherStatic() {
    var list = [];
    try {
      var m = LB.skyLight && LB.skyLight._masts ? LB.skyLight._masts() : [];
      m.forEach(function (s) { list.push({ x: s.x, y: s.y + 11.0, z: s.z, tx: s.px, ty: s.py, tz: s.pz, r: (s.r || 12) * 0.62, col: SODIUM, k: 0.55, kind: 'mast' }); });
      state.sources.masts = m.length;
    } catch (_) {}
    try {
      var f = LB.revetments && LB.revetments._floods ? LB.revetments._floods() : [];
      f.forEach(function (s) { list.push({ x: s.x, y: s.y, z: s.z, tx: s.tx, ty: s.ty, tz: s.tz, r: 4.2, col: HALOGEN, k: 0.6, kind: 'checkpoint' }); });
      state.sources.checkpoints = f.length;
    } catch (_) {}
    return list.slice(0, cap.maxCones);
  }
  function gatherBeams() {
    if (!cap.beams) return [];
    try { var s = LB.baseInvasion && LB.baseInvasion._searchlights ? LB.baseInvasion._searchlights() : []; state.sources.searchlights = s.length; return s.slice(0, 8); } catch (_) { return []; }
  }

  function orient(i, mesh, x, y, z, tx, ty, tz, r) {
    _p.set(x, y, z); _d.set(tx - x, ty - y, tz - z); var L = _d.length() || 1; _d.multiplyScalar(1 / L);
    _q.setFromUnitVectors(_dn, _d); _s.set(r, L, r); _m.compose(_p, _q, _s); mesh.setMatrixAt(i, _m);
    return L;
  }
  function build() {
    var e = E(); THREE = e.THREE;
    _m = new THREE.Matrix4(); _q = new THREE.Quaternion(); _p = new THREE.Vector3(); _s = new THREE.Vector3(); _d = new THREE.Vector3(); _dn = new THREE.Vector3(0, -1, 0);
    _v = new THREE.Vector3(); _w = new THREE.Vector3();
    mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uI: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 }, uFar: { value: 900 } }, fog: false, toneMapped: false });
    mat.name = 'lightShafts';
    gMat = new THREE.PointsMaterial({ map: glowTex(), size: 9, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, opacity: 0, fog: false, toneMapped: false });
    alloc(tierName());
    state.ready = true;
  }
  function disposeAll() {
    var sc = E().scene;
    [coneMesh, beamMesh, glare].forEach(function (o) { if (o) { sc.remove(o); if (o.geometry) o.geometry.dispose(); if (o.dispose && o.isInstancedMesh) o.dispose(); } });
    [poles, heads].forEach(function (o) { if (o) { sc.remove(o); o.geometry.dispose(); } });
    coneMesh = beamMesh = glare = poles = heads = null;
  }
  function alloc(t) {
    var e = E(); capT = t; cap = CAPS[t]; state.tier = t;
    disposeAll();
    cones = gatherStatic(); beams = gatherBeams();
    var geo = coneGeo(cap.seg);
    if (cones.length) {
      coneMesh = new THREE.InstancedMesh(geo, mat, cones.length); coneMesh.name = 'lightShafts-cones';
      coneMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cones.length * 3), 3);
      cones.forEach(function (c, i) { orient(i, coneMesh, c.x, c.y, c.z, c.tx, c.ty, c.tz, c.r); coneMesh.instanceColor.setXYZ(i, c.col[0] * c.k, c.col[1] * c.k, c.col[2] * c.k); });
      coneMesh.instanceMatrix.needsUpdate = true; coneMesh.instanceColor.needsUpdate = true; coneMesh.frustumCulled = false; coneMesh.renderOrder = 6; coneMesh.visible = false;
      e.scene.add(coneMesh);
    }
    if (beams.length) {
      beamMesh = new THREE.InstancedMesh(geo, mat, beams.length); beamMesh.name = 'lightShafts-beams';
      beamMesh.instanceMatrix.setUsage && beamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      beamMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(beams.length * 3), 3);
      beams.forEach(function (b, i) { beamMesh.instanceColor.setXYZ(i, XENON[0] * 0.95, XENON[1] * 0.95, XENON[2] * 0.95); });
      beamMesh.instanceColor.needsUpdate = true; beamMesh.frustumCulled = false; beamMesh.renderOrder = 6; beamMesh.visible = false;
      e.scene.add(beamMesh);
      // the searchlights had no housing: a steel pole up to the lamp and a drum head that slews with the beam
      if (!hwMat) hwMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x2b2e2a).convertSRGBToLinear(), roughness: 0.62, metalness: 0.55 });
      var pg = new THREE.CylinderGeometry(0.09, 0.14, 1, 6); pg.translate(0, 0.5, 0);
      var hg = new THREE.CylinderGeometry(0.42, 0.36, 0.7, 12); hg.rotateX(Math.PI / 2);   // drum, lens facing +Z
      poles = new THREE.InstancedMesh(pg, hwMat, beams.length); heads = new THREE.InstancedMesh(hg, hwMat, beams.length);
      poles.name = 'lightShafts-poles'; heads.name = 'lightShafts-heads'; heads.instanceMatrix.setUsage && heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      beams.forEach(function (b, i) {
        b.light.getWorldPosition(_v); var gy = 0; try { gy = E().terrainHeight(_v.x, _v.z) || 0; } catch (_) {}
        _p.set(_v.x, gy, _v.z); _q.identity(); _s.set(1, Math.max(0.5, _v.y - gy - 0.3), 1); _m.compose(_p, _q, _s); poles.setMatrixAt(i, _m);
      });
      poles.instanceMatrix.needsUpdate = true; poles.castShadow = heads.castShadow = t !== 'LOW'; e.scene.add(poles); e.scene.add(heads);
    }
    // lamp glare: one point per source
    var n = cones.length + beams.length, pos = new Float32Array(Math.max(1, n) * 3), col = new Float32Array(Math.max(1, n) * 3);
    glareSrc = [];
    cones.forEach(function (c, i) { pos[i * 3] = c.x; pos[i * 3 + 1] = c.y - 0.15; pos[i * 3 + 2] = c.z; col[i * 3] = c.col[0] * 0.8; col[i * 3 + 1] = c.col[1] * 0.8; col[i * 3 + 2] = c.col[2] * 0.8; glareSrc.push(c); });
    beams.forEach(function (b, j) { var i = cones.length + j; col[i * 3] = XENON[0]; col[i * 3 + 1] = XENON[1]; col[i * 3 + 2] = XENON[2]; glareSrc.push(b); });
    var gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setDrawRange(0, n);
    glare = new THREE.Points(gg, gMat); glare.name = 'lightShafts-glare'; glare.frustumCulled = false; glare.renderOrder = 7; glare.visible = false; e.scene.add(glare);
    state.cones = cones.length; state.beams = beams.length; state.glare = n;
  }

  function updateBeams(t) {
    if (!beamMesh) return;
    var pos = glare.geometry.attributes.position, cam = E().camera.position, flare = 0;
    for (var i = 0; i < beams.length; i++) {
      var L = beams[i].light; L.getWorldPosition(_v); L.target.getWorldPosition(_w);
      // the SpotLight cone (angle 0.35 rad) as a visible shaft, from the lamp head to the swept ground point
      var len = orient(i, beamMesh, _v.x, _v.y, _v.z, _w.x, _w.y, _w.z, 1);
      var r = Math.tan(L.angle || 0.35) * len * 0.82; _s.set(r, len, r); _m.compose(_p, _q, _s); beamMesh.setMatrixAt(i, _m);
      if (heads) { _w.set(0, 0, 1); var hq = _q.clone(); _q.setFromUnitVectors(_w, _d); _s.set(1, 1, 1); _m.compose(_v, _q, _s); heads.setMatrixAt(i, _m); _q.copy(hq); }
      var j = cones.length + i; pos.setXYZ(j, _v.x + _d.x * 0.4, _v.y + _d.y * 0.4, _v.z + _d.z * 0.4);
      // glare flares when the beam points toward the camera
      _p.subVectors(cam, _v).normalize(); flare = Math.max(flare, _p.dot(_d));
    }
    beamMesh.instanceMatrix.needsUpdate = true; if (heads) heads.instanceMatrix.needsUpdate = true; pos.needsUpdate = true; state.beamFlare = +flare.toFixed(2);
  }

  function update() {
    if (!enabled) return;
    var e = E(); if (!e || !e.THREE || !e.scene || !e.camera) return;
    var now = performance.now(), dt = Math.min(0.25, (now - (last || now)) / 1000); last = now;
    if (!state.ready) {
      srcAcc += dt; if (srcAcc < 1.5) return; srcAcc = 0;   // wait for the masts / checkpoints / bases to be built
      var sk = LB.skyLight && LB.skyLight.getState ? LB.skyLight.getState() : null;
      if (LB.skyLight && LB.skyLight.isEnabled && LB.skyLight.isEnabled() && !(sk && sk.ready)) return;
      try { build(); } catch (err) { enabled = false; state.enabled = false; console.warn('[light-shafts]', err); return; }
    }
    tierAcc += dt;
    if (tierAcc > 2) {   // tier change or late-built sources (checkpoints / searchlights) → re-gather
      tierAcc = 0; var t = tierName(), nS = 0, nB = 0;
      try { nS = (LB.skyLight && LB.skyLight._masts ? LB.skyLight._masts().length : 0) + (LB.revetments && LB.revetments._floods ? LB.revetments._floods().length : 0); } catch (_) {}
      try { nB = cap.beams && LB.baseInvasion && LB.baseInvasion._searchlights ? LB.baseInvasion._searchlights().length : 0; } catch (_) {}
      if (t !== capT || Math.min(nS, cap.maxCones) !== cones.length || Math.min(nB, 8) !== beams.length) alloc(t);
    }
    var night = nightLevel(), wx = weather(), air = AIR[wx] || 1;
    var I = night * (0.32 * air);
    state.night = +night.toFixed(2); state.weather = wx; state.scatter = +I.toFixed(3);
    var vis = I > 0.01; state.visible = vis;
    if (coneMesh) coneMesh.visible = vis; if (beamMesh) beamMesh.visible = vis; if (glare) glare.visible = vis;
    if (!vis) { if (beamMesh && heads) updateBeams(now / 1000); return; }
    mat.uniforms.uI.value = I; mat.uniforms.uTime.value = now / 1000; mat.uniforms.uRain.value = wx === 'rain' || wx === 'storm' ? 1 : 0;
    mat.uniforms.uFar.value = wx === 'fog' ? 260 : 900;
    gMat.opacity = Math.min(1, night * (0.7 + 0.15 * air)); gMat.size = wx === 'fog' ? 13 : 9;
    updateBeams(now / 1000);
  }

  LB.lightShafts = {
    version: 'v12.0.73', isEnabled: function () { return enabled; }, update: update,
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    _meshes: function () { return { cones: coneMesh, beams: beamMesh, glare: glare, poles: poles, heads: heads }; },
    _uniforms: function () { return mat ? { uI: mat.uniforms.uI.value, uRain: mat.uniforms.uRain.value, uFar: mat.uniforms.uFar.value } : null; }
  };
})(typeof window !== 'undefined' ? window : this);
