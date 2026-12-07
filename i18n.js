// Traduction de l'interface (français → anglais), appliquée à l'écran au fil des changements
(function () {
  let lang = 'fr';
  try { lang = (JSON.parse(localStorage.getItem('carnet-v1')) || {}).lang || ((navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'); } catch (e) {}
  window.LANG = lang;
  document.documentElement.lang = lang;
  const D = {
    'Carnet de route': 'Travel Log', 'Vue de rue': 'Street view', "Touchez une ville pour l'explorer": 'Tap a city to explore it', 'Rejouer mon parcours': 'Replay my journey', 'Touchez la carte pour arrêter': 'Tap the map to stop', 'Ville, pays, lieu…': 'City, country, place…', 'Rechercher': 'Search', 'Ma position': 'My location', 'Carte du monde': 'World map', 'Agrandir ou réduire': 'Expand or collapse', 'Fermer': 'Close',
    'Carte': 'Map', 'Voyages': 'Trips', 'Visités': 'Visited', 'Visité': 'Visited', "J'y suis allé": "I've been", 'Au voyage': 'To trip', 'Programme': 'Itinerary', 'À voir': 'See', 'Manger': 'Eat', 'Dormir': 'Sleep', 'Y aller': 'Get there',
    'Depuis': 'From', 'le centre': 'the centre', 'ma position': 'my location', 'un point…': 'a point…', 'Rayon': 'Radius', 'Cuisine': 'Cuisine', 'Type': 'Type', 'Tri': 'Sort', 'Tout': 'All', 'Végétarien': 'Vegetarian', 'Plus proches': 'Nearest', 'Moins chers': 'Cheapest', 'Plus chics': 'Fanciest', 'Mieux classés': 'Best rated', 'A → Z': 'A → Z',
    '€ Petit budget': '€ Budget', '€€ Moyen': '€€ Mid-range', '€€€ Chic': '€€€ Upscale', '€ Économique': '€ Budget', '€€ Confort': '€€ Comfort', '€€€ Luxe': '€€€ Luxury',
    'Incontournable': 'Must-see', 'Ajouter au voyage': 'Add to trip', 'Marquer visité': 'Mark visited', 'Budget, toucher pour corriger': 'Budget, tap to adjust', 'Réessayer': 'Retry',
    'Recherche des lieux à visiter…': 'Finding places to visit…', 'Recherche des lieux à proximité…': 'Finding places nearby…', 'Recherche des aéroports et gares…': 'Finding airports and stations…',
    "Les serveurs OpenStreetMap ne répondent pas pour l'instant.": "OpenStreetMap servers aren't responding right now.", 'Aucun lieu référencé ici.': 'No places listed here.', 'Rien avec ces filtres. Élargissez le rayon.': 'Nothing with these filters. Try a wider radius.',
    "Prix estimés d'après le type d'adresse (OpenStreetMap ne donne presque jamais les prix). Touchez un prix pour le corriger.": 'Prices estimated from the type of place (OpenStreetMap rarely lists prices). Tap a price to adjust it.',
    "Gamme estimée d'après le type et les étoiles. Prix réels sur Booking. Touchez un prix pour le corriger.": 'Range estimated from type and stars. Real prices on Booking. Tap a price to adjust it.',
    'Voir prix et disponibilités sur Booking': 'See prices and availability on Booking', 'Logements sur Airbnb': 'Stays on Airbnb', 'Prix sur Booking': 'Prices on Booking', 'Site web': 'Website', 'Wikipédia': 'Wikipedia',
    'Je pars de': "I'm leaving from", 'Billets': 'Tickets', 'Google Flights, comparateur de prix': 'Google Flights, price comparison', "Toutes les façons d'y aller": 'Every way to get there', 'Avion, train, bus, ferry, voiture (Rome2Rio)': 'Plane, train, bus, ferry, car (Rome2Rio)', 'Trains et bus en Europe': 'Trains and buses in Europe', 'Sur place': 'Getting around', 'Plan des transports en commun': 'Public transport map', 'Lignes de métro, tram et bus (Google Maps)': 'Metro, tram and bus lines (Google Maps)', 'Aéroports': 'Airports', 'Gares': 'Train stations', 'Gares routières': 'Bus stations', 'Gare': 'Station', 'Gare routière': 'Bus station', 'Aéroport': 'Airport',
    "Les prix et horaires s'affichent sur les sites ouverts par ces liens : l'appli ne vend pas de billets.": "Prices and times show on the sites these links open: the app doesn't sell tickets.",
    'Voyages': 'Trips', 'Vos projets et des idées de parcours': 'Your plans and route ideas', '+ Créer un voyage': '+ New trip', 'Plan selon un pays': 'Plan by country', "Importer d'un ami": 'Import from a friend', 'Mes voyages': 'My trips', 'Idées de voyages': 'Trip ideas', "Pas encore de voyage. Créez-en un, ou partez d'une idée ci-dessous.": 'No trips yet. Create one, or start from an idea below.', 'Aucune étape': 'No stops',
    'Nom du voyage': 'Trip name', 'Date de départ': 'Departure date', 'Étapes': 'Stops', '+ Ajouter une étape': '+ Add a stop', 'Ajoutez une première étape.': 'Add a first stop.', 'Partager avec les amis': 'Share with friends', "Envoyez le code du voyage : vos amis l'importent dans leur appli via « Importer d'un ami ».": "Send the trip code: friends import it in their app with “Import from a friend”.", 'Partager': 'Share', 'Copier le code': 'Copy code', 'Supprimer': 'Delete', 'Confirmer la suppression': 'Confirm delete', 'Retour': 'Back', 'Annuler': 'Cancel',
    'Moins une nuit': 'One night less', 'Plus une nuit': 'One night more', 'Monter': 'Move up', 'Retirer': 'Remove', 'Voir': 'View', 'Ajouter à mes voyages': 'Add to my trips', 'Voir et ajouter': 'View and add', 'Ajouter à quel voyage ?': 'Add to which trip?', '+ Nouveau voyage': '+ New trip', 'Nouveau voyage': 'New trip',
    'Importer un voyage': 'Import a trip', "Collez le code reçu d'un ami": 'Paste the code a friend sent you', 'Code': 'Code', 'Importer': 'Import', 'Voyage importé': 'Trip imported', 'Code invalide': 'Invalid code', 'Code copié': 'Code copied', 'Texte copié': 'Text copied', 'Copie refusée': 'Copy blocked',
    'Combien de jours sur place ?': 'How many days there?', "Je regroupe les incontournables proches par journée et j'ajoute un restaurant à côté de chaque journée.": 'I group nearby must-sees by day and add a restaurant close to each day.', 'Préparation du programme…': 'Building the itinerary…', 'Programme créé, modifiable à volonté': 'Itinerary created, edit as you like', 'Pas assez de lieux trouvés pour proposer un programme ici.': 'Not enough places found to suggest an itinerary here.',
    'Plan proposé selon la durée et le rythme': 'Suggested plan by length and pace', 'Durée': 'Length', 'Rythme': 'Pace', 'Tranquille': 'Relaxed', 'Normal': 'Normal', 'Soutenu': 'Fast', 'Idées de voyages dans ce pays': 'Trip ideas in this country', 'Proposer un voyage dans ce pays': 'Suggest a trip in this country',
    "Étapes choisies parmi les grandes villes et les incontournables du pays, espacées d'au moins 70 km et reliées dans l'ordre le plus court. Tout reste modifiable ensuite.": "Stops picked from the country's major cities and must-sees, at least 70 km apart and linked in the shortest order. Everything stays editable.",
    'Pas assez de villes dans la base pour ce pays. Créez le voyage à la main via la recherche.': 'Not enough cities for this country. Build the trip by hand with search.',
    'Mes tampons': 'My stamps', 'Les lieux où vous êtes allé': "Places you've been", 'pays': 'countries', 'villes': 'cities', 'lieux': 'places', 'Je suis ici : marquer un lieu': "I'm here: mark a place", 'Voir mon parcours': 'Show my journey', 'Villes': 'Cities', 'Lieux': 'Places',
    "Aucune ville pour l'instant. Ouvrez une ville sur la carte ou utilisez « Je suis ici ».": "No cities yet. Open a city on the map or use “I'm here”.", 'Aucun lieu coché.': 'No places ticked.', 'Autour de vous': 'Around you', 'Tamponner cette ville': 'Stamp this city', '✓ Ville visitée': '✓ City visited', 'Aucun lieu nommé à moins de 400 m.': 'No named place within 400 m.', 'OpenStreetMap injoignable.': "Can't reach OpenStreetMap.",
    'Chercher partout dans le monde…': 'Search the whole world…', 'Entrée': 'Enter', 'Aucun résultat': 'No results', 'Pays': 'Country', 'Recherche mondiale indisponible': 'World search unavailable', 'Cherchez une ville à ajouter': 'Search for a city to add', 'Cherchez un pays (ou touchez-le sur la carte)': 'Search for a country (or tap it on the map)', 'Touchez la carte pour choisir le point': 'Tap the map to pick the point',
    'Marqué comme visité': 'Marked as visited', 'Géolocalisation indisponible': 'Location unavailable', 'Autorisez la localisation dans Réglages > Safari': 'Allow location in Settings > Safari', 'Position introuvable': "Couldn't find your position", 'Stockage plein ou indisponible': 'Storage full or unavailable', 'Chargement des données impossible, rechargez la page': "Couldn't load data, reload the page", 'Fond de carte indisponible, vérifiez la connexion': 'Map unavailable, check your connection',
    'Aucune grande ville dans la base. Utilisez la recherche.': 'No major city listed. Use search.', 'Point choisi': 'Chosen point', 'Mode clair': 'Light mode', 'Mode sombre': 'Dark mode', 'Langue': 'Language',
    'Restaurant': 'Restaurant', 'Street food': 'Street food', 'Café': 'Café', 'Bar': 'Bar', 'Pub': 'Pub', 'Food court': 'Food court', 'Glacier': 'Ice cream', 'Hôtel': 'Hotel', 'Auberge de jeunesse': 'Hostel', "Chambre d'hôtes": 'Guesthouse', 'Motel': 'Motel', 'Appartement': 'Apartment', 'Camping': 'Campsite', 'Chalet': 'Chalet', 'Refuge': 'Mountain hut', 'Hébergement': 'Stay',
    'Italien': 'Italian', 'Français': 'French', 'Japonais': 'Japanese', 'Chinois': 'Chinese', 'Indien': 'Indian', 'Mexicain': 'Mexican', 'Thaï': 'Thai', 'Vietnamien': 'Vietnamese', 'Libanais': 'Lebanese', 'Grec': 'Greek', 'Espagnol': 'Spanish', 'Coréen': 'Korean', 'Américain': 'American', 'Fruits de mer': 'Seafood', 'Poisson': 'Fish', 'Sandwichs': 'Sandwiches', 'Cuisine locale': 'Local food', 'Asiatique': 'Asian', 'Turc': 'Turkish', 'Marocain': 'Moroccan', 'Africain': 'African', 'Portugais': 'Portuguese', 'Grill': 'Grill', 'Poulet': 'Chicken', 'Crêpes': 'Crêpes', 'Boulangerie': 'Bakery', 'Glaces': 'Ice cream', 'Petit-déjeuner': 'Breakfast', 'Méditerranéen': 'Mediterranean', 'Moyen-Orient': 'Middle Eastern', 'Allemand': 'German', 'Britannique': 'British', 'Péruvien': 'Peruvian', 'Brésilien': 'Brazilian', 'Argentin': 'Argentinian', 'Éthiopien': 'Ethiopian', 'Nouilles': 'Noodles', 'Raviolis': 'Dumplings', 'Thé': 'Tea', 'Pâtisserie': 'Pastry', 'Gastronomique': 'Fine dining', 'Géorgien': 'Georgian', 'Russe': 'Russian', 'Polonais': 'Polish', 'Autrichien': 'Austrian', 'Tchèque': 'Czech', 'Hongrois': 'Hungarian', 'Végétarien': 'Vegetarian', 'Burgers': 'Burgers', 'Pizza': 'Pizza', 'Sushi': 'Sushi', 'Kebab': 'Kebab', 'Tapas': 'Tapas', 'Café ': 'Coffee', 'Barbecue': 'Barbecue', 'International': 'International', 'Syrien': 'Syrian', 'Persan': 'Persian', 'Israélien': 'Israeli', 'Taïwanais': 'Taiwanese', 'Indonésien': 'Indonesian', 'Malaisien': 'Malaysian', 'Philippin': 'Filipino', 'Caribéen': 'Caribbean', 'Cubain': 'Cuban', 'Créole': 'Creole',
    'Monument': 'Monument', 'Musée': 'Museum', 'Cathédrale': 'Cathedral', 'Basilique': 'Basilica', 'Place': 'Square', 'Palais': 'Palace', 'Pont': 'Bridge', 'Parc': 'Park', 'Jardin': 'Garden', 'Temple': 'Temple', 'Mosquée': 'Mosque', 'Château': 'Castle', 'Site antique': 'Ancient site', 'Fontaine': 'Fountain', 'Point de vue': 'Viewpoint', 'Marché': 'Market', 'Quartier': 'District', 'Sanctuaire': 'Shrine', 'Gratte-ciel': 'Skyscraper', 'Promenade': 'Promenade', 'Monastère': 'Monastery', 'Mémorial': 'Memorial', 'Histoire': 'History', 'Musées': 'Museums', 'Bâtiment': 'Building', 'Mur de Berlin': 'Berlin Wall', 'Architecture': 'Architecture', 'Nature': 'Nature', 'Plage': 'Beach', 'Art': 'Art', 'Shopping': 'Shopping', 'Citadelle': 'Citadel', 'Quartier historique': 'Historic district', 'Lieu': 'Place', 'Attraction': 'Attraction'
  };
  const R = [
    [/^(\d+) pays · (\d+) villes? visitées?$/, '$1 countries · $2 cities visited'],
    [/^(\d+) (adresses?|hébergements?) à moins de ([\d,.]+ k?m) (du centre|de ma position|du point choisi)( · 200 premiers)?$/, (m, n, k, d, f, x) => `${n} ${/adr/.test(k) ? (n == 1 ? 'place' : 'places') : (n == 1 ? 'stay' : 'stays')} within ${d.replace(',', '.')} of ${f === 'du centre' ? 'the centre' : f === 'de ma position' ? 'my location' : 'the chosen point'}${x ? ' · first 200' : ''}`],
    [/^(\d+) autres lieux à voir$/, '$1 more places to see'],
    [/^Jours (\d+) à (\d+) · (\d+) lieux?$/, (m, a, b, n) => `Days ${a}–${b} · ${n} place${n == 1 ? '' : 's'}`],
    [/^(\d+) nuits?$/, (m, n) => `${n} night${n == 1 ? '' : 's'}`],
    [/^(\d+) jours?$/, (m, n) => `${n} day${n == 1 ? '' : 's'}`],
    [/^Jour (\d+)$/, 'Day $1'],
    [/^(\d+) étapes? · (\d+) nuits?(?: · retour (.+))?$/, (m, a, b, r) => `${a} stop${a == 1 ? '' : 's'} · ${b} night${b == 1 ? '' : 's'}${r ? ' · back ' + r : ''}`],
    [/^(\d+) étapes?$/, (m, a) => `${a} stop${a == 1 ? '' : 's'}`],
    [/^départ (.+)$/, 'departs $1'],
    [/^Visité · (.+)$/, 'Visited · $1'],
    [/^Tampon ajouté : (.+)$/, 'Stamp added: $1'],
    [/^(.+) ajouté à « (.+) »$/, '$1 added to “$2”'],
    [/^(.+) ajouté à (.+)$/, '$1 added to $2'],
    [/^Précision (\d+) m · choisissez ce que vous avez visité$/, 'Accuracy $1 m · pick what you visited'],
    [/^à ([\d,.]+ k?m) du centre$/, (m, d) => `${d.replace(',', '.')} from the centre`],
    [/^à ([\d,.]+ k?m)$/, (m, d) => `${d.replace(',', '.')} away`],
    [/^([\d]+),(\d+) (k?m)$/, '$1.$2 $3'],
    [/^Vols vers (.+)$/, 'Flights to $1'],
    [/^Covoiturage (.+)$/, 'Carpool $1'],
    [/^Repas : (.+)$/, 'Meal: $1'], [/^Nuit : (.+)$/, 'Night: $1'],
    [/^Programme auto · (.+)$/, 'Auto itinerary · $1'], [/^Voyage : (.+)$/, 'Trip: $1'],
    [/^(.+) en (\d+) jours?$/, (m, a, n) => `${a} in ${n} day${n == 1 ? '' : 's'}`],
    [/^Rythme (tranquille|normal|soutenu), (\d+) étapes?$/, (m, r, n) => `${{ tranquille: 'Relaxed', normal: 'Normal', soutenu: 'Fast' }[r]} pace, ${n} stop${n == 1 ? '' : 's'}`],
    [/^(\d+) villes? principales · (\d+) visitées?$/, '$1 major cities · $2 visited'],
    [/^([\d,]+) (k|M) hab\.$/, (m, n, u) => `${n.replace(',', '.')}${u} people`],
    [/^Recherche des restaurants, cafés et bars… \(.*\)$/, 'Finding restaurants, cafés and bars… (10–60 s the first time: public OpenStreetMap servers are busy. Then it’s kept for 7 days)'],
    [/^Recherche des hôtels, auberges et chambres d'hôtes… \(.*\)$/, 'Finding hotels, hostels and guesthouses… (10–60 s the first time: public OpenStreetMap servers are busy. Then it’s kept for 7 days)'],
    [/^Visité le (.+)$/, 'Visited on $1'],
    [/^(\d+) n\.$/, '$1 n.']
  ];
  function tr(s) {
    const t = s.trim(); if (!t || !/[A-Za-zÀ-ÿ]/.test(t)) return null;
    if (D[t]) return s.replace(t, D[t]);
    for (const [re, to] of R) if (re.test(t)) return s.replace(t, t.replace(re, to));
    if (t.includes(' · ')) { const parts = t.split(' · ').map(p => { const x = tr(p); return x == null ? p : x; }); const out = parts.join(' · '); return out !== t ? s.replace(t, out) : null; }
    return null;
  }
  const ATTR = ['placeholder', 'aria-label', 'title'];
  function walk(root) {
    if (window.LANG !== 'en') return;
    if (root.nodeType === 3) { const x = tr(root.nodeValue); if (x != null && x !== root.nodeValue) root.nodeValue = x; return; }
    if (root.nodeType !== 1 || root.closest?.('.maplibregl-canvas-container,.maplibregl-ctrl-attrib,[data-notr]')) return;
    ATTR.forEach(a => { const v = root.getAttribute?.(a); if (v) { const x = tr(v); if (x != null && x !== v) root.setAttribute(a, x); } });
    if (root.tagName === 'INPUT' || root.tagName === 'TEXTAREA') return;
    root.childNodes.forEach(walk);
  }
  window.trAll = () => walk(document.body);
  window.trText = s => (window.LANG === 'en' ? (tr(s) ?? s) : s);
  new MutationObserver(ms => { if (window.LANG !== 'en') return; ms.forEach(m => { if (m.type === 'characterData') walk(m.target); else if (m.type === 'attributes') walk(m.target); else m.addedNodes.forEach(walk); }); })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  document.addEventListener('DOMContentLoaded', () => window.trAll());
})();
