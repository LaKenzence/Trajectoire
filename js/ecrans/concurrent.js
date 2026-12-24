// Trajectoire · Le concurrent : le joueur que le club aligne (ou recrute) à ton poste, et la bataille d'une saison.
// Il a un nom, un caractère et une mémoire. La place se gagne scène après scène (entraînement, causerie, chambre
// d'hôtel…) et match après match ; elle décide de ta présence sur la feuille au match clé et pèse sur ton temps de jeu.
// Au bilan, le coach tranche : il part, vous vous partagez le poste, ou c'est toi qui recules. Vers trente-deux ans,
// le concurrent est un gamin : la relève.
// État : p.conc = {n, kind, age, lvl, pot, club, since, year, seasons, adv (0 à 100, 50 = à égalité), aff, mem, seen, done, verdict}
//        p.concGone = [{…, club, left}] (ceux d'avant), p.concFree = première saison où un nouveau peut arriver, p.concReleve.

const CONC_KINDS = {
  bosseur:{n:"Le bosseur",d:"Premier arrivé, dernier parti."},
  fier:{n:"La grande gueule",d:"Il dit tout haut qu'il est meilleur que toi."},
  blagueur:{n:"Le blagueur",d:"Il te prend ta place en te faisant rire."},
  muet:{n:"Le silencieux",d:"Personne ne sait ce qu'il pense. Toi non plus."},
  releve:{n:"La relève",d:"Il a grandi avec ton poster au-dessus de son lit."}
};
const concOn = ()=>!!p&&!p.daily&&!p.friend&&!p.story&&!p.centre&&!p.retired&&!!p.club;
// le concurrent de la saison, seulement s'il est bien dans ton club
const concNow = ()=>concOn()&&p.conc&&p.conc.club===p.club.name?p.conc:null;
// pour les textes, relus après le choix : jamais vide
const cc = ()=>p.conc||{n:"ton concurrent",kind:"bosseur",age:25,adv:50,aff:0,mem:{},seen:{}};
const ccN = ()=>esc(cc().n);
const concGk = ()=>p.pos==="GB";
// où en est la bataille, en mots
const concState = a=>a>=62?"La place est à toi":a>=54?"Tu as une longueur d'avance":a>46?"Vous êtes à égalité":a>38?"Il a une longueur d'avance":"Il t'a pris la place";

function concNew(kind,installed){
  const young = kind==="releve";
  p.conc = {n:crewName(),kind,age:young?RI(18,19):clamp(p.age+RI(-3,4),20,33),
    lvl:clamp(young?p.lvl-RI(4,8):Math.round((p.lvl*2+p.club.str)/3)+RI(-2,5),40,95),pot:young?RI(85,94):0,
    club:p.club.name,since:p.year,year:p.year,seasons:1,adv:50,aff:young?6:0,mem:{},seen:{},done:0,installed:!!installed,verdict:null};
  if(!young) p.conc.pot = clamp(p.conc.lvl+RI(1,6),p.conc.lvl,95);
  p.conc.adv = concStart(p.conc);
  return p.conc;
}
// l'avantage au début d'une saison : le niveau, la confiance du coach, et ce qui s'est passé l'an dernier
function concStart(c){
  const last = {toi:6,lui:-6}[c.verdict]||0;
  return Math.round(clamp(47+(p.lvl-c.lvl)*2+((p.rel?.trust??50)-50)*.15+last-(c.installed&&c.seasons===1?5:0),25,75));
}
function concLeave(why,to){
  const c = p.conc; if(!c) return;
  p.concGone = [{...c,club:to||c.club,left:p.year,why},...(p.concGone||[])].slice(0,8);
  p.conc = null; p.concFree = p.year+2;
}
// au début de chaque saison : celui qui reste prend un an, sinon un nouveau arrive parfois
function concYear(){
  if(!concOn()) return;
  if(p.conc&&p.conc.club!==p.club.name){ concLeave("toi"); p.concFree = p.year; }
  const c = p.conc;
  if(c){
    if(c.year===p.year) return;
    c.year = p.year; c.age++; c.seasons++; c.done = 0;
    const g = ageGrowth(c.age); c.lvl = clamp(Math.round(c.lvl+(g>0?Math.min(g,Math.max(0,c.pot-c.lvl)):g)),40,97);
    c.adv = concStart(c); return;
  }
  if(!p.seasons.length) return;
  // la relève n'arrive qu'une fois : le gamin qui veut ta place quand tu passes la trentaine
  if(p.age>=31&&!p.concReleve){ if(p.age>=32||chance(.4)){ p.concReleve = p.year; concNew("releve"); } return; }
  if(p.year<(p.concFree||0)||p.age>=31) return;
  const moved = p.seasons.at(-1).club!==p.club.name;
  if(!chance(moved?.3:.38)) return;
  const old = new Set((p.concGone||[]).map(x=>x.kind)), kinds = ["bosseur","fier","blagueur","muet"], fresh = kinds.filter(k=>!old.has(k));
  concNew(pick(fresh.length?fresh:kinds),moved);
}
// effets d'un choix : {adv, aff, mem:{…}}
function concFx(v){
  const c = p.conc; if(!c) return 0;
  const was = c.adv;
  if(v.adv) c.adv = Math.round(clamp(c.adv+v.adv,5,95));
  if(v.aff) c.aff = clamp(c.aff+v.aff,-50,50);
  if(v.mem) Object.assign(c.mem,v.mem);
  return c.adv-was;
}

/* ============ Les scènes ============ */
// elles ne sortent pas au hasard : concNext() en place une à son arrivée, puis une ou deux par saison
const concSay = text=>`<div class="cf-say">${npcAvatar("coequipier",cc().n,46,clubColors(p.club).a)}<div><b>${ccN()}<small>${CONC_KINDS[cc().kind].n}</small></b><p>${text}</p></div></div>`;
const CONC_SCENES = [
  {id:"concArrivee",scene:"vestiaire",first:true,when:c=>c.kind!=="releve"&&!c.installed,
    txt:()=>`Le club a recruté cet été. ${ccN()}, ${cc().age} ans. Tu cherches son poste sur le communiqué, une fois, deux fois. C'est le tien. Le lendemain, son casier est à côté du tien.`
      +concSay({bosseur:"« J'ai regardé tous tes matchs de l'an dernier. Il va falloir que je travaille. »",fier:"« C'est toi, le titulaire ? » Il regarde ton maillot, puis toi. « C'était toi. »",
        blagueur:"« Bon, il y a une place et on est deux. On la joue à pile ou face, ou on fait semblant de s'entraîner ? »",muet:"Il pose son sac, te tend la main, la serre une seconde de trop. Il n'a pas dit un mot."}[cc().kind]||"« Que le meilleur joue. »"),
    ch:[
      {t:"Lui faire visiter le centre d'entraînement",fx:{moral:2,conc:{aff:12,mem:{accueil:"visite"}}},
        get why(){ return `Tu lui montres le terrain, la salle, la machine à café qui avale les pièces. ${cc().kind==="fier"?"« Tu es gentil. Dommage. »":"« On m'avait dit que tu ferais la tête. »"} Le coach vous a vus passer tous les deux.`; }},
      {t:"Arriver une heure plus tôt dès demain",fx:{form:3,conc:{adv:7,mem:{accueil:"travail"}}},
        get why(){ return cc().kind==="bosseur"?"Six heures cinquante. Le parking est vide, sauf une voiture. La sienne. Vous vous saluez sans un mot, et vous courez.":"Six heures cinquante. Tu as le terrain pour toi. Quand il arrive, tu as déjà fini ta première série."; }},
      {t:"« Ici, c'est mon poste. »",fx:{rep:1,conc:{adv:4,aff:-12,mem:{accueil:"guerre"}}},
        get why(){ return `Le vestiaire se tait. ${cc().kind==="blagueur"?"Il éclate de rire. « J'adore. On va bien s'amuser. » Ses yeux, eux, ne rient pas.":"Il hoche la tête, lentement. « On verra samedi. »"}`; }}
    ]},
  {id:"concInstalle",scene:"vestiaire",first:true,when:c=>!!c.installed,
    txt:()=>`Premier entraînement dans ton nouveau club. À ton poste, il y a déjà quelqu'un. ${ccN()}, ${cc().age} ans. Les supporters ont une chanson à son nom.`
      +concSay({bosseur:"« Bienvenue. Je ne vais pas te mentir : je ne compte pas te laisser jouer. »",fier:"« Ils t'ont dit que tu serais titulaire ? Ils me l'ont dit aussi. »",
        blagueur:"« Le banc est très confortable, tu verras. J'ai fait ajouter un coussin. »",muet:"Il te regarde lacer tes crampons. Il attend que tu aies fini pour se lever."}[cc().kind]||"« Que le meilleur joue. »"),
    ch:[
      {t:"Lui demander ses conseils sur l'équipe",fx:{trust:2,conc:{aff:12,mem:{accueil:"visite"}}},
        why:"Il hésite, puis il te dit tout : qui parle, qui boude, qui aime le ballon dans les pieds. Tu ne sais pas s'il est généreux ou très sûr de lui."},
      {t:"Gagner tous les duels du premier entraînement",fx:{form:-2,conc:{adv:8,aff:-4,mem:{accueil:"travail"}}},
        why:"Tu finis à genoux, les poumons en feu. Le coach n'a rien dit. Il a sorti son carnet et il a écrit quelque chose."},
      {t:"Aller voir le coach tout de suite",risk:{p:()=>clamp(.4+p.rep/200,.3,.75),
        good:{conc:{adv:9},trust:2,txt:"« Je t'ai fait venir pour jouer. Mais il ne va pas te laisser la place, il va falloir la prendre. » Tu ressors avec le sourire."},
        bad:{conc:{adv:-6},trust:-3,txt:"« Tu es là depuis trois heures et tu demandes déjà des garanties ? » Le soir, tout le vestiaire est au courant."}}}
    ]},
  {id:"concReleve",scene:"vestiaire",first:true,when:c=>c.kind==="releve",
    txt:()=>`Le centre de formation envoie un gamin s'entraîner avec vous. ${ccN()}, ${cc().age} ans. Il joue à ton poste. Au premier ballon, tout le monde s'arrête de courir. Le coach aussi.`
      +concSay(`« J'avais votre poster au-dessus de mon lit. » Il rougit. « Je peux vous tutoyer ? »`),
    ch:[
      {t:"« Tu peux. Mais mets des protège-tibias. »",fx:{moral:3,conc:{aff:12,mem:{accueil:"visite"}}},
        why:"Il rit trop fort. Il ne te lâche plus de la semaine. Il copie ta façon de nouer tes lacets, et il croit que tu ne l'as pas vu."},
      {t:"Le bousculer dès le premier duel",fx:{form:1,conc:{adv:6,aff:-3,mem:{accueil:"duel"}}},
        why:"Il finit dans la boue. Il se relève, il sourit, il redemande le ballon. C'est exactement ce que tu aurais fait à son âge."},
      {t:"Rentrer, et regarder tes vieux matchs",fx:{moral:-2,form:4,conc:{adv:3,mem:{accueil:"seul"}}},
        why:"Tu courais vite, à l'époque. Tu te trompais beaucoup, aussi. Le lendemain, tu demandes au préparateur un programme spécial."}
    ]},
  {id:"concOpposition",scene:"terrain",img:()=>"img/terrain.webp",when:()=>true,
    txt:()=>concGk()?`Vendredi, fin de séance. Le coach pose un ballon sur le point de penalty et vous appelle tous les deux, ${ccN()} et toi. « Un tir chacun. Celui qui l'arrête commence demain. » Il l'arrête. C'est ton tour.`
      :`Vendredi, fin de séance. Le coach pose un ballon sur le point de penalty et vous appelle tous les deux, ${ccN()} et toi. « Un tir chacun. Celui qui marque commence demain. » Il marque. C'est ton tour.`,
    ch:[
      {t:"Tirer, devant tout le groupe",mini:"shoot",opp:()=>p.club,cond:()=>!concGk(),risk:{p:.68,
        good:{moral:4,conc:{adv:12},txt:"Au fond. Le coach regarde ses deux tireurs, puis sa feuille. « Bon. Ce sera toi. L'autre commencera mercredi. »"},
        bad:{moral:-4,conc:{adv:-10},txt:"Raté. Personne ne rit, et c'est pire. Le coach barre un nom sur sa feuille. Tu n'as pas besoin de lire lequel."}}},
      {t:"Prendre ta place dans les buts",mini:"save",opp:()=>p.club,cond:()=>concGk(),risk:{p:.4,
        good:{moral:5,conc:{adv:13},txt:"Arrêté. Le coach regarde ses deux gardiens, puis sa feuille. « Bon. Ce sera toi. L'autre commencera mercredi. »"},
        bad:{moral:-3,conc:{adv:-8},txt:"Le filet tremble derrière toi. Le coach barre un nom sur sa feuille. Tu n'as pas besoin de lire lequel."}}},
      {t:"« Une place, ça ne se joue pas comme ça. »",fx:{trust:-2,rep:1,conc:{adv:-4,aff:5}},
        get why(){ return `Le coach hausse un sourcil. ${ccN()}, lui, te rejoint au vestiaire : « Tu as raison. Moi non plus, je n'aurais pas aimé la gagner comme ça. »`; }}
    ]},
  {id:"concBanc",scene:"vestiaire",img:()=>"img/vestiaire-pros.webp",when:c=>c.adv<=46,
    txt:()=>`Causerie d'avant-match. Le coach lit les onze noms, lentement. À ton poste, il dit : « ${ccN()}. » Dix têtes se tournent vers toi. Tu regardes tes chaussures.`,
    ch:[
      {t:"Lui taper sur l'épaule : « Fais-le bien. »",fx:{trust:3,conc:{aff:14,adv:3,mem:{banc:"epaule"}}},
        why:"Il ne s'y attendait pas. Le coach non plus. À la mi-temps, il vient te demander ce que tu as vu depuis le banc. Tu avais vu beaucoup de choses."},
      {t:"Demander des explications au coach",risk:{p:()=>clamp(.35+((p.rel?.trust??50)-50)*.006+p.rep/300,.2,.75),
        good:{conc:{adv:10,mem:{banc:"coach"}},txt:"« Tu veux savoir ? Tu attends le ballon. Lui, il va le chercher. » C'est dur à entendre. Le mardi suivant, tu vas le chercher."},
        bad:{trust:-5,conc:{adv:-6,mem:{banc:"coach"}},txt:"« Voilà. C'est exactement pour ça que tu ne joues pas. » La porte du bureau reste ouverte. Tout le couloir a entendu."}}},
      {t:"Rester courir après le match, seul",fx:{form:-3,conc:{adv:8,mem:{banc:"courir"}}},
        why:"Les projecteurs s'éteignent un par un. Le jardinier te laisse vingt minutes de plus. Le lundi, le coach te demande pourquoi l'herbe est abîmée du côté gauche. Il connaît déjà la réponse."}
    ]},
  {id:"concChambre",scene:"vestiaire",when:c=>c.kind!=="releve",
    txt:()=>`Déplacement à l'autre bout du pays. L'intendant distribue les clés : une chambre pour deux. Toi et ${ccN()}. Deux heures du matin. Tu ne dors pas. Lui non plus.`
      +concSay({bosseur:"« À seize ans, on m'a dit que j'étais trop petit. J'ai porté des cartons pendant deux ans. Chaque matin, je me lève en pensant que quelqu'un va me rappeler pour les cartons. »",
        fier:"« Tu sais pourquoi je parle autant ? » Un long silence. « Parce que quand je me tais, j'entends mon père dire que je ne suis pas assez bon. »",
        blagueur:"« Ma femme veut rentrer chez nous. Les enfants aussi. Je leur fais des blagues au téléphone. » Il ne plaisante pas, là.",
        muet:"« Je bé… je bégaie. » Il a mis longtemps à finir la phrase. « Les gens croient que je les méprise. C'est plus simple. »"}[cc().kind]||"« Tu dors ? »"),
    ch:[
      {t:"L'écouter jusqu'au matin",fx:{form:-3,moral:4,conc:{aff:16,mem:{secret:"ecoute"}}},
        why:"Vous jouez tous les deux avec des valises sous les yeux, le lendemain. Dans le car du retour, il s'assoit à côté de toi. Personne ne comprend."},
      {t:"Lui raconter ta peur à toi",fx:{moral:5,conc:{aff:18,adv:-2,mem:{secret:"partage"}}},
        why:"Tu lui dis ce que tu n'as jamais dit à personne : que tu lis la feuille de match la nuit, dans ta tête, et que ton nom n'y est pas. « Moi aussi », dit-il. « Exactement pareil. »"},
      {t:"Faire semblant de dormir",fx:{form:3,conc:{aff:-6,adv:3,mem:{secret:"dort"}}},
        why:"Il a su. On sait toujours. Le lendemain, tu es plus frais que lui et tu le lui montres pendant tout l'échauffement."}
    ]},
  {id:"concPresse",scene:"medias",when:c=>c.kind==="fier"||c.aff<=-8,
    txt:()=>`Une demi-page dans le journal du matin. ${ccN()}, en photo, les bras croisés : « Je respecte mon coéquipier. Mais si on regarde les chiffres, la question ne se pose plus. » Ton téléphone vibre depuis six heures.`,
    ch:[
      {t:"Répondre sur le terrain, et nulle part ailleurs",fx:{form:3,conc:{adv:7,mem:{presse:"terrain"}}},
        why:"Tu ne dis rien pendant quatre jours. Le samedi, tu fais ton meilleur match depuis des mois. À la sortie, tu passes devant les micros sans t'arrêter. Tu souris, quand même."},
      {t:"Répondre dans le même journal",risk:{p:()=>clamp(.4+p.rep/220,.3,.8),
        good:{rep:4,conc:{adv:5,aff:-8,mem:{presse:"journal"}},txt:"« Il a raison, il faut regarder les chiffres. Le mien, c'est le nombre de matchs que j'ai joués ici. » Tout le pays reprend la phrase."},
        bad:{rep:-3,trust:-4,conc:{adv:-5,aff:-8,mem:{presse:"journal"}},txt:"Le coach pose les deux journaux sur la table du petit-déjeuner. « Vous courez, tous les deux. Jusqu'à ce que je sois fatigué. »"}}},
      {t:"Accrocher l'article dans son casier, encadré",fx:{moral:4,conc:{aff:10,mem:{presse:"cadre"}}},
        why:"Il le trouve devant tout le monde. Une seconde de silence. Puis il rit, le premier, longtemps. « D'accord. Celle-là, je l'ai méritée. »"}
    ]},
  {id:"concBlesse",scene:"sante",img:()=>"img/hopital-nuit.webp",when:c=>c.seasons>=1&&c.kind!=="releve",
    txt:()=>`Un craquement, à l'entraînement, sur un appui de rien du tout. ${ccN()} est par terre et il ne crie pas. C'est toi qui étais le plus près. Le soir, le club annonce deux mois d'absence. La place est à toi, et tu n'as rien eu à faire.`,
    ch:[
      {t:"Passer à l'hôpital, le soir même",fx:{moral:3,form:-1,conc:{adv:8,aff:18,mem:{blesse:"visite"}}},
        get why(){ return `Il regarde le plafond. « Tu viens vérifier ? » Tu poses un paquet de biscuits sur la table et tu t'assois. ${cc().kind==="muet"?"Vous ne dites presque rien. C'est très bien comme ça.":"« Reste un peu, alors. »"}`; }},
      {t:"Lui envoyer un message",fx:{conc:{adv:9,aff:4,mem:{blesse:"message"}}},
        why:"« Reviens vite. » Tu relis les deux mots. Tu te demandes si tu les penses. Tu appuies quand même."},
      {t:"Ne penser qu'à ta chance",fx:{form:4,conc:{adv:12,aff:-14,mem:{blesse:"rien"}}},
        why:"Tu enchaînes huit matchs. Quand il revient, il te salue comme on salue un voisin d'immeuble. Il a compté les jours, et il a compté les messages."}
    ]},
  {id:"concDouleur",scene:"sante",when:()=>p.age>=20,
    txt:()=>`Veille de match. Ton mollet tire depuis mardi et tu ne l'as dit à personne. Dans l'escalier, tu descends une marche de travers. ${ccN()} est juste derrière toi. Il a vu.`,
    ch:[
      {t:"« Ça reste entre nous. »",risk:{p:()=>clamp(.5+cc().aff*.012,.2,.9),
        good:{conc:{adv:5,aff:4,mem:{douleur:"garde"}},txt:"Il te regarde longtemps. « Mets de la glace. Vingt minutes, pas plus. » Le lendemain, tu joues. Il ne l'a jamais dit."},
        bad:{form:-5,trust:-4,conc:{adv:-9,aff:-8,mem:{douleur:"dit"}},txt:"Le lendemain matin, le médecin t'attend devant ta chambre. « On m'a dit que tu boitais. » Tu sais très bien qui est « on »."}}},
      {t:"Aller le dire au coach toi-même",fx:{trust:6,form:4,conc:{adv:-5,aff:6,mem:{douleur:"honnete"}}},
        get why(){ return `« Merci de me l'avoir dit avant, et pas à la vingtième minute. » ${ccN()} joue à ta place. En rentrant du terrain, il te lance son maillot. « La semaine prochaine, c'est le tien. »`; }},
      {t:"Forcer, sans un mot",risk:{p:.5,
        good:{moral:3,conc:{adv:8},txt:"Tu tiens quatre-vingt-dix minutes, les dents serrées. Personne n'a rien vu. Enfin, une personne."},
        bad:{form:-12,play:-6,conc:{adv:-10},txt:"Trente-deuxième minute. Tu t'assois sur la pelouse et tu lèves la main. Il retire déjà son survêtement."}}}
    ]},
  {id:"concSortie",scene:"terrain",img:()=>"img/match.webp",when:()=>p.age>=19,
    txt:()=>concGk()?`Coupe nationale. Le coach a choisi ${ccN()}. Séance de tirs au but. Il en arrête deux. Tout le banc court vers lui. Tu es encore assis.`
      :`67e minute. Ton numéro s'affiche en rouge. ${ccN()} attend au bord du terrain, il saute sur place. Tu sors. Huit minutes plus tard, il marque. Tout le banc est debout. Tu es encore assis.`,
    ch:[
      {t:"Te lever, et courir le féliciter",fx:{trust:3,moral:1,conc:{aff:14,adv:-2,mem:{sortie:"court"}}},
        why:"Il te voit arriver, le dernier, et il ouvre les bras. La photo fait la une : deux joueurs, un seul poste, un seul maillot froissé."},
      {t:"Applaudir, de loin",fx:{conc:{aff:2,mem:{sortie:"loin"}},form:2},
        why:"Quatre claquements de mains, bien nets. Les caméras cherchaient une grimace. Elles n'ont rien eu."},
      {t:"Descendre directement au vestiaire",fx:{trust:-5,rep:-2,conc:{adv:-6,aff:-8,mem:{sortie:"part"}}},
        why:"La douche est brûlante et tu y restes longtemps. Quand le groupe rentre en chantant, tu as déjà ton manteau. Le coach te regarde passer. Il ne te retient pas."}
    ]},
  {id:"concEnsemble",scene:"terrain",when:c=>c.aff>=14&&!concGk()&&c.kind!=="releve",
    txt:()=>`${ccN()} t'attend sur le parking, un carnet à la main. Des ronds, des croix, des flèches partout.`
      +concSay("« Et si on arrêtait de se battre pour une place ? Regarde. Si je décale de dix mètres, on joue tous les deux. Il faut juste qu'on y aille ensemble, et que tu parles. Toi, il t'écoute. »"),
    ch:[
      {t:"Y aller, et défendre son idée",risk:{p:()=>clamp(.5+((p.rel?.trust??50)-50)*.008,.3,.85),
        good:{play:8,moral:6,conc:{adv:8,aff:15,mem:{ensemble:"oui"}},moment:()=>`Convainc le coach de jouer avec ${cc().n}, son concurrent`,txt:"Le coach retourne le carnet dans tous les sens. « C'est n'importe quoi. » Un temps. « On essaie dimanche. » Dimanche, vous gagnez 3-0."},
        bad:{moral:1,conc:{aff:10,mem:{ensemble:"non"}},txt:"« J'ai une équipe, pas un puzzle. » Dans le couloir, il range son carnet. « On aura essayé. » Vous allez manger ensemble."}}},
      {t:"« Non. Moi, je veux la mienne. »",fx:{form:2,conc:{adv:5,aff:-14,mem:{ensemble:"refus"}}},
        why:"Il referme le carnet. « D'accord. Au moins, c'est clair. » Le lendemain, à l'entraînement, il ne te fait plus aucun cadeau."}
    ]},
  {id:"concCarnetGb",scene:"terrain",when:c=>c.aff>=14&&concGk()&&c.kind!=="releve",
    txt:()=>`${ccN()} te tend un cahier d'écolier, usé aux coins. Tous les tireurs du championnat, leur course d'élan, leur pied d'appui, leur côté préféré.`
      +concSay("« Cinq ans de travail. Il n'y a qu'un gardien qui joue. Autant que ce soit avec ça. »"),
    ch:[
      {t:"Le compléter ensemble, tous les jeudis",fx:{lvl:1,moral:4,conc:{aff:15,adv:4,mem:{ensemble:"oui"}}},
        why:"Le jeudi soir, deux gardiens, un vieux projecteur, des parts de pizza froide. Tu n'as jamais autant appris sur ton métier que de celui qui veut ta place."},
      {t:"« Garde-le. Ce serait tricher. »",fx:{rep:1,conc:{aff:6,mem:{ensemble:"non"}}},
        why:"Il sourit. « Tu es bizarre, toi. » Il laisse quand même une page sur ton banc, le samedi. Celle du tireur d'en face."}
    ]},
  {id:"concBagarre",scene:"vestiaire",when:c=>c.aff<=-14,
    txt:()=>`Petit match du jeudi. ${ccN()} arrive en retard sur ta cheville. Deuxième fois de la semaine. Tu te relèves. Tout le monde a arrêté de jouer.`,
    ch:[
      {t:"Le pousser",risk:{p:.4,
        good:{rep:1,conc:{adv:3,aff:6,mem:{bagarre:"oui"}},txt:"Il te pousse aussi. On vous sépare. Dans le vestiaire, il te lance une serviette : « Au moins, tu n'es pas mort. » Étrangement, ça va mieux après."},
        bad:{trust:-6,rep:-2,conc:{adv:-8,aff:-8,mem:{bagarre:"oui"}},txt:"Quelqu'un filmait depuis le grillage. Le soir, toute la ville a vu la vidéo. Le coach en choisit un pour samedi. Ce n'est pas toi."}}},
      {t:"Lui tendre la main",fx:{trust:4,conc:{aff:16,mem:{bagarre:"main"}}},
        why:"Il la regarde comme si c'était un piège. Puis il la prend. « Je n'aurais pas dû. » C'est la phrase la plus longue qu'il t'ait dite depuis des semaines."},
      {t:"Reprendre le ballon, et le passer trois fois",fx:{form:-2,conc:{adv:8,aff:-4,mem:{bagarre:"ballon"}}},
        why:"Trois fois de suite. À la troisième, le coach siffle la fin de la séance. Personne ne commente. Tout le monde a compris."}
    ]},
  {id:"concReleveConseil",scene:"echo",when:c=>c.kind==="releve",
    txt:()=>`Le vestiaire est vide. ${ccN()} s'assoit en face de toi, les mains entre les genoux.`
      +concSay("« Demain, je commence. À ta place. C'est ma première fois. » Il avale sa salive. « Tu faisais comment, toi, pour respirer ? »"),
    ch:[
      {t:"Lui donner ton secret",fx:{moral:4,trust:3,conc:{aff:18,adv:-3,mem:{conseil:"oui"}}},
        why:"« Cherche une personne dans la tribune. Une seule. Et joue pour elle. » Le lendemain, avant le coup d'envoi, il lève les yeux vers le banc. C'est toi qu'il cherchait."},
      {t:"« Tu apprendras tout seul. Comme moi. »",fx:{form:2,conc:{adv:5,aff:-8,mem:{conseil:"non"}}},
        why:"Il hoche la tête, plusieurs fois. Son match est raté, mais il le finit. Au coup de sifflet, il ne regarde pas vers le banc."},
      {t:"« On ne respire pas. On y va quand même. »",fx:{moral:3,conc:{aff:10,adv:2,mem:{conseil:"rire"}}},
        why:"Il te regarde, horrifié. Puis vous riez tous les deux, un peu trop longtemps. Il a les épaules plus basses, en sortant."}
    ]},
  {id:"concReleveErreur",scene:"medias",when:c=>c.kind==="releve",
    txt:()=>`Une passe en retrait trop courte, à la 89e, devant quarante mille personnes. ${ccN()} vient de vous coûter le match. Il a ${cc().age} ans, et son prénom est en tête de toutes les moqueries du pays. Un micro se tend vers toi : « C'est lui, votre successeur ? »`,
    ch:[
      {t:"« Oui. Et vous vous excuserez dans deux ans. »",fx:{rep:3,moral:3,conc:{aff:20,mem:{erreur:"defend"}},moment:()=>`Défend ${cc().n}, son jeune concurrent, devant tout le pays`},
        why:"La phrase fait le tour du pays. Dans le car, au fond, un gamin l'écoute en boucle, le téléphone collé à l'oreille, la capuche baissée."},
      {t:"« Ça arrive à tout le monde. »",fx:{rep:1,conc:{aff:4,mem:{erreur:"poli"}}},
        why:"La réponse est correcte. Il l'a trouvée correcte. Il te dit merci, correctement."},
      {t:"« L'expérience, ça ne s'achète pas. »",fx:{rep:-1,conc:{adv:9,aff:-14,mem:{erreur:"enfonce"}}},
        why:"Le samedi suivant, tu es titulaire. Au-dessus de son casier, il y avait une photo de toi. Il ne reste que le ruban adhésif."}
    ]},
  {id:"concReleveNumero",scene:"echo",when:c=>c.kind==="releve"&&(c.seasons>=2||p.age>=34),
    txt:()=>`L'intendant t'arrête dans le couloir, gêné. ${ccN()} n'a rien demandé, il insiste là-dessus. Mais le club voudrait savoir : le jour où tu partiras, ton numéro, on le range, ou on le lui donne ?`,
    ch:[
      {t:"« Donnez-le-lui. »",fx:{moral:5,rep:2,conc:{aff:20,mem:{numero:"donne"}}},
        why:"L'intendant hoche la tête et ne note rien. Il a les yeux rouges. Le lendemain, le gamin te bouscule dans le couloir, sans un mot, et te serre très fort."},
      {t:"« Qu'il vienne me le demander. »",fx:{form:2,conc:{aff:10,adv:3,mem:{numero:"demande"}}},
        why:"Il vient. Il a mis une chemise. « Pas maintenant, lui dis-tu. Mais je m'en souviendrai que tu es venu. »"},
      {t:"« Je ne suis pas encore parti. »",fx:{form:4,conc:{adv:7,aff:-6,mem:{numero:"garde"}}},
        why:"Tu le dis en souriant. Tu cours quand même deux tours de plus, ce soir-là."}
    ]}
];
for(const s of CONC_SCENES){ s.conc = true; s.cond = ()=>false; }
/** @type {any[]} */ (EVENTS).push(...CONC_SCENES);
// une autre recrue « à ton poste » alors qu'un concurrent est déjà là : une seule bataille à la fois
for(const id of ["galactique","rival"]){ const g = EVENTS.find(e=>e.id===id); if(g){ const was = g.cond; g.cond = ()=>was()&&!concNow(); } }

// la scène du concurrent due à ce moment de la saison, ou rien
function concNext(){
  const c = concNow(); if(!c) return null;
  const first = c.since===c.year, want = first?(p.evIdx>=2?2:1):p.evIdx>=1?1:0;
  if(c.done>=want) return concRival(c);
  const ok = CONC_SCENES.filter(s=>!c.seen[s.id]&&s.when(c)&&!!s.first===!Object.keys(c.seen).length);
  if(!ok.length) return concRival(c);
  // une scène jamais vue dans la carrière passe avant une scène déjà vécue avec un autre
  const least = Math.min(...ok.map(s=>p.used[s.id]||0)), s = pick(ok.filter(x=>(p.used[x.id]||0)===least));
  c.seen[s.id] = 1; c.done++;
  return s;
}

// lui aussi travaille : à chaque moment de la saison où il ne se passe rien entre vous, il regagne du terrain
const CONC_NEWS = ["Il a été le meilleur à l'entraînement, cette semaine.","Le coach lui a parlé longtemps, après la séance.","Il est entré samedi, et il a tout changé.","Il a encore fini la séance le dernier."];
function concRival(c){
  if(!Object.keys(c.seen).length) return null;
  c.adv = Math.round(clamp(c.adv-RI(2,5)-(c.kind==="bosseur"||c.kind==="releve"?1:0),5,95));
  c.news = [p.year,p.evIdx,RI(0,CONC_NEWS.length-1)];
  return null;
}

/* ============ La place, à l'écran ============ */
function concBar(c){
  const v = Math.round(c.adv);
  return `<div class="conc-vs"><div>${avatarSvg(p.look,40,clubColors(p.club).a)}<b>Toi</b></div>
    <div class="conc-bar" role="img" aria-label="La place : ${v} % pour toi"><i style="width:${v}%"></i><u></u></div>
    <div>${npcAvatar("coequipier",c.n,40,clubColors(p.club).a)}<b>${esc(c.n.split(" ")[0])}</b></div></div>`;
}
// avant la saison : qui est là, et où vous en êtes
function concCard(){
  const c = concNow(); if(!c) return "";
  const k = CONC_KINDS[c.kind], fresh = c.since===p.year;
  const line = fresh?(c.kind==="releve"?`Le centre de formation t'envoie un héritier, ${c.age} ans.`:c.installed?"À ton poste, il y avait déjà quelqu'un.":"Le club a recruté à ton poste.")
    :c.verdict==="toi"?"L'an dernier, tu as gardé la place. Il est resté.":c.verdict==="lui"?"L'an dernier, il t'a pris la place.":"L'an dernier, le coach n'a pas su choisir.";
  return `<div class="card conc"><h3>🪑 Un poste, deux joueurs</h3><p class="conc-who"><b>${esc(c.n)}</b> · ${c.age} ans · niveau ${c.lvl}<small>${k.n}. ${k.d}</small></p>${concBar(c)}<p class="conc-st">${line} <b>${concState(c.adv)}.</b></p></div>`;
}
// pendant la saison : la même chose, en une ligne
function concStrip(){
  const c = concNow(); if(!c||!Object.keys(c.seen).length) return "";
  const N = c.news, news = N&&N[0]===p.year&&N[1]===p.evIdx?CONC_NEWS[N[2]]+" ":"";
  return `<div class="card conc slim">${concBar(c)}<p class="conc-st">${news}<b>${concState(c.adv)}.</b></p></div>`;
}

/* ============ Les matchs ============ */
// à partir de cet écart, le coach aligne l'autre : tu entres en cours de match
const CONC_BENCH = 38;
function concMatchSetup(m){
  const ex = concOn()&&m.type!=="monde"&&!m.exMate?(p.concGone||[]).find(x=>x.club===m.opp.name):null;
  if(ex){ m.exConc = ex.n; m.log.push(`⚔️ En face, à ton poste, ${esc(ex.n)}. ${ex.aff>=12?"Vous vous êtes disputé la même place. Il te sourit dans le tunnel.":"Vous vous êtes disputé la même place. Il regarde droit devant lui."}`); }
  const c = concNow(); if(!c||m.type==="monde"||p.age<18||c.mem.ensemble==="oui"&&!concGk()) return;
  if(m.short){
    if(c.adv<CONC_BENCH&&m.mins[0]>=55){ m.concBench = true; m.log.push(`🪑 ${esc(c.n)} a commencé à ta place. Le coach te fait signe : « À toi. »`); }
    return;
  }
  if(c.adv<CONC_BENCH&&m.step===0){ m.step = 2; m.concBench = true; m.log.push(`🪑 Sur la feuille de match, à ton poste, c'est écrit ${esc(c.n)}. Tu entres à l'heure de jeu.`); }
  else if(c.adv<CONC_BENCH) m.concBench = true;
  else if(c.adv>=58) m.log.push(`🪑 ${esc(c.n)} est sur le banc. ${c.aff>=12?"Il t'a serré le poignet avant l'échauffement : « Régale-nous. »":"Il n'a pas enlevé son survêtement. Il attend que tu te trompes."}`);
}
function concMatchAfter(m){
  const c = concNow(); if(!c||m.type==="monde") return;
  const x = (m.short?3:4)*clamp(m.perf||0,-3,3)+(m.myG+m.myA)*(m.concBench?4:2);
  c.adv = Math.round(clamp(c.adv+x,5,95));
}
/** @type {any[]} */ (MATCH_TALKS).push(
  {id:"conc_banc",who:"🪑 Au bord du terrain",cond:m=>!!concNow()&&!m.concBench&&m.type!=="monde",txt:()=>`${ccN()} s'échauffe le long de la ligne. Le coach regarde sa montre, puis toi, puis ${ccN()}.`,o:[
    {t:"Demander le ballon, tout de suite",risk:{p:.5,good:{boost:.08,txt:"Tu touches trois ballons en une minute. Le coach fait signe à l'autre de se rasseoir."},bad:{boost:-.04,moral:-2,txt:"Tu te précipites et tu perds le ballon. Au bord du terrain, on accélère l'échauffement."}}},
    {t:"Ne pas regarder vers le banc",fx:{boost:.04},r:"Un ballon après l'autre. Quand tu relèves la tête, il s'est rassis."}]},
  {id:"conc_entre",who:"🪑 Ton concurrent",cond:m=>!!concNow()&&!!m.concBench,txt:()=>`${ccN()} sort, tu entres. Vos mains se croisent sur la ligne.${cc().aff>=12?" « Leur numéro 4 est cuit. Va sur lui. »":" Il ne te regarde pas."}`,o:[
    {t:"« Bien joué. »",fx:{boost:.04,moral:1},r:"Il se retourne. Il ne s'y attendait pas."},
    {t:"Courir sans un mot",fx:{boost:.05},r:"Tu as une demi-heure pour que le coach regrette sa feuille de match."}]},
  {id:"conc_face",who:"⚔️ Ton ancien concurrent",cond:m=>!!m.exConc,txt:()=>`${esc(p.match?.exConc||"Ton ancien concurrent")} passe à côté de toi : « Finalement, on joue tous les deux. Il suffisait de deux maillots. »`,o:[
    {t:"« Le mien est plus beau. »",fx:{boost:.05,moral:2},r:"Il rit en repartant. L'arbitre se demande ce que vous vous êtes dit."},
    {t:"« Tu me manques, à l'entraînement. »",fx:{moral:3,boost:.03},r:"« Toi aussi. Personne ne me met plus en colère comme ça. »"}]}
);

/* ============ Le verdict de la saison ============ */
// ce que la bataille change à ton temps de jeu (de −11 à +11)
const concPlay = ()=>{ const c = concNow(); return c?(c.mem.ensemble==="oui"&&!concGk()?4:(c.adv-50)*.25):0; };
function concVerdict(L){
  const c = concNow(); if(!c||c.year!==p.year) return null;
  const n = c.n, both = c.mem.ensemble==="oui"&&!concGk(), s = c.adv+(+L.rating-6.7)*6, rel = c.kind==="releve";
  const res = both?"deux":s>=54&&L.apps>=17||L.apps>=31?"toi":s<=45&&L.apps<=27?"lui":"partage";
  const his = both?RI(26,33):res==="partage"?clamp(44-L.apps+RI(-3,3),10,30):clamp((concGk()?38:40)-L.starts-RI(0,6),1,36);
  c.verdict = res;
  let t, left = null;
  if(res==="deux") t = `Un poste, deux joueurs : le coach a fini par changer de système. ${esc(n)} joue dix mètres plus loin, et vous vous trouvez les yeux fermés.`;
  else if(res==="toi"){
    t = rel?`Le gamin a grandi, tu as tenu. ${c.aff>=12?`« Encore un an, alors », dit ${esc(n)}. « Prends ton temps. J'apprends. »`:`${esc(n)} a compté ses minutes sur le banc. Il est jeune. Il a le temps. Pas toi.`}`:`La place est à toi. ${c.aff>=12?`${esc(n)} est venu te le dire lui-même : « J'ai tout essayé. Tu es insupportable. »`:`${esc(n)} a vidé la moitié de son casier avant le dernier match.`}`;
    p.rep = clamp(p.rep+1,0,100); if(!c.mem.garde){ c.mem.garde = 1; p.moments.push(`${p.year+1} · Garde sa place face à ${n}`); }
  } else if(res==="lui"){
    t = rel?`Le stade a commencé à chanter le nom de ${esc(n)}. ${c.aff>=12?"Après le dernier match, il est venu s'asseoir à côté de toi. Il cherchait ses mots. « Tout ce que je fais, c'est toi. »":"Il a dix ans de moins que toi, et cette saison, ça s'est vu."}`:`Le coach a choisi, et ce n'est pas toi. ${c.aff>=12?`${esc(n)} t'a envoyé un message le soir même : « Ne pars pas. Sans toi, je m'endors. »`:`${esc(n)} a pris le poste, puis la une, puis la chanson des supporters.`}`;
    p.moral = clamp(p.moral-3,5,100); if(!c.mem.perd){ c.mem.perd = 1; p.moments.push(`${p.year+1} · ${rel?"Voit la relève prendre sa place":"Perd sa place"} : ${n}`); }
  } else t = `Un match toi, un match lui. Le coach n'a jamais voulu choisir, et ${esc(n)} non plus n'a jamais voulu céder.`;
  // la saison finie, l'un des deux s'en va souvent : le perdant, ou celui qui en a assez d'attendre
  if(!rel&&(c.seasons>=3||chance({toi:.45,partage:.3,lui:.12,deux:.2}[res]))){
    const to = pick(CLUBS.filter(x=>x.country===p.club.country&&x.name!==p.club.name&&Math.abs(x.str-c.lvl)<=12))||pick(CLUBS.filter(x=>x.name!==p.club.name));
    left = to.name;
    msg("crew",c.aff>=12?`Je signe ${auC(to.name)}. Tu m'as rendu meilleur, et je ne te le dirai qu'une fois.`:c.aff<=-10?`Je pars ${auC(to.name)}. On se reverra. Compte dessus.`:`Je pars ${auC(to.name)}. Il te fallait quelqu'un pour courir après toi. J'espère que tu trouveras.`,
      [{t:"« Tu m'as empêché de dormir pendant un an. Merci. »",fx:{moral:3},r:"« Pareil. Ne le répète pas. »"},{t:"« Enfin tranquille. »",fx:{form:1},r:c.aff>=12?"« Menteur. »":"« Profite. Ça ne dure jamais. »"}]);
    phone().msgs[0].who = n;
  }
  const out = {n,k:c.kind,res,his,age:c.age,t,left};
  if(left) concLeave("transfert",left);
  return out;
}
function concSeasonCard(L){
  const v = L.conc; if(!v) return "";
  const h = {toi:"Tu as gardé ta place",lui:"Il t'a pris ta place",partage:"Vous vous êtes partagé la place",deux:"Vous jouez ensemble"}[v.res];
  return `<div class="card conc ${v.res}"><h3>🪑 Un poste, deux joueurs</h3><p class="conc-h">${h}</p>
    <div class="vs"><b class="${L.apps>=v.his?"w":""}">${L.apps}</b><span class="lbl">matchs joués</span><b class="${v.his>L.apps?"w":""}">${v.his}</b></div>
    <div class="cf-say">${npcAvatar("coequipier",v.n,46,clubColors(p.club).a)}<div><b>${esc(v.n)}<small>${CONC_KINDS[v.k].n}</small></b><p>${v.t}</p></div></div>
    ${v.left?`<p class="muted">✈️ ${esc(v.n)} s'en va cet été. Il a signé ${esc(auC(v.left))}.</p>`:""}</div>`;
}

/* ============ Le film de carrière : celui qui voulait ta place ============ */
function concAll(){ return [...(p.conc?[p.conc]:[]),...(p.concGone||[])]; }
function concFilmFrame(){
  const x = concAll().filter(c=>Object.keys(c.seen).length).sort((a,b)=>(b.seasons*6+Math.abs(b.aff))-(a.seasons*6+Math.abs(a.aff)))[0];
  if(!x) return null;
  const M = x.mem, q = M.numero==="donne"?"« Je porte ton numéro. Les premiers matchs, je n'osais pas le salir. »":M.erreur==="defend"?"« Tu as dit qu'ils s'excuseraient dans deux ans. Il leur en a fallu un. »"
    :M.ensemble==="oui"?"« Il y avait une place. On en a fait deux. »":M.blesse==="visite"?"« Les biscuits étaient infects. Je les ai tous mangés. »":M.secret==="partage"||M.secret==="ecoute"?"« Cette nuit d'hôtel, je n'en ai jamais parlé à personne. Toi non plus. J'ai vérifié. »"
    :x.aff<=-12?"« On ne s'est jamais aimés. Je n'ai jamais aussi bien joué. »":x.kind==="releve"?"« J'ai enlevé le poster. J'ai gardé le reste. »":"« Tu voulais la même chose que moi, au même endroit, au même moment. Ça crée des liens. »";
  return filmFrame("La place","Il y avait un poste, et vous étiez deux.",`<div class="cf-say">${npcAvatar("coequipier",x.n,46,clubColors(x.club).a)}<div><b>${esc(x.n)}<small>${CONC_KINDS[x.kind].n}</small></b><p>${q}</p></div></div>`);
}
