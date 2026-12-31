// Trajectoire · Le club de tes débuts, à toi : avec assez d'argent, tu peux le racheter pendant ta carrière et en devenir
// le président. Chaque été, une décision ; chaque saison, un classement, des comptes, et des scènes de président.
// État : p.own = {club, y (année du rachat), part (1 ou .5), paye, force (points de force ajoutés), fans (0 à 100), centre, stade,
//        act (décision de l'été), actY, sceneY, hist:[{y, div, rank, res}], mem}, p.ownSeen (la première visite), p.ownSold

const ownOn = ()=>!!p&&!p.daily&&!p.friend&&!p.story&&!p.centre;
const ownClub = ()=>p.own?allClubs().find(c=>c.name===p.own.club)||allClubs().find(c=>(c.orig||c.name)===p.own.orig):null;
const ownN = ()=>esc(p.own?ownClub()?.name||p.own.club:p.clubsHist[0]);
const firstClub = ()=>allClubs().find(c=>c.name===p.clubsHist?.[0])||null;
// le prix, en k€, selon la force du club et sa division
const clubPrice = c=>Math.round(Math.pow(Math.max(c.str-36,6),1.8)*36*(divOf(c.name)===2?.7:1)/100)*100;
const ownUnit = ()=>Math.max(500,Math.round(clubPrice(ownClub())*.06/50)*50);
const ownOpen = ()=>ownOn()&&!p.own&&!p.ownSold&&p.age>=23&&!!firstClub();

/* ============ L'onglet « Président », l'été ============ */
const OWN_ACTS = {
  recrue:{n:"Recruter deux bons joueurs",i:"✍️",d:"L'équipe est plus forte dès la reprise, puis l'effet s'use",k:2,go:o=>{ o.force += 5; },r:"Tu les as appelés toi-même. Le deuxième a cru à une blague et a raccroché. Deux fois."},
  centre:{n:"Agrandir le centre de formation",i:"🌱",d:"Le club gagne un peu de force chaque année, pour toujours",k:2.5,ok:o=>o.centre<3,go:o=>{ o.centre++; o.fans += 4; },r:"Douze lits de plus. La cuisinière a demandé un deuxième four, et elle a obtenu un deuxième four."},
  stade:{n:"Refaire une tribune",i:"🏟️",d:"Plus de places, donc plus d'argent chaque saison",k:3.5,ok:o=>o.stade<3,go:o=>{ o.stade++; o.fans += 6; },r:"L'architecte voulait du verre partout. Tu as gardé les vieux bancs en bois du virage. Les gens y ont gravé des noms."},
  places:{n:"Mettre les places à cinq euros",i:"🎟️",d:"Les supporters t'adorent, les comptes un peu moins",k:.6,go:o=>{ o.fans += 14; },r:"Le premier soir, la file d'attente fait le tour du stade et recommence. Il y a des gens qui n'étaient pas venus depuis quinze ans."}
};
function ownTab(){
  if(p.own) return ownCard();
  if(!ownOpen()) return "";
  const c = firstClub(), pr = clubPrice(c), half = Math.round(pr/2), near = p.money>=half*.4;
  if(!near) return "";
  const b = (part,cost,t,d)=>`<button class="btn" ${p.money<cost?"disabled":""} onclick="ownBuy(${part})">${t}<small>${money(cost)} · ${d}${p.money<cost?` · il te manque ${money(cost-p.money)}`:""}</small></button>`;
  return `<div class="card own"><div class="recap-hero">${crest(c,50)}<div class="rh-name"><span class="muted">Le club de tes débuts</span><h2>${esc(c.name)}</h2></div></div>
    <p class="story">Le propriétaire est fatigué. Il ne le crie pas sur les toits, mais il t'a regardé un peu longtemps en disant : « Il faudrait quelqu'un qui connaisse la maison. »</p>
    <p class="muted">${esc(leagueOf(c))} · force ${c.str} · prix demandé : <b>${money(pr)}</b>. Tu as ${money(p.money)}.</p>
    <div class="t own-t"><div class="f" style="width:${clamp(Math.round(p.money/pr*100),2,100)}%"></div></div>
    ${b(1,pr,"🔑 Le racheter seul","Tu décides de tout, tu gagnes tout, tu perds tout")}
    ${b(.5,half,"🤝 Le racheter avec d'anciens coéquipiers","Moitié prix, moitié des gains")}
    ${invested()?`<p class="muted" style="margin:8px 0 0;font-size:.85rem">Tes placements ne comptent pas : il faut d'abord les retirer dans « Ma vie ».</p>`:""}</div>`;
}
// première fois que le rachat est à ta portée : l'onglet le signale
const ownDue = ()=>p.own?p.own.actY!==p.year:ownOpen()&&!p.ownSeen&&p.money>=clubPrice(firstClub())/2;
const ownMood = f=>f>=80?"Ils ont peint ton visage sur un mur.":f>=60?"Ils te saluent par ton prénom.":f>=40?"Ils attendent de voir.":f>=20?"Ils commencent à siffler le bus.":"Il y a une banderole. Elle n'est pas gentille.";
function ownCard(){
  const o = p.own, c = ownClub(); if(!c) return "";
  const last = o.hist.at(-1), u = ownUnit(), done = o.actY===p.year;
  return `<div class="card own"><div class="recap-hero">${crest(c,50)}<div class="rh-name"><span class="muted">Président depuis ${o.y}${o.part<1?" · à parts égales":""}</span><h2>${esc(c.name)}</h2></div>${last?`<div class="rank"><b>${ordHtml(last.rank)}</b><span>${last.div===2?"en deuxième division":"en première division"}</span></div>`:""}</div>
    <p class="muted" style="margin:8px 0">${esc(leagueOf(c))} · force ${c.str} · centre ${o.centre}/3 · stade ${o.stade}/3</p>
    ${bar("Les supporters",o.fans,"var(--good)")}<p style="margin:6px 0 12px">${ownMood(o.fans)}${last?` Résultat de la saison : <b style="color:${last.res>=0?"var(--good)":"var(--bad)"}">${last.res>=0?"+":""}${money(last.res)}</b>.`:""}</p>
    ${done?`<p class="story">${OWN_ACTS[o.act]?`${OWN_ACTS[o.act].i} ${OWN_ACTS[o.act].r}`:"Cet été, tu laisses travailler les gens qui savent."}</p>`
      :`<h3>Ta décision de l'été</h3>${Object.entries(OWN_ACTS).filter(([,a])=>!a.ok||a.ok(o)).map(([k,a])=>{ const cost = Math.round(u*a.k*o.part); return `<button class="btn" ${p.money<cost?"disabled":""} onclick="ownAct('${k}')">${a.i} ${a.n}<small>${money(cost)} · ${a.d}</small></button>`; }).join("")}
      <button class="btn ghost" onclick="ownAct('rien')">Ne rien changer cet été</button>`}
    <button class="btn ghost" onclick="ownSell(this)">Vendre le club<small>On t'en propose ${money(ownValue())}</small></button></div>`;
}
const ownValue = ()=>Math.round(clubPrice(ownClub())*p.own.part*.9);
function ownAct(k){
  const o = p.own, a = OWN_ACTS[k]; if(!o||o.actY===p.year) return;
  if(a){ const cost = Math.round(ownUnit()*a.k*o.part); if(p.money<cost||(a.ok&&!a.ok(o))) return; p.money -= cost; a.go(o); o.fans = clamp(o.fans,0,100); }
  o.act = k; o.actY = p.year; applyWorld(); ownSync(); save(); offseasonScreen();
}
// si tu joues dans ton propre club, sa force suit
function ownSync(){ const c = ownClub(); if(c&&p.club.name===c.name) p.club.str = c.str; }
function ownSell(btn){
  if(!btn.dataset.sure){ btn.dataset.sure = "1"; btn.innerHTML = "Le vendre pour de bon ? Clique encore pour confirmer"; return; }
  const v = ownValue(), n = ownClub().name;
  p.money += v; p.moments.push(`${p.year} · Revend ${leC(n)}`); p.ownSold = {club:n,y:p.year}; p.own = null; applyWorld();
  if(p.club.name===n) p.club.str = CLUBS.find(c=>c.name===n)?.str||p.club.str;
  ui.toast = `<div>Tu rends les clés un vendredi. Il y en a trente et une, et personne n'a jamais su à quoi servait la dernière.</div>`;
  save(); offseasonScreen();
}
function ownBuy(part){
  const c = firstClub(); if(!ownOpen()||!c) return;
  const cost = Math.round(clubPrice(c)*part); if(p.money<cost) return;
  p.ownSeen = true; suiteStart("rachat",{part,cost,club:c.name});
}
SUITES.rachat = {title:"Les clés",label:"Le club de tes débuts",
  steps:[
    {img:"img/centre-exterieur.webp",alt:"Un petit stade, un matin",
      txt:D=>`Le notaire lit quarante pages à voix haute. Tu n'écoutes pas. Par la fenêtre, on voit le parking où tu attendais le bus, à tes débuts, avec un sac plus grand que toi. Il s'arrête. « Vous confirmez vouloir acquérir ${esc(leC(D.club))}, pour la somme de ${money(D.cost)} ? »`,
      ch:[{t:"Signer",primary:true,go:D=>{ ownStart(D); return "Il souffle sur l'encre. L'ancien propriétaire pose sur la table un trousseau de trente et une clés. « Celle-là ouvre tout, dit-il. Celle-là n'ouvre rien. Je n'ai jamais osé la jeter. »"; }},
          {t:"Reposer le stylo",go:D=>{ D.non = true; return "« Je comprends », dit le notaire, qui ne comprend pas. Dehors, le bus passe. Tu ne le prends pas, mais tu le regardes."; }}]},
    {when:D=>!D.non,img:"img/vestiaire.webp",alt:"Un vieux vestiaire",
      txt:()=>`Premier matin. Tu arrives trop tôt. Dans le couloir, une femme passe la serpillière. Elle lève la tête. « On n'entre pas avec des chaussures mouillées. » Puis elle te reconnaît. Il y a longtemps, elle t'avait déjà dit exactement la même phrase. Elle ne change rien à la phrase.`,
      ch:[{t:"Retirer tes chaussures",go:()=>{ p.own.fans += 8; p.own.mem.jour = "chaussures"; applyFx({moral:6}); return "Tu fais le tour de ton club en chaussettes. À midi, tout le monde le sait. À midi et demi, on t'a trouvé une paire de pantoufles, avec le blason."; }},
          {t:"Chercher ton ancien casier",go:()=>{ p.own.fans += 4; p.own.mem.jour = "casier"; applyFx({moral:8}); return "Il est à un gamin de quinze ans, maintenant. Au fond, sous l'étagère, il y a encore tes initiales, gravées avec une clé. Le gamin a ajouté les siennes à côté."; }},
          {t:"Convoquer tout le monde à neuf heures",go:()=>{ p.own.force += 2; p.own.mem.jour = "reunion"; return "Tu avais préparé un discours sur l'ambition. Le jardinier lève la main : « Et pour la tondeuse, on fait comment ? » Vous parlez de la tondeuse pendant une heure. C'était la bonne réunion."; }}]}
  ]
};
function ownStart(D){
  p.money -= D.cost; const c = allClubs().find(x=>x.name===D.club);
  p.own = {club:c.name,orig:c.orig||c.name,y:p.year,part:D.part,paye:D.cost,force:0,fans:55,centre:0,stade:0,act:null,actY:null,sceneY:null,hist:[],mem:{}};
  p.moments.push(`${p.year} · Rachète ${leC(c.name)}, le club de ses débuts${D.part<1?", avec d'anciens coéquipiers":""}`);
  p.rep = clamp(p.rep+5,0,100);
  if(typeof setUne==="function") setUne("Rachat",`${uneName()} S'OFFRE SON PREMIER CLUB`,`${esc(LeC(c.name))} change de mains. « Je connaissais déjà le chemin », a dit le nouveau président.`,"tribunes");
}

/* ============ La saison du président ============ */
// appelé au bilan, après divVerdict : le classement de ton club, puis ses comptes
function ownYear(){
  const o = p.own, c = ownClub(); if(!o||!c||!ownOn()) return null;
  o.club = c.name;
  let S = (p.divSim||[]).find(x=>x.country===c.country);
  if(!S){ S = divSeason(c.country,null); S.barW = chance(barChance(S.bar))?S.bar[0]:S.bar[1]; (p.divSim = p.divSim||[]).push(S); }
  const div = divOf(c.name), order = div===2?S.o2:S.o1, rank = order.indexOf(c.name)+1, n = order.length;
  const full = Math.round((c.str-42)*26*(.4+o.fans/100)*(div===2?.6:1)+(rank<=3?1200:rank<=5?400:rank>=n-1?-700:0)+o.stade*500-o.centre*150+R(-500,500));
  const res = Math.round(full*o.part), mv = S.down[0]===c.name?-1:S.up[0]===c.name?1:0;
  const paid = Math.max(res,-Math.round(p.money)); p.money = Math.max(0,p.money+paid);
  o.fans = Math.round(clamp(o.fans+(rank<=3?7:rank<=5?2:rank>=n-1?-9:-2)+(mv>0?14:mv<0?-10:0)+(50-o.fans)*.08,0,100));
  // un recrutement s'use, un centre de formation travaille tous les ans
  o.force = clamp(o.force-(o.force>0?1:0)+o.centre,-10,24);
  o.hist.push({y:p.year+1,div,rank,res:paid,mv}); o.hist = o.hist.slice(-25);
  if(rank===1&&div===1){ p.moments.push(`${p.year+1} · Président champion avec ${leC(c.name)}`); p.rep = clamp(p.rep+5,0,100); }
  return {club:c.name,div,rank,res:paid,mv,mine:p.club.name===c.name};
}
function ownSeasonCard(O){
  if(!O) return "";
  const t = O.mv>0?"Ton club monte en première division. Quelqu'un a mis une écharpe à la statue de la place.":O.mv<0?"Ton club descend. Ce soir-là, tu fais le tour du stade à pied, plusieurs fois.":O.rank===1?"Champion ! Tu as essayé d'avoir l'air d'un président. Ça a duré quatre secondes.":O.rank<=5?"Une bonne saison. Le jardinier a dit : « Pas mal. » Il ne dit jamais ça.":O.rank>=9?"La saison a été longue. Tu connais maintenant le numéro du banquier par cœur.":"Une saison tranquille, au milieu du tableau.";
  return `<div class="card own slim"><h3>🔑 Ton club : ${esc(O.club)}</h3><p><b>${O.rank}${ordFin(O.rank)}</b> ${O.div===2?"en deuxième division":"en première division"} · comptes : <b style="color:${O.res>=0?"var(--good)":"var(--bad)"}">${O.res>=0?"+":""}${money(O.res)}</b></p><p class="muted" style="margin:0">${t}</p></div>`;
}

/* ============ Les scènes du président ============ */
const owC = ()=>ownN();
/** @type {any[]} */
const OWN_SCENES = [
  {id:"ownCoach",scene:"argent",own:()=>true,
    txt:()=>`Onze heures du soir. L'entraîneur ${duC(owC())} est au bout du fil. Cinq défaites de suite. Il ne demande pas à rester. « Je voulais que vous l'appreniez par moi : je crois que je ne sais plus faire. »`,
    ch:[{t:"« Dormez. On en reparle dimanche. »",risk:{p:.6,good:{own:{fans:5,force:2},moral:3,txt:"Dimanche, ils gagnent 4-0. Il ne t'appelle pas. Il t'envoie une photo de son chien, avec l'écharpe du club."},bad:{own:{fans:-7,force:-1},txt:"Dimanche, ils perdent 4-0. Il t'attendait déjà devant ta porte avec son badge dans une enveloppe."}}},
        {t:"Le remplacer par l'entraîneur des petits",fx:{own:{fans:4,force:1}},why:"Elle entraînait les moins de onze ans. Le premier jour, elle fait asseoir les pros par terre, en rond. Ils s'assoient."},
        {t:"Prendre un grand nom, très cher",cond:()=>p.money>=900,fx:{money:-800,own:{force:4,fans:-2}},why:"Il arrive avec trois adjoints et une machine à café. L'équipe joue mieux. La machine à café fait un bruit terrible."}]},
  {id:"ownCapitaine",scene:"argent",own:()=>true,
    txt:()=>`Une offre énorme pour le capitaine ${duC(owC())}. Assez pour payer deux ans de salaires. Il a trente ans, il est né à trois rues du stade, et il est assis en face de toi. « C'est vous qui décidez, président. » Ça fait drôle, président.`,
    ch:[{t:"Le vendre",fx:{money:1500,own:{fans:-12,force:-3}},why:"Il te serre la main. « Je comprends. » Sur le chemin de la sortie, il éteint la lumière du couloir, par habitude. Il l'éteignait tous les soirs."},
        {t:"Refuser, sans lui demander",fx:{own:{fans:9,force:1},moral:3},why:"Il ferme les yeux une seconde. « Ma femme avait déjà fait les cartons. » Puis il se lève. « Je vais aller lui dire de les défaire. »"},
        {t:"« Et toi, tu veux quoi ? »",risk:{p:.55,good:{own:{fans:7,force:2},moral:4,txt:"Personne ne lui avait jamais posé la question. Il réfléchit très longtemps. « Finir ici. » Vous écrivez le contrat au dos d'une feuille de match."},bad:{money:1200,own:{fans:-5,force:-3},txt:"« Partir, dit-il. Une fois. Voir. » Tu le laisses partir. Il t'enverra une carte postale, avec un stade dessus."}}}]},
  {id:"ownMaillot",scene:"medias",own:()=>true,
    txt:()=>`Le nouveau sponsor veut changer les couleurs du maillot. Le turquoise, paraît-il, se vend mieux. Il pose un prototype sur ton bureau. La dame de l'accueil passe la tête, voit le maillot, et repart sans rien dire. C'est la première fois.`,
    ch:[{t:"Garder les vieilles couleurs",fx:{own:{fans:10},money:-250},why:"Le sponsor s'en va. Le samedi, une banderole : « Merci pour le bleu ». Votre maillot n'est même pas bleu. Le tissu était en promotion."},
        {t:"Accepter pour les matchs à l'extérieur",fx:{own:{fans:-3},money:600},why:"Vous gagnez les quatre premiers matchs en turquoise. Au cinquième, les supporters réclament le turquoise. Tu renonces à comprendre."}]},
  {id:"ownCle",scene:"perso",own:()=>d2Seen("ownCle"),
    txt:()=>"La trente et unième clé, celle qui n'ouvre rien, est restée sur le trousseau. Un soir, tu fais le tour du stade et tu l'essaies partout. Derrière la chaufferie, une petite porte peinte de la même couleur que le mur. La clé tourne.",
    ch:[{t:"Entrer",fx:{moral:7,own:{fans:3}},why:"Un débarras. Des cartons, et dans les cartons, toutes les photos d'équipe depuis cent ans. Tu cherches la tienne. Quelqu'un avait écrit au dos, à côté de ton nom : « À suivre »."},
        {t:"Refermer, et garder le secret",fx:{moral:5},why:"Tu remets la clé dans ta poche. Le jour où tu vendras, tu diras au suivant qu'elle n'ouvre rien, et que tu n'as jamais osé la jeter."}]},
  {id:"ownGamin",scene:"terrain",own:()=>true,
    txt:()=>`Au centre ${duC(owC())}, on t'arrête sur le bord du terrain. Il n'y a de la place que pour un contrat, et ils sont deux. L'éducateur ne sait pas. Il te tend sa feuille. Il y a quelques années, sur une feuille comme celle-là, il y avait ton nom.`,
    ch:[{t:"Prendre les deux",fx:{money:-300,own:{force:2,fans:4},moral:6},why:"« On n'a pas le budget », dit l'éducateur. « Je sais, tu réponds. C'est moi, le budget. » Les deux gamins ont compris avant lui. Ils courent déjà."},
        {t:"Laisser l'éducateur choisir",fx:{own:{force:2}},why:"« C'est votre métier, pas le mien. » Il hoche la tête, soulagé, puis moins. Le soir, tu croises celui qui n'a pas été pris. Tu descends de voiture."},
        {t:"Jouer dix minutes avec eux",fx:{form:-1,moral:5,own:{force:1,fans:2}},why:"Le plus petit te met un petit pont. Il s'arrête, horrifié d'avoir fait ça au président. C'est lui que tu gardes. L'autre, tu l'envoies avec un mot chez un ami."}]},
  {id:"ownOffre",scene:"argent",own:()=>p.year-p.own.y>=2,
    txt:()=>`Trois hommes en costume identique. Ils veulent ${leC(owC())}. Ils ont prévu un nouveau stade, à vingt kilomètres, avec un centre commercial autour. Sur leur maquette, il y a de tout petits arbres. Il n'y a pas de tribune en bois.`,
    ch:[{t:"Leur faire visiter le vieux stade",fx:{rep:2,own:{fans:8}},why:"La dame de ménage les attend à l'entrée. « On n'entre pas avec des chaussures mouillées. » Il ne pleut pas depuis trois semaines. Ils repartent."},
        {t:"Prendre leur argent, garder le club",risk:{p:.45,good:{money:2500,own:{force:2},txt:"Ils achètent dix pour cent, et trois sièges en tribune présidentielle. Au bout d'un mois, ils viennent en écharpe. Tous les trois la même."},bad:{own:{fans:-10},txt:"La réunion fuite dans le journal. Le dimanche, on a accroché de tout petits arbres sur ta voiture."}}}]},
  {id:"ownSelf",scene:"vestiaire",own:()=>p.club.name===p.own.club,
    txt:()=>"L'entraîneur t'a laissé sur le banc. Toi, le joueur. Le lendemain, il est convoqué dans le bureau du président. Toi aussi. Il frappe, il entre, il s'assoit. Il a mis une cravate. Vous vous regardez.",
    ch:[{t:"« Vous avez bien fait. »",fx:{trust:9,own:{fans:4},moral:-1},why:"Il desserre sa cravate. « Je n'ai pas dormi. » « Moi non plus. Le banc est très dur. » Le mois suivant, tu fais changer le banc."},
        {t:"« Le président comprend. Le joueur, non. »",fx:{trust:3,form:4,moral:2},why:"Il éclate de rire, puis il voit que tu ne ris pas, puis tu ris. Le mardi, à l'entraînement, le joueur court comme un remplaçant."},
        {t:"Exiger d'être titulaire",fx:{play:10,trust:-10,own:{fans:-9}},why:"Tu joues samedi. Personne ne siffle. C'est une petite ville : ils se contentent de ne pas applaudir."}]},
  {id:"ownFace",scene:"rival",own:()=>{ const c = ownClub(); return !!c&&c.name!==p.club.name&&c.country===p.club.country&&divOf(c.name)===divOf(p.club.name); },
    txt:()=>`Samedi, ton équipe affronte ${leC(owC())}. Ton équipe contre ton club. La ligue a envoyé un courrier de sept pages pour te rappeler que tu dois faire de ton mieux. L'intendant ${duC(owC())} a préparé deux écharpes, « au cas où ».`,
    ch:[{t:"Jouer pour gagner, comme toujours",risk:{p:.55,good:{rep:4,trust:4,own:{fans:-2},txt:"Vous gagnez, grâce à toi. Tu ne fêtes rien. Le lundi, tu convoques tes joueurs pour leur demander comment ils ont pu te laisser autant d'espace."},bad:{moral:-2,own:{fans:6},txt:"Vous perdez. Tu es furieux. Puis tu regardes le classement, et tu ne sais plus quel visage faire."}}},
        {t:"Demander à ne pas jouer",fx:{trust:-2,rep:1,own:{fans:3}},why:"Tu regardes le match debout, au milieu du terrain, enfin, sur la ligne. À chaque but, une moitié de toi se lève. Quatre buts. Tu as mal aux jambes."}]}
];
for(const s of OWN_SCENES) s.cond = ()=>false;
/** @type {any[]} */ (EVENTS).push(...OWN_SCENES);
function ownNext(){
  if(!p.own||!ownOn()||p.own.sceneY===p.year||p.evIdx<1||!chance(p.calm?.35:.6)) return null;
  const ok = OWN_SCENES.filter(s=>s.own()&&!(p.used[s.id]>=2)); if(!ok.length) return null;
  const least = Math.min(...ok.map(s=>p.used[s.id]||0));
  p.own.sceneY = p.year; return pick(ok.filter(s=>(p.used[s.id]||0)===least));
}
// effet d'un choix sur ton club : {fans, force}
function ownFx(v){
  const o = p.own; if(!o) return [];
  const out = [];
  if(v.fans){ const was = o.fans; o.fans = clamp(o.fans+v.fans,0,100); if(o.fans!==was) out.push({k:"Tes supporters",v:o.fans-was}); }
  if(v.force){ o.force = clamp(o.force+v.force,-10,24); out.push({k:"Force de ton club",v:v.force}); applyWorld(); ownSync(); }
  return out;
}
// quand ton club te parle à travers son président : c'est toi
const ownBossSay = club=>p.own&&p.own.club===club?`<div class="cf-say boss-say">${avatarSvg(p.look,46,clubColors(club).a)}<div><b>${esc(p.name)}<small>Président ${esc(duC(club))}</small></b><p>« Je me connais. Je vais demander trop, et je vais finir par céder. »</p></div></div>`:"";

/* ============ Après la carrière ============ */
AFTER.proprio = {n:"T'occuper de ton club",d:"Tu as déjà le bureau, les clés et les pantoufles.",ok:()=>!!p.own};
{ const was = AFTER.boss.ok; AFTER.boss.ok = ()=>was()&&!p.own; }
AFTER_STORIES.proprio = {steps:[
  {t:()=>`Premier lundi sans entraînement. Tu arrives ${auC(owC())} à sept heures. Personne ne t'attend si tôt. Sur ton bureau, une pile : le toit fuit, le car est en panne, et une lettre d'enfant demande si on peut agrandir les buts.`,ch:[
    {t:"Commencer par le toit",s:1,txt:"Tu montes toi-même avec le jardinier. Vous réparez le toit. Vous en cassez un autre."},
    {t:"Commencer par la lettre",s:2,txt:"Tu réponds à la main, trois pages. Vingt ans plus tard, on te dira qu'elle est encadrée dans une cuisine."},
    {t:"Commencer par les comptes",risk:{p:.6,good:{s:2,txt:"Tu trouves une erreur vieille de neuf ans. Le club est un peu moins pauvre que prévu."},bad:{s:0,txt:"Tu trouves une erreur vieille de neuf ans. Dans l'autre sens."}}}]},
  {t:()=>"Un samedi, l'équipe perd et tout le stade se tourne vers la tribune présidentielle. Vers toi. C'est la première fois qu'on te siffle en costume.",ch:[
    {t:"Descendre dans le virage",s:2,txt:"Ils continuent de siffler, mais ils te font une place. Tu finis le match debout, entre un boulanger et une grand-mère qui connaît mieux la tactique que toi."},
    {t:"Rester assis, bien droit",s:1,txt:"Tu tiens jusqu'au bout. En bas, un vieux monsieur soulève sa casquette. Il a connu pire."},
    {t:"Annoncer une grande star",risk:{p:.4,good:{s:2,txt:"Elle vient. Vraiment. Elle voulait un endroit calme. Elle reste six ans."},bad:{s:-1,txt:"Elle vient, joue onze minutes, et repart avec le car du match d'après."}}}]},
  {t:()=>"Un gamin du centre signe son premier contrat dans ton bureau. Il ne lit pas. Sa main tremble. Il te demande si tu as un conseil.",ch:[
    {t:"« Regarde bien le parking. Tu t'en souviendras. »",s:2,txt:"Il va à la fenêtre. Il reste là un moment. Le bus passe."},
    {t:"« Lis avant de signer. »",s:1,txt:"Il lit tout, à voix haute, quarante pages. Tu avais oublié que c'était aussi long."},
    {t:"Lui donner la trente et unième clé",s:2,txt:"« Elle n'ouvre rien », tu lui dis. Il la met dans sa poche avec précaution. Il cherchera pendant des années."}]}],
  end:[()=>`Tu finis par passer la main. ${LeC(ownN())} est toujours là, un peu cabossé. Le mardi, tu viens boire un café. On te laisse encore entrer avec des chaussures mouillées.`,
       ()=>`Dix ans plus tard, ${leC(ownN())} n'a rien gagné d'immense, et n'a plus jamais eu peur de fermer. À l'entrée, il y a une plaque avec ton nom. Quelqu'un la frotte tous les vendredis.`,
       ()=>`Quinze ans plus tard, ${leC(ownN())} dispute la Coupe des Champions. Tu regardes l'hymne depuis le tunnel, en pantoufles. Personne ne t'a fait de remarque.`]};

// dans le film de carrière
function ownFilmFrame(){
  const o = p.own||p.ownSold; if(!o) return null;
  return filmFrame("Les clés",p.own?`${cap1(leC(ownN()))}, le club de tes débuts, est à toi.`:`Pendant quelques années, ${leC(esc(o.club))} a été à toi.`,"");
}
