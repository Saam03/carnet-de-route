{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
const fmtD = k => k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : (k < 10 ? k.toFixed(1).replace('.0', '').replace('.', ',') : Math.round(k)) + ' km';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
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

/* ---------- carte ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)').matches;
if (dark) document.documentElement.dataset.dark = '';
const map = L.map('map', { zoomControl: false, worldCopyJump: true, minZoom: 2, preferCanvas: true }).setView([38, 12], innerWidth > 900 ? 3 : 2);
// Fond de carte vectoriel OpenFreeMap (gratuit, sans clé), repli sur les tuiles OpenStreetMap
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const rasterFallback = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM_ATTR }).addTo(map);
try {
  if (!L.maplibreGL || !window.maplibregl || !maplibregl.supported || (maplibregl.supported && !maplibregl.supported())) throw 0;
  const gl = L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/' + (dark ? 'dark' : 'liberty'), attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> ' + OSM_ATTR }).addTo(map);
  const m = gl.getMaplibreMap();
  m.on('styledata', () => { try { m.getStyle().layers.forEach(l => { if (l.type === 'symbol' && l.layout && l.layout['text-field']) m.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']]); }); } catch (e) {} });
  m.on('error', e => { if (/style|Failed to fetch/i.test(e?.error?.message || '') && !window._fb) { window._fb = 1; map.removeLayer(gl); rasterFallback(); } });
} catch (e) { rasterFallback(); }
const renderer = L.canvas({ padding: .3 });
const cityLayer = L.layerGroup().addTo(map);
const poiLayer = L.layerGroup().addTo(map);
const tripLayer = L.layerGroup().addTo(map);
let meMarker = null, me = null;

let CITIES = [], COUNTRIES = null, countryLayer = null, ISO = {};
const cityObj = r => ({ id: r[0] + '|' + r[2], name: FR[r[0]] || r[0], en: r[0], iso: r[2], country: ISO[r[2]] || r[1], lat: r[3], lon: r[4], pop: r[5], cap: r[6] });

function countryStyle(f) {
  const v = visitedIsos().has(f.properties.iso);
  return { renderer, weight: v ? 1.5 : 0, color: '#ff5a3c', opacity: v ? .7 : 0, fillColor: '#ff5a3c', fillOpacity: v ? .16 : .001 };
}
function visitedIsos() {
  const s = new Set();
  Object.values(S.cities).forEach(c => c.iso && s.add(c.iso));
  Object.values(S.places).forEach(p => p.iso && s.add(p.iso));
  return s;
}
let skipMapClick = false;
async function loadData() {
  const [c, k] = await Promise.all([fetch('data/countries.json').then(r => r.json()), fetch('data/cities.json').then(r => r.json())]);
  COUNTRIES = c;
  c.features.forEach(f => { ISO[f.properties.iso] = f.properties.n; });
  CITIES = k.map(cityObj);
  countryLayer = L.geoJSON(c, { style: countryStyle, onEachFeature: (f, l) => l.on('click', e => { if ((map.getZoom() <= 4 || planCountry) && mode !== 'pick') { skipMapClick = true; if (planCountry) { planCountry = false; countryPlan(f.properties); } else openCountry(f.properties, e.latlng); } }) }).addTo(map);
  countryLayer.bringToBack();
  drawCities();
}
function cityLimit(z) { return z <= 2 ? 70 : z <= 3 ? 180 : z <= 4 ? 450 : z <= 5 ? 1000 : z <= 6 ? 1800 : 99999; }
function drawCities() {
  cityLayer.clearLayers();
  const b = map.getBounds().pad(.2), z = map.getZoom(), lim = cityLimit(z);
  let n = 0, labels = 0;
  for (let i = 0; i < CITIES.length && n < lim; i++) {
    const c = CITIES[i];
    if (!b.contains([c.lat, c.lon]) && !b.contains([c.lat, c.lon + 360]) && !b.contains([c.lat, c.lon - 360])) continue;
    n++;
    const v = !!S.cities[c.id];
    const m = L.circleMarker([c.lat, c.lon], { renderer, radius: v ? 7 : (c.cap || i < 40 ? 5 : 4), weight: 2, color: '#fff', fillColor: v ? '#ff5a3c' : '#0f6e7a', fillOpacity: .9 });
    m.on('click', () => { skipMapClick = true; openCity(c); });
    m.bindTooltip(c.name, { direction: 'top', className: 'clabel', offset: [0, -6] });
    cityLayer.addLayer(m);
  }
  if (countryLayer) countryLayer.setStyle(countryStyle);
}
map.on('moveend', drawCities);

let mode = null, pickCb = null;
map.on('click', e => {
  if (skipMapClick) { skipMapClick = false; return; }
  if (mode === 'pick' && pickCb) { const cb = pickCb; mode = null; pickCb = null; cb(e.latlng); return; }
  if (map.getZoom() >= 11) openPoint(e.latlng.lat, e.latlng.lng);
});

/* ---------- feuille ---------- */
const sheet = $('#sheet');
let sheetCtx = null;
function openSheet(title, sub, html, size = 'half') {
  $('#st').textContent = title; $('#ss').textContent = sub || '';
  $('#sb').innerHTML = html; $('#sb').scrollTop = 0;
  sheet.className = 'sheet on ' + size;
}
function closeSheet() { sheet.className = 'sheet'; sheetCtx = null; poiLayer.clearLayers(); setTab('map'); }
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
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function overpass(q) {
  const ck = 'op:' + q;
  try { const c = JSON.parse(localStorage.getItem(ck)); if (c && Date.now() - c.t < 7 * 864e5) return c.d; } catch (e) {}
  let err;
  for (const url of OVERPASS) {
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      clearTimeout(tm);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const d = j.elements.map(e => ({ id: e.type[0] + e.id, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, t: e.tags || {} })).filter(e => e.lat != null);
      try { localStorage.setItem(ck, JSON.stringify({ t: Date.now(), d })); } catch (e) { pruneCache(); }
      return d;
    } catch (e) { err = e; }
  }
  throw err;
}
function pruneCache() { try { Object.keys(localStorage).filter(k => k.startsWith('op:')).forEach(k => localStorage.removeItem(k)); } catch (e) {} }

const pname = t => t['name:fr'] || t.name;
const TYPES = { attraction: 'Attraction', museum: 'Musée', viewpoint: 'Point de vue', gallery: 'Galerie', zoo: 'Zoo', theme_park: 'Parc', monument: 'Monument', castle: 'Château', memorial: 'Mémorial', ruins: 'Ruines', archaeological_site: 'Site archéologique', palace: 'Palais', fort: 'Fort', city_gate: 'Porte', church: 'Église', monastery: 'Monastère', cathedral: 'Cathédrale', place_of_worship: 'Lieu de culte' };
function monType(t) { return TYPES[t.historic] || TYPES[t.tourism] || TYPES[t.building] || TYPES[t.amenity] || 'Lieu'; }
function monScore(t) { let s = 0; if (t.wikipedia) s += 2; if (t.tourism === 'attraction') s += 2; if (t.tourism === 'museum') s += 1.5; if (t.heritage) s += 2; if (/castle|palace|cathedral|archaeological/.test(t.historic + t.building)) s += 1; if (t.tourism === 'viewpoint') s += .5; if (t['name:fr']) s += .5; return s; }
async function fetchMonuments(lat, lon, r) {
  const a = `(around:${r},${lat},${lon})`;
  const q = `[out:json][timeout:25];(nwr["tourism"~"^(attraction|museum|viewpoint|gallery|zoo|theme_park)$"]["name"]["wikidata"]${a};nwr["historic"~"^(monument|castle|memorial|ruins|archaeological_site|palace|fort|city_gate|church|monastery)$"]["name"]["wikidata"]${a};nwr["amenity"="place_of_worship"]["wikipedia"]["building"~"cathedral|mosque|temple|basilica|church"]${a};);out center tags 250;`;
  const d = await overpass(q);
  const seen = new Set();
  return d.map(e => ({ id: e.id, name: pname(e.t), type: monType(e.t), lat: e.lat, lon: e.lon, score: monScore(e.t), wiki: e.t.wikipedia, web: e.t.website }))
    .sort((x, y) => y.score - x.score).filter(m => { const k = norm(m.name); if (seen.has(k)) return false; seen.add(k); return true; });
}
const CUIS = { italian:'Italien',pizza:'Pizza',french:'Français',burger:'Burgers',japanese:'Japonais',sushi:'Sushi',ramen:'Ramen',chinese:'Chinois',indian:'Indien',mexican:'Mexicain',thai:'Thaï',vietnamese:'Vietnamien',kebab:'Kebab',lebanese:'Libanais',greek:'Grec',spanish:'Espagnol',tapas:'Tapas',korean:'Coréen',american:'Américain',seafood:'Fruits de mer',fish:'Poisson',vegetarian:'Végétarien',vegan:'Vegan',coffee_shop:'Café',sandwich:'Sandwichs',regional:'Cuisine locale',asian:'Asiatique',turkish:'Turc',moroccan:'Marocain',african:'Africain',portuguese:'Portugais',steak_house:'Grill',bbq:'Barbecue',chicken:'Poulet',crepe:'Crêpes',bakery:'Boulangerie',ice_cream:'Glaces',breakfast:'Petit-déjeuner',brunch:'Brunch',international:'International',mediterranean:'Méditerranéen',middle_eastern:'Moyen-Orient',german:'Allemand',british:'Britannique',peruvian:'Péruvien',brazilian:'Brésilien',argentinian:'Argentin',ethiopian:'Éthiopien',falafel:'Falafel',noodle:'Nouilles',dumpling:'Raviolis',tea:'Thé',cake:'Pâtisserie',donut:'Donuts',fine_dining:'Gastronomique',georgian:'Géorgien',russian:'Russe',polish:'Polonais',austrian:'Autrichien',czech:'Tchèque',hungarian:'Hongrois',italian_pizza:'Pizza',hawaiian:'Hawaïen',poke:'Poké',bagel:'Bagels',hot_dog:'Hot-dogs',fish_and_chips:'Fish & chips',syrian:'Syrien',persian:'Persan',israeli:'Israélien',taiwanese:'Taïwanais',indonesian:'Indonésien',malaysian:'Malaisien',filipino:'Philippin',caribbean:'Caribéen',cuban:'Cubain',tex_mex:'Tex-Mex',creole:'Créole' };
const KIND = { restaurant: 'Restaurant', fast_food: 'Restauration rapide', cafe: 'Café' };
function estBudget(t) { if (/fine_dining/.test(t.cuisine || '') || t.michelin || t.stars) return 3; if (t.amenity === 'fast_food' || t.amenity === 'cafe' || t.amenity === 'food_court') return 1; return 2; }
async function fetchRestos(lat, lon, r) {
  const q = `[out:json][timeout:25];nwr["amenity"~"^(restaurant|fast_food|cafe)$"]["name"](around:${r},${lat},${lon});out center tags 500;`;
  const d = await overpass(q);
  return d.map(e => {
    const cu = (e.t.cuisine || '').split(';').map(s => s.trim().toLowerCase()).filter(Boolean);
    return { id: e.id, name: pname(e.t), kind: e.t.amenity, cuisines: cu, est: estBudget(e.t), lat: e.lat, lon: e.lon, web: e.t.website || e.t['contact:website'], hours: e.t.opening_hours, veg: e.t['diet:vegetarian'] === 'yes' || e.t['diet:vegan'] === 'yes' };
  });
}
const budgetOf = r => S.budget[r.id] || r.est;

/* ---------- fiche ville ---------- */
function curatedNear(lat, lon) {
  let best = null, bd = 30;
  for (const c of window.CURATED) { const d = km(lat, lon, c[1], c[2]); if (d < bd) { bd = d; best = c; } }
  return best;
}
function cityRadius(c) { return c.pop >= 5e6 ? 9000 : c.pop >= 1e6 ? 6000 : c.pop ? 4000 : 3000; }
function openCountry(p, ll) {
  const list = CITIES.filter(c => c.iso === p.iso).slice(0, 40);
  sheetCtx = { kind: 'country' };
  const v = list.filter(c => S.cities[c.id]).length;
  openSheet(p.n, `${list.length} ville${list.length > 1 ? 's' : ''} principales · ${v} visitée${v > 1 ? 's' : ''}`,
    list.length ? `<ul class="list">${list.map((c, i) => `<li class="item" data-c="${i}"><div class="ic${c.cap ? ' star' : ''}">${c.cap ? 'Cap' : esc(c.name[0])}</div><div><h3>${esc(c.name)}</h3><p>${c.pop ? (c.pop / 1e6 >= 1 ? (c.pop / 1e6).toFixed(1).replace('.', ',') + ' M hab.' : Math.round(c.pop / 1e3) + ' k hab.') : ''}</p></div><div class="meta">${S.cities[c.id] ? '<span class="tick on">✓</span>' : ''}</div></li>`).join('')}</ul>` : '<p class="empty">Aucune grande ville dans la base. Utilisez la recherche.</p>');
  $('#sb').insertAdjacentHTML('afterbegin', `<button class="btn pri" id="cplan" style="width:100%;justify-content:center;margin-bottom:6px">Proposer un voyage dans ce pays</button>`);
  $('#cplan').onclick = () => countryPlan(p);
  $('#sb').querySelectorAll('[data-c]').forEach(li => li.onclick = () => openCity(list[+li.dataset.c]));
  if (ll) map.flyTo(ll, Math.max(map.getZoom(), 4), { duration: .6 });
}
function openPoint(lat, lon) {
  openCity({ id: 'pt|' + lat.toFixed(4) + ',' + lon.toFixed(4), name: 'Point choisi', country: lat.toFixed(4) + ', ' + lon.toFixed(4), lat, lon, pop: 0, point: true });
}
function openCity(c, tab = 'mon') {
  sheetCtx = { kind: 'city', c, tab, mons: null, restos: null, ref: { lat: c.lat, lon: c.lon, label: 'du centre' }, radius: 1000, cuisine: '', budgets: new Set(), sort: 'dist', fetchedR: 0 };
  map.flyTo([c.lat, c.lon], Math.max(map.getZoom(), c.point ? map.getZoom() : 12), { duration: .8 });
  setTab('map', true);
  renderCity();
  loadMons();
}
function renderCity() {
  const x = sheetCtx, c = x.c, v = S.cities[c.id];
  const head = `<div class="row">
    ${c.point ? '' : `<button class="btn sm ${v ? 'stamp' : ''}" id="visit">${v ? '✓ Visité le ' + fmtDate(v.date) : 'J\'y suis allé'}</button>`}
    <button class="btn sm" id="addtrip">+ Voyage</button>
    <button class="btn sm" id="auto">Programme auto</button></div>
    <div class="seg" role="tablist"><button data-s="mon" aria-selected="${x.tab === 'mon'}">Incontournables</button><button data-s="res" aria-selected="${x.tab === 'res'}">Restaurants</button></div>
    <div id="pane"></div>`;
  openSheet(c.name, c.country + (c.iso && S.cities[c.id] ? '' : ''), head, sheet.classList.contains('full') ? 'full' : 'half');
  if (!c.point) $('#visit').onclick = () => { toggleCity(c); renderCity(); };
  $('#addtrip').onclick = () => pickTrip(t => { addStop(t, c); });
  $('#auto').onclick = () => autoPlan(c);
  $('#sb').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { x.tab = b.dataset.s; renderCity(); if (x.tab === 'res' && !x.restos) loadRestos(); });
  renderPane();
}
function renderPane() { sheetCtx.tab === 'mon' ? renderMons() : renderRestos(); }
async function loadMons() {
  const x = sheetCtx;
  const cur = curatedNear(x.c.lat, x.c.lon);
  const curL = cur ? cur[3].map((m, i) => ({ id: 'cur:' + cur[0] + i, name: m[0], type: m[3], lat: m[1], lon: m[2], star: true })) : [];
  x.mons = curL; x.monState = 'loading'; renderPane();
  try {
    const d = await fetchMonuments(x.c.lat, x.c.lon, x.c.point ? 2000 : cityRadius(x.c));
    if (sheetCtx !== x) return;
    const extra = d.filter(m => !curL.some(k => km(k.lat, k.lon, m.lat, m.lon) < .15 || norm(k.name) === norm(m.name))).slice(0, 40);
    x.mons = curL.concat(extra); x.monState = 'ok';
  } catch (e) { if (sheetCtx !== x) return; x.monState = 'err'; }
  if (x.tab === 'mon') renderPane();
}
function placeTick(p, kind) { const on = !!S.places[p.id]; return `<button class="tick${on ? ' on' : ''}" data-v="${esc(p.id)}" aria-label="${on ? 'Visité' : 'Marquer visité'}">✓</button>`; }
function bindItems(list, kind) {
  const pane = $('#pane');
  pane.querySelectorAll('[data-v]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const p = list.find(q => q.id === b.dataset.v); togglePlace(p, kind); b.classList.toggle('on', !!S.places[p.id]); });
  pane.querySelectorAll('[data-add]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const p = list.find(q => q.id === b.dataset.add); pickTrip(t => addPlaceToTrip(t, sheetCtx.c, p, kind)); });
  pane.querySelectorAll('[data-i]').forEach(li => li.onclick = () => { const p = list.find(q => q.id === li.dataset.i); focusPoi(p, kind); });
}
function focusPoi(p, kind) {
  map.flyTo([p.lat, p.lon], 17, { duration: .6 });
  const lines = [`<b>${esc(p.name)}</b>`, esc(kind === 'res' ? restoSub(p) : p.type)];
  if (p.hours) lines.push('<small>' + esc(p.hours) + '</small>');
  const links = [];
  if (p.wiki) { const [lg, ...t] = p.wiki.split(':'); links.push(`<a href="https://${encodeURIComponent(lg)}.wikipedia.org/wiki/${encodeURIComponent(t.join(':'))}" target="_blank" rel="noopener">Wikipédia</a>`); }
  if (p.web && /^https?:\/\//.test(p.web)) links.push(`<a href="${esc(p.web)}" target="_blank" rel="noopener">Site</a>`);
  links.push(`<a href="https://maps.apple.com/?daddr=${p.lat},${p.lon}" target="_blank" rel="noopener">Itinéraire</a>`);
  L.popup({ offset: [0, -4] }).setLatLng([p.lat, p.lon]).setContent(lines.join('<br>') + '<br>' + links.join(' · ')).openOn(map);
  if (sheet.classList.contains('full')) sheet.classList.replace('full', 'half');
}
function drawPois(list, color) {
  poiLayer.clearLayers();
  list.forEach(p => { const m = L.circleMarker([p.lat, p.lon], { renderer, radius: 6, weight: 2, color: '#fff', fillColor: S.places[p.id] ? '#ff5a3c' : color, fillOpacity: 1 }); m.on('click', () => { skipMapClick = true; focusPoi(p, color === '#13202b' ? 'res' : 'mon'); }); poiLayer.addLayer(m); });
  if (sheetCtx?.ref && sheetCtx.tab === 'res') poiLayer.addLayer(L.circle([sheetCtx.ref.lat, sheetCtx.ref.lon], { renderer, radius: sheetCtx.radius, color: '#0f6e7a', weight: 1, fillOpacity: .04, interactive: false }));
}
function renderMons() {
  const x = sheetCtx, list = x.mons || [];
  const st = x.monState === 'loading' ? '<div class="load">Recherche des lieux sur OpenStreetMap…</div>' : x.monState === 'err' ? '<p class="note">Impossible de joindre OpenStreetMap (réseau ?). Réessayez plus tard.</p>' : '';
  $('#pane').innerHTML = (list.length ? `<ul class="list">${list.map((m, i) => `<li class="item" data-i="${esc(m.id)}"><div class="ic${m.star ? ' star' : ''}">${m.star ? '★' : i + 1}</div><div><h3>${esc(m.name)}</h3><p>${esc(m.type)}${m.star ? ' · incontournable' : ''}</p></div><div class="meta"><span class="dist">${fmtD(km(x.c.lat, x.c.lon, m.lat, m.lon))}</span><div class="row">${'<button class="tick" data-add="' + esc(m.id) + '" aria-label="Ajouter au voyage">+</button>'}${placeTick(m)}</div></div></li>`).join('')}</ul>` : (x.monState === 'ok' ? '<p class="empty">Aucun monument référencé ici.</p>' : '')) + st +
    (list.length ? '<p class="note">★ sélection de la rédaction, le reste vient d\'OpenStreetMap et Wikidata, classé par notoriété. ✓ = visité, + = ajouter à un voyage.</p>' : '');
  bindItems(list, 'mon');
  drawPois(list, '#0f6e7a');
}
function restoSub(r) { return [KIND[r.kind] || 'Restaurant', ...r.cuisines.slice(0, 2).map(k => CUIS[k] || k.replace(/_/g, ' '))].join(' · '); }
async function loadRestos() {
  const x = sheetCtx, need = Math.max(x.radius, 1000);
  if (x.restos && x.fetchedR >= need && x.fetchedRef === x.ref) return renderPane();
  x.resState = 'loading'; renderPane();
  try {
    const d = await fetchRestos(x.ref.lat, x.ref.lon, need);
    if (sheetCtx !== x) return;
    x.restos = d; x.fetchedR = need; x.fetchedRef = x.ref; x.resState = 'ok';
  } catch (e) { if (sheetCtx !== x) return; x.resState = 'err'; }
  if (x.tab === 'res') renderPane();
}
const price = n => '€'.repeat(n) + '<i>' + '€'.repeat(3 - n) + '</i>';
function renderRestos() {
  const x = sheetCtx;
  const all = (x.restos || []).map(r => ({ ...r, d: km(x.ref.lat, x.ref.lon, r.lat, r.lon) })).filter(r => r.d * 1000 <= x.radius);
  const cnt = {};
  all.forEach(r => r.cuisines.forEach(k => cnt[k] = (cnt[k] || 0) + 1));
  const cuisines = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 40);
  let list = all.filter(r => (!x.cuisine || (x.cuisine === 'veg' ? r.veg || r.cuisines.some(k => /veg/.test(k)) : r.cuisines.includes(x.cuisine))) && (!x.budgets.size || x.budgets.has(budgetOf(r))));
  list.sort(x.sort === 'dist' ? (a, b) => a.d - b.d : x.sort === 'cheap' ? (a, b) => budgetOf(a) - budgetOf(b) || a.d - b.d : x.sort === 'exp' ? (a, b) => budgetOf(b) - budgetOf(a) || a.d - b.d : (a, b) => a.name.localeCompare(b.name, 'fr'));
  const shown = list.slice(0, 120);
  $('#pane').innerHTML = `
    <div class="chips scrollx" aria-label="Distance depuis">
      <button class="chip" data-ref="c" aria-pressed="${x.ref.label === 'du centre'}">Depuis le centre</button>
      <button class="chip" data-ref="me" aria-pressed="${x.ref.label === 'de ma position'}">Ma position</button>
      <button class="chip" data-ref="pick" aria-pressed="${x.ref.label === 'du point choisi'}">Point sur la carte</button>
    </div>
    <div class="filters">
      <label>Distance max<select id="fr">${[[300, '300 m'], [500, '500 m'], [1000, '1 km'], [2000, '2 km'], [3000, '3 km']].map(([v, l]) => `<option value="${v}" ${x.radius === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Trier par<select id="fs"><option value="dist">Distance</option><option value="cheap">Moins cher</option><option value="exp">Plus chic</option><option value="name">Nom</option></select></label>
      <label style="grid-column:1/-1">Type de cuisine<select id="fc"><option value="">Toutes</option><option value="veg">Végétarien / vegan</option>${cuisines.map(([k, n]) => `<option value="${esc(k)}" ${x.cuisine === k ? 'selected' : ''}>${esc(CUIS[k] || k.replace(/_/g, ' '))} (${n})</option>`).join('')}</select></label>
    </div>
    <div class="chips" aria-label="Budget">${[1, 2, 3].map(b => `<button class="chip" data-b="${b}" aria-pressed="${x.budgets.has(b)}">${'€'.repeat(b)}</button>`).join('')}</div>
    ${x.resState === 'loading' ? '<div class="load">Recherche des restaurants…</div>' : x.resState === 'err' ? '<p class="note">Impossible de joindre OpenStreetMap. Réessayez.</p>' : ''}
    ${x.resState === 'ok' ? `<p class="note">${list.length} adresse${list.length > 1 ? 's' : ''} à moins de ${fmtD(x.radius / 1000)} ${x.ref.label}${list.length > 120 ? ' (120 premières)' : ''}.</p>` : ''}
    <ul class="list">${shown.map(r => `<li class="item" data-i="${esc(r.id)}"><div class="ic">${esc((CUIS[r.cuisines[0]] || r.name)[0].toUpperCase())}</div><div><h3>${esc(r.name)}</h3><p>${esc(restoSub(r))}</p></div><div class="meta"><span class="dist">${fmtD(r.d)}</span><button class="price chip" data-p="${esc(r.id)}" aria-label="Budget, toucher pour corriger">${price(budgetOf(r))}</button><div class="row"><button class="tick" data-add="${esc(r.id)}" aria-label="Ajouter au voyage">+</button>${placeTick(r)}</div></div></li>`).join('')}</ul>
    ${x.resState === 'ok' && !list.length ? '<p class="empty">Rien avec ces filtres. Élargissez la distance.</p>' : ''}
    <p class="note">Budget estimé d'après le type d'adresse (OpenStreetMap ne donne presque jamais les prix). Touchez le prix pour le corriger : votre choix est gardé.</p>`;
  $('#fs').value = x.sort;
  $('#fr').onchange = e => { x.radius = +e.target.value; x.radius > x.fetchedR ? loadRestos() : renderPane(); };
  $('#fs').onchange = e => { x.sort = e.target.value; renderPane(); };
  $('#fc').onchange = e => { x.cuisine = e.target.value; renderPane(); };
  $('#pane').querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const v = +b.dataset.b; x.budgets.has(v) ? x.budgets.delete(v) : x.budgets.add(v); renderPane(); });
  $('#pane').querySelectorAll('[data-p]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = all.find(q => q.id === b.dataset.p); S.budget[r.id] = budgetOf(r) % 3 + 1; save(); b.innerHTML = price(S.budget[r.id]); });
  $('#pane').querySelectorAll('[data-ref]').forEach(b => b.onclick = () => setRef(b.dataset.ref));
  bindItems(shown, 'res');
  drawPois(shown, '#13202b');
}
function setRef(k) {
  const x = sheetCtx;
  if (k === 'c') { x.ref = { lat: x.c.lat, lon: x.c.lon, label: 'du centre' }; loadRestos(); }
  else if (k === 'me') locateMe(p => { if (sheetCtx !== x) return; x.ref = { lat: p.lat, lon: p.lon, label: 'de ma position' }; loadRestos(); });
  else { mode = 'pick'; toast('Touchez la carte pour choisir le point'); sheet.classList.replace('full', 'half'); pickCb = ll => { if (sheetCtx !== x) return; x.ref = { lat: ll.lat, lon: ll.lng, label: 'du point choisi' }; loadRestos(); }; }
}

/* ---------- visites ---------- */
function toggleCity(c) {
  if (S.cities[c.id]) delete S.cities[c.id];
  else { S.cities[c.id] = { name: c.name, country: c.country, iso: c.iso, lat: c.lat, lon: c.lon, date: today() }; toast('Tampon ajouté : ' + c.name); }
  save(); drawCities();
}
function togglePlace(p, kind) {
  if (S.places[p.id]) delete S.places[p.id];
  else { const c = sheetCtx?.c; S.places[p.id] = { name: p.name, kind, type: kind === 'res' ? restoSub(p) : p.type, lat: p.lat, lon: p.lon, city: c && !c.point ? c.name : '', iso: c?.iso || nearestCity(p.lat, p.lon)?.iso, date: today() }; toast('Marqué comme visité'); }
  save();
  if (countryLayer) countryLayer.setStyle(countryStyle);
}
function nearestCity(lat, lon, max = 60) { let b = null, bd = max; for (const c of CITIES) { const d = km(lat, lon, c.lat, c.lon); if (d < bd) { bd = d; b = c; } } return b && { ...b, d: bd }; }

function locateMe(cb) {
  if (!navigator.geolocation) return toast('Géolocalisation indisponible');
  $('#locate').classList.add('on');
  navigator.geolocation.getCurrentPosition(pos => {
    me = { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy };
    if (meMarker) map.removeLayer(meMarker);
    meMarker = L.layerGroup([L.circle([me.lat, me.lon], { renderer, radius: me.acc, weight: 0, fillColor: '#2f7cf6', fillOpacity: .12, interactive: false }), L.circleMarker([me.lat, me.lon], { renderer, radius: 8, weight: 3, color: '#fff', fillColor: '#2f7cf6', fillOpacity: 1 })]).addTo(map);
    cb(me);
  }, err => { $('#locate').classList.remove('on'); toast(err.code === 1 ? 'Autorisez la localisation dans Réglages > Safari' : 'Position introuvable'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}
$('#locate').onclick = () => locateMe(p => { map.flyTo([p.lat, p.lon], 15); });

async function hereSheet() {
  locateMe(async p => {
    map.flyTo([p.lat, p.lon], 16);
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

function visitedSheet() {
  sheetCtx = { kind: 'visited' }; setTab('visited', true);
  const cs = Object.entries(S.cities).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || ''));
  const ps = Object.entries(S.places).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || ''));
  const isos = visitedIsos();
  openSheet('Mes tampons', 'Les lieux où vous êtes allé', `
    <div class="stats"><div><b>${isos.size}</b><span>pays</span></div><div><b>${cs.length}</b><span>villes</span></div><div><b>${ps.length}</b><span>lieux</span></div></div>
    <button class="btn pri" id="here" style="width:100%;justify-content:center;margin-top:10px">Je suis ici : marquer un lieu</button>
    <h4>Villes</h4>${cs.length ? `<ul class="list">${cs.map(([id, c]) => `<li class="item" data-go="${esc(id)}"><div class="ic star">${esc(c.name[0])}</div><div><h3>${esc(c.name)}</h3><p>${esc(c.country || '')} · ${fmtDate(c.date)}</p></div><div class="meta"><button class="tick on" data-rc="${esc(id)}" aria-label="Retirer">✓</button></div></li>`).join('')}</ul>` : '<p class="note">Aucune ville pour l\'instant. Ouvrez une ville sur la carte ou utilisez « Je suis ici ».</p>'}
    <h4>Lieux</h4>${ps.length ? `<ul class="list">${ps.map(([id, p]) => `<li class="item" data-gp="${esc(id)}"><div class="ic">${p.kind === 'res' ? 'R' : 'M'}</div><div><h3>${esc(p.name)}</h3><p>${esc([p.type, p.city].filter(Boolean).join(' · '))} · ${fmtDate(p.date)}</p></div><div class="meta"><button class="tick on" data-rp="${esc(id)}" aria-label="Retirer">✓</button></div></li>`).join('')}</ul>` : '<p class="note">Aucun lieu coché.</p>'}`, 'full');
  $('#here').onclick = hereSheet;
  $('#sb').querySelectorAll('[data-rc]').forEach(b => b.onclick = ev => { ev.stopPropagation(); delete S.cities[b.dataset.rc]; save(); drawCities(); visitedSheet(); });
  $('#sb').querySelectorAll('[data-rp]').forEach(b => b.onclick = ev => { ev.stopPropagation(); delete S.places[b.dataset.rp]; save(); visitedSheet(); });
  $('#sb').querySelectorAll('[data-go]').forEach(li => li.onclick = () => { const c = S.cities[li.dataset.go]; const full = CITIES.find(k => k.id === li.dataset.go); openCity(full || { ...c, id: li.dataset.go }); });
  $('#sb').querySelectorAll('[data-gp]').forEach(li => li.onclick = () => { const p = S.places[li.dataset.gp]; sheet.classList.replace('full', 'half'); focusPoi({ ...p, id: li.dataset.gp }, p.kind); });
}

/* ---------- voyages ---------- */
const uid = () => Math.random().toString(36).slice(2, 9);
function newTrip(name) { const t = { id: uid(), name: name || 'Nouveau voyage', start: '', stops: [] }; S.trips.unshift(t); save(); return t; }
function addStop(t, c, nights = 2) {
  t.stops.push({ id: uid(), name: c.name, country: c.country || '', iso: c.iso || null, lat: c.lat, lon: c.lon, nights, places: [] }); save();
  toast(c.name + ' ajouté à « ' + t.name + ' »');
}
function addPlaceToTrip(t, c, p, kind) {
  let st = t.stops.find(s => km(s.lat, s.lon, p.lat, p.lon) < 40);
  if (!st) { addStop(t, c.point ? { name: p.name, lat: p.lat, lon: p.lon } : c); st = t.stops[t.stops.length - 1]; }
  if (!st.places.some(q => q.id === p.id)) st.places.push({ id: p.id, name: p.name, kind, type: kind === 'res' ? restoSub(p) : p.type, lat: p.lat, lon: p.lon, day: 0 });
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
  tripLayer.clearLayers();
  if (!stops.length) return;
  const ll = stops.map(s => [s.lat, s.lon]);
  if (ll.length > 1) tripLayer.addLayer(L.polyline(ll, { renderer, color: '#ff5a3c', weight: 3, dashArray: '6 8' }));
  stops.forEach((s, i) => tripLayer.addLayer(L.marker([s.lat, s.lon], { icon: L.divIcon({ className: 'pinlbl', html: `<div class="pin" style="background:#ff5a3c"></div><span>${i + 1}. ${esc(s.name)}</span>`, iconSize: [14, 14], iconAnchor: [7, 7] }) })));
  map.flyToBounds(L.latLngBounds(ll).pad(.4), { maxZoom: 11, duration: .8, paddingBottomRight: [0, innerHeight * .4] });
}
function tripsSheet() {
  sheetCtx = { kind: 'trips' }; setTab('trips', true); tripLayer.clearLayers();
  openSheet('Voyages', 'Vos projets et des idées de parcours', `
    <div class="row"><button class="btn pri" id="nt">+ Créer un voyage</button><button class="btn pri" id="cp">Plan selon un pays</button><button class="btn" id="imp">Importer d'un ami</button></div>
    <h4>Mes voyages</h4>
    ${S.trips.length ? S.trips.map((t, i) => `<div class="card" data-t="${i}" role="button"><h3>${esc(t.name)}</h3><p>${t.stops.map(s => esc(s.name)).join(' → ') || 'Aucune étape'}${t.start ? ' · départ ' + fmtDate(t.start) : ''}</p></div>`).join('') : '<p class="note">Pas encore de voyage. Créez-en un, ou partez d\'une idée ci-dessous.</p>'}
    <h4>Idées de voyages</h4>
    ${window.TRIPS.map((t, i) => `<div class="card" data-s="${i}" role="button"><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p><p>${t[2].map(s => esc(s[0]) + ' ' + s[3] + ' n.').join(' → ')}</p></div>`).join('')}`, 'full');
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
    <div class="row"><button class="btn pri" id="use">Ajouter à mes voyages</button><button class="btn" id="bk">Retour</button></div>`, 'half');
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
    ${stops.length ? `<div class="card"><h3>${esc(plan[0])}</h3><p>${esc(plan[1])}</p><ol class="stops">${stops.map(s => `<li><span class="n">${esc(s[0])}<small>${s[3]} nuit${s[3] > 1 ? 's' : ''}</small></span></li>`).join('')}</ol><div class="row"><button class="btn pri" id="see">Voir et ajouter</button></div></div>` : '<p class="note">Pas assez de villes dans la base pour ce pays. Créez le voyage à la main via la recherche.</p>'}
    ${ideas.length ? '<h4>Idées de voyages dans ce pays</h4>' + ideas.map((t, i) => `<div class="card" data-id="${i}" role="button"><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p></div>`).join('') : ''}
    <p class="note">Étapes choisies parmi les grandes villes et les incontournables du pays, espacées d'au moins 70 km et reliées dans l'ordre le plus court. Tout reste modifiable ensuite.</p>
    <button class="btn" id="bk">Retour</button>`, 'full');
  if (stops.length) { drawTrip(stops.map(s => ({ name: s[0], lat: s[1], lon: s[2] }))); $('#see').onclick = () => previewIdea(plan); }
  $('#sb').querySelectorAll('[data-d]').forEach(b => b.onclick = () => countryPlan(p, +b.dataset.d, pace));
  $('#sb').querySelectorAll('[data-pc]').forEach(b => b.onclick = () => countryPlan(p, days, +b.dataset.pc));
  $('#sb').querySelectorAll('[data-id]').forEach(b => b.onclick = () => previewIdea(ideas[+b.dataset.id]));
  $('#bk').onclick = tripsSheet;
}
function openTrip(t) {
  sheetCtx = { kind: 'trip', t }; setTab('trips', true);
  drawTrip(t.stops);
  const total = t.stops.reduce((a, s) => a + (+s.nights || 0), 0);
  let day = 0;
  const end = t.start && total ? (() => { const [y, m, d] = t.start.split('-').map(Number); const e = new Date(y, m - 1, d + total); return fmtDate(e.getFullYear() + '-' + String(e.getMonth() + 1).padStart(2, '0') + '-' + String(e.getDate()).padStart(2, '0')); })() : '';
  openSheet(t.name, `${t.stops.length} étape${t.stops.length > 1 ? 's' : ''} · ${total} nuit${total > 1 ? 's' : ''}${end ? ' · retour ' + end : ''}`, `
    <label class="field">Nom du voyage<input id="tn" value="${esc(t.name)}"></label>
    <label class="field">Date de départ<input id="td" type="date" value="${esc(t.start)}"></label>
    <h4>Étapes</h4>
    ${t.stops.length ? `<ol class="stops">${t.stops.map((s, i) => { const from = day; day += +s.nights || 0; const byDay = {}; s.places.forEach(p => (byDay[p.day || 0] ||= []).push(p)); return `<li style="flex-wrap:wrap"><span class="n" data-oc="${i}" role="button">${esc(s.name)}<small>Jours ${from + 1} à ${Math.max(from + 1, day)} · ${s.places.length} lieu${s.places.length > 1 ? 'x' : ''}</small></span>
      <button class="mini" data-m="${i}" aria-label="Moins une nuit">−</button><b style="width:22px;text-align:center">${s.nights}</b><button class="mini" data-p="${i}" aria-label="Plus une nuit">+</button>
      <button class="mini" data-u="${i}" aria-label="Monter">↑</button><button class="mini" data-x="${i}" aria-label="Supprimer">×</button>
      ${s.places.length ? `<div style="flex-basis:100%;padding-left:36px">${Object.keys(byDay).sort((a, b) => a - b).map(dk => `${+dk ? `<div class="dayh"><b>Jour ${dk}</b></div>` : ''}${byDay[dk].map(p => `<div class="row" style="justify-content:space-between;padding:4px 0;font-size:14px"><span>${p.kind === 'res' ? 'Repas : ' : ''}${esc(p.name)}</span><button class="mini" data-rp="${i}:${esc(p.id)}" aria-label="Retirer">×</button></div>`).join('')}`).join('')}</div>` : ''}</li>`; }).join('')}</ol>` : '<p class="note">Ajoutez une première étape.</p>'}
    <div class="row"><button class="btn pri" id="as">+ Ajouter une étape</button></div>
    <h4>Partager avec les amis</h4>
    <p class="note">Envoyez le code du voyage : vos amis l'importent dans leur appli via « Importer d'un ami ».</p>
    <div class="row"><button class="btn" id="sh">Partager</button><button class="btn" id="cp">Copier le code</button><button class="btn" id="del" style="color:var(--stamp)">Supprimer</button><button class="btn" id="bk">Retour</button></div>`, 'full');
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
  const code = () => 'CARNET:' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: t.name, d: t.start, s: t.stops.map(s => [s.name, s.lat, s.lon, s.nights, s.iso, s.places.map(p => [p.name, p.lat, p.lon, p.kind, p.type, p.day])]) }))));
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
      const t = { id: uid(), name: String(o.n || 'Voyage importé'), start: /^\d{4}-\d{2}-\d{2}$/.test(o.d) ? o.d : '', stops: (o.s || []).map(s => ({ id: uid(), name: String(s[0]), lat: +s[1], lon: +s[2], nights: +s[3] || 0, iso: s[4] ? String(s[4]) : null, country: '', places: (s[5] || []).map((p, j) => ({ id: 'imp' + uid() + j, name: String(p[0]), lat: +p[1], lon: +p[2], kind: p[3] === 'res' ? 'res' : 'mon', type: String(p[4] || ''), day: +p[5] || 0 })) })).filter(s => isFinite(s.lat) && isFinite(s.lon)) };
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
      try { restos = await fetchRestos(c.lat, c.lon, 3000); } catch (e) {}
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
$('#q').addEventListener('input', e => { clearTimeout(searchT); const v = e.target.value; searchT = setTimeout(() => search(v, false), 150); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(e.target.value, true); } });
$('#q').addEventListener('blur', () => setTimeout(() => res.classList.remove('on'), 250));
async function search(v, remote) {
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
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=fr&q=' + encodeURIComponent(v)).then(r => r.json());
      items = items.concat(r.map(p => ({ k: 'place', name: p.name || p.display_name.split(',')[0], sub: p.display_name.split(',').slice(1, 3).join(',').trim(), lat: +p.lat, lon: +p.lon, type: p.addresstype || p.type })));
      draw();
    } catch (e) { toast('Recherche mondiale indisponible'); }
  }
}
function choose(it) {
  $('#q').value = ''; $('#q').blur(); res.classList.remove('on');
  let c;
  if (it.k === 'country') { const f = COUNTRIES.features.find(f => f.properties.n === it.name); const l = L.geoJSON(f); map.flyToBounds(l.getBounds(), { maxZoom: 6, duration: .8 }); if (planCountry) { planCountry = false; return countryPlan(f.properties); } return openCountry(f.properties); }
  if (it.k === 'city') c = it.c;
  else { const nc = nearestCity(it.lat, it.lon, 3); c = nc && /city|town|village|municipality/.test(it.type) ? nc : { id: 'pl|' + it.lat.toFixed(4) + ',' + it.lon.toFixed(4), name: it.name, country: it.sub, iso: nearestCity(it.lat, it.lon, 200)?.iso || null, lat: it.lat, lon: it.lon, pop: /city/.test(it.type) ? 1e6 : 0, point: !/city|town|village|municipality/.test(it.type) }; }
  if (addStopFor) { const t = addStopFor; addStopFor = null; addStop(t, c); return openTrip(t); }
  openCity(c);
}

/* ---------- onglets ---------- */
function setTab(t, silent) {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  if (silent) return;
  if (t !== 'trips') tripLayer.clearLayers();
  if (t === 'trips') tripsSheet();
  else if (t === 'visited') visitedSheet();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { if (b.dataset.t === 'map') { sheet.className = 'sheet'; sheetCtx = null; poiLayer.clearLayers(); tripLayer.clearLayers(); setTab('map', true); } else setTab(b.dataset.t); });

loadData().catch(() => toast('Chargement des données impossible'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
