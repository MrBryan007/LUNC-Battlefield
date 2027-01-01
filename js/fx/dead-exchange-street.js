/* LUNC Battlefield v12.0.89 — Dead Exchange Slice 3: Ruined Financial-District Street (?finrow=0)
 * PC-first extreme realism visual layer; never touches market math, armies, frontline or DataTruth semantics.
 * - Towering damaged financial-district skyscrapers flanking the wet boulevard (|z| >= 7.6, x = -56..+56)
 * - Distant iconic Exchange Spire silhouette down the canyon centerline (+X horizon in fog)
 * - Procedural 512x512 PBR architectural facade maps (limestone/glass, scorched brick, curtain wall)
 * - Glowing neon/LED marquees & warning billboards, including a live LUNC ticker reading LUNCBattle.market.getState()
 *   with explicit truthful DataTruth badges (LIVE/CALCULATED/ESTIMATED/PARTIAL/SIMULATED/UNAVAILABLE)
 * - Street-level realism: sidewalk curbs, burned-out vehicle wrecks, concrete Jersey barricades, broken streetlights,
 *   rubble piles, exposed rebar, and wind-swaying tattered facade banners.
 * - Exposes getFireAnchors() for Dead Exchange Slice 4 (?deadfire=0) pooled fires & smoke plumes.
 * Kill switch: ?finrow=0 */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {};
  var qs; try { qs = new URLSearchParams(global.location.search); } catch (_) { qs = { get: function () { return null; } }; }
  var enabled = qs.get('finrow') === '1';

  var THREE = null, root = null, built = false;
  var banners = [], tickerCanvases = [], trafficLights = [], fireAnchors = [];
  var tickerTimer = 0, animTime = 0, lastTickerKey = '';
  var stats = {
    enabled: enabled, built: false, buildings: 0, marquees: 0,
    wrecks: 0, barricades: 0, streetlights: 0, banners: 0,
    liveTickerTruth: 'UNAVAILABLE', tier: 'HIGH'
  };

  function E() { return LB.engine; }
  function H(x, z) { try { return (LB.groundY ? LB.groundY(x, z) : E().terrainHeight(x, z)) || 0; } catch (_) { return 0; } }
  function tier() { try { return LB.quality.getEffectiveName(); } catch (_) { return 'HIGH'; } }
  function isLowOrMobile() {
    var t = tier();
    var mob = !!(E() && E().mobile) || global.innerWidth < 760;
    return mob || t === 'LOW';
  }
  function seeded(s) {
    var x = Math.sin(s * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  // ---- Procedural PBR Facade Textures (shared across towers) ----
  function makeFacadeSet(style) {
    var S = 512;
    var cA = document.createElement('canvas'); cA.width = cA.height = S;
    var cR = document.createElement('canvas'); cR.width = cR.height = S;
    var cB = document.createElement('canvas'); cB.width = cB.height = S;
    var gA = cA.getContext('2d'), gR = cR.getContext('2d'), gB = cB.getContext('2d');

    // Base masonry/steel fill
    var baseCol = style === 'limestone' ? '#363d46' : style === 'brick' ? '#3b3332' : '#26303a';
    gA.fillStyle = baseCol; gA.fillRect(0, 0, S, S);
    gR.fillStyle = style === 'glass' ? '#707070' : '#c8c8c8'; gR.fillRect(0, 0, S, S);
    gB.fillStyle = '#808080'; gB.fillRect(0, 0, S, S);

    // Subtle weathering & vertical rainwater streaks
    for (var i = 0; i < 180; i++) {
      var rx = seeded(i * 3.1 + style.length) * S;
      var ry = seeded(i * 7.3 + 2) * S;
      var rw = 4 + seeded(i * 5.7) * 26;
      var rh = 24 + seeded(i * 9.1) * 110;
      var dark = seeded(i * 11.3) > 0.35;
      gA.fillStyle = dark ? 'rgba(12,16,22,0.16)' : 'rgba(120,132,145,0.08)';
      gA.fillRect(rx, ry, rw, rh);
      gR.fillStyle = dark ? 'rgba(90,90,90,0.18)' : 'rgba(215,215,215,0.12)';
      gR.fillRect(rx, ry, rw, rh);
    }

    // Horizontal floor ledges / cornices
    var cols = style === 'glass' ? 8 : 6;
    var rows = style === 'glass' ? 10 : 8;
    var cw = S / cols, rh2 = S / rows;

    for (var r = 0; r < rows; r++) {
      var y0 = r * rh2;
      gA.fillStyle = 'rgba(18,22,28,0.55)';
      gA.fillRect(0, y0, S, 5);
      gB.fillStyle = '#d8d8d8';
      gB.fillRect(0, y0, S, 5);

      for (var c = 0; c < cols; c++) {
        var x0 = c * cw;
        var padX = style === 'glass' ? 4 : 9;
        var padY = style === 'glass' ? 5 : 9;
        var wx = x0 + padX, wy = y0 + padY;
        var ww = cw - padX * 2, wh = rh2 - padY * 2;
        var seed = (r * 31 + c * 17 + style.length * 7);
        var rnd = seeded(seed);

        // Window frame shadow
        gA.fillStyle = '#141920';
        gA.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        gB.fillStyle = '#383838';
        gB.fillRect(wx, wy, ww, wh);

        if (rnd < 0.14) {
          // Warm interior office / emergency amber glow
          var grd = gA.createLinearGradient(wx, wy, wx, wy + wh);
          grd.addColorStop(0, '#c8873c');
          grd.addColorStop(1, '#5c3818');
          gA.fillStyle = grd;
          gA.fillRect(wx, wy, ww, wh);
          gR.fillStyle = '#282828';
          gR.fillRect(wx, wy, ww, wh);
        } else if (rnd < 0.28) {
          // Blown-out blackened window + soot plume rising above
          gA.fillStyle = '#090b0e';
          gA.fillRect(wx, wy, ww, wh);
          gR.fillStyle = '#e5e5e5';
          gR.fillRect(wx, wy, ww, wh);
          var soot = gA.createLinearGradient(wx, wy, wx, Math.max(0, wy - wh * 0.9));
          soot.addColorStop(0, 'rgba(8,8,10,0.68)');
          soot.addColorStop(1, 'rgba(8,8,10,0)');
          gA.fillStyle = soot;
          gA.fillRect(wx - 3, Math.max(0, wy - wh * 0.85), ww + 6, wh * 0.85);
        } else {
          // Cool dark reflective glass pane with subtle diagonal sky sheen
          var gGlass = gA.createLinearGradient(wx, wy, wx + ww, wy + wh);
          gGlass.addColorStop(0, style === 'glass' ? '#334656' : '#25323e');
          gGlass.addColorStop(0.5, '#19222b');
          gGlass.addColorStop(1, '#11171e');
          gA.fillStyle = gGlass;
          gA.fillRect(wx, wy, ww, wh);
          gR.fillStyle = '#222222';
          gR.fillRect(wx, wy, ww, wh);
        }
        // Mullion bar
        gA.fillStyle = 'rgba(20,24,30,0.65)';
        gA.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      }
    }

    // Ground-level damp grime gradient at bottom
    var grime = gA.createLinearGradient(0, S * 0.78, 0, S);
    grime.addColorStop(0, 'rgba(10,12,15,0)');
    grime.addColorStop(1, 'rgba(10,12,15,0.62)');
    gA.fillStyle = grime;
    gA.fillRect(0, S * 0.78, S, S * 0.22);

    function toTex(cv, srgb) {
      var t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (srgb && THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
      return t;
    }
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: toTex(cA, true),
      roughnessMap: toTex(cR, false),
      bumpMap: toTex(cB, false),
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: style === 'glass' ? 0.34 : 0.14,
      envMapIntensity: style === 'glass' ? 1.25 : 0.85
    });
  }

  // ---- Static Neon / Warning Billboards ----
  function makeSignMaterial(opts) {
    var W = opts.w || 512, Hc = opts.h || 256;
    var c = document.createElement('canvas'); c.width = W; c.height = Hc;
    var g = c.getContext('2d');

    g.fillStyle = opts.bg || '#10141b';
    g.fillRect(0, 0, W, Hc);

    // Subtle scanline/panel grit
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (var y = 0; y < Hc; y += 6) g.fillRect(0, y, W, 2);

    // Border frame
    g.strokeStyle = opts.border || '#ff4433';
    g.lineWidth = opts.borderW || 10;
    g.strokeRect(8, 8, W - 16, Hc - 16);

    if (opts.hazard) {
      // Warning header stripe
      g.fillStyle = opts.accent || '#d93224';
      g.fillRect(14, 14, W - 28, 44);
      g.fillStyle = '#fff3df';
      g.font = 'bold 26px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.fillText(opts.top || 'LIQUIDATION ZONE', W / 2, 46);

      // Hazard triangle icon on left
      g.save();
      g.translate(84, 142);
      g.strokeStyle = '#ffbf36';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(0, -44); g.lineTo(44, 34); g.lineTo(-44, 34); g.closePath();
      g.stroke();
      g.fillStyle = '#ffbf36';
      g.font = 'bold 46px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('!', 0, 22);
      g.restore();

      g.fillStyle = '#f5f7fa';
      g.font = '900 54px system-ui, -apple-system, sans-serif';
      g.textAlign = 'left';
      g.fillText(opts.main1 || 'KEEP OUT', 150, 128);
      g.fillStyle = '#ffbf36';
      g.font = 'bold 34px system-ui, -apple-system, sans-serif';
      g.fillText(opts.main2 || 'BEAR ALERT', 150, 174);

      g.fillStyle = 'rgba(220,230,240,0.78)';
      g.font = 'bold 17px monospace';
      g.textAlign = 'center';
      g.fillText(opts.sub || 'DEAD EXCHANGE SECTOR 07 • SIMULATED', W / 2, Hc - 26);
    } else {
      g.textAlign = 'center';
      if (opts.top) {
        g.fillStyle = opts.topCol || '#f2c15a';
        g.font = 'bold 24px system-ui, sans-serif';
        g.fillText(opts.top, W / 2, 46);
      }
      g.fillStyle = opts.mainCol || '#fff6e0';
      g.font = '900 ' + (opts.mainSize || 52) + 'px system-ui, -apple-system, sans-serif';
      g.fillText(opts.main1 || 'EXCHANGE PLAZA', W / 2, Hc * 0.56);
      if (opts.sub) {
        g.fillStyle = opts.subCol || '#8fd8ff';
        g.font = 'bold 20px monospace';
        g.fillText(opts.sub, W / 2, Hc - 26);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return new THREE.MeshBasicMaterial({
      map: tex,
      toneMapped: false
    });
  }

  // ---- Dynamic Live LUNC Exchange Ticker Marquee (DataTruth compliant) ----
  function makeLiveTickerSign() {
    var c = document.createElement('canvas'); c.width = 512; c.height = 160;
    var tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    var entry = { canvas: c, ctx: c.getContext('2d'), tex: tex };
    tickerCanvases.push(entry);
    redrawTicker(entry, readMarketSnapshot());
    return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  }

  function readMarketSnapshot() {
    var sym = 'LUNC';
    try {
      if (LB.config && LB.config.getActiveToken) {
        var tk = LB.config.getActiveToken();
        if (tk && tk.symbol) sym = tk.symbol;
      }
    } catch (_) {}
    var mkt = null;
    try { mkt = LB.market && LB.market.getState ? LB.market.getState() : null; } catch (_) {}
    var mid = mkt && typeof mkt.mid === 'number' && isFinite(mkt.mid) && mkt.mid > 0 ? mkt.mid : null;
    var truth = (mkt && mkt.truth) ? String(mkt.truth) : 'UNAVAILABLE';
    if (mid == null) {
      try {
        var eng = E();
        var ep = eng && eng.getPrice ? eng.getPrice() : (eng && eng.state && eng.state.price ? eng.state.price : null);
        if (typeof ep === 'number' && isFinite(ep) && ep > 0) {
          mid = ep;
          truth = (eng && eng.isPriceLive && eng.isPriceLive()) ? 'LIVE' : 'SIMULATED';
        }
      } catch (_) {}
    }
    var imb = mkt && typeof mkt.imbalance === 'number' && isFinite(mkt.imbalance) ? mkt.imbalance : 0;
    var priceStr = mid != null ? ('$' + (mid < 0.01 ? mid.toFixed(7) : mid.toFixed(4))) : 'UNAVAILABLE';
    stats.liveTickerTruth = truth;
    return { sym: sym, mid: mid, priceStr: priceStr, truth: truth, imb: imb };
  }

  function redrawTicker(entry, snap) {
    var g = entry.ctx, W = entry.canvas.width, Hc = entry.canvas.height;
    g.fillStyle = '#091018';
    g.fillRect(0, 0, W, Hc);

    // Subtle LED dot-matrix lines
    g.fillStyle = 'rgba(80,180,255,0.05)';
    for (var y = 0; y < Hc; y += 5) g.fillRect(0, y, W, 1);

    var isLive = snap.truth === 'LIVE';
    var borderCol = isLive ? '#38d89c' : snap.truth === 'UNAVAILABLE' ? '#e08b36' : '#4ec3ff';
    g.strokeStyle = borderCol;
    g.lineWidth = 6;
    g.strokeRect(5, 5, W - 10, Hc - 10);

    // Header bar
    g.fillStyle = '#122030';
    g.fillRect(10, 10, W - 20, 34);
    g.fillStyle = '#dce8f5';
    g.font = 'bold 20px monospace';
    g.textAlign = 'left';
    g.fillText(snap.sym + ' DEAD EXCHANGE', 22, 34);

    // Truth badge (top right)
    var badgeW = Math.max(96, snap.truth.length * 13 + 22);
    g.fillStyle = isLive ? '#187a52' : snap.truth === 'UNAVAILABLE' ? '#8c4c18' : '#1b5f8a';
    g.fillRect(W - badgeW - 18, 14, badgeW, 26);
    g.fillStyle = '#ffffff';
    g.font = 'bold 16px monospace';
    g.textAlign = 'center';
    g.fillText(snap.truth, W - badgeW / 2 - 18, 33);

    // Main price readout
    g.textAlign = 'left';
    g.fillStyle = isLive ? '#62f5b8' : '#ffcf6e';
    g.font = '900 44px monospace';
    g.fillText(snap.priceStr, 22, 100);

    // Bottom status / order-book bias
    g.fillStyle = '#8fa9c2';
    g.font = 'bold 17px monospace';
    if (snap.mid != null) {
      var sideTxt = snap.imb > 0.05 ? 'BULLS BID +' + Math.round(snap.imb * 100) + '%' :
                    snap.imb < -0.05 ? 'BEARS ASK ' + Math.round(snap.imb * 100) + '%' : 'FRONTLINE CONTESTED';
      g.fillStyle = snap.imb > 0.05 ? '#50e8a4' : snap.imb < -0.05 ? '#ff6a5c' : '#9dc4e6';
      g.fillText('ORDER BOOK: ' + sideTxt + ' • ' + snap.truth, 22, 138);
    } else {
      g.fillText('FEED OFFLINE • PRICE UNAVAILABLE', 22, 138);
    }
    entry.tex.needsUpdate = true;
  }

  // ---- Helper: Build a detailed damaged financial-district skyscraper ----
  function addBuilding(spec, mats, castShadow) {
    var g = new THREE.Group();
    var y0 = H(spec.x, spec.z);
    g.position.set(spec.x, y0 - 0.35, spec.z);

    var w = spec.w, d = spec.d, h = spec.h;
    var facadeMat = mats.facades[spec.style % mats.facades.length];

    // Ground-floor dark granite plinth
    var plinthH = Math.min(4.2, h * 0.24);
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, plinthH, d + 0.35), mats.plinth);
    plinth.position.y = plinthH * 0.5;
    plinth.receiveShadow = true;
    if (castShadow) plinth.castShadow = true;
    g.add(plinth);

    // Projecting cornice ledge
    var cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.55, d + 0.7), mats.concrete);
    cornice.position.y = plinthH + 0.2;
    g.add(cornice);

    // Main tower shaft
    var shaftH = h - plinthH;
    var shaft = new THREE.Mesh(new THREE.BoxGeometry(w, shaftH, d), facadeMat);
    shaft.position.y = plinthH + shaftH * 0.5;
    shaft.receiveShadow = true;
    if (castShadow) shaft.castShadow = true;
    g.add(shaft);

    // Setback upper tier on taller towers
    if (h >= 24) {
      var topW = w * 0.72, topD = d * 0.72, topH = h * 0.26;
      var upper = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topD), facadeMat);
      upper.position.y = h + topH * 0.5 - 0.3;
      if (castShadow) upper.castShadow = true;
      g.add(upper);

      // Rooftop parapet + mechanical penthouse
      var pent = new THREE.Mesh(new THREE.BoxGeometry(topW * 0.45, 2.4, topD * 0.45), mats.concrete);
      pent.position.set(topW * 0.12, h + topH + 0.9, -topD * 0.08);
      g.add(pent);
    }

    // Battle damage: jagged blasted concrete parapet / exposed rusted rebar beams
    if (spec.damaged) {
      var bSide = spec.z < 0 ? 1 : -1;
      for (var k = 0; k < 4; k++) {
        var beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6 + seeded(spec.x + k) * 2.2, 0.16), mats.rebar);
        beam.position.set((k - 1.5) * (w * 0.2), h + 0.8, bSide * (d * 0.44));
        beam.rotation.z = (seeded(k * 9 + spec.x) - 0.5) * 0.55;
        beam.rotation.x = bSide * 0.25;
        g.add(beam);
      }
      // Scorched blast patch on street-facing facade
      var blast = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.48, shaftH * 0.32), mats.scorch);
      blast.position.set(w * 0.12, plinthH + shaftH * 0.52, bSide * (d * 0.5 + 0.06));
      if (bSide < 0) blast.rotation.y = Math.PI;
      g.add(blast);
    }

    // Street-facing storefront awning / canopy
    if (spec.awning) {
      var aSide = spec.z < 0 ? 1 : -1;
      var awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.45, 1.8), mats.awning);
      awn.position.set(0, plinthH - 0.3, aSide * (d * 0.5 + 0.85));
      g.add(awn);
    }

    root.add(g);
    stats.buildings++;
    return g;
  }

  // ---- Helper: Landmark Exchange Spire on the +X Canyon Horizon ----
  function addExchangeSpire(mats) {
    var g = new THREE.Group();
    var sx = 64, sz = 0;
    var y0 = H(sx, sz);
    g.position.set(sx, y0 - 0.5, sz);

    var tiers = [
      { w: 14, d: 14, h: 24, y: 12 },
      { w: 10.5, d: 10.5, h: 16, y: 32 },
      { w: 7.2, d: 7.2, h: 12, y: 46 },
      { w: 3.8, d: 3.8, h: 8, y: 56 }
    ];
    for (var i = 0; i < tiers.length; i++) {
      var t = tiers[i];
      var m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), mats.spire);
      m.position.y = t.y;
      g.add(m);
    }
    // Tall iconic needle spire
    var needle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.65, 16, 6), mats.spire);
    needle.position.y = 68;
    g.add(needle);

    // Subtle red aviation beacon at spire tip
    var beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false })
    );
    beacon.position.y = 76.2;
    g.add(beacon);

    root.add(g);
    stats.buildings++;

    // Flanking distant horizon towers to complete the misty skyline canyon
    var distSpecs = [
      { x: 75, z: -15, w: 12, d: 12, h: 42 },
      { x: 75, z:  15, w: 12, d: 12, h: 46 },
      { x: 86, z: -26, w: 14, d: 14, h: 36 },
      { x: 86, z:  26, w: 14, d: 14, h: 38 },
      { x: -80, z: -16, w: 13, d: 13, h: 40 },
      { x: -80, z:  16, w: 13, d: 13, h: 44 }
    ];
    for (var j = 0; j < distSpecs.length; j++) {
      var ds = distSpecs[j];
      var dm = new THREE.Mesh(new THREE.BoxGeometry(ds.w, ds.h, ds.d), mats.spire);
      dm.position.set(ds.x, H(ds.x, ds.z) + ds.h * 0.5 - 0.5, ds.z);
      root.add(dm);
      stats.buildings++;
    }
  }

  // ---- Helper: Burned-out Car / Armored SUV Wreck ----
  function addVehicleWreck(x, z, yaw, burning, mats) {
    var g = new THREE.Group();
    var y0 = H(x, z);
    g.position.set(x, y0 + 0.04, z);
    g.rotation.y = yaw;

    // Lower chassis
    var body = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.72, 1.72), mats.wreckBody);
    body.position.y = 0.58;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Cabin / greenhouse
    var cab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.58, 1.52), mats.wreckGlass);
    cab.position.set(-0.22, 1.18, 0);
    g.add(cab);

    // Tilted sprung hood
    var hood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 1.58), mats.wreckBody);
    hood.position.set(1.22, 1.02, 0);
    hood.rotation.z = 0.24;
    g.add(hood);

    // 4 wheels
    var wGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
    wGeo.rotateX(Math.PI / 2);
    var wPos = [[-1.18, 0.34, 0.84], [-1.18, 0.34, -0.84], [1.18, 0.34, 0.84], [1.18, 0.34, -0.84]];
    for (var i = 0; i < 4; i++) {
      var wh = new THREE.Mesh(wGeo, mats.tire);
      wh.position.set(wPos[i][0], wPos[i][1], wPos[i][2]);
      g.add(wh);
    }

    // Glowing cracked tail-lights or hood embers
    if (burning) {
      var ember = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.14, 1.1),
        new THREE.MeshBasicMaterial({ color: 0xff6a1a, toneMapped: false })
      );
      ember.position.set(1.15, 0.94, 0);
      g.add(ember);
      fireAnchors.push({ x: x + Math.cos(yaw) * 1.0, y: y0 + 0.95, z: z - Math.sin(yaw) * 1.0, radius: 1.4, intensity: 1.15 });
    } else {
      var tlMat = new THREE.MeshBasicMaterial({ color: 0xff2820, toneMapped: false });
      var tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.32), tlMat);
      tl1.position.set(-1.96, 0.68, 0.56);
      var tl2 = tl1.clone(); tl2.position.z = -0.56;
      g.add(tl1, tl2);
    }

    root.add(g);
    stats.wrecks++;
  }

  // ---- Helper: Concrete Jersey Barricade ----
  function addBarricade(x, z, yaw, mats) {
    var g = new THREE.Group();
    g.position.set(x, H(x, z), z);
    g.rotation.y = yaw;
    var base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.68), mats.concrete);
    base.position.y = 0.21;
    var top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 0.34), mats.concrete);
    top.position.y = 0.66;
    var stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.12, 0.36), mats.hazardStripe);
    stripe.position.y = 0.78;
    g.add(base, top, stripe);
    root.add(g);
    stats.barricades++;
  }

  // ---- Helper: Streetlight / Traffic Signal Post ----
  function addStreetlight(x, z, side, mats) {
    var g = new THREE.Group();
    g.position.set(x, H(x, z), z);
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 6), mats.pole);
    pole.position.y = 3.1;
    g.add(pole);

    var arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.2), mats.pole);
    arm.position.set(0, 5.95, -side * 1.05);
    g.add(arm);

    var lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.52),
      new THREE.MeshBasicMaterial({ color: 0xffd28a, toneMapped: false })
    );
    lamp.position.set(0, 5.86, -side * 2.0);
    g.add(lamp);

    // Optional traffic signal head on select poles
    if (Math.abs(x) % 24 < 6) {
      var sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.32), mats.pole);
      sigBox.position.set(0, 4.9, -side * 0.9);
      g.add(sigBox);
      var ledMat = new THREE.MeshBasicMaterial({ color: side > 0 ? 0xff3b28 : 0xffaa22, toneMapped: false });
      var led = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), ledMat);
      led.position.set(-0.17, 5.1, -side * 0.9);
      g.add(led);
      trafficLights.push({ mat: ledMat, phase: x * 0.37 + side });
    }

    root.add(g);
    stats.streetlights++;
  }

  // ---- Helper: Tattered Hanging Exchange Banner ----
  function addBanner(x, y, z, side, colHex, mats) {
    var g = new THREE.Group();
    g.position.set(x, H(x, z) + y, z);
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), mats.pole);
    pole.rotation.x = side * 0.65;
    pole.position.z = side * 0.9;
    g.add(pole);

    var clothMat = new THREE.MeshStandardMaterial({
      color: colHex, roughness: 0.88, metalness: 0.05, side: THREE.DoubleSide
    });
    var cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.8, 2, 4), clothMat);
    cloth.position.set(0, -1.25, side * 1.45);
    cloth.rotation.y = Math.PI / 2;
    g.add(cloth);
    banners.push({ mesh: cloth, phase: x * 0.29 + z });
    root.add(g);
    stats.banners++;
  }

  function build() {
    THREE = E().THREE;
    root = new THREE.Group();
    root.name = 'deadx-finrow';

    var t = tier();
    stats.tier = t;
    var low = isLowOrMobile();
    var med = t === 'MEDIUM';
    var castShadow = !low;

    var mats = {
      facades: [
        makeFacadeSet('limestone'),
        makeFacadeSet('brick'),
        makeFacadeSet('glass')
      ],
      plinth: new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.78, metalness: 0.18 }),
      concrete: new THREE.MeshStandardMaterial({ color: 0x4b525a, roughness: 0.92, metalness: 0.06 }),
      rebar: new THREE.MeshStandardMaterial({ color: 0x5c3a28, roughness: 0.85, metalness: 0.55 }),
      scorch: new THREE.MeshBasicMaterial({ color: 0x0b0c0e, transparent: true, opacity: 0.55, depthWrite: false }),
      awning: new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.65, metalness: 0.35 }),
      spire: new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.82, metalness: 0.16 }),
      wreckBody: new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.84, metalness: 0.32 }),
      wreckGlass: new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 0.25, metalness: 0.6 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.95, metalness: 0.05 }),
      hazardStripe: new THREE.MeshStandardMaterial({ color: 0xd96824, roughness: 0.7, metalness: 0.1 }),
      pole: new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.55, metalness: 0.65 })
    };

    // 1. Concrete Sidewalk Curbs flanking the wet avenue (z = ±4.15, x = -66..66)
    var curbGeo = new THREE.BoxGeometry(132, 0.24, 3.2);
    var curbN = new THREE.Mesh(curbGeo, mats.concrete);
    curbN.position.set(0, H(0, -5.6) + 0.04, -5.6);
    curbN.receiveShadow = true;
    var curbS = new THREE.Mesh(curbGeo, mats.concrete);
    curbS.position.set(0, H(0, 5.6) + 0.04, 5.6);
    curbS.receiveShadow = true;
    root.add(curbN, curbS);

    // 2. Flanking Financial-District Skyscrapers (north z < -7.6, south z > +7.6)
    var bSpecs = [
      { x: -46, z: -14.5, w: 13, d: 13, h: 28, style: 0, damaged: true,  awning: true },
      { x: -32, z: -14.0, w: 12, d: 12, h: 36, style: 2, damaged: false, awning: true },
      { x: -18, z: -14.2, w: 13, d: 12.5, h: 30, style: 1, damaged: true,  awning: true },
      { x:  -4, z: -14.5, w: 12, d: 13, h: 42, style: 0, damaged: false, awning: true },
      { x:  10, z: -14.0, w: 13, d: 12, h: 34, style: 2, damaged: true,  awning: false },
      { x:  24, z: -14.4, w: 12, d: 13, h: 38, style: 0, damaged: false, awning: true },
      { x:  38, z: -14.2, w: 13, d: 12, h: 32, style: 1, damaged: true,  awning: false },
      { x:  52, z: -14.6, w: 13, d: 13, h: 29, style: 2, damaged: false, awning: false },
      { x: -44, z:  14.5, w: 13, d: 13, h: 31, style: 1, damaged: false, awning: true },
      { x: -30, z:  14.2, w: 12, d: 12, h: 34, style: 0, damaged: true,  awning: true },
      { x: -16, z:  14.0, w: 13, d: 12, h: 39, style: 2, damaged: false, awning: true },
      { x:  -2, z:  14.4, w: 12, d: 13, h: 29, style: 1, damaged: true,  awning: true },
      { x:  12, z:  14.2, w: 13, d: 12, h: 44, style: 0, damaged: false, awning: true },
      { x:  26, z:  14.0, w: 12, d: 12, h: 33, style: 2, damaged: true,  awning: false },
      { x:  40, z:  14.4, w: 13, d: 13, h: 36, style: 0, damaged: false, awning: false },
      { x:  54, z:  14.6, w: 13, d: 13, h: 28, style: 1, damaged: true,  awning: false }
    ];
    if (!low && !med) {
      bSpecs.push(
        { x: -24, z: -28, w: 16, d: 14, h: 48, style: 2, damaged: false, awning: false },
        { x:   4, z: -29, w: 16, d: 14, h: 52, style: 0, damaged: false, awning: false },
        { x:  32, z: -28, w: 16, d: 14, h: 46, style: 1, damaged: false, awning: false },
        { x: -20, z:  28, w: 16, d: 14, h: 49, style: 0, damaged: false, awning: false },
        { x:   8, z:  29, w: 16, d: 14, h: 54, style: 2, damaged: false, awning: false },
        { x:  36, z:  28, w: 16, d: 14, h: 44, style: 1, damaged: false, awning: false }
      );
    }
    var bLimit = low ? 8 : med ? 12 : bSpecs.length;
    for (var bi = 0; bi < bLimit; bi++) addBuilding(bSpecs[bi], mats, castShadow);

    // 3. Distant Landmark Exchange Spire down +X canyon centerline
    addExchangeSpire(mats);

    // 4. Glowing Neon / LED Marquees & Warning Billboards
    var tickerMat = makeLiveTickerSign();
    var signSpecs = [
      { x: -12, y: 6.2, z: -7.55, w: 9.2, h: 2.9, ry: 0.12, mat: tickerMat },
      { x: -10, y: 8.6, z:  7.55, w: 8.6, h: 4.5, ry: Math.PI - 0.18, mat: makeSignMaterial({
        hazard: true, top: 'LIQUIDATION ZONE', main1: 'KEEP OUT', main2: 'BEAR ALERT',
        sub: 'TERRA EXCHANGE SECTOR 07 • SIMULATED', bg: '#150d0e', border: '#e83a28', accent: '#c92a1d'
      })},
      { x: -22, y: 4.6, z: -7.55, w: 8.0, h: 2.1, ry: 0.08, mat: makeSignMaterial({
        w: 512, h: 140, bg: '#14110c', border: '#e0a944', borderW: 8,
        main1: 'EXCHANGE PLAZA', mainCol: '#ffe8a8', mainSize: 44, sub: 'BULLS AVENUE • TERRA CLASSIC', subCol: '#e0b050'
      })},
      { x:  14, y: 7.4, z:  7.55, w: 9.2, h: 2.9, ry: Math.PI - 0.10, mat: tickerMat },
      { x:   8, y: 9.4, z: -7.55, w: 7.8, h: 3.9, ry: 0.14, mat: makeSignMaterial({
        bg: '#0a1816', border: '#2fd89a', top: 'BULLS RESERVE • FLOOR 42', topCol: '#68f2be',
        main1: 'LUNC CLASSIC', mainCol: '#eafff6', mainSize: 46, sub: 'BURN DESK • FRONT LINE SECTOR', subCol: '#7cd8ff'
      })},
      { x:  28, y: 8.2, z:  7.55, w: 7.6, h: 3.8, ry: Math.PI - 0.14, mat: makeSignMaterial({
        hazard: true, top: 'VOLATILITY WARNING', main1: 'DEAD EXCH', main2: 'HOLD LINE',
        sub: 'BULLS VS BEARS • SIMULATED', bg: '#16110c', border: '#ff8a28', accent: '#c95618'
      })}
    ];
    var sLimit = low ? 2 : med ? 4 : signSpecs.length;
    for (var si = 0; si < sLimit; si++) {
      var sp = signSpecs[si];
      var frame = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.3, sp.h + 0.3, 0.28), mats.pole);
      var face = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.h), sp.mat);
      face.position.z = 0.16;
      var sg = new THREE.Group();
      sg.add(frame, face);
      sg.position.set(sp.x, H(sp.x, sp.z) + sp.y, sp.z);
      sg.rotation.y = sp.ry;
      root.add(sg);
      stats.marquees++;
    }

    // 5. Burned-Out Vehicle Wrecks (along curbs, leaving center lane |z| < 3.4 clear)
    var wrecks = [
      { x: -16, z: -4.2, yaw:  0.22, burning: true  },
      { x:  14, z:  4.3, yaw: -2.85, burning: true  },
      { x:  -5, z:  4.5, yaw:  0.38, burning: true  },
      { x:   6, z: -4.4, yaw: -0.26, burning: false },
      { x: -29, z:  4.4, yaw:  0.18, burning: true  },
      { x:  28, z: -4.3, yaw:  2.94, burning: false },
      { x: -38, z: -4.5, yaw: -0.32, burning: false },
      { x:  38, z:  4.5, yaw:  0.25, burning: true  }
    ];
    var wLimit = low ? 2 : med ? 5 : wrecks.length;
    for (var wi = 0; wi < wLimit; wi++) {
      var wr = wrecks[wi];
      addVehicleWreck(wr.x, wr.z, wr.yaw, wr.burning, mats);
    }

    // 6. Concrete Jersey Barricades along curbs & intersections
    var bars = [
      [-21, -4.3, 0.12], [-18.4, -4.5, -0.08], [-11, 4.4, 0.18], [-8.5, 4.5, -0.10],
      [  0, -4.4, 0.05], [  2.6, -4.6, 0.22],  [ 10, 4.4, -0.15], [12.5, 4.3, 0.08],
      [-34,  4.3, 0.10], [-31.5, 4.5, -0.12],  [ 21, -4.4, -0.18], [23.6, -4.5, 0.06],
      [-42, -4.4, 0.14], [ 34, 4.4, 0.12],     [ 44, -4.4, -0.10], [46.5, 4.4, 0.16]
    ];
    var barLimit = low ? 4 : med ? 10 : bars.length;
    for (var ki = 0; ki < barLimit; ki++) addBarricade(bars[ki][0], bars[ki][1], bars[ki][2], mats);

    // 7. Streetlights & Traffic Signal Gantries
    var lampXs = [-36, -24, -12, 0, 12, 24, 36];
    var lampLimit = low ? 3 : med ? 5 : lampXs.length;
    for (var li = 0; li < lampLimit; li++) {
      var lx = lampXs[li];
      addStreetlight(lx, -4.35, -1, mats);
      addStreetlight(lx + 6, 4.35, 1, mats);
    }

    // 8. Tattered Facade Banners & Rubble Piles (MEDIUM+ / HIGH+)
    if (!low) {
      addBanner(-19, 7.8, -7.5,  1, 0x8f2922, mats);
      addBanner( -3, 8.2,  7.5, -1, 0x1e5c45, mats);
      addBanner( 16, 7.6, -7.5,  1, 0x9e6a24, mats);
      addBanner( 30, 8.0,  7.5, -1, 0x7d2622, mats);

      var rGeo = new THREE.DodecahedronGeometry(0.45, 0);
      var rCoords = [[-25, -5.8], [-14, 5.9], [-2, -6.1], [8, 6.0], [20, -5.9], [32, 6.0]];
      for (var ri = 0; ri < rCoords.length; ri++) {
        for (var rk = 0; rk < 3; rk++) {
          var rx = rCoords[ri][0] + (rk - 1) * 0.7;
          var rz = rCoords[ri][1] + (seeded(ri * 7 + rk) - 0.5) * 0.8;
          var ch = new THREE.Mesh(rGeo, mats.concrete);
          var sc = 0.55 + seeded(ri * 13 + rk) * 0.9;
          ch.scale.set(sc * 1.2, sc * 0.65, sc);
          ch.position.set(rx, H(rx, rz) + 0.18 * sc, rz);
          ch.rotation.set(rk, ri * 0.8, rk * 0.5);
          root.add(ch);
        }
      }
    }

    E().scene.add(root);
    built = true;
    stats.built = true;
  }

  function tick(dt) {
    if (!enabled) return;
    if (!built) {
      if (!E() || !E().scene || !E().THREE) return;
      try { build(); } catch (e) { console.warn('[finrow]', e); enabled = false; stats.enabled = false; return; }
    }
    animTime += dt || 0.016;

    for (var i = 0; i < banners.length; i++) {
      var b = banners[i];
      b.mesh.rotation.z = Math.sin(animTime * 2.1 + b.phase) * 0.08 + Math.sin(animTime * 4.3 + b.phase) * 0.03;
    }
    for (var j = 0; j < trafficLights.length; j++) {
      var tl = trafficLights[j];
      var on = Math.sin(animTime * 1.8 + tl.phase) > -0.35;
      tl.mat.color.setHex(on ? (j % 2 === 0 ? 0xff3b28 : 0xffaa22) : 0x26120c);
    }
    tickerTimer += dt || 0.016;
    if (tickerTimer >= 2.0) {
      tickerTimer = 0;
      var snap = readMarketSnapshot();
      var key = snap.sym + '|' + snap.priceStr + '|' + snap.truth + '|' + Math.round(snap.imb * 20);
      if (key !== lastTickerKey) {
        lastTickerKey = key;
        for (var k = 0; k < tickerCanvases.length; k++) redrawTicker(tickerCanvases[k], snap);
      }
    }
  }

  LB.finrow = {
    tick: tick,
    isEnabled: function () { return enabled; },
    getFireAnchors: function () { return fireAnchors.slice(); },
    getState: function () { return Object.assign({}, stats); }
  };
})(window);
