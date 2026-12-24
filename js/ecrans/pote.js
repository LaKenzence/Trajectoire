// Trajectoire · Deux carrières qui se croisent : la vraie carrière d'un pote entre dans la tienne, en rival ou en coéquipier.
// Elle voyage tout entière dans un lien (?pote=CODE), sans passer par un serveur : saison par saison, le club, le niveau, les
// buts, les passes, les matchs et les titres. Dans ton histoire, ton pote a toujours ton âge et revit la saison qu'il a jouée
// à cet âge-là. Un titre qu'il avait gagné et que tu gagnes à sa place est un titre que tu lui prends.
// État : p.pote = {id, name, country, pos, face, fin, age0, caps, s:[[club, niveau, buts ou clean sheets, passes, matchs, titres]],
//        role ("rival" ou "mate"), avec (son club quand il te suit), aff, h2h, mem, seen, pris, ens, pari, done}
// Sacha et le rival du jeu gardent leur place : le pote vient en plus.

/* ============ Le code : une carrière dans un lien ============ */
const POTE_POS = ["GB","DEF","MIL","ATT"];
// les titres d'une saison, un bit chacun
/** @type {[number, RegExp][]} */
const POTE_TITRES = [[1,/^Champion –/],[2,/^Coupe nationale/],[4,/^Coupe des Champions/],[8,/^Championnat du Monde/],[16,/^Coupe Continentale/],[32,/^Ballon/]];
const b36 = (v,n)=>Math.max(0,Math.min(36**n-1,Math.round(+v||0))).toString(36).padStart(n,"0");
const poteSomme = s=>hashStr(s).toString(36).padStart(3,"0").slice(-3);
// un club par son pays et son rang dans les données : il garde le nom que chacun lui a donné chez soi
// (un chiffre pour la première division, une lettre pour la deuxième, sans tenir compte des montées de sa partie)
const poteD1 = country=>CLUBS.filter(x=>x.country===country&&!x.d2), poteD2 = country=>DIV2.filter(x=>x.country===country);
function poteRef(name){
  const c = allClubs().find(x=>x.name===name||x.orig===name); if(!c) return "FR0";
  return c.country+(c.d2?String.fromCharCode(97+poteD2(c.country).indexOf(c)):poteD1(c.country).indexOf(c));
}
const poteClub = ref=>(/[a-z]/.test(ref[2])?poteD2(ref.slice(0,2))[ref.charCodeAt(2)-97]:poteD1(ref.slice(0,2))[+ref.slice(2)])||CLUBS[0];
// le nom vient d'ailleurs : des lettres, des chiffres, et rien qui puisse passer pour du HTML
const poteNom = s=>String(s||"").replace(/[^\p{L}\p{M}\p{N} .'’-]/gu,"").replace(/\s+/g," ").trim().slice(0,24)||"Ton pote";
function poteTitres(c,s){
  const ts = c.trophies.filter(t=>t.y===parseInt(s.y,10)+1).map(t=>t.t);
  let m = 0, perso = 0;
  for(const t of ts){ const k = POTE_TITRES.find(([,re])=>re.test(t)); if(k) m |= k[0]; else perso++; }
  return m|(perso?64:0)|(perso>1?128:0);
}
function poteCode(c){
  const body = "1"+c.country+POTE_POS.indexOf(c.pos)+lookFace(c.look)+(c.retired?1:0)+b36(c.seasons[0].age,2)+b36(c.caps,2)
    +c.seasons.slice(0,30).map(s=>poteRef(s.club)+b36(s.lvl,2)+b36(c.pos==="GB"?s.clean:s.goals,2)+b36(s.assists,2)+b36(s.apps,2)+b36(poteTitres(c,s),2)).join("")
    +"."+toB64(poteNom(c.name)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return body+"."+poteSomme(body);
}
const POTE_RE = /^1([A-Z]{2})([0-3])([0-4])([01])([0-9a-z]{2})([0-9a-z]{2})((?:[A-Z]{2}[0-9a-z]{11}){1,30})\.([\w-]{1,140})\.([0-9a-z]{3})/;
// accepte le code seul, le lien, ou tout le message collé ; rien si c'est abîmé
function poteLit(txt){
  const raw = String(txt||"").trim(), q = /[?&]pote=([\w.-]+)/.exec(raw), code = q?q[1]:raw, m = POTE_RE.exec(code);
  if(!m||poteSomme(code.slice(0,m[0].length-4))!==m[9]) return null;
  const n = x=>parseInt(x,36), s = [];
  for(const x of m[7].match(/.{13}/g)){
    if(!COUNTRIES[x.slice(0,2)]||!/[0-9a-j]/.test(x[2])) return null;
    const v = [3,5,7,9,11].map(i=>n(x.slice(i,i+2)));
    s.push([x.slice(0,3),clamp(v[0],20,99),Math.min(v[1],99),Math.min(v[2],99),Math.min(v[3],60),v[4]&255]);
  }
  const age0 = n(m[5]); if(!COUNTRIES[m[1]]||age0<15||age0>40) return null;
  let name; try{ name = poteNom(fromB64(m[8].replace(/-/g,"+").replace(/_/g,"/"))); }catch(e){ return null; }
  const pos = POTE_POS[+m[2]];
  return {id:hashStr([name,m[1],pos,age0,...s[0]].join("|")).toString(36),name,country:m[1],pos,face:+m[3],fin:m[4]==="1",age0,caps:n(m[6]),s};
}
const poteLien = c=>`${gameLink()}?pote=${poteCode(c)}`;
const poteBits = m=>{ let n = 0; for(let i=1;i<=128;i*=2) if(m&i) n++; return n; };
function poteTotal(C){
  const sum = i=>C.s.reduce((a,x)=>a+x[i],0);
  return {g:sum(2),a:sum(3),apps:sum(4),t:C.s.reduce((a,x)=>a+poteBits(x[5]),0),stars:C.s.filter(x=>x[5]&32).length,caps:C.caps,peak:Math.max(...C.s.map(x=>x[1]))};
}

/* ============ Où en est ton pote, à ton âge ============ */
const poteOn = ()=>!!p&&!!p.pote&&!p.daily&&!p.friend&&!p.story&&!p.centre&&!p.retired&&!!p.club;
// une carrière partagée en cours de route continue toute seule, toujours de la même façon, jusqu'au prochain lien
function poteSuite(C,age){
  const last = C.s.at(-1), a1 = C.age0+C.s.length-1, club = poteClub(last[0]), base = C.s.slice(-3), avg = i=>base.reduce((x,y)=>x+y[i],0)/base.length;
  let lvl = last[1];
  for(let a=a1+1;a<=age;a++) lvl += (a<=19?4:a<=22?3:a<=26?1:a<=29?0:a<=32?-2:-3)+hashStr(C.id+a)%3-1;
  lvl = clamp(lvl,40,96);
  const h = hashStr(C.id+":"+age), f = clamp(1+(lvl-last[1])*.04,.4,2)*(.8+h%5*.1);
  return [last[0],lvl,Math.round(avg(2)*f),Math.round(avg(3)*f),clamp(Math.round(avg(4)+h%7-3),8,38),(h>>>4)%100<(club.str-72)*2?1:0];
}
// sa saison à cet âge : rien avant ses débuts, « fin » après sa retraite
function poteAt(C,age){
  if(age<C.age0) return null;
  const i = age-C.age0;
  if(i<C.s.length) return C.s[i];
  return C.fin||age>(C.pos==="GB"?37:35)?"fin":poteSuite(C,age);
}
// la saison en cours : {d, club, here (dans ton club)} ; rien s'il ne joue pas encore ou plus
function poteNow(){
  if(!poteOn()) return null;
  const C = p.pote, d = poteAt(C,p.age); if(!d||d==="fin") return null;
  if(C.role==="mate"&&!C.avec) C.avec = poteRef(p.club.name);
  const club = poteClub(C.role==="mate"?C.avec:d[0]);
  return {d:/** @type {any[]} */ (d),club,here:club.name===p.club.name};
}
// pour les textes, relus après le choix (et par les tests, sans pote) : jamais vide
const POTE_VIDE = {id:"0",name:"Ton pote",country:"FR",pos:"ATT",face:0,fin:false,age0:16,caps:0,s:[["FR0",70,8,4,28,0]],role:"rival",aff:0,h2h:{w:0,d:0,l:0},mem:{},seen:{},pris:[],ens:[]};
const pp = ()=>p.pote||POTE_VIDE;
const ppN = ()=>esc(pp().name);
const ppClub = ()=>{ const w = poteNow(); return w?w.club:poteClub(pp().s.at(-1)[0]); };
const ppFace = (size,C=pp(),shirt=clubColors(ppClub()).a)=>avatarSvg(faceLook(C.face),size,shirt);
const ppRole = ()=>pp().role==="mate"?"Ton pote, ton coéquipier":"Ton pote, ton rival";
const ppSay = text=>`<div class="cf-say">${ppFace(46)}<div><b><span class="no-tr">${ppN()}</span><small>${ppRole()}</small></b><p>${text}</p></div></div>`;

const poteNeuf = (C,role)=>({...C,role,avec:null,aff:10,h2h:{w:0,d:0,l:0},mem:{},seen:{},pris:[],ens:[],pari:null,done:null});
// effets d'un choix : {aff, role, avec (il te rejoint), pari}
function poteFx(v){
  const C = p.pote; if(!C) return;
  if(v.aff) C.aff = clamp(C.aff+v.aff,-50,50);
  if(v.role){ C.role = v.role; C.avec = v.role==="mate"?poteRef(p.club.name):null; }
  if(v.avec) C.avec = poteRef(p.club.name);
  if(v.pari) C.pari = {y:p.year,x:v.pari};
}

/* ============ Les scènes ============ */
// elles suivent sa vraie carrière : son sommet, sa saison noire, le grand club qui l'appelle, sa dernière année.
// Une par saison au plus ; celles qui portent « due » passent d'abord.
const poteGk = ()=>p.pos==="GB"||pp().pos==="GB";
const poteChiffre = (pos,n)=>pos==="GB"?nPl(n,"clean sheet"):nPl(n,"but");
// un texte calculé au moment de l'affichage, pour y mettre le nom du pote
const avecTxt = (o,f)=>Object.defineProperty(o,"txt",{enumerable:true,get:f}), avecWhy = (o,f)=>Object.defineProperty(o,"why",{enumerable:true,get:f});
/** @type {any[]} */
const POTE_SCENES = [
  {id:"poteDebut",scene:"medias",first:true,when:w=>p.pote.role==="rival",
    txt:()=>`Le journal a mis deux photos côte à côte. La tienne, et celle de ${ppN()}. Même âge. Au-dessus, un seul mot : « Lequel ? »`+ppSay("« Tu as vu ? Ils ont pris ma mauvaise photo. On règle ça sur le terrain. »"),
    ch:[
      {t:"Accrocher la page dans ton casier",fx:{form:3},why:"Tu plies la page en deux. D'un côté du pli, il y a toi. De l'autre, il y a la raison de courir."},
      {t:"« Garde le tien. Dans dix ans, on compare. »",fx:{moral:4,pote:{aff:12}},why:"La réponse arrive dans la seconde : « Dix ans, jour pour jour. Je note. »"},
      avecWhy({t:"Répondre au journal : « Moi. »",fx:{rep:3,pote:{aff:-8}}},()=>`Un seul mot, toi aussi. Il fait la une du lendemain. ${ppN()} a aimé la publication. C'est pire qu'une insulte.`)
    ]},
  {id:"poteArrivee",scene:"vestiaire",first:true,when:w=>p.pote.role==="mate"&&w.here,
    txt:()=>`Le casier à côté du tien n'a pas encore de nom. Puis l'intendant arrive avec son ruban adhésif, et il écrit : ${ppN()}. Vous vous regardez. Vous éclatez de rire, au milieu d'un vestiaire qui ne comprend rien.`+ppSay("« Je prends le côté fenêtre. Et ne me dis pas que tu ronfles toujours. »"),
    ch:[
      {t:"Vous mettre ensemble à tous les exercices",fx:{trust:2,pote:{aff:12}},why:"Vous ne parlez pas. Vous n'en avez jamais eu besoin. Au bout d'une semaine, le coach arrête de vous séparer."},
      avecWhy({t:"« Ici, on travaille. Dehors, on rigole. »",fx:{form:3,pote:{aff:-2}}},()=>`${ppN()} hoche la tête, très sérieusement. Puis te vole une chaussure.`),
      {t:"Raconter au vestiaire votre pire histoire",fx:{moral:5,pote:{aff:8}},why:"Elle est vraie, en plus. À midi, toute la cantine la connaît. À seize heures, le coach aussi."}
    ]},
  {id:"poteSuivre",scene:"vestiaire",due:true,again:true,when:w=>p.pote.role==="mate"&&!w.here&&p.pote.mem.suivi!==p.club.name,
    go:()=>{ p.pote.mem.suivi = p.club.name; },
    txt:()=>`Ton nouveau casier sent le neuf. Celui d'à côté porte un nom que tu ne connais pas. ${ppN()} joue toujours ${esc(auC(ppClub().name))}, et t'envoie une photo de ton ancienne place. Vide.`,
    ch:[
      {t:"« Viens. Je parle de toi au président. »",risk:{p:.6,good:{moral:6,pote:{avec:true,aff:10},txt:"Trois semaines plus tard, on frappe à la porte du vestiaire. « C'est bien ici, le club qui a besoin d'aide ? »"},
        bad:avecTxt({moral:-2},()=>`Le président écoute jusqu'au bout. Puis il te parle du budget. ${ppN()} répond : « Pas grave. Je te marquerai de près. »`)}},
      avecWhy({t:"« Reste. On va se jouer l'un contre l'autre. »",fx:{form:3,pote:{role:"rival",aff:6}}},()=>`« Enfin », répond ${ppN()}. Un seul mot. Toi aussi, tu as hâte.`),
      {t:"Vous appeler tous les dimanches",fx:{moral:3,pote:{aff:10}},why:"Le dimanche soir, vous refaites vos deux matchs. Ça dure toujours plus longtemps que les matchs."}
    ]},
  {id:"poteAdieu",scene:"echo",due:true,when:w=>p.pote.fin&&p.age===p.pote.age0+p.pote.s.length-1,
    txt:()=>`${ppN()} t'a donné rendez-vous sur un terrain vague, sans dire pourquoi. Deux pulls pour faire le but. Un vieux ballon.`+ppSay("« C'est ma dernière saison. Je voulais que tu le saches avant les journaux. Et je voulais marquer encore une fois contre toi. »"),
    ch:[
      {t:"Jouer jusqu'à ne plus voir le ballon",fx:{moral:8,form:-2,pote:{aff:20},moment:()=>`Un dernier match sur un terrain vague avec ${pp().name}`},why:"Vous ne comptez pas les buts. Enfin, si. Chacun a son score, et ce n'est pas le même."},
      {t:"« Tu n'as pas le droit. Pas avant moi. »",fx:{moral:-2,form:5,pote:{aff:12}},why:"« Justement. Je veux te voir finir depuis la tribune. Avec un sandwich. »"},
      {t:"Lui demander son maillot",fx:{rep:1,moral:4,pote:{aff:14}},why:"Le maillot est plié dans un sac en plastique. Il était déjà prêt."}
    ]},
  {id:"poteDepart",scene:"vestiaire",due:true,when:w=>p.pote.role==="mate"&&w.here&&p.age>=20&&poteClub(w.d[0]).name!==p.club.name&&poteClub(w.d[0]).str>=p.club.str+3,
    txt:()=>{ const d = poteAt(pp(),p.age), c = d&&d!=="fin"?poteClub(d[0]):ppClub(); return `${ppN()} te montre son téléphone sans rien dire. ${esc(c.name)}. Le message est ouvert depuis ce matin.`+ppSay("« Si tu me dis de rester, je reste. Alors ne réponds pas trop vite. »"); },
    ch:[
      {t:"« Pars. On se retrouvera en face. »",fx:{moral:-3,rep:2,pote:{role:"rival",aff:14},moment:()=>`Laisse partir ${pp().name} vers un plus grand club`},why:"Le casier d'à côté reste vide tout l'hiver. L'intendant n'ose pas enlever le ruban adhésif."},
      {t:"« Reste. On n'a pas fini, ici. »",risk:{p:()=>clamp(.45+pp().aff/100,.2,.85),
        good:avecTxt({moral:6,pote:{aff:8}},()=>`${ppN()} éteint le téléphone et te le tend. « Garde-le jusqu'à la fin du mercato. »`),
        bad:avecTxt({moral:-5,pote:{role:"rival",aff:-6}},()=>`« Je t'avais dit de ne pas répondre trop vite. » ${ppN()} signe le soir même. Vous n'êtes pas fâchés. Pas vraiment.`)}}
    ]},
  {id:"poteSommet",scene:"perso",due:true,when:w=>!w.here&&((w.d[5]&44)>0||w.d[1]>=88),
    txt:()=>`Toute la ville en parle, et ce n'est pas de toi. ${ppN()} vit la saison d'une vie. Au supermarché, la caissière te demande un autographe. Pas le tien. « Vous vous connaissez, non ? »`,
    ch:[
      {t:"Signer à sa place",fx:{moral:3,pote:{aff:6}},why:"Tu imites très bien sa signature. Des années d'entraînement, sur des mots d'absence."},
      avecWhy({t:"« Oui. C'est moi qui lui ai tout appris. »",fx:{rep:2,pote:{aff:4}}},()=>`Le soir, ${ppN()} t'écrit : « Ma caissière dit la même chose de moi. »`),
      {t:"Rentrer, et travailler jusqu'à la nuit",risk:{p:.55,good:{lvl:1,moral:2,txt:"Le gardien du centre finit par éteindre les projecteurs. Tu continues dans le noir. Quelque chose s'est débloqué."},bad:{form:-5,txt:"Ta cuisse te rappelle que la jalousie n'est pas un échauffement."}}}
    ]},
  {id:"poteCreux",scene:"perso",due:true,when:w=>!w.here&&w.d[4]<15&&p.age>=19,
    txt:()=>`${ppN()} ne joue presque plus. Le banc, puis la tribune, puis plus rien. Ce soir, ton téléphone sonne. À l'autre bout, un long silence.`+ppSay("« Dis-moi un truc. N'importe quoi. Sauf que ça va aller. »"),
    ch:[
      {t:"Prendre la voiture, maintenant",fx:{form:-3,moral:5,pote:{aff:20}},why:"Quatre heures de route. Vous mangez des frites froides sur un parking, sans parler de foot une seule fois. En repartant, dans le rétroviseur, tu aperçois enfin un sourire."},
      {t:"Raconter ton pire match, en détail",fx:{moral:3,pote:{aff:14}},why:"Tu n'oublies rien. Ni le but contre ton camp, ni la sortie sous les sifflets. À la fin, ça rit, au bout du fil."},
      {t:"« Reviens vite. Je m'ennuie, sans toi. »",fx:{form:3,pote:{aff:8}},why:"Un silence. « Ça, c'était la bonne réponse. »"}
    ]},
  {id:"poteCourbes",scene:"medias",when:w=>p.pote.role==="rival"&&p.seasons.length>=2&&p.age>p.pote.age0,
    txt:()=>{ const me = p.seasons.at(-1), h = poteAt(pp(),p.age-1), hd = h&&h!=="fin"?h:pp().s[0];
      return `Sur un plateau télé, deux courbes montent l'une contre l'autre. L'an dernier : ${poteChiffre(p.pos,me?(p.pos==="GB"?me.clean:me.goals):0)} pour toi, ${poteChiffre(pp().pos,hd[2])} pour ${ppN()}. Le présentateur se tourne vers la caméra : « Alors, qui a la plus belle trajectoire ? »`; },
    ch:[
      avecWhy({t:"Éteindre la télé, et ressortir courir",fx:{form:4,pote:{aff:5}}},()=>`Il fait nuit, il pleut un peu. Au troisième tour, ton téléphone vibre. ${ppN()} : « Toi aussi, tu cours ? »`),
      {t:"Lui envoyer la capture d'écran",fx:{moral:3,pote:{aff:8}},why:"« Attends la saison prochaine. » Vous vous êtes envoyé la même phrase, à la même seconde."},
      {t:"Appeler l'émission en direct",risk:{p:.5,good:{rep:4,moral:2,txt:"« Bonsoir, je suis la courbe de gauche. » Le plateau s'écroule de rire. Le lendemain, tout le pays a sa courbe préférée."},bad:{rep:-3,txt:"Tu parles en même temps que le présentateur, avec deux secondes de décalage. Pendant une minute entière."}}}
    ]},
  {id:"potePari",scene:"perso",when:w=>w.d[4]>=15&&p.age>=18,
    txt:()=>`Minuit passé. Un message vocal de ${ppN()}, avec du vent derrière.`+ppSay(poteGk()?"« Cette saison, on compte les matchs joués. Qui perd pose avec le maillot de l'autre. En photo. En grand. »":"« Cette saison, on compte les buts et les passes. Qui perd pose avec le maillot de l'autre. En photo. En grand. »"),
    ch:[
      {t:"« Pari tenu. »",fx:{form:2,pote:{pari:1}},why:"Tu réécoutes le message deux fois. On entend le sourire. Le verdict tombera au bilan de la saison."},
      {t:"« Pari tenu. Et la photo, on l'affiche au stade. »",fx:{moral:2,pote:{pari:2}},why:"« Au stade ? » Un temps. « D'accord. Au stade. » Cette fois, il y a vraiment quelque chose à perdre."},
      {t:"« Je ne parie pas contre toi. »",fx:{moral:2,pote:{aff:6}},why:"« Dommage. J'avais déjà choisi le cadre. »"}
    ]},
  {id:"poteHotel",scene:"vestiaire",when:w=>w.here,
    txt:()=>`Veille de match, chambre 214. Deux lits, une seule télécommande. ${ppN()} regarde le plafond.`+ppSay("« On nous paye pour ça, tu te rends compte ? Qui aurait parié sur nous deux ? »"),
    ch:[
      {t:"Parler jusqu'à deux heures du matin",fx:{moral:6,form:-3,pote:{aff:12}},why:"De tout, sauf du match. Le lendemain, vous avez des cernes, et vous vous trouvez les yeux fermés."},
      {t:"« Personne. C'est pour ça qu'on est là. »",fx:{form:2,moral:3,pote:{aff:8}},why:"La lumière s'éteint. Dans le noir, une main se tend d'un lit à l'autre. Vous tapez dedans."},
      {t:"Cacher la télécommande, et dormir",fx:{form:5,pote:{aff:-1}},why:"À trois heures, tu te réveilles. La télécommande est sous ton oreiller. Tes chaussures, elles, sont dans le frigo."}
    ]},
  {id:"potePenalty",scene:"terrain",img:()=>"img/tirs-au-but.webp",when:w=>w.here&&!poteGk(),
    txt:()=>`Dernière minute, un partout. Penalty. ${ppN()} a une main sur le ballon. Toi aussi. Personne ne lâche. Dans les tribunes, on commence à rire.`,
    ch:[
      {t:"Le tirer toi-même",mini:"shoot",risk:{p:.68,good:avecTxt({moral:5,rep:2,pote:{aff:3}},()=>`Au fond. ${ppN()} te porte sur son dos jusqu'au poteau de corner, en criant que c'est grâce à sa main.`),
        bad:avecTxt({moral:-4,pote:{aff:6}},()=>`Raté. ${ppN()} ramasse le ballon, te le met sous le bras et te raccompagne jusqu'au rond central. Personne n'ose siffler.`)}},
      avecWhy({t:"Lui laisser le ballon",fx:{moral:2,trust:3,pote:{aff:16}}},()=>`Le ballon part au fond. ${ppN()} ne court pas vers la tribune. ${ppN()} court vers toi.`),
      {t:"Le jouer à pierre-feuille-ciseaux",risk:{p:.5,good:{rep:4,moral:4,pote:{aff:10},txt:"Pierre contre ciseaux, devant trente mille personnes. Tu gagnes, tu tires, ça rentre. La vidéo fait le tour du monde."},bad:{trust:-6,pote:{aff:6},txt:"L'arbitre siffle avant la fin de la partie. Carton jaune pour vous deux. Le coach, lui, n'a pas ri."}}}
    ]},
  {id:"poteTransfert",scene:"vestiaire",when:w=>p.pote.role==="rival"&&!w.here&&p.age>=22&&Math.abs(w.d[1]-p.club.str)<=10,
    txt:()=>`Le directeur sportif pose un dossier sur la table. Sur la couverture, un nom que tu connais par cœur : ${ppN()}. « La signature est possible cet hiver. Il ne manque que ton avis. »`,
    ch:[
      avecWhy({t:"« Signez. Tout de suite. »",fx:{moral:5,play:-3,pote:{role:"mate",aff:12},moment:()=>`Fait venir ${pp().name} dans son club`}},()=>`Le lendemain, un sac est posé à côté du tien. « C'est toi qui payes le café », dit ${ppN()}. Vous n'êtes plus face à face. Vous êtes côte à côte.`),
      avecWhy({t:"« Surtout pas. J'ai besoin de quelqu'un en face. »",fx:{form:4,pote:{aff:4}}},()=>`Le directeur sportif ne comprend pas. ${ppN()}, à qui tu racontes l'histoire, comprend très bien.`)
    ]},
  {id:"poteSelection",scene:"selection",when:w=>!w.here&&p.pote.country===p.country&&p.caps>0&&w.d[1]>=COUNTRIES[p.country].nat-8,
    txt:()=>`Rassemblement de la sélection. Au dîner, un plateau se pose en face du tien. C'est ${ppN()}. Le maillot est le même, pour une fois.`,
    ch:[
      {t:"Demander à jouer ensemble",risk:{p:.55,good:{rep:2,moral:4,nat:3,pote:{aff:12},txt:"Une passe sans regarder, une remise, un but. Le sélectionneur écrit vos deux noms l'un à côté de l'autre."},bad:{moral:-1,pote:{aff:6},txt:"« Je ne monte pas une équipe de copains. » Vous commencez le match sur le banc, côte à côte. C'est déjà ça."}}},
      avecWhy({t:"Garder tes distances",fx:{form:3,pote:{aff:-4}}},()=>`Tu manges vite. En te levant, tu trouves un petit-beurre dans ta poche. ${ppN()} a toujours eu les mains rapides.`),
      {t:"Échanger vos maillots de club, en secret",fx:{moral:4,pote:{aff:12}},why:"Chacun cache l'autre au fond de sa valise. Si vos supporters savaient."}
    ]}
];
for(const s of POTE_SCENES){ s.cond = ()=>false; }
/** @type {any[]} */ (EVENTS).push(...POTE_SCENES);

// la scène due à ce moment de la saison, ou rien
function poteNext(){
  const w = poteNow(); if(!w||p.evIdx<1||p.pote.done===p.year) return null;
  const C = p.pote, ok = POTE_SCENES.filter(s=>(s.again||!C.seen[s.id])&&s.when(w));
  const s = ok.find(x=>x.first&&!C.mem.debut)||ok.find(x=>x.due)||(chance(.65)?pick(ok.filter(x=>!x.first&&!x.due)):null);
  if(!s) return null;
  if(s.first) C.mem.debut = 1;
  if(s.go) s.go();
  C.seen[s.id] = 1; C.done = p.year;
  return s;
}

/* ============ À l'écran, avant la saison ============ */
function poteCard(){
  if(!poteOn()) return "";
  const C = p.pote, w = poteNow(), n = C.age0-p.age, h = C.h2h, nb = h.w+h.d+h.l;
  const line = w?`${w.here?"Dans ton vestiaire":esc(cap1(auC(w.club.name)))} · niveau ${w.d[1]}`:n>0?`Ses débuts chez les pros dans ${nPl(n,"an")}`:"Retraite prise, place en tribune à tous tes matchs";
  return `<div class="card pote-card">${ppFace(52)}<div><small>🤝 ${ppRole()}</small><b class="no-tr">${ppN()}</b><p>${line}</p>${nb?`<p>Face à face : ${h.w}-${h.d}-${h.l}</p>`:""}</div></div>`;
}

/* ============ Les matchs ============ */
// un match clé contre ton pote, s'il est dans un autre club
// (au pays, il faut jouer dans la même division)
function poteMatch(){ const w = poteNow(); return w&&!w.here&&(w.club.country!==p.club.country||divOf(w.club.name)===divOf(p.club.name))&&p.age>=17&&chance(.4)?{...w.club}:null; }
function poteMatchSetup(m){
  if(m.type==="monde") return;
  const w = poteNow(); if(!w) return;
  if(w.here){ m.poteAvec = p.pote.name; if(p.pote.aff>=15) m.boost = clamp((m.boost||0)+.02,-.15,.15); return; }
  if(w.club.name!==m.opp.name) return;
  const h = p.pote.h2h;
  m.poteFace = p.pote.name;
  m.log.push(`🤝 En face, ${ppN()}. ${h.w+h.d+h.l===0?"Ta famille et la sienne sont assises côte à côte.":h.w>h.l?"Tu mènes dans vos face-à-face, et ça se sait.":h.l>h.w?"Le dernier mot n'est pas encore pour toi. Ce soir, peut-être.":"Vos face-à-face sont à égalité. Plus pour longtemps."}`);
}
// qui a marqué ? ton pote, parfois, pour ou contre toi
function poteMarque(m,ours){ return (ours?m.poteAvec:m.poteFace)&&chance({GB:0,DEF:.08,MIL:.22,ATT:.42}[p.pote?.pos]||0)?ppN():null; }
function poteMatchAfter(m,res){
  const C = p.pote; if(!C||!m.poteFace) return;
  if(!(C.h2h.w+C.h2h.d+C.h2h.l)) p.moments.push(`${p.year+1} · Affronte ${C.name} pour la première fois`);
  C.h2h[res]++;
  msg("lien",{w:"Profite. De toute façon, j'ai gardé le ballon du match.",l:"J'ai mis le score en fond d'écran. Juste pour la semaine. Ou pour l'année.",d:"Match nul. On va encore en parler pendant dix ans."}[res],[
    {t:"« Revanche quand tu veux. »",fx:{moral:2},r:"« Demain, dix-huit heures, le parking. »"},
    {t:"« C'était bien de t'avoir en face. »",fx:{moral:3},r:"« Pareil. Mais je ne le redirai pas. »"}]);
}
CONTACTS.lien = {n:()=>p.pote?.name||"Ton pote",i:()=>"🤝"};
/** @type {any[]} */ (MATCH_TALKS).push(
  {id:"pote_face",who:"🤝 Ton pote, en face",cond:m=>!!m.poteFace,txt:()=>`Sur un corner, ${ppN()} te tire par le maillot : « Tu te souviens ? On disait qu'un jour on ferait ça devant du monde. »`,o:[
    {t:"« Regarde bien, alors. »",risk:{p:.5,good:avecTxt({boost:.08,moral:2},()=>`Un crochet, un départ, trois mètres d'avance. Derrière toi, ${ppN()} râle et rit en même temps.`),bad:avecTxt({boost:-.04},()=>`Tu marches sur le ballon. ${ppN()} t'aide à te relever. C'est presque pire.`)}},
    {t:"Lui rendre la pareille, et sourire",fx:{boost:.04,moral:2},r:"Dix secondes de trêve. Puis le corner arrive."}]},
  {id:"pote_avec",who:"🤝 Ton pote",cond:m=>!!m.poteAvec,txt:()=>`${ppN()} remonte ses chaussettes et se tourne vers toi : « On refait celle du parking ? »`,o:[
    {t:"« Celle du parking. »",risk:{p:.55,good:{boost:.08,moral:2,txt:"Une-deux, talon, appel. Personne dans ce stade n'a jamais vu ce parking. Vous, si."},bad:{boost:-.03,moral:1,txt:"Sur le parking, il n'y avait pas de défenseurs."}}},
    {t:"« On la garde pour une finale. »",fx:{boost:.03},r:"« Toujours l'excuse de la finale. »"}]}
);

/* ============ Le bilan de la saison ============ */
// au Ballon d'Étoile : l'année où ton pote l'a vraiment gagné, il faut une très grande saison pour le lui prendre
function poteVote(){
  const w = poteNow(); if(!w||!(w.d[5]&32)&&w.d[1]<82) return null;
  return {n:p.pote.name,c:p.pote.country,club:w.club.name,pote:true,s:w.d[5]&32?107+R(0,4):w.d[1]+(w.club.str-80)*.25+R(-3,5)};
}
function poteButeurs(sc,as){
  const w = poteNow(); if(!w||leagueOf(w.club)!==leagueOf(p.club)) return;
  if(p.pote.pos!=="GB") sc.push({n:p.pote.name,club:w.club.name,v:w.d[2],pote:true});
  as.push({n:p.pote.name,club:w.club.name,v:w.d[3],pote:true});
}
function poteSeason(L,vote){
  const w = poteNow(); if(!w) return null;
  const C = p.pote, d = w.d, m = d[5], lg = COUNTRIES[w.club.country], same = w.club.country===p.club.country, mine = re=>L.tr.some(t=>re.test(t));
  const team = t=>/^(Champion –|Champion de deuxième division|Coupe nationale|Coupe des Champions)/.test(t), pris = [], tr = [];
  const ens = w.here?L.tr.filter(team):[];
  // ses titres de club ne comptent que s'il vit sa vraie carrière, pas s'il t'a suivi
  if(!w.here&&C.role==="rival"){
    const own = (bit,name,re,clash,ok)=>{ if(m&bit) (clash&&mine(re)?pris:ok?tr:[]).push(name); };
    own(1,`Champion – ${lg.league}`,/^Champion –/,same,divOf(w.club.name)===1&&(leagueOf(w.club)!==leagueOf(p.club)||L.full[0].n===w.club.name));
    own(2,`Coupe nationale (${lg.name})`,/^Coupe nationale/,same,true);
    own(4,"Coupe des Champions",/^Coupe des Champions/,true,true);
  }
  if(m&8) tr.push("Championnat du Monde");
  if(m&16) tr.push("Coupe Continentale");
  const star = !!vote.top[0].pote;
  if(star) tr.push("Ballon d'Étoile"); else if(m&32&&L.star) pris.push("Ballon d'Étoile");
  for(const t of pris) C.pris.push({t,y:p.year+1});
  for(const t of ens) C.ens.push({t,y:p.year+1});
  if(pris.length) p.moments.push(`${p.year+1} · Prend à ${C.name} un titre que son pote avait gagné : ${pris[0]}`);
  // le pari de la saison
  let pari = null;
  if(C.pari&&C.pari.y===p.year){
    const gk = poteGk(), me = gk?L.apps:L.goals+L.assists, him = gk?d[4]:d[2]+d[3], x = C.pari.x;
    pari = {me,him,gk,x,res:me>him?"w":me<him?"l":"d"};
    p.moral = clamp(p.moral+{w:3,d:0,l:-2}[pari.res]*x,5,100); p.rep = clamp(p.rep+{w:1,d:0,l:-1}[pari.res]*x,0,100);
  }
  C.pari = null;
  if(pris.length) msg("lien","Ce titre, je l'avais gagné, moi. À ton âge. Je voulais juste que tu le saches.",[{t:"« Il est très bien chez moi. »",fx:{moral:2},r:"« Fais la poussière dessus, au moins. »"},{t:"« Viens le voir quand tu veux. »",fx:{moral:3},r:"« Samedi. J'apporte le dessert. »"}]);
  else if(ens.length) msg("lien","On l'a fait. TOUS LES DEUX. Je n'arrive pas à dormir.",[{t:"« Moi non plus. Ouvre la porte. »",fx:{moral:4},r:"Vous finissez la nuit dans la cuisine, la médaille autour du cou."}]);
  else if(star) msg("lien","J'ai le Ballon d'Étoile dans les mains et c'est à toi que j'écris. Va savoir pourquoi.",[{t:"« Parce que tu sais qui sera le prochain. »",fx:{moral:3,form:2},r:"« Je te garde la place sur l'étagère. »"}]);
  const last = C.fin&&p.age===C.age0+C.s.length-1;
  if(last) p.moments.push(`${p.year+1} · ${C.name}, son pote, prend sa retraite`);
  return {n:C.name,pos:C.pos,cc:w.club.country,club:w.club.name,here:w.here,lvl:d[1],g:d[2],a:d[3],apps:d[4],tr,pris,ens,pari,star,last};
}
// place : dans l'onglet Résumé quand il s'est passé quelque chose entre vous, sinon dans l'onglet Monde
const poteGros = r=>!!r&&!!(r.pris.length||r.ens.length||r.pari||r.star||r.last);
function poteSeasonCard(L,place){
  const r = L.pote; if(!r||!p.pote||poteGros(r)!==(place==="resume")) return "";
  const N = `<span class="no-tr">${esc(r.n)}</span>`, me = {lvl:p.lvl,g:p.pos==="GB"?L.clean:L.goals,a:L.assists,apps:L.apps};
  const row = (lbl,a,b)=>`<b class="${a>b?"w":""}">${a}</b><span class="lbl">${lbl}</span><b class="${b>a?"w":""}">${b}</b>`, li = a=>`<b>${a.map(x=>`<span>${esc(x)}</span>`).join(", ")}</b>`;
  const P = r.pari;
  return `<div class="card pote"><h3>🤝 Ton pote et toi, à ${p.age} ans</h3>
    <div class="vs">${avatarSvg(p.look,40,clubColors(p.club).a)}<span></span>${ppFace(40,p.pote,clubColors(r.club).a)}<b>Toi</b><span></span><b>${N}</b>
      ${row("niveau",me.lvl,r.lvl)}${(p.pos==="GB")===(r.pos==="GB")?row(p.pos==="GB"?"clean sheets":"buts",me.g,r.g):""}${row("passes",me.a,r.a)}${row("matchs",me.apps,r.apps)}</div>
    <p class="muted">${flag(r.cc)} ${esc(r.club)}${r.here?" · dans ton équipe":""}</p>
    ${r.pris.length?`<p class="pote-fait">🏆 <span>À ton âge, ton pote avait gagné ce titre dans sa vraie carrière :</span> ${li(r.pris)}. <span>Ici, tu le lui as pris.</span></p>`:""}
    ${r.ens.length?`<p class="pote-fait">🏆 <span>Vous l'avez gagné ensemble :</span> ${li(r.ens)}</p>`:""}
    ${r.tr.length?`<p class="pote-fait">🏅 <span>Son palmarès de la saison :</span> ${li(r.tr)}</p>`:""}
    ${P?`<p class="pote-fait">🎯 <span>${P.gk?"Le pari, en matchs joués :":"Le pari, en buts et passes :"}</span> <b>${P.me}-${P.him}</b>. <span>${P.res==="w"?`Pari gagné. La photo est ${P.x>1?"sur la façade du stade":"déjà partout"}, avec ton maillot sur le dos.`:P.res==="l"?`Pari perdu. Tu poses avec le mauvais maillot${P.x>1?", en quatre mètres sur trois, sur la façade du stade":""}. Il te va bien, en plus.`:"Égalité parfaite. Personne ne pose, tout le monde râle."}</span></p>`:""}
    ${r.last?`<p class="pote-fait">🎬 C'était sa dernière saison. La prochaine, sa place sera en tribune.</p>`:""}</div>`;
}

/* ============ La fin : film, tribune, comparaison ============ */
const poteTribune = ()=>p.pote?`<div class="cf-say">${ppFace(46)}<div><b><span class="no-tr">${ppN()}</span><small>${ppRole()}</small></b><p>« J'ai pris le train, deux bus et un sandwich. Ne rate pas ta sortie. »</p></div></div>`:"";
function poteFilmFrame(){
  const C = p.pote; if(!C||!C.mem.debut) return null;
  const q = C.ens.length?"« On l'a soulevé à deux. Je garde la moitié gauche. »":C.pris.length?"« Dans ma carrière, ce titre était à moi. Je ne t'en veux pas. Presque pas. »"
    :C.h2h.l>C.h2h.w?"« Si on te demande, dis que je te laissais gagner. Ah non, c'est vrai, tu perdais. »":"« Je t'avais dit qu'on en parlerait encore dans vingt ans. »";
  return filmFrame("Ton pote","Deux carrières, une seule histoire.",ppSay(q));
}
function poteEndCard(){
  const C = p.pote; if(!C||p.daily||p.friend||p.story) return "";
  const t = careerTotals(), H = poteTotal(C), gk = p.pos==="GB", same = gk===(C.pos==="GB"), h = C.h2h;
  const rows = [...(same?[[gk?"clean sheets":"buts",gk?t.cs:t.g,H.g]]:[]),["passes",t.a,H.a],["trophées",p.trophies.length,H.t],["Ballons d'Étoile",p.trophies.filter(x=>x.t.startsWith("Ballon")).length,H.stars],["sélections",p.caps,H.caps],["niveau max",Math.max(...p.seasons.map(s=>s.lvl),p.lvl),H.peak],["confrontations gagnées",h.w,h.l]];
  const pts = rows.reduce((a,[,x,y])=>a+Math.sign(+x-+y),0);
  return `<div class="card pote"><h3>🤝 Vos deux carrières</h3>
    <div class="vs">${avatarSvg(p.look,52,clubColors(p.club).a)}<span></span>${ppFace(52,C,clubColors(poteClub(C.s.at(-1)[0])).a)}<b class="no-tr">${esc(p.name)}</b><span></span><b class="no-tr">${ppN()}</b>
      ${rows.map(([l,a,b])=>`<b class="${a>b?"w":""}">${a}</b><span class="lbl">${l}</span><b class="${b>a?"w":""}">${b}</b>`).join("")}</div>
    ${C.fin?"":`<p class="muted">Sa carrière n'était pas finie quand le lien est parti : demande-lui le nouveau.</p>`}
    ${C.pris.length?`<p class="pote-fait">🏆 <span>Les titres que tu lui as pris :</span> <b>${C.pris.map(x=>`<span>${esc(x.t)}</span> ${x.y}`).join(", ")}</b></p>`:""}
    ${C.ens.length?`<p class="pote-fait">🏆 <span>Gagnés ensemble :</span> <b>${C.ens.map(x=>`<span>${esc(x.t)}</span> ${x.y}`).join(", ")}</b></p>`:""}
    <p class="story"><b>${pts>0?"La plus belle trajectoire, c'est la tienne. Envoie-lui la preuve.":pts<0?"La plus belle trajectoire, c'est la sienne. Pour cette fois.":"Impossible de vous départager. Il va falloir rejouer."}</b></p>
    <button class="btn" onclick="poteEnvoie(this)">📤 Lui envoyer ma carrière</button></div>`;
}

/* ============ Envoyer sa carrière ============ */
const poteOk = c=>!!c&&!c.daily&&!c.friend&&!c.story&&!c.centre&&!!c.seasons?.length;
function poteEnvoie(btn,k){
  const c = k?loadSlot(k):p; if(!poteOk(c)) return;
  shareLink(btn,t("Fais entrer ma carrière dans la tienne sur Trajectoire : je deviens ton rival ou ton coéquipier, avec mon vrai palmarès."),poteLien(c),"✅ Lien copié !");
}
const poteCarteBtn = ()=>poteOk(p)?`<button class="btn" onclick="poteEnvoie(this)">🤝 Envoyer ma carrière à un pote<small>Elle entre dans son histoire, en rival ou en coéquipier</small></button>`:"";

/* ============ Écrans ============ */
const POTE_CASSE = "Ce lien est incomplet ou abîmé. Demande à ton pote de te le renvoyer en entier.";
const poteSlots = ()=>["1","2","3"].map(k=>({k,s:loadSlot(k)}));
function poteScreen(note){
  p = null; unseed();
  const all = poteSlots().filter(x=>x.s), mine = all.filter(x=>poteOk(x.s)), avec = all.filter(x=>x.s.pote&&!x.s.retired);
  $("#app").innerHTML = `<div class="fade pote-ecran" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">Ton pote dans ton histoire</div><h1><span class="emo" aria-hidden="true">🤝</span> Croiser vos carrières</h1>
    ${note?`<div class="toast" role="status">${note}</div>`:""}
    <p class="story">Ton pote a joué sa carrière, toi la tienne. Un lien suffit pour que l'une entre dans l'autre : même âge, vrais clubs, vrai palmarès, face à toi ou à tes côtés.</p>
    <div class="card lg-form"><h3>Faire entrer un pote</h3><label for="poteLien">Le lien de sa carrière<small>Colle le message qu'il t'a envoyé, en entier</small></label><input id="poteLien" class="no-tr" autocomplete="off">
      <button class="btn primary" onclick="poteColle()">Voir sa carrière</button><p class="lg-err" role="alert"></p></div>
    <div class="card"><h3>Envoyer ma carrière</h3>${mine.length?mine.map(({k,s})=>`<button class="btn" onclick="poteEnvoie(this,'${k}')">📤 <span class="no-tr">${esc(s.name)}</span><small>${nPl(s.seasons.length,"saison")} · ${nPl(s.trophies.length,"trophée")}</small></button>`).join(""):`<p>Joue au moins une saison chez les pros, puis reviens ici : ta carrière tiendra dans un lien.</p>`}</div>
    ${avec.length?`<div class="card"><h3>Déjà dans tes histoires</h3>${avec.map(({k,s})=>`<div class="pote-la">${avatarSvg(faceLook(s.pote.face),40)}<span><b class="no-tr">${esc(s.pote.name)}</b><small><span>${s.pote.role==="mate"?"Coéquipier":"Rival"}</span> · <span class="no-tr">${s.centre&&s.name==="Inconnu"?"16":esc(s.name)}</span></small></span><button class="btn" onclick="poteRetire(this,'${k}')">Enlever</button></div>`).join("")}</div>`:""}
    <button class="btn ghost" onclick="home()">← Accueil</button></div>`;
  window.scrollTo(0,0); focusScreen();
}
function poteColle(){
  const C = poteLit(/** @type {HTMLInputElement} */ ($("#poteLien")).value);
  if(C) return poteInvite(C);
  $("#app .lg-err").textContent = t(POTE_CASSE);
}
function poteRetire(btn,k){
  if(!btn.dataset.sure){ btn.dataset.sure = "1"; btn.textContent = "Sûr ?"; return; }
  slot = k; p = load(); delete p.pote; save(); poteScreen();
}
// arrivée par le lien d'un pote
function poteFromLink(){
  try{
    const q = new URLSearchParams(location.search); if(!q.has("pote")) return false;
    const C = poteLit(q.get("pote"));
    q.delete("pote"); history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    if(C) poteInvite(C); else poteScreen("❌ "+POTE_CASSE);
    return true;
  }catch(e){ return false; }
}
let poteVu = null; // la carrière affichée, et le rôle choisi
function poteInvite(C,role){
  p = null; unseed();
  const deja = poteSlots().find(x=>x.s?.pote?.id===C.id);
  poteVu = {C,role:role||deja?.s.pote.role||"rival"};
  const T = poteTotal(C), last = poteClub(C.s.at(-1)[0]), clubs = [...new Set(C.s.map(x=>x[0]))].map(poteClub), end = C.age0+C.s.length-1, m = C.s.map(x=>x[5]);
  const nb = b=>m.filter(x=>x&b).length, titres = [[32,"Ballon d'Étoile"],[8,"Championnat du Monde"],[16,"Coupe Continentale"],[4,"Coupe des Champions"],[1,"Champion"],[2,"Coupe nationale"]].filter(([b])=>nb(b)).map(([b,n])=>[nb(b),n]);
  const live = poteSlots().filter(x=>x.s&&!x.s.retired), free = poteSlots().find(x=>!x.s);
  const roleBtn = (k,i,n,d)=>`<button class="btn${poteVu.role===k?" sel":""}" aria-pressed="${poteVu.role===k}" onclick="poteInvite(poteVu.C,'${k}')">${i} ${n}<small>${d}</small></button>`;
  $("#app").innerHTML = `<div class="fade pote-ecran" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">La carrière de ton pote</div>
    <div class="card pote-hero">${avatarSvg(faceLook(C.face),84,clubColors(last).a)}<div><h1 class="no-tr">${esc(C.name)}</h1><p>${flag(C.country)} ${POS[C.pos].n} · ${C.fin?`retraite à ${end+1} ans`:`${end} ans, toujours en activité`}</p></div>
      <div class="stats"><div class="stat"><b>${T.apps}</b><span>matchs</span></div><div class="stat"><b>${T.g}</b><span>${C.pos==="GB"?"clean sheets":"buts"}</span></div><div class="stat"><b>${T.t}</b><span>trophées</span></div><div class="stat"><b>${T.peak}</b><span>niveau max</span></div></div>
      <div class="timeline" aria-hidden="true">${C.s.map(x=>`<div class="${x[5]?"t":""}" style="height:${clamp((x[1]-30)/70*100,6,100)}%;background:${clubColors(poteClub(x[0])).a}"></div>`).join("")}</div>
      <p class="pote-clubs">${clubs.map(c=>`<span class="tag">${crest(c,14)} ${esc(c.name)}</span>`).join("")}</p>
      ${titres.length?`<p class="pote-clubs">${titres.map(([n,x])=>`<span class="tag ok">🏆 <span>${x}</span>${n>1?` ×${n}`:""}</span>`).join("")}</p>`:""}</div>
    <h3>Sa place dans ton histoire</h3><div class="grid">${roleBtn("rival","⚔️","Ton rival","Refait sa vraie carrière, en face de toi")}${roleBtn("mate","🤜","Ton coéquipier","Signe dans ton club et joue à tes côtés")}</div>
    <h3>Dans quelle carrière ?</h3>
    ${free?`<button class="btn primary" onclick="poteEntre('${free.k}',true)">${ic("play")} Une nouvelle carrière<small>Vous débutez au même âge</small></button>`:""}
    ${live.map(({k,s})=>{ const tard = C.fin&&s.age>end, maj = s.pote?.id===C.id;
      return `<button class="btn"${tard?" disabled":""} onclick="poteEntre('${k}')">${crest(s.club,22)} <span class="no-tr">${s.centre&&s.name==="Inconnu"?"16":esc(s.name)}</span> · ${s.age} ans<small>${tard?"À cet âge, ton pote a déjà pris sa retraite":maj?"Mettre à jour sa carrière":s.pote?t("Prend la place de {0}",[s.pote.name]):"Entre dans cette carrière"}</small></button>`; }).join("")}
    ${!free&&!live.length?`<p class="muted">Tes trois emplacements sont pris par des carrières terminées. Libère-en un depuis l'accueil, puis rouvre le lien.</p>`:""}
    <button class="btn ghost" onclick="home()">← Accueil</button></div>`;
  if(role) return; // seul le rôle a changé : la vue reste en place
  window.scrollTo(0,0); focusScreen();
}
let potePorte = null; // le pote qui attend la création du joueur (newPlayer)
function poteEntre(k,neuve){
  const {C,role} = poteVu;
  if(neuve){ potePorte = poteNeuf(C,role); return newCareer(k); }
  slot = k; p = load(); if(!p) return home();
  // même pote, lien plus récent : vos souvenirs restent
  const old = p.pote?.id===C.id?p.pote:null;
  p.pote = old?{...old,...C,role,avec:old.role===role?old.avec:null}:poteNeuf(C,role);
  save(); resume(k);
}
