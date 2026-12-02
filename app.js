/* Guía Riu Bambu — app de navegación a pie, sin servidor. */
(() => {
  'use strict';

  // ---------- Utilidades geográficas ----------
  const R = 6371000, RAD = Math.PI / 180;
  const dist = (a, b) => R * Math.hypot((b[1] - a[1]) * RAD * Math.cos((a[0] + b[0]) / 2 * RAD), (b[0] - a[0]) * RAD);
  const bearing = (a, b) => {
    const y = Math.sin((b[1] - a[1]) * RAD) * Math.cos(b[0] * RAD);
    const x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos((b[1] - a[1]) * RAD);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  };
  const angDiff = (a, b) => ((b - a + 540) % 360) - 180; // -180..180, positivo = a la derecha
  // Proyección local en metros para calcular cercanía a segmentos
  const toXY = (p, o) => [(p[1] - o[1]) * RAD * R * Math.cos(o[0] * RAD), (p[0] - o[0]) * RAD * R];
  function projectOnSegment(p, a, b) {
    const P = toXY(p, a), B = toXY(b, a);
    const L2 = B[0] * B[0] + B[1] * B[1];
    const t = L2 ? Math.max(0, Math.min(1, (P[0] * B[0] + P[1] * B[1]) / L2)) : 0;
    const dx = P[0] - B[0] * t, dy = P[1] - B[1] * t;
    return { t, d: Math.hypot(dx, dy) };
  }
  const WALK_MPS = 1.0; // paso tranquilo
  const fmtMeters = m => m < 15 ? 'unos pocos metros' : m < 1000 ? `${Math.round(m / 5) * 5} metros` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  const fmtShort = m => m < 1000 ? `${Math.round(m / 5) * 5} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  const fmtMin = m => { const n = Math.max(1, Math.round(m / WALK_MPS / 60)); return n === 1 ? '1 minuto' : `${n} minutos`; };
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Estado ----------
  const S = {
    pos: null,        // [lat, lon]
    acc: null,        // precisión en metros
    heading: null,    // grados (0 = norte)
    headingSrc: null, // 'compass' | 'gps'
    watchId: null,
    graph: null,
    nav: null,
    voice: localStorage.getItem('voice') !== 'off',
    satellite: localStorage.getItem('sat') === '1',
    installEvt: null,
    currentCat: null,
  };
  const CAT = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

  // ---------- Lugares guardados ----------
  const loadMine = () => { try { return JSON.parse(localStorage.getItem('mine') || '[]'); } catch { return []; } };
  const saveMine = list => localStorage.setItem('mine', JSON.stringify(list));
  const allPlaces = () => [...loadMine().map(p => ({ ...p, cat: 'mios' })), ...PLACES];
  const placeById = id => allPlaces().find(p => p.id === id);
  const emojiOf = p => p.emoji || CAT[p.cat]?.emoji || '📍';

  // ---------- Pantallas ----------
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== id; });
    window.scrollTo(0, 0);
    setTimeout(() => { maps.home?.invalidateSize(); maps.nav?.invalidateSize(); }, 50);
  }

  // ---------- Voz y vibración ----------
  let esVoice = null;
  function pickVoice() {
    const vs = speechSynthesis.getVoices();
    esVoice = vs.find(v => /^es[-_](US|MX|419|CO|DO)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, { force = false, queue = false } = {}) {
    if (!('speechSynthesis' in window) || (!S.voice && !force)) return;
    if (!queue) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = esVoice?.lang || 'es-US'; if (esVoice) u.voice = esVoice;
    u.rate = 0.92; u.volume = 1;
    speechSynthesis.speak(u);
  }
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

  // ---------- Modal ----------
  function modal(title, html, onReady) {
    $('#modal-title').innerHTML = title;
    $('#modal-body').innerHTML = html;
    $('#modal').hidden = false;
    onReady && onReady($('#modal-body'));
  }
  const closeModal = () => { $('#modal').hidden = true; };
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  // ---------- Ubicación ----------
  function startGeo() {
    if (!('geolocation' in navigator)) { gpsChip('bad', 'Sin GPS'); return; }
    if (S.watchId != null) return;
    S.watchId = navigator.geolocation.watchPosition(onPos, onGeoErr, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function onPos(p) {
    S.pos = [p.coords.latitude, p.coords.longitude];
    S.acc = p.coords.accuracy;
    if (p.coords.heading != null && !isNaN(p.coords.heading) && (p.coords.speed || 0) > 0.6 && S.headingSrc !== 'compass') {
      S.heading = p.coords.heading; S.headingSrc = 'gps';
    }
    localStorage.setItem('geoOk', '1');
    if (!$('#screen-welcome').hidden) goHome();
    gpsChip(S.acc <= 25 ? 'ok' : 'wait', S.acc <= 25 ? `📍 Ubicación lista (±${Math.round(S.acc)} m)` : `Señal débil (±${Math.round(S.acc)} m)`);
    updateMe();
    if (S.nav) navTick();
    else refreshDistances();
  }
  function onGeoErr(err) {
    if (err.code === 1) { // permiso negado
      if (S.watchId != null) navigator.geolocation.clearWatch(S.watchId);
      S.watchId = null;
      localStorage.removeItem('geoOk');
      show('screen-welcome'); $('#denied-help').hidden = false;
      gpsChip('bad', 'Ubicación bloqueada');
    } else {
      gpsChip('wait', 'Buscando señal… salgan a un lugar abierto');
    }
  }
  function gpsChip(kind, text) { const c = $('#gps-chip'); c.className = `chip chip-${kind}`; c.textContent = text; }

  // ---------- Brújula ----------
  let compassOn = false;
  function startCompass() {
    if (compassOn) return; compassOn = true;
    const handler = e => {
      let h = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; // iPhone
      else if (e.absolute && e.alpha != null) h = (360 - e.alpha) % 360;          // Android
      if (h == null) return;
      const so = (screen.orientation && screen.orientation.angle) || 0;
      h = (h + so) % 360;
      // suavizado circular
      if (S.heading == null || S.headingSrc !== 'compass') S.heading = h;
      else S.heading = (S.heading + angDiff(S.heading, h) * 0.25 + 360) % 360;
      S.headingSrc = 'compass';
      throttledHeading();
    };
    if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', handler);
    else if (window.DeviceOrientationEvent) {
      const add = () => window.addEventListener('deviceorientation', handler);
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && add()).catch(() => {});
      } else add();
    }
  }
  let hTimer = 0;
  function throttledHeading() {
    const now = Date.now(); if (now - hTimer < 150) return; hTimer = now;
    updateMeCone(); if (S.nav) renderArrow();
  }

  // ---------- Mapas ----------
  const maps = {};
  const layers = {};
  const meMarkers = {};
  const TILES = {
    map: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }],
    sat: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18, attribution: 'Imágenes © Esri' }],
  };
  const CENTER = [18.7215, -68.4565];
  function makeMap(key, el) {
    const m = L.map(el, { zoomControl: false, attributionControl: true }).setView(CENTER, 17);
    layers[key] = L.tileLayer(...TILES[S.satellite ? 'sat' : 'map']).addTo(m);
    const icon = L.divIcon({ className: 'me-marker', iconSize: [34, 34], iconAnchor: [17, 17],
      html: '<svg class="me-cone" viewBox="0 0 34 34"><path d="M17 0 L25 14 L9 14 Z" fill="#2563eb" opacity=".85"/></svg><div class="me-dot"></div>' });
    meMarkers[key] = { dot: L.marker(CENTER, { icon, zIndexOffset: 1000, interactive: false }), acc: L.circle(CENTER, { radius: 10, color: '#2563eb', weight: 1, fillOpacity: .12, interactive: false }) };
    m.on('dragstart', () => { m._follow = false; });
    maps[key] = m;
    return m;
  }
  function placeIcon(p, big) {
    const c = CAT[p.cat]?.color || '#0e7490';
    return L.divIcon({ className: '', iconSize: big ? [48, 48] : [36, 36], iconAnchor: big ? [24, 24] : [18, 18],
      html: `<div class="place-marker ${big ? 'dest-marker' : ''}" style="--c:${c}">${emojiOf(p)}</div>` });
  }
  let homeMarkers = null;
  function drawHomeMarkers() {
    if (!maps.home) return;
    homeMarkers && homeMarkers.remove();
    homeMarkers = L.layerGroup(allPlaces().map(p =>
      L.marker([p.lat, p.lon], { icon: placeIcon(p) }).bindPopup(
        `<b style="font-size:16px">${esc(p.name)}</b><br><button class="btn btn-go" style="min-height:48px;padding:8px" data-go="${esc(p.id)}">🚶 Llévame</button>`)
    )).addTo(maps.home);
  }
  function updateMe() {
    if (!S.pos) return;
    for (const k of Object.keys(maps)) {
      const mk = meMarkers[k];
      mk.dot.setLatLng(S.pos).addTo(maps[k]);
      mk.acc.setLatLng(S.pos).setRadius(Math.min(S.acc || 10, 80)).addTo(maps[k]);
      if (maps[k]._follow && !$(`#map-${k}`).closest('.screen').hidden) maps[k].panTo(S.pos, { animate: true });
    }
    updateMeCone();
  }
  function updateMeCone() {
    document.querySelectorAll('.me-cone').forEach(el => {
      el.style.display = S.heading == null ? 'none' : '';
      if (S.heading != null) el.style.transform = `rotate(${S.heading}deg)`;
    });
  }
  function toggleLayer() {
    S.satellite = !S.satellite; localStorage.setItem('sat', S.satellite ? '1' : '0');
    for (const k of Object.keys(maps)) { layers[k].remove(); layers[k] = L.tileLayer(...TILES[S.satellite ? 'sat' : 'map']).addTo(maps[k]); }
  }

  // ---------- Grafo de caminos y rutas ----------
  async function loadGraph() {
    const g = await fetch('graph.json').then(r => r.json());
    const adj = g.p.map(() => []);
    for (const [i, j, w] of g.e) { adj[i].push(j, w); adj[j].push(i, w); }
    S.graph = { p: g.p, adj };
  }
  function nearestNodes(pt, maxD) {
    const out = [];
    S.graph.p.forEach((q, i) => { const d = dist(pt, q); if (d <= maxD) out.push([i, d]); });
    return out.sort((a, b) => a[1] - b[1]);
  }
  function dijkstra(sources) {
    const n = S.graph.p.length, D = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
    const heap = []; // [d, i] montículo binario mínimo
    const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    for (const [i, d] of sources) { if (d < D[i]) { D[i] = d; push(d, i); } }
    while (heap.length) {
      const [d, u] = pop(); if (d > D[u]) continue;
      const a = S.graph.adj[u];
      for (let k = 0; k < a.length; k += 2) { const v = a[k], nd = d + a[k + 1]; if (nd < D[v]) { D[v] = nd; prev[v] = u; push(nd, v); } }
    }
    return { D, prev };
  }
  // Devuelve { pts: [[lat,lon]...], len } o null si conviene ir en línea recta
  function computeRoute(from, to) {
    if (!S.graph) return null;
    const direct = dist(from, to);
    if (direct < 35) return null;
    const starts = nearestNodes(from, 70).slice(0, 6).map(([i, d]) => [i, d * 1.5]);
    if (!starts.length) return null;
    const { D, prev } = dijkstra(starts);
    let best = -1, bestScore = Infinity;
    for (const [i, d] of nearestNodes(to, 120)) { const s = D[i] + d * 1.5; if (s < bestScore) { bestScore = s; best = i; } }
    if (best < 0 || !isFinite(bestScore)) return null;
    const nodes = []; for (let u = best; u !== -1; u = prev[u]) nodes.push(S.graph.p[u]);
    nodes.reverse();
    let pts = [from, ...nodes, to];
    // limpiar puntos casi repetidos
    pts = pts.filter((p, i) => i === 0 || i === pts.length - 1 || dist(p, pts[i - 1]) > 2.5);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    return { pts, cum, len: cum[cum.length - 1], maneuvers: buildManeuvers(pts, cum) };
  }
  // Punto a cierta distancia a lo largo de la ruta
  function pointAt(route, s) {
    const { pts, cum } = route; s = Math.max(0, Math.min(route.len, s));
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const seg = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / seg;
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  }
  function buildManeuvers(pts, cum) {
    const route = { pts, cum, len: cum[cum.length - 1] };
    const raw = [];
    for (let i = 1; i < pts.length - 1; i++) {
      const s = cum[i];
      if (s < 6 || route.len - s < 6) continue;
      const before = pointAt(route, s - 9), after = pointAt(route, s + 9);
      const turn = angDiff(bearing(before, pts[i]), bearing(pts[i], after));
      if (Math.abs(turn) >= 35) raw.push({ s, turn });
    }
    // fusionar giros muy seguidos (quedarse con el mayor)
    const out = [];
    for (const m of raw) {
      const last = out[out.length - 1];
      if (last && m.s - last.s < 12) { if (Math.abs(m.turn) > Math.abs(last.turn)) out[out.length - 1] = m; }
      else out.push(m);
    }
    out.push({ s: route.len, turn: 0, arrive: true });
    return out;
  }
  function turnWords(turn) {
    const side = turn > 0 ? 'derecha' : 'izquierda';
    const a = Math.abs(turn);
    if (a < 60) return { short: `Gire un poco a la ${side}`, icon: turn > 0 ? 40 : -40 };
    if (a < 140) return { short: `Gire a la ${side}`, icon: turn > 0 ? 90 : -90 };
    return { short: `Dé la vuelta por la ${side}`, icon: turn > 0 ? 160 : -160 };
  }

  // ---------- Inicio ----------
  function goHome() {
    show('screen-home');
    if (!maps.home) {
      makeMap('home', 'map-home');
      maps.home._follow = false;
      drawHomeMarkers();
      if (S.pos) maps.home.setView(S.pos, 17);
    }
    renderHome();
  }
  function renderHome() {
    // categorías
    $('#cat-grid').innerHTML = CATEGORIES.map(c =>
      `<button class="cat-btn" style="background:${c.color}" data-cat="${c.id}"><span class="emo">${c.emoji}</span>${esc(c.name)}</button>`).join('');
    // habitación
    const room = placeById('mi-habitacion');
    $('#room-box').innerHTML = room
      ? `<div class="room-card"><button class="mini" data-go="mi-habitacion" style="background:transparent"><span class="emo">🛏️</span><span><span class="t">Volver a mi habitación</span><br><span class="m" data-dist="mi-habitacion"></span></span><span class="go">Llévame ➜</span></button></div>`
      : `<button class="btn btn-go btn-lg" data-save-room>🛏️ Estoy en mi habitación: guardarla</button>`;
    renderSuggestions();
    refreshDistances();
    $('#btn-install').hidden = !S.installEvt;
  }
  function renderSuggestions() {
    let h = new Date().getHours(); if (h < 5) h += 24;
    const sg = SUGGESTIONS.find(x => h >= x.from && h < x.to) || SUGGESTIONS[0];
    const items = sg.ids.map(placeById).filter(Boolean).slice(0, 3);
    $('#suggest-box').innerHTML = `<h2>${esc(sg.title)}</h2><p>${esc(sg.text)}</p>` + items.map(miniCard).join('');
  }
  const miniCard = p => `<button class="mini" data-go="${esc(p.id)}"><span class="emo">${emojiOf(p)}</span><span><span class="t">${esc(p.name)}</span><br><span class="m" data-dist="${esc(p.id)}">${esc(p.note || '')}</span></span><span class="go">Ir ➜</span></button>`;
  function distText(p) {
    if (!S.pos) return p.note || '';
    const d = dist(S.pos, [p.lat, p.lon]) * 1.3; // los caminos no son rectos
    return `🚶 ${fmtMin(d)} · ${fmtShort(d)}`;
  }
  function refreshDistances() {
    document.querySelectorAll('[data-dist]').forEach(el => { const p = placeById(el.dataset.dist); if (p) el.textContent = distText(p); });
  }

  // ---------- Lista ----------
  function openCategory(catId) {
    S.currentCat = catId;
    const c = CAT[catId];
    $('#list-title').textContent = `${c.emoji} ${c.name}`;
    let list = allPlaces().filter(p => p.cat === catId);
    if (S.pos) list.sort((a, b) => dist(S.pos, [a.lat, a.lon]) - dist(S.pos, [b.lat, b.lon]));
    $('#list-hint').textContent = catId === 'mios'
      ? 'Aquí aparecen los lugares que ustedes guardan. Para guardar uno, vayan al inicio y toquen «Guardar este lugar donde estoy».'
      : 'Ordenados del más cerca al más lejos. Toquen «Llévame» y sigan la flecha.';
    $('#place-list').innerHTML = list.length ? list.map(p => `
      <div class="place">
        <div class="emo">${emojiOf(p)}</div>
        <div class="pname">${esc(p.name)}</div>
        <div class="pmeta"><span data-dist="${esc(p.id)}"></span>${p.note ? `<br>${esc(p.note)}` : ''}</div>
        ${catId === 'mios'
          ? `<div class="row"><button class="btn btn-go" data-go="${esc(p.id)}">🚶 Llévame</button><button class="btn btn-del" data-del="${esc(p.id)}" aria-label="Borrar ${esc(p.name)}">🗑️</button></div>`
          : `<button class="btn btn-go" data-go="${esc(p.id)}">🚶 Llévame</button>`}
      </div>`).join('') : '<p class="hint">Todavía no hay lugares guardados.</p>';
    show('screen-list');
    refreshDistances();
  }

  // ---------- Guardar lugares ----------
  function saveHere(preset) {
    if (!S.pos) { modal('Esperen un momento ⏳', '<p>Todavía estoy buscando su ubicación. Salgan a un lugar abierto y prueben de nuevo en unos segundos.</p><button class="btn btn-go" data-close>Entendido</button>'); return; }
    if (S.acc > 40) { modal('La señal está débil 📶', `<p>Ahora mismo el GPS tiene un margen de ±${Math.round(S.acc)} m. Si pueden, salgan al aire libre y esperen unos segundos para que quede bien guardado.</p><button class="btn btn-go" data-save-anyway="${preset || ''}">Guardar igual</button><button class="btn btn-soft" data-close>Esperar</button>`); return; }
    doSave(preset);
  }
  function doSave(preset) {
    if (preset === 'room') return storePlace({ id: 'mi-habitacion', name: 'Mi habitación', emoji: '🛏️' });
    modal('⭐ ¿Qué lugar es este?', `
      <button class="btn btn-go" data-store="room">🛏️ Mi habitación</button>
      <button class="btn btn-soft" data-store="🍽️|Mi restaurante favorito">🍽️ Restaurante favorito</button>
      <button class="btn btn-soft" data-store="🏖️|Mi lugar en la playa">🏖️ Mi lugar en la playa</button>
      <p style="margin:14px 0 4px">O escriban un nombre:</p>
      <input id="custom-name" placeholder="Ej: Buffet del desayuno" maxlength="40">
      <button class="btn btn-go" data-store="custom">Guardar con este nombre</button>
      <button class="btn btn-soft" data-close>Cancelar</button>`);
  }
  function storePlace({ id, name, emoji }) {
    const mine = loadMine().filter(p => p.id !== id);
    mine.unshift({ id, name, emoji, lat: S.pos[0], lon: S.pos[1], note: 'Guardado por ustedes' });
    saveMine(mine); drawHomeMarkers();
    modal('¡Guardado! ✅', `<div class="big-emoji">${emoji}</div><p style="text-align:center;font-size:1.2rem"><strong>${esc(name)}</strong> quedó guardado.<br>Lo encuentran en <strong>⭐ Mis lugares</strong>.</p><button class="btn btn-go" data-close>Listo</button>`);
    say(`${name} quedó guardado`);
    renderHome();
  }

  // ---------- Navegación ----------
  async function startNav(placeId) {
    const p = placeById(placeId); if (!p) return;
    closeModal();
    if (!S.pos) {
      modal('Buscando su ubicación ⏳', '<p>Necesito saber dónde están para guiarlos. Salgan a un lugar abierto y esperen unos segundos.</p><button class="btn btn-go" data-close>Entendido</button>');
      return;
    }
    startCompass();
    if (!S.graph) { try { await loadGraph(); } catch {} }
    const dest = [p.lat, p.lon];
    S.nav = { place: p, dest, route: computeRoute(S.pos, dest), lastS: 0, offCount: 0, spoken: {}, arrived: false, lastInstr: '', retry: 0 };
    show('screen-nav');
    $('#nav-dest-name').textContent = p.name;
    if (!maps.nav) makeMap('nav', 'map-nav');
    maps.nav._follow = true;
    drawNavMap();
    keepAwake(true);
    const total = S.nav.route ? S.nav.route.len : dist(S.pos, dest);
    say(`Vamos a ${p.name}. Son ${fmtMeters(total)}, más o menos ${fmtMin(total)} caminando.`);
    navTick(true);
  }
  let navLayers = null;
  function drawNavMap() {
    const m = maps.nav, n = S.nav;
    navLayers && navLayers.remove();
    const items = [L.marker(n.dest, { icon: placeIcon(n.place, true) })];
    if (n.route) items.unshift(L.polyline(n.route.pts, { color: '#fff', weight: 11, opacity: .9 }), L.polyline(n.route.pts, { color: '#16a34a', weight: 7 }));
    else items.unshift(L.polyline([S.pos, n.dest], { color: '#ea580c', weight: 6, dashArray: '10 10' }));
    navLayers = L.layerGroup(items).addTo(m);
    updateMe();
    m.fitBounds(L.latLngBounds(n.route ? n.route.pts : [S.pos, n.dest]).pad(0.2), { maxZoom: 19 });
    setTimeout(() => { if (S.nav && S.pos) { m._follow = true; m.setView(S.pos, Math.max(m.getZoom(), 18)); } }, 2500);
  }
  function stopNav(msg) {
    S.nav = null; keepAwake(false);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (msg) say(msg);
    goHome();
  }

  function navTick(first) {
    const n = S.nav; if (!n || !S.pos || n.arrived) return;
    const toDest = dist(S.pos, n.dest);
    // ¿Llegamos?
    if (toDest <= Math.max(12, Math.min(S.acc || 0, 25))) return arrive();

    let state;
    if (n.route) {
      const r = n.route;
      // ubicar al usuario sobre la ruta (buscar cerca de donde iba)
      let best = { d: Infinity, s: 0 };
      for (let i = 1; i < r.pts.length; i++) {
        if (r.cum[i] < n.lastS - 30 || r.cum[i - 1] > n.lastS + 150) continue;
        const pr = projectOnSegment(S.pos, r.pts[i - 1], r.pts[i]);
        if (pr.d < best.d) best = { d: pr.d, s: r.cum[i - 1] + pr.t * (r.cum[i] - r.cum[i - 1]) };
      }
      if (!isFinite(best.d)) best = { d: dist(S.pos, r.pts[0]), s: 0 };
      // ¿se salió del camino?
      const tol = Math.max(28, Math.min((S.acc || 0) * 1.5, 50));
      if (best.d > tol) {
        n.offCount++;
        if (n.offCount >= 3) {
          n.offCount = 0;
          n.route = computeRoute(S.pos, n.dest); n.lastS = 0; n.spoken = {};
          drawNavMap();
          say('Recalculando el camino.');
          buzz(150);
          return navTick();
        }
      } else n.offCount = 0;
      n.lastS = Math.max(n.lastS - 5, best.s);
      const s = n.lastS;
      const next = r.maneuvers.find(m => m.s > s + 3) || r.maneuvers[r.maneuvers.length - 1];
      const toNext = next.s - s;
      const remaining = Math.max(r.len - s, toDest);
      n.target = pointAt(r, s + Math.min(18, Math.max(6, toNext))); // punto al que apunta la flecha
      state = { next, toNext, remaining, idx: r.maneuvers.indexOf(next) };
    } else {
      if (++n.retry % 4 === 0) { const r2 = computeRoute(S.pos, n.dest); if (r2) { n.route = r2; n.lastS = 0; drawNavMap(); return navTick(); } }
      n.target = n.dest;
      state = { next: { arrive: true }, toNext: toDest, remaining: toDest, idx: 'direct' };
    }
    n.state = state;
    renderInstruction(first);
    renderArrow();
  }

  function renderInstruction(first) {
    const n = S.nav, st = n.state; let instr, sub, speak = null;
    const key = st.idx;
    if (!n.route) {
      instr = 'Camine hacia la flecha';
      sub = S.heading == null ? `Faltan ${fmtShort(st.toNext)}. Siga la línea naranja del mapa.` : `Faltan ${fmtShort(st.toNext)}. Aquí no hay caminos en el mapa: vaya por donde se pueda caminar.`;
      if (first || !n.spoken.direct) { speak = `Camine hacia la flecha. Faltan ${fmtMeters(st.toNext)}.`; n.spoken.direct = true; }
    } else if (st.next.arrive) {
      instr = st.toNext > 40 ? `Siga derecho ${fmtShort(st.toNext)}` : `Ya casi llega`;
      sub = `${n.place.name} queda adelante`;
      if (!n.spoken['a' + key] && st.toNext <= 40) { speak = `Ya casi llega. ${n.place.name} está a ${fmtMeters(st.toNext)}.`; n.spoken['a' + key] = true; }
      else if (!n.spoken['f' + key] && st.toNext > 40) { speak = `Siga derecho unos ${fmtMeters(st.toNext)}.`; n.spoken['f' + key] = true; }
    } else {
      const w = turnWords(st.next.turn);
      if (st.toNext <= 15) {
        instr = `Ahora: ${w.short.toLowerCase()}`; sub = '¡Es aquí!';
        if (!n.spoken['n' + key]) { speak = `Ahora, ${w.short.toLowerCase()}.`; n.spoken['n' + key] = true; buzz([250, 120, 250]); }
      } else if (st.toNext <= 45) {
        instr = `En ${fmtShort(st.toNext)}, ${w.short.toLowerCase()}`; sub = 'Prepárese para girar';
        if (!n.spoken['p' + key]) { speak = `En ${fmtMeters(st.toNext)}, ${w.short.toLowerCase()}.`; n.spoken['p' + key] = true; buzz(120); }
      } else {
        instr = `Siga derecho ${fmtShort(st.toNext)}`; sub = `Después: ${w.short.toLowerCase()}`;
        if (!n.spoken['f' + key]) { speak = `Siga derecho unos ${fmtMeters(st.toNext)}, y después, ${w.short.toLowerCase()}.`; n.spoken['f' + key] = true; }
      }
    }
    $('#nav-instr').textContent = instr;
    $('#nav-sub').textContent = sub;
    $('#nav-progress').textContent = `🏁 Faltan ${fmtShort(st.remaining)} · unos ${fmtMin(st.remaining)}`;
    n.lastInstr = speak || n.lastInstr || instr;
    if (speak) say(speak, { queue: first });
  }

  function renderArrow() {
    const n = S.nav; if (!n || !n.state || !S.pos) return;
    const box = $('#nav-arrow'), svg = box.querySelector('svg');
    box.classList.toggle('warn', !n.route);
    let rot;
    if (S.heading != null) {
      rot = angDiff(S.heading, bearing(S.pos, n.target || n.dest));   // flecha real: hacia dónde caminar
    } else if (n.route && !n.state.next.arrive && n.state.toNext <= 45) {
      rot = turnWords(n.state.next.turn).icon;                         // sin brújula: dibujo del giro
    } else rot = 0;
    svg.style.transform = `rotate(${rot}deg)`;
  }

  function arrive() {
    const n = S.nav; n.arrived = true;
    buzz([300, 150, 300, 150, 300]);
    say(`¡Llegó a ${n.place.name}!`);
    $('#nav-arrow').classList.add('arrived');
    modal(`🎉 ¡Llegó!`, `<div class="big-emoji">${emojiOf(n.place)}</div><p style="text-align:center;font-size:1.25rem"><strong>${esc(n.place.name)}</strong></p><button class="btn btn-go btn-lg" data-finish>Listo</button>`);
  }

  // Mantener la pantalla encendida durante la navegación
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.nav) keepAwake(true); });

  // ---------- Ayuda ----------
  function showHelp() {
    modal('❓ ¿Cómo se usa?', `
      <ol style="font-size:1.05rem;padding-left:22px">
        <li style="margin:8px 0">Elijan a dónde quieren ir: toquen una categoría, por ejemplo <strong>🏖️ Playa</strong>.</li>
        <li style="margin:8px 0">Toquen el botón verde <strong>🚶 Llévame</strong>.</li>
        <li style="margin:8px 0">Caminen hacia donde apunta la <strong>flecha verde</strong>. El celular les va hablando: «en 10 metros, gire a la derecha».</li>
        <li style="margin:8px 0">Al llegar, el celular vibra y dice <strong>«¡Llegó!»</strong>.</li>
      </ol>
      <p><strong>Consejos:</strong></p>
      <ul style="padding-left:22px">
        <li>Lleven el celular en la mano, acostado y con la pantalla hacia arriba, para que la flecha apunte bien.</li>
        <li>Si la flecha da vueltas, muevan el celular haciendo un «8» en el aire.</li>
        <li>Al llegar a la habitación, toquen <strong>«Estoy en mi habitación: guardarla»</strong> para poder volver siempre.</li>
        <li>Si el GPS falla, salgan a un lugar abierto y lejos de techos.</li>
      </ul>
      <button class="btn btn-go" data-close>Entendido</button>`);
  }

  // ---------- Instalación (acceso directo) ----------
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; $('#btn-install').hidden = false; });
  window.addEventListener('appinstalled', () => { S.installEvt = null; $('#btn-install').hidden = true; });
  async function install() {
    if (S.installEvt) { S.installEvt.prompt(); await S.installEvt.userChoice; S.installEvt = null; $('#btn-install').hidden = true; }
  }

  // ---------- Eventos ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'btn-allow') { $('#denied-help').hidden = true; startGeo(); startCompass(); say('Perfecto. Buscando su ubicación.', { force: true }); }
    else if (t.dataset.cat) openCategory(t.dataset.cat);
    else if (t.dataset.go) startNav(t.dataset.go);
    else if (t.hasAttribute('data-back')) goHome();
    else if (t.hasAttribute('data-close')) closeModal();
    else if (t.hasAttribute('data-finish')) { closeModal(); stopNav(); }
    else if (t.hasAttribute('data-save-room')) saveHere('room');
    else if (t.dataset.saveAnyway !== undefined) doSave(t.dataset.saveAnyway);
    else if (t.dataset.store) {
      const v = t.dataset.store;
      if (v === 'room') storePlace({ id: 'mi-habitacion', name: 'Mi habitación', emoji: '🛏️' });
      else if (v === 'custom') {
        const name = ($('#custom-name').value || '').trim();
        if (!name) { $('#custom-name').focus(); $('#custom-name').style.borderColor = '#dc2626'; return; }
        storePlace({ id: 'p' + Date.now(), name, emoji: '⭐' });
      } else { const [emoji, name] = v.split('|'); storePlace({ id: 'p' + Date.now(), name, emoji }); }
    }
    else if (t.dataset.del) {
      const p = placeById(t.dataset.del);
      modal('¿Borrar este lugar?', `<p style="font-size:1.15rem"><strong>${esc(p.name)}</strong></p><button class="btn btn-stop" data-del-yes="${esc(p.id)}">Sí, borrar</button><button class="btn btn-soft" data-close>No, dejarlo</button>`);
    }
    else if (t.dataset.delYes) { saveMine(loadMine().filter(p => p.id !== t.dataset.delYes)); closeModal(); drawHomeMarkers(); openCategory('mios'); }
    else if (t.dataset.center) { const m = maps[t.dataset.center]; if (m && S.pos) { m._follow = true; m.setView(S.pos, 18); } }
    else if (t.hasAttribute('data-layer')) toggleLayer();
    else if (t.id === 'btn-save-here') saveHere();
    else if (t.id === 'btn-help') showHelp();
    else if (t.id === 'btn-install') install();
    else if (t.id === 'btn-stop') stopNav('Navegación terminada.');
    else if (t.id === 'btn-repeat') say(S.nav?.lastInstr || $('#nav-instr').textContent, { force: true });
    else if (t.id === 'btn-voice') {
      S.voice = !S.voice; localStorage.setItem('voice', S.voice ? 'on' : 'off');
      t.textContent = S.voice ? '🔊 Voz: Sí' : '🔇 Voz: No';
      if (S.voice) say('Voz activada'); else speechSynthesis.cancel();
    }
  });

  // ---------- Arranque ----------
  async function boot() {
    $('#btn-voice').textContent = S.voice ? '🔊 Voz: Sí' : '🔇 Voz: No';
    loadGraph().catch(() => {});
    let perm = 'prompt';
    try { perm = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch {}
    if (perm === 'granted' || (perm !== 'denied' && localStorage.getItem('geoOk'))) { goHome(); startGeo(); startCompass(); }
    else { show('screen-welcome'); if (perm === 'denied') $('#denied-help').hidden = false; }
    setInterval(() => { if (!S.nav && !$('#screen-home').hidden) renderSuggestions(), refreshDistances(); }, 60000);
  }
  if (location.search.includes('debug')) window.__guia = { S, computeRoute, onPos, startNav };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  boot();
})();
