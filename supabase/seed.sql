-- First content of Xplorea. Run it once, after schema.sql.
-- TEST: every place, price, guide and visit time below is marked is_test or "TEST".
-- Check and correct them in the administrator area before opening the website to the public.
-- Facts come from Wikipedia, UNESCO, WCS and OpenStreetMap; photos from Wikimedia Commons (author and licence kept).

insert into public.places (slug, category, latitude, longitude, is_test) values
  ('bertoua-centre', 'culture', 4.5776155, 13.6843792, true),
  ('barrage-lom-pangar', 'scenic', 5.3713528, 13.5124083, true),
  ('parc-deng-deng', 'nature', 5.3079537, 13.4740058, true),
  ('doume', 'history', 4.2400617, 13.4529706, true),
  ('batouri', 'culture', 4.4356353, 14.3647461, true),
  ('abong-mbang', 'history', 3.9884092, 13.1717237, true),
  ('reserve-du-dja', 'nature', 3, 13, true),
  ('parc-boumba-bek', 'nature', 2.6834009, 14.9674426, true),
  ('parc-lobeke', 'nature', 2.3041955, 15.8658669, true)
on conflict (slug) do nothing;

insert into public.place_translations (place_id, lang, name, summary, origin, history, assets, benefits, practical)
select p.id, v.lang, v.name, v.summary, v.origin, v.history, v.assets, v.benefits, v.practical from (values
  ('bertoua-centre',
   'fr',
   'Centre-ville de Bertoua',
   'Le cœur animé de la capitale de la région de l’Est : marchés, artisans et cuisine locale.',
   'Bertoua est le chef-lieu de la région de l’Est et du département du Lom-et-Djérem. La ville est le foyer traditionnel du peuple gbaya.',
   'Une chefferie existait à Bertoua dès le XIXe siècle, avant la ville d’aujourd’hui. Placée sur la route nationale 1, Bertoua est devenue un carrefour entre Yaoundé, le nord du pays et la République centrafricaine. Elle comptait 88 462 habitants au recensement de 2005 et elle est communauté urbaine depuis 2008.',
   'Marchés et cuisine de rue
Artisanat et musique de la région
Point de départ vers les parcs et les villes de l’Est
Hôtels, restaurants et transports sur place',
   'Rencontrer les habitants et goûter les produits locaux
Soutenir directement les commerçants et les artisans
Une visite facile, sans longue route',
   'Durée conseillée : une demi-journée. Se visite à pied et à moto-taxi. Prévoyez de l’eau, un chapeau et de la petite monnaie.'),
  ('bertoua-centre',
   'en',
   'Bertoua town centre',
   'The lively heart of the East Region’s capital: markets, craftspeople and local food.',
   'Bertoua is the capital of the East Region and of the Lom-et-Djerem department. The town is the traditional home of the Gbaya people.',
   'There was a chiefdom in Bertoua as early as the 19th century, before today’s town. Standing on National Road 1, Bertoua became a crossroads between Yaoundé, the north of the country and the Central African Republic. It had 88,462 inhabitants at the 2005 census and has been an urban community since 2008.',
   'Markets and street food
Crafts and music of the region
Starting point for the parks and towns of the East
Hotels, restaurants and transport on the spot',
   'Meet the people and taste local produce
Support traders and craftspeople directly
An easy visit, without a long drive',
   'Suggested time: half a day. Visit on foot and by motorbike taxi. Bring water, a hat and small change.'),
  ('barrage-lom-pangar',
   'fr',
   'Barrage de Lom Pangar',
   'Un grand barrage et son lac, au nord de Bertoua, sur la rivière Lom.',
   'Le barrage se trouve sur la rivière Lom, environ 4 km après sa rencontre avec le Pangar : c’est de là que vient son nom. Le Lom rejoint ensuite la Sanaga.',
   'La première pierre a été posée le 3 août 2012, avec le financement de plusieurs banques de développement. Les travaux ont été terminés en 2017. Le barrage règle le débit de la Sanaga et produit de l’électricité.',
   'Vue sur le lac et le barrage
Paysage entre forêt et savane
Proximité du parc national de Deng Deng',
   'Un grand espace calme au bord de l’eau
Comprendre comment l’eau devient de l’électricité
De belles photos au lever et au coucher du soleil',
   'À une centaine de kilomètres de Bertoua par la route. L’accès au barrage est réglementé : une autorisation peut être demandée. Partez avec un guide et un véhicule adapté.'),
  ('barrage-lom-pangar',
   'en',
   'Lom Pangar Dam',
   'A large dam and its lake on the Lom River, north of Bertoua.',
   'The dam stands on the Lom River, about 4 km after it meets the Pangar: that is where its name comes from. The Lom then joins the Sanaga.',
   'The foundation stone was laid on 3 August 2012, with funding from several development banks. Work was completed in 2017. The dam regulates the flow of the Sanaga and produces electricity.',
   'View over the lake and the dam
Landscape between forest and savanna
Close to Deng Deng National Park',
   'A wide, quiet space by the water
Understand how water becomes electricity
Beautiful photos at sunrise and sunset',
   'About a hundred kilometres from Bertoua by road. Access to the dam is regulated: a permit may be required. Go with a guide and a suitable vehicle.'),
  ('parc-deng-deng',
   'fr',
   'Parc national de Deng Deng',
   'Une forêt protégée, refuge de gorilles de plaine, au nord de Bertoua.',
   'Le parc doit son nom au village de Deng Deng. Il protège une zone de contact entre la forêt et la savane.',
   'Le parc a été créé par un décret du 18 mars 2010, au moment du projet de barrage de Lom Pangar, pour protéger les grands singes. La Wildlife Conservation Society y a décrit la population de gorilles de plaine de l’Ouest la plus au nord ; un recensement de 2010 estimait 300 à 500 gorilles dans le parc et la forêt voisine.',
   'Gorilles de plaine de l’Ouest et chimpanzés
Mosaïque de forêt et de savane
Nombreux oiseaux',
   'Se ressourcer en pleine nature
Apprendre à reconnaître les traces d’animaux avec un guide
Participer à la protection de la forêt par un tourisme respectueux',
   'Visite avec un guide uniquement. Voir des gorilles n’est jamais garanti. Prévoyez chaussures fermées, manches longues, eau et antimoustique.'),
  ('parc-deng-deng',
   'en',
   'Deng Deng National Park',
   'A protected forest north of Bertoua, home to lowland gorillas.',
   'The park takes its name from the village of Deng Deng. It protects an area where forest and savanna meet.',
   'The park was created by a decree of 18 March 2010, at the time of the Lom Pangar dam project, to protect great apes. The Wildlife Conservation Society described its western lowland gorillas as the northernmost population; a 2010 census estimated 300 to 500 gorillas in the park and the neighbouring forest.',
   'Western lowland gorillas and chimpanzees
A patchwork of forest and savanna
Many birds',
   'Recharge in the middle of nature
Learn to recognise animal tracks with a guide
Help protect the forest through respectful tourism',
   'Visit with a guide only. Seeing gorillas is never guaranteed. Bring closed shoes, long sleeves, water and insect repellent.'),
  ('doume',
   'fr',
   'Doumé, ancienne ville coloniale',
   'Une petite ville marquée par la période allemande, avec son ancien fort.',
   'Doumé se trouve dans le département du Haut-Nyong, au bord de la rivière du même nom, au sud-ouest de Bertoua.',
   'Les Allemands y ont installé un poste, siège de district et d’une compagnie militaire. Selon la presse, le fort a été construit sur une hauteur vers 1909-1910, face aux révoltes des peuples de la région. Après la Première Guerre mondiale, Doumé est restée un centre administratif sous l’administration française, puis a perdu ce rôle.',
   'Vestiges de l’époque coloniale allemande
Architecture ancienne
Récits transmis par les habitants',
   'Comprendre une page importante de l’histoire du Cameroun
Échanger avec les anciens
Une étape calme entre Bertoua et Abong-Mbang',
   'Demandez l’accord des autorités locales avant de visiter ou de photographier les bâtiments. Durée conseillée : une demi-journée.'),
  ('doume',
   'en',
   'Doumé, former colonial town',
   'A small town marked by the German period, with its old fort.',
   'Doumé is in the Haut-Nyong department, on the river of the same name, south-west of Bertoua.',
   'The Germans set up a post here, the seat of a district and of a military company. According to press reports, the fort was built on high ground around 1909-1910, in response to uprisings by the peoples of the area. After the First World War, Doumé remained an administrative centre under French administration, then lost that role.',
   'Remains of the German colonial period
Old architecture
Stories handed down by residents',
   'Understand an important page of Cameroon’s history
Talk with the elders
A quiet stop between Bertoua and Abong-Mbang',
   'Ask the local authorities before visiting or photographing the buildings. Suggested time: half a day.'),
  ('batouri',
   'fr',
   'Batouri',
   'La grande ville de la Kadey, à l’est de Bertoua, sur la route de la Centrafrique.',
   'Batouri est le chef-lieu du département de la Kadey et l’une des plus grandes communes de la région de l’Est.',
   'La ville s’est développée sur la route qui relie Bertoua à la République centrafricaine et à Yokadouma. Gbaya, Peuls, Yangélé et Mézimé y vivent côte à côte ; le français et le fulfuldé y sont très parlés. La région est aussi connue pour son or.',
   'Mélange de cultures
Marché et gare routière animés
Cathédrale et églises
Porte vers le sud-est du pays',
   'Découvrir plusieurs cultures en une seule visite
Goûter une cuisine variée
Mieux comprendre la vie des villes de l’Est',
   'Comptez une journée depuis Bertoua. L’état de la route change avec les pluies : renseignez-vous avant le départ.'),
  ('batouri',
   'en',
   'Batouri',
   'The main town of the Kadey, east of Bertoua, on the road to the Central African Republic.',
   'Batouri is the capital of the Kadey department and one of the largest municipalities of the East Region.',
   'The town grew on the road linking Bertoua to the Central African Republic and to Yokadouma. Gbaya, Fulani, Yangélé and Mézimé people live side by side here; French and Fulfulde are widely spoken. The area is also known for its gold.',
   'A mix of cultures
Lively market and bus station
Cathedral and churches
Gateway to the south-east of the country',
   'Discover several cultures in one visit
Taste varied food
Better understand life in the towns of the East',
   'Allow a full day from Bertoua. Road conditions change with the rains: check before leaving.'),
  ('abong-mbang',
   'fr',
   'Abong-Mbang',
   'Une ville au bord du Nyong, entre Bertoua et Yaoundé.',
   'Selon la tradition orale, des peuples Maka-Njem venus du bassin du Congo se sont installés ici et ont nommé l’endroit Bung-Ngwang, « le lieu de baignade dans le Nyong ». Ce nom est devenu Abong-Mbang à l’arrivée des Européens.',
   'Chef-lieu du Haut-Nyong, Abong-Mbang est un carrefour entre la route nationale 10 et la piste qui descend vers Lomié et la réserve du Dja. D’anciennes tombes y rappellent son passé.',
   'Le fleuve Nyong
Marchés colorés : macabo, manioc, bananes
Anciennes tombes
Route vers la réserve du Dja',
   'Écouter les récits de l’origine de la ville
Acheter directement aux producteurs
Une halte agréable sur la route de Yaoundé',
   'À une centaine de kilomètres de Bertoua par la route. Demandez toujours l’accord des personnes avant de les photographier au marché.'),
  ('abong-mbang',
   'en',
   'Abong-Mbang',
   'A town on the Nyong River, between Bertoua and Yaoundé.',
   'According to oral tradition, Maka-Njem peoples from the Congo basin settled here and named the place Bung-Ngwang, “bathing area in the Nyong”. The name became Abong-Mbang when Europeans arrived.',
   'Capital of the Haut-Nyong, Abong-Mbang is a crossroads between National Road 10 and the track that leads down to Lomié and the Dja reserve. Old graves recall its past.',
   'The Nyong River
Colourful markets: cocoyam, cassava, bananas
Old graves
Road to the Dja reserve',
   'Hear the stories of how the town began
Buy directly from producers
A pleasant stop on the road to Yaoundé',
   'About a hundred kilometres from Bertoua by road. Always ask people before taking their photo at the market.'),
  ('reserve-du-dja',
   'fr',
   'Réserve de faune du Dja',
   'L’une des plus grandes forêts protégées d’Afrique, inscrite au patrimoine mondial.',
   'La réserve porte le nom de la rivière Dja, qui l’entoure presque entièrement et forme sa frontière naturelle.',
   'Protégée depuis 1950, elle est devenue réserve de biosphère de l’UNESCO en 1981, puis site du patrimoine mondial en 1987. Elle couvre environ 5 260 km², dont près de 90 % n’ont pas été perturbés. Des communautés baka vivent autour de la réserve et connaissent intimement la forêt.',
   'Forêt tropicale humide presque intacte
Gorilles, chimpanzés, mandrills et autres primates
Savoirs du peuple baka
Grands rochers au-dessus de la forêt',
   'Respirer au cœur d’une forêt immense
Apprendre les plantes et la forêt avec ceux qui la connaissent
Soutenir la conservation d’un patrimoine mondial',
   'Séjour de plusieurs jours, avec autorisation et guide. La position sur la carte est celle du centre de la réserve, pas celle d’une entrée. Demandez conseil à un médecin avant le voyage.'),
  ('reserve-du-dja',
   'en',
   'Dja Faunal Reserve',
   'One of Africa’s largest protected rainforests, a World Heritage Site.',
   'The reserve is named after the Dja River, which almost completely surrounds it and forms its natural boundary.',
   'Protected since 1950, it became a UNESCO Biosphere Reserve in 1981, then a World Heritage Site in 1987. It covers about 5,260 km², around 90% of it undisturbed. Baka communities live around the reserve and know the forest intimately.',
   'Almost untouched rainforest
Gorillas, chimpanzees, mandrills and other primates
Knowledge of the Baka people
Large rocks above the forest',
   'Breathe in the heart of an immense forest
Learn about plants and the forest from those who know it
Support the conservation of a World Heritage Site',
   'A trip of several days, with a permit and a guide. The map shows the centre of the reserve, not an entrance. Ask a doctor for advice before travelling.'),
  ('parc-boumba-bek',
   'fr',
   'Parc national de Boumba Bek',
   'Une forêt immense et isolée, à l’extrême sud-est du pays.',
   'Le parc porte le nom de deux rivières de la région, la Boumba et la Bek.',
   'La zone a reçu une première protection en 1995. Le parc national a été créé le 17 octobre 2005, en même temps que son voisin, le parc de Nki. Il fait partie du grand ensemble forestier partagé par le Cameroun, le Congo et le Gabon.',
   'Forêt qui n’a jamais été exploitée pour son bois
Éléphants de forêt et grands singes
Clairières où viennent les animaux',
   'Vivre une vraie aventure, loin des villes
Observer la nature en silence
Aider à la protection contre le braconnage',
   'Destination très isolée : plusieurs jours, guide, autorisation et bonne préparation sont indispensables. La position sur la carte est approximative.'),
  ('parc-boumba-bek',
   'en',
   'Boumba Bek National Park',
   'A vast, remote forest in the far south-east of the country.',
   'The park is named after two rivers of the area, the Boumba and the Bek.',
   'The area first received protection in 1995. The national park was created on 17 October 2005, together with its neighbour, Nki. It belongs to the great forest shared by Cameroon, Congo and Gabon.',
   'Forest that has never been logged
Forest elephants and great apes
Clearings visited by animals',
   'Live a real adventure, far from towns
Watch nature in silence
Help protect wildlife from poaching',
   'A very remote destination: several days, a guide, a permit and good preparation are essential. The position on the map is approximate.'),
  ('parc-lobeke',
   'fr',
   'Parc national de Lobéké',
   'Clairières, buffles et éléphants de forêt, dans un site du patrimoine mondial.',
   'Le parc se trouve dans le bassin du Congo, à la frontière avec la République centrafricaine et le Congo. Les Baka et les Bangando vivent dans la région.',
   'Dès 1991, une étude du WWF a recommandé de protéger la forêt de Lobéké. La zone a été déclarée parc national à la fin des années 1990. Avec les parcs voisins de Dzanga-Ndoki et de Nouabalé-Ndoki, il forme le Tri-national de la Sangha, inscrit au patrimoine mondial de l’UNESCO en 2012.',
   'Clairières naturelles, appelées « baïs »
Buffles, éléphants de forêt et gorilles
Plus de 300 espèces d’oiseaux
Miradors d’observation',
   'Observer les animaux sans les déranger
Vivre un moment rare de calme
Découvrir un patrimoine partagé par trois pays',
   'Très loin de Bertoua : comptez plusieurs jours de voyage. Guide et autorisation nécessaires. La position sur la carte est celle du centre du parc.'),
  ('parc-lobeke',
   'en',
   'Lobéké National Park',
   'Clearings, buffalo and forest elephants, in a World Heritage Site.',
   'The park is in the Congo Basin, on the border with the Central African Republic and Congo. Baka and Bangando people live in the area.',
   'As early as 1991, a WWF study recommended protecting the Lobéké forest. The area was declared a national park at the end of the 1990s. With the neighbouring Dzanga-Ndoki and Nouabalé-Ndoki parks, it forms the Sangha Trinational, a UNESCO World Heritage Site since 2012.',
   'Natural clearings called “bais”
Buffalo, forest elephants and gorillas
More than 300 bird species
Watchtowers',
   'Watch animals without disturbing them
Enjoy a rare moment of calm
Discover a heritage shared by three countries',
   'Very far from Bertoua: allow several days of travel. Guide and permit required. The map shows the centre of the park.')
) v (slug, lang, name, summary, origin, history, assets, benefits, practical) join public.places p on p.slug = v.slug
on conflict (place_id, lang) do nothing;

insert into public.photos (place_id, url, caption_fr, caption_en, author, license, source_url, sort)
select p.id, v.url, v.fr, v.en, v.author, v.license, v.source, v.sort from (values
  ('bertoua-centre', 'images/places/entree-de-bertoua.jpg', 'Monument d’entrée de Bertoua', 'Bertoua town monument', 'Serieminou', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Plaque_Bertoua.jpg', 10),
  ('bertoua-centre', 'images/places/hotel-de-ville-bertoua.jpg', 'Hôtel de ville de Bertoua', 'Bertoua city hall', 'Serieminou', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Hotel_de_ville_de_Bertoua.jpg', 20),
  ('bertoua-centre', 'images/places/rue-de-bertoua.jpg', 'Une rue de Bertoua', 'A street in Bertoua', 'Photokadaffi', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Circulation_dans_la_ville_de_Bertoua.jpg', 30),
  ('bertoua-centre', 'images/places/car-bertoua.jpg', 'Car de voyage à Bertoua', 'Coach in Bertoua', 'Photokadaffi', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Car_de_transport_%C3%A0_Bertoua.jpg', 40),
  ('batouri', 'images/places/monument-batouri.jpg', 'Monument de Batouri', 'Batouri monument', 'Serieminou', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Batouri_au_Cameroun.jpg', 10),
  ('batouri', 'images/places/eglise-batouri.jpg', 'Église catholique de Batouri', 'Catholic church, Batouri', 'Serieminou', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Eglise_Catholique_diocese_de_Batouri.jpg', 20),
  ('batouri', 'images/places/gare-batouri.jpg', 'Gare routière de Batouri', 'Batouri bus station', 'Serieminou', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Gare_routi%C3%A8re_de_Batouri.jpg', 30),
  ('batouri', 'images/places/poste-batouri.jpg', 'La poste de Batouri', 'Batouri post office', 'Serieminou', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Poste_de_Batouri.jpg', 40),
  ('abong-mbang', 'images/places/abong-mbang.jpg', 'Abong-Mbang vue du quartier Haoussa', 'Abong-Mbang from the Hausa quarter', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Abong-Mbang_from_Quartier_Haussa.jpg', 10),
  ('abong-mbang', 'images/places/marche-abong-mbang.jpg', 'Marché d’Abong-Mbang', 'Abong-Mbang market', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Abong-Mbang_market_1.jpg', 20),
  ('abong-mbang', 'images/places/petit-marche-abong-mbang.jpg', 'Petit Marché, Abong-Mbang', 'Petit Marché, Abong-Mbang', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Petit_March%C3%A9e,_Abong-Mbang.JPG', 30),
  ('abong-mbang', 'images/places/tombes-abong-mbang.jpg', 'Anciennes tombes d’Abong-Mbang', 'Old graves in Abong-Mbang', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Old_graves_in_Abong-Mbang.jpg', 40),
  ('abong-mbang', 'images/places/macabo-abong-mbang.jpg', 'Macabos au marché d’Abong-Mbang', 'Cocoyams at Abong-Mbang market', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Cocoyams_for_sale.jpg', 50),
  ('reserve-du-dja', 'images/places/rochers-dja.jpg', 'Rochers de la réserve du Dja', 'Rocks of the Dja reserve', 'C. Hance', 'CC BY-SA 3.0 igo', 'https://commons.wikimedia.org/wiki/File:Dja_Faunal_Reserve-109438.jpg', 10),
  ('reserve-du-dja', 'images/places/rochers-foret-dja.jpg', 'Rochers et forêt, réserve du Dja', 'Rocks and forest, Dja reserve', 'C. Hance', 'CC BY-SA 3.0 igo', 'https://commons.wikimedia.org/wiki/File:Dja_Faunal_Reserve-109435.jpg', 20),
  ('reserve-du-dja', 'images/places/feuillage-dja.jpg', 'Feuillage, réserve du Dja', 'Foliage, Dja reserve', 'Mbollo Mbollo', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Foret_le_dja2.jpg', 30),
  ('reserve-du-dja', 'images/places/foret-dja.jpg', 'Forêt de la réserve du Dja', 'Forest of the Dja reserve', 'Mbollo Mbollo', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Foret_le_dja.jpg', 40),
  ('reserve-du-dja', 'images/places/hutte-dja.jpg', 'Hutte de feuilles, réserve du Dja', 'Leaf hut, Dja reserve', 'C. Hance', 'CC BY-SA 3.0 igo', 'https://commons.wikimedia.org/wiki/File:Dja_Faunal_Reserve-109441.jpg', 50),
  ('reserve-du-dja', 'images/places/entree-dja.jpg', 'Entrée de la réserve du Dja', 'Entrance to the Dja reserve', 'C. Hance', 'CC BY-SA 3.0 igo', 'https://commons.wikimedia.org/wiki/File:Dja_Faunal_Reserve-109434.jpg', 60),
  ('reserve-du-dja', 'images/places/chef-baka-dja.jpg', 'Chef baka, réserve du Dja', 'Baka chief, Dja reserve', 'Alejpalacio', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Chef_Baka_dans_la_reserve_du_dja.jpg', 70),
  ('parc-lobeke', 'images/places/buffles-lobeke.jpg', 'Buffles de forêt, parc de Lobéké', 'Forest buffalo, Lobéké National Park', 'mintour.gov.cm', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Buffle_dans_le_Parc_National_de_Lob%C3%A9k%C3%A9.jpg', 10),
  ('parc-lobeke', 'images/places/clairiere-lobeke.jpg', 'Clairière à éléphants, Lobéké', 'Elephant clearing, Lobéké', 'mintour.gov.cm', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Clairi%C3%A8re_dans_le_Parc_National_de_Lob%C3%A9k%C3%A9.JPG', 20),
  ('parc-lobeke', 'images/places/panthere-lobeke.jpg', 'Panthère, parc de Lobéké', 'Leopard, Lobéké National Park', 'mintour.gov.cm', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Panth%C3%A8re_dans_le_Parc_National_de_Lob%C3%A9k%C3%A9.jpg', 30),
  ('parc-lobeke', 'images/places/clairiere-buffle-lobeke.jpg', 'Buffle dans une clairière, Lobéké', 'Buffalo in a clearing, Lobéké', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Lob%C3%A9k%C3%A9_buffalo.jpg', 40),
  ('parc-lobeke', 'images/places/mirador-lobeke.jpg', 'Mirador du parc de Lobéké', 'Watchtower, Lobéké National Park', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:First_mirador_in_Lob%C3%A9k%C3%A9.jpg', 50),
  ('parc-lobeke', 'images/places/champignon-lobeke.jpg', 'Champignon, parc de Lobéké', 'Mushroom, Lobéké National Park', 'mintour.gov.cm', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Champignon_dans_le_Parc_National_de_Lob%C3%A9k%C3%A9.jpg', 60),
  ('parc-lobeke', 'images/places/riviere-sangha.jpg', 'Rivière Sangha, Tri-national de la Sangha', 'Sangha River, Sangha Trinational', 'JosepMGracia', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Sangha_River_in_Sangha_Trinational.jpg', 70),
  ('', 'images/places/danse-bertoua.jpg', 'Groupe de danse traditionnelle', 'Traditional dance group', 'Happiraphael', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:GroupeDanse1.jpg', 10),
  ('', 'images/places/manioc-seche.jpg', 'Manioc séché', 'Dried cassava', 'Amcaja', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Dried_manioc.jpg', 20),
  ('', 'images/places/campagne-belabo.jpg', 'Terres cultivées à Bélabo', 'Farmland in Bélabo', 'Baker landry', 'CC BY 4.0', 'https://commons.wikimedia.org/wiki/File:Parcelle_agricole_fra%C3%AEchement_labour%C3%A9e_%C3%A0_belabo_EST_cameroun.jpg', 30)
) v (slug, url, fr, en, author, license, source, sort) left join public.places p on p.slug = v.slug
on conflict (url) do nothing;

insert into public.faqs (question_fr, question_en, answer_fr, answer_en, sort) values
  ('Où se trouve Bertoua ?', 'Where is Bertoua?', 'Bertoua est le chef-lieu de la région de l’Est du Cameroun, sur la route nationale 1.', 'Bertoua is the capital of Cameroon’s East Region, on National Road 1.', 10),
  ('Comment aller à Bertoua depuis Yaoundé ou Douala ?', 'How do I get to Bertoua from Yaoundé or Douala?', 'Le plus courant est le car, au départ des agences de voyage de Yaoundé. Depuis Douala, passez d’abord par Yaoundé. Bertoua a aussi un aéroport : vérifiez auprès de la compagnie si des vols sont proposés en ce moment.', 'Most people take a coach from the travel agencies in Yaoundé. From Douala, go to Yaoundé first. Bertoua also has an airport: ask the airline whether flights are running at the moment.', 20),
  ('Quelle est la meilleure période pour visiter ?', 'When is the best time to visit?', 'La saison sèche, en général de décembre à février, rend les routes et les pistes plus faciles. En saison des pluies, prévoyez plus de temps de trajet.', 'The dry season, usually December to February, makes roads and tracks easier. In the rainy season, allow more travel time.', 30),
  ('Que peut-on voir autour de Bertoua ?', 'What is there to see around Bertoua?', 'Des forêts protégées comme Deng Deng, le Dja et Lobéké, le barrage de Lom Pangar, et des villes chargées d’histoire comme Doumé et Abong-Mbang. Tout est dans la page Destinations.', 'Protected forests such as Deng Deng, Dja and Lobéké, the Lom Pangar dam, and historic towns such as Doumé and Abong-Mbang. Everything is on the Destinations page.', 40),
  ('Faut-il un guide ?', 'Do I need a guide?', 'Oui pour les parcs et les réserves. Toutes les visites réservées sur ce site sont accompagnées par un guide touristique.', 'Yes for parks and reserves. Every visit booked on this website is led by a tourist guide.', 50),
  ('Combien de personnes participent à une visite ?', 'How many people take part in a visit?', '7 personnes au maximum, jamais plus. C’est mieux pour vous et pour la nature.', '7 people at most, never more. It is better for you and for nature.', 60),
  ('Comment le prix est-il calculé ?', 'How is the price calculated?', 'Il dépend du lieu, du nombre de personnes et de votre choix : partager la visite avec d’autres voyageurs, ou la garder pour votre groupe seul. Le prix exact s’affiche avant de réserver.', 'It depends on the place, the number of people and your choice: share the visit with other travellers, or keep it for your group only. The exact price is shown before you book.', 70),
  ('Puis-je annuler ma réservation ?', 'Can I cancel my booking?', 'Oui, jusqu’à 5 heures avant le début de la visite, depuis la page Mes réservations. Si vous aviez déjà payé, vous êtes remboursé.', 'Yes, up to 5 hours before the visit starts, from the My bookings page. If you had already paid, you are refunded.', 80),
  ('Que se passe-t-il si une visite est complète ?', 'What happens if a visit is full?', 'Vous pouvez vous inscrire sur la liste d’attente. Dès qu’une place se libère, vous recevez une notification et vous avez 2 heures pour l’accepter.', 'You can join the waiting list. As soon as a place is free, you get a notification and have 2 hours to accept it.', 90),
  ('Quelles précautions de santé prendre ?', 'What health precautions should I take?', 'Le certificat de vaccination contre la fièvre jaune est demandé à l’entrée au Cameroun et le paludisme est présent. Consultez un médecin ou un centre de vaccination plusieurs semaines avant le départ.', 'A yellow fever vaccination certificate is required to enter Cameroon and malaria is present. See a doctor or travel clinic several weeks before leaving.', 100)
on conflict (question_fr) do nothing;

insert into public.guides (name, languages) values ('Guide TEST 1', 'fr, en'), ('Guide TEST 2', 'fr') on conflict (name) do nothing;

-- TEST prices in FCFA, per person.
insert into public.rates (place_id, base_price, is_test) values (null, 15000, true) on conflict do nothing;
insert into public.rates (place_id, base_price, is_test)
select p.id, v.price, true from (values ('bertoua-centre', 5000), ('barrage-lom-pangar', 20000), ('parc-deng-deng', 30000), ('doume', 12000), ('batouri', 15000), ('abong-mbang', 15000), ('reserve-du-dja', 45000), ('parc-boumba-bek', 60000), ('parc-lobeke', 65000)) v (slug, price)
join public.places p on p.slug = v.slug on conflict do nothing;

-- TEST visits: every 3 days for a month, at 8:00 in Cameroon (7:00 UTC).
insert into public.slots (place_id, guide_id, starts_at, capacity)
select p.id, (select min(id) from public.guides), (current_date + d) + time '07:00' at time zone 'UTC', 7
from public.places p cross join generate_series(2, 32, 3) d where p.is_test
on conflict (place_id, starts_at) do nothing;

-- This first content is not news for the administrator: remove the alerts it has just created.
delete from public.admin_alerts where created_at = now();
