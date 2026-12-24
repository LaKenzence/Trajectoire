// Trajectoire · La suite du centre : le milieu de la carrière et la toute dernière scène.
// - L'arc de Sacha (saisons pro 4 à 8) : la mer, le coup de fil, le départ de Vasseur, et le penalty de la 88e à l'envers ;
// - les choix du centre qui attendaient leur suite : le genou, Valmont, la vidéo, la porte du vestiaire ;
// - l'épilogue, après la retraite : un dimanche de pluie, c'est toi qui tiens le carnet.
// Les scènes passent par le fil du centre (arc:[première saison, moment minimum, dernière saison], voir cfArcNext).
// État : p.cf.mem (mer, temoin, jubile, retour, carnet) et p.cf.epi = {i, vu, kid, nom, mot, done}.

// un choix qui laisse une trace : à poser dans un effet « trust » (il vaut 0 pour le coach)
const cfTrace = (k,v,s)=>()=>{ p.cf.mem[k] = v; if(s) p.cf.sacha = (p.cf.sacha||0)+s; return 0; };
const cfSachaLa = ()=>!!p.rival?.cf&&rivalActive()&&!p.retired;
const cfDue = (id,n)=>cfOnce(id)&&!p.retired&&cfSeasonsPro()>=n;
const cfGk = ()=>p.pos==="GB";

/* ============ L'arc de Sacha ============ */
// à dix-huit ans, tu as laissé le penalty à Sacha (ou non) ; Sacha s'en souvient, sauf si l'amitié a tout rattrapé depuis
const cfSachaDonne = ()=>cfM().dil==="sacha"||(p.cf?.sacha||0)>=3;
function cfPenaltySay(){
  const d = cfM().dil;
  if(cfSachaDonne()) return cfGk()
    ?(d==="sacha"?"« À dix-huit ans, tu m'as laissé ta place sans rien demander. Viens. C'est ton tour. »":d==="moi"?"« Tu n'étais pas sorti, ce jour-là. J'y ai pensé longtemps. Et puis il y a eu tout le reste. Viens. »":"« Tu n'étais pas là, le jour du vrai. Alors celui-là, il est pour toi. Viens. »")
    :(d==="sacha"?"« À dix-huit ans, tu m'as tendu ce ballon sans rien demander. Je te le rends. »":d==="moi"?"« Tu ne me l'avais pas laissé, celui-là. J'y ai pensé longtemps. Et puis il y a eu tout le reste. Tiens. »":"« Tu n'étais pas là, le jour du vrai. Alors celui-là, il est pour toi. Tiens. »");
  return cfGk()
    ?(d==="moi"?"« Tu te souviens de ce que tu as fait, à dix-huit ans ? Tu es resté. Moi aussi, je reste. »":"« Tu n'étais pas là, le jour du vrai. Moi, si. Je reste. »")
    :(d==="moi"?"« Tu te souviens de ce que tu as fait, à dix-huit ans ? Tu l'as gardé. Moi aussi, je le garde. »":"« Tu n'étais pas là, le jour du vrai. Moi, si. Je le garde. »");
}
const CF_RETOUR = "Le penalty de la 88e minute, rejoué avec Sacha pour le départ de Vasseur";
/** @type {any[]} */
const CF_SUITE = [
  {id:"cfSachaMer",scene:"rival",weight:4,arc:[3,0,4],cond:()=>cfDue("cfSachaMer",3)&&cfSachaLa(),
    txt:()=>{
      const s = p.cf.sacha||0, n = cfM().nuit;
      return (s<=-1?"Lundi soir, jour de repos. Un numéro que tu avais effacé. Une photo de la mer, à Port-Marée, la même vue que depuis l'internat."
          :"Lundi soir, jour de repos. Sacha t'envoie une photo de la mer, à Port-Marée, la même vue que depuis l'internat.")
        +cfSay("sacha",s>=1?"« Je crois que j'arrête. Le foot, je veux dire. Ça fait des mois que je n'ai plus envie d'y aller le matin. Je n'en ai parlé à personne. Enfin, si. À toi. »"
          :s<=-1?"« Erreur de destinataire. » Puis, une minute plus tard : « Non. Pas une erreur. Je vais arrêter le foot. Je voulais le dire à quelqu'un qui comprendrait. »"
          :"« Tu te souviens de la vue ? J'y suis. Je crois que je vais arrêter le foot. »")
        +(n==="porte"?"La première nuit, à seize ans, c'est toi qui avais frappé à sa porte.":n==="moque"?"À seize ans, c'est toi qui avais fait rire tout le réfectoire. Sacha t'écrit quand même.":n==="rien"?"La première nuit, à seize ans, tu avais mis tes écouteurs.":"");
    },
    ch:[
      {t:"Faire la route jusqu'à Port-Marée, cette nuit",fx:{moral:5,form:-4,trust:cfTrace("mer","venu",2)},
        why:"Quatre heures de route. Sacha est encore là, sur la digue, la capuche sur la tête. Vous ne parlez pas de foot. Au lever du jour, Sacha dit seulement : « Bon. J'ai entraînement à dix heures. »"},
      {t:"« Arrête, alors. Ça me fera un rival de moins. »",fx:{moral:2,rival:2,trust:cfTrace("mer","pique",0)},
        why:"Pas de réponse pendant trois jours. Le samedi, Sacha sort le match de sa saison. Un message, à minuit : « Tu croyais vraiment t'en tirer comme ça ? » Tu souris dans le noir."},
      {t:"Ne répondre que le lendemain",fx:{form:2,moral:-3,trust:cfTrace("mer","vu",-1)},
        why:"« Pardon, je dormais. Ça va mieux ? » Le message reste sans réponse. La semaine suivante, Sacha joue. Quelqu'un d'autre a dû décrocher, cette nuit-là."}
    ]},
  {id:"cfSachaTemoin",scene:"rival",weight:4,arc:[5,0,6],cond:()=>cfDue("cfSachaTemoin",5)&&cfSachaLa(),
    txt:()=>{
      const k = cfM().couvre;
      return (cfSameClubSacha()?"Le directeur sportif te fait entrer dans son bureau et referme la porte.":`Un appel du directeur sportif ${esc(duC(p.rival.club.name))}.`)
        +" « Le coach veut nommer Sacha vice-capitaine. Moi, j'hésite. Vous avez fait le centre ensemble, et on m'a parlé d'une histoire de couvre-feu. Entre nous : Sacha, on peut compter dessus ? »"
        +(k==="ment"?" À dix-sept ans, tu avais menti pour Sacha, les yeux dans les yeux.":k==="balance"?" À dix-sept ans, tu avais tout dit avant même qu'on te le demande.":k==="non"?" À dix-sept ans, tu avais refusé de mentir. Cette fois, on te demande la vérité.":"");
    },
    ch:[
      {t:"« Plus que sur n'importe qui. »",fx:{moral:4,trust:cfTrace("temoin","defend",2)},
        why:"Un silence, un stylo qui gratte. « Merci. C'est tout ce que je voulais savoir. » Trois semaines plus tard, un message de Sacha : « Quelqu'un a parlé pour moi. Personne ne veut me dire qui. » Tu réponds : « Aucune idée. »"},
      {t:"Tout raconter, même la fenêtre",fx:{rep:1,moral:2,trust:cfTrace("temoin","dit",0)},
        why:"Le couvre-feu, les cheveux trempés, et puis le reste : les crampons usés jusqu'à la corde, jamais une séance manquée. Sacha est vice-capitaine le lundi suivant. Le soir, un message : « Il m'a tout répété. Même la fenêtre. Je ne sais pas si je dois te remercier. »"},
      {t:"« Je préfère ne pas répondre. »",fx:{form:2,moral:-2,trust:cfTrace("temoin","rien",-2)},
        why:"Tu crois rester neutre. Il comprend autre chose. Le poste va à quelqu'un d'autre. Sacha l'apprend, et apprend aussi à qui on avait posé la question."}
    ]},
  {id:"cfVasseurPart",scene:"echo",weight:4,arc:[6,0,7],cond:()=>cfDue("cfVasseurPart",6)&&cfSachaLa(),
    txt:()=>"Une enveloppe au courrier, l'écriture penchée du carnet. Dedans, un carton blanc, sans décoration."
      +cfSay("vasseur","« Je rends les clés du centre en juin. Le président voulait un discours. J'ai demandé un match : les anciens du Racing contre les anciens de l'Atlético Albaredo. Sacha a dit oui. R. V. »")
      +(cfM().dil?"L'Atlético Albaredo. Le match du contrat. Tu n'as pas besoin de relire.":"L'Atlético Albaredo. Le match du contrat. Celui que tu n'as jamais joué."),
    ch:[
      {t:"Répondre oui par retour de courrier",fx:{moral:4,trust:cfTrace("jubile","oui")},
        why:"Une semaine plus tard, un colis : ton survêtement du centre, à ta taille de seize ans. Un mot est épinglé dessus : « Au cas où tu aurais oublié d'où tu viens. »"},
      {t:"L'appeler : « Vous, à la retraite ? »",fx:{moral:5,trust:cfTrace("jubile","appel")},
        get why(){ return cfSay("vasseur",p.cf.releve?"« Je suis arrivé ici à seize ans. Je ne suis jamais vraiment reparti. » Un silence. « Et puis j'ai fini le dernier carnet. »":"« J'ai soixante-huit ans, et un genou qui en a quatre-vingts. » Un silence. « Et puis j'ai fini le dernier carnet. »")+"Il raccroche le premier. Comme toujours."; }},
      {t:"Répondre que ton calendrier est trop chargé",fx:{form:2,moral:-2,trust:cfTrace("jubile","non")},
        why:"« Je comprends. » Il laisse ton nom sur la feuille de match quand même. Au crayon."}
    ]},
  {id:"cfSachaPenalty",scene:"rival",weight:4,arc:[7,0,8],img:()=>"img/tirs-au-but.webp",
    cond:()=>cfDue("cfSachaPenalty",7)&&cfSachaLa()&&!!(p.used||{}).cfVasseurPart&&!ui.seenThisSeason?.includes("cfVasseurPart"),
    txt:()=>T("Le dernier match de Vasseur. Le stade du Racing est plein, et on sent la mer jusque dans les tribunes. {Par} est là. Vasseur est sur le banc, en imperméable, alors qu'il ne pleut pas.")
      +(cfM().jubile==="non"?" Tu avais dit non. Ton nom était au crayon sur la feuille. Quelqu'un l'a repassé au stylo ce matin.":"")
      +"<br><br>"+(cfGk()?"88e minute, 2-2. Penalty contre les anciens du Racing. Cette fois, c'est Sacha qui est dans les buts, et toi sur le banc, les gants aux mains."
        :"88e minute, 2-2. Penalty pour les anciens du Racing. Cette fois, c'est Sacha qui a le ballon dans les mains.")
      +cfSay("sacha",cfPenaltySay()),
    ch:[
      {t:"Prendre le ballon",mini:"shoot",opp:()=>({name:"Atlético Albaredo",us:CF_CLUB}),cond:()=>cfSachaDonne()&&!cfGk(),risk:{p:.72,
        good:{moral:9,rep:2,trust:cfTrace("retour","but",2),moment:CF_RETOUR,txt:"Tu poses le ballon. Quatre pas. Le filet tremble. Quand tu te retournes, Sacha a déjà les bras ouverts. Sur le banc, Vasseur applaudit. Une fois."},
        bad:{moral:6,trust:cfTrace("retour","rate",2),moment:CF_RETOUR,txt:"Raté. Un silence, puis Sacha éclate de rire, et tout le stade avec. Même Vasseur. En dix ans, c'est la première fois que vous l'entendez rire."}}},
      {t:"Entrer, et prendre sa place dans les buts",mini:"save",opp:()=>({name:"Atlético Albaredo",us:CF_CLUB}),cond:()=>cfSachaDonne()&&cfGk(),risk:{p:.4,
        good:{moral:9,rep:2,trust:cfTrace("retour","but",2),moment:CF_RETOUR,txt:"Tu plonges du bon côté, du bout des gants. Quand tu te relèves, Sacha a déjà traversé la surface. Sur le banc, Vasseur applaudit. Une fois."},
        bad:{moral:6,trust:cfTrace("retour","rate",2),moment:CF_RETOUR,txt:"Imparable. Un silence, puis Sacha éclate de rire, et tout le stade avec. Même Vasseur. En dix ans, c'est la première fois que vous l'entendez rire."}}},
      {t:"« Non. Celui-là, il est à toi. »",cond:()=>cfSachaDonne(),fx:{moral:7,trust:cfTrace("retour","rendu",2),moment:CF_RETOUR},
        get why(){ return (cfGk()?"Sacha retourne sur sa ligne, tape dans ses gants et plonge du bon côté. Arrêté.":"Sacha te regarde longtemps, pose le ballon et frappe. Au fond.")+" Sur le banc, Vasseur range son stylo. Il n'a rien écrit. Il n'en a pas eu besoin."; }},
      {get t(){ return cfGk()?"Lui crier de quel côté plonger":"Lui souffler de quel côté frapper"; },cond:()=>!cfSachaDonne(),fx:{moral:6,trust:cfTrace("retour","aide",3),moment:CF_RETOUR},
        get why(){ return (cfGk()?"« À gauche ! » Sacha plonge à gauche. Arrêté.":"« À gauche. Il part toujours à droite. » Sacha frappe à gauche. Au fond.")+" Et court vers toi, pas vers la tribune. Vers toi."; }},
      {t:"Ne rien dire, et regarder",cond:()=>!cfSachaDonne(),fx:{form:2,moral:1,trust:cfTrace("retour","silence",0)},
        get why(){ return (cfGk()?"Le ballon passe sous les gants de Sacha.":"Sacha frappe. Le poteau.")+" Vasseur se lève, traverse la pelouse et pose une main sur son épaule, puis l'autre sur la tienne. « Bien. Et moins bien. »"; }}
    ]},

  /* ============ Les choix du centre qui attendaient leur suite ============ */
  {id:"cfGenou",scene:"sante",weight:4,arc:[4,0,5],cond:()=>cfDue("cfGenou",4)&&!!cfM().genou,
    txt:()=>{
      const g = cfM().genou;
      return g==="cache"?"Ton genou gauche gonfle à nouveau. Le médecin du club regarde l'IRM, puis toi. « Cette lésion est ancienne. Tu avais quoi, seize ans ? On t'a laissé jouer là-dessus ? » Tu revois l'escalier de l'internat, les tests, ton record au sprint. Personne ne t'avait laissé. Personne ne savait."
        :g==="pire"?"Ton genou gauche gonfle à nouveau. Le médecin du club regarde l'IRM, puis toi. « Cette lésion est ancienne. Tu avais quoi, seize ans ? On t'a laissé jouer là-dessus ? » Tu revois le troisième sprint, la chute, le regard du kiné. Tu savais, ce jour-là. Tu n'avais rien dit."
        :"Visite médicale. Le médecin du club plie ton genou gauche, deux fois, et relit ton vieux dossier du centre. « Une alerte à seize ans, et du repos tout de suite. Quelqu'un a eu le bon réflexe. J'ai vu des joueurs arrêter à vingt-cinq ans pour moins que ça. »";
    },
    ch:[
      {t:"Dire enfin la vérité, et te faire soigner",cond:()=>["cache","pire"].includes(cfM().genou),fx:{play:-12,form:8,moral:3},
        why:"Six semaines sans ballon. Au retour, pour la première fois depuis tes seize ans, tu descends un escalier sans y penser."},
      {t:"Te taire, encore une fois",cond:()=>["cache","pire"].includes(cfM().genou),risk:{p:.5,
        good:{play:4,moral:-1,txt:"Le genou tient. Tu connais ce jeu-là par cœur : serrer les dents, sourire, ne pas boiter dans l'escalier."},
        bad:{play:-20,form:-12,lvl:-1,moment:"Le genou caché à seize ans finit par lâcher",txt:"Il lâche en novembre, sur un appui de rien du tout. Allongé sur la pelouse, tu penses à l'escalier de l'internat. Il s'en est souvenu."}}},
      {t:"Écrire au kiné du centre pour le remercier",cond:()=>["kine","par"].includes(cfM().genou),fx:{moral:4,form:3},
        why:"Il répond le soir même : « Je me souviens de ce genou. Continue à l'écouter. »"},
      {get t(){ return T("Appeler {par}"); },cond:()=>["kine","par"].includes(cfM().genou),fx:{moral:5},
        get why(){ return cfSay("par","« Ton corps, pas ton orgueil. Je te l'ai toujours dit. » Un temps. « Tu mets de la glace, quand même ? »"); }}
    ]},
  {id:"cfValmontRappel",scene:"argent",weight:4,arc:[4,1,6],
    cond:()=>cfDue("cfValmontRappel",4)&&!!cfM().offre&&(p.club.orig||p.club.name)!=="Olympique Valmont"&&!p.clubsHist.includes(cfValmontClub()?.name)&&!p.loanFrom&&!defiOn("fidele"),
    txt:()=>`Un numéro que tu reconnais sans l'avoir jamais enregistré. Le directeur sportif de Valmont. ${cfM().offre==="refuse"?"« À dix-huit ans, vous m'avez raccroché au nez. »":"« À dix-huit ans, vous deviez réfléchir. J'attends toujours que vous me rappeliez. »"} Un temps. « Je ne propose jamais deux fois. Sauf aujourd'hui. »`,
    ch:[
      {t:"« Cette fois, je vous écoute. »",fx:{flag:"cfValmont",moral:3},why:"« Cet été, alors. » Il raccroche avant toi, cette fois."},
      {t:"Lui demander ce qui se serait passé, à l'époque",fx:{moral:4},why:"« Deux ans sur notre banc, sans doute. Et vous ne m'auriez jamais parlé sur ce ton. » Un temps. « Vous avez bien fait. »"},
      {t:"« Toujours non. »",fx:{rep:2,moral:2,trust:3},why:"Un rire bref. « Vasseur m'avait prévenu. » Tu ne savais pas qu'ils se parlaient."}
    ]},
  {id:"cfVideo",scene:"medias",weight:4,arc:[6,1,7],cond:()=>cfDue("cfVideo",6)&&!!cfM().reseaux,
    txt:()=>"Un message privé, perdu entre deux cents autres. « On ne se connaît pas. La vidéo de ton raté avec la musique de cirque, quand tu avais dix-sept ans, c'était moi. J'en avais quinze, je trouvais ça drôle. Aujourd'hui, j'entraîne des gamins. Hier, quelqu'un a filmé l'un d'eux. »"
      +({repond:" Tu avais passé la nuit à répondre à des inconnus. À lui aussi, peut-être.",coupe:" Tu avais coupé ton téléphone pendant sept jours.",rit:" Tu l'avais repostée toi-même : « Promis, je m'entraîne. »"})[cfM().reseaux],
    ch:[
      {t:"« Montre-lui la mienne. »",fx:{moral:5,rep:2},why:"Le dimanche suivant, il t'envoie une photo : douze gamins hilares devant ton raté. Le treizième, celui qu'on avait filmé, rit plus fort que les autres."},
      {t:"Passer à son entraînement, sans prévenir",fx:{moral:6,form:-2},why:"Il devient tout blanc en te voyant. Tu prends un ballon, tu te places devant le but vide, et tu rates exprès. Quelqu'un lance la musique de cirque."},
      {t:"Ne pas répondre",fx:{form:1,moral:-1},why:"Certaines excuses arrivent trop tard. Celle-là, tu la relis quand même deux fois."}
    ]},
  {id:"cfPorte",scene:"vestiaire",weight:4,arc:[7,1,8],cond:()=>cfDue("cfPorte",7)&&!!cfM().casier,
    txt:()=>{
      const k = cfM().casier, v = cfOut()==="valmont", pro = cfPro(p.cf);
      return "Un gamin de dix-sept ans est arrêté devant la porte du vestiaire. Premier jour chez les pros. Il fait semblant de chercher quelque chose dans son sac. Tu connais cette porte. "
        +(k==="garde"?(v?"La lettre de Vasseur est toujours au fond de ton sac.":pro?"La voix de Vasseur te revient, mot pour mot : « Ton premier ballon, rends-le simple. »":"Dans ton sac à toi, ton nom est toujours cousu à l'intérieur de la poche.")
          :k==="seul"?(v||!pro?"Toi, ce jour-là, tu n'avais voulu l'aide de personne.":"Toi, ce jour-là, tu avais promis à Vasseur de le rendre fier. Il t'avait demandé de durer.")
          :(v?"Toi, ce jour-là, tu avais appelé Vasseur.":pro?"Toi, ce jour-là, tu avais serré Vasseur dans tes bras.":"Toi, ce jour-là, tu avais appelé Sacha."));
    },
    ch:[
      {t:"« Ton premier ballon, rends-le simple. »",fx:{moral:4,trust:4},why:"« Et le deuxième ? » Tu souris. « Le deuxième, c'est celui dont les gens se souviennent. » Il pousse la porte."},
      {t:"Lui ouvrir la porte, sans rien dire",fx:{moral:3,trust:2},why:"Il entre derrière toi. Personne ne le remarque. C'est exactement ce qu'il voulait."},
      {t:"Le laisser faire. Cette porte, on la passe seul",fx:{form:2},why:"Il met quatre minutes. Tu les as comptées, de l'autre côté."}
    ]}
];
CF_EVENTS.push(...CF_SUITE);
EVENTS.push(...CF_SUITE);
Object.assign(EVENT_TALENT,{cfSachaPenalty:"sangfroid"});

// Valmont tient parole : l'offre arrive l'été qui suit le coup de fil
const cfValmontClub = ()=>CLUBS.find(x=>(x.orig||x.name)==="Olympique Valmont");
function cfOffers(offers){
  if(!p.cf||!p.flags.cfValmont) return;
  delete p.flags.cfValmont;
  const c = cfValmontClub();
  if(!c||c.name===p.club.name||!clubAllowed(c)||offers.some(o=>o.club.name===c.name)) return;
  offers.push({club:c,years:RI(3,4),salary:Math.round(Math.pow(Math.max(c.str-35,5),2)*.9*(1+p.rep/80)),loan:false});
}

/* ============ L'épilogue : un dimanche de pluie ============ */
// après la vie d'après, juste avant le film et le bilan : la première scène du jeu, vue de la tribune
const cfEpiDue = ()=>!!p&&!!p.cf&&!!p.retired&&!!p.after&&!p.hofSaved&&!p.cf.epi?.done&&!p.daily&&!p.friend;
// la vie d'après est écrite : la dernière scène s'il y en a une, sinon le bilan
function afterDone(){ return cfEpiDue()?cfEpiScreen():endScreen(); }
const CF_KIDS = {sept:"Le numéro 7",quatorze:"Le numéro 14",vingtdeux:"Le numéro 22"};
const cfSeen = id=>!!(p.used||{})[id];
/** @type {{body:(e:any)=>string,ch:(e:any)=>{t:string,primary?:boolean,go:(e:any)=>string}[]}[]} */
const CF_EPI = [
  {body:()=>{
      const m = cfM(), s = p.cf.sacha||0;
      return cfImg("img/essai-pluie.webp","Un terrain synthétique sous la pluie, vu de la tribune")
        +`<div class="cf-title"><span>Des années plus tard</span><h1>Quarante gamins, trois places</h1></div>`
        +cfNar("Le stade municipal n'a pas changé. Le synthétique non plus. Le Racing cherche trois gamins pour son centre, et c'est à toi qu'on a demandé de choisir.",
          m.carnet==="lu"?"Sur tes genoux, un vieux carnet à la couverture gondolée. La première page est prise. Il reste toutes les autres."
          :m.carnet==="ferme"?"Sur tes genoux, le carnet de Vasseur. Tu ne l'avais jamais ouvert. Ce matin, tu l'as mis dans ta poche sans réfléchir."
          :m.carnet==="donne"?"Sur tes genoux, le carnet de Vasseur. Le centre a ouvert la vitrine pour toi. « Juste pour aujourd'hui », a dit la gardienne."
          :cfSeen("cfCarnet")?"Sur tes genoux, le carnet de Vasseur."
          :"Sur tes genoux, un carnet neuf. Il est arrivé par la poste, avec un mot à l'écriture penchée : « Tu verras, on n'écrit presque rien. R. V. »",
          "Tu portes un imperméable. Tu ne sais plus à quel moment tu en as acheté un.",
          p.cf.releve?"Il y a des années, tu étais en bas, sous la même pluie, et c'est Vasseur qui te regardait d'ici.":"",
          cfSeen("cfParapluie")?"À tes pieds, un vieux parapluie aux baleines tordues. Au cas où.":"",
          m.nino&&m.nino!=="oubli"?"Sur la touche, c'est Nino qui a le sifflet.":"")
        +(s>=1?cfNar("Sacha s'assoit à côté de toi, deux cafés à la main.")+cfSay("sacha","« J'en vois un. Je ne te dirai pas lequel. »","Même essai que toi")
          :s<=-1?cfNar("Sacha est à l'autre bout de la tribune. Vous êtes venus chacun de votre côté. Vous regardez le même match.")
          :cfNar("Sacha s'assoit deux rangs plus haut et te salue d'un signe de tête."));
    },
    ch:()=>[
      {t:"Ouvrir le carnet",go:e=>{ e.vu = "carnet"; return "Tu écris la date, puis « pluie ». Le stylo marche mal. Pendant une heure, tu ne lèves presque pas les yeux."; }},
      {t:"Regarder d'abord les gens, sous les parapluies",go:e=>{ e.vu = "gens"; return "Au premier rang, une femme ne suit pas le ballon. Elle regarde son fils, et rien d'autre. Tu connais ce regard."; }}
    ]},
  {body:()=>{
      const n = {but:"sept",rate:"quatorze",laisse:"vingtdeux"}[cfM().essai];
      return cfNar("Coup de sifflet final. Deux noms sont déjà écrits. Il reste une place, et trois gamins.",
        "Le numéro 7 a pris le ballon du premier penalty sans demander à personne. Au fond.",
        "Le numéro 14 a tiré le second. À côté. Il est venu jusqu'au pied de la tribune, trempé : « Je le retire quand vous voulez. »",
        "Le numéro 22 avait ce ballon-là dans les mains. Il l'a laissé au 14. Et quand le 14 est tombé à genoux, c'est lui qui est allé le relever.")
        +(n?cfNar(`Il y en a un que tu regardes plus longtemps que les autres. ${CF_KIDS[n]}. Tu sais très bien pourquoi.`):"");
    },
    ch:()=>[
      {t:CF_KIDS.sept,go:e=>{ e.kid = "sept"; return "Il n'a pas regardé la tribune une seule fois. Il jouait, c'est tout."; }},
      {t:CF_KIDS.quatorze,go:e=>{ e.kid = "quatorze"; return "Il est toujours là, au pied de la tribune. Il attend une réponse. Personne ne lui a dit de rentrer."; }},
      {t:CF_KIDS.vingtdeux,go:e=>{ e.kid = "vingtdeux"; return "Il ramasse les chasubles des autres. Il croit que personne ne le voit."; }}
    ]},
  {body:e=>cfNar("Tu refermes le carnet et tu descends les marches de la tribune. La pluie ne te dérange pas.","Le gamin te regarde arriver. Il ne sait pas quoi faire de ses mains.","« Ton nom. »")
      +cfNar(`« ${esc(e.nom)}. » Il le dit tout bas, comme on s'excuse. Tu l'écris en bas de la page, en lettres capitales. En dessous, il reste la place pour une ligne.`),
    ch:e=>[
      {t:"« Celui-là. »",go:x=>{ x.mot = "Celui-là."; return ""; }},
      {t:"« Bon. »",go:x=>{ x.mot = "Bon."; return ""; }},
      e.kid==="quatorze"?{t:"« A redemandé le ballon. »",go:x=>{ x.mot = "A redemandé le ballon."; return ""; }}
        :e.kid==="sept"?{t:"« N'a pas demandé. »",go:x=>{ x.mot = "N'a pas demandé."; return ""; }}
        :{t:"« A relevé l'autre. »",go:x=>{ x.mot = "A relevé l'autre."; return ""; }}
    ]},
  {body:e=>cfNar(`« ${e.mot} » Tu soulignes deux fois.`,"« Lundi, huit heures. »","Le gamin reste une seconde sans bouger. Puis il part en courant vers la tribune, vers quelqu'un, sous un parapluie, qui crie son prénom plus fort que tout le monde.")
      +((p.cf.sacha||0)>=1?cfSay("sacha","« C'était lui. Je le savais. »","Même essai que toi"):"")
      +cfNar("Il pleut toujours. Tu restes encore un peu."),
    ch:()=>[{t:"Refermer le carnet",primary:true,go:e=>{
      e.done = true;
      p.moments.push(`${(p.coach?.year||p.year)+10} · Un dimanche de pluie, un nom de plus dans le carnet : ${e.nom}`);
      return "";
    }}]}
];
function cfEpiState(){
  const c = p.cf;
  if(!c.epi) c.epi = {i:0,nom:pick(FIRST)+" "+pick(LAST),res:""};
  return c.epi;
}
function cfEpiScreen(){
  const e = cfEpiState(), b = CF_EPI[e.i];
  save();
  centreRender((e.res?`<div class="cf-res">${e.res}</div>`:"")+b.body(e)+`<div class="decide">${cfBtns(b.ch(e),"cfEpiChoose")}</div>`,"Un dimanche de pluie");
}
function cfEpiChoose(i){
  const e = cfEpiState(), x = CF_EPI[e.i].ch(e)[i];
  if(!x) return;
  const r = x.go(e);
  e.res = r?`<span class="cf-picked">Tu as choisi : ${x.t}</span>${r}`:"";
  if(!e.done){ e.i++; return cfEpiScreen(); }
  save(); route();
}
