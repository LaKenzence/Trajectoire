// Trajectoire · Le potentiel se gagne : le centre, les choix et les gestes réussis font monter (ou baisser) le potentiel,
// au lieu de tout laisser au tirage de la création. `p.elan` compte la saison en cours : `c` pour les choix, `m` pour les matchs.
/* ============ L'élan de la saison ============ */
// ce qui fait progresser un joueur ; l'argent et la gloire n'en font pas partie, et c'est tout le dilemme
const ELAN_W = {lvl:4,pot:2,form:.35,moral:.35,play:.4,trust:.35,nat:.2};
const ELAN_PAR = 6; // points d'élan pour un point de potentiel
const newElan = ()=>({c:0,m:0});
function elanValue(fx){
  let v = 0;
  if(fx) for(const k in ELAN_W) if(typeof fx[k]==="number") v += fx[k]*ELAN_W[k];
  if(fx&&fx.conc&&fx.conc.adv) v += fx.conc.adv*.3;
  return v;
}
// un choix se juge face aux autres réponses possibles : la moins bonne fait reculer, un pari réussi fait bondir
// `os` : [{fx}] ou [{risk:{p,good,bad}}], `res` : les effets vraiment obtenus
function elanChoice(os,res){
  const vals = os.map(o=>{
    if(!o.risk) return elanValue(o.fx);
    const q = clamp(typeof o.risk.p==="function"?o.risk.p():o.risk.p,0,1);
    return q*elanValue(o.risk.good)+(1-q)*elanValue(o.risk.bad);
  });
  if(vals.length<2) return null;
  const d = clamp(elanValue(res)-vals.reduce((a,b)=>a+b,0)/vals.length,-5,5);
  p.elan = p.elan||newElan(); p.elan.c += d;
  return Math.abs(d)<.75?null:{k:"Progression",v:Math.sign(d)*Math.max(1,Math.round(Math.abs(d)))};
}
// une action de match compte selon sa difficulté : réussir un geste très risqué rapporte plus qu'une passe sûre
function elanMatch(ok,q){ p.elan = p.elan||newElan(); p.elan.m += (ok?1-q:-q)*1.8; }
// au bilan : jusqu'à 28 ans, l'élan change le potentiel ; ensuite, il freine ou accélère le déclin
function elanSeason(){
  const e = p.elan||newElan(), sum = e.c+e.m;
  p.elan = newElan();
  if(p.age>28) return {old:true,c:e.c,m:e.m,g:clamp(sum/12,-1,1),d:0};
  // plus on est haut, plus chaque point se paie : passer de 90 à 95 demande des saisons presque parfaites
  const was = p.pot, step = clamp(Math.round(sum/ELAN_PAR*(sum>0?clamp((101-was)/14,.3,1):1)),-3,3);
  p.pot = clamp(p.pot+step,Math.min(99,Math.max(40,p.lvl)),99);
  return {c:e.c,m:e.m,g:0,d:p.pot-was,pot:p.pot};
}
const elanWord = v=>v>=5?["une vraie poussée","up"]:v>=1.5?["un plus","up"]:v>-1.5?["ni bien ni mal","muted"]:v>-5?["un frein","down"]:["un gros frein","down"];
function elanCard(L){
  const e = L.elan; if(!e) return "";
  const line = (n,v)=>{ const [w,c] = elanWord(v); return `<span><small>${n}</small><b class="${c}">${w}</b></span>`; };
  const head = e.old?(e.g>=.3?"Tu retiens le temps":e.g<=-.3?"Le temps te rattrape plus vite":"Le temps passe, à son rythme")
    :e.d>0?"Ton potentiel monte":e.d<0?"Ton potentiel recule":"Ton potentiel ne bouge pas";
  return `<div class="card elan"><h3>📈 ${head}${e.d?` <span class="${e.d>0?"up":"down"}">${e.d>0?"+":"−"}${Math.abs(e.d)}</span>`:""}</h3>
    <div class="elan-row">${line("Tes choix",e.c)}${line("Tes matchs",e.m)}</div>
    <p class="muted">${e.old?"Après 28 ans, tes choix et tes gestes ne font plus grandir ton potentiel, mais ils ralentissent le déclin.":"Forme, moral, confiance du coach, temps de jeu et gestes réussis font grandir un joueur. L'argent et la gloire, non."}</p></div>`;
}

/* ============ Ce que le centre a fait de toi ============ */
// le dossier de Vasseur (confiance et matchs joués) déplace le potentiel, de −6 à +8
function centrePot(c){
  const d = clamp(Math.round((cfMine(c)-66)/4)+(c.out==="renvoye"?-2:0),-6,8);
  p.pot = clamp(p.pot+d,40,99);
  return d;
}
const centrePotHtml = d=>`<div class="delta"><span class="${d>0?"up":d<0?"down":"muted"}">${d>0?`Trois ans de travail : potentiel +${d}`:d<0?`Trois ans difficiles : potentiel −${-d}`:"Trois ans au centre : ton potentiel reste le même"}</span></div>`;

/* ============ Ce qu'une action de match peut donner ============ */
function stakeTag(o){
  const k = o.ok||{};
  return k.us?`<span class="stake">${k.me==="g"?"pour marquer":k.me==="a"?"pour faire marquer":"pour une occasion"}</span>`:"";
}
