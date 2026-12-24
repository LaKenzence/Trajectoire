// Trajectoire · La liste de la sélection : les années de tournoi, le sélectionneur lit vingt-trois noms, et le tien y est, ou pas.
// Le sélectionneur a un nom et un caractère qui pèse sur ses choix ; il change tous les quatre ans.
// État : p.natc = {n, kind, since}, p.liste = {tourn, y, in, other (qui a pris ta place), reserve, first, seen, lieu}

const NATC_KINDS = {
  fidele:{n:"le fidèle",d:"Il appelle ceux qu'il connaît."},
  jeune:{n:"le découvreur",d:"Il aime les joueurs que personne n'attend."},
  forme:{n:"le comptable",d:"Il ne regarde que la saison qui vient de finir."},
  grands:{n:"le mondain",d:"Il ne se déplace que dans les grands stades."}
};
// il part après chaque Championnat du Monde
function natCoach(){
  const c = p.natc, cycle = Math.floor((p.year+1)/4);
  if(c&&c.cycle===cycle) return c;
  const kinds = Object.keys(NATC_KINDS).filter(k=>k!==c?.kind);
  let n; do n = pick(FIRST)+" "+pick(LAST); while(n===p.name||n===c?.n);
  return p.natc = {n,kind:pick(kinds),since:p.year,cycle};
}
// ce que son caractère change pour toi, en points de niveau
function natBias(rating){
  if(p.daily||p.friend||p.story) return 0;
  const k = natCoach().kind, s = p.club.str;
  return (k==="fidele"?(p.caps>=15?2:p.caps?0:-2):k==="jeune"?(p.age<=23?2:p.age>=31?-3:0):k==="forme"?(rating>=7.2?2:rating<6.6?-2:0):s>=80?2:s<66?-2:0)-(divOf(p.club.name)===2?3:0);
}
const listeOn = ()=>!!p&&!p.daily&&!p.friend&&!p.story;
// au bilan d'une année de tournoi : la liste tombe si ton nom pouvait y être
function listeDraw(called,tourn,yEnd,apps,first){
  p.liste = null;
  if(!listeOn()||!tourn) return null;
  const nat = COUNTRIES[p.country].nat;
  if(!called&&!(p.age>=18&&p.lvl>=nat-11&&apps>=8)) return null;
  let other; do other = pick(FIRST)+" "+pick(LAST); while(other===p.name||other===p.rival?.name||other===p.natc?.n);
  return p.liste = {tourn,y:yEnd,in:called,other,reserve:!called&&chance(.35),first:!!first,seen:false,lieu:null};
}
// les vingt-trois, dans l'ordre où il les lit : par poste, puis par nom de famille
const LISTE_N = {GB:3,DEF:8,MIL:7,ATT:5};
function listeNoms(D){
  const taken = new Set([p.name,D.other,p.natc?.n]), me = p.pos, riv = p.rival&&p.rival.country===p.country&&!p.rival.retired&&p.rival.lvl>=COUNTRIES[p.country].nat-6?p.rival.name:null;
  if(riv) taken.add(riv);
  let h = hashStr("liste"+p.country+D.y+p.name);
  const next = ()=>{ let n; do { h = Math.imul(h^(h>>>13),1540483477)>>>0; n = FIRST[h%FIRST.length]+" "+LAST[(h>>>9)%LAST.length]; } while(taken.has(n)); taken.add(n); return n; };
  return Object.entries(LISTE_N).map(([k,n])=>{
    const l = k===me?[D.in?p.name:D.other]:[]; if(k===me&&riv) l.push(riv);
    while(l.length<n) l.push(next());
    const last = s=>s.split(" ").slice(1).join(" ")||s;
    return {k,l:l.sort((a,b)=>last(a).localeCompare(last(b)))};
  });
}
function listeHtml(D){
  let i = 0;
  return `<div class="card liste"><div class="liste-g">${listeNoms(D).map(g=>`<div class="l-${g.k}"><h3>${POS[g.k].n}s</h3><ul>${g.l.map(n=>`<li style="--d:${(.5+i++*.42).toFixed(2)}s"${n===p.name?' class="me"':n===p.rival?.name?' class="rv"':""}>${esc(n)}</li>`).join("")}</ul></div>`).join("")}</div>
    <button class="btn ghost" onclick="this.closest('.cf').classList.add('vite');this.remove()">⏩ Lire toute la liste</button></div>`;
}
const lsT = D=>esc(tLe(D.tourn)), lsC = ()=>esc(natCoach().n);
SUITES.liste = {title:"La liste",
  steps:[
    {img:"img/selection.webp",alt:"Un maillot de sélection",
      txt:D=>`Vingt heures. ${lsC()} va lire vingt-trois noms pour ${lsT(D)}. À ton poste, il y a ${LISTE_N[p.pos]} places, et tu connais le nom de tous ceux qui les veulent. ${({
        fidele:"On l'appelle le fidèle : il emmène toujours les mêmes, et il leur envoie une carte à Noël.",jeune:"On l'appelle le découvreur : il y a deux ans, il a emmené un inconnu de deuxième division. L'inconnu a marqué en demi-finale.",
        forme:"On l'appelle le comptable : il ne connaît pas les noms, seulement les chiffres de la saison.",grands:"On l'appelle le mondain : on ne l'a jamais vu dans un stade de moins de quarante mille places."})[natCoach().kind]}${divOf(p.club.name)===2?" Toi, tu joues en deuxième division.":""} Où veux-tu être quand il parlera ?`,
      ch:[{t:"À la maison, avec les tiens",go:D=>{ D.lieu = "maison"; return p.vie?.couple||p.vie?.kids?"Le son est trop fort et personne n'ose le baisser. Quelqu'un a préparé trop à manger, pour s'occuper les mains.":"Ils sont tous venus. Le voisin aussi, avec sa chaise. Personne ne s'assoit au fond du canapé."; }},
          {t:"Au vestiaire, avec les autres",go:D=>{ D.lieu = "vestiaire"; return "Quinze joueurs autour d'un seul téléphone, posé debout contre une chaussure. Celui qui respire trop fort se fait pincer."; }},
          {t:"Seul, sur un terrain, sans téléphone",go:D=>{ D.lieu = "terrain"; return "Tu tapes le ballon contre le mur, toujours au même endroit. À vingt heures dix, une fenêtre s'ouvre dans l'immeuble d'en face, et on te lit les noms à travers la rue."; }}]},
    {cls:"tard",head:false,txt:()=>`« Mesdames et messieurs, bonsoir. » ${lsC()} met ses lunettes. Il ne sourit pas. Il ne sourit jamais avant la fin.`,after:D=>listeHtml(D),
      ch:[{t:"Continuer →",primary:true}]},
    {when:D=>D.in,txt:D=>({
        maison:"Ton nom. Il l'a dit vite, entre deux autres, comme si c'était normal. Dans le salon, il y a eu une seconde sans aucun bruit. Puis le voisin a fait tomber sa chaise.",
        vestiaire:"Ton nom. Tu n'as pas entendu la suite, parce que quinze joueurs t'étaient tombés dessus. Le téléphone est en morceaux. Son propriétaire crie plus fort que tout le monde, et c'est de joie.",
        terrain:"La fenêtre s'est tue un instant. Puis quelqu'un a crié ton nom, et une autre fenêtre l'a répété, puis une autre. Toute la façade s'est allumée."})[D.lieu]+(D.first?` ${cap1(esc(tLe(D.tourn)))}. Tu te le répètes tout bas, pour voir ce que ça fait.`:""),
      ch:[{t:"Appeler la première personne qui a cru en toi",fx:{moral:7},get why(){ return p.cf&&(p.used||{}).cfCarnet?"Ça sonne longtemps, dans une maison vide. Tu le savais. Tu laisses quand même un message.":"« J'ai entendu. » Un silence. « J'avais préparé quelque chose à dire si c'était non. Je n'avais rien prévu pour le oui. »"; }},
          {t:"Appeler celui qui n'y est pas",fx:{rep:3,moral:3},why:"Un ancien coéquipier de la sélection. Il décroche à la première sonnerie. « Tu es le premier. » Vous parlez de tout, sauf de ça. En raccrochant, il dit : « Ramène quelque chose. »"},
          {t:"Aller courir, tout de suite",fx:{form:6,moral:2},why:"Tu cours jusqu'à la sortie de la ville, puis tu te rends compte que tu es en chaussettes de ville. Tu rentres en marchant, et des voitures klaxonnent."}]},
    {when:D=>!D.in,txt:D=>({
        maison:`Il est passé directement au nom d'après : ${esc(D.other)}. Personne ne bouge. Quelqu'un éteint la télévision, quelqu'un d'autre dit qu'il va refroidir, le plat. Le voisin replie sa chaise le plus doucement possible.`,
        vestiaire:`À ton poste, il a lu ${esc(D.other)}, puis il a tourné la page. Quinze joueurs regardent leurs chaussures. Une main se pose sur ton épaule, puis une autre. Il y en a trop, à la fin, et tu ris un peu.`,
        terrain:`La fenêtre lit tous les noms. ${esc(D.other)} est à ta place. Puis elle se referme, sans claquer. Tu ramasses le ballon. Il t'a semblé plus lourd qu'en arrivant.`})[D.lieu]+(p.rival&&p.rival.country===p.country&&!p.rival.retired&&p.rival.lvl>=COUNTRIES[p.country].nat-6?` ${esc(p.rival.name)}, lui, y est.`:""),
      ch:[{t:()=>`Appeler ${lsC()}`,p:()=>clamp(.4+p.rep/300,.3,.7),good:{moral:2,txt:"Il décroche lui-même. « J'attendais ton appel. Tu étais le vingt-quatrième. » Il laisse passer un temps. « Ne pars pas trop loin en vacances. »"},bad:{moral:-3,rep:-1,txt:"Une voix enregistrée te propose de laisser un message. Tu parles pendant une minute, puis tu l'effaces. Tu crois que tu l'as effacé."},go:(D,ok)=>{ if(ok&&!D.reserve) D.reserve = chance(.35); return null; }},
          {t:D=>`Féliciter ${esc(D.other)}`,fx:{rep:3,moral:-1},why:"« Je pensais que ce serait toi », répond-il. Tu regardes la phrase longtemps. Tu écris : « La prochaine fois. » Tu ne sais pas si tu parles de lui ou de toi."},
          {t:"Partir quelque part où il n'y a pas de télévision",fx:{form:7,moral:-1},why:"Une maison de pêcheurs, au bout d'une route. Le propriétaire te demande ton métier. Tu dis : « Je suis en vacances. »"}]},
    {when:D=>!D.in&&D.reserve,img:"img/hopital-nuit.webp",alt:"Un couloir d'hôpital, la nuit",
      txt:D=>`Neuf jours plus tard. Six heures du matin, un numéro masqué. C'est ${lsC()}. ${esc(D.other)} s'est blessé hier, à la fin de la dernière séance. L'avion part à midi. « Il a demandé à ce que ce soit toi. »`,
      ch:[{t:"« J'arrive. »",go:D=>{ D.appel = true; return "Tu n'as pas de valise prête, alors tu prends un sac de courses. À l'aéroport, on te donne un survêtement avec les initiales de l'autre. Tu le gardes tout le tournoi."; }},
          {t:"« Prenez quelqu'un d'autre. »",fx:{form:4,rep:-3,moral:-2},why:"Il ne dit rien pendant quelques secondes. « D'accord. » Tu entends son stylo rayer un nom. Tu te recouches. Tu ne dors pas."}]}
  ],
  end:D=>{
    if(D.appel){
      p.tourney = newTourney(D.tourn,D.y); p.tourney.role = "remplaçant";
      if(p.caps===0) p.moments.push(`${p.year+1} · Première sélection avec ${pays(p.country)}`);
      p.moments.push(`${D.y} · Appelé à la dernière minute pour ${tLe(D.tourn)}`);
    } else if(!D.in) p.moments.push(`${D.y} · Absent de la liste pour ${tLe(D.tourn)}`);
    if(p.last) p.last.intl = `${D.tourn} ${D.y} : ${D.in||D.appel?"convoqué ✈️ (à jouer cet été)":"pas dans la liste"}`;
  },
  next:()=>seasonNext()
};
