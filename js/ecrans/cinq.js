// Trajectoire · Les 5 du jour : cinq gestes à réussir, les mêmes pour tout le monde, un seul essai, deux minutes.
// Un nouveau tirage chaque jour (heure du joueur). Le résultat se partage en cinq carrés, sans dévoiler les épreuves,
// et une série compte les jours joués d'affilée. Tout reste dans le navigateur : localStorage « trajectoire_cinq ».
const CINQ_MIN = ["12'","34'","58'","76'","90+3'"];
// une famille par moment du match : on défend, on construit, on attaque, et ça finit toujours sur un coup de pied arrêté
const CINQ_POOL = [["passe","transversale"],["tacle","tete_def","aerien"],["dribble","tete"],["frappe","fksave","save"],["shoot","fk"]];
// la difficulté monte d'un geste à l'autre
const CINQ_SKILL = [.72,.64,.56,.48,.42], CINQ_PRESS = [.05,.15,.25,.4,.55];
const CINQ_J1 = Date.UTC(2026,11,22);
const cinqDayMs = d=>{ const [y,m,j] = d.split("-").map(Number); return Date.UTC(y,m-1,j); };
const cinqNum = d=>Math.max(1,Math.round((cinqDayMs(d)-CINQ_J1)/864e5)+1);
// le programme du jour, tiré de la date seule : jamais du hasard de la partie en cours
function cinqPlan(d){
  // brassage final : le bit de poids faible de hashStr suit la parité des caractères, tous les tirages iraient de pair
  const h = i=>{ let x = hashStr(`cinq:${d}:${i}`); x = Math.imul(x^x>>>16,2246822507); x = Math.imul(x^x>>>13,3266489909); return (x^x>>>16)>>>0; };
  const big = CLUBS.filter(c=>c.str>=74&&!c.d2);
  const us = big[h(10)%big.length], others = big.filter(c=>c.country===us.country&&c.name!==us.name), pool = others.length?others:big.filter(c=>c.name!==us.name);
  return {kinds:CINQ_POOL.map((l,i)=>l[h(i)%l.length]),us,them:pool[h(11)%pool.length],weather:["Grand soleil","Pluie battante","Nuit claire","Neige"][h(12)%4]};
}
function cinqLoad(){
  try{ return Object.assign({days:{},streak:0,best:0,last:null,n:0,perfect:0,dist:[0,0,0,0,0,0]},JSON.parse(localStorage.getItem("trajectoire_cinq"))||{}); }
  catch(e){ return {days:{},streak:0,best:0,last:null,n:0,perfect:0,dist:[0,0,0,0,0,0]}; }
}
function cinqSave(s){
  // les deux dernières semaines suffisent : le reste est compté dans les totaux
  Object.keys(s.days).sort().slice(0,-14).forEach(d=>delete s.days[d]);
  try{ localStorage.setItem("trajectoire_cinq",JSON.stringify(s)); }catch(e){}
}
const cinqScore = r=>r.filter(Boolean).length;
// la série tient encore si le dernier jour joué est aujourd'hui ou hier
const cinqStreak = (s,d=today())=>s.last&&cinqDayMs(d)-cinqDayMs(s.last)<=864e5?s.streak:0;
// note un résultat ; au cinquième, met à jour la série, les totaux et les succès
function cinqRecord(d,ok){
  const s = cinqLoad(), day = s.days[d] = s.days[d]||{r:[]};
  if(day.r.length>=5) return s;
  day.r.push(!!ok); delete day.lock;
  if(day.r.length===5){
    const pts = cinqScore(day.r);
    s.streak = s.last&&cinqDayMs(d)-cinqDayMs(s.last)===864e5?s.streak+1:1;
    s.best = Math.max(s.best,s.streak); s.last = d; s.n++; s.dist[pts]++; if(pts===5) s.perfect++;
  }
  cinqSave(s);
  if(day.r.length===5) cinqAch(s);
  return s;
}
// les succès du Panthéon liés aux 5 du jour se débloquent tout de suite (ils comptent pour la panoplie)
function cinqAch(s){
  const h = loadHof(); let fresh = false;
  for(const [id,ok] of /** @type {[string,boolean][]} */ ([["cinq",s.perfect>0],["serie7",s.best>=7]])) if(ok&&!h.ach[id]){ h.ach[id] = true; fresh = true; }
  if(fresh) saveHof(h);
}

/* ============ Écrans ============ */
const cinqPips = (r,cur=-1)=>`<div class="cinq-pips" role="img" aria-label="${t("{0} sur 5",[cinqScore(r)])}">${CINQ_MIN.map((m,i)=>`<span class="${i<r.length?(r[i]?"ok":"ko"):i===cur?"cur":""}">${i<r.length?ic(r[i]?"check":"x"):`<i>${i+1}</i>`}</span>`).join("")}</div>`;
// la carte de l'accueil : à jouer, en cours, ou le résultat du jour
function cinqCard(){
  const d = today(), s = cinqLoad(), r = s.days[d]?.r||[], done = r.length===5, st = cinqStreak(s,d);
  return `<button class="cinq-card${done?" done":""}" onclick="cinqScreen()">
    <span class="cinq-head"><b>Les 5 du jour</b>${st?`<em>🔥 ${t(st>1?"{0} jours":"{0} jour",[st])}</em>`:""}</span>
    ${cinqPips(r,r.length)}
    <small>${done?`<span>${t("{0}/5 aujourd'hui",[cinqScore(r)])}</span> · <span>Reviens demain</span>`:r.length?"<span>Ta série de gestes t'attend</span>":"<span>5 gestes, 2 minutes, un seul essai</span>"}</small></button>`;
}
let cinqTimer = 0;
function cinqScreen(){
  p = null; unseed(); clearInterval(cinqTimer);
  if(typeof Stade3D!=="undefined") Stade3D.load();
  const d = today(), P = cinqPlan(d), s = cinqLoad(), day = s.days[d], r = day?.r||[];
  if(r.length===5) return cinqEnd(d);
  const st = cinqStreak(s,d);
  $("#app").innerHTML = `<div class="fade cinq" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">${t("Les 5 du jour · n° {0}",[cinqNum(d)])}</div><h1>Cinq gestes, un seul essai</h1>
    <p class="story">Un match, cinq moments. Les mêmes pour tout le monde, de plus en plus durs. Demain, tout change.</p>
    <div class="card cinq-match"><div class="cinq-teams"><span>${crest(P.us,46)}<b>${esc(P.us.name)}</b></span><i>–</i><span>${crest(P.them,46)}<b>${esc(P.them.name)}</b></span></div>${cinqPips(r,r.length)}
      ${st?`<p class="cinq-streak">🔥 ${t(st>1?"Série en cours : {0} jours":"Série en cours : {0} jour",[st])}</p>`:""}</div>
    <button class="btn primary big" onclick="cinqPlay('${d}')">${ic("play")}<span>${r.length?"Reprendre":"C'est parti"}</span></button>
    <p class="muted" style="font-size:.85rem;text-align:center">Quitter pendant un geste le compte comme manqué.</p>
    <button class="btn ghost" onclick="home()">← Accueil</button></div>`;
  window.scrollTo(0,0); focusScreen();
}
let cinqBusy = false;
async function cinqPlay(d){
  if(cinqBusy) return;
  const s = cinqLoad(), day = s.days[d] = s.days[d]||{r:[]}, i = day.r.length;
  if(i>=5) return cinqEnd(d);
  // un geste commencé puis quitté (page rechargée) est perdu, comme en carrière
  if(day.lock){ cinqRecord(d,false); return cinqStep(d,false,true); }
  const P = cinqPlan(d), k = P.kinds[i];
  cinqBusy = true;
  try{
    if(!await miniBrief(k,MINIS[k].n,"",{simLabel:"← Pas maintenant",eyebrow:t("Les 5 du jour · {0} sur 5",[i+1])})) return;
    day.lock = 1; cinqSave(s);
    const us = clubColors(P.us.name), kit = awayKit(us,clubColors(P.them.name));
    const base = {skill:CINQ_SKILL[i],pressure:CINQ_PRESS[i],title:MINIS[k].n,sub:t("{0} · geste {1} sur 5",[CINQ_MIN[i],i+1]),number:10,look:loadLook(),weather:P.weather,noSkip:true,
      us:{name:P.us.name,short:P.us.name.split(" ").pop(),a:us.a,b:us.b},them:{name:P.them.name,short:P.them.name.split(" ").pop(),a:kit.a,b:kit.b}};
    const res = await (DUEL_KINDS.includes(k)?Duel.play({...base,kind:k}):Penalty.play({...base,mode:k,youGK:k==="save"||k==="fksave"}));
    recordMini(k,res.success); cinqRecord(d,res.success); cinqStep(d,res.success);
  } finally { cinqBusy = false; }
}
// entre deux gestes : où tu en es, et la suite d'un seul appui
function cinqStep(d,ok,left){
  const r = cinqLoad().days[d].r, i = r.length, k = cinqPlan(d).kinds[i-1];
  if(i>=5) return cinqEnd(d,true);
  $("#app").innerHTML = `<div class="fade cinq cinq-step" tabindex="-1">
    <p class="brief-eyebrow">${CINQ_MIN[i-1]} · ${esc(t(MINIS[k].n))}</p><h1 class="${ok?"ok":"ko"}">${ok?"Réussi !":"Raté…"}</h1>
    ${cinqPips(r,i)}
    <p class="story">${left?"La partie a été quittée pendant le geste : il compte comme manqué.":i===4?"Temps additionnel. Il reste un geste, le plus dur.":cinqScore(r)===i?"Sans-faute jusqu'ici. Ne regarde pas en bas.":cinqScore(r)?"Le match n'est pas fini.":"Rien n'est perdu. On relève la tête."}</p>
    <button class="btn primary big" onclick="cinqPlay('${d}')">${ic("play")}<span>Geste suivant</span></button>
    <button class="btn ghost" onclick="home()">Continuer plus tard</button></div>`;
  window.scrollTo(0,0); /** @type {HTMLElement} */ ($("#app .btn.primary"))?.focus({preventScroll:true});
}
const CINQ_VERDICT = [["Jour sans","Ça arrive aux plus grands. Demain, c'est un autre match."],["Entrée discrète","Un geste réussi, et des regrets. Tu connais le chemin."],["Du mieux","Deux sur cinq : il manque un soupçon de sang-froid."],["Solide","Plus d'une fois sur deux. Le coach prend des notes."],["Homme du match","À un geste de la perfection. Celui-là va te trotter dans la tête."],["Sans-faute","Cinq sur cinq. Il n'y a rien à ajouter."]];
function cinqEnd(d,fresh){
  const s = cinqLoad(), r = s.days[d].r, n = cinqScore(r), P = cinqPlan(d), max = Math.max(1,...s.dist), h = fresh?loadHof():null;
  const news = fresh?[n===5&&s.perfect===1?"cinq":"",s.streak===7&&s.best===7?"serie7":""].filter(id=>id&&h.ach[id]).map(id=>ACH.find(a=>a.id===id)):[];
  $("#app").innerHTML = `<div class="fade cinq" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">${t("Les 5 du jour · n° {0}",[cinqNum(d)])}</div>
    <div class="card cinq-res${n>=4?" celebrate":""}"><div class="cinq-score"><b>${n}</b><span>/5</span></div><h2>${CINQ_VERDICT[n][0]}</h2><p>${CINQ_VERDICT[n][1]}</p>${cinqPips(r)}
      <button class="btn primary" onclick="cinqShare(this,'${d}')">📤 Défier mes amis</button></div>
    ${news.map(a=>`<div class="card celebrate"><div class="ach new"><span class="i">${a.i}</span><div><b>${a.n}</b><small>${a.d}</small></div></div></div>`).join("")}
    ${ligueBloc()}
    <div class="train-tally"><span><b>${cinqStreak(s,d)}</b>série en cours</span><span><b>${s.best}</b>meilleure série</span><span><b>${s.perfect}</b>sans-faute</span></div>
    <div class="card"><h3>Tes résultats</h3><div class="cinq-dist">${s.dist.map((x,i)=>({x,i})).reverse().map(({x,i})=>`<span>${i}/5</span><i class="${i===n?"me":""}" style="width:${Math.max(8,x/max*100)}%">${x}</i>`).join("")}</div></div>
    <div class="card"><h3>Le match du jour</h3><ul class="cinq-list">${P.kinds.map((k,i)=>`<li class="${r[i]?"ok":"ko"}"><small>${CINQ_MIN[i]}</small><span>${MINIS[k].n}</span>${ic(r[i]?"check":"x")}</li>`).join("")}</ul></div>
    <p class="cinq-next">Prochain match dans <b id="cinqNext"></b></p>
    <button class="btn" onclick="trainingScreen()">🏋️ Travailler mes gestes à l'entraînement</button>
    <button class="btn ghost" onclick="home()">← Accueil</button></div>`;
  window.scrollTo(0,0); focusScreen();
  if(fresh&&n===5) confetti();
  // fini après minuit : le match suivant est déjà là, on laisse quand même lire le résultat
  if(today()!==d){ $(".cinq-next").innerHTML = `<button class="btn" onclick="cinqScreen()">Le match suivant est arrivé</button>`; return; }
  const tick = ()=>{
    const el = $("#cinqNext"); if(!el) return clearInterval(cinqTimer);
    if(today()!==d) return cinqScreen();
    const now = new Date(), left = Math.max(0,Math.floor((+new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-+now)/1000)), z = x=>String(x).padStart(2,"0");
    el.textContent = `${z(Math.floor(left/3600))}:${z(Math.floor(left/60)%60)}:${z(left%60)}`;
  };
  clearInterval(cinqTimer); tick(); cinqTimer = +setInterval(tick,1000);
}
// le texte à envoyer : cinq carrés, le score et la série, sans dire quels gestes sont tombés
function cinqText(d){
  const s = cinqLoad(), r = s.days[d].r, st = cinqStreak(s,d);
  return `${t("Trajectoire · Les 5 du jour n° {0}",[cinqNum(d)])}\n${r.map(x=>x?"🟩":"🟥").join("")} ${cinqScore(r)}/5${st>1?` · 🔥 ${t("{0} jours",[st])}`:""}\n${t("Tu fais mieux ?")}`;
}
function cinqShare(btn,d){ shareLink(btn,cinqText(d),gameLink()+"?cinq=1","✅ Résultat copié !"); }
// arrivée par le lien d'un ami (?cinq=1) : le défi s'ouvre directement
function cinqFromLink(){
  try{
    const q = new URLSearchParams(location.search); if(!q.has("cinq")) return false;
    q.delete("cinq"); history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    cinqScreen(); return true;
  }catch(e){ return false; }
}
