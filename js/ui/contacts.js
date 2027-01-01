/* LUNC Battlefield v12.0.83 — CONTACT REPORT: a usable fog-of-war contact list (game/view layer).
 * Builds on v12.0.82 LAST KNOWN (js/theaters/fow.js contact memory). Adds:
 *   · a CONTACTS card at the top of the Intel sheet: IN SIGHT counts by kind, then the LAST KNOWN list (newest first) with
 *     kind, grid square, compass heading, an age bar and a Fly-to button; tapping a row flies the camera there and pings the
 *     tactical map (local ping only).
 *   · SIMULATED "Lost contact" radio calls when an enemy you have seen slips into fog (kind, grid, heading), throttled per
 *     kind and overall; your side, chatter priority, through LB.voice.
 *   · a badge on the Intel dock button with the LAST KNOWN count (hidden at 0, in Spectator and in Hide UI).
 * Only reads fog-of-war state; never touches market data, the market-driven armies / front, or data-truth labels.
 * ?contacts=0 (or ?ghosts=0 / ?fow=0 / ?theaters=0) → off. */
(function (global) {
  'use strict';
  var LB = global.LUNCBattle = global.LUNCBattle || {}, doc = global.document;
  var qs = new URLSearchParams(global.location.search);
  var enabled = qs.get('contacts') !== '0' && qs.get('ghosts') !== '0' && qs.get('fow') !== '0' && qs.get('theaters') !== '0';
  var NAME = { ship: 'Warship', jet: 'Fast mover', sub: 'Submarine', fort: 'Fortification', column: 'Supply column', squad: 'Infantry squad' };
  var GLYPH = { ship: 'SH', jet: 'J', sub: 'SS', fort: 'F', column: 'C', squad: 'Q' };
  var ORDER = ['squad', 'column', 'fort', 'ship', 'sub', 'jet'];
  var COMPASS = ['east', 'northeast', 'north', 'northwest', 'west', 'southwest', 'south', 'southeast'];
  var GAP_ALL = 5, GAP_KIND = 12, MAX_ROWS = 12;
  var card = null, badge = null, prev = {}, lastCall = { all: -1e9 }, T = 0, tickT = 0, lastF = 0;
  var st = { calls: 0, throttled: 0, rows: 0, sighted: 0, ghosts: 0, badge: 0, flights: 0, last: '' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function grid(x, z) { try { return LB.tacmap && LB.tacmap.gridRef ? String(LB.tacmap.gridRef(x, z)) : Math.round(x) + ',' + Math.round(z); } catch (_) { return Math.round(x) + ',' + Math.round(z); } }
  function compass(hd) { if (hd == null) return ''; var i = Math.round(hd / (Math.PI / 4)); return COMPASS[((i % 8) + 8) % 8]; }
  function fogOn() { try { return !!(LB.fow && LB.fow.isActive && LB.fow.isActive() && LB.fow.isRich && LB.fow.isRich()); } catch (_) { return false; } }
  function mySide() { try { return LB.commander.getState().profile.side === 'bull' ? -1 : 1; } catch (_) { return -1; } }
  function build() {
    var host = doc.querySelector('#sheet-intel .sheet-body'); if (!host) return false;
    card = doc.createElement('section'); card.id = 'contactsCard'; card.className = 'contacts-card';
    card.innerHTML = '<header><b>CONTACTS</b><span class="qual sim">FOG OF WAR · SIMULATED</span></header><div class="ct-sight"></div><div class="ct-list" role="list"></div>';
    host.insertBefore(card, host.firstChild);
    card.addEventListener('click', function (e) {
      var r = e.target.closest('[data-cx]'); if (!r) return;
      var x = +r.getAttribute('data-cx'), z = +r.getAttribute('data-cz'); if (!isFinite(x) || !isFinite(z)) return;
      fly(x, z);
    });
    var btn = doc.querySelector('[data-dock="intel"]');
    if (btn) { badge = doc.createElement('span'); badge.className = 'dock-badge ct-badge'; badge.hidden = true; badge.setAttribute('aria-label', 'last known contacts'); btn.appendChild(badge); }
    return true;
  }
  function fly(x, z) {
    try { if (LB.theaters && LB.theaters.flyToPoint) LB.theaters.flyToPoint(x, z, z > 70 ? 110 : 70); } catch (_) {}
    try { if (LB.tacmap && LB.tacmap.ping) LB.tacmap.ping(x, z); } catch (_) {}
    st.flights++;
  }
  function radio(G) {
    var k = G.k; if (T - lastCall.all < GAP_ALL || T - (lastCall[k] || -1e9) < GAP_KIND) { st.throttled++; return; }
    lastCall.all = T; lastCall[k] = T;
    var hd = compass(G.hd), text = 'Lost contact, enemy ' + (NAME[k] || 'unit').toLowerCase() + ', grid ' + grid(G.x, G.z) + (hd ? ', last heading ' + hd : '') + '. Marking last known.';
    st.calls++; st.last = text;
    try { if (LB.voice && LB.voice.say) LB.voice.say({ pri: 1, side: mySide(), callsign: 'Overwatch', text: text, intercepted: false, tag: 'SIMULATED' }); } catch (_) {}
  }
  function render(gh, sg) {
    if (!card) return;
    var on = fogOn(); card.classList.toggle('off', !on);
    var sEl = card.querySelector('.ct-sight'), lEl = card.querySelector('.ct-list');
    if (!on) { sEl.innerHTML = '<i>Fog of war is off (Spectator full vision). Turn Spectator off in Settings → WORLD to track contacts.</i>'; lEl.innerHTML = ''; st.rows = 0; return; }
    var by = {}; sg.forEach(function (c) { by[c.k] = (by[c.k] || 0) + 1; });
    var chips = ORDER.filter(function (k) { return by[k]; }).map(function (k) { return '<span class="ct-chip"><b>' + by[k] + '</b> ' + esc(NAME[k]) + (by[k] > 1 ? 's' : '') + '</span>'; }).join('');
    sEl.innerHTML = '<span class="ct-lbl">IN SIGHT</span>' + (chips || '<i>none</i>');
    var rows = gh.slice().sort(function (a, b) { return a.age - b.age; }).slice(0, MAX_ROWS);
    lEl.innerHTML = rows.length ? '<div class="ct-lbl">LAST KNOWN</div>' + rows.map(function (G) {
      var hd = compass(G.hd), pct = Math.round(Math.max(0, Math.min(1, G.a)) * 100);
      return '<button type="button" class="ct-row" role="listitem" data-cx="' + (+G.x).toFixed(1) + '" data-cz="' + (+G.z).toFixed(1) + '" title="Fly to last known position">' +
        '<span class="ct-g">' + esc(GLYPH[G.k] || '?') + '</span><span class="ct-n">' + esc(NAME[G.k] || G.k) + '<small>grid ' + esc(grid(G.x, G.z)) + (hd ? ' · heading ' + esc(hd) : '') + '</small></span>' +
        '<span class="ct-age">' + Math.round(G.age) + 's<i style="width:' + pct + '%"></i></span><span class="ct-fly">Fly ▸</span></button>';
    }).join('') : '<div class="ct-lbl">LAST KNOWN</div><i>No lost contacts. Enemies you see and then lose in the fog appear here.</i>';
    st.rows = rows.length;
  }
  function update() {
    if (!enabled) return;
    var now = performance.now(), dt = Math.min(1, (now - (lastF || now)) / 1000); lastF = now;
    T += dt; tickT -= dt; if (tickT > 0) return; tickT = 0.5;
    if (!card && !build()) return;
    var on = fogOn(), gh = on ? LB.fow.ghosts() : [], sg = on ? LB.fow.sighted() : [], cur = {};
    st.ghosts = gh.length; st.sighted = sg.length;
    for (var i = 0; i < gh.length; i++) { cur[gh[i].id] = 1; if (!prev[gh[i].id] && gh[i].age < 3 && !(LB.engine && LB.engine.isPaused && LB.engine.isPaused())) radio(gh[i]); }
    prev = cur;
    if (badge) { var n = on ? gh.length : 0; st.badge = n; badge.hidden = n === 0; badge.textContent = n > 9 ? '9+' : String(n); }
    if (card.offsetParent !== null || T < 2) render(gh, sg);   // only re-render while the Intel sheet is showing
  }
  LB.contacts = {
    isEnabled: function () { return enabled && !!card; }, update: update, fly: fly,
    getState: function () { return Object.assign({ enabled: enabled, built: !!card }, st); },
    _render: function () { if (card || build()) render(fogOn() ? LB.fow.ghosts() : [], fogOn() ? LB.fow.sighted() : []); },
    _reset: function () { lastCall = { all: -1e9 }; }
  };
})(window);
