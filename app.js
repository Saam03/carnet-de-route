{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
const fmtD = k => k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : (k < 10 ? k.toFixed(1).replace('.0', '').replace('.', ',') : Math.round(k)) + ' km';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
window.kmDist = km;
const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y; };
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };

/* ---------- état local ---------- */
const KEY = 'carnet-v1';
let S = { cities: {}, places: {}, trips: [], budget: {} };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Stockage plein ou indisponible'); } };

/* ---------- noms français ---------- */
const FR = {London:'Londres',Barcelona:'Barcelone',Seville:'Séville',Lisbon:'Lisbonne',Vienna:'Vienne',Venice:'Venise',Athens:'Athènes',Cairo:'Le Caire',Dubai:'Dubaï','Mexico City':'Mexico',Marrakesh:'Marrakech',Fez:'Fès',Moscow:'Moscou',Beijing:'Pékin',Brussels:'Bruxelles',Geneva:'Genève',Copenhagen:'Copenhague',Warsaw:'Varsovie',Edinburgh:'Édimbourg',Seoul:'Séoul',Singapore:'Singapour',Algiers:'Alger','Cape Town':'Le Cap','Saint Petersburg':'Saint-Pétersbourg',Jerusalem:'Jérusalem',Havana:'La Havane',Montreal:'Montréal',Quebec:'Québec',Krakow:'Cracovie',Bucharest:'Bucarest','Ho Chi Minh City':'Hô Chi Minh-Ville',Beirut:'Beyrouth',Damascus:'Damas',Tehran:'Téhéran',Valencia:'Valence',Antwerp:'Anvers',Munich:'Munich',Cologne:'Cologne',Hamburg:'Hambourg',Naples:'Naples',Turin:'Turin',Genoa:'Gênes',Florence:'Florence',Milan:'Milan',Rome:'Rome',Prague:'Prague',Berlin:'Berlin',Istanbul:'Istanbul',Tokyo:'Tokyo',Kyoto:'Kyoto',Bangkok:'Bangkok',Casablanca:'Casablanca',Tunis:'Tunis',Dakar:'Dakar',Abidjan:'Abidjan',Kinshasa:'Kinshasa','New Delhi':'New Delhi',Delhi:'Delhi',Mumbai:'Bombay',Kolkata:'Calcutta',Athína:'Athènes',Lyon:'Lyon',Marseille:'Marseille',Nice:'Nice',Toulouse:'Toulouse',Bordeaux:'Bordeaux',Lille:'Lille',Nantes:'Nantes',Strasbourg:'Strasbourg',Zurich:'Zurich',Kiev:'Kiev',Kyiv:'Kiev',Belgrade:'Belgrade',Sofia:'Sofia',Budapest:'Budapest',Stockholm:'Stockholm',Oslo:'Oslo',Helsinki:'Helsinki',Dublin:'Dublin',Amsterdam:'Amsterdam',Madrid:'Madrid',Porto:'Porto',Granada:'Grenade',Córdoba:'Cordoue',Saint_Denis:'Saint-Denis'};

/* ---------- carte : vol 3D incliné (MapLibre GL) ---------- */
const LANG = window.LANG || 'fr', WL = LANG === 'en' ? 'en' : 'fr';
const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
let MODE = S.theme === 'light' || S.theme === 'dark' ? S.theme : (sysDark ? 'dark' : 'light');
document.documentElement.dataset.mode = MODE;
const PAL = { dark: { light: '#ffe7c2', core: '#fff6e6', stamp: '#ff6b4a', sea: '#4cc9c0', halo: '#0b1016', vtext: '#ffd9cf', ttext: '#d8fbf7', bld: '#1e2a33', sky: '#0b1016', horizon: '#1b3b47', style: 'dark' },
              light: { light: '#0f7f86', core: '#0f7f86', stamp: '#ef5a3a', sea: '#0f7f86', halo: '#ffffff', vtext: '#b8331a', ttext: '#0b5a5f', bld: '#d9e1e5', sky: '#cfe3ea', horizon: '#ffffff', style: 'positron' } };
let NIGHT = PAL[MODE];
const map = window.__map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/' + NIGHT.style, center: [12, 38], zoom: innerWidth > 900 ? 2.6 : 1.9, pitch: 48, bearing: -12,
  attributionControl: { compact: true, customAttribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Natural Earth' },
  maxPitch: 70, dragRotate: true, renderWorldCopies: false
});
let TZN = [], CITIES = [], COUNTRIES = null, ISO = {}, ready = false, mode = null, pickCb = null;
const fly = (lat, lon, zoom, dur = 1.6, o = {}) => map.flyTo({ center: [lon, lat], zoom, duration: dur * 1000, essential: true, curve: 1.5, pitch: zoom > 9 ? 58 : 45, bearing: map.getBearing() + (o.turn ?? 0), padding: sheetPad(), ...o });
const sheetPad = () => ({ top: 70, left: 0, right: 0, bottom: sheet.classList.contains('on') ? Math.round(sheet.getBoundingClientRect().height * .9) : 0 });
const cityObj = r => ({ id: r[0] + '|' + r[2], name: LANG === 'en' ? r[0] : FR[r[0]] || r[0], en: r[0], iso: r[2], country: ISO[r[2]] || r[1], lat: r[3], lon: r[4], pop: r[5], cap: r[6], tz: r[7] >= 0 ? TZN[r[7]] : null });
const minZoom = c => c.pop >= 2e6 ? 0 : c.pop >= 8e5 || c.cap ? 1.5 : c.pop >= 3e5 ? 2.8 : c.pop >= 1e5 ? 3.8 : c.pop >= 4e4 ? 4.8 : 5.8;
function visitedIsos() {
  const s = new Set();
  Object.values(S.cities).forEach(c => c.iso && s.add(c.iso));
  Object.values(S.places).forEach(p => p.iso && s.add(p.iso));
  return s;
}
// grand cercle entre deux points (pour des arcs qui suivent la courbure du globe)
function arc(a, b, n = 64) {
  const r = Math.PI / 180, [l1, p1] = [a[0] * r, a[1] * r], [l2, p2] = [b[0] * r, b[1] * r];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (!d) return [a, b];
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(y, x) / r, Math.atan2(z, Math.sqrt(x * x + y * y)) / r]);
  }
  for (let i = 1; i < out.length; i++) { while (out[i][0] - out[i - 1][0] > 180) out[i][0] -= 360; while (out[i][0] - out[i - 1][0] < -180) out[i][0] += 360; }
  return out;
}
const fc = features => ({ type: 'FeatureCollection', features });
const pt = (lon, lat, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: [lon, lat] } });
const line = (coords, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: coords } });
function circlePoly(lat, lon, m) { const c = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * 2 * Math.PI; c.push([lon + m / 111320 / Math.cos(lat * Math.PI / 180) * Math.cos(a), lat + m / 110540 * Math.sin(a)]); } return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [c] } }; }
const DATA = {};
const setData = (id, d) => { DATA[id] = d; const s = ready && map.getSource(id); if (s) s.setData(d); };

map.on('style.load', () => {
  NIGHT = PAL[MODE];
  try { map.setSky({ 'sky-color': NIGHT.sky, 'horizon-color': NIGHT.horizon, 'fog-color': NIGHT.sky, 'sky-horizon-blend': .7, 'horizon-fog-blend': .5, 'fog-ground-blend': .2 }); } catch (e) {}
  // noms en français dans le fond de carte
  try { map.getStyle().layers.forEach(l => { if (l.type === 'symbol' && l.layout && l.layout['text-field']) map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:' + WL], ['get', 'name:latin'], ['get', 'name']]); }); } catch (e) {}
  const empty = fc([]);
  ['countries', 'cities', 'visited', 'route', 'trip', 'tripstops', 'refc', 'me'].forEach(id => map.addSource(id, { type: 'geojson', data: DATA[id] || empty }));
  try { const src = Object.keys(map.getStyle().sources).find(k => map.getStyle().sources[k].type === 'vector'); if (src) map.addLayer({ id: 'bld3d', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 13.5, paint: { 'fill-extrusion-color': NIGHT.bld, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 15, ['coalesce', ['get', 'render_height'], 12]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .85 } }); } catch (e) {}
  map.addLayer({ id: 'visited-land', type: 'fill', source: 'countries', filter: ['==', ['get', 'v'], 1], paint: { 'fill-color': NIGHT.stamp, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 1, .28, 6, .06] } });
  map.addLayer({ id: 'visited-border', type: 'line', source: 'countries', filter: ['==', ['get', 'v'], 1], paint: { 'line-color': NIGHT.stamp, 'line-width': 1.2, 'line-opacity': .7 } });
  map.addLayer({ id: 'country-hit', type: 'fill', source: 'countries', paint: { 'fill-color': '#000', 'fill-opacity': 0 } });
  map.addLayer({ id: 'country-hover', type: 'fill', source: 'countries', filter: ['==', ['get', 'iso'], ''], paint: { 'fill-color': NIGHT.sea, 'fill-opacity': .14 } });
  map.addLayer({ id: 'country-hover-line', type: 'line', source: 'countries', filter: ['==', ['get', 'iso'], ''], paint: { 'line-color': NIGHT.sea, 'line-width': 1.4, 'line-opacity': .8 } });
  const show = k => ['step', ['zoom'], ['case', ['<=', ['get', 'mz'], 0], k, 0], 1.5, ['case', ['<=', ['get', 'mz'], 1.5], k, 0], 2.8, ['case', ['<=', ['get', 'mz'], 2.8], k, 0], 3.8, ['case', ['<=', ['get', 'mz'], 3.8], k, 0], 4.8, ['case', ['<=', ['get', 'mz'], 4.8], k, 0], 5.8, k];
  const rad = (a, b, c) => ['interpolate', ['linear'], ['zoom'], 1, ['*', a, ['get', 'r']], 6, ['*', b, ['get', 'r']], 10, ['*', c, ['get', 'r']]];
  map.addLayer({ id: 'city-glow', type: 'circle', source: 'cities', paint: { 'circle-color': NIGHT.light, 'circle-blur': 1, 'circle-radius': rad(1.6, 2.6, 3), 'circle-opacity': show(.45) } });
  map.addLayer({ id: 'city-dot', type: 'circle', source: 'cities', paint: { 'circle-color': NIGHT.core, 'circle-radius': rad(.5, .8, 1), 'circle-opacity': show(1), 'circle-stroke-width': 0 } });
  map.addLayer({ id: 'route-glow', type: 'line', source: 'route', layout: { 'line-cap': 'round' }, paint: { 'line-color': NIGHT.stamp, 'line-width': 6, 'line-opacity': .18, 'line-blur': 4 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round' }, paint: { 'line-color': NIGHT.stamp, 'line-width': 2.2, 'line-dasharray': [0, 4, 3] } });
  map.addLayer({ id: 'trip', type: 'line', source: 'trip', layout: { 'line-cap': 'round' }, paint: { 'line-color': NIGHT.sea, 'line-width': 2.6, 'line-dasharray': [0, 4, 3] } });
  map.addLayer({ id: 'visited-halo', type: 'circle', source: 'visited', paint: { 'circle-color': NIGHT.stamp, 'circle-radius': 14, 'circle-opacity': .25, 'circle-blur': .6 } });
  map.addLayer({ id: 'visited-dot', type: 'circle', source: 'visited', paint: { 'circle-color': NIGHT.stamp, 'circle-radius': 6, 'circle-stroke-color': MODE === 'dark' ? '#fff' : '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'visited-name', type: 'symbol', source: 'visited', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': NIGHT.vtext, 'text-halo-color': NIGHT.halo, 'text-halo-width': 1.6 } });
  map.addLayer({ id: 'trip-stops', type: 'circle', source: 'tripstops', paint: { 'circle-color': NIGHT.sea, 'circle-radius': 7, 'circle-stroke-color': NIGHT.halo, 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'trip-label', type: 'symbol', source: 'tripstops', layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-offset': [0, 1.4], 'text-anchor': 'top' }, paint: { 'text-color': NIGHT.ttext, 'text-halo-color': NIGHT.halo, 'text-halo-width': 1.6 } });
  map.addLayer({ id: 'refc', type: 'line', source: 'refc', paint: { 'line-color': NIGHT.sea, 'line-width': 1.5, 'line-dasharray': [2, 3] } });
  map.addLayer({ id: 'me-acc', type: 'fill', source: 'me', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#2f7cf6', 'fill-opacity': .14 } });
  map.addLayer({ id: 'me', type: 'circle', source: 'me', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#2f7cf6', 'circle-radius': 8, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
  ready = true;
  if (COUNTRIES) refreshAll();
  if (!animating) { animating = true; animate(); }
});
map.on('error', e => { console.warn('carte', e?.error?.message); if (!ready && /style|fetch/i.test(e?.error?.message || '')) toast('Fond de carte indisponible, vérifiez la connexion'); });

// pointillés qui avancent + halo qui respire
const DASH = [[0, 4, 3], [.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, .5], [3, 4, 0], [0, .5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, .5]];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let dashI = 0, lastT = 0, animating = false;
function animate(t = 0) {
  if (!still && t - lastT > 70 && ready) {
    lastT = t; dashI = (dashI + 1) % DASH.length;
    try { map.setPaintProperty('route', 'line-dasharray', DASH[dashI]); map.setPaintProperty('trip', 'line-dasharray', DASH[dashI]); map.setPaintProperty('visited-halo', 'circle-radius', 13 + 5 * Math.sin(t / 450)); } catch (e) {}
  }
  requestAnimationFrame(animate);
}
// le globe tourne doucement tant qu'on n'y touche pas
let spinning = !still;
let replaying = false;
const stopSpin = () => { spinning = false; replaying = false; };
['mousedown', 'touchstart', 'wheel'].forEach(ev => map.getCanvasContainer().addEventListener(ev, stopSpin, { passive: true }));
function spin() { if (!spinning || map.getZoom() > 3.5) return; const c = map.getCenter(); c.lng += 4; map.easeTo({ center: c, bearing: map.getBearing() + .6, duration: 1000, easing: n => n }); }
map.on('moveend', () => { if (spinning) spin(); });
map.on('load', () => { spin(); document.querySelectorAll('.maplibregl-compact-show').forEach(e => e.classList.remove('maplibregl-compact-show')); });

function refreshAll() {
  if (!ready || !COUNTRIES) return;
  const vi = visitedIsos();
  setData('countries', fc(COUNTRIES.features.map(f => ({ ...f, properties: { ...f.properties, v: vi.has(f.properties.iso) ? 1 : 0 } }))));
  setData('cities', fc(CITIES.map((c, i) => pt(c.lon, c.lat, { i, mz: minZoom(c), r: Math.max(2, Math.min(9, Math.sqrt(c.pop || 1e4) / 420)) }))));
  refreshVisited();
}
function refreshVisited() {
  if (!ready) return;
  const vs = Object.entries(S.cities).map(([id, c]) => ({ id, ...c })).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.t || 0) - (b.t || 0));
  setData('visited', fc(vs.map(c => pt(c.lon, c.lat, { name: c.name, id: c.id }))));
  const segs = []; for (let i = 1; i < vs.length; i++) segs.push(line(arc([vs[i - 1].lon, vs[i - 1].lat], [vs[i].lon, vs[i].lat])));
  setData('route', fc(segs));
  const vi = visitedIsos();
  if (COUNTRIES) setData('countries', fc(COUNTRIES.features.map(f => ({ ...f, properties: { ...f.properties, v: vi.has(f.properties.iso) ? 1 : 0 } }))));
  updateBrand();
}
var visitedOrdered = () => Object.entries(S.cities).map(([id, c]) => ({ id, ...c })).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.t || 0) - (b.t || 0));
function updateBrand() { const b = $('#brand'); if (!b) return; const n = Object.keys(S.cities).length, p = visitedIsos().size; b.innerHTML = `<b>Carnet de route</b><span>${p} pays · ${n} ville${n > 1 ? 's' : ''} visitée${n > 1 ? 's' : ''}</span>`; }

async function loadData() {
  const [c, k, tz] = await Promise.all([fetch('data/countries.json').then(r => { if (!r.ok) throw 0; return r.json(); }), fetch('data/cities.json?v=16').then(r => { if (!r.ok) throw 0; return r.json(); }), fetch('data/tz.json?v=16').then(r => r.ok ? r.json() : []).catch(() => [])]);
  COUNTRIES = c;
  c.features.forEach(f => { ISO[f.properties.iso] = LANG === 'en' ? f.properties.en : f.properties.n; if (LANG === 'en') f.properties.n = f.properties.en; });
  TZN = tz || [];
  CITIES = k.map(cityObj);
  refreshAll();
}
const drawCities = refreshVisited; // compatibilité

let skipMapClick = false;
map.on('click', 'city-dot', e => {
  const f = e.features.find(f => f.properties.mz <= map.getZoom() + .01); if (!f || mode === 'pick') return;
  skipMapClick = true; const c = CITIES[f.properties.i]; if (touchPeek('c:' + c.id, () => peekCity(c))) return; openCity(c);
});
map.on('click', 'visited-dot', e => { const f = e.features[0]; if (!f || mode === 'pick') return; skipMapClick = true; const c = CITIES.find(k => k.id === f.properties.id) || { ...S.cities[f.properties.id], id: f.properties.id }; if (touchPeek('c:' + c.id, () => peekCity(c))) return; openCity(c); });
map.on('click', 'country-hit', e => {
  if (skipMapClick || mode === 'pick' || !(map.getZoom() <= 4 || planCountry)) return;
  const f = e.features[0]; if (!f) return; skipMapClick = true;
  const props = COUNTRIES.features.find(k => k.properties.iso === f.properties.iso)?.properties || f.properties;
  if (planCountry) { planCountry = false; hidePeek(); countryPlan(props); } else { if (touchPeek('k:' + props.iso, () => peekCountry(props, e.lngLat))) return; openCountry(props, [e.lngLat.lat, e.lngLat.lng]); }
});
map.on('click', e => {
  setTimeout(() => {
    if (skipMapClick) { skipMapClick = false; return; }
    if (peekKey && TOUCH) { hidePeek(); return; }
    if (mode === 'pick' && pickCb) { const cb = pickCb; mode = null; pickCb = null; cb({ lat: e.lngLat.lat, lng: e.lngLat.lng }); return; }
    if (map.getZoom() >= 11) openPoint(e.lngLat.lat, e.lngLat.lng);
  }, 0);
});
function bboxOf(f) { let a = [180, 90, -180, -90]; const walk = c => typeof c[0] === 'number' ? (a = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])]) : c.forEach(walk); walk(f.geometry.coordinates); return a; }
const fitBox = (b, maxZoom = 6) => map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { maxZoom, duration: 1600, padding: { top: 90, left: 30, right: 30, bottom: Math.round(innerHeight * .45) } });

// lieux (pins HTML) et fenêtres
let poiMarkers = [], popup = null;
function clearPois() { poiMarkers.forEach(m => m.remove()); poiMarkers = []; setData('refc', fc([])); if (popup) { popup.remove(); popup = null; } }
function addPoi(p, html, onClick) { const el = document.createElement('div'); el.className = 'mkw'; el.innerHTML = html; el.addEventListener('click', ev => { ev.stopPropagation(); onClick(); }); const m = new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(map); poiMarkers.push(m); }
/* ---------- heure locale ---------- */
const TZF = {};
function tzOffset(tz, d = new Date()) { // minutes d'avance sur UTC
  try { const f = TZF['o' + tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }); const n = f.formatToParts(d).find(p => p.type === 'timeZoneName')?.value || ''; const m = n.match(/([+-])(\d\d):?(\d\d)?/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)) : 0; } catch (e) { return null; }
}
function clock(tz, d = new Date()) { try { return (TZF['c' + tz] ||= new Intl.DateTimeFormat(LANG === 'en' ? 'en-GB' : 'fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit' })).format(d); } catch (e) { return ''; } }
function diffTxt(tz) {
  const o = tzOffset(tz); if (o == null) return '';
  const dm = o + new Date().getTimezoneOffset(); if (!dm) return BL('même heure que toi', 'same time as you');
  const h = Math.trunc(dm / 60), m = Math.abs(dm % 60), sg = dm > 0 ? '+' : '−';
  const now = new Date(), there = new Date(now.getTime() + dm * 6e4), day = there.getDate() !== now.getDate() ? (there > now ? BL(', demain', ', tomorrow') : BL(', hier', ', yesterday')) : '';
  return `${sg}${Math.abs(h)}${m ? ' h ' + String(m).padStart(2, '0') : ' h'}${day}`;
}
// texte d'heure pour une ville, ou pour un pays (plage si plusieurs fuseaux)
function timeHtml(tzs, capTz) {
  tzs = [...new Set(tzs.filter(Boolean))]; if (!tzs.length) return '';
  const offs = [...new Set(tzs.map(t => tzOffset(t)).filter(v => v != null))];
  if (offs.length <= 1 || !capTz) { const t = capTz || tzs[0]; return `<span class="tm" data-tz="${esc(t)}">🕐 <b>${clock(t)}</b> · ${diffTxt(t)}</span>`; }
  const hi = tzs.find(t => tzOffset(t) === Math.max(...offs));
  return `<span class="tm" data-tz="${esc(capTz)}">🕐 <b>${clock(capTz)}</b> · ${diffTxt(capTz)}</span><span class="tm2" data-tzr="${esc(tzs.find(t => tzOffset(t) === Math.min(...offs)))}|${esc(hi)}">${BL('de', 'from')} ${clock(tzs.find(t => tzOffset(t) === Math.min(...offs)))} ${BL('à', 'to')} ${clock(hi)} · ${offs.length} ${BL('fuseaux', 'time zones')}</span>`;
}
setInterval(() => document.querySelectorAll('[data-tz] b').forEach(b => { b.textContent = clock(b.parentNode.dataset.tz); }), 15000);

/* ---------- vue de rue (Google Street View intégré, sans clé) ---------- */
const svUrl = (lat, lon, h = 0) => `https://maps.google.com/maps?layer=c&cbll=${(+lat).toFixed(6)},${(+lon).toFixed(6)}&cbp=12,${h},0,0,0&output=svembed&hl=${WL}`;
const svLink = (lat, lon) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${(+lat).toFixed(6)},${(+lon).toFixed(6)}`;
const svAttr = (lat, lon, name) => `data-sv="${(+lat).toFixed(6)},${(+lon).toFixed(6)}" data-svn="${esc(name || '')}"`;
const EYE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function streetView(lat, lon, name) {
  let m = $('#svm'); if (!m) { m = document.createElement('div'); m.id = 'svm'; document.body.appendChild(m); }
  m.innerHTML = `<div class="svh" data-notr><b>${EYE} ${esc(name || BL('Vue de rue', 'Street view'))}</b><button class="svx" aria-label="${BL('Fermer', 'Close')}">×</button></div>
    <iframe src="${esc(svUrl(lat, lon))}" allowfullscreen referrerpolicy="no-referrer-when-downgrade" title="Street View"></iframe>
    <div class="svf" data-notr><span>${BL('Glissez pour regarder autour, touchez les flèches pour avancer. Écran gris : pas de vue de rue à cet endroit.', 'Drag to look around, tap the arrows to move. Grey screen: no street view here.')}</span><a href="${esc(svLink(lat, lon))}" target="_blank" rel="noopener">${BL('Ouvrir dans Google Maps', 'Open in Google Maps')}</a></div>`;
  m.classList.add('on');
  m.querySelector('.svx').onclick = () => { m.classList.remove('on'); setTimeout(() => { if (!m.classList.contains('on')) m.innerHTML = ''; }, 250); };
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-sv]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); const [la, lo] = b.dataset.sv.split(',').map(Number); streetView(la, lo, b.dataset.svn); }, true);

/* ---------- aperçu au survol (ordi) ou au premier toucher (téléphone) ---------- */
const TOUCH = matchMedia('(hover: none)').matches;
let peek = null, peekKey = '', peekT = null;
const SUM = {};
try { Object.assign(SUM, JSON.parse(localStorage.getItem('sum-v1')) || {}); } catch (e) {}
async function wikiSummary(lg, title) {
  const k = lg + ':' + title; if (k in SUM) return SUM[k];
  let r = null;
  try {
    const j = await fetch(`https://${lg}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`).then(x => x.ok ? x.json() : null);
    if (j && j.type !== 'disambiguation') r = { x: (j.extract || '').split(/(?<=[.!?])\s/)[0].slice(0, 170), i: j.thumbnail?.source || '' };
  } catch (e) { return null; }
  SUM[k] = r; const ks = Object.keys(SUM); if (ks.length > 400) delete SUM[ks[0]];
  try { localStorage.setItem('sum-v1', JSON.stringify(SUM)); } catch (e) {}
  return r;
}
// sur ordi : bulle qui suit la souris ; au toucher : carte fixe au-dessus de la barre d'onglets
const peekBox = () => TOUCH ? $('#peekc') : peek?.getElement();
function hidePeek() { clearTimeout(peekT); if (peek) { peek.remove(); peek = null; } const pc = $('#peekc'); if (pc) pc.classList.remove('on'); peekKey = ''; hoverCountry(''); }
function hoverCountry(iso) { if (!ready || !map.getLayer('country-hover')) return; const f = ['==', ['get', 'iso'], iso || '']; map.setFilter('country-hover', f); map.setFilter('country-hover-line', f); }
// au toucher : le premier toucher montre l'aperçu, le second (ou le bouton) ouvre la fiche
function touchPeek(key, show) { if (!TOUCH) { hidePeek(); return false; } if (peekKey === key) { hidePeek(); return false; } show(); return true; }
const fmtPop = n => !n ? '' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', LANG === 'en' ? '.' : ',') + ' M ' + BL('hab.', 'people') : Math.round(n / 1e3) + ' k ' + BL('hab.', 'people');
function costLine(iso) {
  const i = B.idx(iso), lvl = i < .5 ? 1 : i < .85 ? 2 : i < 1.15 ? 3 : 4;
  return `<span class="pk-cost" title="${BL('Niveau de prix', 'Price level')}"><b>${'€'.repeat(lvl)}</b><s>${'€'.repeat(4 - lvl)}</s> ${BL('≈ ', '≈ ')}${B.money(B.perDay(iso))}${BL(' /jour/pers.', ' /day pp')}</span>`;
}
function showPeek(key, lngLat, html, wiki, opts = {}) {
  clearTimeout(peekT);
  peekKey = key;
  if (TOUCH) {
    let pc = $('#peekc'); if (!pc) { pc = document.createElement('div'); pc.id = 'peekc'; document.body.appendChild(pc); }
    pc.innerHTML = `<div class="pk" data-notr>${html}</div><button class="pk-x0" aria-label="${BL('Fermer', 'Close')}">×</button>`;
    pc.querySelector('.pk-x0').onclick = hidePeek;
    pc.querySelector('.pk').onclick = ev => { if (!ev.target.closest('.pk-go')) pc.querySelector('.pk-go')?.click(); };
    requestAnimationFrame(() => pc.classList.add('on'));
  } else {
    if (!peek) peek = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: [18, 18], maxWidth: '280px', className: 'peek', anchor: 'top-left' }).addTo(map);
    peek.setLngLat(lngLat).setHTML(`<div class="pk" data-notr>${html}</div>`);
  }
  const fill = r => {
    if (peekKey !== key) return; const el = peekBox(); if (!el) return;
    const ph = el.querySelector('.pk-ph'), tx = el.querySelector('.pk-x');
    const im = r?.i || imgOf(wiki.lg + ':' + wiki.t);
    if (ph && im) { ph.style.backgroundImage = `linear-gradient(180deg,#0000 45%,#000a),url("${im.replace(/"/g, '%22')}")`; ph.classList.add('on'); }
    if (tx && r?.x) tx.textContent = r.x;
  };
  fill(SUM[wiki.lg + ':' + wiki.t]);
  if (!((wiki.lg + ':' + wiki.t) in SUM)) peekT = setTimeout(() => wikiSummary(wiki.lg, wiki.t).then(r => { if (!r && wiki.alt) return wikiSummary('en', wiki.alt).then(fill); fill(r); }), TOUCH ? 0 : 160);
  if (opts.sv) { const [la, lo] = opts.sv; setTimeout(() => {
    if (peekKey !== key) return; const ph = peekBox()?.querySelector('.pk-ph'); if (!ph || ph.querySelector('iframe')) return;
    ph.insertAdjacentHTML('afterbegin', `<iframe class="pk-sv" src="${esc(svUrl(la, lo))}" title="Street View" tabindex="-1"></iframe>`);
    const f = ph.querySelector('iframe'); f.onload = () => setTimeout(() => ph.classList.add('svon'), 700);
  }, TOUCH ? 0 : 450); }
  const go = peekBox()?.querySelector('.pk-go'); if (go) go.onclick = ev => { ev.stopPropagation(); const f = opts.open; hidePeek(); f && f(); };
}
function peekCity(c) {
  const v = S.cities[c.id], ctry = COUNTRIES?.features.find(k => k.properties.iso === c.iso)?.properties;
  showPeek('c:' + c.id, [c.lon, c.lat], `<div class="pk-ph"><span class="pk-flag">${flag(c.iso)}</span>${TOUCH ? `<button class="pk-full" ${svAttr(c.lat, c.lon, c.name)}>${EYE} ${BL('Vue de rue', 'Street view')}</button>` : `<span class="pk-svl">${EYE} ${BL('Vue de rue', 'Street view')}</span>`}</div>
    <div class="pk-b"><h3>${esc(c.name)}${v ? '<i class="pk-v">✓</i>' : ''}</h3>
    <p class="pk-m">${esc(ctry ? (LANG === 'en' ? ctry.en : ctry.n) : c.country || '')}${c.cap ? ' · ' + BL('capitale', 'capital') : ''}${c.pop ? ' · ' + fmtPop(c.pop) : ''}</p>
    ${c.tz ? `<p class="pk-t">${timeHtml([c.tz])}</p>` : ''}
    <p class="pk-x"></p>${c.iso ? costLine(c.iso) : ''}
    ${v ? `<p class="pk-m">${BL('Visité le ', 'Visited on ')}${esc(fmtDate(v.date || ''))}</p>` : ''}
    ${TOUCH ? `<button class="pk-go">${BL('Explorer', 'Explore')} ${esc(c.name)} →</button>` : `<p class="pk-h">${BL('Cliquez pour explorer', 'Click to explore')}</p>`}</div>`,
    { lg: WL, t: c.name, alt: c.en }, { open: () => openCity(c), sv: [c.lat, c.lon] });
}
function peekCountry(p, lngLat) {
  const list = CITIES.filter(c => c.iso === p.iso), cap = list.find(c => c.cap), v = list.filter(c => S.cities[c.id]).length;
  const name = LANG === 'en' ? p.en : p.n;
  const CONT = { Europe: ['Europe', 'Europe'], Asia: ['Asie', 'Asia'], Africa: ['Afrique', 'Africa'], 'North America': ['Amérique du Nord', 'North America'], 'South America': ['Amérique du Sud', 'South America'], Oceania: ['Océanie', 'Oceania'], Antarctica: ['Antarctique', 'Antarctica'], 'Seven seas (open ocean)': ['Océan', 'Ocean'] }[p.cont];
  hoverCountry(p.iso);
  showPeek('k:' + p.iso, lngLat, `<div class="pk-ph"><span class="pk-flag big">${flag(p.iso)}</span>${cap ? (TOUCH ? `<button class="pk-full" ${svAttr(cap.lat, cap.lon, cap.name)}>${EYE} ${esc(cap.name)}</button>` : `<span class="pk-svl">${EYE} ${esc(cap.name)}</span>`) : ''}</div>
    <div class="pk-b"><h3>${esc(name)}${v ? `<i class="pk-v">${v} ✓</i>` : ''}</h3>
    <p class="pk-m">${CONT ? BL(CONT[0], CONT[1]) : ''}${cap ? ' · ' + BL('capitale ', 'capital ') + esc(cap.name) : ''}${list.length ? ' · ' + list.length + BL(' villes', ' cities') : ''}</p>
    <p class="pk-t">${timeHtml(list.map(c => c.tz), cap?.tz || list[0]?.tz)}</p>
    <p class="pk-x"></p>${costLine(p.iso)}
    ${TOUCH ? `<button class="pk-go">${BL('Voir le pays', 'See the country')} →</button>` : `<p class="pk-h">${BL('Cliquez pour voir les villes et un plan de voyage', 'Click for cities and a trip plan')}</p>`}</div>`,
    { lg: WL, t: name, alt: p.en }, { open: () => openCountry(p, [lngLat.lat, lngLat.lng]), sv: cap ? [cap.lat, cap.lon] : null });
}
if (!TOUCH) {
  let raf = 0, last = null;
  map.on('mousemove', ev => {
    last = ev; if (raf) return; raf = requestAnimationFrame(() => {
      raf = 0; const e = last; if (!ready || mode === 'pick' || replaying) return;
      const z = map.getZoom();
      const fs = map.queryRenderedFeatures(e.point, { layers: ['visited-dot', 'city-dot'] });
      const vf = fs.find(f => f.layer.id === 'visited-dot'), cf = fs.find(f => f.layer.id === 'city-dot' && f.properties.mz <= z + .01);
      if (vf || cf) {
        const c = vf ? CITIES.find(k => k.id === vf.properties.id) || { ...S.cities[vf.properties.id], id: vf.properties.id } : CITIES[cf.properties.i];
        map.getCanvas().style.cursor = 'pointer';
        if (peekKey !== 'c:' + c.id) { hoverCountry(''); peekCity(c); }
        return;
      }
      if (z <= 4) {
        const k = map.queryRenderedFeatures(e.point, { layers: ['country-hit'] })[0];
        if (k) { const p = COUNTRIES.features.find(q => q.properties.iso === k.properties.iso)?.properties || k.properties; map.getCanvas().style.cursor = 'pointer'; if (peekKey !== 'k:' + p.iso) peekCountry(p, e.lngLat); else peek?.setLngLat(e.lngLat); return; }
      }
      map.getCanvas().style.cursor = ''; if (peekKey) hidePeek();
    });
  });
  map.getCanvas().addEventListener('mouseleave', () => hidePeek());
  map.on('movestart', e => { if (e.originalEvent && peekKey.startsWith('c:')) hidePeek(); });
}
function showPopup(lat, lon, html) { if (popup) popup.remove(); popup = new maplibregl.Popup({ offset: 18, maxWidth: '260px', className: 'pop', closeButton: true }).setLngLat([lon, lat]).setHTML(html).addTo(map); }

/* ---------- feuille ---------- */
const sheet = $('#sheet');
let sheetCtx = null;
function openSheet(title, sub, html, size = 'half') {
  hidePeek();
  $('#st').textContent = title; $('#ss').textContent = sub || '';
  $('#sb').innerHTML = html; $('#sb').scrollTop = 0;
  sheet.className = 'sheet on ' + size;
}
function closeSheet() { sheet.className = 'sheet'; sheetCtx = null; clearPois(); setTab('map'); }
$('#close').onclick = closeSheet;
{
  let y0 = null;
  const g = $('#grab');
  g.addEventListener('pointerdown', e => { y0 = e.clientY; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointerup', e => {
    if (y0 == null) return; const dy = e.clientY - y0; y0 = null;
    const full = sheet.classList.contains('full');
    if (dy > 50) { full ? sheet.classList.replace('full', 'half') : closeSheet(); }
    else if (dy < -50 || Math.abs(dy) < 6) { if (dy < -50 || !full) sheet.classList.replace('half', 'full'); else sheet.classList.replace('full', 'half'); }
  });
}

/* ---------- Overpass (données OpenStreetMap en direct) ---------- */
// Les serveurs publics sont souvent saturés : on les interroge tous en même temps et on garde la première réponse valide.
const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const inflight = {}; let queue = Promise.resolve();
async function overpass(q) {
  const ck = 'op:' + q;
  try { const c = JSON.parse(localStorage.getItem(ck)); if (c && Date.now() - c.t < 7 * 864e5) return c.d; } catch (e) {}
  if (inflight[q]) return inflight[q];
  let ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 90000);
  const one = async (url, i) => {
    if (i > 1) await new Promise(r => setTimeout(r, 1500)); // serveurs de secours un peu après
    const r = await fetch(url + '?data=' + encodeURIComponent(q), { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = JSON.parse(await r.text());
    if (!j.elements) throw new Error('vide');
    return j;
  };
  const attempt = async () => { let last; for (const wait of [0, 2500, 6000, 12000]) { if (wait) await new Promise(r => setTimeout(r, wait)); try { return await Promise.any(OVERPASS.map(one)); } catch (e) { last = e; } } throw last; };
  const run = queue.then(attempt); queue = run.catch(() => {});
  inflight[q] = run.then(j => {
    ctl.abort(); clearTimeout(tm);
    const d = j.elements.map(e => ({ id: e.type[0] + e.id, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, t: e.tags || {} })).filter(e => e.lat != null);
    try { localStorage.setItem(ck, JSON.stringify({ t: Date.now(), d })); } catch (e) { pruneCache(); }
    return d;
  }).finally(() => { clearTimeout(tm); delete inflight[q]; });
  return inflight[q];
}
function pruneCache() { try { Object.keys(localStorage).filter(k => k.startsWith('op:')).forEach(k => localStorage.removeItem(k)); } catch (e) {} }

/* ---------- photos Wikipédia ---------- */
const IMG = {};
try { Object.assign(IMG, JSON.parse(localStorage.getItem('img-v1')) || {}); } catch (e) {}
async function wikiImages(keys, size = 480) { // keys : ["fr:Tour Eiffel", ...]
  const todo = [...new Set(keys.filter(k => k && !(k in IMG)))]; let got = 0;
  const byLang = {};
  todo.forEach(k => { const i = k.indexOf(':'); if (i < 1) return; (byLang[k.slice(0, i)] ||= []).push(k.slice(i + 1)); });
  await Promise.all(Object.entries(byLang).flatMap(([lg, titles]) => {
    const parts = []; for (let i = 0; i < titles.length; i += 40) parts.push(titles.slice(i, i + 40));
    return parts.map(async part => {
      try {
        const j = await fetch(`https://${encodeURIComponent(lg)}.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=${size}&titles=` + encodeURIComponent(part.join('|'))).then(r => r.json());
        const map = {}; (j.query?.normalized || []).concat(j.query?.redirects || []).forEach(n => { map[n.to] = (map[n.to] || []).concat(n.from, ...(map[n.from] || [])); });
        Object.values(j.query?.pages || {}).forEach(p => { const url = p.thumbnail?.source || ''; if (url) got++; [p.title, ...(map[p.title] || [])].forEach(t => { IMG[lg + ':' + t] = url; }); });
        part.forEach(t => { if (!((lg + ':' + t) in IMG)) IMG[lg + ':' + t] = ''; });
      } catch (e) {}
    });
  }));
  try { localStorage.setItem('img-v1', JSON.stringify(IMG)); } catch (e) {}
  return got;
}
const imgOf = k => (k && IMG[k] && /^https:\/\/(upload|thumb)\.wikimedia\.org\/|^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(IMG[k])) ? IMG[k] : '';
const flag = iso => iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map(c => 127397 + c.charCodeAt(0))) + ' ' : '';

const pname = t => t['name:fr'] || t.name;
const TYPES = { attraction: 'Attraction', museum: 'Musée', viewpoint: 'Point de vue', gallery: 'Galerie', zoo: 'Zoo', theme_park: 'Parc', monument: 'Monument', castle: 'Château', memorial: 'Mémorial', ruins: 'Ruines', archaeological_site: 'Site archéologique', palace: 'Palais', fort: 'Fort', city_gate: 'Porte', church: 'Église', monastery: 'Monastère', cathedral: 'Cathédrale', place_of_worship: 'Lieu de culte', park: 'Parc', garden: 'Jardin', tower: 'Tour', lighthouse: 'Phare', bridge: 'Pont', beach: 'Plage', peak: 'Sommet', cave_entrance: 'Grotte', aquarium: 'Aquarium', manor: 'Manoir', building: 'Édifice' };
function monType(t) { return TYPES[t.historic] || TYPES[t.tourism] || TYPES[t.building] || TYPES[t.amenity] || TYPES[t.leisure] || TYPES[t.man_made] || TYPES[t.natural] || (t.bridge ? 'Pont' : 'Lieu'); }
function monScore(t) { let s = 0; if (t.wikipedia) s += 2; if (t.wikidata) s += 1; if (t.tourism === 'attraction') s += 2; if (t.tourism === 'museum') s += 1.5; if (t.heritage) s += 2; if (/castle|palace|cathedral|archaeological/.test(t.historic + t.building)) s += 1; if (t.tourism === 'viewpoint') s += .5; if (t['name:fr']) s += .5; return s; }
// Lieux à voir : articles Wikipédia géolocalisés autour du point, classés par popularité (vues du mois)
const NOTSIGHT = /station|métro|metro|gare |arrêt|rue |avenue|boulevard|quartier|arrondissement|commune|ville |district|école|lycée|collège|université|hôpital|clinique|entreprise|société|immeuble de bureaux|ambassade|banque|hôtel |restaurant|magasin|supermarché|cinéma|ministère|tribunal|siège|piscine|stade|terrain|cimetière militaire|street|neighbourhood|school|university|hospital|company|subway|railway station|road|ward|suburb|embassy|office building|bus /i;
async function wikiNear(lg, lat, lon, r) {
  const api = `https://${lg}.wikipedia.org/w/api.php?format=json&origin=*&action=query`;
  const g = await fetch(`${api}&list=geosearch&gscoord=${lat}|${lon}&gsradius=${Math.min(10000, r)}&gslimit=200&gsnamespace=0`).then(r => r.json());
  const pts = g.query?.geosearch || [];
  const ids = pts.map(p => p.pageid), info = {};
  const parts = []; for (let i = 0; i < ids.length; i += 50) parts.push(ids.slice(i, i + 50));
  await Promise.all(parts.map(async part => {
    const j = await fetch(`${api}&prop=pageimages|description|pageviews&piprop=thumbnail&pithumbsize=480&pvipdays=30&pageids=${part.join('|')}`).then(r => r.json());
    Object.values(j.query?.pages || {}).forEach(p => { info[p.pageid] = p; });
  }));
  return pts.map(p => { const i = info[p.pageid] || {}; const views = Object.values(i.pageviews || {}).reduce((a, b) => a + (b || 0), 0); const desc = i.description || '';
    const wk = lg + ':' + p.title; if (i.thumbnail?.source) IMG[wk] = i.thumbnail.source;
    return { id: 'wp:' + lg + p.pageid, name: p.title, type: desc ? desc[0].toUpperCase() + desc.slice(1) : 'Lieu', lat: p.lat, lon: p.lon, wiki: wk, views, score: Math.log10(views + 10) + (i.thumbnail ? .6 : 0), desc };
  }).filter(m => !NOTSIGHT.test(m.desc + ' ' + m.name) && !/^(Liste|List of)/.test(m.name));
}
// Source principale : Wikidata (classement par notoriété = nombre de langues où le lieu a un article)
const SIGHT = /museum|church|basilica|cathedral|chapel|mosque|shrine|abbey|palace|castle|fortress|citadel|fountain|square|bridge|tower|archaeological|ruins|park|garden|hill|stadium|amphitheat|arch\b|obelisk|theatre|theater|opera|mausoleum|memorial|statue|sculpture|building|skyscraper|tourist attraction|aquarium|beach|viewpoint|gate|market|bazaar|baths|catacomb|cemetery|lighthouse|island|lake|mountain|waterfall|cave|historic district|old town|art gallery|cultural property|world heritage|place of worship|tomb|pyramid|wall|canal|monument|musée|église|basilique|cathédrale|chapelle|temple|mosquée|synagogue|sanctuaire|monastère|abbaye|couvent|palais|château|forteresse|fort\b|citadelle|fontaine|place|pont|tour|site archéologique|ruine|parc|jardin|colline|stade|amphithéâtre|arc |arc de|colonne|obélisque|théâtre|opéra|mausolée|mémorial|statue|sculpture|bâtiment|édifice|gratte-ciel|attraction|zoo|aquarium|plage|belvédère|point de vue|porte de ville|porte|marché|bazar|villa|forum|thermes|cirque|catacombe|cimetière|phare|île|lac|montagne|sommet|cascade|grotte|quartier historique|centre historique|rue commerçante|promenade|galerie d'art|bien culturel|patrimoine mondial|lieu de culte|tombe|pyramide|mur|rempart|canal|port|tour d'observation|mirador|jardin botanique|domaine|manoir|hôtel particulier/i;
const NOSIGHT = /historical country|^country|sovereign state|city-state|^city|big city|capital city|municipality|^province|^region|^treaty|^war|^battle|organization|university|^school|metro|railway station|^station|transport network|business|enterprise|sports club|football club|diocese|parish|religious order|fresco|painting|^fire|historical period|hospital|embassy|^airport|^road|^street|^avenue|État historique|pays|commune|capitale|ville|municipalité|province|région|traité|guerre|bataille|événement|organisation|université|école|lycée|métro|gare|station|ligne de|réseau|entreprise|club|équipe|diocèse|archidiocèse|paroisse|ordre religieux|fresque|peinture|tableau|incendie|période|subdivision|circonscription|arrondissement|district|hôpital|ambassade|aéroport|autoroute|route|rue$|avenue|boulevard/i;
async function wikidataNear(lat, lon, r) {
  const sp = q => fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q)).then(x => { if (!x.ok) throw new Error('HTTP ' + x.status); return x.json(); });
  const a = await sp(`SELECT ?item ?sl ?loc WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "${(r / 1000).toFixed(1)}" . } ?item wikibase:sitelinks ?sl . FILTER(?sl > 2) } ORDER BY DESC(?sl) LIMIT 400`);
  const rows = a.results.bindings; if (!rows.length) return [];
  const ids = [...new Set(rows.map(b => 'wd:' + b.item.value.split('/').pop()))];
  const det = {};
  for (let i = 0; i < ids.length; i += 200) {
    const b = await sp(`SELECT ?item (SAMPLE(?l) AS ?label) (SAMPLE(?le) AS ?labelEn) (SAMPLE(?d) AS ?desc) (SAMPLE(?img) AS ?pic) (SAMPLE(?ft) AS ?fr) (SAMPLE(?et) AS ?en) (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?types) WHERE { VALUES ?item { ${ids.slice(i, i + 200).join(' ')} } OPTIONAL { ?item rdfs:label ?l FILTER(lang(?l)="${WL}") } OPTIONAL { ?item rdfs:label ?le FILTER(lang(?le)="en") } OPTIONAL { ?item schema:description ?d FILTER(lang(?d)="${WL}") } OPTIONAL { ?item wdt:P18 ?img } OPTIONAL { ?s schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?ft } OPTIONAL { ?s2 schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?et } OPTIONAL { ?item wdt:P31 ?ty . ?ty rdfs:label ?tl FILTER(lang(?tl)="${WL}") } } GROUP BY ?item`);
    b.results.bindings.forEach(x => { det[x.item.value] = x; });
  }
  const seen = new Set();
  return rows.map(x => {
    if (seen.has(x.item.value)) return null; seen.add(x.item.value);
    const d = det[x.item.value] || {}, types = d.types?.value || '', name = d.label?.value || d.labelEn?.value;
    if (!name || !SIGHT.test(types + ' ' + (d.desc?.value || '')) || NOSIGHT.test(types.split('|')[0] || '') || /jeux olympiques|championnat|coupe du monde|épreuve|compétition|saison|édition/i.test(name + ' ' + types)) return null;
    const m = (x.loc.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/) || []); if (!m[1]) return null;
    const wk = WL === 'en' ? (d.en ? 'en:' + d.en.value : d.fr ? 'fr:' + d.fr.value : null) : (d.fr ? 'fr:' + d.fr.value : d.en ? 'en:' + d.en.value : null);
    if (wk && d.pic) IMG[wk] = d.pic.value.replace(/^http:/, 'https:') + '?width=480';
    const ty = (types.split('|').find(t => SIGHT.test(t)) || types.split('|')[0] || 'Lieu');
    return { id: 'wd:' + x.item.value.split('/').pop(), name: name[0].toUpperCase() + name.slice(1), type: ty[0].toUpperCase() + ty.slice(1), lat: +m[2], lon: +m[1], wiki: wk, score: +x.sl.value, desc: d.desc?.value || '' };
  }).filter(Boolean);
}
async function fetchMonuments(lat, lon, r) {
  try { const w = await wikidataNear(lat, lon, r); if (w.length >= 5) { try { localStorage.setItem('img-v1', JSON.stringify(IMG)); } catch (e) {} return w; } } catch (e) {}
  let d = await wikiNear(WL, lat, lon, r).catch(() => []);
  if (d.length < 25) { const en = await wikiNear('en', lat, lon, r).catch(() => []); d = d.concat(en.filter(m => !d.some(k => km(k.lat, k.lon, m.lat, m.lon) < .08))); }
  try { localStorage.setItem('img-v1', JSON.stringify(IMG)); } catch (e) {}
  if (!d.length) throw new Error('vide');
  const seen = new Set();
  return d.sort((x, y) => y.score - x.score).filter(m => { const k = norm(m.name); if (!k || seen.has(k)) return false; seen.add(k); return true; });
}
const CUIS = { italian:'Italien',pizza:'Pizza',french:'Français',burger:'Burgers',japanese:'Japonais',sushi:'Sushi',ramen:'Ramen',chinese:'Chinois',indian:'Indien',mexican:'Mexicain',thai:'Thaï',vietnamese:'Vietnamien',kebab:'Kebab',lebanese:'Libanais',greek:'Grec',spanish:'Espagnol',tapas:'Tapas',korean:'Coréen',american:'Américain',seafood:'Fruits de mer',fish:'Poisson',vegetarian:'Végétarien',vegan:'Vegan',coffee_shop:'Café',sandwich:'Sandwichs',regional:'Cuisine locale',asian:'Asiatique',turkish:'Turc',moroccan:'Marocain',african:'Africain',portuguese:'Portugais',steak_house:'Grill',bbq:'Barbecue',chicken:'Poulet',crepe:'Crêpes',bakery:'Boulangerie',ice_cream:'Glaces',breakfast:'Petit-déjeuner',brunch:'Brunch',international:'International',mediterranean:'Méditerranéen',middle_eastern:'Moyen-Orient',german:'Allemand',british:'Britannique',peruvian:'Péruvien',brazilian:'Brésilien',argentinian:'Argentin',ethiopian:'Éthiopien',falafel:'Falafel',noodle:'Nouilles',dumpling:'Raviolis',tea:'Thé',cake:'Pâtisserie',donut:'Donuts',fine_dining:'Gastronomique',georgian:'Géorgien',russian:'Russe',polish:'Polonais',austrian:'Autrichien',czech:'Tchèque',hungarian:'Hongrois',italian_pizza:'Pizza',hawaiian:'Hawaïen',poke:'Poké',bagel:'Bagels',hot_dog:'Hot-dogs',fish_and_chips:'Fish & chips',syrian:'Syrien',persian:'Persan',israeli:'Israélien',taiwanese:'Taïwanais',indonesian:'Indonésien',malaysian:'Malaisien',filipino:'Philippin',caribbean:'Caribéen',cuban:'Cubain',tex_mex:'Tex-Mex',creole:'Créole' };
const KIND = { restaurant: 'Restaurant', fast_food: 'Street food', cafe: 'Café', bar: 'Bar', pub: 'Pub', food_court: 'Food court', ice_cream: 'Glacier', biergarten: 'Biergarten' };
function estBudget(t) { if (/fine_dining/.test(t.cuisine || '') || t.michelin || t.stars) return 3; if (/^(fast_food|cafe|food_court|ice_cream)$/.test(t.amenity)) return 1; return 2; }
async function fetchRestos(lat, lon, r) {
  const q = `[out:json][timeout:25];nwr["amenity"~"^(restaurant|fast_food|cafe|bar|pub|food_court|ice_cream|biergarten)$"]["name"](around:${r},${lat},${lon});out center tags 2000;`;
  const d = await overpass(q);
  return d.map(e => {
    const cu = (e.t.cuisine || '').split(';').map(s => s.trim().toLowerCase()).filter(Boolean);
    return { id: e.id, name: pname(e.t), kind: e.t.amenity, cuisines: cu, est: estBudget(e.t), lat: e.lat, lon: e.lon, web: e.t.website || e.t['contact:website'], hours: e.t.opening_hours, veg: e.t['diet:vegetarian'] === 'yes' || e.t['diet:vegan'] === 'yes' };
  });
}
const HKIND = { hotel: 'Hôtel', hostel: 'Auberge de jeunesse', guest_house: "Chambre d'hôtes", motel: 'Motel', apartment: 'Appartement', camp_site: 'Camping', chalet: 'Chalet', alpine_hut: 'Refuge' };
function hotelBudget(t) { const st = parseFloat(t.stars); if (/^(hostel|camp_site|alpine_hut)$/.test(t.tourism)) return 1; if (st >= 4) return 3; if (st && st <= 2) return 1; return 2; }
async function fetchHotels(lat, lon, r) {
  const q = `[out:json][timeout:30];nwr["tourism"~"^(hotel|hostel|guest_house|motel|apartment|camp_site|chalet|alpine_hut)$"]["name"](around:${r},${lat},${lon});out center tags 1500;`;
  const d = await overpass(q);
  return d.map(e => ({ id: e.id, name: pname(e.t), kind: e.t.tourism, stars: parseFloat(e.t.stars) || 0, cuisines: [], est: hotelBudget(e.t), lat: e.lat, lon: e.lon, web: e.t.website || e.t['contact:website'], wiki: e.t.wikipedia }));
}
const budgetOf = r => S.budget[r.id] || r.est;

/* ---------- fiche ville ---------- */
function curatedNear(lat, lon) {
  let best = null, bd = 30;
  for (const c of window.CURATED) { const d = km(lat, lon, c[1], c[2]); if (d < bd) { bd = d; best = c; } }
  return best;
}
function cityRadius(c) { return c.pop >= 5e6 ? 10000 : c.pop >= 1e6 ? 7000 : c.pop ? 5000 : 3000; }
function openCountry(p, ll) {
  const list = CITIES.filter(c => c.iso === p.iso).slice(0, 40);
  sheetCtx = { kind: 'country' };
  const v = list.filter(c => S.cities[c.id]).length;
  openSheet(p.n, `${list.length} ville${list.length > 1 ? 's' : ''} principales · ${v} visitée${v > 1 ? 's' : ''}`,
    list.length ? `<ul class="list">${list.map((c, i) => `<li class="item" data-c="${i}"><div class="ic${c.cap ? ' star' : ''}">${c.cap ? 'Cap' : esc(c.name[0])}</div><div><h3>${esc(c.name)}</h3><p>${c.pop ? (c.pop / 1e6 >= 1 ? (c.pop / 1e6).toFixed(1).replace('.', ',') + ' M hab.' : Math.round(c.pop / 1e3) + ' k hab.') : ''}</p></div><div class="meta">${S.cities[c.id] ? '<span class="tick on">✓</span>' : ''}</div></li>`).join('')}</ul>` : '<p class="empty">Aucune grande ville dans la base. Utilisez la recherche.</p>');
  $('#sb').insertAdjacentHTML('afterbegin', `<button class="btn pri" id="cplan" style="width:100%;justify-content:center;margin-bottom:6px">Proposer un voyage dans ce pays</button>`);
  { const all = CITIES.filter(c => c.iso === p.iso), cap = all.find(c => c.cap); $('#sb').insertAdjacentHTML('afterbegin', `<p class="ctm" data-notr>${timeHtml(all.map(c => c.tz), cap?.tz || all[0]?.tz)}${cap ? `<small>${BL('heure de ', 'time in ')}${esc(cap.name)}</small>` : ''}</p>`); }
  $('#cplan').onclick = () => countryPlan(p);
  $('#sb').querySelectorAll('[data-c]').forEach(li => li.onclick = () => openCity(list[+li.dataset.c]));
  { const f = COUNTRIES.features.find(k => k.properties.iso === p.iso); if (f) fitBox(bboxOf(f), 5.5); else if (ll) fly(ll[0], ll[1], 4); }
}
function openPoint(lat, lon) {
  openCity({ id: 'pt|' + lat.toFixed(4) + ',' + lon.toFixed(4), name: 'Point choisi', country: lat.toFixed(4) + ', ' + lon.toFixed(4), lat, lon, pop: 0, point: true });
}
const ICO = {
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>',
  fork: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v6M3 3v6a4 4 0 0 0 4 4M17 21V3c2.5 1 4 3.5 4 7v3h-4"/></svg>',
  cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/></svg>',
  burger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 11a8 6 0 0 1 16 0zM3 14h18M5 17h14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3"/></svg>',
  glass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4h14l-7 8zM12 12v8M8 20h8"/></svg>',
  bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/></svg>',
  tent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 20 12 4l9 16zM12 20v-6"/></svg>',
  plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 13.5 3 11l1.5-1.5 7 1L16 6c1-1 3-1.5 3.5-1s0 2.5-1 3.5l-4.5 4.5 1 7L13.5 21l-2.5-7.5L8 16v3l-1.5 1.5-1-3.5-3.5-1L3.5 14.5h3z"/></svg>',
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="14" r=".6"/><circle cx="15" cy="14" r=".6"/></svg>',
  bus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M7 21v-3M17 21v-3"/></svg>',
  route: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h8"/></svg>',
  car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 17H3v-5l2-5h14l2 5v5h-2M5 12h14"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  wand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20 16 8M14 4v2M20 10h-2M18.5 5.5l-1.4 1.4M10 4.5 10.5 6M19.5 14 18 13.5"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
};
const kindIcon = k => k === 'cafe' || k === 'ice_cream' ? ICO.cup : k === 'fast_food' || k === 'food_court' ? ICO.burger : /bar|pub|biergarten/.test(k) ? ICO.glass : /camp|alpine/.test(k) ? ICO.tent : HKIND[k] ? ICO.bed : ICO.fork;
const kindCls = k => k === 'cafe' || k === 'ice_cream' ? 'k-cafe' : k === 'fast_food' || k === 'food_court' ? 'k-fast' : /bar|pub|biergarten/.test(k) ? 'k-bar' : HKIND[k] ? (k === 'hotel' ? 'k-hot' : 'k-hos') : 'k-rest';

// Configuration des listes « Manger » et « Dormir »
const LISTS = {
  res: { fetch: fetchRestos, radii: [[300, '300 m'], [500, '500 m'], [1000, '1 km'], [1500, '1,5 km'], [2000, '2 km'], [3000, '3 km']], def: 1500, word: 'adresse',
    types: r => r.cuisines.length ? r.cuisines : [], typeName: k => CUIS[k] || k.replace(/_/g, ' '), typeLabel: 'Cuisine', kinds: KIND,
    budgets: [[1, '€ Petit budget'], [2, '€€ Moyen'], [3, '€€€ Chic']], sub: r => restoSub(r), wait: 'Recherche des restaurants, cafés et bars…' },
  hot: { fetch: fetchHotels, radii: [[500, '500 m'], [1000, '1 km'], [2000, '2 km'], [3000, '3 km'], [5000, '5 km'], [10000, '10 km']], def: 3000, word: 'hébergement',
    types: r => [r.kind], typeName: k => HKIND[k] || k, typeLabel: 'Type', kinds: HKIND,
    budgets: [[1, '€ Économique'], [2, '€€ Confort'], [3, '€€€ Luxe']], sub: r => (HKIND[r.kind] || 'Hébergement') + (r.stars ? ' · ' + '★'.repeat(Math.min(5, Math.round(r.stars))) : ''), wait: 'Recherche des hôtels, auberges et chambres d\'hôtes…' }
};
function newList(k, c) { return { items: null, state: '', fetchedR: 0, fetchedRef: null, radius: LISTS[k].def, type: '', budgets: new Set(), sort: 'dist' }; }

function openCity(c, tab = 'mon') {
  sheetCtx = { kind: 'city', c, tab, mons: null, ref: { lat: c.lat, lon: c.lon, label: 'du centre' }, L: { res: newList('res'), hot: newList('hot') }, go: null };
  spinning = false; setTimeout(() => fly(c.lat, c.lon, c.point ? Math.max(map.getZoom(), 14) : 12.5, 2.4), 30);
  setTab('map', true);
  renderCity();
  loadMons(); loadList('res');
  if (!c.point) { const k = WL + ':' + c.name; wikiImages([k], 900).then(() => { if (sheetCtx?.c === c) { const h = $('#hero'); if (h && imgOf(k)) { h.style.backgroundImage = `url("${imgOf(k)}")`; h.classList.add('photo'); } } }); }
}
const inR = (x, l) => (l.items || []).filter(r => km(x.ref.lat, x.ref.lon, r.lat, r.lon) * 1000 <= l.radius).length;
function renderCity() {
  const x = sheetCtx, c = x.c, v = S.cities[c.id], hk = WL + ':' + c.name;
  openSheet(flag(c.iso) + c.name, c.country || '', `
    ${c.point ? '' : `<div class="hero${imgOf(hk) ? ' photo' : ''}" id="hero" style="${imgOf(hk) ? `background-image:url(&quot;${esc(imgOf(hk))}&quot;)` : ''}">${v ? `<span class="stampmark">Visité · ${fmtDate(v.date)}</span>` : ''}${c.tz ? `<span class="herotm" data-notr>${timeHtml([c.tz])}</span>` : ''}<button class="svbtn" ${svAttr(c.lat, c.lon, c.name)}>${EYE}<span>Vue de rue</span></button></div>`}
    <div class="acts">
      ${c.point ? '' : `<button class="act ${v ? 'on' : ''}" id="visit">${ICO.check}<span>${v ? 'Visité' : 'J\'y suis allé'}</span></button>`}
      <button class="act" id="addtrip">${ICO.plus}<span>Au voyage</span></button>
      <button class="act" id="auto">${ICO.wand}<span>Programme</span></button>
    </div>
    <div class="seg" role="tablist">
      <button data-s="mon" aria-selected="${x.tab === 'mon'}">À voir<b></b></button>
      <button data-s="res" aria-selected="${x.tab === 'res'}">Manger<b></b></button>
      <button data-s="hot" aria-selected="${x.tab === 'hot'}">Dormir<b></b></button>
      <button data-s="go" aria-selected="${x.tab === 'go'}">Y aller</button>
    </div>
    <div id="pane"></div>`, sheet.classList.contains('full') ? 'full' : 'half');
  if (!c.point) $('#visit').onclick = () => { toggleCity(c); renderCity(); };
  $('#addtrip').onclick = () => pickTrip(t => { addStop(t, c); });
  $('#auto').onclick = () => autoPlan(c);
  $('#sb').querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    x.tab = b.dataset.s; $('#sb').querySelectorAll('[data-s]').forEach(k => k.setAttribute('aria-selected', k === b));
    if (sheet.classList.contains('half')) sheet.classList.replace('half', 'full'); requestAnimationFrame(() => { const sg = $('#sb .seg'); if (sg) $('#sb').scrollTop = sg.offsetTop - 2; });
    if (LISTS[x.tab] && !x.L[x.tab].items && x.L[x.tab].state !== 'loading') loadList(x.tab); else if (x.tab === 'go' && !x.go) loadGo(); else renderPane();
  });
  renderPane();
}
function updateCounts() {
  const x = sheetCtx; if (!x || x.kind !== 'city') return;
  const b = $('#sb').querySelectorAll('[data-s] b'); if (b.length < 3) return;
  b[0].textContent = x.mons && x.monState !== 'loading' ? x.mons.length : '';
  b[1].textContent = x.L.res.items ? inR(x, x.L.res) : '';
  b[2].textContent = x.L.hot.items ? inR(x, x.L.hot) : '';
}
function renderPane() { if (!$('#pane')) return; const t = sheetCtx.tab; t === 'mon' ? renderMons() : t === 'go' ? renderGo() : renderList(t); updateCounts(); }
async function loadMons() {
  const x = sheetCtx;
  const cur = curatedNear(x.c.lat, x.c.lon);
  const curL = cur ? cur[3].map((m, i) => ({ id: 'cur:' + cur[0] + i, name: m[0], type: m[3], lat: m[1], lon: m[2], star: true, wiki: 'fr:' + m[0] })) : [];
  x.mons = curL; x.monState = 'loading'; if (x.tab === 'mon') renderPane();
  if (curL.length) wikiImages(curL.map(m => m.wiki)).then(() => { if (sheetCtx === x && x.tab === 'mon') renderPane(); });
  try {
    const d = await fetchMonuments(x.c.lat, x.c.lon, x.c.point ? 2500 : cityRadius(x.c));
    if (sheetCtx !== x) return;
    const extra = d.filter(m => !curL.some(k => km(k.lat, k.lon, m.lat, m.lon) < .15 || norm(k.name) === norm(m.name))).slice(0, 120);
    x.mons = curL.concat(extra); x.monState = 'ok';
    wikiImages(x.mons.slice(0, 60).map(m => m.wiki)).then(() => { if (sheetCtx === x && x.tab === 'mon') renderPane(); });
  } catch (e) { if (sheetCtx !== x) return; x.monState = 'err'; }
  if (x.tab === 'mon') renderPane(); else updateCounts();
}
function placeTick(p) { const on = !!S.places[p.id]; return `<button class="tick${on ? ' on' : ''}" data-v="${esc(p.id)}" aria-label="${on ? 'Visité' : 'Marquer visité'}">${ICO.check}</button>`; }
const addBtn = p => `<button class="tick" data-add="${esc(p.id)}" aria-label="Ajouter au voyage">${ICO.plus}</button>`;
function bindItems(list, kind) {
  const pane = $('#pane');
  pane.querySelectorAll('[data-v]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const p = list.find(q => q.id === b.dataset.v); togglePlace(p, kind); b.classList.toggle('on', !!S.places[p.id]); });
  pane.querySelectorAll('[data-add]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const p = list.find(q => q.id === b.dataset.add); pickTrip(t => addPlaceToTrip(t, sheetCtx.c, p, kind)); });
  pane.querySelectorAll('[data-i]').forEach(li => li.onclick = () => { const p = list.find(q => q.id === li.dataset.i); focusPoi(p, kind); });
}
const bookingUrl = (p, city) => 'https://www.booking.com/searchresults.fr.html?ss=' + encodeURIComponent(p.name + (city ? ', ' + city : ''));
function focusPoi(p, kind) {
  fly(p.lat, p.lon, 16.5, 1.2);
  const im = imgOf(p.wiki);
  const links = [];
  if (p.wiki) { const i = p.wiki.indexOf(':'); links.push(`<a href="https://${encodeURIComponent(p.wiki.slice(0, i))}.wikipedia.org/wiki/${encodeURIComponent(p.wiki.slice(i + 1))}" target="_blank" rel="noopener">Wikipédia</a>`); }
  if (p.web && /^https?:\/\//.test(p.web)) links.push(`<a href="${esc(p.web)}" target="_blank" rel="noopener">Site web</a>`);
  if (kind === 'hot') links.push(`<a href="${esc(bookingUrl(p, sheetCtx?.c?.name))}" target="_blank" rel="noopener">Prix sur Booking</a>`);
  links.push(`<a href="${esc(svLink(p.lat, p.lon))}" ${svAttr(p.lat, p.lon, p.name)}>Vue de rue</a>`);
  links.push(`<a href="https://maps.apple.com/?daddr=${p.lat},${p.lon}" target="_blank" rel="noopener">Y aller</a>`);
  const sub = kind === 'mon' ? p.type : LISTS[kind] ? LISTS[kind].sub(p) : p.type;
  showPopup(p.lat, p.lon, 
    (im ? `<div class="popimg" style="background-image:url(&quot;${esc(im)}&quot;)"></div>` : '') +
    `<b>${esc(p.name)}</b><br><span>${esc(sub)}</span>${p.hours ? '<br><small>' + esc(p.hours) + '</small>' : ''}<div class="poplinks">${links.join('')}</div>`);
  if (sheet.classList.contains('full')) sheet.classList.replace('full', 'half');
}
function drawPois(list, kind) {
  clearPois();
  list.forEach(p => {
    const v = S.places[p.id];
    addPoi(p, `<div class="mk ${kind === 'mon' ? 'k-mon' : kindCls(p.kind)}${v ? ' v' : ''}">${kind === 'mon' ? ICO.star : kindIcon(p.kind)}</div>`, () => focusPoi(p, kind));
  });
  if (sheetCtx?.ref && LISTS[kind]) setData('refc', fc([circlePoly(sheetCtx.ref.lat, sheetCtx.ref.lon, sheetCtx.L[kind].radius)]));
}
const skel = (n, msg) => `<p class="note wait">${msg}</p>` + Array.from({ length: n }, () => '<div class="skel"><i></i><div><b></b><b></b></div></div>').join('');
const errMsg = '<p class="note">Les serveurs OpenStreetMap ne répondent pas pour l\'instant. <button class="linkbtn" id="retry">Réessayer</button></p>';
function renderMons() {
  const x = sheetCtx, list = x.mons || [];
  const top = list.slice(0, 10), rest = list.slice(10);
  const st = x.monState === 'loading' ? skel(list.length ? 2 : 4, 'Recherche des lieux à visiter…') : x.monState === 'err' ? errMsg : '';
  const card = m => { const im = imgOf(m.wiki); return `<article class="pc" data-i="${esc(m.id)}"><div class="pci${im ? '' : ' none'}" ${im ? `style="background-image:url(&quot;${esc(im)}&quot;)"` : ''}>${im ? '' : ICO.star}${m.star ? '<span class="badge">Incontournable</span>' : ''}</div><div class="pcb"><h3>${esc(m.name)}</h3><p>${esc(m.type)} · ${fmtD(km(x.c.lat, x.c.lon, m.lat, m.lon))}</p><div class="row">${addBtn(m)}${placeTick(m)}</div></div></article>`; };
  $('#pane').innerHTML = (top.length ? `<div class="rail">${top.map(card).join('')}</div>` : '') +
    (rest.length ? `<h4>${rest.length} autres lieux à voir</h4><ul class="list">${rest.map(m => { const im = imgOf(m.wiki); return `<li class="item" data-i="${esc(m.id)}"><div class="th${im ? '' : ' none'}" ${im ? `style="background-image:url(&quot;${esc(im)}&quot;)"` : ''}>${im ? '' : ICO.star}</div><div><h3>${esc(m.name)}</h3><p>${esc(m.type)} · ${fmtD(km(x.c.lat, x.c.lon, m.lat, m.lon))}</p></div><div class="meta row">${addBtn(m)}${placeTick(m)}</div></li>`; }).join('')}</ul>` : '') +
    (x.monState === 'ok' && !list.length ? '<p class="empty">Aucun lieu référencé ici.</p>' : '') + st;
  if ($('#retry')) $('#retry').onclick = loadMons;
  bindItems(list, 'mon');
  drawPois(list, 'mon');
}
function restoSub(r) { return [...(r.cuisines || []).slice(0, 2).map(k => CUIS[k] || k.replace(/_/g, ' ')), KIND[r.kind] || 'Restaurant'].filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(' · '); }
async function loadList(k) {
  const x = sheetCtx, l = x.L[k], need = Math.max(l.radius, LISTS[k].def);
  if (l.items && l.fetchedR >= need && l.fetchedRef === x.ref) { if (x.tab === k) renderPane(); return; }
  l.state = 'loading'; if (x.tab === k) renderPane();
  try {
    const d = await LISTS[k].fetch(x.ref.lat, x.ref.lon, need);
    if (sheetCtx !== x) return;
    const seen = []; l.items = d.filter(r => { const n = norm(r.name); if (seen.some(o => o.n === n && km(o.lat, o.lon, r.lat, r.lon) < .15)) return false; seen.push({ n, lat: r.lat, lon: r.lon }); return true; }); l.fetchedR = need; l.fetchedRef = x.ref; l.state = 'ok';
    if (k === 'hot') wikiImages(d.map(h => h.wiki).filter(Boolean)).then(() => { if (sheetCtx === x && x.tab === k) renderPane(); });
  } catch (e) { if (sheetCtx !== x) return; l.state = 'err'; }
  if (x.tab === k) renderPane(); else updateCounts();
}
const price = n => `<span class="pp">${'€'.repeat(n)}<i>${'€'.repeat(3 - n)}</i></span>`;
function renderList(k) {
  const x = sheetCtx, l = x.L[k], C = LISTS[k];
  const all = (l.items || []).map(r => ({ ...r, d: km(x.ref.lat, x.ref.lon, r.lat, r.lon) })).filter(r => r.d * 1000 <= l.radius);
  const cnt = {};
  all.forEach(r => C.types(r).forEach(t => cnt[t] = (cnt[t] || 0) + 1));
  const kcnt = {}; if (k === 'res') all.forEach(r => kcnt[r.kind] = (kcnt[r.kind] || 0) + 1);
  const types = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 50);
  const match = r => !l.type || (l.type === 'veg' ? r.veg || r.cuisines.some(t => /veg/.test(t)) : l.type.startsWith('k:') ? r.kind === l.type.slice(2) : C.types(r).includes(l.type));
  let list = all.filter(r => match(r) && (!l.budgets.size || l.budgets.has(budgetOf(r))));
  list.sort(l.sort === 'dist' ? (a, b) => a.d - b.d : l.sort === 'cheap' ? (a, b) => budgetOf(a) - budgetOf(b) || a.d - b.d : l.sort === 'exp' ? (a, b) => budgetOf(b) - budgetOf(a) || (b.stars || 0) - (a.stars || 0) || a.d - b.d : (a, b) => a.name.localeCompare(b.name, 'fr'));
  const shown = list.slice(0, 200);
  const opts = [];
  if (k === 'res') { opts.push(...Object.entries(kcnt).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<option value="k:${esc(t)}" ${l.type === 'k:' + t ? 'selected' : ''}>${esc(KIND[t] || t)} (${n})</option>`)); opts.push(`<option value="veg" ${l.type === 'veg' ? 'selected' : ''}>Végétarien</option>`); opts.push('<option disabled>──────</option>'); }
  opts.push(...types.map(([t, n]) => `<option value="${esc(t)}" ${l.type === t ? 'selected' : ''}>${esc(C.typeName(t))} (${n})</option>`));
  $('#pane').innerHTML = `
    <div class="fbar">
      <label class="fsel"><span>Depuis</span><select id="fref"><option value="c">le centre</option><option value="me">ma position</option><option value="pick">un point…</option></select></label>
      <label class="fsel"><span>Rayon</span><select id="fr">${C.radii.map(([v, t]) => `<option value="${v}" ${l.radius === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="fsel"><span>${C.typeLabel}</span><select id="fc"><option value="">Tout</option>${opts.join('')}</select></label>
      <label class="fsel"><span>Tri</span><select id="fs"><option value="dist">Plus proches</option><option value="cheap">Moins chers</option><option value="exp">${k === 'hot' ? 'Mieux classés' : 'Plus chics'}</option><option value="name">A → Z</option></select></label>
    </div>
    <div class="chips">${C.budgets.map(([b, t]) => `<button class="chip" data-b="${b}" aria-pressed="${l.budgets.has(b)}">${t}</button>`).join('')}</div>
    ${k === 'hot' ? `<a class="extl" href="https://www.booking.com/searchresults.fr.html?ss=${encodeURIComponent(x.c.name)}" target="_blank" rel="noopener">${ICO.bed}<span>Voir prix et disponibilités sur Booking</span>${ICO.ext}</a><a class="extl" href="https://www.airbnb.fr/s/${encodeURIComponent(x.c.name)}/homes" target="_blank" rel="noopener">${ICO.bed}<span>Logements sur Airbnb</span>${ICO.ext}</a>` : ''}
    ${l.state === 'loading' ? skel(5, C.wait + ' (10 à 60 secondes la première fois : les serveurs publics OpenStreetMap sont très demandés. Ensuite c\'est gardé en mémoire 7 jours)') : l.state === 'err' ? errMsg : ''}
    ${l.state === 'ok' ? `<p class="note">${list.length} ${C.word}${list.length > 1 ? 's' : ''} à moins de ${fmtD(l.radius / 1000)} ${x.ref.label}${list.length > 200 ? ' · 200 premiers' : ''}</p>` : ''}
    <ul class="list">${shown.map(r => { const im = imgOf(r.wiki); return `<li class="item" data-i="${esc(r.id)}">${im ? `<div class="th" style="background-image:url(&quot;${esc(im)}&quot;)"></div>` : `<div class="av ${kindCls(r.kind)}">${kindIcon(r.kind)}</div>`}<div><h3>${esc(r.name)}</h3><p>${esc(C.sub(r))}</p><p class="sub2"><span class="dist">${fmtD(r.d)}</span><button class="pbtn" data-p="${esc(r.id)}" aria-label="Budget, toucher pour corriger">${price(budgetOf(r))}</button></p></div><div class="meta row">${addBtn(r)}${placeTick(r)}</div></li>`; }).join('')}</ul>
    ${l.state === 'ok' && !list.length ? '<p class="empty">Rien avec ces filtres. Élargissez le rayon.</p>' : ''}
    ${l.state === 'ok' && list.length ? `<p class="note">${k === 'hot' ? 'Gamme estimée d\'après le type et les étoiles. Prix réels sur Booking.' : 'Prix estimés d\'après le type d\'adresse (OpenStreetMap ne donne presque jamais les prix).'} Touchez un prix pour le corriger.</p>` : ''}`;
  $('#fs').value = l.sort;
  $('#fref').value = x.ref.label === 'de ma position' ? 'me' : x.ref.label === 'du point choisi' ? 'pick' : 'c';
  $('#fref').onchange = e => setRef(e.target.value);
  $('#fr').onchange = e => { l.radius = +e.target.value; l.radius > l.fetchedR ? loadList(k) : renderPane(); };
  $('#fs').onchange = e => { l.sort = e.target.value; renderPane(); };
  $('#fc').onchange = e => { l.type = e.target.value; renderPane(); };
  if ($('#retry')) $('#retry').onclick = () => loadList(k);
  $('#pane').querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const v = +b.dataset.b; l.budgets.has(v) ? l.budgets.delete(v) : l.budgets.add(v); renderPane(); });
  $('#pane').querySelectorAll('[data-p]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = all.find(q => q.id === b.dataset.p); S.budget[r.id] = budgetOf(r) % 3 + 1; save(); b.innerHTML = price(S.budget[r.id]); });
  bindItems(shown, k);
  drawPois(shown, k);
}

/* ---------- Y aller : vols, trains, bus, transports sur place ---------- */
async function loadGo() {
  const x = sheetCtx; x.go = { state: 'loading' }; renderPane();
  const { lat, lon } = x.c;
  const q = `[out:json][timeout:30];(nwr["aeroway"="aerodrome"]["iata"](around:60000,${lat},${lon});nwr["railway"="station"]["name"](around:6000,${lat},${lon});nwr["amenity"="bus_station"]["name"](around:6000,${lat},${lon}););out center tags 300;`;
  try {
    const d = await overpass(q);
    if (sheetCtx !== x) return;
    const it = d.map(e => ({ id: e.id, name: pname(e.t), lat: e.lat, lon: e.lon, t: e.t, d: km(lat, lon, e.lat, e.lon) }));
    const big = t => (t.wikidata ? 2 : 0) + (/international/i.test(t.name || '') ? 1 : 0) + (t.aerodrome === 'international' || t['aerodrome:type'] === 'international' ? 2 : 0);
    x.go = { state: 'ok',
      air: it.filter(e => e.t.aeroway).sort((a, b) => big(b.t) - big(a.t) || a.d - b.d).slice(0, 4),
      rail: it.filter(e => e.t.railway).sort((a, b) => (b.t.wikidata ? 1 : 0) - (a.t.wikidata ? 1 : 0) || a.d - b.d).slice(0, 5),
      bus: it.filter(e => e.t.amenity === 'bus_station').sort((a, b) => a.d - b.d).slice(0, 3),
      metro: d.some(e => /subway|light_rail|tram/.test(e.t.station || e.t.train || '') || e.t.subway === 'yes') };
  } catch (e) { if (sheetCtx !== x) return; x.go = { state: 'err' }; }
  if (x.tab === 'go') renderPane();
}
function renderGo() {
  const x = sheetCtx, c = x.c, g = x.go || {}, home = S.home || '';
  const to = encodeURIComponent(c.name), from = encodeURIComponent(home);
  const L1 = (href, ic, t, s) => `<a class="extl" href="${esc(href)}" target="_blank" rel="noopener">${ic}<span>${t}${s ? `<small>${s}</small>` : ''}</span>${ICO.ext}</a>`;
  const air = (g.air || []).map(a => `<li class="item" data-i="${esc(a.id)}"><div class="av k-air">${ICO.plane}</div><div><h3>${esc(a.name)}</h3><p>${esc(a.t.iata)} · à ${fmtD(a.d)} du centre</p></div></li>`).join('');
  const rail = (g.rail || []).map(a => `<li class="item" data-i="${esc(a.id)}"><div class="av k-rail">${ICO.train}</div><div><h3>${esc(a.name)}</h3><p>Gare · à ${fmtD(a.d)}</p></div></li>`).join('');
  const bus = (g.bus || []).map(a => `<li class="item" data-i="${esc(a.id)}"><div class="av k-bus">${ICO.bus}</div><div><h3>${esc(a.name)}</h3><p>Gare routière · à ${fmtD(a.d)}</p></div></li>`).join('');
  const iata = g.air?.[0]?.t.iata;
  $('#pane').innerHTML = `
    <label class="field">Je pars de<input id="home" value="${esc(home)}" placeholder="Ex. Lyon" autocomplete="address-level2"></label>
    <h4>Billets</h4>
    ${L1(`https://www.google.com/travel/flights?q=${encodeURIComponent('Vols ' + (home ? 'de ' + home + ' ' : '') + 'vers ' + c.name)}&hl=fr`, ICO.plane, 'Vols vers ' + esc(c.name), 'Google Flights, comparateur de prix')}
    ${iata ? L1(`https://www.skyscanner.fr/transport/vols-vers/${encodeURIComponent(iata.toLowerCase())}/`, ICO.plane, 'Vols vers ' + esc(iata), 'Skyscanner') : ''}
    ${L1(`https://www.rome2rio.com/fr/s/${home ? from : 'Paris'}/${to}`, ICO.route, 'Toutes les façons d\'y aller', 'Avion, train, bus, ferry, voiture (Rome2Rio)')}
    ${L1(`https://www.thetrainline.com/fr`, ICO.train, 'Trains et bus en Europe', 'Trainline')}
    ${home ? L1(`https://www.blablacar.fr/search?fn=${from}&tn=${to}`, ICO.car, 'Covoiturage ' + esc(home) + ' → ' + esc(c.name), 'BlaBlaCar') : ''}
    <h4>Sur place</h4>
    ${L1(`https://www.google.com/maps/@?api=1&map_action=map&center=${c.lat},${c.lon}&zoom=13&layer=transit`, ICO.bus, 'Plan des transports en commun', 'Lignes de métro, tram et bus (Google Maps)')}
    ${g.state === 'loading' ? skel(3, 'Recherche des aéroports et gares…') : g.state === 'err' ? errMsg : `
      ${air ? `<h4>Aéroports</h4><ul class="list">${air}</ul>` : ''}
      ${rail ? `<h4>Gares</h4><ul class="list">${rail}</ul>` : ''}
      ${bus ? `<h4>Gares routières</h4><ul class="list">${bus}</ul>` : ''}`}
    <p class="note">Les prix et horaires s'affichent sur les sites ouverts par ces liens : l'appli ne vend pas de billets.</p>`;
  $('#home').onchange = e => { S.home = e.target.value.trim(); save(); renderPane(); };
  if ($('#retry')) $('#retry').onclick = loadGo;
  const pts = [...(g.air || []), ...(g.rail || []), ...(g.bus || [])].map(a => ({ ...a, type: a.t.aeroway ? 'Aéroport' : a.t.railway ? 'Gare' : 'Gare routière', kind: a.t.aeroway ? 'air' : 'rail' }));
  $('#pane').querySelectorAll('[data-i]').forEach(li => li.onclick = () => focusPoi(pts.find(q => q.id === li.dataset.i), 'mon'));
  clearPois();
}
function setRef(k) {
  const x = sheetCtx, t = LISTS[x.tab] ? x.tab : 'res';
  const reload = () => { loadList(t); const o = t === 'res' ? 'hot' : 'res'; x.L[o].items = null; x.L[o].state = ''; };
  if (k === 'c') { x.ref = { lat: x.c.lat, lon: x.c.lon, label: 'du centre' }; reload(); }
  else if (k === 'me') locateMe(p => { if (sheetCtx !== x) return; x.ref = { lat: p.lat, lon: p.lon, label: 'de ma position' }; reload(); });
  else { mode = 'pick'; toast('Touchez la carte pour choisir le point'); sheet.classList.replace('full', 'half'); pickCb = ll => { if (sheetCtx !== x) return; x.ref = { lat: ll.lat, lon: ll.lng, label: 'du point choisi' }; reload(); }; }
}

/* ---------- visites ---------- */
function toggleCity(c) {
  if (S.cities[c.id]) delete S.cities[c.id];
  else { S.cities[c.id] = { name: c.name, country: c.country, iso: c.iso, lat: c.lat, lon: c.lon, date: today(), t: Date.now() }; toast('Tampon ajouté : ' + c.name); }
  save(); drawCities();
}
function togglePlace(p, kind) {
  if (S.places[p.id]) delete S.places[p.id];
  else { const c = sheetCtx?.c; S.places[p.id] = { name: p.name, kind, type: LISTS[kind] ? LISTS[kind].sub(p) : p.type, lat: p.lat, lon: p.lon, city: c && !c.point ? c.name : '', iso: c?.iso || nearestCity(p.lat, p.lon)?.iso, date: today() }; toast('Marqué comme visité'); }
  save();
  refreshVisited();
}
function nearestCity(lat, lon, max = 60) { let b = null, bd = max; for (const c of CITIES) { const d = km(lat, lon, c.lat, c.lon); if (d < bd) { bd = d; b = c; } } return b && { ...b, d: bd }; }

function locateMe(cb) {
  if (!navigator.geolocation) return toast('Géolocalisation indisponible');
  $('#locate').classList.add('on');
  navigator.geolocation.getCurrentPosition(pos => {
    me = { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy };
    setData('me', fc([circlePoly(me.lat, me.lon, Math.max(10, me.acc || 10)), pt(me.lon, me.lat)]));
    cb(me);
  }, err => { $('#locate').classList.remove('on'); toast(err.code === 1 ? 'Autorisez la localisation dans Réglages > Safari' : 'Position introuvable'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}
$('#locate').onclick = () => { spinning = false; locateMe(p => fly(p.lat, p.lon, 15)); };

async function hereSheet() {
  locateMe(async p => {
    fly(p.lat, p.lon, 16);
    const nc = nearestCity(p.lat, p.lon, 50);
    sheetCtx = { kind: 'here', p, c: nc ? nc : { name: '', iso: null } };
    const draw = (items, state) => {
      const cityBtn = nc ? `<div class="card"><h3>${esc(nc.name)}</h3><p>${esc(nc.country)} · à ${fmtD(nc.d)}</p><div class="row" style="margin-top:10px"><button class="btn ${S.cities[nc.id] ? 'stamp' : 'pri'}" id="stampc">${S.cities[nc.id] ? '✓ Ville visitée' : 'Tamponner cette ville'}</button></div></div>` : '';
      openSheet('Autour de vous', `Précision ${Math.round(p.acc)} m · choisissez ce que vous avez visité`,
        cityBtn + '<div id="pane">' + (state === 'loading' ? '<div class="load">Recherche des lieux à proximité…</div>' : state === 'err' ? '<p class="note">OpenStreetMap injoignable.</p>' : !items.length ? '<p class="empty">Aucun lieu nommé à moins de 400 m.</p>' :
          `<ul class="list">${items.map(m => `<li class="item" data-i="${esc(m.id)}"><div class="ic">${m.kind === 'res' ? 'R' : 'M'}</div><div><h3>${esc(m.name)}</h3><p>${esc(m.type)}</p></div><div class="meta"><span class="dist">${fmtD(m.d)}</span>${placeTick(m)}</div></li>`).join('')}</ul>`) + '</div>', 'half');
      if (nc) $('#stampc').onclick = () => { toggleCity(nc); draw(items, state); };
      if (items.length) { $('#pane').querySelectorAll('[data-v]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const m = items.find(q => q.id === b.dataset.v); togglePlace(m, m.kind); b.classList.toggle('on', !!S.places[m.id]); }); $('#pane').querySelectorAll('[data-i]').forEach(li => li.onclick = () => { const m = items.find(q => q.id === li.dataset.i); focusPoi(m, m.kind); }); }
    };
    draw([], 'loading');
    try {
      const q = `[out:json][timeout:25];(nwr["tourism"~"^(attraction|museum|viewpoint|gallery|artwork|zoo|theme_park)$"]["name"](around:400,${p.lat},${p.lon});nwr["historic"]["name"](around:400,${p.lat},${p.lon});nwr["amenity"~"^(restaurant|fast_food|cafe|bar|pub|place_of_worship)$"]["name"](around:150,${p.lat},${p.lon});nwr["leisure"="park"]["name"](around:300,${p.lat},${p.lon}););out center tags 120;`;
      const d = await overpass(q);
      const items = d.map(e => { const isR = /^(restaurant|fast_food|cafe|bar|pub)$/.test(e.t.amenity); return { id: e.id, name: pname(e.t), kind: isR ? 'res' : 'mon', type: isR ? (KIND[e.t.amenity] || (e.t.amenity === 'bar' ? 'Bar' : 'Pub')) : (e.t.leisure === 'park' ? 'Parc' : e.t.tourism === 'artwork' ? 'Œuvre d\'art' : monType(e.t)), lat: e.lat, lon: e.lon, d: km(p.lat, p.lon, e.lat, e.lon), cuisines: [] }; }).sort((a, b) => a.d - b.d).slice(0, 60);
      sheetCtx.c = nc ? nc : { name: '', iso: null };
      draw(items, 'ok');
    } catch (e) { draw([], 'err'); }
  });
}

const bearingTo = (a, b) => { const r = Math.PI / 180, y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r); return Math.atan2(y, x) / r; };
const moveEnd = () => new Promise(r => map.once('moveend', r));
async function replayRoute() {
  const vs = visitedOrdered(); if (!vs.length) return;
  sheet.className = 'sheet'; sheetCtx = null; clearPois(); setTab('map', true);
  spinning = false; await new Promise(r => setTimeout(r, 50)); replaying = true;
  toast('Touchez la carte pour arrêter');
  for (let i = 0; i < vs.length && replaying; i++) {
    const c = vs[i], nx = vs[i + 1] || vs[i - 1] || c;
    map.flyTo({ center: [c.lon, c.lat], zoom: 11.5, pitch: 62, bearing: nx === c ? map.getBearing() + 30 : bearingTo(c, nx), duration: i ? 5200 : 3500, curve: 1.8, essential: true });
    await moveEnd(); if (!replaying) break;
    toast((i + 1) + '. ' + c.name + (c.date ? ' · ' + fmtDate(c.date) : ''));
    map.easeTo({ bearing: map.getBearing() + 25, duration: 2200, easing: n => n }); await moveEnd();
  }
  if (replaying) { replaying = false; showRoute(); }
}
function setMode(m) { MODE = m; S.theme = m; save(); document.documentElement.dataset.mode = m; ready = false; map.setStyle('https://tiles.openfreemap.org/styles/' + PAL[m].style); updatePrefs(); }
function updatePrefs() {
  const t = $('#themeBtn'), l = $('#langBtn'); if (!t) return;
  t.innerHTML = MODE === 'dark' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  t.setAttribute('aria-label', MODE === 'dark' ? 'Mode clair' : 'Mode sombre');
  l.textContent = LANG === 'en' ? 'FR' : 'EN'; l.setAttribute('aria-label', 'Langue');
}
$('#themeBtn').onclick = () => setMode(MODE === 'dark' ? 'light' : 'dark');
$('#langBtn').onclick = () => { S.lang = LANG === 'en' ? 'fr' : 'en'; save(); location.reload(); };
updatePrefs();
function showRoute() {
  const vs = Object.values(S.cities); if (!vs.length) return;
  sheet.className = 'sheet'; sheetCtx = null; clearPois(); setTab('map', true); spinning = false;
  const b = vs.reduce((a, c) => [Math.min(a[0], c.lon), Math.min(a[1], c.lat), Math.max(a[2], c.lon), Math.max(a[3], c.lat)], [180, 90, -180, -90]);
  map.fitBounds([[b[0] - 3, b[1] - 3], [b[2] + 3, b[3] + 3]], { maxZoom: 6, duration: 2200, padding: { top: 130, left: 30, right: 30, bottom: 110 } });
}
function visitedSheet() {
  sheetCtx = { kind: 'visited' }; setTab('visited', true);
  const cs = Object.entries(S.cities).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || ''));
  const ps = Object.entries(S.places).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || ''));
  const isos = visitedIsos();
  openSheet('Mes tampons', 'Les lieux où vous êtes allé', `
    <div class="stats"><div><b>${isos.size}</b><span>pays</span></div><div><b>${cs.length}</b><span>villes</span></div><div><b>${ps.length}</b><span>lieux</span></div></div>
    <div class="row" style="margin-top:10px"><button class="btn pri" id="here" style="flex:1;justify-content:center">Je suis ici : marquer un lieu</button></div>${cs.length ? `<div class="row" style="margin-top:8px">${cs.length > 1 ? '<button class="btn" id="myroute" style="flex:1;justify-content:center">Voir mon parcours</button>' : ''}<button class="btn" id="replay" style="flex:1;justify-content:center">Rejouer mon parcours</button></div>` : ''}
    <h4>Villes</h4>${cs.length ? `<ul class="list">${cs.map(([id, c]) => `<li class="item" data-go="${esc(id)}"><div class="ic star">${esc(c.name[0])}</div><div><h3>${esc(c.name)}</h3><p>${esc(c.country || '')} · ${fmtDate(c.date)}</p></div><div class="meta"><button class="tick on" data-rc="${esc(id)}" aria-label="Retirer">✓</button></div></li>`).join('')}</ul>` : '<p class="note">Aucune ville pour l\'instant. Ouvrez une ville sur la carte ou utilisez « Je suis ici ».</p>'}
    <h4>Lieux</h4>${ps.length ? `<ul class="list">${ps.map(([id, p]) => `<li class="item" data-gp="${esc(id)}"><div class="ic">${p.kind === 'res' ? 'R' : p.kind === 'hot' ? 'H' : 'M'}</div><div><h3>${esc(p.name)}</h3><p>${esc([p.type, p.city].filter(Boolean).join(' · '))} · ${fmtDate(p.date)}</p></div><div class="meta"><button class="tick on" data-rp="${esc(id)}" aria-label="Retirer">✓</button></div></li>`).join('')}</ul>` : '<p class="note">Aucun lieu coché.</p>'}`, 'full');
  $('#here').onclick = hereSheet;
  if ($('#myroute')) $('#myroute').onclick = showRoute;
  if ($('#replay')) $('#replay').onclick = replayRoute;
  $('#sb').querySelectorAll('[data-rc]').forEach(b => b.onclick = ev => { ev.stopPropagation(); delete S.cities[b.dataset.rc]; save(); drawCities(); visitedSheet(); });
  $('#sb').querySelectorAll('[data-rp]').forEach(b => b.onclick = ev => { ev.stopPropagation(); delete S.places[b.dataset.rp]; save(); visitedSheet(); });
  $('#sb').querySelectorAll('[data-go]').forEach(li => li.onclick = () => { const c = S.cities[li.dataset.go]; const full = CITIES.find(k => k.id === li.dataset.go); openCity(full || { ...c, id: li.dataset.go }); });
  $('#sb').querySelectorAll('[data-gp]').forEach(li => li.onclick = () => { const p = S.places[li.dataset.gp]; sheet.classList.replace('full', 'half'); focusPoi({ ...p, id: li.dataset.gp }, p.kind); });
}

/* ---------- voyages ---------- */
const uid = () => Math.random().toString(36).slice(2, 9);
function newTrip(name) { const d = tripDef(); const t = { id: uid(), name: name || 'Nouveau voyage', start: '', stops: [], pax: d.pax, style: d.style, budget: d.budget }; S.trips.unshift(t); save(); return t; }
function addStop(t, c, nights = 2) {
  t.stops.push({ id: uid(), name: c.name, country: c.country || '', iso: c.iso || null, lat: c.lat, lon: c.lon, nights, places: [] }); save();
  toast(c.name + ' ajouté à « ' + t.name + ' »');
}
function addPlaceToTrip(t, c, p, kind) {
  let st = t.stops.find(s => km(s.lat, s.lon, p.lat, p.lon) < 40);
  if (!st) { addStop(t, c.point ? { name: p.name, lat: p.lat, lon: p.lon } : c); st = t.stops[t.stops.length - 1]; }
  if (!st.places.some(q => q.id === p.id)) st.places.push({ id: p.id, name: p.name, kind, type: LISTS[kind] ? LISTS[kind].sub(p) : p.type, lat: p.lat, lon: p.lon, day: 0 });
  save(); toast(p.name + ' ajouté à ' + st.name);
}
function pickTrip(cb) {
  const prev = sheetCtx;
  const back = () => { if (prev?.kind === 'city') { sheetCtx = prev; renderCity(); } else closeSheet(); };
  openSheet('Ajouter à quel voyage ?', '', `<button class="btn pri" id="nt" style="width:100%;justify-content:center">+ Nouveau voyage</button>
    ${S.trips.map((t, i) => `<div class="card" data-t="${i}" role="button"><h3>${esc(t.name)}</h3><p>${t.stops.length} étape${t.stops.length > 1 ? 's' : ''}${t.start ? ' · départ ' + fmtDate(t.start) : ''}</p></div>`).join('')}
    <button class="btn" id="cancel" style="margin-top:8px">Annuler</button>`, 'half');
  $('#nt').onclick = () => { const t = newTrip(prev?.c?.name ? 'Voyage à ' + prev.c.name : ''); cb(t); back(); };
  $('#cancel').onclick = back;
  $('#sb').querySelectorAll('[data-t]').forEach(d => d.onclick = () => { cb(S.trips[+d.dataset.t]); back(); });
}
function drawTrip(stops) {
  clearTrip();
  if (!stops.length) return;
  const segs = []; for (let i = 1; i < stops.length; i++) segs.push(line(arc([stops[i - 1].lon, stops[i - 1].lat], [stops[i].lon, stops[i].lat])));
  setData('trip', fc(segs));
  setData('tripstops', fc(stops.map((s, i) => pt(s.lon, s.lat, { label: (i + 1) + '. ' + s.name }))));
  spinning = false;
  const b = stops.reduce((a, s) => [Math.min(a[0], s.lon), Math.min(a[1], s.lat), Math.max(a[2], s.lon), Math.max(a[3], s.lat)], [180, 90, -180, 90 * -1]);
  if (stops.length === 1) fly(stops[0].lat, stops[0].lon, 10); else fitBox([b[0] - .5, b[1] - .5, b[2] + .5, b[3] + .5], 9);
}
function clearTrip() { setData('trip', fc([])); setData('tripstops', fc([])); }
/* ---------- budget ---------- */
const B = window.BUDGET, BL = B.L;
function tripDef() { return Object.assign({ pax: 2, style: 2, budget: '' }, S.tripDef || {}); }
function setDef(k, v) { S.tripDef = Object.assign(tripDef(), { [k]: v }); save(); }
function homeCity() { return S.home ? B.findHome(S.home, CITIES) : null; }
function withIso(stops) { return stops.map(s => { if (s.iso && s.pop) return s; const c = nearestCity(s.lat, s.lon, 60); return { ...s, iso: s.iso || c?.iso || null, pop: c?.pop || 0 }; }); }
function estTrip(stops, o) { return B.estimate(withIso(stops), { pax: o.pax || 2, style: o.style || 2, home: homeCity() }); }
function budgetLine(t) {
  if (!t.stops.length) return '';
  const e = estTrip(t.stops, t), max = +t.budget;
  const st = max ? (e.total <= max ? `<b class="ok">${BL('dans le budget', 'within budget')}</b>` : `<b class="ko">${BL('dépasse de ', 'over by ')}${B.money(e.total - max)}</b>`) : '';
  return `<p class="bline" data-notr>≈ ${B.money(e.total)} · ${t.pax || 2} ${BL('pers.', 'ppl')}${st ? ' · ' + st : ''}</p>`;
}
function gauge(total, max) {
  if (!max) return '';
  const pct = total / max, over = pct > 1;
  return `<div class="gauge${over ? ' over' : ''}"><i style="width:${Math.min(100, pct * 100).toFixed(1)}%"></i></div>
    <p class="bstat ${over ? 'ko' : 'ok'}">${over ? BL('Dépasse votre budget de ', 'Over your budget by ') + B.money(total - max) : BL('Dans votre budget · il reste ', 'Within your budget · ') + B.money(max - total) + BL('', ' left')}</p>`;
}
function budgetCard(t, onChange) {
  const e = estTrip(t.stops, t), max = +t.budget || 0, h = homeCity(), pax = t.pax || 2, style = t.style || 2;
  const rows = [['fly', BL('Vols aller-retour', 'Return flights'), '✈︎'], ['bed', BL('Hébergement', 'Accommodation'), '🛏'], ['food', BL('Repas', 'Food'), '🍽'], ['between', BL('Trajets entre étapes', 'Travel between stops'), '🚆'], ['local', BL('Transports sur place', 'Local transport'), '🚇'], ['fun', BL('Visites et activités', 'Sights and activities'), '🎟']];
  const top = Math.max(1, ...rows.map(r => e[r[0]]));
  let tip = '';
  if (max && e.total > max) {
    const alt = [1, 2].filter(s => s < style).map(s => [s, estTrip(t.stops, { ...t, style: s })]).find(([, x]) => x.total <= max);
    const perNight = e.days ? Math.round((e.bed + e.food + e.local + e.fun) / e.days) : 0;
    tip = alt ? BL(`En style ${B.STYLE[alt[0]].name} : ≈ ${B.money(alt[1].total)}, ça passe.`, `In ${B.STYLE[alt[0]].name} style: ≈ ${B.money(alt[1].total)}, that fits.`)
      : perNight ? BL(`Chaque nuit en moins fait économiser environ ${B.money(perNight)}.`, `Each night less saves about ${B.money(perNight)}.`) : '';
  }
  return `<div class="bud" data-notr>
    <div class="bgrid">
      <label class="field">${BL('Mon budget total (€)', 'My total budget (€)')}<input id="bmax" type="number" inputmode="numeric" min="0" step="50" placeholder="${BL('Ex. 1500', 'e.g. 1500')}" value="${esc(t.budget || '')}"></label>
      <label class="field">${BL('Départ de', 'Leaving from')}<input id="bhome" value="${esc(S.home || '')}" placeholder="${BL('Ex. Paris', 'e.g. London')}" autocomplete="address-level2"></label>
    </div>
    <div class="brow"><span>${BL('Voyageurs', 'Travellers')}</span><span class="row" style="gap:4px"><button class="mini" id="paxm" aria-label="−">−</button><b class="paxn">${pax}</b><button class="mini" id="paxp" aria-label="+">+</button></span></div>
    <div class="chips">${[1, 2, 3].map(s => `<button class="chip" data-sty="${s}" aria-pressed="${s === style}">${'€'.repeat(s)} ${B.STYLE[s].name}</button>`).join('')}</div>
    ${t.stops.length ? `<div class="bsum"><div><small>${BL('Estimation', 'Estimate')}</small><strong>${B.money(e.total)}</strong></div><div><small>${BL('par personne', 'per person')}</small><strong class="pp">${B.money(e.pp)}</strong></div></div>
    ${gauge(e.total, max)}
    ${tip ? `<p class="btip">${tip}</p>` : ''}
    <ul class="bdet">${rows.map(([k, l, ic]) => `<li><span class="bi">${ic}</span><span class="bl">${l}${k === 'fly' && !h ? `<small>${S.home ? BL('ville de départ introuvable', 'departure city not found') : BL('ajoutez votre ville de départ', 'add your departure city')}</small>` : ''}</span><span class="bb"><i style="width:${(e[k] / top * 100).toFixed(1)}%"></i></span><b>${B.money(e[k])}</b></li>`).join('')}</ul>
    <p class="note">${BL('Estimation selon le niveau de prix de chaque pays, la durée et le style choisi (vols en éco, train ou bus sous 600 km). Les vrais prix varient selon la saison : vérifiez-les dans l\'onglet Y aller de chaque ville.', 'Estimate based on each country\'s price level, length of stay and chosen style (economy flights, train or bus under 600 km). Real prices vary by season: check them in each city\'s Get there tab.')}</p>` : `<p class="note">${BL('Ajoutez des étapes pour voir l\'estimation.', 'Add stops to see the estimate.')}</p>`}
  </div>`;
}
function wireBudget(t, redraw) {
  const sb = $('#sb');
  sb.querySelector('#bmax').onchange = e => { const v = Math.max(0, Math.round(+e.target.value || 0)) || ''; t.budget = v; setDef('budget', v); save(); redraw(); };
  sb.querySelector('#bhome').onchange = e => { S.home = e.target.value.trim(); save(); redraw(); if (S.home && !homeCity()) toast(BL('Ville de départ introuvable dans la liste', 'Departure city not found')); };
  sb.querySelector('#paxm').onclick = () => { t.pax = Math.max(1, (t.pax || 2) - 1); setDef('pax', t.pax); save(); redraw(); };
  sb.querySelector('#paxp').onclick = () => { t.pax = Math.min(20, (t.pax || 2) + 1); setDef('pax', t.pax); save(); redraw(); };
  sb.querySelectorAll('[data-sty]').forEach(b => b.onclick = () => { t.style = +b.dataset.sty; setDef('style', t.style); save(); redraw(); });
}
// estimation compacte pour les plans proposés (pays, idées) : les trois styles, celui qui rentre dans le budget
function planBudget(stops, redraw) {
  const d = tripDef(), max = +d.budget || 0, h = homeCity();
  const ests = [1, 2, 3].map(s => estTrip(stops, { pax: d.pax, style: s }));
  return `<div class="bud" data-notr><h4 style="margin-top:4px">${BL('Budget estimé', 'Estimated budget')}</h4>
    <div class="bgrid">
      <label class="field">${BL('Mon budget total (€)', 'My total budget (€)')}<input id="bmax" type="number" inputmode="numeric" min="0" step="50" placeholder="${BL('Ex. 1500', 'e.g. 1500')}" value="${esc(d.budget || '')}"></label>
      <label class="field">${BL('Départ de', 'Leaving from')}<input id="bhome" value="${esc(S.home || '')}" placeholder="${BL('Ex. Paris', 'e.g. London')}"></label>
    </div>
    <div class="brow"><span>${BL('Voyageurs', 'Travellers')}</span><span class="row" style="gap:4px"><button class="mini" id="paxm">−</button><b class="paxn">${d.pax}</b><button class="mini" id="paxp">+</button></span></div>
    <div class="bstyles">${ests.map((e, i) => { const fit = max ? e.total <= max : null; return `<button class="bsty${d.style === i + 1 ? ' on' : ''}${fit === false ? ' ko' : ''}" data-sty="${i + 1}"><small>${'€'.repeat(i + 1)} ${B.STYLE[i + 1].name}</small><strong>${B.money(e.total)}</strong><small>${fit == null ? B.money(e.pp) + BL(' / pers.', ' pp') : fit ? BL('✓ dans le budget', '✓ fits') : BL('hors budget', 'over budget')}</small></button>`; }).join('')}</div>
    <p class="note">${h ? BL('Vols aller-retour depuis ', 'Return flights from ') + esc(h.name) + BL(' compris.', ' included.') : BL('Ajoutez votre ville de départ pour compter les vols.', 'Add your departure city to include flights.')}</p></div>`;
}
function wirePlanBudget(redraw) {
  const d = tripDef(), sb = $('#sb');
  sb.querySelector('#bmax').onchange = e => { setDef('budget', Math.max(0, Math.round(+e.target.value || 0)) || ''); redraw(); };
  sb.querySelector('#bhome').onchange = e => { S.home = e.target.value.trim(); save(); redraw(); };
  sb.querySelector('#paxm').onclick = () => { setDef('pax', Math.max(1, d.pax - 1)); redraw(); };
  sb.querySelector('#paxp').onclick = () => { setDef('pax', Math.min(20, d.pax + 1)); redraw(); };
  sb.querySelectorAll('[data-sty]').forEach(b => b.onclick = () => { setDef('style', +b.dataset.sty); redraw(); });
}
const tcImg = names => { const ims = names.map(n => imgOf(WL + ':' + n)).filter(Boolean).slice(0, 3); return `<div class="tcimg">${ims.length ? ims.map(u => `<i style="background-image:url(&quot;${esc(u)}&quot;)"></i>`).join('') : '<i></i>'}</div>`; };
function tripsSheet() {
  sheetCtx = { kind: 'trips' }; setTab('trips', true);
  { const ctx = sheetCtx, miss = [...S.trips.flatMap(t => t.stops.map(x => x.name)), ...window.TRIPS.flatMap(t => t[2].map(x => x[0]))].map(n => WL + ':' + n).filter(k => !(k in IMG)); if (miss.length) wikiImages(miss, 640).then(n => { if (n && sheetCtx === ctx) tripsSheet(); }); } clearTrip();
  openSheet('Voyages', 'Vos projets et des idées de parcours', `
    <div class="row"><button class="btn pri" id="nt">+ Créer un voyage</button><button class="btn pri" id="cp">Plan selon un pays</button><button class="btn" id="imp">Importer d'un ami</button></div>
    <h4>Mes voyages</h4>
    ${S.trips.length ? S.trips.map((t, i) => `<div class="card tc" data-t="${i}" role="button">${tcImg(t.stops.map(x => x.name))}<h3>${esc(t.name)}</h3><p>${t.stops.map(s => esc(s.name)).join(' → ') || 'Aucune étape'}${t.start ? ' · départ ' + fmtDate(t.start) : ''}</p>${budgetLine(t)}</div>`).join('') : '<p class="note">Pas encore de voyage. Créez-en un, ou partez d\'une idée ci-dessous.</p>'}
    <h4>Idées de voyages</h4>
    ${window.TRIPS.map((t, i) => `<div class="card tc" data-s="${i}" role="button">${tcImg(t[2].map(x => x[0]))}<h3>${esc(t[0])}</h3><p>${esc(t[1])}</p><p>${t[2].map(s => esc(s[0]) + ' ' + s[3] + ' n.').join(' → ')}</p></div>`).join('')}`, 'full');
  $('#nt').onclick = () => openTrip(newTrip());
  $('#imp').onclick = importSheet;
  $('#cp').onclick = () => { planCountry = true; sheet.classList.replace('full', 'half'); $('#q').focus(); toast('Cherchez un pays (ou touchez-le sur la carte)'); };
  $('#sb').querySelectorAll('[data-t]').forEach(d => d.onclick = () => openTrip(S.trips[+d.dataset.t]));
  $('#sb').querySelectorAll('[data-s]').forEach(d => d.onclick = () => previewIdea(window.TRIPS[+d.dataset.s]));
}
function previewIdea(t) {
  const stops = t[2].map(s => ({ name: s[0], lat: s[1], lon: s[2], nights: s[3] }));
  drawTrip(stops);
  openSheet(t[0], t[1], `<ol class="stops">${stops.map((s, i) => `<li><span class="n">${esc(s.name)}<small>${s.nights} nuit${s.nights > 1 ? 's' : ''}</small></span><button class="btn sm" data-o="${i}">Voir</button></li>`).join('')}</ol>
    ${planBudget(stops)}
    <div class="row"><button class="btn pri" id="use">Ajouter à mes voyages</button><button class="btn" id="bk">Retour</button></div>`, 'half');
  wirePlanBudget(() => { const y = $('#sb').scrollTop; previewIdea(t); $('#sb').scrollTop = y; });
  $('#use').onclick = () => { const n = newTrip(t[0]); stops.forEach(s => n.stops.push({ id: uid(), name: s.name, country: '', iso: nearestCity(s.lat, s.lon, 60)?.iso || null, lat: s.lat, lon: s.lon, nights: s.nights, places: [] })); save(); openTrip(n); };
  $('#bk').onclick = tripsSheet;
  $('#sb').querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const s = stops[+b.dataset.o]; const c = nearestCity(s.lat, s.lon, 25); openCity(c ? c : { id: 'pt|' + s.name, name: s.name, country: '', lat: s.lat, lon: s.lon, pop: 1e6 }); });
}
let addStopFor = null, planCountry = false;
function countryPlan(p, days = 7, pace = 3) {
  sheetCtx = { kind: 'cplan' }; setTab('trips', true);
  const all = CITIES.filter(c => c.iso === p.iso);
  const ideas = window.TRIPS.filter(t => t[2].some(s => nearestCity(s[1], s[2], 80)?.iso === p.iso));
  let stops = [];
  if (all.length) {
    const score = c => Math.log10(c.pop || 1e4) + (curatedNear(c.lat, c.lon) && km(c.lat, c.lon, curatedNear(c.lat, c.lon)[1], curatedNear(c.lat, c.lon)[2]) < 25 ? 1.5 : 0) + (c.cap ? .6 : 0);
    const cand = all.slice().sort((a, b) => score(b) - score(a));
    const n = Math.max(1, Math.min(6, Math.round(days / pace), cand.length));
    const chosen = [];
    for (const c of cand) { if (chosen.length >= n) break; if (chosen.every(k => km(k.lat, k.lon, c.lat, c.lon) > 70)) chosen.push(c); }
    // ordre : on part de la ville principale, puis la plus proche à chaque fois
    const route = [chosen.shift()];
    while (chosen.length) { const l = route[route.length - 1]; let bi = 0, bd = 1e9; chosen.forEach((c, i) => { const d = km(l.lat, l.lon, c.lat, c.lon); if (d < bd) { bd = d; bi = i; } }); route.push(chosen.splice(bi, 1)[0]); }
    const w = route.map((c, i) => score(c) + (i === 0 ? .5 : 0)), tot = w.reduce((a, b) => a + b, 0);
    let nights = route.map((c, i) => Math.max(1, Math.floor(days * w[i] / tot)));
    let left = days - nights.reduce((a, b) => a + b, 0);
    for (let i = 0; left > 0; i = (i + 1) % nights.length, left--) nights[i]++;
    while (nights.reduce((a, b) => a + b, 0) > days && nights.some(v => v > 1)) { const i = nights.indexOf(Math.max(...nights)); nights[i]--; }
    stops = route.map((c, i) => [c.name, c.lat, c.lon, nights[i]]);
  }
  const plan = [p.n + ' en ' + days + ' jours', ({ 4: 'Rythme tranquille', 3: 'Rythme normal', 2: 'Rythme soutenu' })[pace] + ', ' + stops.length + ' étape' + (stops.length > 1 ? 's' : ''), stops];
  openSheet('Voyage : ' + p.n, 'Plan proposé selon la durée et le rythme', `
    <h4>Durée</h4><div class="chips">${[4, 7, 10, 14, 21].map(d => `<button class="chip" data-d="${d}" aria-pressed="${d === days}">${d} jours</button>`).join('')}</div>
    <h4>Rythme</h4><div class="chips">${[[4, 'Tranquille'], [3, 'Normal'], [2, 'Soutenu']].map(([v, l]) => `<button class="chip" data-pc="${v}" aria-pressed="${v === pace}">${l}</button>`).join('')}</div>
    ${stops.length ? `<div class="card"><h3>${esc(plan[0])}</h3><p>${esc(plan[1])}</p><ol class="stops">${stops.map(s => `<li><span class="n">${esc(s[0])}<small>${s[3]} nuit${s[3] > 1 ? 's' : ''}</small></span></li>`).join('')}</ol>${planBudget(stops.map(s => ({ name: s[0], lat: s[1], lon: s[2], nights: s[3] })))}<div class="row"><button class="btn pri" id="see">Voir et ajouter</button></div></div>` : '<p class="note">Pas assez de villes dans la base pour ce pays. Créez le voyage à la main via la recherche.</p>'}
    ${ideas.length ? '<h4>Idées de voyages dans ce pays</h4>' + ideas.map((t, i) => `<div class="card" data-id="${i}" role="button"><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p></div>`).join('') : ''}
    <p class="note">Étapes choisies parmi les grandes villes et les incontournables du pays, espacées d'au moins 70 km et reliées dans l'ordre le plus court. Tout reste modifiable ensuite.</p>
    <button class="btn" id="bk">Retour</button>`, 'full');
  if (stops.length) { drawTrip(stops.map(s => ({ name: s[0], lat: s[1], lon: s[2] }))); $('#see').onclick = () => previewIdea(plan); wirePlanBudget(() => { const y = $('#sb').scrollTop; countryPlan(p, days, pace); $('#sb').scrollTop = y; }); }
  $('#sb').querySelectorAll('[data-d]').forEach(b => b.onclick = () => countryPlan(p, +b.dataset.d, pace));
  $('#sb').querySelectorAll('[data-pc]').forEach(b => b.onclick = () => countryPlan(p, days, +b.dataset.pc));
  $('#sb').querySelectorAll('[data-id]').forEach(b => b.onclick = () => previewIdea(ideas[+b.dataset.id]));
  $('#bk').onclick = tripsSheet;
}
function openTrip(t) {
  sheetCtx = { kind: 'trip', t }; setTab('trips', true);
  const miss = t.stops.map(s => WL + ':' + s.name).filter(k => !(k in IMG)); if (miss.length) wikiImages(miss, 640).then(n => { if (n && sheetCtx?.t === t) openTrip(t); });
  drawTrip(t.stops);
  const total = t.stops.reduce((a, s) => a + (+s.nights || 0), 0), est = t.stops.length ? estTrip(t.stops, t) : null;
  let day = 0;
  const end = t.start && total ? (() => { const [y, m, d] = t.start.split('-').map(Number); const e = new Date(y, m - 1, d + total); return fmtDate(e.getFullYear() + '-' + String(e.getMonth() + 1).padStart(2, '0') + '-' + String(e.getDate()).padStart(2, '0')); })() : '';
  openSheet(t.name, `${t.stops.length} étape${t.stops.length > 1 ? 's' : ''} · ${total} nuit${total > 1 ? 's' : ''}${end ? ' · retour ' + end : ''}`, `
    <label class="field">Nom du voyage<input id="tn" value="${esc(t.name)}"></label>
    <label class="field">Date de départ<input id="td" type="date" value="${esc(t.start)}"></label>
    <h4>Étapes</h4>
    ${t.stops.length ? `<ol class="tl">${t.stops.map((s, i) => { const from = day; day += +s.nights || 0; const byDay = {}; s.places.forEach(p => (byDay[p.day || 0] ||= []).push(p)); const im = imgOf(WL + ':' + s.name); return `<li data-n="${i + 1}"><div class="tlimg" data-oc="${i}" role="button" ${im ? `style="background-image:linear-gradient(180deg,#0000 50%,#0007),url(&quot;${esc(im)}&quot;)"` : ''}><span>${esc(s.name)}</span></div><div class="tlb">
      <div class="row"><span class="tlh"><small>Jours ${from + 1} à ${Math.max(from + 1, day)} · ${s.places.length} lieu${s.places.length > 1 ? 'x' : ''}</small><small class="sc" data-notr>≈ ${B.money(est.perStop[i])}</small></span><span class="row" style="gap:4px"><button class="mini" data-m="${i}" aria-label="Moins une nuit">−</button><b style="width:44px;text-align:center;font-size:13px">${s.nights} nuit${s.nights > 1 ? 's' : ''}</b><button class="mini" data-p="${i}" aria-label="Plus une nuit">+</button><button class="mini" data-u="${i}" aria-label="Monter">↑</button><button class="mini" data-x="${i}" aria-label="Supprimer">×</button></span></div>
      ${Object.keys(byDay).sort((a, b) => a - b).map(dk => `${+dk ? `<div class="dayh"><b>Jour ${dk}</b></div>` : ''}${byDay[dk].map(p => `<div class="tlp"><span>${p.kind === 'res' ? 'Repas : ' : p.kind === 'hot' ? 'Nuit : ' : ''}${esc(p.name)}</span><button class="mini" data-rp="${i}:${esc(p.id)}" aria-label="Retirer">×</button></div>`).join('')}`).join('')}</div></li>`; }).join('')}</ol>` : '<p class="note">Ajoutez une première étape.</p>'}
    <div class="row"><button class="btn pri" id="as">+ Ajouter une étape</button></div>
    <h4>Budget</h4>
    ${budgetCard(t)}
    <h4>Partager avec les amis</h4>
    <p class="note">Envoyez le code du voyage : vos amis l'importent dans leur appli via « Importer d'un ami ».</p>
    <div class="row"><button class="btn" id="sh">Partager</button><button class="btn" id="cp">Copier le code</button><button class="btn" id="del" style="color:var(--stamp)">Supprimer</button><button class="btn" id="bk">Retour</button></div>`, 'full');
  wireBudget(t, () => { const y = $('#sb').scrollTop; openTrip(t); $('#sb').scrollTop = y; });
  $('#tn').onchange = e => { t.name = e.target.value.trim() || 'Voyage'; save(); $('#st').textContent = t.name; };
  $('#td').onchange = e => { t.start = e.target.value; save(); openTrip(t); };
  const q = (a, f) => $('#sb').querySelectorAll('[data-' + a + ']').forEach(b => b.onclick = ev => { ev.stopPropagation(); f(b.dataset[a]); save(); openTrip(t); });
  q('m', i => { t.stops[i].nights = Math.max(0, t.stops[i].nights - 1); });
  q('p', i => { t.stops[i].nights++; });
  q('u', i => { i = +i; if (i > 0) [t.stops[i - 1], t.stops[i]] = [t.stops[i], t.stops[i - 1]]; });
  q('x', i => { t.stops.splice(+i, 1); });
  q('rp', v => { const [i, ...id] = v.split(':'); const s = t.stops[+i]; s.places = s.places.filter(p => p.id !== id.join(':')); });
  $('#sb').querySelectorAll('[data-oc]').forEach(b => b.onclick = () => { const s = t.stops[+b.dataset.oc]; const c = nearestCity(s.lat, s.lon, 25); openCity(c && c.d < 25 ? c : { id: 'pt|' + s.name, name: s.name, country: s.country, iso: s.iso, lat: s.lat, lon: s.lon, pop: 1e6 }); });
  $('#as').onclick = () => { addStopFor = t; sheet.classList.replace('full', 'half'); $('#q').focus(); toast('Cherchez une ville à ajouter'); };
  const code = () => 'CARNET:' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: t.name, d: t.start, p: t.pax, y: t.style, b: t.budget, s: t.stops.map(s => [s.name, s.lat, s.lon, s.nights, s.iso, s.places.map(p => [p.name, p.lat, p.lon, p.kind, p.type, p.day])]) }))));
  const txt = () => `${t.name}${t.start ? ' (départ ' + fmtDate(t.start) + ')' : ''}\n` + t.stops.map((s, i) => `${i + 1}. ${s.name}, ${s.nights} nuit(s)` + s.places.map(p => `\n   - ${p.name}`).join('')).join('\n') + '\n\nCode à importer dans Carnet de route :\n' + code();
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(code()); toast('Code copié'); } catch (e) { toast('Copie refusée'); } };
  $('#sh').onclick = async () => { try { if (navigator.share) await navigator.share({ title: t.name, text: txt() }); else { await navigator.clipboard.writeText(txt()); toast('Texte copié'); } } catch (e) {} };
  $('#del').onclick = () => { if ($('#del').dataset.sure) { S.trips = S.trips.filter(k => k !== t); save(); tripsSheet(); } else { $('#del').dataset.sure = 1; $('#del').textContent = 'Confirmer la suppression'; } };
  $('#bk').onclick = tripsSheet;
}
function importSheet() {
  openSheet('Importer un voyage', 'Collez le code reçu d\'un ami', `<label class="field">Code<textarea id="code" placeholder="CARNET:…"></textarea></label><div class="row"><button class="btn pri" id="go">Importer</button><button class="btn" id="bk">Retour</button></div>`, 'half');
  $('#bk').onclick = tripsSheet;
  $('#go').onclick = () => {
    try {
      const m = $('#code').value.match(/CARNET:([A-Za-z0-9+/=]+)/);
      const o = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      const t = { id: uid(), name: String(o.n || 'Voyage importé'), start: /^\d{4}-\d{2}-\d{2}$/.test(o.d) ? o.d : '', pax: Math.min(20, Math.max(1, +o.p || 2)), style: [1, 2, 3].includes(+o.y) ? +o.y : 2, budget: +o.b > 0 ? Math.round(+o.b) : '', stops: (o.s || []).map(s => ({ id: uid(), name: String(s[0]), lat: +s[1], lon: +s[2], nights: +s[3] || 0, iso: s[4] ? String(s[4]) : null, country: '', places: (s[5] || []).map((p, j) => ({ id: 'imp' + uid() + j, name: String(p[0]), lat: +p[1], lon: +p[2], kind: p[3] === 'res' ? 'res' : 'mon', type: String(p[4] || ''), day: +p[5] || 0 })) })).filter(s => isFinite(s.lat) && isFinite(s.lon)) };
      S.trips.unshift(t); save(); toast('Voyage importé'); openTrip(t);
    } catch (e) { toast('Code invalide'); }
  };
}
async function autoPlan(c) {
  const x = sheetCtx;
  openSheet('Programme auto · ' + c.name, 'Combien de jours sur place ?', `<div class="chips">${[1, 2, 3, 4, 5].map(n => `<button class="chip" data-n="${n}">${n} jour${n > 1 ? 's' : ''}</button>`).join('')}</div><p class="note">Je regroupe les incontournables proches par journée et j'ajoute un restaurant à côté de chaque journée.</p><button class="btn" id="bk">Retour</button>`, 'half');
  $('#bk').onclick = () => { sheetCtx = x; renderCity(); };
  $('#sb').querySelectorAll('[data-n]').forEach(b => b.onclick = async () => {
    const n = +b.dataset.n;
    $('#sb').innerHTML = '<div class="load">Préparation du programme…</div>';
    try {
      let mons = x.mons && x.monState === 'ok' ? x.mons : null;
      if (!mons) { const cur = curatedNear(c.lat, c.lon); const curL = cur ? cur[3].map((m, i) => ({ id: 'cur:' + cur[0] + i, name: m[0], type: m[3], lat: m[1], lon: m[2] })) : []; let d = []; try { d = await fetchMonuments(c.lat, c.lon, c.point ? 2000 : cityRadius(c)); } catch (e) {} mons = curL.concat(d.filter(m => !curL.some(k => km(k.lat, k.lon, m.lat, m.lon) < .15))); }
      const pick = mons.filter(m => km(c.lat, c.lon, m.lat, m.lon) < 15).slice(0, n * 3);
      if (!pick.length) throw 0;
      // regroupement simple : plus proche voisin puis découpage par jour
      const route = [pick.shift()];
      while (pick.length) { const l = route[route.length - 1]; let bi = 0, bd = 1e9; pick.forEach((m, i) => { const d = km(l.lat, l.lon, m.lat, m.lon); if (d < bd) { bd = d; bi = i; } }); route.push(pick.splice(bi, 1)[0]); }
      const per = Math.ceil(route.length / n);
      let restos = [];
      try { restos = await fetchRestos(c.lat, c.lon, 2000); } catch (e) {}
      const t = newTrip(c.name + ' en ' + n + ' jour' + (n > 1 ? 's' : ''));
      t.stops.push({ id: uid(), name: c.name, country: c.country || '', iso: c.iso || null, lat: c.lat, lon: c.lon, nights: n, places: [] });
      const st = t.stops[0], used = new Set();
      for (let dI = 0; dI < n; dI++) {
        const day = route.slice(dI * per, dI * per + per); if (!day.length) break;
        day.forEach(m => st.places.push({ id: m.id, name: m.name, kind: 'mon', type: m.type, lat: m.lat, lon: m.lon, day: dI + 1 }));
        const cy = day.reduce((a, m) => a + m.lat, 0) / day.length, cx = day.reduce((a, m) => a + m.lon, 0) / day.length;
        const r = restos.filter(r => r.kind === 'restaurant' && !used.has(r.id)).sort((a, b) => km(cy, cx, a.lat, a.lon) - km(cy, cx, b.lat, b.lon))[0];
        if (r) { used.add(r.id); st.places.push({ id: r.id, name: r.name, kind: 'res', type: restoSub(r), lat: r.lat, lon: r.lon, day: dI + 1 }); }
      }
      save(); openTrip(t); toast('Programme créé, modifiable à volonté');
    } catch (e) { $('#sb').innerHTML = '<p class="note">Pas assez de lieux trouvés pour proposer un programme ici.</p>'; }
  });
}

/* ---------- recherche ---------- */
const res = $('#res');
let searchT;
let remoteT;
$('#q').addEventListener('input', e => { clearTimeout(searchT); clearTimeout(remoteT); const v = e.target.value; searchT = setTimeout(() => search(v, false), 150); if (norm(v).length >= 3) remoteT = setTimeout(() => search(v, true), 900); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(e.target.value, true); } });
$('#q').addEventListener('blur', () => setTimeout(() => res.classList.remove('on'), 250));
async function search(v, remote) {
  if (remote && (document.activeElement !== $('#q') || $('#q').value !== v)) return;
  const n = norm(v);
  if (n.length < 2) { res.classList.remove('on'); return; }
  const loc = [];
  for (const k of Object.values(ISO)) if (norm(k).startsWith(n)) loc.push({ k: 'country', name: k, sub: 'Pays' });
  for (const c of CITIES) { if (loc.length > 9) break; if (norm(c.name).startsWith(n) || norm(c.en).startsWith(n)) loc.push({ k: 'city', c, name: c.name, sub: c.country }); }
  let items = loc.slice(0, 10);
  const draw = () => { res.innerHTML = items.length ? items.map((it, i) => `<button data-r="${i}"><span>${esc(it.name)}</span><small>${esc(it.sub)}</small></button>`).join('') + (remote ? '' : '<button data-more="1"><span>Chercher partout dans le monde…</span><small>Entrée</small></button>') : '<button disabled><span>Aucun résultat</span></button>'; res.classList.add('on');
    res.querySelectorAll('[data-r]').forEach(b => b.onmousedown = b.onclick = ev => { ev.preventDefault(); choose(items[+b.dataset.r]); });
    res.querySelectorAll('[data-more]').forEach(b => b.onmousedown = b.onclick = ev => { ev.preventDefault(); search(v, true); }); };
  draw();
  if (remote) {
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=' + LANG + '&q=' + encodeURIComponent(v)).then(r => r.json());
      items = items.concat(r.map(p => ({ k: 'place', name: p.name || p.display_name.split(',')[0], sub: p.display_name.split(',').slice(1, 3).join(',').trim(), lat: +p.lat, lon: +p.lon, type: p.addresstype || p.type })));
      draw();
    } catch (e) { toast('Recherche mondiale indisponible'); }
  }
}
function choose(it) {
  clearTimeout(remoteT); clearTimeout(searchT);
  $('#q').value = ''; $('#q').blur(); res.classList.remove('on');
  let c;
  if (it.k === 'country') { const f = COUNTRIES.features.find(f => f.properties.n === it.name); spinning = false; if (planCountry) { planCountry = false; return countryPlan(f.properties); } return openCountry(f.properties); }
  if (it.k === 'city') c = it.c;
  else { const nc = nearestCity(it.lat, it.lon, 3); c = nc && /city|town|village|municipality/.test(it.type) ? nc : { id: 'pl|' + it.lat.toFixed(4) + ',' + it.lon.toFixed(4), name: it.name, country: it.sub, iso: nearestCity(it.lat, it.lon, 200)?.iso || null, lat: it.lat, lon: it.lon, pop: /city/.test(it.type) ? 1e6 : 0, point: !/city|town|village|municipality/.test(it.type) }; }
  if (addStopFor) { const t = addStopFor; addStopFor = null; addStop(t, c); return openTrip(t); }
  openCity(c);
}

/* ---------- onglets ---------- */
function setTab(t, silent) {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  if (silent) return;
  if (t !== 'trips') clearTrip();
  if (t === 'trips') tripsSheet();
  else if (t === 'visited') visitedSheet();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { if (b.dataset.t === 'map') { sheet.className = 'sheet'; sheetCtx = null; clearPois(); clearTrip(); setTab('map', true); } else setTab(b.dataset.t); });

(async () => { for (const w of [0, 1500, 4000]) { if (w) await new Promise(r => setTimeout(r, w)); try { await loadData(); return; } catch (e) {} } toast('Chargement des données impossible, rechargez la page'); })();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
