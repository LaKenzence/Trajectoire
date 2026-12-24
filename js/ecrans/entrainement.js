// Trajectoire · Centre d'entraînement (tous les mini-jeux, sans enjeu) et mesure de leur difficulté réelle
// Chaque mini-jeu joué, en carrière ou à l'entraînement, compte dans tes statistiques. Ton propre document
// minis/<ton id> est envoyé au stockage partagé ; la page additionne ceux de tous les joueurs (aucun nom, que des totaux).
const MINIS = {
  shoot:{n:"Penalty (tir)",i:"⚽",s:"Tire au but face au gardien"},
  save:{n:"Penalty (gardien)",i:"🧤",s:"Dans les cages, devine le côté"},
  fk:{n:"Coup franc",i:"🌀",s:"Enroule le ballon autour du mur"},
  fksave:{n:"Coup franc (gardien)",i:"🧱",s:"Arrête un coup franc enroulé"},
  shootout:{n:"Tirs au but",i:"🎯",s:"Toute la séance, des deux côtés"},
  dribble:{n:"Dribble",i:"👟",s:"Efface deux défenseurs balle au pied"},
  tacle:{n:"Tacle",i:"🦵",s:"Prends le ballon sans faire faute"},
  aerien:{n:"Sortie aérienne",i:"🙌",s:"Sors sur le centre au bon moment"},
  passe:{n:"Passe décisive",i:"🤝",s:"La passe juste, au bon moment"},
  tete:{n:"Coup de tête",i:"🔥",s:"Reprends le corner avant ton défenseur"},
  tete_def:{n:"Duel aérien",i:"⚔️",s:"Dégage le centre de la tête"},
  transversale:{n:"Longue transversale",i:"✈️",s:"Change le jeu vers l'ailier opposé"},
  frappe:{n:"Frappe de loin",i:"⭐",s:"Vise un poteau, de 25 mètres"}
};
const DUEL_KINDS = ["dribble","tacle","aerien","passe","tete","tete_def","transversale","frappe"];

/* ============ Statistiques des mini-jeux ============ */
const loadMiniStats = ()=>{ try{ return JSON.parse(localStorage.getItem("trajectoire_minis_stats"))||{}; }catch(e){ return {}; } };
let miniTimer = null, miniSending = false;
// appelé après chaque mini-jeu joué pour de vrai (jamais pour un « Simuler »)
function recordMini(mode,success){
  if(success==null||!MINIS[mode]) return;
  const s = loadMiniStats(), m = s[mode] = s[mode]||{n:0,ok:0};
  m.n++; if(success) m.ok++;
  try{ localStorage.setItem("trajectoire_minis_stats",JSON.stringify(s)); }catch(e){}
  // un seul envoi par pause de jeu, jamais deux en même temps sur le même document
  clearTimeout(miniTimer); miniTimer = setTimeout(sendMiniStats,4000);
}
async function sendMiniStats(){
  if(miniSending) return void (miniTimer = setTimeout(sendMiniStats,4000));
  const db = await getDb(), user = await getUser(), uid = user?await user.id():null;
  if(!db||!uid) return;
  miniSending = true;
  try{ await withTimeout(db.doc("minis/"+uid).set({m:loadMiniStats()}),10000); }catch(e){}
  miniSending = false;
}
// totaux de tous les joueurs : {mode: {n, ok}} ou null si le stockage partagé n'est pas disponible
async function globalMiniStats(){
  const db = await getDb(); if(!db) return null;
  try{
    const snap = await withTimeout(db.collection("minis").get(),10000), tot = {};
    snap.docs.forEach(d=>{ const m = (d.data()||{}).m||{}; for(const k in m){ if(!MINIS[k]||typeof m[k]?.n!=="number") continue; const t = tot[k] = tot[k]||{n:0,ok:0,players:0}; t.n += m[k].n; t.ok += Math.min(m[k].ok||0,m[k].n); t.players++; } });
    return tot;
  }catch(e){ return null; }
}
const pct = s=>s&&s.n?Math.round(100*s.ok/s.n)+" %":"–";

/* ============ Records et médailles ============ */
// trois niveaux d'adversaire, une médaille par niveau : il faut réussir plusieurs fois d'affilée, sans rien simuler
const TRAIN_LV = [{n:"Amateur",foe:.25,press:.1,m:"Bronze"},{n:"Pro",foe:.6,press:.2,m:"Argent"},{n:"Élite",foe:.95,press:.3,m:"Or"}];
// les gestes les plus durs, et la séance entière, demandent moins de réussites d'affilée
const MEDAL_NEED = {fk:2,save:2,shootout:1}, medalNeed = k=>MEDAL_NEED[k]||3;
// {geste : {m: meilleure médaille (0 à 3), b: record de réussites d'affilée par niveau}}, dans « trajectoire_medailles »
const loadMedals = ()=>{ try{ return JSON.parse(localStorage.getItem("trajectoire_medailles"))||{}; }catch(e){ return {}; } };
const medalOf = (k,all=loadMedals())=>({m:0,b:[0,0,0],...all[k]});
const medalDone = ()=>{ const all = loadMedals(), l = Object.keys(MINIS).map(k=>medalOf(k,all).m); return {n:l.reduce((a,m)=>a+m,0),all:l.every(m=>m>0),gold:l.filter(m=>m===3).length}; };
// note la série en cours ; renvoie ce qui vient de tomber : la médaille (1 à 3, ou 0) et le record battu
function recordStreak(k,lv,streak){
  const all = loadMedals(), x = medalOf(k,all), out = {medal:0,record:false};
  if(streak>x.b[lv]){ out.record = x.b[lv]>0; x.b[lv] = streak; }
  if(streak>=medalNeed(k)&&x.m<lv+1) x.m = out.medal = lv+1;
  all[k] = x; try{ localStorage.setItem("trajectoire_medailles",JSON.stringify(all)); }catch(e){}
  // les succès du Panthéon tombent tout de suite, comme ceux des 5 du jour
  if(out.medal){ const d = medalDone(), h = loadHof(); for(const [id,ok] of /** @type {[string,boolean][]} */ ([["complet",d.all],["or5",d.gold>=5]])) if(ok&&!h.ach[id]){ h.ach[id] = true; saveHof(h); } }
  return out;
}
const medalHtml = (m,big)=>`<span class="medals${big?" big":""}" role="img" aria-label="${m?t("Médaille : {0}",[t(TRAIN_LV[m-1].m)]):"Pas encore de médaille"}">${TRAIN_LV.map((_,i)=>`<i class="m${i+1}${m>i?" on":""}"></i>`).join("")}</span>`;
let trainLv = (()=>{ try{ return clamp(+localStorage.getItem("trajectoire_niveau")||0,0,2); }catch(e){ return 0; } })();
function setTrainLv(i){
  trainLv = i; try{ localStorage.setItem("trajectoire_niveau",String(i)); }catch(e){}
  document.querySelectorAll(".train-lv button").forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
  const el = document.querySelector(".train-lv-d"); if(el) el.textContent = lvText();
}
const lvText = ()=>["Des adversaires qui te laissent le temps. Pour la médaille de bronze.","Des réflexes de professionnels. Pour la médaille d'argent.","Les meilleurs du monde, et la pression avec. Pour la médaille d'or."][trainLv];

/* ============ Centre d'entraînement ============ */
const TRAIN_US = {name:"Trajectoire FC",short:"Nous",a:"#2f9a5f",b:"#ffffff"}, TRAIN_THEM = {name:"Sparring",short:"Sparring",a:"#4f6bd8",b:"#ffffff"};
function trainingScreen(note){
  p = null; unseed();
  // le stade 3D et le joueur se chargent pendant qu'on choisit
  if(typeof Stade3D!=="undefined") Stade3D.load();
  const mine = loadMiniStats(), all = loadMedals(), done = medalDone();
  $("#app").innerHTML = `<div class="fade" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">Sans enjeu, autant de fois que tu veux</div><h1><span class="emo" aria-hidden="true">🏋️</span> Entraînement</h1>
    ${note?`<div class="toast" role="status">${note}</div>`:""}
    <p class="story">Chaque mini-jeu peut tomber au pire moment d'une carrière. Ici, tu apprends les gestes au calme.</p>
    <div class="card train-head"><h3>Ton adversaire</h3>
      <div class="train-lv" role="group" aria-label="Niveau de l'adversaire">${TRAIN_LV.map((l,i)=>`<button type="button" aria-pressed="${i===trainLv}" onclick="setTrainLv(${i})"><i class="medal m${i+1} on"></i>${l.n}</button>`).join("")}</div>
      <p class="muted train-lv-d">${lvText()}</p>
      <p class="train-total"><b>${done.n}</b>/${Object.keys(MINIS).length*3} <span>médailles</span></p></div>
    <div class="card train">${Object.entries(MINIS).map(([k,x])=>`<button class="btn train-c" onclick="trainPlay('${k}')">${x.i} ${x.n}${medalHtml(medalOf(k,all).m)}<small>${x.s}${mine[k]?.n?` · toi : <b>${pct(mine[k])}</b> sur ${mine[k].n}`:""}<span class="glob-w"> · tous : <b class="glob" data-k="${k}">…</b></span></small></button>`).join("")}</div>
    <p class="muted" style="font-size:.85rem;text-align:center">La consigne s'affiche avant chaque essai. Pour une médaille, réussis trois fois d'affilée (deux pour les coups francs et les arrêts de penalty, une seule séance de tirs au but).</p>
    <button class="btn ghost" onclick="home()">← Accueil</button></div>`;
  window.scrollTo(0,0); focusScreen();
  globalMiniStats().then(tot=>document.querySelectorAll(".glob").forEach(el=>{ const s = tot&&tot[/** @type {HTMLElement} */ (el).dataset.k];
    // sans stockage partagé (jeu hors ligne), la mention disparaît plutôt que d'afficher un message technique
    if(!tot){ el.closest(".glob-w")?.remove(); return; }
    el.textContent = s&&s.n>=10?`${pct(s)} (${s.players} joueur${s.players>1?"s":""})`:"pas encore assez de parties"; }));
}
// séance en cours sur un mini-jeu : on enchaîne les essais sans repasser par la liste
/** @type {{k:string,lv:number,n:number,ok:number,streak:number}|null} */
let trainRun = null;
function trainPlay(k,again){
  document.querySelector(".train-res")?.remove();
  if(!trainRun||trainRun.k!==k||trainRun.lv!==trainLv) trainRun = {k,lv:trainLv,n:0,ok:0,streak:0};
  const L = TRAIN_LV[trainLv];
  const base = {skill:.55,foe:L.foe,pressure:L.press,title:`Entraînement · ${MINIS[k].n}`,us:TRAIN_US,them:TRAIN_THEM,number:10,look:loadLook()};
  const launch = ()=>DUEL_KINDS.includes(k)
    ? Duel.play({...base,kind:k,sub:"Contre le sparring-partner"})
    : Penalty.play({...base,mode:k,sub:"Personne ne te regarde. Ou presque.",youGK:k==="save"||k==="fksave",allRoles:k==="shootout"});
  // le tuto d'abord (sauf quand on rejoue) ; son second bouton ramène à la liste
  (again?Promise.resolve(true):miniBrief(k,MINIS[k].n,"",{simLabel:"← Autres mini-jeux",eyebrow:"Entraînement"})).then(go=>{
    if(!go) return trainingScreen();
    launch().then(r=>{
      const t = trainRun; let won = {medal:0,record:false};
      if(!r.skipped){ recordMini(k,r.success); t.n++; if(r.success){ t.ok++; t.streak++; won = recordStreak(k,t.lv,t.streak); } else t.streak = 0; }
      else t.streak = 0; // un geste simulé casse la série
      trainResult(k,r.success,r.skipped,won);
    });
  });
}
// le résultat par-dessus la liste. Rien ne part tout seul : on lit, puis « Rejouer » (ou Entrée), revoir le tuto,
// changer de mini-jeu ou rentrer
function trainResult(k,ok,skipped,won){
  const run = trainRun, steps = MINI_BRIEF[k]?.steps||[], x = medalOf(k), need = medalNeed(k), next = won.medal&&run.lv<2?TRAIN_LV[run.lv+1]:null;
  const tip = !ok&&!skipped&&steps.length ? steps[steps.length-1-(run.n-1)%steps.length] : "";
  const el = document.createElement("div");
  el.className = "brief train-res"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","Résultat de l'essai");
  el.innerHTML = `<div class="brief-card"><p class="brief-eyebrow">Entraînement · ${esc(MINIS[k].n)} · ${TRAIN_LV[run.lv].n}</p>
    ${won.medal?`<div class="medal-won m${won.medal}" aria-hidden="true"><i></i></div><h2 class="ok">Médaille ${["de bronze","d'argent","d'or"][won.medal-1]} !</h2>`:`<h2 class="${skipped?"":ok?"ok":"ko"}">${skipped?"Simulé":ok?"Réussi !":"Raté…"}</h2>`}
    ${won.medal?"":x.m>run.lv?`<p class="train-goal">${medalHtml(x.m,true)}</p>`:`<div class="train-goal"><span class="train-pips" role="img" aria-label="${t("{0} sur {1}",[run.streak,need])}">${Array.from({length:need},(_,i)=>`<i class="${i<run.streak?"on":""}"></i>`).join("")}</span><small>${t(need-run.streak>1?"Encore {0} réussites d'affilée pour la médaille {1}":"Encore {0} réussite d'affilée pour la médaille {1}",[need-run.streak,t(["de bronze","d'argent","d'or"][run.lv])])}</small></div>`}
    <div class="train-tally"><span><b>${run.ok}/${run.n}</b>cette séance</span><span><b>${run.streak}</b>série en cours</span><span class="${won.record?"new":""}"><b>${x.b[run.lv]}</b>${won.record?"record battu !":"record"}</span></div>
    ${tip?`<p class="train-tip"><b>Astuce :</b> ${esc(tip)}</p>`:""}
    ${next?`<button class="btn primary" type="button" data-a="next">Passer au niveau ${next.n}</button>`:""}
    <button class="btn ${next?"ghost":"primary"}" type="button" data-a="again">Rejouer</button>
    <button class="btn ghost" type="button" data-a="tuto">Revoir le tuto</button>
    <button class="btn ghost" type="button" data-a="back">← Autres mini-jeux</button>
    <button class="btn ghost" type="button" data-a="home">← Accueil</button></div>`;
  document.body.appendChild(el);
  if(won.medal){ if(typeof sfx==="function") sfx("trophy"); if(typeof confetti==="function") confetti(); }
  const again = /** @type {HTMLElement} */ (el.querySelector(".btn.primary"));
  // la touche ou le clic du dernier geste ne doit pas relancer l’essai avant qu’on ait vu le résultat
  const born = performance.now();
  const act = a=>{ if(performance.now()-born<500) return; removeEventListener("keydown",key,true); el.remove(); if(a==="next"){ setTrainLv(run.lv+1); trainPlay(k,true); } else if(a==="again") trainPlay(k,true); else if(a==="tuto") trainPlay(k); else if(a==="home"){ trainRun = null; home(); } else { trainRun = null; trainingScreen(); } };
  const key = e=>{ if(e.key==="Enter"&&!document.activeElement?.closest(".train-res button")){ e.preventDefault(); e.stopPropagation(); act(next?"next":"again"); } else if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); act("back"); } };
  addEventListener("keydown",key,true);
  el.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>act(/** @type {HTMLElement} */ (b).dataset.a)));
  again.focus({preventScroll:true});
}
// dernier avatar créé, pour que le joueur de l'entraînement te ressemble
const loadLook = ()=>{ try{ return JSON.parse(localStorage.getItem("trajectoire_look"))||null; }catch(e){ return null; } };
