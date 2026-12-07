// Estimation du coût d'un voyage : niveau de prix par pays, style, voyageurs, vols depuis la ville de départ
(function () {
  const EN = () => window.LANG === 'en';
  const L = (fr, en) => EN() ? en : fr;
  // Niveau de prix pour un voyageur (France = 1), d'après les indices de coût de la vie et des hôtels
  const IDX = {
    CH:1.45,NO:1.35,IS:1.4,DK:1.25,LU:1.15,IE:1.15,GB:1.15,SE:1.05,FI:1.05,NL:1.1,BE:1,AT:1,DE:.95,FR:1,MC:1.6,LI:1.4,AD:.85,SM:.85,VA:.95,
    IT:.92,ES:.8,PT:.72,GR:.75,CY:.8,MT:.8,SI:.75,HR:.78,EE:.75,LV:.65,LT:.65,CZ:.65,SK:.62,PL:.58,HU:.6,RO:.52,BG:.48,RS:.5,BA:.45,ME:.55,AL:.45,MK:.42,XK:.4,MD:.4,UA:.38,BY:.4,RU:.5,TR:.5,GE:.42,AM:.45,AZ:.45,FO:1.2,GL:1.3,
    US:1.3,CA:1.15,MX:.55,AU:1.15,NZ:1.1,JP:.9,KR:.85,SG:1.2,HK:1.15,MO:1,TW:.7,CN:.6,MN:.45,KZ:.45,UZ:.38,KG:.35,TJ:.35,TM:.5,
    TH:.45,VN:.35,KH:.4,LA:.35,MM:.35,MY:.45,ID:.4,PH:.42,BN:.7,TL:.55,IN:.3,LK:.35,NP:.3,BD:.3,PK:.3,BT:.9,MV:1.3,AF:.4,IR:.35,IQ:.5,
    AE:1.1,QA:1.1,SA:.9,IL:1.25,PS:.6,JO:.75,LB:.6,OM:.85,KW:.95,BH:.9,YE:.4,SY:.4,EG:.35,MA:.45,TN:.4,DZ:.4,LY:.5,
    ZA:.55,KE:.55,TZ:.6,NA:.6,BW:.65,MU:.7,SC:1.2,RE:.95,ET:.45,GH:.55,SN:.6,CI:.6,CM:.55,NG:.55,MG:.4,RW:.6,UG:.5,ZM:.55,ZW:.6,MZ:.55,MW:.45,CV:.65,
    BR:.6,AR:.55,CL:.7,PE:.5,CO:.45,BO:.38,EC:.55,UY:.85,PY:.45,VE:.5,GY:.7,SR:.6,GF:1,CR:.85,PA:.75,CU:.6,DO:.65,JM:.85,GT:.5,NI:.45,HN:.5,SV:.55,BZ:.8,HT:.6,
    BS:1.3,BB:1.25,PR:1.1,TT:.85,LC:1.2,AG:1.2,GP:1.05,MQ:1.05,KY:1.4,AW:1.2,CW:1,
    FJ:.85,PF:1.3,NC:1.2,WS:.8,TO:.8,VU:.9,PG:.9
  };
  // Prix de base en France, par personne (hébergement par nuit : un lit en éco, une chambre double sinon)
  const STYLE = {
    1: { name: L('Éco', 'Budget'), bed: 35, food: 25, local: 6, fun: 8, km: .1, fly: .85 },
    2: { name: L('Confort', 'Comfort'), bed: 120, food: 55, local: 12, fun: 20, km: .16, fly: 1 },
    3: { name: L('Luxe', 'Luxury'), bed: 300, food: 120, local: 35, fun: 50, km: .3, fly: 2.6 }
  };
  const idx = iso => IDX[iso] || .6;
  // un trajet aller (par personne) : train/bus sous 600 km, avion au-delà
  function leg(d, st, i) {
    if (d < 15) return 0;
    if (d < 600) return Math.round(d * st.km * (.5 + .5 * i) + 5);
    return Math.round((33 + .043 * d) * st.fly);
  }
  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  function findHome(name, cities) {
    const n = norm(name).split(',')[0]; if (!n) return null;
    let best = null;
    for (const c of cities) if (norm(c.name) === n && (!best || c.pop > best.pop)) best = c;
    return best;
  }
  // stops : [{lat, lon, nights, iso}] ; o : {pax, style, home}
  function estimate(stops, o) {
    const st = STYLE[o.style || 2], pax = Math.max(1, o.pax || 1);
    const rooms = o.style == 1 ? pax : Math.ceil(pax / 2); // en éco, un lit par personne ; sinon une chambre pour deux
    const r = { fly: 0, bed: 0, food: 0, between: 0, local: 0, fun: 0, perStop: [], home: !!o.home, days: 0 };
    stops.forEach((s, k) => {
      const i = idx(s.iso), n = +s.nights || 0, days = Math.max(n, 1);
      const big = (s.pop || 0) > 3e6 ? 1.15 : 1;
      const bed = n * st.bed * i * big * rooms;
      const food = days * st.food * i * pax, local = days * st.local * i * pax, fun = days * st.fun * i * pax;
      let between = 0;
      if (k > 0) { const p = stops[k - 1]; between = leg(window.kmDist(p.lat, p.lon, s.lat, s.lon), st, (idx(p.iso) + i) / 2) * pax; }
      r.bed += bed; r.food += food; r.local += local; r.fun += fun; r.between += between; r.days += n;
      r.perStop.push(Math.round(bed + food + local + fun + between));
    });
    if (o.home && stops.length) {
      const a = stops[0], b = stops[stops.length - 1], h = o.home;
      r.fly = (leg(window.kmDist(h.lat, h.lon, a.lat, a.lon), st, idx(h.iso)) + leg(window.kmDist(b.lat, b.lon, h.lat, h.lon), st, idx(h.iso))) * pax;
    }
    for (const k of ['fly', 'bed', 'food', 'between', 'local', 'fun']) r[k] = Math.round(r[k]);
    r.total = r.fly + r.bed + r.food + r.between + r.local + r.fun;
    r.pp = Math.round(r.total / pax);
    return r;
  }
  // coût d'une journée sur place pour une personne (nuit en chambre double partagée, repas, transports, visites)
  const perDay = (iso, style = 2) => { const st = STYLE[style]; return Math.round((st.bed / (style == 1 ? 1 : 2) + st.food + st.local + st.fun) * idx(iso)); };
  const money = v => EN() ? '€' + Math.round(v).toLocaleString('en-GB') : Math.round(v).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' €';
  window.BUDGET = { estimate, perDay, money, findHome, STYLE, L, idx };
})();
