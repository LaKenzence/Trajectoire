// Trajectoire · Simulation de la saison, journal, Ballon d'Étoile, saison rapide, actualités
/* ============ Simulation de saison ============ */
function poisson(l){ let L=Math.exp(-l),k=0,q=1; do{k++;q*=Math.random();}while(q>L); return k-1; }
function ageGrowth(age){ return age<=19?R(3,7):age<=22?R(2,5):age<=26?R(0,3):age<=29?R(-1,1.5):age<=32?R(-3.5,-.5):R(-6,-2); }
function simRival(){
  const r = p.rival; if(!r||r.retired) return null;
  let g = ageGrowth(p.age); if(g>0) g = Math.min(g,Math.max(0,r.pot-r.lvl));
  r.lvl = clamp(Math.round(r.lvl+g),30,99);
  const diff = r.lvl-r.club.str, play = clamp(50+diff*3.5+(p.age<=18?20:p.age<=20?10:0),5,97);
  const apps = Math.round(R(30,38)*play/100), q = clamp(1+diff*.03,.3,2);
  const goals = poisson(apps*POS[p.pos].g*q), assists = poisson(apps*POS[p.pos].a*q), clean = p.pos==="GB"?poisson(apps*.3):0;
  let tr = chance(clamp((r.club.str-70)*.03,0,.45))?1:0, note = null;
  if(r.lvl>=COUNTRIES[r.country].nat-6&&p.age>=18) r.caps += RI(5,10);
  r.apps+=apps; r.goals+=goals; r.assists+=assists; r.clean+=clean; r.trophies+=tr; r.best = Math.max(r.best,r.lvl);
  if(r.lvl>r.club.str+3&&chance(.6)){ const nc = shuffle(CLUBS.filter(c=>c.str>r.club.str&&c.str<=r.lvl+6))[0]; if(nc){ r.club={...nc}; note = note||`a signé ${auC(nc.name)}`; } }
  if(p.age>=34&&(chance(.35)||p.age>=37)){ r.retired = true; note = "a annoncé sa retraite"; p.moments.push(`${p.year+1} · Son rival ${r.name} prend sa retraite`); }
  return {apps,goals,assists,clean,lvl:r.lvl,club:r.club.name,cc:r.club.country,note};
}
function simSeason(){
  const c = p.club, diff = p.lvl-c.str, M = p.tmp.match;
  const youth = p.age<=18?20:p.age<=20?10:0;
  let play = 50+diff*3.5+(p.moral-50)*.25+(p.form-50)*.3+p.tmp.play+(typeof concPlay==="function"?concPlay():0)+youth+(p.flags.cap?5:0)+((p.rel?.trust??50)-50)*.3;
  play = clamp(play,3,97);
  let avail = 1, injury = null;
  ensureQuals(); const cs = coachStyle();
  if(cs.young&&p.age<=21) play = clamp(play+cs.young,3,97);
  const injP = clamp((.1+(60-p.form)*.005+(p.age>30?.05:0)-(p.trait==="athl"?.05:0)-(has("acier")?.05:0)-qd("phy")*.004+(p.intens==="intense"?.05:p.intens==="doux"?-.04:0))*(defiOn("verre")?2:1),.03,defiOn("verre")?.7:.45);
  if(chance(injP+(p.flags.fragile?.08:0)+(p.flags.genouFragile?.06:0))){ avail = R(.45,.85); injury = pick(["Entorse de la cheville","Lésion aux ischios","Fracture du pied","Pubalgie","Élongation au mollet"]); }
  const apps = Math.max(1,Math.round(R(34,38)*play/100*avail));
  const starts = Math.round(apps*clamp(play/100+.1,0,1));
  let rating = 6.4+diff*.035+(p.moral-50)*.006+(p.form-50)*.004+(p.tmp.rating||0)+R(-.35,.35)*(p.trait==="inst"?1.8:1)*clamp(1-qd("men")*.02,.6,1.3)+(p.pos==="DEF"||p.pos==="GB"?qd("sig")*.012:0);
  rating = clamp(rating,5.2,9.2);
  const q = clamp(1+diff*.03+(rating-6.5)*.25,.3,2.2);
  const share = starts/Math.max(apps,1)*.6+.4;
  const qm = clamp(1+qd("sig")*.02,.7,1.35)*((p.pos==="ATT"||p.pos==="MIL")&&cs.goals?cs.goals:1);
  const goals = poisson(qm*apps*POS[p.pos].g*q*(p.trait==="inst"?1.2:1)*(has("finition")?1.15:1)*share)+(M?M.myG:0)+(p.tmp.ordG||0);
  const assists = poisson(qm*apps*POS[p.pos].a*q*(p.trait==="tech"?1.35:1)*(has("vision")?1.2:1)*share)+(M?M.myA:0)+(p.tmp.ordA||0);
  const clean = p.pos==="GB"?poisson(qm*apps*clamp(.15+(c.str-60)*.008+diff*.004,.08,.55)*(has("reflexes")?1.15:1)):0;
  // classement
  const impact = (rating-6.5)*3*(apps/38);
  const league = raceLeague(impact);
  league.sort((a,b)=>b.s-a.s);
  const rank = league.findIndex(x=>x.n===c.name)+1;
  const tr = [], lg = leagueOf(c), d2 = divOf(c.name)===2;
  if(rank===1) tr.push(d2?`Champion de deuxième division (${COUNTRIES[c.country].name})`:`Champion – ${lg}`);
  const cupName = `Coupe nationale (${COUNTRIES[c.country].name})`;
  if(p.tmp.cup===true) tr.push(cupName);
  else if(p.tmp.cup===undefined&&chance(clamp(.02+(c.str-60)*.004,.01,.13))) tr.push(cupName);
  // la Coupe des Champions se joue seulement si le club est qualifié (tirage en début de saison)
  const cdc = p.cdc?cdcPath(c,impact,p.tmp.cdc):null;
  if(cdc?.won) tr.push("Coupe des Champions");
  const goalC = clubObjective(c.str), obj = {t:goalC.t,ok:goalC.ok(rank)};
  // sélection
  const nat = COUNTRIES[p.country].nat, yEnd = p.year+1;
  let caps=0, ig=0, intl=null;
  const tournY = yEnd%4===2?"Championnat du Monde":yEnd%4===0?"Coupe Continentale":null;
  if(p.tmp.world!==undefined||(p.age>=18&&p.lvl+R(-3,3)+(p.tmp.nat||0)+natBias(rating)>=nat-7&&apps>=12)){
    caps = RI(4,9); ig = poisson(caps*POS[p.pos].g*.8);
    const tourn = tournY;
    // la finale déjà jouée comme match clé décide du tournoi ; sinon le tournoi se joue pendant l'été (tournoi.js)
    if(tourn&&p.tmp.world!==undefined){
      caps += RI(3,7);
      if(p.tmp.world){ intl = `${tourn} ${yEnd}`; tr.push(intl); }
      else intl = `${tourn} ${yEnd} : battu en finale`;
    } else if(tourn){ p.tourney = newTourney(tourn,yEnd); intl = `${tourn} ${yEnd} : ${listeOn()?"la liste tombe bientôt":"convoqué ✈️ (à jouer cet été)"}`; }
    if(p.caps===0) p.moments.push(`${p.year} · Première sélection avec ${pays(p.country)}`);
  }
  // les années de tournoi, le sélectionneur lit sa liste après le bilan (liste.js) : appelé ou pas, tu l'apprends là
  p.liste = null;
  if(tournY&&p.tmp.world===undefined&&listeDraw(!!caps,tournY,yEnd,apps,caps>0&&p.caps===0)&&!intl) intl = `${tournY} ${yEnd} : la liste tombe bientôt`;
  // distinctions
  // le Ballon d'Étoile se décide plus bas, par le vote (ballonVote)
  let star = false;
  // la révélation ne se gagne qu'une fois : on n'est révélé qu'une fois
  if(p.age<=21&&rating>=7.1&&apps>=20&&!p.trophies.some(t=>/^Révélation/.test(t.t))&&chance(.5)) tr.push(`Révélation de l'année ${yEnd}`);
  if(p.pos==="ATT"&&goals>=25&&rank<=5&&chance(.5)) tr.push(`Meilleur buteur – ${lg}`);
  // chaque poste a sa distinction individuelle, comme le titre de meilleur buteur pour les attaquants
  if(p.pos==="GB"&&clean>=12&&rank<=5&&chance(.5)) tr.push(`Gant d'or – ${lg}`);
  if((p.pos==="DEF"||p.pos==="MIL")&&rating>=7.35&&apps>=28&&rank<=5&&chance(.5)) tr.push(`Équipe type – ${lg}`);

  // évolution : âge, entourage, mode de vie
  const old = {lvl:p.lvl,form:p.form,moral:p.moral,rep:p.rep};
  const elan = elanSeason();
  let g = ageGrowth(p.age)+elan.g;
  if(p.trait==="athl"&&g<0) g*=.7;
  if(p.pos==="GB"&&g<0&&p.age<=36) g*=.8; // les gardiens déclinent plus tard
  if(has("acier")&&g<0) g*=.75;
  if(has("travail")&&p.age<=28&&p.lvl<p.pot) g+=1;
  if(g>0){ g*=.7+apps/38*.5; g+=(cs.growth||0)+(p.intens==="intense"?.5:0); if(p.life==="pro") g+=.6; if(p.ent==="coach"&&p.age<=27) g+=.6; g=Math.min(g,Math.max(0,p.pot-p.lvl)); }
  p.lvl = clamp(Math.round(p.lvl+g),20,99);
  // une saison de très haut niveau fait mentir les pronostics : le potentiel grimpe
  qualsSeason(p.lvl-old.lvl,apps);
  if(rating>=7.55&&apps>=20&&p.age<=29&&p.pot<99) p.pot = Math.min(99,p.pot+1);
  p.form = clamp(p.form+(78-p.form)*.5-(p.age>30?(p.age-30)*2:0)-(injury?8:0)-(p.life==="fete"?5:0)-(p.life==="star"?2:0)+(p.life==="pro"?3:0),10,100);
  // l'euphorie retombe : le moral se rapproche de l'humeur de la saison écoulée, pour que chaque choix qui le fait
  // bouger se sente encore (sans ça, il reste collé à 100 dès 20 ans)
  const mood = 50+(play-50)*.3+tr.length*6+(obj.ok?6:-6)+(p.trait==="lead"?3:0)+(p.life==="fete"?3:0)+(p.ent==="ami"?2:0)+familyMoral();
  p.moral = clamp(p.moral*.45+.55*clamp(mood,5,100),5,100);
  if(p.ent==="parent") p.moral = Math.max(p.moral,30);
  if(has("mental")) p.moral = Math.max(p.moral,35);
  if(p.rel) p.rel.trust = clamp(p.rel.trust+(rating-6.5)*12*(cs.trust||1)+(50-p.rel.trust)*.15+qd("lea")*.15,5,100);
  p.moral = clamp(p.moral+(cs.moral||0),5,100); if(p.intens==="doux") p.form = clamp(p.form+6,10,100);
  personaSeason();
  const repMul = (p.life==="star"?1.25:p.life==="discret"?.8:1)*(defiOn("solo")?.85:1);
  // la réputation ne s'empile pas à vie : chaque saison, elle se rapproche de ce que vaut ta saison. Une star le
  // reste en gagnant, un joueur qui décline est vite oublié, et les choix qui la font bouger gardent du poids.
  const seasonRep = 24+(rating-6.5)*25*Math.min(1,apps/30)+(c.str-70)*.8+tr.length*6+(caps?6:0)+(p.lvl-75)*1.5;
  p.rep = clamp(p.rep*.65+.35*clamp(seasonRep*repMul,5,100),0,100);
  let earn = p.salary*(1-agentOf().com)*(p.ent==="coach"?.92:1)+(p.life==="star"?p.rep*3:0);
  p.money += earn;
  const inv = investYear();
  p.caps += caps; p.intlGoals += ig;
  tr.forEach(t=>p.trophies.push({t,y:yEnd}));
  const firstTr = tr.length>0&&p.trophies.length===tr.length;
  if(injury){ p.moments.push(`${p.year} · ${injury}`); p.rehab = newRehab(injury); } else p.rehab = null;
  delete p.flags.fragile;
  if(goals>=30) p.moments.push(`${p.year} · Saison à ${goals} buts`);
  const rival = simRival();
  if(p.protege){ const q = p.protege; q.age++; q.lvl = clamp(Math.round(q.lvl+Math.min(ageGrowth(q.age),Math.max(0,q.pot-q.lvl))),40,99); if(p.flags.protOff&&q.club===p.club.name&&q.lvl>=76){ const big = CLUBS.filter(c=>c.name!==p.club.name&&c.str>=Math.min(84,q.lvl+2)); const same = big.filter(c=>c.country===p.club.country); const nc = pick(same.length?same:big); if(nc){ q.club = nc.name; p.moments.push(`${p.year+1} · Son protégé ${q.name} signe à ${nc.name}`); } } }
  if(tr.includes("Coupe des Champions")) setUne("Coupe des Champions",`${esc(c.name.toUpperCase())} SUR LE TOIT DU CONTINENT`,`${esc(p.name)} et les siens remportent la plus belle des coupes. La fête a duré jusqu'au matin.`,"coupe-champions",yEnd);
  else if(firstTr) setUne("Premier trophée",`${uneName()} SOULÈVE SON PREMIER TROPHÉE`,`${esc(tr[0])}. Le premier d'une longue liste ? À ${p.age} ans, tout le monde y croit.`,"tribunes",yEnd);
  const vote = ballonVote({rating,goals,assists,clean,apps,tr,rival});
  if(vote.myRank===1){
    star = true; tr.push(`Ballon d'Étoile ${yEnd}`); p.trophies.push({t:`Ballon d'Étoile ${yEnd}`,y:yEnd}); p.moments.push(`${yEnd} · Ballon d'Étoile !`);
    p.rep = clamp(p.rep+6,0,100); p.moral = clamp(p.moral+8,5,100);
    setUne(`Ballon d'Étoile ${yEnd}`,`${uneName()}, LE MONDE À SES PIEDS`,`À ${p.age} ans, ${esc(p.name)} est élu meilleur joueur de la planète. À ${esc(p.club.name)}, on ne parle que de ça.`,"ballon-etoile",yEnd);
  } else if(vote.rivalWon&&p.rival&&rival){
    const r = p.rival; r.stars++; r.trophies++; rival.note = "a remporté le Ballon d'Étoile"; p.moments.push(`${yEnd} · Son rival ${r.name} remporte le Ballon d'Étoile`);
  }
  const ballon = vote.show?vote:null;
  // objectif personnel et points de talent
  const goalOk = checkGoal(p.goal,{goals,clean,assists,apps,rating:rating.toFixed(2),caps,tr,match:M});
  if(goalOk){ p.rep = clamp(p.rep+4,0,100); p.moral = clamp(p.moral+6,0,100); p.tp = (p.tp||0)+1; p.goalsDone = (p.goalsDone||0)+1; }
  else if(goalOk===false) p.moral = clamp(p.moral-4,0,100);
  // le pari sur soi-même (dilemme « pariSaison ») : la prime tombe si l'objectif est atteint
  if(p.flags.pariObjectif){ delete p.flags.pariObjectif; if(goalOk){ const prime = Math.round(p.salary*2.2); p.money += prime; p.moments.push(`${p.year} · Pari gagné : prime de ${money(prime)} pour l'objectif atteint`); } }
  if(p.age<=19) p.tp = (p.tp||0)+1;
  if(tr.length) p.tp = (p.tp||0)+1;

  divVerdict(league.map(x=>x.n));
  const own = ownYear(), dNews = divNews();
  const table = league.map((x,i)=>({n:x.n,pos:i+1})).filter(x=>x.pos<=4||x.n===c.name);
  const full = fullTable(league), leaders = leagueLeaders(goals,assists,rival);
  const cal = seasonCalendar(full.find(x=>x.n===c.name),apps,goals+clean,injury);
  const coachNews = coachSeasonEnd(obj.ok);
  const proj = typeof projectEnd==="function"?projectEnd():null;
  p.last = {elan,proj,coachNews,full,leaders,cdc,cal,apps,starts,goals,assists,clean,rating:rating.toFixed(2),rank,tr,obj,caps,ig,intl,injury,match:M,rival,table,lg,star,ballon,d2,own,news:dNews.concat(worldShift(),worldNews()).slice(0,4),goal:p.goal?{t:p.goal.t,ok:goalOk}:null,
    d:{lvl:p.lvl-old.lvl,form:Math.round(p.form-old.form),moral:Math.round(p.moral-old.moral),rep:Math.round(p.rep-old.rep)},earn:Math.round(earn),inv};
  p.last.pote = typeof poteSeason==="function"?poteSeason(p.last,vote):null;
  p.last.conc = typeof concVerdict==="function"?concVerdict(p.last):null;
  p.seasons.push({y:`${p.year}-${String(yEnd).slice(2)}`,age:p.age,club:c.name,cc:c.country,apps,goals,assists,clean,rating:rating.toFixed(2),rank,lvl:p.lvl,tr:tr.length,...(d2?{div:2}:{})});
  clubSeason(c,tr.length,rating);
  storyCheck();
  phoneAfterSeason(p.last);
  liveAch();
}
function seasonScreen(){
  const L = p.last, c = p.club, r = L.rival;
  const ds = Object.entries(L.d).filter(([,v])=>v).map(([k,v])=>`<span class="${v>0?"up":"down"}">${LABELS[k]} ${v>0?"+":""}${v}</span>`).join("");
  const h = headline(L);
  render(`${tip("season")}<div class="muted">Bilan de la saison ${p.seasons.at(-1).y}</div>
  <button class="btn story-btn" onclick="seasonStoryOpen()">📖 Ta saison en 5 cartes</button>
  <div class="paper"><div class="mast"><span>Le Quotidien du Ballon</span><span>${p.year+1}</span></div><h3>${h[0]}</h3><p>${h[1]}</p></div>
  ${tabsHtml("season","Bilan de la saison",[
  ["resume","Résumé",`${L.calm?`<div class="card pace calm"><span class="pace-k">⏩ Saison de transition</span><p>${L.match?`Match clé : ${esc(L.match.title)} · <b>${L.match.score}${L.match.tab||""}</b>, ${{w:"une victoire",d:"un match nul",l:"une défaite"}[L.match.res]}${L.match.myG?`, avec ${L.match.myG} but${L.match.myG>1?"s":""} de toi`:""}.`:"Une saison sans histoires."}</p></div>`:""}
  ${typeof cfSeasonCard==="function"?cfSeasonCard(L):""}
  ${typeof concSeasonCard==="function"?concSeasonCard(L):""}
  ${divSeasonCard()}${ownSeasonCard(L.own)}
  ${typeof poteSeasonCard==="function"?poteSeasonCard(L,"resume"):""}
  ${elanCard(L)}
  ${storyCard()}
  ${L.tr.length?`<div class="card celebrate"><div class="tr-anim" aria-hidden="true"></div>${L.tr.map(t=>`<div class="trophy" style="font-size:1.1rem">🏆 ${t}</div>`).join("")}</div>`:""}
  <div class="card"><div class="recap-hero">${crest(c,50)}<div class="rh-name"><span class="muted">${esc(L.lg)}</span><h2>${esc(c.name)}</h2></div><div class="rank"><b>${ordHtml(L.rank)}</b><span>au classement</span></div></div>
    <div class="stats">
      <div class="stat"><b>${L.apps}</b><span>matchs (${L.starts} tit.)</span></div>
      ${p.pos==="GB"?`<div class="stat"><b>${L.clean}</b><span>clean sheets</span></div>`:`<div class="stat"><b>${L.goals}</b><span>buts</span></div>`}
      <div class="stat"><b>${L.assists}</b><span>passes déc.</span></div>
      <div class="stat"><b>${L.rating}</b><span>note moyenne</span></div>
    </div>
    ${L.full?"":L.table?`<table class="mini" style="margin-top:10px"><tr><th>#</th><th>${esc(L.lg)}</th></tr>${L.table.map(x=>`<tr class="${x.n===c.name?"me":""}"><td>${x.pos}</td><td>${esc(x.n)}</td></tr>`).join("")}</table>`:""}
    ${L.match?.mr?`<p>⚽ Match clé : ${esc(L.match.title)} — <b>${L.match.score}</b>${L.match.tab} · ta note ${L.match.mr}</p>`:""}
    ${L.goal?`<p>🎯 Ton objectif : <b>${esc(L.goal.t)}</b> — ${L.goal.ok?'<span style="color:var(--good)">réussi ✓ (+1 point de talent)</span>':'<span style="color:var(--bad)">manqué ✗</span>'}</p>`:""}
    <p>Objectif du club : <b>${L.obj.t}</b> — ${L.obj.ok?'<span style="color:var(--good)">atteint ✓</span>':'<span style="color:var(--bad)">manqué ✗</span>'}</p>
    ${L.injury?`<p>🩹 Blessure : ${L.injury}</p>`:""}${L.coachNews?`<p>📋 ${esc(L.coachNews)}</p>`:""}
    ${L.caps?`<p>${flag(p.country)} Sélection : ${L.caps} matchs, ${nPl(L.ig,"but")}${L.intl?` · ${L.intl}`:""}</p>`:L.intl?`<p>${flag(p.country)} ${L.intl}</p>`:""}
    <p class="muted" style="margin-bottom:0">Revenus de la saison : ${money(L.earn)}${agentOf().com?` (après ${Math.round(agentOf().com*100)} % pour ton agent)`:""}${L.inv?` · placements : <b style="color:${L.inv>0?"var(--good)":"var(--bad)"}">${L.inv>0?"+":"−"}${money(Math.abs(L.inv))}</b>`:""}</p>
    <div class="delta">${ds}</div>
    ${L.proj?`<p class="proj-end">${L.proj.i} <b>Projet de la saison · ${esc(L.proj.n)}</b><br>${esc(L.proj.t)}</p>${L.proj.d.length?`<div class="delta">${deltaHtml(L.proj.d)}</div>`:""}`:""}
    ${L.d.moral<=-6||L.d.rep<=-5?`<p class="muted" style="margin:6px 0 0;font-size:.85rem">${[L.d.moral<=-6?"L'euphorie retombe : ton moral suit la saison que tu viens de vivre.":"",L.d.rep<=-5?"On oublie vite : ta réputation suit ce que tu montres sur le terrain.":""].filter(Boolean).join(" ")}</p>`:""}
  </div>`],
  ["classement","Classement",L.full?standingsHtml(L):""],
  ["matchs","Matchs",`${L.cdc?cdcHtml(L.cdc):""}${L.cal?calendarHtml(L.cal):""}`],
  ["monde","Monde",`${r?`<div class="card"><h3>⚔️ Ton rival : ${esc(p.rival.name)} ${flag(p.rival.country)}</h3>
    <div class="vs"><b class="${p.lvl>=r.lvl?"w":""}">${p.lvl}</b><span class="lbl">niveau</span><b class="${r.lvl>p.lvl?"w":""}">${r.lvl}</b>
    ${p.pos==="GB"?`<b class="${L.clean>=r.clean?"w":""}">${L.clean}</b><span class="lbl">clean sheets</span><b class="${r.clean>L.clean?"w":""}">${r.clean}</b>`:`<b class="${L.goals>=r.goals?"w":""}">${L.goals}</b><span class="lbl">buts</span><b class="${r.goals>L.goals?"w":""}">${r.goals}</b>`}
    <b>${L.assists}</b><span class="lbl">passes</span><b>${r.assists}</b></div>
    <p class="muted" style="margin:8px 0 0">${flag(r.cc)} ${esc(r.club)}${r.note?` · <b style="color:var(--text)">Il ${r.note}.</b>`:""}</p></div>`:""}
  ${typeof poteSeasonCard==="function"?poteSeasonCard(L,"monde"):""}
  ${L.ballon?ballonHtml(L.ballon):""}
  ${L.ballon&&L.ballon.myRank<=5?`<button class="btn" style="text-align:center" onclick="ceremonyOpen()">🎬 Revoir la cérémonie du Ballon d'Étoile</button>`:""}
  ${L.news?newsHtml(L.news):""}`,!!(r?.note||L.ballon)]
  ])}
  <button class="btn primary" onclick="seasonNext()">${seasonNextLabel()}</button>`);
  if(L.tr.length){ playLottie("trophee",document.querySelector(".tr-anim"),false); if(!ui.confettiShown){ ui.confettiShown = true; confetti(); } }
  // nommé au Ballon d'Étoile : la cérémonie s'ouvre d'elle-même, une seule fois
  if(L.ballon&&L.ballon.myRank<=5&&!L.ballonSeen&&!ui.quick){ L.ballonSeen = true; L.storySeen = true; save(); ceremonyOpen(); }
  else if(!L.storySeen&&!ui.quick){ L.storySeen = true; save(); seasonStoryOpen(); }
}

/* ============ Journal de la saison ============ */
function headline(L){
  const n = p.name.split(" ").pop(), c = p.club.name;
  if(L.star) return [`${n}, roi du monde`,`Le Ballon d'Étoile récompense une saison hors norme : ${L.goals} buts, ${L.assists} passes décisives.`];
  if(L.intl&&L.tr.includes(L.intl)) return [`${cap1(pays(p.country))} sur le toit ${/Monde/.test(L.intl)?"du monde":"du continent"} !`,`${n} et les siens soulèvent le trophée. Un pays entier dans la rue.`];
  if(L.rank===1) return [`${c} champion, ${n} en héros`,`Le titre de ${L.lg} se fête toute la nuit.`];
  if(L.match?.res==="w"&&L.match.title.startsWith("Finale")) return [`La coupe pour ${c} !`,`Score final ${L.match.score}${L.match.tab}. ${n} noté ${L.match.mr}.`];
  if(L.injury&&L.apps<15) return [`Coup dur pour ${n}`,`${L.injury} : une saison presque blanche.`];
  if(L.goals>=25) return [`${n}, la machine à buts`,`${L.goals} réalisations cette saison. Les défenses tremblent.`];
  if(L.rival?.note?.includes("Ballon")) return [`${p.rival.name} sacré, ${n} dans l'ombre`,`Le rival de toujours prend une longueur d'avance.`];
  if(+L.rating>=7.4) return [`${n} éblouit la ${L.lg}`,`Note moyenne de ${L.rating} : une saison de patron.`];
  if(L.apps<8) return [`Où est passé ${n} ?`,`Seulement ${nPl(L.apps,"apparition")}. Le banc lui colle à la peau.`];
  if(p.divEv?.k==="descente") return [`${c} descend en deuxième division`,`Dixième et dernier. La ville s'est réveillée sans faire de bruit.`];
  if(p.divEv?.k==="montee"&&L.rank>1) return [`${c} monte en première division`,`La ville n'a pas dormi. ${n} non plus.`];
  if(!L.obj.ok&&L.rank>=9) return [`${c} au fond du trou`,`Saison cauchemar : ${L.rank}e place.`];
  if(+L.rating<6.2) return [`${n} en panne`,`Note moyenne de ${L.rating}. Les supporters attendent mieux.`];
  if(p.age<=19&&L.apps>=15) return [`${n}, la pépite qui monte`,`Déjà ${L.apps} matchs à ${p.age} ans. Les recruteurs prennent des notes.`];
  return [`Saison honnête pour ${n}`,`${L.rank}${L.rank===1?"er":"e"} avec ${leC(c)}, ${L.apps} matchs, note moyenne de ${L.rating}.`];
}

/* ============ Cérémonie du Ballon d'Étoile ============ */
// Toi, ton rival et quatre stars du moment, notés sur la même échelle : le niveau, la saison (note, buts ou passes,
// arrêts), les trophées, et une part de hasard. Le premier gagne, que ce soit toi ou un autre.
// Les défenseurs et les gardiens, moins mis en avant par les votants, sont un peu aidés par leurs notes et leurs arrêts.
function ballonVote(s){
  const yEnd = p.year+1, codes = Object.keys(COUNTRIES), POSN = ["ATT","MIL","DEF","GB"];
  const T = s.tr.join(" | ");
  const titles = (/Coupe des Champions/.test(T)?4:0)+(/Championnat du Monde/.test(T)?4:/Coupe Continentale/.test(T)?2.5:0)+(/Champion –/.test(T)?1.5:0)+(/Coupe nationale/.test(T)?.5:0);
  const prod = p.pos==="ATT"?(s.goals-20)*.2:p.pos==="MIL"?(s.goals+s.assists-20)*.12:p.pos==="DEF"?(s.rating-7)*3+.5:(s.clean-12)*.25+(s.rating-7)*3+1;
  // les votants se lassent un peu de couronner toujours le même
  const already = p.trophies.filter(x=>x.t.startsWith("Ballon")).length;
  const parts = {niveau:p.lvl,saison:(s.rating-7)*7,prod,titres:titles,banc:s.apps<25?-10:0,lassitude:-already*2};
  const mine = parts.niveau+parts.saison+parts.prod+parts.titres+parts.banc+parts.lassitude+R(-2.5,2.5);
  /** @type {any[]} */
  const cands = [{n:p.name,c:p.country,club:p.club.name,me:true,s:mine}];
  const r = p.rival;
  if(r&&!r.retired&&s.rival) cands.push({n:r.name,c:r.country,club:r.club.name,rival:true,s:r.lvl+(r.club.str-80)*.25+R(-3,6)});
  const pt = typeof poteVote==="function"?poteVote():null; if(pt) cands.push(pt);
  for(let i=0;i<4;i++){
    const h = hashStr("etoile"+yEnd+i), big = CLUBS.filter(c=>c.str>=82);
    cands.push({n:FIRST[h%FIRST.length]+" "+LAST[(h>>>7)%LAST.length],c:codes[(h>>>3)%codes.length],club:big[(h>>>11)%big.length].name,pos:POSN[(h>>>5)%4],s:95+(h%100)/9+R(-3,3)});
  }
  cands.sort((a,b)=>b.s-a.s);
  const myRank = cands.findIndex(x=>x.me)+1;
  // tu ne gagnes qu'avec une vraie saison de classe mondiale
  if(myRank===1&&(p.lvl<88||s.apps<25)){ const me = cands.shift(); cands.splice(1,0,me); }
  const rank = cands.findIndex(x=>x.me)+1;
  // pourquoi : ce qui t'a porté, ce qui t'a manqué, et l'écart avec le vainqueur
  const meC = cands.find(x=>x.me), win = cands[0];
  const why = {parts:{saison:Math.round(parts.saison*10)/10,prod:Math.round(prod*10)/10,titres:titles,banc:parts.banc,lassitude:parts.lassitude},gap:rank===1?Math.round((meC.s-cands[1].s)*10)/10:Math.abs(Math.round((win.s-meC.s)*10)/10),lowLvl:rank!==1&&p.lvl<88,fewApps:rank!==1&&myRank===1&&p.lvl>=88};
  return {top:cands.slice(0,5),myRank:rank,year:yEnd,rivalWon:!!cands[0].rival,show:p.lvl>=80||!!cands[0].rival||!!cands[0].pote,why};
}
// l'explication du vote, en une ligne : ce qui t'a fait gagner ou ce qui t'a manqué
function ballonWhy(B){
  const w = B.why; if(!w) return "";
  const fr = v=>String(v).replace(".",","), sgn = v=>(v>0?"+":"")+fr(v), P = w.parts, items = [];
  items.push(`saison ${sgn(P.saison)}`);
  items.push(`${p.pos==="ATT"?"buts":p.pos==="MIL"?"buts et passes":p.pos==="GB"?"arrêts":"défense"} ${sgn(P.prod)}`);
  if(P.titres) items.push(`trophées +${fr(P.titres)}`);
  if(P.banc) items.push(`trop peu de matchs ${P.banc}`);
  if(P.lassitude) items.push(`lassitude des votants ${P.lassitude}`);
  const lead = B.myRank===1?`🗳️ Tu l'emportes avec ${fr(w.gap)} point${w.gap>=2?"s":""} d'avance.`:w.lowLvl?`🗳️ Il faut au moins 88 de niveau pour être sacré.`:w.fewApps?`🗳️ Les votants te plaçaient en tête, mais il faut au moins 25 matchs dans la saison pour être sacré.`:`🗳️ Il t'a manqué ${fr(w.gap)} point${w.gap>=2?"s":""}${P.titres<4?" : une Coupe des Champions ou un titre mondial aurait pu tout changer":""}.`;
  return `<p class="ballon-why">${lead}<br><small class="muted">Ton vote : niveau ${p.lvl} · ${items.join(" · ")}</small></p>`;
}
function ballonHtml(B){
  const medal = ["🥇","🥈","🥉"];
  return `<div class="card podium"><h3>🌟 Ballon d'Étoile ${B.year}</h3>
    ${[2,1,0].map((i,j)=>{ const x = B.top[i]; return `<div class="pl ${x.me?"me":""}" style="animation-delay:${.4+j*.8}s"><span class="md">${medal[i]}</span>${flag(x.c)} <b>${esc(x.n)}</b>${x.me?" (toi)":x.rival?" ⚔️ ton rival":x.pote?" 🤝 ton pote":""}<small>${esc(x.club)}</small></div>`; }).join("")}
    ${B.myRank>3?`<p class="muted" style="margin:8px 0 0">Tu termines ${B.myRank}e du vote.</p>`:""}${ballonWhy(B)}</div>`;
}

/* ============ Saison rapide ============ */
function fxValue(fx){
  if(!fx) return 0;
  const w = {lvl:4,pot:2,form:.3,moral:.3,rep:.5,play:.35,trust:.3,nat:.2};
  let v = 0;
  for(const k in w) if(typeof fx[k]==="number") v += fx[k]*w[k];
  if(typeof fx.money==="number") v += fx.money*.01;
  if(fx.conc&&fx.conc.adv) v += fx.conc.adv*.3; // la place face au concurrent
  if(fx.retire) v -= 100;
  return v;
}
function bestChoice(e){
  let bi = 0, bv = -1e9;
  e.ch.forEach((c,i)=>{
    if(c.cond&&!c.cond()) return;
    let v;
    if(c.risk){
      const pr = clamp((typeof c.risk.p==="function"?c.risk.p():c.risk.p)*(p.hard?.85:1)+(has(EVENT_TALENT[e.id])?.15:0),0,1);
      v = pr*fxValue(c.risk.good)+(1-pr)*fxValue(c.risk.bad);
    } else v = fxValue(c.fx);
    if(v>bv){ bv = v; bi = i; }
  });
  return bi;
}
function quickSeason(){
  const so = soundOn; soundOn = false; ui.quick = true;
  let guard = 0, paused = false;
  while(guard++<80&&!p.retired&&["goal","event","match","ordinaire"].includes(p.phase)){
    if(p.urgent){ urgentAnswer(0); continue; }
    if(p.phase==="goal"){ if(!p.goalOpts) p.goalOpts = goalOptions(); setGoal(0); continue; }
    if(p.phase==="event"){
      if(!p.curEv) eventScreen();
      const e = EVENTS.find(x=>x.id===p.curEv);
      if(e.seedOnly){ paused = true; break; }
      choose(bestChoice(e)); continue;
    }
    const m = p.match;
    if(m.awaitTactic) setTactic(m.us>m.them?"def":m.us<m.them?"att":"eq");
    else if(m.talk) matchTalk(bestTalk(m));
    else if(m.pending) matchNext();
    else { const a = matchActions()[m.tpl[m.step]]; let bi = 0, bv = -1; a.o.forEach((o,i)=>{ const q = o.p+talentBonus(o.t); if(q>bv){ bv = q; bi = i; } }); matchPick(bi); }
  }
  soundOn = so; ui.quick = false;
  document.querySelectorAll(".confetti").forEach(x=>x.remove());
  if(paused) ui.toast = `<div class="seed">⏸️ Saison rapide en pause : un écho du passé attend ta décision.</div>`;
  route();
}
const quickBtn = ()=>`<button class="btn ghost" onclick="quickSeason()">⏩ Saison rapide<small>Le jeu choisit pour toi jusqu'au bilan de la saison</small></button>`;

/* ============ Fil d'actualité du football ============ */
function worldNews(){
  const star = ()=>pick(FIRST)+" "+pick(LAST), big = CLUBS.filter(c=>c.str>=80), any = ()=>pick(CLUBS);
  const a = pick(big), b = pick(big.filter(c=>c.name!==a.name)), c = any(), lg = COUNTRIES[c.country].league;
  const pool = [
    `Transfert record : ${star()} quitte ${leC(a.name)} pour ${leC(b.name)} contre ${RI(90,190)} M€.`,
    `${LeC(c.name)} remporte la ${lg} pour la ${RI(2,31)}e fois de son histoire.`,
    `${star()} annonce sa retraite à ${RI(34,40)} ans, après ${RI(600,900)} matchs.`,
    `L'entraîneur ${duC(any().name)} est limogé après ${RI(5,9)} défaites de suite.`,
    `Insolite : un gardien marque de ${RI(60,95)} mètres en ${COUNTRIES[pick(Object.keys(COUNTRIES))].league}.`,
    `${star()}, 17 ans, devient le plus jeune buteur de l'histoire ${duC(any().name)}.`,
    `${LeC(any().name)} inaugure un stade de ${RI(40,80)} 000 places.`,
    `${star()} suspendu ${RI(2,6)} matchs pour un geste d'humeur envers l'arbitre.`,
    `${COUNTRIES[pick(Object.keys(COUNTRIES))].name} change de sélectionneur avant le prochain tournoi.`,
    `${LeC(any().name)}, promu, termine sur le podium. Le conte de fées de la saison.`
  ];
  return shuffle(pool).slice(0,3);
}
const newsHtml = n=>`<div class="card news"><h3>🌐 Dans le monde du foot</h3><ul class="log">${n.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`;

/* ============ Calendrier : la saison match par match ============ */
// les journées du championnat, tirées de la ligne de ton club au classement final (mêmes victoires, nuls, défaites
// et points), avec tes matchs joués et tes buts (ou clean sheets). Tes matchs de coupe ne sont pas des journées.
function seasonCalendar(row,apps,mine,injury){
  const N = row.w+row.d+row.l, pts = row.pts;
  apps = Math.min(apps,N);
  const res = shuffle([...Array(row.w).fill("w"),...Array(row.d).fill("d"),...Array(row.l).fill("l")]);
  // blessure : une période d'absence d'un seul tenant ; sinon les matchs sans toi sont éparpillés (banc, rotation)
  let played = new Array(N).fill(false);
  if(injury&&apps<N){ const miss = N-apps, start = RI(Math.min(4,apps),apps); played = played.map((_,i)=>i<start||i>=start+miss); }
  else shuffle([...Array(N).keys()]).slice(0,apps).forEach(i=>played[i] = true);
  const cal = res.map((r,i)=>({r,on:played[i],g:0,inj:injury&&!played[i]}));
  const mine0 = cal.filter(c=>c.on);
  // un clean sheet ne tombe jamais un soir de défaite ; un but, rarement
  const notLost = mine0.filter(x=>x.r!=="l"), gk = p.pos==="GB";
  for(let k=0;k<mine;k++){ const pool = gk?notLost.filter(x=>!x.g):notLost.length&&chance(.75)?notLost:mine0; if(!pool.length) break; pick(pool).g++; }
  let best = 0, cur = 0; for(const c of cal){ cur = c.r==="w"?cur+1:0; best = Math.max(best,cur); }
  return {days:cal,pts,best};
}
function calendarHtml(C){
  const gk = p.pos==="GB", lbl = {w:"Victoire",d:"Nul",l:"Défaite"};
  return `<div class="card"><h3>📅 Ta saison match par match</h3>
    <div class="cal" role="list">${C.days.map((c,i)=>`<span role="listitem" class="cal-d ${c.r}${c.on?"":" off"}" style="animation-delay:${i*25}ms" title="J${i+1} · ${lbl[c.r]}${c.on?(c.g?` · ${gk?"🧤":"⚽"}×${c.g}`:""):c.inj?" · blessé":" · sans toi"}">${c.on?(c.g?(gk?"🧤":"⚽").repeat(Math.min(2,c.g)):""):c.inj?"🩹":"·"}</span>`).join("")}</div>
    <p class="muted" style="margin:8px 0 0;font-size:.85rem">${C.pts} points · plus longue série : ${C.best} victoire${C.best>1?"s":""} · <span class="cal-key"><i class="w"></i>victoire <i class="d"></i>nul <i class="l"></i>défaite</span></p></div>`;
}
