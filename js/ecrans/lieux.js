// Trajectoire · Les lieux : chaque histoire se passe quelque part. Une photo choisie pour elle, et le son de l'endroit
// (synthétisé, sans fichier) : la pluie, un vestiaire, un couloir d'hôpital, un stade qu'on entend derrière un mur.
/* ============ Où se passe chaque histoire ============ */
const LIEUX = {
  bureau:["bureau-vasseur","coachTete coachDur coachFroid coachFroidSuite coachNouveau nouveauCoach actPercee brassardRetire poteTransfert pret libre venteDirigeant ultimatumPresident coachTacticien chVideo systeme milSentinelle gbPieds coachJeunes veteran joker dette impayes ownCoach rachat rachatSuite rivalMemeClub poste clauseRetour mercatoHiver"],
  parking:["parking-agent","agent cfKessler concEnsemble taupe pari amiArgent agentRequinPige voiture ultras cfNinoPro d2Appel fetardBoite releguable potePari"],
  gare:["gare-pluie","malDuPays amour cfVasseurPart poteSuivre cfSachaMer cfVasseurAppel"],
  hopital:["hopital-nuit","jeuneFan parentsSante croises rivalBlessure accouchement naissance cfSachaDur ischiosRechute visiteMedicale"],
  chambre:["internat-nuit","insomnie solitude videMoral console poteHotel concChambre localisation oubli cfVideo concDouleur badBuzz passe voisins"],
  jeunes:["match-jeunes","pepite academieVisite fondationSuite enfantFoot parentPression temoin d2Speaker d2Montee heirCompare filsDuRival ownGamin formateur cfNino"],
  centre:["centre-exterieur","drone stage concArrivee eqSeances canicule yoga blesseCoequipier nutri d2Boulanger coachPerso concInstalle poteAdieu"],
  couloir:["vestiaire-pros","actFin concReleveConseil concReleveNumero eqBrassard eqCrampons adieu coachPere concBagarre hommage jealousPaix chClans ownSelf chRecup"],
  tunnel:["tunnel","bagarreRetour stadeHostile derbyVille cfSachaDuel premiereConvoc concurrentRevanche chEchauffement brassardTitre genouRetour remontada dernierDerby titreBlesse"],
  tribunes:["tribunes","chant jubile retourOvation retourSifflets sifflets fumigenes racisme maillotFan anciensClub centenaire d2Coupe pionnier"],
  matchs:["match","maintien buteurDerniere coupeAfrique titreRival spectacle selfie legendeRecord concReleveErreur"],
  penalty:["tirs-au-but","penalty penaltyGB tireurDesigne"],
  rue:["une-pays","ultrasSuite footRoi soiree investirSuite"],
  presse:["conference","interview chDerniere concPresse arbitre taupeSuite pariRetour droitsHumains poteCourbes rivalPlateau rivalPresse discretRumeur agentScandale filsComparaison provocSuite pepiteStar"],
  signature:["une-signature","commission augment familleContrat cfValmontRappel"],
  maillot:["mercato","galactique numero"],
  prix:["ceremonie","prodigePression"],
  souvenir:["echo","grandmere prof cfNinoLettre cfPromesse familleRetour amiJalousie"]
};
const LIEU_DE = {};
for(const k in LIEUX) for(const id of LIEUX[k][1].split(" ")) LIEU_DE[id] = k;
// la photo d'un lieu pour cette histoire, ou rien : la photo de sa catégorie prend le relais
const lieuImg = id=>LIEU_DE[id]?`img/${LIEUX[LIEU_DE[id]][0]}.webp`:null;

/* ============ Le son d'un lieu ============ */
// le son suit la photo à l'écran : le centre, la carrière et l'épilogue ont donc le même décor sonore au même endroit
const DECOR_IMG = {
  "essai-pluie":"pluie","gare-pluie":"pluie","parking-agent":"nuit","internat-nuit":"nuit","centre-exterieur":"dehors","match-jeunes":"dehors",
  "bureau-vasseur":"bureau","une-signature":"bureau",argent:"bureau",perso:"maison",echo:"maison","caisse-soir":"neon","hopital-nuit":"hopital",sante:"hopital",
  vestiaire:"vestiaire","vestiaire-pros":"vestiaire",tunnel:"loin",conference:"presse",medias:"presse",ceremonie:"presse",
  tribunes:"stade",terrain:"stade",match:"stade","tirs-au-but":"stade",selection:"stade",rival:"stade","une-pays":"stade","une-transfert":"stade",mercato:"stade"
};
// couches de bruit filtré : [type, fréquence, finesse, volume, vitesse de la houle] ; puis un petit bruit de temps en temps
const DECORS = {
  pluie:{bed:[["highpass",2600,.4,.2,.05],["bandpass",700,.5,.16,.09]],every:[260,900],hit:(a,o)=>decorTone(a,o,1500+Math.random()*1800,.03,.012)},
  nuit:{bed:[["lowpass",260,.5,.26,.06]],every:[2600,7000],hit:(a,o)=>{ for(let i=0;i<4;i++) decorTone(a,o,4300,.035,.007,i*.07); }},
  dehors:{bed:[["bandpass",420,.4,.26,.08],["highpass",3800,.4,.03,.13]],every:[3000,8000],hit:(a,o)=>{ const f = 2300+Math.random()*1200; for(let i=0;i<3;i++) decorTone(a,o,f*(1+i*.08),.07,.009,i*.13); }},
  bureau:{bed:[["lowpass",190,.5,.3,.03]],every:[1000,1000],hit:(a,o)=>{ decorTone(a,o,1900,.018,.013); }},
  maison:{bed:[["lowpass",240,.5,.26,.04]]},
  neon:{bed:[["bandpass",120,6,.5,.02],["lowpass",300,.5,.2,.05]],every:[1500,4200],hit:(a,o)=>decorTone(a,o,1050,.07,.013)},
  hopital:{bed:[["lowpass",210,.5,.3,.03]],every:[1900,1900],hit:(a,o)=>decorTone(a,o,880,.11,.011)},
  vestiaire:{bed:[["bandpass",330,.9,.3,.11],["lowpass",160,.5,.25,.04]],every:[2200,6000],hit:(a,o)=>decorTone(a,o,1250,.05,.016,0,620)},
  presse:{bed:[["bandpass",480,1,.34,.13],["bandpass",1100,1.2,.12,.17]],every:[350,2300],hit:(a,o)=>decorNoise(a,o,3600,.045,.09)},
  stade:{bed:[["bandpass",340,1,.55,.07],["bandpass",820,1.3,.34,.11]]},
  loin:{bed:[["lowpass",280,.8,.42,.09]]}
};
const DECOR = {k:null,cur:null,buf:null};
function decorTone(a,out,f,dur,vol,at,to){
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime+(at||0);
  o.frequency.setValueAtTime(f,t); if(to) o.frequency.exponentialRampToValueAtTime(to,t+dur);
  g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+.005); g.gain.exponentialRampToValueAtTime(.0001,t+dur+.02);
  o.connect(g).connect(out); o.start(t); o.stop(t+dur+.05);
}
function decorNoise(a,out,f,dur,vol){
  const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  s.buffer = DECOR.buf; b.type = "bandpass"; b.frequency.value = f;
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(b).connect(g).connect(out); s.start(t,Math.random()*4,dur+.02);
}
// passe d'un lieu à l'autre en fondu ; null : silence
function decor(k){
  if(!soundOn||ui.quick||(typeof document!=="undefined"&&document.hidden)) k = null;
  if(k===DECOR.k) return;
  const was = DECOR.cur; DECOR.k = k; DECOR.cur = null;
  if(was){ clearTimeout(was.timer); try{ was.g.gain.setTargetAtTime(0,AC.currentTime,.35); }catch(e){} setTimeout(()=>was.srcs.forEach(s=>{ try{ s.stop(); }catch(e){} }),1800); }
  const D = DECORS[k]; if(!D) return;
  const a = ac(); if(!a){ DECOR.k = null; return; }
  if(!DECOR.buf||DECOR.buf.sampleRate!==a.sampleRate) DECOR.buf = pinkBuffer(a,6);
  const g = a.createGain(), srcs = []; g.gain.value = 0; g.gain.setTargetAtTime(.45,a.currentTime,.9); g.connect(a.destination);
  for(const [type,f,q,v,rate] of D.bed){
    const s = a.createBufferSource(), b = a.createBiquadFilter(), v0 = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
    s.buffer = DECOR.buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q;
    v0.gain.value = v; lfo.frequency.value = rate; lg.gain.value = v*.3; lfo.connect(lg).connect(v0.gain); lfo.start();
    s.connect(b).connect(v0).connect(g); s.start(0,Math.random()*5); srcs.push(s,lfo);
  }
  const cur = DECOR.cur = {g,srcs,/** @type {any} */ timer:0};
  if(D.every){ const next = ()=>{ cur.timer = setTimeout(()=>{ if(DECOR.cur!==cur) return; if(a.state==="running") D.hit(a,g); next(); },D.every[0]+Math.random()*(D.every[1]-D.every[0])); }; next(); }
}
// le son qui va avec l'écran affiché ; au centre, une scène sans photo garde le son de la précédente
function decorOf(src){ const m = /img\/([\w-]+)\.webp/.exec(src||""); return m?DECOR_IMG[m[1]]||null:null; }
function decorSync(){
  if(typeof document==="undefined"||!document.querySelector) return;
  if(STADE.bed) return decor(null); // un match a déjà sa foule
  if(document.querySelector("#app .cf-rain")) return decor("pluie");
  const im = document.querySelector("#app .scene-photo"), cf = /** @type {HTMLElement} */ (document.querySelector("#app .cf-img"));
  const k = decorOf(im?im.getAttribute("src"):cf&&cf.style?cf.style.backgroundImage:"");
  if(!k&&!im&&!cf&&document.querySelector("#app .cf .decide")) return;
  decor(k);
}
if(typeof document!=="undefined"&&document.addEventListener) document.addEventListener("visibilitychange",()=>document.hidden?decor(null):decorSync());

/* ============ Ce qui entoure l'histoire ============ */
// classement, concurrent et brèves restent à portée de doigt, repliés, pour laisser la scène seule à l'écran
function autourHtml(html){ return html.trim()?`<details class="autour"><summary>${ic("news")}<span>Autour de toi cette semaine</span>${ic("chev","chev")}</summary>${html}</details>`:""; }
