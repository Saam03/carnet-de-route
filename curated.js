// Incontournables sélectionnés à la main (affichés en tête, avant les lieux OpenStreetMap)
// [nom de la ville, lat, lon, [[monument, lat, lon, type], ...]]
window.CURATED = [
["Paris",48.8566,2.3522,[["Tour Eiffel",48.8584,2.2945,"Monument"],["Musée du Louvre",48.8606,2.3376,"Musée"],["Cathédrale Notre-Dame",48.8530,2.3499,"Cathédrale"],["Arc de Triomphe",48.8738,2.2950,"Monument"],["Basilique du Sacré-Cœur",48.8867,2.3431,"Basilique"],["Musée d'Orsay",48.8600,2.3266,"Musée"]]],
["Rome",41.8933,12.4829,[["Colisée",41.8902,12.4922,"Site antique"],["Forum romain",41.8925,12.4853,"Site antique"],["Fontaine de Trevi",41.9009,12.4833,"Fontaine"],["Panthéon",41.8986,12.4769,"Temple"],["Basilique Saint-Pierre",41.9022,12.4539,"Basilique"],["Place d'Espagne",41.9058,12.4823,"Place"]]],
["Londres",51.5072,-0.1276,[["Big Ben et Westminster",51.5007,-0.1246,"Monument"],["Tour de Londres",51.5081,-0.0759,"Château"],["Tower Bridge",51.5055,-0.0754,"Pont"],["British Museum",51.5194,-0.1270,"Musée"],["Palais de Buckingham",51.5014,-0.1419,"Palais"],["London Eye",51.5033,-0.1196,"Point de vue"]]],
["Barcelone",41.3874,2.1686,[["Sagrada Família",41.4036,2.1744,"Basilique"],["Parc Güell",41.4145,2.1527,"Parc"],["Casa Batlló",41.3917,2.1649,"Architecture"],["La Rambla",41.3809,2.1735,"Promenade"],["Cathédrale de Barcelone",41.3840,2.1762,"Cathédrale"]]],
["Madrid",40.4168,-3.7038,[["Musée du Prado",40.4138,-3.6921,"Musée"],["Palais royal",40.4180,-3.7143,"Palais"],["Plaza Mayor",40.4155,-3.7074,"Place"],["Parc du Retiro",40.4153,-3.6845,"Parc"],["Puerta del Sol",40.4169,-3.7035,"Place"]]],
["Séville",37.3891,-5.9845,[["Alcazar de Séville",37.3831,-5.9902,"Palais"],["Cathédrale et Giralda",37.3858,-5.9931,"Cathédrale"],["Plaza de España",37.3772,-5.9869,"Place"]]],
["Lisbonne",38.7223,-9.1393,[["Tour de Belém",38.6916,-9.2160,"Monument"],["Monastère des Hiéronymites",38.6979,-9.2068,"Monastère"],["Château Saint-Georges",38.7139,-9.1335,"Château"],["Praça do Comércio",38.7075,-9.1364,"Place"],["Elevador de Santa Justa",38.7121,-9.1394,"Monument"]]],
["Amsterdam",52.3676,4.9041,[["Rijksmuseum",52.3600,4.8852,"Musée"],["Maison d'Anne Frank",52.3752,4.8840,"Musée"],["Musée Van Gogh",52.3584,4.8811,"Musée"],["Place du Dam",52.3731,4.8926,"Place"]]],
["Berlin",52.5200,13.4050,[["Porte de Brandebourg",52.5163,13.3777,"Monument"],["Reichstag",52.5186,13.3762,"Bâtiment"],["Île aux Musées",52.5169,13.4019,"Musées"],["East Side Gallery",52.5050,13.4397,"Mur de Berlin"],["Mémorial de l'Holocauste",52.5139,13.3787,"Mémorial"],["Checkpoint Charlie",52.5075,13.3904,"Histoire"]]],
["Prague",50.0755,14.4378,[["Pont Charles",50.0865,14.4114,"Pont"],["Château de Prague",50.0911,14.4016,"Château"],["Place de la Vieille-Ville et horloge",50.0870,14.4208,"Place"]]],
["Vienne",48.2082,16.3738,[["Château de Schönbrunn",48.1845,16.3122,"Palais"],["Cathédrale Saint-Étienne",48.2085,16.3731,"Cathédrale"],["Hofburg",48.2066,16.3655,"Palais"],["Belvédère",48.1915,16.3809,"Palais"]]],
["Venise",45.4408,12.3155,[["Place Saint-Marc",45.4341,12.3388,"Place"],["Palais des Doges",45.4337,12.3404,"Palais"],["Pont du Rialto",45.4380,12.3359,"Pont"],["Pont des Soupirs",45.4340,12.3408,"Pont"]]],
["Florence",43.7696,11.2558,[["Duomo",43.7731,11.2560,"Cathédrale"],["Ponte Vecchio",43.7680,11.2531,"Pont"],["Galerie des Offices",43.7678,11.2553,"Musée"],["Piazzale Michelangelo",43.7629,11.2650,"Point de vue"]]],
["Athènes",37.9838,23.7275,[["Acropole",37.9715,23.7257,"Site antique"],["Musée de l'Acropole",37.9685,23.7285,"Musée"],["Agora antique",37.9747,23.7224,"Site antique"],["Temple de Zeus olympien",37.9693,23.7331,"Temple"]]],
["New York",40.7128,-74.0060,[["Statue de la Liberté",40.6892,-74.0445,"Monument"],["Times Square",40.7580,-73.9855,"Place"],["Central Park",40.7829,-73.9654,"Parc"],["Empire State Building",40.7484,-73.9857,"Gratte-ciel"],["Pont de Brooklyn",40.7061,-73.9969,"Pont"],["Metropolitan Museum",40.7794,-73.9632,"Musée"]]],
["Tokyo",35.6762,139.6503,[["Temple Senso-ji",35.7148,139.7967,"Temple"],["Carrefour de Shibuya",35.6595,139.7005,"Quartier"],["Sanctuaire Meiji",35.6764,139.6993,"Sanctuaire"],["Tokyo Skytree",35.7101,139.8107,"Point de vue"],["Tour de Tokyo",35.6586,139.7454,"Point de vue"]]],
["Kyoto",35.0116,135.7681,[["Fushimi Inari",34.9671,135.7727,"Sanctuaire"],["Kinkaku-ji (Pavillon d'or)",35.0394,135.7292,"Temple"],["Kiyomizu-dera",34.9949,135.7850,"Temple"],["Bambouseraie d'Arashiyama",35.0170,135.6713,"Nature"],["Quartier de Gion",35.0037,135.7788,"Quartier"]]],
["Istanbul",41.0082,28.9784,[["Sainte-Sophie",41.0086,28.9802,"Mosquée"],["Mosquée Bleue",41.0054,28.9768,"Mosquée"],["Palais de Topkapı",41.0115,28.9834,"Palais"],["Grand Bazar",41.0107,28.9681,"Marché"],["Tour de Galata",41.0256,28.9741,"Point de vue"]]],
["Marrakech",31.6295,-7.9811,[["Place Jemaa el-Fna",31.6258,-7.9891,"Place"],["Mosquée Koutoubia",31.6237,-7.9936,"Mosquée"],["Jardin Majorelle",31.6417,-8.0033,"Jardin"],["Palais de la Bahia",31.6216,-7.9832,"Palais"],["Medersa Ben Youssef",31.6320,-7.9864,"Monument"]]],
["Le Caire",30.0444,31.2357,[["Pyramides de Gizeh",29.9792,31.1342,"Site antique"],["Musée égyptien",30.0478,31.2336,"Musée"],["Khan el-Khalili",30.0477,31.2623,"Marché"],["Citadelle de Saladin",30.0299,31.2611,"Citadelle"]]],
["Dubaï",25.2048,55.2708,[["Burj Khalifa",25.1972,55.2744,"Gratte-ciel"],["Dubai Mall",25.1985,55.2796,"Shopping"],["Burj Al Arab",25.1412,55.1853,"Monument"],["Quartier Al Fahidi",25.2635,55.2972,"Quartier historique"]]],
["Bangkok",13.7563,100.5018,[["Grand Palais",13.7500,100.4913,"Palais"],["Wat Pho",13.7465,100.4927,"Temple"],["Wat Arun",13.7437,100.4888,"Temple"],["Marché de Chatuchak",13.7999,100.5503,"Marché"]]],
["Rio de Janeiro",-22.9068,-43.1729,[["Christ Rédempteur",-22.9519,-43.2105,"Monument"],["Pain de Sucre",-22.9486,-43.1566,"Point de vue"],["Plage de Copacabana",-22.9711,-43.1822,"Plage"],["Escalier Selarón",-22.9153,-43.1793,"Art"]]],
["Mexico",19.4326,-99.1332,[["Zócalo",19.4326,-99.1332,"Place"],["Palais des Beaux-Arts",19.4352,-99.1412,"Monument"],["Musée national d'anthropologie",19.4260,-99.1863,"Musée"],["Teotihuacan",19.6925,-98.8438,"Site antique"]]]
];

// Voyages proposés : [titre, résumé, [[ville, lat, lon, nuits], ...]]
window.TRIPS = [
["Italie classique","10 jours, de l'Antiquité à la Renaissance",[["Rome",41.8933,12.4829,3],["Florence",43.7696,11.2558,3],["Venise",45.4408,12.3155,2],["Milan",45.4642,9.19,2]]],
["Japon essentiel","12 jours entre néons et temples",[["Tokyo",35.6762,139.6503,5],["Kyoto",35.0116,135.7681,4],["Osaka",34.6937,135.5023,3]]],
["Andalousie","7 jours de palais mauresques",[["Séville",37.3891,-5.9845,3],["Cordoue",37.8882,-4.7794,1],["Grenade",37.1773,-3.5986,3]]],
["Capitales d'Europe centrale","9 jours en train",[["Berlin",52.52,13.405,3],["Prague",50.0755,14.4378,3],["Vienne",48.2082,16.3738,3]]],
["Maroc impérial","8 jours de médinas",[["Casablanca",33.5731,-7.5898,1],["Rabat",34.0209,-6.8416,1],["Fès",34.0331,-5.0003,3],["Marrakech",31.6295,-7.9811,3]]],
["Thaïlande","12 jours, ville, montagnes et plages",[["Bangkok",13.7563,100.5018,4],["Chiang Mai",18.7883,98.9853,4],["Phuket",7.8804,98.3923,4]]],
["Côte Est des États-Unis","10 jours de grandes villes",[["Boston",42.3601,-71.0589,2],["New York",40.7128,-74.006,5],["Washington",38.9072,-77.0369,3]]],
["Portugal","7 jours, Lisbonne et Porto",[["Lisbonne",38.7223,-9.1393,4],["Porto",41.1579,-8.6291,3]]]
];
