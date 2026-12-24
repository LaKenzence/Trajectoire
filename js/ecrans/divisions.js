// Trajectoire · Deux divisions : le dernier descend, le premier de la division du dessous monte, et le neuvième joue un
// barrage contre le deuxième du dessous. La saison d'après se joue vraiment en deuxième division : autres adversaires,
// autres stades, autre salaire. Les clubs changent de division dans le pays de ton club (et dans celui du club que tu possèdes).
// État : p.divs = {nom d'origine du club: 1 ou 2} (seulement ceux qui ont changé), p.divSim = [résultats de la saison à appliquer],
//        p.divEv = {k:"barrage"|"descente"|"montee", club, opp, seen}, p.divMem = {promis, prime} (les paroles données en descendant)

const divOn = ()=>!!p&&!p.daily&&!p.friend&&!p.story&&!p.centre&&!p.retired&&!!p.club;
const allClubs = ()=>[...CLUBS.filter(c=>!c.d2),...DIV2];
const origOf = n=>NAME_ORIG[n]||n;
// la division d'un club, par son nom affiché
function divOf(name){ const o = origOf(name); return p?.divs?.[o]||(DIV2.some(c=>(c.orig||c.name)===o)?2:1); }
const leagueOf = c=>COUNTRIES[c.country].league+(divOf(c.name)===2?" 2":"");
// les clubs du championnat où joue ce club, ou d'une division précise
const divClubs = (country,div)=>allClubs().filter(c=>c.country===country&&divOf(c.name)===div);
const leagueClubs = c=>divClubs(c.country,divOf(c.name));
// les clubs de deuxième division qui sont montés entrent dans CLUBS (ils font des offres, se croisent en coupe) ; appelé par applyWorld
function divWorld(){
  for(let i=CLUBS.length-1;i>=0;i--) if(CLUBS[i].d2) CLUBS.splice(i,1);
  if(p?.divs) for(const c of DIV2) if(p.divs[c.orig||c.name]===1) CLUBS.push(c);
}

/* ============ La saison des deux divisions ============ */
const divOrder = list=>list.map(c=>({n:c.name,s:c.str+R(-9,9)})).sort((a,b)=>b.s-a.s).map(x=>x.n);
// known : le classement déjà joué par ton club, {div, order}
function divSeason(country,known){
  const o1 = known?.div===1?known.order:divOrder(divClubs(country,1)), o2 = known?.div===2?known.order:divOrder(divClubs(country,2));
  return {country,o1,o2,down:[o1.at(-1)],up:[o2[0]],bar:[o1.at(-2),o2[1]],barW:null};
}
const strOf = n=>allClubs().find(c=>c.name===n)?.str||50;
/** @type {(b:any[])=>number} */
const barChance = ([a,b])=>clamp(.55+(strOf(a)-strOf(b))*.03,.2,.85);
function divVerdict(order){
  p.divEv = null; p.divSim = [];
  if(!divOn()) return null;
  const me = p.club.name, S = divSeason(p.club.country,{div:divOf(me),order});
  p.divSim.push(S);
  const k = S.down.includes(me)?"descente":S.up.includes(me)?"montee":S.bar.includes(me)?"barrage":null;
  if(k==="barrage"){ const o = S.bar.find(n=>n!==me), c = allClubs().find(x=>x.name===o); p.divEv = {k,club:me,top:S.bar[0]===me,opp:{name:o,country:c.country,str:c.str}}; }
  else { S.barW = chance(barChance(S.bar))?S.bar[0]:S.bar[1]; if(k) p.divEv = {k,club:me}; }
  return p.divEv;
}
// ce que la presse en retient, quand il ne s'agit pas de toi
function divNews(){
  const S = p.divSim?.[0]; if(!S||p.divEv) return [];
  return [`${LeC(S.down[0])} descend en deuxième division, ${leC(S.up[0])} prend sa place.`];
}
// les clubs changent de division à l'entrée de l'été ; un barrage qu'on n'a pas joué se décide tout seul
function divClose(){
  const L = p.divSim||[]; if(!L.length) return;
  p.divs = p.divs||{}; const w = p.world = p.world||{}, was = divOf(p.club.name), me = p.club.name;
  const move = (n,d)=>{ if(divOf(n)===d) return; p.divs[origOf(n)] = d; w[n] = clamp((w[n]||0)+(d===1?4:-4),-18,18); };
  for(const S of L){
    S.down.forEach(n=>move(n,2)); S.up.forEach(n=>move(n,1));
    const win = S.barW||(chance(barChance(S.bar))?S.bar[0]:S.bar[1]);
    if(win===S.bar[1]){ move(S.bar[0],2); move(S.bar[1],1); }
  }
  const now = divOf(me), s = p.seasons.at(-1);
  if(now!==was&&s){ s.mv = now>was?-1:1; p.moments.push(now>was?`${p.year+1} · Descend en deuxième division avec ${leC(me)}`:`${p.year+1} · Monte en première division avec ${leC(me)}`); }
  p.divSim = []; p.divEv = null;
  applyWorld();
  const mine = allClubs().find(c=>c.name===me); if(mine) p.club.str = mine.str;
}

/* ============ Au bilan ============ */
function divSeasonCard(){
  const V = p.divEv; if(!V) return "";
  const o = V.opp?esc(leC(V.opp.name)):"";
  const x = {descente:["📉","Relégué","La saison prochaine, le club jouera en deuxième division."],montee:["📈","Promu","La saison prochaine, le club jouera en première division."],
    barrage:["⚔️","Le barrage",V.top?`Neuvièmes : il reste un match pour ne pas descendre, contre ${o}.`:`Deuxièmes : il reste un match pour monter, contre ${o}.`]}[V.k];
  return `<div class="card divk ${V.k}"><h3>${x[0]} ${x[1]}</h3><p>${x[2]}</p></div>`;
}
// la zone de montée, de barrage ou de descente, dans les classements
function divZone(pos,n,div){ return div===2?(pos===1?"z-up":pos===2?"z-bar":""):pos===n?"z-down":pos===n-1?"z-bar":""; }
const divLegend = div=>`<p class="muted z-key">${div===2?'<i class="z-up"></i> monte <i class="z-bar"></i> joue le barrage':'<i class="z-bar"></i> joue le barrage <i class="z-down"></i> descend'}</p>`;

/* ============ Le barrage ============ */
const dvOpp = D=>esc(D.opp.name), dvMe = ()=>esc(p.club.name), dvGk = ()=>p.pos==="GB", dvBack = ()=>dvGk()||p.pos==="DEF";
const dvP = (D,b)=>clamp(b+(p.lvl-D.opp.str)*.008+(D.elan||0),.25,.88);
const dvGoal = (D,side,min,who)=>{ D.s[side]++; D.log.push(side?`🔴 ${min}' But ${esc(duC(D.opp.name))}.`:who?`⚽ ${min}' But ${deN(esc(p.name))} !`:`⚽ ${min}' But ${duC(dvMe())} !`); };
function dvScore(D,st){
  if(!D.s||!st?.min&&!D.over) return "";
  return `<div class="card ad-match"><div class="broadcast" aria-label="Score : ${dvMe()} ${D.s[0]}, ${dvOpp(D)} ${D.s[1]}"><div class="bc-team">${crest(p.club,30)}<span>${dvMe()}</span></div><div class="bc-score"><b>${D.s[0]}</b><i>–</i><b>${D.s[1]}</b><span class="bc-clock">${D.over?"FIN":st.min}</span></div><div class="bc-team r"><span>${dvOpp(D)}</span>${crest(D.opp,30)}</div></div>
    ${D.log.length?`<ul class="mlog">${D.log.map((l,i)=>mlogLi(l,i,null)).join("")}</ul>`:""}</div>`;
}
const barWin = D=>{ D.over = true; D.win = true; return D.top?"Coup de sifflet. Vous restez en première division. Personne ne crie victoire. Tout le monde s'assoit, là où il est, comme après avoir porté un piano jusqu'au sixième étage."
  :"Coup de sifflet. Vous montez. Le gardien remplaçant court dans tous les sens sans savoir où aller, et c'est exactement ce que tout le monde ressent."; };
const barLose = D=>{ D.over = true; D.win = false; return D.top?"Coup de sifflet. C'est fini. Vous descendez. En face, des joueurs que personne ne connaissait en août pleurent de joie, et tu n'arrives même pas à leur en vouloir."
  :"Coup de sifflet. Vous restez en deuxième division. Il fallait trente-sept matchs pour monter. Vous en avez réussi trente-six."; };
SUITES.barrage = {title:"Le barrage",head:dvScore,
  steps:[
    {img:"img/tunnel.webp",alt:"Le tunnel qui mène à la pelouse",enter:D=>{ D.s = [0,0]; D.log = []; D.elan = 0; },
      txt:D=>D.top?`Neuvièmes. Il reste un match, un seul, contre ${esc(leC(D.opp.name))}, deuxième de la division du dessous. Le gagnant jouera en première division. Dans le car, personne n'a mis de musique. Le chauffeur a gardé la radio éteinte, lui aussi. Il a deux enfants inscrits à l'école du club.`
        :`Deuxièmes, à un point près. Il reste un match, un seul, contre ${esc(leC(D.opp.name))}, neuvième de la division du dessus. Le gagnant jouera en première division. Leur car a deux étages et des vitres teintées. Le vôtre s'est arrêté pour mettre de l'essence.`,
      ch:[{t:"Dire un mot au vestiaire",go:D=>{ D.elan = .05; return "« Dans vingt ans, personne ne nous demandera combien on gagnait. On nous demandera ce qu'on a fait ce soir. » Tu ne l'avais pas préparé. Le coach range sa feuille : il n'a rien à ajouter."; }},
          {t:"Fermer les yeux, cinq minutes",go:D=>{ D.elan = .04; return "Tu refais le chemin dans ta tête, depuis le premier ballon. Quand tu rouvres les yeux, l'intendant a posé ton maillot sur tes genoux, bien à plat."; }},
          {t:"Regarder l'adversaire s'échauffer",go:D=>{ D.elan = .05; return `Le numéro quatre ${esc(duC(D.opp.name))} se masse la cuisse gauche quand il croit que personne ne regarde. Tu regardes.`; }}]},
    {min:"34'",txt:()=>({ATT:"Trente-quatrième minute. Une déviation, et te voilà seul côté gauche. Le défenseur revient. Tu l'entends respirer.",
        MIL:"Trente-quatrième minute. Le ballon te revient à vingt mètres, un peu haut, un peu vite. Tout le stade a déjà crié « tire ».",
        DEF:"Trente-quatrième minute. Leur ailier a pris deux mètres d'avance. Derrière toi, il n'y a plus que ton gardien.",
        GB:"Trente-quatrième minute. Corner. Le ballon monte, et la surface devient un wagon de métro à six heures du soir."})[p.pos],
      ch:[{t:()=>({ATT:"Le provoquer balle au pied",MIL:"Frapper, sans réfléchir",DEF:"Tacler",GB:"Sortir et boxer"})[p.pos],duel:()=>({ATT:"dribble",MIL:"frappe",DEF:"tacle",GB:"aerien"})[p.pos],p:D=>dvP(D,.5),go:(D,ok)=>dvFirst(D,ok)},
          {t:()=>({ATT:"Centrer pour l'autre attaquant",MIL:"Ouvrir sur l'aile",DEF:"Le ralentir, et attendre du renfort",GB:"Rester sur ta ligne"})[p.pos],p:D=>dvP(D,.54),go:(D,ok)=>dvFirst(D,ok)}]},
    {min:"71'",txt:D=>`Soixante et onzième minute, ${D.s.join("-")}. ${D.s[0]>D.s[1]?"Ils poussent. Votre moitié de terrain a l'air deux fois plus petite que la leur.":"Il faut un but, et les jambes pèsent. Le quatrième arbitre regarde sa montre. Toi aussi."} Le ballon arrive vers toi.`,
      ch:[{t:()=>dvGk()?"Relancer long, tout de suite":"Partir en contre",p:D=>dvP(D,.48),go:(D,ok)=>{ if(ok) dvGoal(D,0,73); else dvGoal(D,1,73); return dvTail(D,ok?"Trois passes, trente mètres chacune. Le filet tremble avant que leurs défenseurs aient fini de se retourner.":"Le ballon est perdu à la deuxième passe. Il revient deux fois plus vite. But. Tu as encore la main en l'air pour demander le hors-jeu."); }},
          {t:"Garder le ballon, calmer tout le monde",p:D=>dvP(D,.62),go:(D,ok)=>{ if(!ok&&D.s[0]>D.s[1]) dvGoal(D,1,79); else if(ok&&D.s[0]<D.s[1]) dvGoal(D,0,79); return dvTail(D,ok?"Vingt-deux passes. Les sifflets d'en face se transforment en silence, puis en montres qu'on regarde.":"Une passe trop courte, et tout est à refaire. Le coach a jeté sa bouteille. Elle était pleine."); }}]},
    {min:"TAB",when:D=>!D.over,txt:D=>dvGk()?`${D.s.join("-")} après la prolongation. Tirs au but. Quatre partout. Leur capitaine marche vers toi. S'il rate, ${D.top?"vous restez":"vous montez"}. Derrière le but, les gens ne regardent pas. Ils se tiennent la main.`
        :`${D.s.join("-")} après la prolongation. Tirs au but. Votre gardien vient d'arrêter le cinquième. Le coach te cherche des yeux, et tu marches déjà. Quarante-trois pas depuis le rond central. Tu les as comptés.`,
      ch:[{t:()=>dvGk()?"Attendre le dernier moment":"Tirer",mini:()=>dvGk()?"save":"shoot",p:D=>dvGk()?.5:.74,go:(D,ok)=>(dvGk()?(ok?"Tu es parti après lui. Le ballon te casse presque le poignet, et tu n'as jamais eu aussi peu mal. ":"À gauche. Il a tiré à gauche. Tu le savais, et tu es parti à droite. "):ok?"Au fond. Le bruit arrive une seconde plus tard, comme l'orage. ":"Le gardien l'a touché. À peine. Assez. ")+(ok?barWin(D):barLose(D))}]}
  ],
  end:D=>{
    const S = p.divSim?.[0], me = p.club.name; if(S) S.barW = D.win?me:D.opp.name;
    p.moments.push(`${p.year+1} · ${D.win?"Gagne":"Perd"} le barrage contre ${leC(D.opp.name)}`);
    const k = D.top?(D.win?null:"descente"):(D.win?"montee":null);
    if(D.win&&D.top) applyFx({moral:8,rep:4,trust:5}); else if(!D.win&&!D.top) applyFx({moral:-6});
    if(k){ p.divEv = {k,club:me,seen:true}; suiteStart(k,{...p.divEv,bar:true}); return true; }
  },
  next:()=>seasonNext()
};
function dvFirst(D,ok){
  const back = dvBack();
  if(ok){ if(!back) dvGoal(D,0,34,p.pos==="MIL"||p.pos==="ATT"); else dvGoal(D,0,52); } else dvGoal(D,1,back?34:52);
  return ({ATT:ok?"Dedans. Tu cours vers le banc, et le banc court vers toi. Au milieu, il y a un photographe. Il ne s'en remettra pas.":"Le défenseur a mis le bout du pied. Rien. Et dix minutes après la pause, sur un ballon mal dégagé, ce sont eux qui marquent.",
    MIL:ok?"Le ballon tape la barre, la ligne, le filet. Tout le monde regarde l'arbitre. L'arbitre montre le rond central.":"Un défenseur s'est couché dessus. Rien. Et dix minutes après la pause, sur un ballon mal dégagé, ce sont eux qui marquent.",
    DEF:ok?"Le ballon, d'abord. Il s'envole en touche et le stade applaudit une touche. Après la pause, votre capitaine marque de la tête, sur un corner venu de nulle part.":"Il a poussé le ballon une demi-seconde avant toi. Le reste, tu l'as vu de dos, assis par terre.",
    GB:ok?"Tu frappes le ballon, une épaule et sans doute un coéquipier. Il part loin. Après la pause, votre capitaine marque de la tête, et vient te taper dans les gants.":"Une tête, à bout portant. Le ballon passe entre ta main et le poteau, là où il n'y avait pas de place."})[p.pos];
}
// la fin du temps réglementaire : deux buts d'écart, c'est joué ; un seul, tout peut encore basculer
function dvTail(D,t){
  const d = D.s[0]-D.s[1];
  if(d>=2) return t+" "+barWin(D);
  if(d===1){ if(chance(.55)) return t+" "+barWin(D); dvGoal(D,1,89); return t+" Et puis, à la quatre-vingt-neuvième, un ballon qui traîne, une jambe qui dépasse. Égalité. Il va falloir recommencer."; }
  if(d<=-1){ if(d===-1&&chance(.45)){ dvGoal(D,0,90); return t+" À la quatre-vingt-dixième, votre gardien est monté. C'est lui qui la touche. Lui ! Égalité."; } return t+" "+barLose(D); }
  return t;
}

/* ============ La descente ============ */
const dvMem = ()=>p.divMem||(p.divMem = {});
const cutOk = ()=>p.contract>1&&!p.loanFrom&&p.salary>=30&&p.own?.club!==p.club.name;
SUITES.descente = {title:"Le soir de la descente",
  steps:[
    {img:"img/tribunes.webp",alt:"Les tribunes, le soir",when:D=>!D.bar,
      txt:()=>`Le coup de sifflet final. Personne ne tombe à genoux, personne ne crie. On croit qu'une descente fait du bruit. ${LeC(dvMe())} quitte la première division, et on entend un drapeau claquer contre son mât. Au premier rang, un vieux monsieur plie son écharpe en quatre, lentement, comme du linge propre.`,
      ch:[{t:"Aller saluer la tribune",fx:{rep:3,moral:-3},why:"Il y a des sifflets, au début. Puis ils s'arrêtent, un par un. Un enfant te crie : « Vous jouez quand, le prochain ? » Il a six ans. Il n'a pas compris, ou alors il a tout compris."},
          {t:"T'asseoir sur la pelouse",fx:{moral:-2,rep:1},why:"Tu restes là jusqu'à ce que le jardinier arrive avec son tuyau. Il ne te demande pas de partir. Il arrose autour de toi."},
          {t:"Rentrer droit au vestiaire",fx:{rep:-2,trust:-1},why:"Le tunnel n'a jamais été aussi long. Derrière toi, quelqu'un lance une écharpe. Elle tombe à côté, sans un bruit."}]},
    {img:"img/bureau-vasseur.webp",alt:"Un bureau, le soir",when:()=>cutOk(),
      txt:()=>`Lundi matin. Le président a décroché les cadres du mur, il reste des rectangles plus clairs. « En deuxième division, l'argent de la télévision est divisé par quatre. Soixante-deux personnes travaillent ici. Je voudrais en garder soixante-deux. » Il fait glisser une feuille vers toi. C'est ton salaire, moins un tiers.`,
      ch:[{t:"Signer la baisse",fx:{salary:.67,rep:3,trust:6,moral:2},why:"Il relit ta signature deux fois. Le lendemain, à la cantine, la dame du self te sert une deuxième part sans lever les yeux. Ici, tout se sait."},
          {t:"« Moins un sixième, et une prime si on remonte. »",fx:{salary:.84,trust:3},go:()=>{ dvMem().prime = p.club.name; return "« Vous croyez donc qu'on va remonter ? » C'est la première fois qu'il sourit depuis mars. Il raccroche un cadre, un seul."; }},
          {t:"« Un contrat, c'est un contrat. »",fx:{rep:-3,trust:-6},why:"Il reprend la feuille. « C'est votre droit. » C'est vrai. Dans le couloir, tu croises l'intendant. Il porte un carton, avec une plante dedans."}]},
    {img:"img/parking-agent.webp",alt:"Le parking du stade",
      txt:()=>`Sur le parking, une vingtaine de personnes attendent sous la pluie. Pas pour crier. Une femme tient une pancarte, découpée dans un carton de pizza. Il y a écrit : « Tu restes ? »`,
      ch:[{t:"« Je reste. On remontera ensemble. »",fx:{rep:5,moral:5,trust:3},go:()=>{ dvMem().promis = p.club.name; p.divMem.y = p.year; return "Elle retourne le carton et te tend un stylo. « Alors signez. » Tu signes, entre une tache de sauce et la date. Elle le range sous son manteau, contre elle."; }},
          {t:"« Je ne sais pas encore. »",fx:{moral:-1},why:"C'est la vérité, et elle le voit. Elle hoche la tête. « Je la garde, alors. Au cas où. »"},
          {t:"« Ma place est en première division. »",cond:()=>!defiOn("fidele")&&!p.loanFrom,fx:{rep:-4,flag:"forceDepart"},why:"Personne ne répond. Elle plie le carton en deux, puis encore en deux. Le soir même, ton agent a trois appels en absence."}]}
  ],
  next:()=>seasonNext()
};

/* ============ La montée ============ */
SUITES.montee = {title:"Le soir de la montée",
  steps:[
    {img:"img/tribunes.webp",alt:"Les tribunes, le soir",
      txt:()=>`Première division. Les gens sont descendus sur la pelouse et personne n'a le cœur de les en empêcher. Un homme découpe un carré de gazon avec un couteau à beurre. Il l'emballe dans une serviette en papier et le met dans la poche de sa veste. « Pour mon balcon », t'explique-t-il.`,
      ch:[{t:"Chanter avec eux, jusqu'au bout",fx:{moral:8,form:-3,rep:2},why:"Tu ne connais pas la deuxième strophe. Eux non plus, en fait. Ils la chantent depuis quarante ans en faisant semblant."},
          {t:"Chercher les plus anciens, au premier rang",fx:{moral:6,rep:3},why:"Un vieux monsieur te prend la main et ne la lâche plus. « J'ai vu les trois autres montées. » Il réfléchit. « Celle-ci, c'est ma préférée. » Il a dû dire ça aux deux dernières."},
          {t:"Rester un moment seul dans le vestiaire",fx:{moral:5,form:3},why:"Tu entends la fête à travers le mur, comme quand on est petit et que les parents reçoivent. Tu délaces tes crampons. Rien ne presse."}]},
    {when:()=>p.divMem?.prime===p.club.name||p.divMem?.promis===p.club.name,
      txt:()=>p.divMem.promis===p.club.name?`Sur le parking, une femme t'attend. Tu la reconnais à son manteau. Elle en sort un carton de pizza plié, un peu gondolé, avec ta signature dessus. « Vous vous souvenez ? »`
        :`Le président t'attend dans son bureau. Tous les cadres sont de retour au mur. Au milieu, il y en a un nouveau, vide. « Pour la photo de ce soir. » Puis il ouvre un tiroir. « On avait dit une prime. »`,
      ch:[{t:"« J'avais dit ensemble. »",cond:()=>p.divMem.promis===p.club.name,go:()=>{ applyFx({rep:6,moral:8}); p.moments.push(`${p.year+1} · Tient parole : fait remonter ${leC(p.club.name)}`); return "Elle rit, elle pleure, elle ne sait plus. Elle te rend le carton. « Gardez-le. Moi, je n'en ai plus besoin. »"+dvPrime(); }},
          {t:"L'accepter, avec plaisir",cond:()=>p.divMem.promis!==p.club.name,go:()=>dvPrime()||"Il te serre la main."},
          {t:"La partager avec les gens du club",cond:()=>p.divMem.promis!==p.club.name,go:()=>{ p.divMem.prime = null; applyFx({rep:4,trust:4,moral:4}); return "Soixante-deux enveloppes, toutes pareilles. L'intendant a posé la sienne à côté de sa plante. Elle a poussé, la plante."; }}]}
  ],
  end:()=>{ if(p.divMem?.promis===p.club.name||p.divMem?.prime===p.club.name) p.divMem = {}; },
  next:()=>seasonNext()
};
function dvPrime(){
  if(p.divMem?.prime!==p.club.name) return "";
  const v = Math.round(p.salary*.8); p.money += v; p.divMem.prime = null; return ` La prime de remontée est sur ton compte : ${money(v)}.`;
}

/* ============ La vie en deuxième division ============ */
const inD2 = ()=>divOn()&&divOf(p.club.name)===2;
const d2Seen = id=>!(p.used[id]>0);
/** @type {any[]} */
const D2_SCENES = [
  {id:"d2Stade",scene:"terrain",cond:()=>false,d2:()=>true,
    txt:()=>"Premier déplacement de la saison. Le stade n'a qu'une tribune. Derrière l'autre but, il y a un pré, et dans le pré, onze vaches. Quelqu'un a compté. Le vestiaire des visiteurs a deux douches pour dix-huit joueurs. L'une est froide. L'autre aussi.",
    ch:[{t:"En rire avec les autres",fx:{moral:4,trust:2},why:"Quelqu'un propose de donner un nom à chaque vache. À la mi-temps, vous perdez 1-0 et la onzième s'appelle comme l'arbitre. Vous gagnez 2-1."},
        {t:"Jouer comme en Coupe des Champions",fx:{form:-2,rep:2,play:3},why:"Tu cours comme s'il y avait soixante mille personnes. Il y en a neuf cents. À la fin, elles sont debout, toutes les neuf cents, et le fermier aussi, derrière sa clôture."},
        {t:"Compter les jours jusqu'au mercato",fx:{moral:-4,trust:-3},why:"Le coach t'a vu regarder la route pendant l'échauffement. Il n'a rien dit. Il a rayé quelque chose."}]},
  {id:"d2Boulanger",scene:"vestiaire",cond:()=>false,d2:()=>true,
    txt:()=>"Le latéral droit arrive toujours le dernier et sent toujours le pain. Tu finis par comprendre. Il se lève à trois heures, il fait les fournées, puis il vient à l'entraînement. Il a de la farine derrière l'oreille. Il s'endort debout, contre les casiers.",
    ch:[{t:"Aller l'aider un matin",fx:{form:-3,moral:6,rep:1},why:"À quatre heures du matin, tu rates douze baguettes. Il les vend quand même, avec une étiquette : « Faites par un footballeur ». À huit heures, il n'en reste plus."},
        {t:"Demander au club de le payer mieux",risk:{p:()=>clamp(.4+p.rep/200,.3,.8),good:{trust:3,moral:4,txt:"Le président compte sur ses doigts, soupire, et dit oui. Le latéral dort huit heures. Un mois plus tard, c'est le meilleur joueur de l'équipe."},bad:{trust:-2,txt:"« Avec quel argent ? » Il te montre le tableau. Il n'y a vraiment pas de case pour ça. Le latéral te dit merci quand même, et il te garde un croissant tous les vendredis."}}},
        {t:"Le laisser dormir dix minutes de plus",fx:{moral:3,trust:1},why:"Tu te mets devant lui pendant la causerie, bien droit. Le coach n'est pas dupe. Il parle un peu moins fort."}]},
  {id:"d2Speaker",scene:"terrain",cond:()=>false,d2:()=>d2Seen("d2Speaker"),
    txt:()=>`Le speaker du stade est aussi le facteur du village. Il annonce ton nom comme si c'était un recommandé. À la mi-temps, il demande au propriétaire d'une voiture blanche de la déplacer. Puis il ajoute : « Et merci à ${esc(p.name)} d'être venu jusqu'ici. »`,
    ch:[{t:"Lui offrir ton maillot",fx:{rep:3,moral:4},why:"Le lundi, il fait toute sa tournée avec. Par-dessus l'uniforme. Personne, dans le village, n'a reçu son courrier à l'heure."},
        {t:"Saluer la tribune, une main sur le cœur",fx:{rep:2,moral:2},why:"Une seconde de silence, puis des applaudissements qui viennent de partout, même du parking. La voiture blanche klaxonne."}]},
  {id:"d2Appel",scene:"argent",cond:()=>false,d2:()=>p.evIdx>=1&&p.lvl>=p.club.str+5&&!defiOn("fidele")&&!p.loanFrom,
    txt:()=>`Ton agent, à voix basse, alors que tu es seul dans ta voiture : « Un club de première division te veut. Pas l'été prochain. Maintenant, si tu dis oui. Tu n'as rien à faire dans ces stades. »${p.divMem?.promis===p.club.name?" Dans la boîte à gants, il y a encore le stylo du parking.":""}`,
    ch:[{t:"« Je finis ce que j'ai commencé. »",fx:{rep:4,moral:3,trust:5},why:"Un long silence. « Tu sais que tu me coûtes cher ? » Puis, plus doucement : « Mon père aurait aimé ça. » C'est la première fois qu'il parle de lui."},
        {t:"« Prépare le terrain pour cet été. »",fx:{flag:"forceDepart",trust:-3},get why(){ if(p.divMem) p.divMem.promis = null; return "Tu raccroches. Sur le tableau de bord, le carnet de match est ouvert à la page du prochain. Tu le refermes."; }}]},
  {id:"d2Montee",scene:"terrain",cond:()=>false,d2:()=>p.evIdx>=2&&(()=>{ const m = raceTable(28).find(r=>r.me); return !!m&&m.pos<=3; })(),
    txt:()=>{ const m = raceTable(28).find(r=>r.me); return `Il reste cinq journées et vous êtes ${m.pos}${ordFin(m.pos)}. Au café en face du stade, la patronne a affiché le calendrier. Elle barre les matchs au rouge à lèvres. Quand vous entrez, tout le monde fait semblant de parler d'autre chose.`; },
    ch:[{t:"Payer une tournée et dire : « On y est presque »",fx:{moral:4,rep:2,form:-1},why:"La patronne refuse ton argent. « Vous paierez le soir de la montée. Je compte vous ruiner. »"},
        {t:"Demander deux séances de plus par semaine",risk:{p:.6,good:{trust:5,play:5,lvl:raceBonus(3),txt:"Le coach attendait que quelqu'un le propose. Le mardi, tout le monde est là. Même le kiné court."},bad:{form:-8,trust:1,txt:"Trois jours plus tard, la moitié du groupe a mal quelque part. L'autre moitié a mal partout."}}},
        {t:"Ne rien changer du tout",fx:{form:4,moral:1},why:"Même heure, même table, même café trop fort. Dans le football, on appelle ça du professionnalisme. C'est de la superstition."}]},
  {id:"d2Coupe",scene:"terrain",cond:()=>false,d2:()=>d2Seen("d2Coupe")&&p.evIdx>=1,
    txt:()=>{ const c = [...divClubs(p.club.country,1)].sort((a,b)=>b.str-a.str)[0]; return `Coupe nationale. Le tirage vous envoie ${esc(leC(c.name))}, le plus grand club du pays, chez vous. Il n'y a pas assez de sièges, alors la mairie prête ceux de la salle des fêtes. Leur capitaine demande où est l'entrée des joueurs. C'est la même que pour tout le monde.`; },
    ch:[{t:"Attaquer d'entrée, sans calculer",risk:{p:.35,good:{rep:7,moral:9,moment:"Élimine le plus grand club du pays depuis la deuxième division",txt:"2-1. La maire est en larmes. On ne retrouvera jamais certaines des chaises de la salle des fêtes."},bad:{moral:-1,rep:1,txt:"0-4. À la fin, leur capitaine demande à échanger son maillot avec votre latéral droit. Il lui a trouvé du courage, et une bonne odeur de pain."}}},
        {t:"Fermer la boutique et prier",risk:{p:.45,good:{rep:4,moral:5,txt:"0-0, puis les tirs au but. Vous perdez, mais au onzième tireur. Le lendemain, tout le pays parle de vous."},bad:{moral:-2,txt:"Vous tenez quatre-vingt-huit minutes. Quatre-vingt-huit."}}}]}
];
for(const s of D2_SCENES){ s.d2s = true; }
/** @type {any[]} */ (EVENTS).push(...D2_SCENES);
// en deuxième division : une scène à la reprise, une autre en route
function d2Next(){
  if(!inD2()) return null;
  const M = p.d2y&&p.d2y.y===p.year?p.d2y:p.d2y = {y:p.year,n:0,last:-1};
  if(M.n>=2||(M.n===1&&p.evIdx<2&&!chance(.4))) return null;
  const ok = D2_SCENES.filter(s=>s.d2()&&!(p.used[s.id]>=2)); if(!ok.length) return null;
  const least = Math.min(...ok.map(s=>p.used[s.id]||0)), s = d2Seen("d2Stade")?D2_SCENES[0]:pick(ok.filter(x=>(p.used[x.id]||0)===least));
  if(p.used[s.id]&&chance(.5)) return null;
  M.n++; return s;
}
