// Trajectoire · Les suites : une petite histoire de quelques écrans qui s'ouvre entre deux moments de la carrière
// (le soir d'une descente, le barrage, la liste de la sélection, le rachat du club). Chaque suite est une liste d'étapes
// dans SUITES ; les fichiers divisions.js, liste.js et proprio.js y ajoutent les leurs.
// État : p.suite = {id, i (étape), D (ses données), res (ce que ton dernier choix a donné), delta, fin, back (phase où revenir)}
//
// Une étape : {img, alt, when:D=>vrai si elle a lieu, enter:D=>…, txt:D=>…, after:D=>html, ch:[choix]}
// Un choix : {t, primary, cond, fx, why} (sûr), {t, p, good, bad} (pari), duel ou mini pour le jouer, go:(D,ok)=>texte
/** @type {Record<string,any>} */
const SUITES = {};
const suiteStep = ()=>SUITES[p.suite.id].steps[p.suite.i];
const suiteVal = v=>typeof v==="function"?v(p.suite.D):v;
const suiteOpts = ()=>suiteStep().ch.map((c,i)=>({c,i})).filter(o=>!o.c.cond||o.c.cond(p.suite.D));
function suiteStart(id,D){
  p.suite = {id,i:-1,D:D||{},res:"",delta:"",fin:false,back:p.suite?p.suite.back:p.phase};
  p.phase = "suite"; suiteForward(); save(); route();
}
// avance jusqu'à la prochaine étape qui a lieu ; après la dernière, le résultat du choix a son propre écran
function suiteForward(){
  const A = p.suite, L = SUITES[A.id].steps;
  do A.i++; while(L[A.i]&&L[A.i].when&&!L[A.i].when(A.D));
  if(L[A.i]) L[A.i].enter?.(A.D); else A.fin = true;
}
function suiteScreen(){
  const A = p.suite, S = SUITES[A.id]; if(!S){ p.phase = "season"; p.suite = null; return route(); }
  const st = A.fin?null:suiteStep(), res = A.res?`<div class="cf-res">${A.res}${A.delta?`<div class="delta">${A.delta}</div>`:""}</div>`:"";
  const head = typeof S.head==="function"&&(!st||st.head!==false)?S.head(A.D,st):"";
  centreRender(!st?`${head}${res}<button class="btn primary" onclick="suiteEnd()">Continuer →</button>`
    :`${res}${st.img?cfImg(suiteVal(st.img),suiteVal(st.alt)||""):""}${A.i===0?`<h1 class="ad-title">${suiteVal(S.title)}</h1>`:""}${head}
    <p class="cf-nar">${st.txt(A.D)}</p>${st.after?st.after(A.D):""}
    <div class="decide${st.cls?" "+st.cls:""}">${suiteOpts().map(({c,i},n)=>{ const t = suiteVal(c.t), mg = (c.mini&&minisOn("pen"))||(c.duel&&minisOn("duel"));
      return `<button class="btn${c.primary?" primary":""}" onclick="suiteChoose(${i})">${c.primary?t:`${choiceLead(t,n)}<span class="cf-bt">${t}${mg?' <span class="chip">🎮 À jouer</span>':c.p?' <span class="chip">🎲 Risqué</span>':""}</span>`}</button>`; }).join("")}</div>`,suiteVal(S.label||S.title));
}
function suiteChoose(i){
  const A = p.suite; if(!A||A.fin) return;
  const at = A.i, c = suiteStep().ch[i]; if(!c||(c.cond&&!c.cond(A.D))) return;
  const sim = ()=>c.p?chance(suiteVal(c.p)):true;
  const end = ok=>{ if(p&&p.suite===A&&A.i===at&&!A.fin) suiteNext(c,ok==null?sim():ok); };
  if(ui.quick) return end(null);
  if((c.duel||c.mini)&&A.D.opp) p.match = {type:"derby",opp:{...A.D.opp},title:suiteVal(SUITES[A.id].title),weather:pick(WEATHER)};
  if(c.mini) return playMini(suiteVal(c.mini),suiteVal(SUITES[A.id].title),A.D.opp).then(end);
  if(c.duel) return playDuel(suiteVal(c.duel)).then(end);
  end(sim());
}
function suiteNext(c,ok){
  const A = p.suite, r = c.p&&c.good?(ok?c.good:c.bad):c, fx = r.fx?suiteVal(r.fx):null;
  const said = c.go?c.go(A.D,ok):null, d = fx?applyFx(fx):[];
  A.res = said||suiteVal(r.txt||r.why)||""; A.delta = d.length?deltaHtml(d):"";
  if(!ui.quick&&(c.duel||c.mini)) sfx(ok?"goal":"whistle");
  suiteForward(); save(); suiteScreen();
}
function suiteEnd(){
  const A = p.suite, S = SUITES[A.id];
  if(S.end&&S.end(A.D)) return; // la suite en ouvre une autre
  p.phase = A.back; p.suite = null; save();
  if(S.next) S.next(A.D); else route();
}
// après le bilan : la montée ou la descente, puis la liste de la sélection, puis le tournoi, puis l'été
function seasonNext(){
  const V = p.divEv, L = p.liste;
  if(V&&!V.seen){ V.seen = true; return suiteStart(V.k,{...V}); }
  if(L&&!L.seen){ L.seen = true; return suiteStart("liste",L); }
  if(p.tourney&&!p.tourney.done) return startTourney();
  toOffseason();
}
function seasonNextLabel(){
  const V = p.divEv, L = p.liste;
  if(V&&!V.seen) return {barrage:"⚔️ Jouer le barrage →",descente:"Le soir de la descente →",montee:"🎉 Le soir de la montée →"}[V.k];
  if(L&&!L.seen) return "📻 Écouter la liste du sélectionneur →";
  return p.tourney&&!p.tourney.done?`✈️ Partir ${esc(tAu(p.tourney.name))} →`:"Passer à l'intersaison →";
}
