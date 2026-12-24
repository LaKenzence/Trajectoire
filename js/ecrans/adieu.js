// Trajectoire · Le match d'adieu : au moment de raccrocher, un dernier match à jouer, contre « Les anciens ».
// L'invitation, le vestiaire, la tribune (les gens de ta carrière), trois ballons, la sortie du terrain, puis le stade vide.
// Il s'ouvre dès que p.retired est posé et avant « Et maintenant ? » (afterScreen), une seule fois ; on peut le refuser.
// État : p.adieu = {i (étape), why, us, crowd, face (en face), next (celui qui entre à ta place), s:[nous, eux], log, ok, mem, res, done}

const ADIEU_OPP = "Les anciens";
// pas de match pour un genou brisé, une carrière à peine commencée, ni dans les modes courts
const adieuDue = ()=>!!p&&!!p.retired&&!p.after&&!p.coach&&!p.afterStory&&!p.endLogged&&!p.adieu?.done&&!p.daily&&!p.friend&&!p.story&&!p.centre
  &&p.age>=30&&p.seasons.length>=5&&!/genou/i.test(p.retired);
const adGk = ()=>p.pos==="GB";
const adMoi = ()=>esc(String(p.name).split(" ")[0]);
// les textes du centre ({par}, {pr}…) seulement si le joueur est passé par le centre
const adT = s=>p.cf?T(s):s;
const adSay = (name,role,text,shirt)=>`<div class="cf-say">${npcAvatar("coequipier",name,46,shirt||clubColors(p.adieu.us).a)}<div><b>${esc(name)}<small>${esc(role)}</small></b><p>${text}</p></div></div>`;

function adieuStart(){
  const R0 = p.retired, why = p.flags.adieu?"annonce":/Plus aucun club/.test(R0)?"oubli":/le corps a dit stop/.test(R0)?"corps":/ne te prolonge pas/.test(R0)?"fidele":"choix";
  const us = why==="oubli"?p.clubsHist[0]||p.club.name:p.club.name, str = CLUBS.find(c=>c.name===us)?.str||p.club.str;
  const crowd = Math.round(clamp(str*700*(.6+p.rep/120),8000,90000)/100)*100;
  // en face : quelqu'un qui compte. Un ancien concurrent, sinon le rival, sinon un ancien coéquipier
  const conc = (p.concGone||[]).filter(x=>x.kind!=="releve").sort((a,b)=>b.seasons-a.seasons||Math.abs(b.aff)-Math.abs(a.aff))[0];
  const mate = (p.crew?.gone||[]).filter(x=>x.role!=="jeune").sort((a,b)=>b.aff-a.aff)[0];
  const face = p.rival?.cf?{n:p.rival.name,k:"sacha"}:conc?{n:conc.n,k:"conc"}:p.rival?{n:p.rival.name,k:"rival"}:mate?{n:mate.n,k:"mate"}:{n:crewName(),k:"mate"};
  // celui qui prendra ta place : la relève, le concurrent, ton protégé, le gamin du vestiaire, ou un inconnu du centre
  const c = p.conc&&p.conc.club===us?p.conc:null, kid = (p.crew?.list||[]).find(x=>x.role==="jeune");
  const next = c?{n:c.n,k:c.kind==="releve"?"releve":"conc",aff:c.aff}:p.protege?{n:p.protege.name,k:"protege",aff:20}:kid?{n:kid.n,k:"kid",aff:kid.aff}:{n:crewName(),k:"kid",aff:0};
  p.adieu = {i:0,why,us,crowd,face,next,s:[0,0],log:[],ok:null,mem:{},res:"",done:false};
}
// les gens en tribune : ceux qui ont compté, chacun avec sa phrase
function adieuGens(){
  const A = p.adieu, out = [], add = (html)=>{ if(html&&out.length<5) out.push(html); };
  if(p.cf) add(cfSay("par","« J'ai retrouvé ton premier maillot. Il me sert de coussin, les sièges sont froids. »"));
  if(p.cf) add((p.used||{}).cfCarnet?`<p class="cf-nar">Au deuxième rang, un siège est resté vide. Quelqu'un y a posé un vieil imperméable, plié avec soin. Personne ne l'a déplacé.</p>`
    :cfSay("vasseur","Il n'applaudit pas. Il a sorti un carnet, et il cherche une page blanche."));
  if(typeof poteTribune==="function") add(poteTribune());
  const k = p.vie?.kids||0, moi = clubColors(A.us).a;
  if(k) add(`<p class="cf-nar">${k>1?"Tes enfants portent ton maillot, avec ton nom dans le dos. Il leur descend jusqu'aux genoux.":"Ton enfant porte ton maillot, avec ton nom dans le dos. Il lui descend jusqu'aux genoux."}${p.vie?.couple?" À côté, quelqu'un te cherche des yeux depuis l'échauffement.":""}</p>`);
  else if(p.vie?.couple) add(`<p class="cf-nar">Au premier rang, quelqu'un agite la main depuis l'échauffement. Cette fois, tu l'as vu.</p>`);
  const all = p.crew?[...p.crew.list,...p.crew.gone].filter(x=>x.n!==A.face.n&&x.n!==A.next.n&&x.aff>=5).sort((a,b)=>b.aff-a.aff):[];
  for(const x of all.slice(0,2)) add(adSay(x.n,CREW_ROLES[x.role]?.n||"Coéquipier",
    x.mem.seances==="oui"?"« Vingt minutes par jour. Tu vois, ça a servi. »":x.mem.crampons?"« Tu portes les miens, j'espère ? »":x.mem.aide==="oui"?"« J'ai fait six cents kilomètres. Tu m'avais bien fait trois assiettes de pâtes. »"
    :x.mem.repas==="oui"?"« Ce soir, c'est toi qui payes le dîner. »":x.role==="pote"?"« Je t'avais dit de t'arrêter avant moi. Pour une fois que tu m'écoutes. »":"« J'aurais voulu être sur la pelouse. Mon dos n'était pas d'accord. »",moi));
  if(p.rival&&p.rival.name!==A.face.n) add(adSay(p.rival.name,"Ton rival","« Je suis venu vérifier que tu arrêtais vraiment. »","#3b3f6b"));
  if(p.protege&&p.protege.name!==A.next.n) add(adSay(p.protege.name,"Ton protégé","« Je ne serais pas là. C'est tout ce que je voulais dire. »",moi));
  if(!out.length) add(`<p class="cf-nar">Tu ne reconnais personne. Et puis si : le vieux monsieur du portillon, celui qui te disait bonjour tous les matins. On lui a donné une place assise.</p>`);
  return out.join("");
}

/* ============ Les étapes ============ */
const adFace = ()=>esc(p.adieu.face.n), adNext = ()=>esc(p.adieu.next.n);
const adSkill = (b)=>clamp(b+(p.lvl-68)*.007,.25,.88);
const ADIEU_STEPS = [
  /* l'invitation */
  {img:"img/pelouse-ciel.webp",alt:"Un stade vide, sous un grand ciel",txt:()=>({
      annonce:`Tu l'avais annoncé. Depuis des mois, chaque stade se lève quand tu sors. Il en reste un. ${LeC(esc(p.adieu.us))} t'offre un dernier match, contre les anciens : tous ceux avec qui tu as partagé un vestiaire, ou un tacle.`,
      choix:`Tu l'as dit au président un mardi, dans son bureau. Il a regardé par la fenêtre un long moment. « Vous n'allez quand même pas partir par la porte de service. » Il veut un match. Ton club, contre les anciens : tous ceux avec qui tu as partagé un vestiaire, ou un tacle.`,
      corps:`Le médecin a accroché les clichés au mur lumineux. Il n'a pas eu besoin de les commenter. « Un match, a-t-il dit. Un seul. Et vous ne taclez pas. » Le club l'a organisé en trois jours. Toi et les tiens, contre les anciens.`,
      fidele:`« On ne prolonge pas un contrat à ton âge », a dit le président. Puis il a retiré ses lunettes. « Mais on peut dire merci. » Un seul club, toute une vie. Il te devait bien un dernier match, contre les anciens.`,
      oubli:`Le téléphone ne sonne plus. Le soir, tu le poses face contre la table, pour ne pas le voir se taire. Et puis un jeudi, un numéro que tu connais encore par cœur : ${leC(esc(p.adieu.us))}, là où tout a commencé. « On n'a pas de contrat à t'offrir. Mais on a un stade, et il te doit un dernier match. »`
    })[p.adieu.why],
    ch:[{t:"Jouer un dernier match",primary:true,go:()=>""},
        {t:"Partir sans dire au revoir",go:()=>{ p.adieu.quit = true; return ""; }}]},
  /* le vestiaire */
  {img:"img/vestiaire-pros.webp",alt:"Le vestiaire avant le match",txt:()=>`Ton maillot est pendu à sa place. Quelqu'un en a repassé le col. ${p.adieu.next.k==="conc"||p.adieu.next.k==="releve"?`${adNext()} s'est assis sur le banc des remplaçants. Il l'a demandé lui-même. « Ce soir, c'est ton poste. Je le reprends demain. »`:`Dans un coin, ${adNext()} n'ose pas parler. C'est lui qui entrera à ta place, tout à l'heure.`} L'arbitre frappe à la porte. Trois minutes.`,
    ch:[{t:"Prendre la parole",go:()=>{ p.adieu.mem.rite = "parole"; return "Tu avais préparé deux pages. Tu les plies en quatre. « J'ai eu peur avant chaque match. Tous. Ce soir aussi. Ne le dites à personne. » Il y a un silence, puis quelqu'un tape dans ses mains, puis tout le monde."; }},
        {t:"Lacer tes crampons, comme toujours",go:()=>{ p.adieu.mem.rite = "lacets"; return "Le gauche d'abord. Toujours le gauche d'abord. Le vestiaire s'est tu, on n'entend que les lacets. Tu fais un double nœud. Tu n'as jamais fait de double nœud."; }},
        {t:"Passer le brassard au plus jeune",go:()=>{ p.adieu.mem.rite = "brassard"; return `On te l'avait gardé. Tu le passes au bras ${deN(adNext())}. Il est trop grand, il glisse. « On s'y fait », tu lui dis. « Enfin, non. Mais on fait semblant. »`; }}]},
  /* la tribune */
  {img:"img/tunnel.webp",alt:"Le tunnel qui mène à la pelouse",txt:()=>`Le bruit arrive avant la lumière. ${p.adieu.crowd.toLocaleString("fr-FR")} personnes. Tu en cherches quelques-unes des yeux.`,after:()=>adieuGens(),
    ch:[{t:"Entrer sur la pelouse",primary:true,go:()=>""}]},
  /* premier ballon */
  {match:"12'",txt:()=>({
      ATT:"Douzième minute. Un ballon revient vers toi à l'entrée de la surface. Tes jambes ont compris avant ta tête.",
      MIL:"Douzième minute. Le ballon traîne dans le rond central et personne ne te presse. Ils te laissent la place, par politesse. C'est une erreur.",
      DEF:"Douzième minute. Un ancien attaquant s'échappe sur ton côté. Il a perdu deux secondes au cent mètres. Toi aussi.",
      GB:"Douzième minute. Un centre monte très haut dans les projecteurs. Quatre anciens arrivent dessous, en soufflant."})[p.pos],
    ch:[{t:()=>({ATT:"Frapper, sans contrôle",MIL:"Tenter ta chance de loin",DEF:"Tacler. Un dernier vrai tacle",GB:"Sortir, les deux poings devant"})[p.pos],duel:()=>({ATT:"frappe",MIL:"frappe",DEF:"tacle",GB:"aerien"})[p.pos],p:()=>adSkill(.5),
          go:ok=>{ const back = p.pos==="DEF"||adGk(); if(ok&&!back) adGoal(0,`12' But ${deN(esc(p.name))} !`); if(!ok&&back) adGoal(1,"12' But des anciens."); 
            return ({ATT:ok?"Pleine lucarne. Tu restes une seconde les bras ballants, comme si c'était quelqu'un d'autre. Puis tout le stade te rappelle que non.":"Au-dessus. Largement. Un supporter du dernier rang renvoie le ballon, avec un mot dessus : « Encore. »",
              MIL:ok?"Vingt-cinq mètres, le long de l'herbe, poteau rentrant. Le gardien des anciens t'applaudit avec ses gros gants.":"Le ballon s'envole vers la buvette. Toute la tribune fait « oooh », très sérieusement, comme si c'était passé près.",
              DEF:ok?"Le ballon d'abord. Propre, net, dans un bruit d'herbe. Le stade se lève pour un tacle. Pour un tacle ! Tu as toujours rêvé de ça.":"Tu arrives en retard d'une saison ou deux. Il marque, revient vers toi et t'aide à te relever. « Moi aussi, je me lève la nuit pour le dos. »",
              GB:ok?"Tu passes au-dessus de tout le monde et le ballon part à trente mètres. En retombant, tu entends ton dos te demander des explications.":"Tu touches surtout le vent. Le ballon tombe sur une tête chauve, et de là, au fond. Il s'excuse. Vraiment, il s'excuse."})[p.pos]; }},
        {t:()=>({ATT:"Remiser pour un plus jeune",MIL:"Ouvrir de quarante mètres",DEF:"L'accompagner, et attendre",GB:"Rester sur ta ligne"})[p.pos],p:()=>adSkill(.68),
          go:ok=>{ const back = p.pos==="DEF"||adGk(); if(ok&&!back) adGoal(0,`12' But, sur une passe ${deN(esc(p.name))} !`); if(!ok&&back) adGoal(1,"12' But des anciens.");
            return ({ATT:ok?"Une talonnade. Il n'a plus qu'à pousser le ballon. Il court vers toi, pas vers la tribune.":"Ta remise était parfaite. Il n'y avait personne. Il y a quelques années, il y avait toujours quelqu'un.",
              MIL:ok?"Le ballon met longtemps à redescendre. Il tombe exactement où tu l'avais vu tomber. But. Tu n'as pas bougé du rond central.":"Un mètre trop long. Tu mets ça sur le compte du vent. Il n'y a pas de vent.",
              DEF:ok?"Tu recules, tu attends, tu lis ses épaules. Il finit par te donner le ballon, presque. L'expérience, c'est ça : laisser l'autre se tromper.":"Il ne se passe rien, puis tout se passe. Il marque du bout du pied. En revenant, il te demande des nouvelles de la famille.",
              GB:ok?"La tête part au premier poteau. Tu y étais déjà. Tu n'as jamais été le plus rapide : tu partais avant.":"La tête part au premier poteau. Tu l'as vue partir. Tu l'as très bien vue."})[p.pos]; }}]},
  /* le face-à-face */
  {match:"61'",txt:()=>{
      const F = p.adieu.face, who = {sacha:"Même poste, même âge, même centre. Et ce sourire en coin, comme à seize ans, avant chaque duel.",conc:"Une saison entière, vous vous êtes disputé la même place. Ce soir, il y en a deux, et vous êtes quand même face à face.",
        rival:"Toute une carrière à lire vos deux noms dans la même phrase.",mate:"Vous avez partagé un vestiaire. Il connaît toutes tes feintes, et tu connais toutes ses excuses."}[F.k];
      return `Soixante et unième minute. En face de toi, ${adFace()}. ${who} ${adGk()?"Le ballon est dans ses pieds, et il n'y a plus personne entre vous.":"Le ballon est dans tes pieds. Le stade s'est tu."}`; },
    ch:[{t:()=>adGk()?"Ne pas bouger, jusqu'au bout":"Tenter le petit pont",duel:()=>adGk()?null:"dribble",p:()=>adSkill(.52),
          go:ok=>{ p.adieu.mem.face = ok?"gagne":"perdu"; if(adGk()&&!ok) adGoal(1,`61' But ${deN(adFace())}.`);
            return adGk()?(ok?`Une feinte. Deux feintes. Tu ne bouges pas. Le ballon finit dans tes gants, et ${adFace()} lève les bras au ciel : « Tu ne plonges donc jamais ? »`:`Tu as attendu. ${adFace()} aussi. C'est toi qui as craqué le premier. En passant, une main dans tes cheveux : « Enfin. Il m'aura fallu tout ce temps. »`)
              :(ok?`Entre les jambes. Le stade explose comme pour un but. ${adFace()} s'est arrêté au milieu du terrain, les mains sur les hanches, et rit.`:`Les jambes se referment. ${adFace()} garde le ballon, te regarde, et te le rend. « Allez. Essaie encore. » Tu essaies encore. Raté encore.`); }},
        {t:"T'arrêter, et lui ouvrir les bras",p:()=>1,go:()=>{ p.adieu.mem.face = "bras"; return `Le jeu continue autour de vous. L'arbitre a vu, il laisse faire. ${adFace()} te dit quelque chose à l'oreille, et personne ne saura jamais quoi. Les caméras ont essayé de lire sur ses lèvres pendant des jours.`; }},
        {t:"Échanger vos maillots, en plein match",p:()=>1,go:()=>{ p.adieu.mem.face = "maillot"; return `L'arbitre cherche dans sa poche, puis renonce. Pendant dix minutes, ${adFace()} joue avec ton nom dans le dos, contre toi. À chaque ballon, le stade ne sait plus qui applaudir. Alors il applaudit.`; }}]},
  /* le dernier ballon */
  {match:"88'",enter:()=>{ // l'égalité se raconte : chaque but qui manque a sa ligne sous le score
      const s = p.adieu.s, n = Math.max(...s,1); let min = 70;
      while(s[0]<n) adGoal(0,`${min += 4}' But de ton équipe.`);
      while(s[1]<n) adGoal(1,`${min += 4}' But des anciens.`);
    },
    txt:()=>{
      const e = p.cf?.mem?.essai, echo = !p.cf?"":e==="but"?" Seize ans, un dimanche de pluie, le même point blanc. Ce jour-là, le filet avait tremblé.":e==="rate"?" Seize ans, un dimanche de pluie, le même point blanc. Ce jour-là, tu l'avais raté. Tu n'as jamais cessé de le retirer, dans ta tête.":e==="laisse"?" Seize ans, un dimanche de pluie, le même point blanc. Ce jour-là, tu avais laissé le ballon à un autre.":"";
      return adGk()?`88e minute, ${p.adieu.s.join("-")}. Penalty pour les anciens. Personne ne sait vraiment pourquoi. L'arbitre non plus : il hausse les épaules. ${adFace()} pose le ballon. Tout le stade dit ton nom.${echo}`
        :`88e minute, ${p.adieu.s.join("-")}. Penalty. Personne ne sait vraiment pourquoi. L'arbitre non plus : il hausse les épaules. Il te tend le ballon lui-même. Tout le stade dit ton nom.${echo}`; },
    ch:[{t:()=>adGk()?"Rester dans tes buts. Encore un":"Le tirer. Le dernier",mini:()=>adGk()?"save":"shoot",p:()=>adGk()?.42:.76,
          go:ok=>{ p.adieu.ok = ok?"oui":"non"; if(ok!==adGk()) adGoal(adGk()?1:0,adGk()?"88' But des anciens.":`88' But ${deN(esc(p.name))} !`);
            return adGk()?(ok?"Du bout des gants. Le ballon tape le poteau et revient dans tes bras, comme un chien qui rentre à la maison. Tu restes couché dessus. Tu n'as pas envie de te relever tout de suite.":"Il passe sous ton ventre, tout doucement. Tu éclates de rire, la joue dans l'herbe. Tout le stade se lève. On n'a jamais autant applaudi un gardien pour un but encaissé.")
              :(ok?"Tu ne regardes pas le gardien. Tu ne regardes pas le ballon non plus. Tu écoutes. Le bruit du filet, tu voulais l'entendre une dernière fois. Voilà.":"Le poteau. Le bruit résonne dans tout le stade. Une seconde de silence, puis soixante rangées de gens debout. On t'a déjà applaudi pour des buts. Jamais pour ça."); }},
        {t:()=>`Le laisser à ${adNext()}`,p:()=>.7,
          go:ok=>{ p.adieu.ok = "donne"; if(ok!==adGk()) adGoal(adGk()?1:0,adGk()?"88' But des anciens.":`88' But ${deN(adNext())} !`);
            return adGk()?(ok?`Tu lui lances tes gants. Il les enfile, ils sont encore chauds. Il plonge du bon côté. Quand il se relève, il ne sait pas quoi faire de sa joie, alors il court vers toi.`:`Tu lui lances tes gants. Il plonge du mauvais côté. Tu lui tends la main. « Le premier que j'ai pris, c'était pire. » C'est faux. Ça lui fait du bien.`)
              :(ok?`Il te regarde comme si tu lui tendais les clés de ta maison. Il marque. Il ne fête rien, il ramasse le ballon au fond du filet et il te le rapporte.`:`Il te regarde comme si tu lui tendais les clés de ta maison. Il tire. Le gardien l'arrête. Il se cache le visage. Tu vas le chercher et tu lui dis à l'oreille ce qu'on t'avait dit, à toi, la première fois.`); }}]},
  /* la sortie du terrain */
  {match:"90'",walk:true,txt:()=>`Le panneau s'allume au bord du terrain. En rouge, ton numéro, pour la dernière fois. En vert, celui ${deN(adNext())}. Les deux équipes se sont placées toutes seules, sur deux rangs, jusqu'à la ligne de touche.`,
    ch:[{t:"Marcher, le plus lentement possible",go:()=>{ p.adieu.mem.sortie = "marche"; return "Tu comptes tes pas. Tu serres chaque main. Tu t'arrêtes pour un lacet qui n'est pas défait. L'arbitre a rangé sa montre. "+adSwap(); }},
        {t:"Courir, comme la première fois",go:()=>{ p.adieu.mem.sortie = "court"; return "Tu ne sais pas sortir autrement. Tu passes entre les deux rangs à toute vitesse et les mains claquent dans la tienne, l'une après l'autre. "+adSwap(); }},
        {t:"T'asseoir une minute dans le rond central",go:()=>{ p.adieu.mem.sortie = "assis"; return "Tu t'assois. Tout le monde attend. Alors, un par un, les vingt et un autres s'assoient aussi. Le stade entier se tait et, pendant une minute, on entend le vent. Puis tu te lèves. "+adSwap(); }}]},
  /* le stade vide */
  {img:"img/tribunes.webp",alt:"Les tribunes, le soir",txt:()=>`Deux heures plus tard. Les projecteurs s'éteignent rangée par rangée. Tu es assis au bord de la pelouse, en chaussettes, les crampons à côté de toi. Il te reste le maillot du match, encore humide.`,
    ch:[{t:()=>p.cf?adT("Le donner à {par}"):p.vie?.kids?"Le garder pour ton enfant":"L'offrir au monsieur du portillon",
          go:()=>{ p.adieu.mem.maillot = "proche"; return p.cf?adT("{Pr} le prend à deux mains, ne dit rien, et le plie comme on plie quelque chose de fragile. Puis {pr} demande : « Tu as mangé, au moins ? »"):p.vie?.kids?"Ce soir-là, un enfant s'endort dans un maillot trois fois trop grand. Il sent l'herbe et la sueur. On ne le lavera pas.":"Trente ans qu'il t'ouvre la porte. Il le tient devant lui, à bout de bras. « Il ne m'ira jamais », dit-il. Il pleure un peu. Toi aussi."; }},
        {t:()=>`Le laisser dans le casier ${deN(adNext())}`,go:()=>{ p.adieu.mem.maillot = "suite"; return "Sans un mot dessus. Le lendemain matin, il le trouvera en arrivant le premier. Il saura."; }},
        {t:"Le poser dans le rond central, et partir",go:()=>{ p.adieu.mem.maillot = "pelouse"; return "Le jardinier le ramasse à l'aube. Il ne l'a jamais rendu. Des années plus tard, quand on lui demande, il répond qu'il ne voit pas de quoi on parle."; }}]}
];
function adGoal(side,line){ p.adieu.s[side]++; p.adieu.log.push(`${side?"🔴":"⚽"} ${line}`); }
function adSwap(){
  const N = p.adieu.next, n = adNext();
  return N.k==="releve"?(N.aff>=12?`Sur la ligne, ${n} t'attend. Il a les yeux rouges. « Je vais faire attention à la place », dit-il. « Ne fais pas attention, tu réponds. Joue. »`:`Sur la ligne, ${n} t'attend. Vos mains se touchent à peine. Il entre en courant, sans se retourner. Tu aurais fait pareil.`)
    :N.k==="conc"?(N.aff>=12?`Sur la ligne, ${n} t'attend. « Je t'ai couru après tout ce temps, et tu me la donnes ? » Il te serre si fort que l'arbitre s'impatiente.`:`Sur la ligne, ${n} t'attend. Il te tend la main, le premier. C'est la première fois.`)
    :`Sur la ligne, ${n} saute sur place, blanc comme un linge. Tu lui tapes dans la main. « C'est à toi, maintenant. »`;
}

/* ============ L'écran ============ */
const adLabel = c=>typeof c.t==="function"?c.t():c.t;
function adScore(S){
  const A = p.adieu;
  return `<div class="broadcast" aria-label="Score : ${esc(A.us)} ${A.s[0]}, ${ADIEU_OPP} ${A.s[1]}"><div class="bc-team">${crest(A.us,30)}<span>${esc(A.us)}</span></div><div class="bc-score"><b>${A.s[0]}</b><i>–</i><b>${A.s[1]}</b><span class="bc-clock">${S.match}</span></div><div class="bc-team r"><span>${ADIEU_OPP}</span>${crest(ADIEU_OPP,30)}</div></div>`;
}
// la haie d'honneur : deux rangs de joueurs, et toi qui avances vers la ligne de touche
function adHaie(){
  const k = clubColors(p.adieu.us), o = clubColors(ADIEU_OPP), dot = (x,y,c,d)=>`<circle class="ad-dot" style="--d:${d}s" cx="${x}" cy="${y}" r="5.5" fill="${c.a}" stroke="${c.b}" stroke-width="2"/>`;
  let s = "";
  for(let i=0;i<10;i++) s += dot(58+i*24,42,k,(i*.12).toFixed(2))+dot(58+i*24,78,o,(i*.12+.06).toFixed(2));
  const f = Array.from({length:26},(_,i)=>`<i style="left:${(i*37)%100}%;top:${(i*23)%80}%;--d:${((i*7)%19/6).toFixed(2)}s"></i>`).join("");
  return `<div class="ad-haie" role="img" aria-label="Deux rangs de joueurs t'applaudissent jusqu'à la ligne de touche"><div class="ad-stand" aria-hidden="true">${f}</div>
    <svg viewBox="0 0 320 120" aria-hidden="true"><rect width="320" height="120" fill="#1f7a45"/><path d="M0 0h40v120H0zM80 0h40v120H80zM160 0h40v120h-40zM240 0h40v120h-40z" fill="#fff" opacity=".05"/><path d="M302 0v120" stroke="#fff" stroke-width="2.5" opacity=".85"/><circle cx="18" cy="60" r="30" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>${s}
    <g class="ad-me"><circle cx="0" cy="60" r="8.5" fill="${k.a}" stroke="#f7c548" stroke-width="3"/></g></svg></div>`;
}
function adieuScreen(){
  if(!p.adieu) adieuStart();
  const A = p.adieu, S = ADIEU_STEPS[A.i]; save();
  if(!S) return adieuEnd();
  ambient(!!S.match);
  const h = A.i===0?`<h1 class="ad-title">Ton dernier match</h1>`:"";
  centreRender(`${A.res?`<div class="cf-res">${A.res}</div>`:""}${S.img?cfImg(S.img,S.alt):""}${h}${S.match?`<div class="card ad-match">${adScore(S)}${S.walk?adHaie():""}${A.log.length?`<ul class="mlog">${A.log.map((l,i)=>mlogLi(l,i,null)).join("")}</ul>`:""}</div>`:""}
    <p class="cf-nar">${S.txt()}</p>${S.after?S.after():""}
    <div class="decide">${S.ch.map((c,i)=>{ const mg = (c.mini&&minisOn("pen"))||(c.duel&&c.duel()&&minisOn("duel"));
      return `<button class="btn${c.primary?" primary":""}" onclick="adieuChoose(${i})">${c.primary?adLabel(c):`${choiceLead(adLabel(c),i)}<span class="cf-bt">${adLabel(c)}${mg?' <span class="chip">🎮 À jouer</span>':""}</span>`}</button>`; }).join("")}</div>`,"Ton dernier match");
}
function adieuChoose(i){
  const A = p.adieu, S = ADIEU_STEPS[A.i], c = S&&S.ch[i]; if(!c) return;
  const at = A.i, end = ok=>{ if(p.adieu===A&&A.i===at) adieuNext(c,ok); };
  const sim = ()=>c.p?chance(c.p()):true, kind = c.duel?c.duel():null;
  if(c.mini) return playMini(c.mini(),"Le dernier ballon",{name:ADIEU_OPP}).then(ok=>end(ok==null?sim():ok));
  if(kind) return playDuel(kind).then(ok=>end(ok==null?sim():ok));
  end(sim());
}
function adieuNext(c,ok){
  const A = p.adieu, r = c.go(ok);
  if(!ui.quick&&ADIEU_STEPS[A.i].match) sfx(ok?"goal":"whistle");
  if(A.quit){ A.done = true; ui.toast = `<div>Tu vides ton casier un matin, très tôt. Le gardien du stade te tient la porte. « À demain », dit-il, par habitude.</div>`; save(); return route(); }
  A.res = r; A.i++;
  const N = ADIEU_STEPS[A.i]; if(N&&N.enter) N.enter();
  adieuScreen();
}
const adLast = ()=>{ const A = p.adieu; return A.ok==="donne"?`laisse le dernier ballon à ${A.next.n}`:adGk()?(A.ok==="oui"?"arrête le dernier penalty de sa carrière":"encaisse le dernier but de sa carrière, en riant"):(A.ok==="oui"?"marque le dernier penalty de sa carrière":"rate le dernier penalty de sa carrière, sous les applaudissements"); };
function adieuEnd(){
  const A = p.adieu; if(A.done) return route();
  A.done = true; ambient(false);
  p.moments.push(`${p.year} · Match d'adieu : ${adLast()}`);
  ui.toast = `<div>${A.res}</div>`;
  save(); route();
}
// dans le film de carrière
function adieuFilmFrame(){
  const A = p.adieu; if(!A||!A.done||A.quit||!A.ok) return null;
  return filmFrame("Le dernier ballon",A.ok==="donne"?`Tu l'as laissé à ${esc(A.next.n)}.`:adGk()?(A.ok==="oui"?"Arrêté, du bout des gants.":"Il est passé sous ton ventre. Tu riais."):(A.ok==="oui"?"Au fond. Tu as écouté le filet.":"Sur le poteau. Tout le stade était debout."),
    `<p class="cf-ft">${({marche:"Puis tu es sorti, le plus lentement possible.",court:"Puis tu es sorti en courant, comme la première fois.",assis:"Puis vingt-deux joueurs se sont assis dans l'herbe, avec toi."})[A.mem.sortie]||""}</p>`);
}
