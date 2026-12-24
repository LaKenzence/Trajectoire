// Trajectoire · Les clubs de deuxième division, tous fictifs (chargé juste après donnees.js ; la vie des deux divisions est dans divisions.js)
// dix clubs de deuxième division par pays : [ville, préfixe], du plus fort au plus faible
const DIV2_NAMES = {
  FR:[["Clairvaux-sur-Mer","Étoile"],["Hautebrune","Stade"],["Saint-Gildas","AS"],["Mornac","FC"],["Vieux-Pont","US"],["Trécourt","Racing"],["La Ferrière","SC"],["Bois-le-Comte","Entente"],["Pont-Royan","AC"],["Aubeterre","Union"]],
  ES:[["Puente Real","CD"],["Almenar","UD"],["Villaseca","Racing"],["Costa Blanca","Atlético"],["Montefrío","SD"],["Alcazaba","CF"],["Ribadona","Deportivo"],["Campoverde","Unión"],["Tarazuela","Real"],["Los Pinos","CD"]],
  EN:[["Millbridge","Town"],["Saltmarsh","City"],["Oakhurst","United"],["Redcliff","Rovers"],["Thornbury Vale","Albion"],["Ironbridge","Wanderers"],["Low Moor","Athletic"],["Penrose","County"],["Eastwick","Orient"],["Coldharbour","Rangers"]],
  IT:[["Monteverde","US"],["Castelmare","Calcio"],["Fontebella","AC"],["Rocca d'Oro","AS"],["Belforte","FC"],["Valserena","Virtus"],["Torrenova","Sporting"],["Campofiore","SS"],["Acquaviva","Pro"],["Portocenere","US"]],
  DE:[["Steinbach","SV"],["Waldkirch","TSV"],["Falkenau","FC"],["Rosenthal","VfL"],["Mühlhafen","SC"],["Birkenfeld","Eintracht"],["Hagenau","Fortuna"],["Silberberg","SpVgg"],["Seewinkel","VfR"],["Dornbach","TuS"]],
  PT:[["Vale Verde","CD"],["Penafirme","FC"],["Santa Clara","Desportivo"],["Monte Real","União"],["Areias","SC"],["Lousada","AD"],["Torres Novas","GD"],["Barcelinhos","Atlético"],["Praia Norte","CF"],["Covilhares","Sporting"]],
  BE:[["Zandhoven","KV"],["Haspengouw","KSK"],["Marchienne","RFC"],["Dendermeer","KFC"],["Rochevigne","Union"],["Lommelgem","SK"],["Virelles","Olympic"],["Kortenberg","KVV"],["Bastognard","Excelsior"],["Tubeuf","RUS"]],
  BR:[["Campo Largo","Guarani"],["Serra Azul","Operário"],["Pontal","Náutico"],["Nova Esperança","EC"],["Ipê Roxo","América"],["Rio Manso","Comercial"],["Cachoeira","Botafogo"],["Lagoa Seca","Treze"],["Mata Verde","SC"],["Barra Funda","Juventus"]],
  AR:[["Cerro Alto","Almagro"],["Laguna Larga","Sportivo"],["Tres Arroyos","Ferro"],["Las Lomas","Temperley"],["Villa Luz","Atlanta"],["Punta Brava","Aldosivi"],["El Trébol","Unión"],["Monte Grande","Defensores"],["San Fermín","Belgrano"],["Arroyo Hondo","CA"]],
  SN:[["Diourbel","Baol"],["Fatick","AS"],["Podor","Fouta"],["Bignona","US"],["Matam","Stade"],["Richard-Toll","Walo"],["Tivaouane","ASC"],["Joal","Lagune"],["Bakel","FC"],["Sédhiou","Étoile"]],
  MA:[["El Jadida","Difaa"],["Khouribga","Olympique"],["Berkane","Renaissance"],["Beni Mellal","Raja"],["Larache","Chabab"],["Essaouira","Amal"],["Nador","Hilal"],["Settat","Nahda"],["Taza","Association"],["Ouarzazate","Stade"]],
  CI:[["Grand-Bassam","Moossou"],["Soubré","Stella"],["Divo","AFAD"],["Séguéla","Worodougou"],["Odienné","Denguélé"],["Bondoukou","Zanzan"],["Adzopé","US"],["Dabou","AS"],["Sassandra","Océan"],["Ferké","FC"]],
  NL:[["Harderwijkse","VV"],["Oosterdam","FC"],["Venloo","VVV"],["Dordtrecht-Zuid","FC"],["Sittardia","Fortuna"],["Volendijk","FC"],["Telstra","SC"],["Emmenoord","FC"],["Helmondse","Sport"],["Oss-West","TOP"]],
  TR:[["Bursalı","Yeşil SK"],["Samsunova","Kırmızı"],["Eskihisar","Es-Es"],["Göztepeli","İzmir SK"],["Adanalı","Demir"],["Denizkent","Horoz"],["Malatyum","Kayısı"],["Boludağ","SK"],["Giresunlu","Çotanak"],["Mersinli","İdman"]],
  US:[["Sacramento Oaks","Republic"],["Tampa Shore","Rowdies"],["Phoenix Mesa","Rising"],["Louisville Creek","City"],["Oakland Hills","Roots"],["Tulsa Plains","Athletic"],["Memphis Bend","901"],["Hartford Mills","SC"],["El Paso Norte","Locomotive"],["Detroit River","FC"]],
  JP:[["Omiyama","Ardija"],["Sendai-Higashi","Vegalta"],["Nagasaka","V-Varen"],["Okayamato","Fagiano"],["Tokushiba","Vortis"],["Yamagawa","Montedio"],["Kofuji","Ventforet"],["Kumamori","Roasso"],["Matsumine","Yamaga"],["Gunmara","Thespa"]]
};
/** @type {any[]} */
const DIV2 = [];
for(const [code,list] of Object.entries(DIV2_NAMES)){
  const low = CLUBS.filter(c=>c.country===code).map(c=>c.str).sort((a,b)=>a-b), top = (low[0]+low[1])/2;
  list.forEach(([city,pre],i)=>DIV2.push({name:`${pre} ${city}`,country:code,str:clamp(Math.round(top-i*1.5),40,95),d2:true}));
}
