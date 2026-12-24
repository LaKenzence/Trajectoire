// Trajectoire · La ligue entre potes : un groupe, les mêmes 5 du jour (cinq.js), un classement du lundi au dimanche et un champion.
// Les scores passent par un petit service en ligne (serveur/ligue.sql). Pas de compte : le navigateur tire une clé secrète, gardée
// dans « trajectoire_ligue » avec le pseudo et le dernier classement reçu, pour l'afficher aussi hors connexion.
// La clé publique du service peut figurer ici : elle ne donne accès qu'aux fonctions ligue_*. Sans adresse, la ligue reste cachée.
const LIGUE = {url:"https://agladurbuqttkvdzmsok.supabase.co",cle:"sb_publishable_x1Msw--BEay3JrXWPsd3wg_wNxwEO4w"};
// sur claude.ai, la page n'a pas le droit d'appeler un autre site : la ligue n'existe que sur la version web
const ligueOn = ()=>!!LIGUE.url&&!window.claude&&typeof fetch==="function";
const LIGUE_RE = /^[A-Z0-9]{6}$/;
const LIGUE_ERR = {code_inconnu:"Aucune ligue avec ce code. Vérifie-le avec ton pote.",pseudo_invalide:"Choisis un pseudo de 2 à 16 caractères.",nom_invalide:"Choisis un nom de ligue de 2 à 24 caractères.",
  trop_de_ligues:"Tu joues déjà dans 5 ligues, c'est le maximum.",ligue_pleine:"Cette ligue est complète : 30 joueurs maximum.",exclu:"Le capitaine de cette ligue t'en a retiré.",trop_de_monde:"Trop d'inscriptions en ce moment. Réessaie dans une heure.",
  reseau:"Pas de connexion au classement. Vérifie ton réseau et réessaie."};
function ligueLoad(){
  const vide = {cle:"",nom:"",ligues:[],envoye:[],vu:{},sorti:[],at:0};
  try{ return Object.assign(vide,JSON.parse(localStorage.getItem("trajectoire_ligue"))||{}); }catch(e){ return vide; }
}
function ligueSave(s){ try{ localStorage.setItem("trajectoire_ligue",JSON.stringify(s)); }catch(e){} }
// la clé secrète du joueur, tirée à la première ligue
function ligueCle(){
  const s = ligueLoad();
  if(!/^[0-9a-f]{32}$/.test(s.cle)){ s.cle = [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join(""); ligueSave(s); }
  return s.cle;
}
// appelle une fonction du service ; une erreur porte un code de LIGUE_ERR
async function ligueApi(fn,args){
  const stop = new AbortController(), timer = setTimeout(()=>stop.abort(),12000);
  try{
    const r = await fetch(`${LIGUE.url}/rest/v1/rpc/${fn}`,{method:"POST",headers:{"content-type":"application/json",apikey:LIGUE.cle},body:JSON.stringify(args),signal:stop.signal});
    const txt = await r.text(), out = txt?JSON.parse(txt):null;
    if(!r.ok) throw new Error(LIGUE_ERR[out?.message]?out.message:"reseau");
    return out;
  }catch(e){ throw new Error(LIGUE_ERR[e?.message]?e.message:"reseau"); }
  finally{ clearTimeout(timer); }
}
// les journées finies que le classement n'a pas encore (il accepte trois jours de retard)
function ligueAEnvoyer(s=ligueLoad(),d=today()){
  const out = {}, days = cinqLoad().days;
  for(const k in days) if(days[k].r.length===5&&!s.envoye.includes(k)&&cinqDayMs(d)-cinqDayMs(k)<=3*864e5) out[k] = days[k].r.map(x=>x?1:0).join("");
  return out;
}
/** @type {Promise<boolean>|null} */
let ligueCours = null;
// envoie ce qui manque et rapporte le classement ; vrai si c'est à jour
function ligueSync(){
  if(!ligueOn()||!ligueLoad().cle) return Promise.resolve(false);
  return ligueCours = ligueCours||(async()=>{
    const scores = ligueAEnvoyer();
    try{
      const out = await ligueApi("ligue_sync",{p_cle:ligueLoad().cle,p_jour:today(),p_scores:scores}), s = ligueLoad();
      const avant = s.ligues;
      s.ligues = (out?.ligues||[]).filter(l=>LIGUE_RE.test(l.code)); s.at = Date.now();
      // une ligue disparue sans que le joueur l'ait quittée : son capitaine l'en a retiré, on le lui dira
      s.sorti = [...new Set([...s.sorti,...avant.filter(a=>!s.ligues.some(l=>l.code===a.code)).map(a=>a.nom)])];
      // hors d'une ligue, le service ne garde rien : les journées repartiront avec la prochaine
      if(s.ligues.length) s.envoye = [...new Set([...s.envoye,...Object.keys(scores)])].sort().slice(-14);
      ligueSave(s); return true;
    }catch(e){ return false; }
    finally{ ligueCours = null; }
  })();
}
// un résultat tombé pendant un envoi déjà parti part juste après
const ligueEnvoie = async()=>{ const ok = await ligueSync(); return ok&&Object.keys(ligueAEnvoyer()).length?ligueSync():ok; };

/* ============ Classement ============ */
const liguePts = g=>[...g].filter(c=>c==="1").length;
const ligueLundi = (d=today())=>{ const ms = cinqDayMs(d); return new Date(ms-(new Date(ms).getUTCDay()+6)%7*864e5).toISOString().slice(0,10); };
const ligueJours = lundi=>Array.from({length:7},(_,i)=>new Date(cinqDayMs(lundi)+i*864e5).toISOString().slice(0,10));
const ligueNom = s=>`<span class="no-tr">${esc(s)}</span>`;
// une place par joueur, partagée en cas d'égalité parfaite (points, puis sans-faute)
const ligueRang = (l,m)=>1+l.membres.filter(x=>x.pts>m.pts||x.pts===m.pts&&x.sf>m.sf).length;
const ligueCourante = s=>s.ligues.find(l=>l.code===ui.ligue)||s.ligues[0];
// un classement gardé d'une semaine passée ne doit pas se lire comme celui de cette semaine
const ligueVieille = l=>l.lundi!==ligueLundi();
function ligueLigne(l,m,d){
  const jours = ligueJours(l.lundi), nomJour = k=>new Date(cinqDayMs(k)).toLocaleDateString(LANG,{weekday:"long",timeZone:"UTC"});
  return `<li class="${m.moi?"moi":""}"><b class="lg-rang">${ligueRang(l,m)}</b><span class="lg-nom">${ligueNom(m.nom)}${m.titres?`<em>🏆 ${m.titres}</em>`:""}</span><b class="lg-pts">${m.pts}<small>pts</small></b>
    <span class="lg-jours no-tr">${jours.map(k=>{ const g = m.jours[k], n = g?liguePts(g):0; return `<i role="img" aria-label="${nomJour(k)} : ${g?`${n}/5`:"–"}" class="${g?(n===5?"max":"ok"):k===d?"auj":""}">${g?n:k<d?"–":""}</i>`; }).join("")}</span></li>`;
}
function ligueTable(l,d=today()){
  const court = k=>new Date(cinqDayMs(k)).toLocaleDateString(LANG,{weekday:"narrow",timeZone:"UTC"});
  return `<div class="lg-tete lg-jours no-tr" aria-hidden="true">${ligueJours(l.lundi).map(k=>`<i class="${k===d?"auj":""}">${court(k)}</i>`).join("")}</div><ol class="lg-table">${l.membres.map(m=>ligueLigne(l,m,d)).join("")}</ol>`;
}
function ligueChampion(l){
  const c = l.champion; if(!c||ligueVieille(l)) return "";
  return `<div class="card celebrate lg-champion"><span class="lg-coupe" aria-hidden="true">${ic("trophy")}</span><div><small>${c.noms.length>1?"Champions de la semaine dernière":"Champion de la semaine dernière"}</small><h2>${c.noms.map(ligueNom).join(" · ")}</h2><p>${c.moi?"Le titre est à toi. Défends-le.":"À toi de lui reprendre le titre."}</p></div></div>`;
}

// « tu n'es plus dans cette ligue » : reste affiché jusqu'à ce que le joueur l'ait lu
function ligueSortiHtml(){
  return ligueLoad().sorti.map(nom=>`<div class="toast lg-sorti" role="status"><b>${ligueNom(nom)}</b><p>Le capitaine t'a retiré de cette ligue. Tes scores restent à toi : tu peux créer la tienne ou en rejoindre une autre.</p><button class="btn" onclick="ligueSortiVu()">Compris</button></div>`).join("");
}
function ligueSortiVu(){
  const s = ligueLoad(); s.sorti = []; ligueSave(s);
  document.querySelectorAll(".lg-sorti").forEach(el=>el.remove()); focusScreen();
}

/* ============ Accueil et fin des 5 du jour ============ */
function ligueCardHtml(){
  const s = ligueLoad(), l = ligueCourante(s), moi = l?.membres.find(m=>m.moi);
  if(!moi) return `<button class="mrow" onclick="ligueScreen()">${ic("users")}<span><b>Ligue entre potes</b><small>Les mêmes 5 du jour, un champion chaque semaine</small></span>${ic("chev","chev")}</button>`;
  const tete = l.membres[0], seul = l.membres.length<2, vieux = ligueVieille(l);
  return `<button class="mrow" onclick="ligueScreen()">${ic("trophy")}<span><b>${ligueNom(l.nom)}</b><small>${seul?"<span>Invite tes potes pour lancer la ligue</span>":vieux?"<span>Nouvelle semaine, tout le monde repart à zéro</span>":`<span>${t("Ta place : {0} sur {1}",[ligueRang(l,moi),l.membres.length])}</span> · ${tete.moi?`<span>${tete.pts} pts</span>`:`${ligueNom(tete.nom)} <span>en tête, ${tete.pts} pts</span>`}`}</small></span>${ic("chev","chev")}</button>`;
}
// la carte de l'accueil : le dernier classement connu tout de suite, le nouveau dès qu'il arrive
function ligueCard(){
  if(!ligueOn()) return "";
  const s = ligueLoad();
  if(s.cle&&(Date.now()-s.at>6e4||Object.keys(ligueAEnvoyer(s)).length)) ligueEnvoie().then(ok=>{ const el = ok&&document.querySelector("#ligueCard"); if(el) el.innerHTML = ligueSortiHtml()+ligueCardHtml(); });
  return `<div id="ligueCard" class="lg-carte">${ligueSortiHtml()}${ligueCardHtml()}</div>`;
}
function ligueBlocHtml(etat){
  const l = ligueCourante(ligueLoad());
  if(!l) return `<div class="card"><h3>Ligue entre potes</h3><p>Crée ton groupe : les mêmes gestes chaque jour, un classement et un champion chaque semaine.</p><button class="btn" onclick="ligueScreen()">👥 Créer une ligue</button></div>`;
  return `<div class="card"><h3>${ligueNom(l.nom)}</h3>${etat==="envoi"?`<p class="muted" role="status">Envoi de ton score…</p>`:etat==="echec"?`<p class="muted" role="status">Hors connexion : ton score partira dès que possible.</p>`:""}
    ${ligueVieille(l)?"":ligueTable(l)}<button class="btn" onclick="ligueScreen()">Voir la ligue</button></div>`;
}
// sous le résultat des 5 du jour : le classement, avec la journée qui vient de tomber
function ligueBloc(){
  if(!ligueOn()) return "";
  if(ligueLoad().cle) ligueEnvoie().then(ok=>{ const el = document.querySelector("#ligueBloc"); if(el) el.innerHTML = ligueSortiHtml()+ligueBlocHtml(ok?"":"echec"); });
  return `<div id="ligueBloc">${ligueSortiHtml()}${ligueBlocHtml(Object.keys(ligueAEnvoyer()).length?"envoi":"")}</div>`;
}

/* ============ Écrans ============ */
const ligueVal = id=>/** @type {HTMLInputElement} */ ($(id)).value.trim();
const liguePseudoHtml = ()=>`<label for="lgPseudo">Ton pseudo<small>Tes potes le verront dans le classement</small></label><input id="lgPseudo" class="no-tr" maxlength="16" autocomplete="nickname" value="${esc(ligueLoad().nom)}">`;
// une action qui passe par le service : bouton bloqué pendant l'appel, erreur dite sous le bouton
async function ligueFait(btn,action){
  if(btn.disabled) return;
  const err = btn.parentElement.querySelector(".lg-err");
  btn.disabled = true; if(err) err.textContent = "";
  try{ await action(); }
  catch(e){ if(err) err.textContent = t(LIGUE_ERR[e?.message]||LIGUE_ERR.reseau); }
  finally{ btn.disabled = false; }
}
const ligueErrHtml = `<p class="lg-err" role="alert"></p>`;
function ligueScreen(code){
  if(!ligueOn()) return home();
  p = null; unseed(); clearInterval(cinqTimer);
  if(code) ui.ligue = code;
  ligueDessine();
  window.scrollTo(0,0); focusScreen();
  ligueEnvoie().then(ok=>{
    const el = /** @type {HTMLElement} */ (document.querySelector("#app .ligue"));
    if(!el||el.dataset.saisie&&!ligueLoad().ligues.length) return;
    ligueDessine(ok?"":"Hors connexion : voici le dernier classement reçu.");
  });
}
function ligueDessine(note){
  const s = ligueLoad(), l = ligueCourante(s), d = today();
  if(!l) return ligueAccueil();
  const joue = cinqLoad().days[d]?.r.length===5, vieux = ligueVieille(l), n = l.membres.filter(m=>m.jours[d]).length, seul = l.membres.length<2;
  $("#app").innerHTML = `<div class="fade ligue" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">Ligue entre potes</div><h1>${ligueNom(l.nom)}</h1>
    ${s.ligues.length>1?`<div class="lg-choix" role="group" aria-label="Mes ligues">${s.ligues.map(x=>`<button class="btn${x===l?" primary":""}" aria-pressed="${x===l}" onclick="ligueScreen('${x.code}')">${ligueNom(x.nom)}</button>`).join("")}</div>`:""}
    ${ligueSortiHtml()}${note?`<div class="toast" role="status">${note}</div>`:""}
    ${ligueChampion(l)}
    ${seul?`<div class="card celebrate"><h3>Il ne manque que tes potes</h3><p>Envoie-leur le lien : un clic, un pseudo, et ils sont dans la ligue.</p><button class="btn primary" onclick="ligueInvite(this,'${l.code}')">📤 Inviter mes potes</button><p class="muted">Ou donne-leur le code <b class="code-big no-tr">${l.code}</b></p></div>`:""}
    ${joue?"":`<button class="btn primary big" onclick="cinqScreen()">${ic("play")}<span>Jouer les 5 du jour</span></button>`}
    <div class="card"><h3>Classement de la semaine</h3>${vieux?`<p>Nouvelle semaine, tout le monde repart à zéro.</p>`:`${ligueTable(l,d)}<p class="muted lg-note">${seul?"":`<span>${t(n>1?"{0} sur {1} ont joué aujourd'hui.":n?"{0} sur {1} a joué aujourd'hui.":"Personne n'a encore joué aujourd'hui.",[n,l.membres.length])}</span> `}<span>Un point par geste réussi. À égalité, les sans-faute départagent. Le champion est sacré dimanche à minuit.</span></p>`}
      ${seul||vieux?"":`<button class="btn" onclick="liguePartage(this,'${l.code}')">📤 Envoyer le classement</button>`}</div>
    ${seul?"":`<div class="card"><h3>Inviter mes potes</h3><p>Le code de la ligue : <b class="code-big no-tr">${l.code}</b></p><button class="btn" onclick="ligueInvite(this,'${l.code}')">📤 Envoyer le lien</button></div>`}
    <button class="btn" onclick="ligueGerer('${l.code}')">⚙️ Gérer la ligue</button>
    <button class="btn" onclick="ligueAccueil()">👥 Créer ou rejoindre une autre ligue</button>
    <button class="btn ghost" onclick="home()">← Accueil</button></div>`;
  // le sacre se fête une fois
  if(l.champion?.moi&&!vieux&&s.vu[l.code]!==l.champion.lundi){ s.vu[l.code] = l.champion.lundi; ligueSave(s); confetti(); }
}
// créer une ligue ou entrer un code
function ligueAccueil(){
  const a = ligueLoad().ligues.length;
  $("#app").innerHTML = `<div class="fade ligue" data-saisie="1" tabindex="-1" style="padding-top:20px">${topHome()}
    <div class="muted">Les mêmes 5 du jour pour tous</div><h1>Ligue entre potes</h1>
    ${ligueSortiHtml()}
    <p class="story">Monte ton groupe. Chaque jour, vous jouez les mêmes cinq gestes. Chaque dimanche soir, un champion.</p>
    <div class="card lg-form">${liguePseudoHtml()}</div>
    <div class="card lg-form"><h3>Créer une ligue</h3><label for="lgNom">Nom de la ligue</label><input id="lgNom" class="no-tr" maxlength="24" autocomplete="off">
      <button class="btn primary" onclick="ligueCreer(this)">Créer ma ligue</button>${ligueErrHtml}</div>
    <div class="card lg-form"><h3>Rejoindre une ligue</h3><label for="lgCode">Code envoyé par ton pote</label><input id="lgCode" class="no-tr lg-code" maxlength="6" autocomplete="off" autocapitalize="characters">
      <button class="btn" onclick="ligueRejoindre(this,ligueVal('#lgCode'))">Rejoindre</button>${ligueErrHtml}</div>
    <button class="btn ghost" onclick="${a?"ligueScreen()":"home()"}">← Retour</button></div>`;
  window.scrollTo(0,0); focusScreen();
}
const liguePseudoOk = ()=>{ const nom = ligueVal("#lgPseudo"); if(nom.length<2||nom.length>16) throw new Error("pseudo_invalide"); return nom; };
async function ligueEntre(code,nom){
  const s = ligueLoad(); s.nom = nom; ligueSave(s);
  // un envoi parti avant l'inscription ne connaît pas la nouvelle ligue : on attend sa fin et on redemande
  if(ligueCours) await ligueCours;
  if(!await ligueSync()) throw new Error("reseau");
  ui.ligue = code; ligueDessine(); window.scrollTo(0,0); focusScreen();
}
function ligueCreer(btn){
  return ligueFait(btn,async()=>{
    const pseudo = liguePseudoOk(), nom = ligueVal("#lgNom"); if(nom.length<2) throw new Error("nom_invalide");
    await ligueEntre(await ligueApi("ligue_creer",{p_cle:ligueCle(),p_pseudo:pseudo,p_nom:nom,p_jour:today()}),pseudo);
  });
}
function ligueRejoindre(btn,brut){
  return ligueFait(btn,async()=>{
    const pseudo = liguePseudoOk(), code = brut.toUpperCase(); if(!LIGUE_RE.test(code)) throw new Error("code_inconnu");
    await ligueEntre(await ligueApi("ligue_rejoindre",{p_cle:ligueCle(),p_pseudo:pseudo,p_code:code,p_jour:today()}),pseudo);
  });
}
// arrivée par le lien d'un pote (?ligue=CODE) : qui joue déjà, un pseudo, et c'est parti
function ligueFromLink(){
  try{
    const q = new URLSearchParams(location.search), code = String(q.get("ligue")||"").trim().toUpperCase();
    if(!q.has("ligue")) return false;
    q.delete("ligue"); history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash);
    if(!LIGUE_RE.test(code)||!ligueOn()) return false;
    if(ligueLoad().ligues.some(l=>l.code===code)) ligueScreen(code); else ligueInvitation(code);
    return true;
  }catch(e){ return false; }
}
async function ligueInvitation(code){
  p = null; unseed();
  const dessine = html=>{ $("#app").innerHTML = `<div class="fade ligue" data-saisie="1" tabindex="-1" style="padding-top:20px">${topHome()}<div class="muted">Un pote t'invite dans sa ligue</div>${html}</div>`; window.scrollTo(0,0); focusScreen(); };
  dessine(`<h1>Ligue entre potes</h1><p class="muted" role="status">On va chercher la ligue…</p>`);
  let l = null, err = "code_inconnu";
  try{ l = await ligueApi("ligue_apercu",{p_code:code}); }catch(e){ err = e.message; }
  if(!document.querySelector("#app .ligue")) return;
  if(!l) return dessine(`<h1>Ligue entre potes</h1><p class="story">${LIGUE_ERR[err]}</p>${err==="reseau"?`<button class="btn primary" onclick="ligueInvitation('${code}')">Réessayer</button>`:""}<button class="btn ghost" onclick="home()">← Accueil</button>`);
  const noms = l.membres.slice(0,6), reste = l.membres.length-noms.length;
  dessine(`<h1>${ligueNom(l.nom)}</h1>
    <p class="story">Chaque jour, les mêmes cinq gestes pour toute la ligue. Chaque dimanche soir, un champion.</p>
    ${noms.length?`<div class="card"><h3>Déjà dans la ligue</h3><p class="lg-noms">${noms.map(n=>`<span class="tag no-tr">${esc(n)}</span>`).join("")}${reste?`<span class="tag no-tr">+${reste}</span>`:""}</p></div>`:""}
    <div class="card lg-form">${liguePseudoHtml()}<button class="btn primary" onclick="ligueRejoindre(this,'${code}')">Rejoindre la ligue</button>${ligueErrHtml}</div>
    <button class="btn ghost" onclick="home()">← Accueil</button>`);
}
function ligueInvite(btn,code){
  const l = ligueLoad().ligues.find(x=>x.code===code);
  shareLink(btn,t("Rejoins ma ligue « {0} » sur Trajectoire : les mêmes 5 gestes chaque jour, un champion chaque semaine.",[l.nom]),`${gameLink()}?ligue=${code}`,"✅ Lien copié !");
}
function ligueTexte(l){
  return `${t("Trajectoire · Ligue « {0} »",[l.nom])}\n${l.membres.slice(0,10).map(m=>`${ligueRang(l,m)}. ${m.nom} · ${m.pts} pts`).join("\n")}\n${t("Tu fais mieux ?")}`;
}
function liguePartage(btn,code){ shareLink(btn,ligueTexte(ligueLoad().ligues.find(x=>x.code===code)),`${gameLink()}?ligue=${code}`,"✅ Classement copié !"); }
// changer de pseudo, retirer un joueur (le capitaine), quitter
function ligueGerer(code){
  const l = ligueLoad().ligues.find(x=>x.code===code); if(!l) return;
  openOverlay(`<div class="sheet lg-form" role="document"><h2>${ligueNom(l.nom)}</h2>
    <div>${liguePseudoHtml()}<button class="btn" onclick="liguePseudo(this)">Changer mon pseudo</button>${ligueErrHtml}</div>
    ${l.chef&&l.membres.length>1?`<div><h3>Retirer un joueur</h3>${l.membres.filter(m=>!m.moi).map(m=>`<button class="btn" onclick="ligueSort(this,'${code}',${+m.id})">✕ ${ligueNom(m.nom)}</button>`).join("")}${ligueErrHtml}</div>`:""}
    <div><button class="btn" onclick="ligueSort(this,'${code}')">Quitter la ligue</button>${ligueErrHtml}</div>
    <button class="btn ghost" onclick="closeOverlay(this.closest('.overlay'))">Fermer</button></div>`,"Gérer la ligue");
}
// quitte : le code de la ligue que le joueur vient de quitter lui-même, oubliée avant l'envoi pour ne pas passer pour un retrait
const ligueApres = async(btn,quitte="")=>{
  closeOverlay(btn.closest(".overlay")); if(ligueCours) await ligueCours;
  if(quitte){ const s = ligueLoad(); s.ligues = s.ligues.filter(l=>l.code!==quitte); ligueSave(s); }
  await ligueSync(); ligueDessine();
};
function liguePseudo(btn){
  return ligueFait(btn,async()=>{
    const nom = liguePseudoOk(); await ligueApi("ligue_pseudo",{p_cle:ligueCle(),p_pseudo:nom});
    const s = ligueLoad(); s.nom = nom; ligueSave(s); await ligueApres(btn);
  });
}
function ligueSort(btn,code,membre){
  if(!btn.dataset.sure){ btn.dataset.sure = "1"; btn.textContent = membre?"Retirer pour de bon ? Touche encore pour confirmer":"Quitter la ligue ? Touche encore pour confirmer"; return; }
  return ligueFait(btn,async()=>{ await ligueApi("ligue_quitter",{p_cle:ligueCle(),p_code:code,p_jour:today(),p_membre:membre||null}); await ligueApres(btn,membre?"":code); });
}
