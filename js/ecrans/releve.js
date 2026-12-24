// Trajectoire · La relève : la carrière suivante est celle du gamin dont tu as écrit le nom dans l'épilogue.
// Il a seize ans, il pleut, et l'homme en imperméable dans la tribune, c'est ton ancien joueur.
// Le centre et la carrière sont les mêmes ; ce qui change :
// - l'essai est déjà écrit (le 7 marque, le 14 rate et redemande, le 22 laisse le ballon) : on le vit de l'intérieur ;
// - ton ancien joueur dirige le centre, avec son visage, et se souvient de ce qu'il a vécu à cette place ;
// - les autres ont changé de génération : les récits gardent leurs noms d'origine (ce sont les clés de traduction),
//   et relNoms() met les nouveaux noms à l'affichage, une fois le texte traduit.
// État : p.centre.releve puis p.cf.releve (voir relDe).

// d'une génération à l'autre, celui qui joue à ton poste ne s'appelle jamais pareil
const REL_RIVAUX = ["Camille Morvan","Charlie Tessier","Lou Kermadec"];
const relR = ()=>(p&&(p.centre||p.cf)?.releve)||null;
const relNomDe = n=>String(n).trim().split(/\s+/).slice(1).join(" ")||String(n).trim();

/* ============ Les noms à l'affichage ============ */
const REL_RE = /Vasseur|Sacha|Lenoir|(?<!\p{L})(?:Nino|Ferri|Bruno Kessler)(?!\p{L})|R\. V\./u;
// un nom de l'ancienne génération, à montrer tel quel : un joint invisible après la première lettre le protège
const relVrai = n=>String(n).replace(/Vasseur|Sacha|Lenoir|(?<!\p{L})(?:Nino|Ferri|Kessler)(?!\p{L})/gu,m=>m[0]+"\u2060"+m.slice(1));
function relNoms(s){
  const R = relR();
  if(!R||typeof s!=="string"||!REL_RE.test(s)) return s;
  const full = relVrai(R.nom), nom = relVrai(relNomDe(R.nom)), voy = x=>/^[aeiouyàâäéèêëîïôöùûü]/i.test(x);
  const rival = REL_RIVAUX[(R.gen-1)%REL_RIVAUX.length], [rp,rn] = rival.split(" ");
  // « de Vasseur » devient « d'Aubert »
  const el = (pre,n)=>pre?voy(n)?pre.slice(0,-2)+"'"+n:pre+n:n;
  return s.replace(/\b((?:[Dd]|[Qq]u)e )?Rémi Vasseur/g,(m,a)=>el(a,full))
    .replace(/(?<!Claire )(?<!\p{L})((?:[Dd]|[Qq]u)e )?Vasseur/gu,(m,a)=>el(a,nom))
    .replace(/R\. V\./g,R.nom.trim().split(/\s+/).map(x=>x[0].toUpperCase()+".").join(" "))
    .replace(/Sacha/g,rp).replace(/Lenoir/g,rn)
    .replace(/(?<!\p{L})Nino(?!\p{L})/gu,"Malo").replace(/Dario Ferri(?!\p{L})/gu,"Marco Pellegrin").replace(/(?<!\p{L})Ferri(?!\p{L})/gu,"Pellegrin")
    .replace(/Bruno Kessler/g,"Hugo Kessler");
}
// après la traduction et le découpage des icônes (voir langue.js et habillage.js), avant que l'écran soit peint
if(typeof MutationObserver!=="undefined"&&typeof document!=="undefined"&&document.body){
  const un = n=>{ const v = n.nodeValue, par = n.parentElement; if(!v||!par||par.closest("script,style,textarea,input")) return; const o = relNoms(v); if(o!==v) n.nodeValue = o; };
  new MutationObserver(list=>{
    if(!relR()) return;
    for(const r of list){
      if(r.type==="characterData"){ un(r.target); continue; }
      for(const a of r.addedNodes){
        if(a.nodeType===3){ un(a); continue; }
        if(a.nodeType!==1) continue;
        const w = document.createTreeWalker(a,NodeFilter.SHOW_TEXT);
        for(let n = w.nextNode(); n; n = w.nextNode()) un(n);
      }
    }
  }).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
}

/* ============ Les visages ============ */
// le portrait d'un personnage du centre dans une carrière de la relève, ou null (le portrait habituel)
function relVisage(who,size){
  const R = relR(), w = CF_WHO[who], sz = size||60;
  if(!R||!w||who==="par") return null;
  if(who==="vasseur") return `<span class="rel-age">${avatarSvg(R.look,sz,w.col)}</span>`; // le même visage, des années plus tard
  if(who==="nino") return face3d(cfC().looks?.nino||lookFromName("Malo"),sz,w.col);
  return npcAvatar(who==="kessler"?"agent":"coequipier",relNoms(w.n),sz,w.col);
}
// quelqu'un de l'ancienne génération prend la parole
const relSay = (nom,role,text)=>`<div class="cf-say">${npcAvatar("coach",nom,60,"#5a6b8c")}<div><b>${esc(relVrai(nom))}<small>${esc(role)}</small></b><p>${T(text)}</p></div></div>`;

/* ============ Le départ ============ */
const relPeut = ()=>!!p?.cf?.epi?.done&&!p.daily&&!p.friend;
// ce que le gamin (et le centre) saura de toi
function relDe(){
  const c = p.cf, e = c.epi, m = c.mem||{}, s = careerSummary(), av = c.releve;
  return {
    gen:(av?.gen||0)+1, nom:p.name, look:{...p.look}, an:(p.coach?.year||p.year)+10,
    gamin:e.nom, kid:e.kid, mot:e.mot, vu:e.vu,
    maitre:av?av.nom:"Rémi Vasseur", rival:p.rival?.cf?p.rival.name:"Sacha Lenoir", amitie:c.sacha||0,
    pro:cfPro(c), out:c.out, saisons:p.seasons.length, trophies:s.trophies, stars:s.stars,
    mem:Object.fromEntries(["essai","nuit","genou","poste","couvre","agent","offre","carnet"].filter(k=>m[k]).map(k=>[k,m[k]]))
  };
}
function startReleve(){ if(relPeut()) relLance(slot,relDe()); }
function relLance(k,R){ startCentre(k,R); }
// recommencer depuis l'essai : la même histoire, avec le même homme dans la tribune s'il y en avait un
function cfRestart(){ const R = relR(); potePorte = p.pote||null; return R?relLance(slot,R):startCentre(slot); }
// appelé par startCentre, une fois le joueur créé
function relPose(R){
  p.name = R.gamin; p.year = R.an; p.centre.releve = R;
  if(p.legend?.name===R.nom) delete p.legend;
  if(p.oldRival) p.oldRival.name = relVrai(p.oldRival.name);
}
function relBtn(){
  return relPeut()?`<button class="btn" style="text-align:center;border-color:var(--accent)" onclick="startReleve()">🌧 Jouer ${esc(p.cf.epi.nom)}, le gamin du carnet<small>Il a 16 ans, il pleut, et l'homme en imperméable dans la tribune, c'est toi</small></button>`:"";
}

/* ============ L'essai, vu du terrain ============ */
/** @type {Record<string,{num:string,essai:string,avant:()=>string,go:string,kind?:string,apres:(c:any)=>string,ch:{t:string,cel:string,fx:any,r:string}[]}>} */
const REL_ESSAI = {
  sept:{num:"Numéro 7",essai:"but",
    avant:()=>cfNar("Tu entres dans la surface, un défenseur te fauche. L'arbitre siffle. Penalty. Le ballon roule jusqu'à tes pieds.","Autour de toi, ça discute pour savoir qui va le tirer. Toi, tu n'as pas entendu la question."),
    go:"Prendre le ballon, sans demander",kind:"shoot",
    apres:c=>cfNar(c.relRate?"Le tir est manqué, mais le gardien avait quitté sa ligne. L'arbitre le fait retirer. Tu reposes le ballon au même endroit. Tu n'as même pas eu le temps d'avoir peur. Cette fois, il est au fond.":"Au fond. Le filet tremble encore quand tu te retournes.",
      "Tu n'as pas regardé la tribune. Tu n'y as pas pensé une seconde."),
    ch:[
      {t:"Aller relever le défenseur qui t'a fauché",cel:"fair",fx:{conf:5},r:"Il attrape ta main, surpris. Dans la tribune, un stylo s'est arrêté. Tu ne le sais pas encore."},
      {t:"Retourner te placer, comme si de rien n'était",cel:"tete",fx:{conf:2},r:"Il reste du temps à jouer. Pour toi, c'est tout ce qui compte."},
      {t:"Dire au numéro 14 que le prochain est pour lui",cel:"fair",fx:{conf:4},r:"Il hoche la tête, blanc comme un linge. Tu ne sais pas encore que tu viens de lui faire un drôle de cadeau."}
    ]},
  quatorze:{num:"Numéro 14",essai:"rate",
    avant:()=>cfNar("Deuxième penalty du match. Le numéro 22 a le ballon dans les mains. Il te regarde, et il te le tend. Sans un mot.","Le but n'a jamais été aussi petit. Tu poses le ballon. Tu recules de quatre pas."),
    go:"Tirer",
    apres:()=>cfNar("À côté. De peu. Tu tombes à genoux dans l'eau, et c'est le 22 qui vient te relever.","Coup de sifflet final. Les autres rentrent se changer. Toi, tu marches jusqu'au pied de la tribune, jusqu'à l'homme en imperméable. « Je le retire quand vous voulez. »"),
    ch:[
      {t:"Rester là, sous la pluie, jusqu'à ce qu'il réponde",cel:"redemande",fx:{conf:8},r:"Il ne répond pas. Il te regarde comme on regarde une vieille photo. Personne ne t'a dit de rentrer, alors tu ne rentres pas."},
      {t:"Ajouter : « Même maintenant. »",cel:"redemande",fx:{conf:6},r:"« Il n'y a pas de deuxième penalty, ici. » Il a dit ça très vite, comme une phrase apprise il y a longtemps. Puis, plus bas : « Mais ça n'empêche pas de demander. »"},
      {t:"Chercher des yeux la personne sous le parapluie",cel:"redemande",fx:{conf:5,lien:1},r:"Elle lève le pouce. Elle a les larmes aux yeux, ou c'est la pluie. L'homme en imperméable a suivi ton regard."}
    ]},
  vingtdeux:{num:"Numéro 22",essai:"laisse",
    avant:()=>cfNar("Deuxième penalty du match. Le ballon a roulé jusqu'à toi, tu l'as ramassé. Tout le monde attend.","À côté de toi, le numéro 14 ne dit rien. Il fixe le ballon comme s'il jouait sa vie. Peut-être qu'il la joue."),
    go:"Lui tendre le ballon",
    apres:()=>cfNar("À côté. Le 14 tombe à genoux dans l'eau. Personne ne bouge. Toi, tu y vas, et tu le relèves.","Coup de sifflet final. Les chasubles traînent partout sur le terrain."),
    ch:[
      {t:"Lui dire que tu l'aurais raté aussi",cel:"fair",fx:{conf:4},r:"« Menteur. » Il rit, le nez qui coule. Puis il s'essuie le visage et marche tout droit vers la tribune."},
      {t:"Ne rien dire, et ramasser les chasubles",cel:"fair",fx:{conf:5},r:"Onze, douze, treize. Tu les comptes pour ne pas penser au ballon que tu as laissé. Tu crois que personne ne te voit."},
      {t:"Te demander si tu as eu raison",cel:"show",fx:{conf:1},r:"C'était peut-être ta chance, et tu l'as donnée. Tu ramasses les chasubles des autres en cherchant la réponse."}
    ]}
};
const relEssai = ()=>REL_ESSAI[relR().kid]||REL_ESSAI.sept;
function relEssaiScreen(){
  const c = cfC(), R = c.releve, E = relEssai();
  if(!c.relTir) return centreRender(cfImg("img/essai-pluie.webp","Un terrain synthétique sous la pluie, un homme en imperméable note dans son carnet")
    +`<div class="cf-title"><span>16 ans · un dimanche de pluie</span><h1>Quarante gamins, trois places</h1></div>`
    +cfNar("Sur le synthétique du stade municipal, quarante gamins se disputent trois places au centre de formation du Racing Port-Marée.",
      `Dans la petite tribune, il y a un homme en imperméable. Son nom a fait le tour du vestiaire avant le match : ${esc(R.nom)}. ${R.stars?"Ballon d'Étoile. Tu avais son poster.":R.trophies>=3?"Tu l'as vu soulever des coupes à la télé.":"Toute une carrière dans le foot. Et il est venu ici, sous la pluie, regarder des inconnus."}`,
      R.vu==="gens"?"Il ne regarde pas le ballon. Il regarde les gens, sous les parapluies. Il s'est arrêté longtemps sur la personne qui est venue pour toi.":"Il a un carnet sur les genoux et un stylo qui marche mal. Depuis une heure, il ne lève presque pas les yeux.")
    +`<p class="cf-nar"><b>${E.num}.</b> C'est toi.</p>`+E.avant()
    +`<div class="decide">${cfBtns([{t:E.go,kind:E.kind}],"relTire")}</div>`,"Le jour de l'essai");
  centreRender(E.apres(c)+`<div class="decide">${cfBtns(E.ch,"relEssaiChoose")}</div>`,"Le jour de l'essai");
}
function relTire(){
  const c = cfC(), E = relEssai(), fin = ok=>{ c.relTir = true; c.relRate = !ok; if(E.essai==="but"&&ok) p.lvl += 1; save(); route(); };
  E.kind?cfMini(E.kind,.7,fin):fin(true);
}
function relEssaiChoose(i){
  const c = cfC(), E = relEssai(), x = E.ch[i];
  if(!x) return;
  c.mem.essai = E.essai; c.mem.cel = x.cel; cfFx(x.fx);
  c.res = `<span class="cf-picked">Tu as choisi : ${x.t}</span>${x.r}`;
  delete c.relTir;
  cfAdvance();
}
// « Ton nom. » : la dernière scène de ton ancien joueur, de l'autre côté du carnet
function relNomScreen(){
  const c = cfC();
  centreRender(cfRes(c)+cfNar("Il referme le carnet et descend les marches de la tribune. La pluie ne le dérange pas. De près, il a l'air plus vieux, et moins sûr de lui que sur les photos.","Tu ne sais pas quoi faire de tes mains.")
    +cfSay("vasseur","« Ton nom. »")
    +`<div class="decide"><button class="btn primary" onclick="relNom()">« ${esc(p.name)}. »</button></div>`,"Le jour de l'essai");
}
function relNom(){
  cfC().res = `Tu l'as dit tout bas. Il écrit ton nom en bas de la page, en lettres capitales. En dessous, il ajoute une ligne que tu n'arrives pas à lire à l'envers. Il la souligne deux fois.`;
  cfAdvance();
}

/* ============ Au centre : il a été assis à ta place ============ */
// une ligne de plus dans certaines scènes, selon ce que ton ancien joueur avait vécu au même endroit
/** @type {Record<string,(R:any,c:any)=>string>} */
const REL_PLUS = {
  s1:R=>cfNar("À la porte, il s'arrête et ajoute, sans se retourner :")+cfSay("vasseur",({
    porte:"« Les premières nuits sont longues. À votre âge, j'ai frappé à une porte. Faites pareil. »",
    moque:"« Les premières nuits sont longues. À votre âge, j'ai ri de quelqu'un qui pleurait. Je n'ai pas fini de le regretter. »",
    rien:"« Les premières nuits sont longues. À votre âge, j'ai mis mes écouteurs. Ne faites pas ça. »"
  })[R.mem.nuit]||"« J'ai dormi dans ces chambres. Le radiateur du fond fait du bruit. On s'y habitue. »"),
  genou:R=>R.mem.genou?cfNar(`Au mur du couloir, chez le kiné, une vieille radio encadrée. Un genou gauche. Dessous, l'écriture de Vasseur : ${["cache","pire"].includes(R.mem.genou)?"« Le mien. Je n'avais rien dit. »":"« Le mien. J'en ai parlé tout de suite. Il marche encore. »"}`):"",
  v1:R=>cfNar(`Au mur, derrière lui, une photo de ${esc(relVrai(R.maitre))}, en imperméable.`)
    +cfSay("vasseur",({
      but:"« C'était son bureau. J'étais assis à ta place. J'avais marqué à mon essai, moi. Ça ne m'a servi à rien, ici. »",
      rate:"« C'était son bureau. J'étais assis à ta place. J'avais raté mon penalty, à l'essai. Personne ne le sait. Maintenant, si. »",
      laisse:"« C'était son bureau. J'étais assis à ta place. À mon essai, j'avais laissé le penalty à un autre. J'y pense encore quand il pleut. »"
    })[R.mem.essai]||"« C'était son bureau. J'étais assis à ta place. La chaise n'a pas changé. »"),
  offre:R=>R.out==="valmont"?cfNar("Tout le centre connaît l'histoire. À dix-huit ans, Vasseur a dit oui à Valmont. Il a signé sur le capot d'une voiture, sur ce parking.")
    :R.mem.offre==="refuse"?cfNar("Tout le centre connaît l'histoire. À dix-huit ans, Vasseur a raccroché au nez de Valmont."):"",
  v2:R=>{
    const m = esc(relVrai(relNomDe(R.maitre)));
    return cfSay("vasseur",R.mem.poste==="oui"?`« À ton âge, ${m} m'a fait jouer à un poste qui n'était pas le mien. J'ai été mauvais. Il s'est assis à côté de moi dans le bus. C'est mon meilleur souvenir d'ici. »`
      :R.mem.couvre==="ment"?`« J'ai menti à ${m}, une fois, dans ce bureau. Pour quelqu'un. Il le savait. Il n'a rien dit. »`
      :R.mem.agent==="oui"?"« J'ai signé avec un Kessler, moi aussi. Le père. Les crampons étaient déjà très jolis. »"
      :"« La deuxième année, on croit que tout le monde vous a oublié. Je l'ai cru aussi. C'est faux. »");
  },
  v3:(R,c)=>c.out==="valmont"?"":cfSay("vasseur",R.pro
    ?`« Le jour où j'étais à ta place, ${esc(relVrai(relNomDe(R.maitre)))} n'a presque rien dit. J'ai mis des années à comprendre que c'était un compliment. »`
    :`« Le jour où j'étais à ta place, on m'a dit non. J'ai joué ${R.saisons} saisons quand même. Quoi qu'il arrive, souviens-toi de ça. »`)
};
const relPlus = (id,c)=>c.releve&&REL_PLUS[id]?REL_PLUS[id](c.releve,c):"";

/* ============ Pendant la carrière ============ */
const relDue = (id,n)=>cfOnce(id)&&!!p.cf.releve&&!p.retired&&cfSeasonsPro()>=n;
/** @type {any[]} */
const REL_EVENTS = [
  {id:"relUne",scene:"medias",weight:4,arc:[3,1,4],cond:()=>relDue("relUne",3),
    txt:()=>{
      const R = p.cf.releve;
      return `Deux photos côte à côte dans le journal du matin : toi, et Vasseur au même âge. Sous la sienne, des chiffres : ${R.saisons} saisons, ${nPl(R.trophies,"trophée")}. Sous la tienne, un point d'interrogation.`;
    },
    ch:[
      {t:"L'appeler, un peu gêné",fx:{moral:5},
        get why(){ return cfSay("vasseur","« Le point d'interrogation, c'est la meilleure partie. Moi, je n'en ai plus. »")+"Il raccroche le premier. Au centre, on dit que c'est une tradition."; }},
      {t:"Répondre au journaliste : « Il n'y en a qu'un. »",fx:{rep:2,moral:3},
        why:"La phrase est reprise partout. Le lendemain, l'article est punaisé dans le couloir du centre. Quelqu'un a rayé le point d'interrogation au stylo."},
      {t:"Répondre que tu comptes faire mieux",fx:{rep:4,form:2,moral:-1},
        why:"Un seul message, le soir même. De Vasseur. « J'espère bien. »"}
    ]},
  {id:"relAncien",scene:"echo",weight:4,arc:[5,1,6],cond:()=>relDue("relAncien",5),
    txt:()=>{
      const R = p.cf.releve, n = esc(relVrai(R.rival)), s = R.amitie;
      return `Après le match, quelqu'un t'attend sur le parking, deux cafés à la main. ${n}. Tu connais ce visage : au centre, sur les vieilles photos, il est toujours à côté de celui de Vasseur.`
        +relSay(R.rival,"Même essai que Vasseur",s>=1?"« Le jour de ton essai, j'étais à côté de lui dans la tribune. J'en avais vu un. Je n'ai pas voulu lui dire lequel. C'était toi. »"
          :s<=-1?"« Le jour de ton essai, j'étais à l'autre bout de la tribune. On ne se parlait plus, lui et moi. On a quand même regardé le même gamin. »"
          :"« Le jour de ton essai, j'étais deux rangs plus haut. On s'est à peine salués, lui et moi. Mais je l'ai vu descendre vers toi. »");
    },
    ch:[
      {t:"Demander comment il était, à seize ans",fx:{moral:5},
        get why(){ return ({
          but:"« Il prenait tous les ballons. Même les miens. Il ne demandait jamais. » Un sourire. « Ça ne lui est pas passé. »",
          rate:"« Il a raté son penalty, à l'essai. On n'en a jamais parlé. Il y pensait à chaque fois qu'il en tirait un. Ça se voyait. »",
          laisse:"« Il a laissé son penalty à un autre, à l'essai. J'ai trouvé ça idiot. Je n'ai jamais réussi à l'oublier. »"})[p.cf.releve.mem.essai]||"« Comme toi. En moins patient. »"; }},
      {t:"Demander ce qu'il y a eu entre eux",fx:{moral:3,trust:()=>{ p.cf.sacha = (p.cf.sacha||0)+1; return 0; }},
        get why(){ const s = p.cf.releve.amitie; return s>=1?"« Un seul contrat, et deux gamins. On a mis des années à comprendre qu'on y avait gagné tous les deux. » Dans le bus, tu écris à Sacha. Pour rien. Pour prendre des nouvelles."
          :s<=-1?"« Des choses qu'on dit à dix-sept ans et qu'on ne reprend pas. Ne fais pas ça avec Sacha. » Dans le bus, tu écris à Sacha. Pour rien. Pour prendre des nouvelles."
          :"« Rien. C'est bien le problème. » Dans le bus, tu écris à Sacha. Pour rien. Pour prendre des nouvelles."; }},
      {t:"Boire le café, sans rien demander",fx:{moral:3,form:2},
        why:"Il est tiède. Vous regardez les projecteurs du stade s'éteindre, un par un. « Lui aussi, il se taisait bien. »"}
    ]},
  {id:"relCarnets",scene:"echo",weight:4,arc:[11,0],img:()=>"img/gare-pluie.webp",cond:()=>relDue("relCarnets",11)&&p.age>=28,
    txt:()=>{
      const R = p.cf.releve, m = esc(relVrai(relNomDe(R.maitre))), k = R.mem.carnet;
      return "Un matin d'hiver, Vasseur t'attend sur le quai de la gare de Port-Marée. En imperméable. Il ne travaille plus au centre depuis des années, mais personne n'a osé lui reprendre son badge."
        +cfSay("vasseur","« J'ai deux carnets à te donner. Ils ne pèsent pas lourd. »")
        +(k?`Le premier est tout gondolé. C'est celui de ${m}. ${k==="lu"?"« Je l'ai ouvert sous la pluie, le jour de son enterrement. Tu comprendras pourquoi. »":k==="donne"?"« Il était sous une vitrine, dans le couloir. J'ai demandé la clé. »":"« Je ne l'ai pas ouvert pendant toute ma carrière. J'ai attendu le jour de ton essai. »"} Le second, c'est le sien.`
          :`Le premier, c'est le sien. Le second est neuf. « ${m} m'en avait envoyé un pareil. Tu verras, on n'écrit presque rien. »`);
    },
    ch:[
      {t:"Chercher la page de ton essai",fx:{moral:7,trust:()=>{ p.cf.mem.carnet = "lu"; return 0; },moment:()=>"Lit enfin ce que Vasseur avait écrit le jour de l'essai"},
        get why(){ return `Ton nom, en lettres capitales. En dessous, une seule ligne, soulignée deux fois : « ${esc(p.cf.releve.mot)} » Et tout en bas, d'une encre plus récente : « Je ne m'étais pas trompé. » Quand tu relèves la tête, il est déjà au bout du quai.`; }},
      {t:"Les donner au centre, pour les gamins d'aujourd'hui",fx:{moral:4,rep:2,trust:()=>{ p.cf.mem.carnet = "donne"; return 0; }},
        why:"Ils sont côte à côte sous la vitrine, dans le couloir qui mène aux terrains. À côté, quelqu'un a laissé une place."},
      {t:"Les garder fermés. Certaines choses doivent le rester",fx:{form:3,moral:2,trust:()=>{ p.cf.mem.carnet = "ferme"; return 0; }},
        why:"« Moi non plus, je n'aurais pas osé tout de suite. » Vous attendez le train ensemble. Il n'est pas pressé d'arriver."}
    ]}
];
CF_EVENTS.push(...REL_EVENTS);
EVENTS.push(...REL_EVENTS);

// le jour où tu dépasses le palmarès de ton ancien joueur (bilan de saison)
function relSeasonLine(L){
  const R = relR(); if(!R||!L?.tr.length||R.trophies<1) return "";
  const n = p.trophies.length;
  return n>R.trophies&&n-L.tr.length<=R.trophies?"« Tu as dépassé mon nombre de trophées. J'ai compté deux fois. Bon. »":"";
}
