// Trajectoire · Visages : des photos (img/visages/) pour ton joueur et tous les personnages du jeu.
// Une photo qui manque est remplacée par le footballeur 3D en buste, rendu une fois puis gardé.
const LOOKS = {
  skin:{n:"Teint",v:["#f6d7c3","#e9b897","#c98e66","#a86b45","#7a4a2c","#4f2f1d"]},
  hair:{n:"Coiffure",v:["Rasé","Court","Bouclé","Long","Crête","Tresses"]},
  hairC:{n:"Cheveux",v:["#1c1410","#4a2c1a","#7b4f2c","#d9b25f","#b4512b","#d8d4cc"]}
};
// les visages proposés pour ton joueur : img/visages/joueur-1.webp … joueur-5.webp. Chaque visage garde un teint et
// des cheveux, pour habiller le joueur 3D des mini-jeux et remplacer la photo tant qu'elle n'existe pas.
const FACES = [
  {skin:1,hair:2,hairC:1}, // peau claire, cheveux châtains ondulés
  {skin:2,hair:2,hairC:0}, // peau mate, cheveux noirs bouclés
  {skin:5,hair:0,hairC:0}, // peau noire, crâne rasé
  {skin:3,hair:2,hairC:1}, // métis, cheveux bruns bouclés
  {skin:0,hair:1,hairC:3}  // peau très claire, cheveux blonds
];
const faceLook = i=>({face:i,...FACES[i]});
const randomLook = ()=>faceLook(RI(0,FACES.length-1));
// apparence stable dérivée du nom (sauvegardes d'avant les visages, personnages sans photo)
const lookFromName = n=>{ const h = hashStr(n); return {skin:h%6,hair:(h>>>3)%2,hairC:(h>>>6)%5}; };
const lookSkin = l=>LOOKS.skin.v[l?.skin??2], lookHair = l=>LOOKS.hairC.v[l?.hairC??0];
// le visage d'une ancienne sauvegarde : celui dont le teint est le plus proche
const lookFace = l=>l?.face!=null&&FACES[l.face]?l.face:FACES.reduce((b,f,i)=>Math.abs(f.skin-(l?.skin??2))<Math.abs(FACES[b].skin-(l?.skin??2))?i:b,0);

// les personnages par rôle : img/visages/<rôle>-<n>.webp ; chacun garde toujours la même photo (tirée de son nom)
const NPC_FACES = {coach:4, agent:3, dirigeant:4, coequipier:4}; // les supporters (fan) n’ont pas encore de photos
const npcSrc = (role,name)=>NPC_FACES[role]?`img/visages/${role}-${hashStr(String(name))%NPC_FACES[role]+1}.webp`:null;

/* ============ Le footballeur 3D en buste (quand la photo manque) ============ */
const PORTRAIT_KEY = "trajectoire_portraits2", PORTRAIT_MAX = 90;
try{ localStorage.removeItem("trajectoire_portraits"); }catch(e){} // portraits de l’ancien modèle
let portraitCache = null; /** @type {Map<string,any[]>} */ const portraitWait = new Map(); let portraitTimer = 0;
function portraits(){
  if(!portraitCache){ try{ portraitCache = JSON.parse(localStorage.getItem(PORTRAIT_KEY))||{}; }catch(e){ portraitCache = {}; } }
  return portraitCache;
}
const portraitKey = (l,shirt)=>[l.skin??2,l.hairC??0,l.hair??1,String(shirt||"").replace(/\s+/g,"")].join("|");
function portraitSave(){
  const c = portraits(), keys = Object.keys(c);
  for(const k of keys.slice(0,Math.max(0,keys.length-PORTRAIT_MAX))) delete c[k]; // les plus anciens partent en premier
  try{ localStorage.setItem(PORTRAIT_KEY,JSON.stringify(c)); }catch(e){}
}
// rend les portraits en attente dès que la 3D est là, puis remplace les médaillons d'attente à l'écran
function portraitQueue(key,look,shirt){
  if(portraitWait.has(key)||typeof Stade3D==="undefined"||typeof document==="undefined") return;
  portraitWait.set(key,[look,shirt]);
  if(portraitTimer) return;
  portraitTimer = setTimeout(()=>Stade3D.load().then(ok=>{
    portraitTimer = 0; if(!ok) return;
    const c = portraits();
    for(const [k,[l,sh]] of [...portraitWait]){
      portraitWait.delete(k);
      const url = c[k] || Stade3D.portrait({skin:lookSkin(l),hair:lookHair(l),bald:l.hair===0,style:l.hair,shirt:sh});
      if(!url) continue;
      delete c[k]; c[k] = url;
      document.querySelectorAll(`[data-pk="${CSS.escape(k)}"]`).forEach(el=>{ el.outerHTML = faceTag(url,el.getAttribute("data-sz")); });
    }
    portraitSave();
  }),600);
}
const faceTag = (url,sz,extra="")=>`<img class="avatar-svg avatar-3d" src="${url}" width="${sz}" height="${sz}" alt="" aria-hidden="true" decoding="async"${extra}>`;
// le buste 3D, ou un médaillon vide le temps qu'il soit rendu
function face3d(l,sz,shirt){
  if(typeof document!=="undefined"&&typeof Stade3D!=="undefined"){
    const key = portraitKey(l,shirt), url = portraits()[key];
    if(url) return faceTag(url,sz);
    portraitQueue(key,l,shirt);
    return `<span class="avatar-svg avatar-3d avatar-wait" data-pk="${esc(key)}" data-sz="${sz}" style="width:${sz}px;height:${sz}px" aria-hidden="true"></span>`;
  }
  return `<span class="avatar-svg avatar-3d avatar-wait" style="width:${sz}px;height:${sz}px" aria-hidden="true"></span>`;
}
// une photo absente (pas encore générée) : on passe au buste 3D de la même apparence
function faceMissing(el){
  const l = {skin:+el.dataset.sk,hairC:+el.dataset.hc,hair:+el.dataset.h};
  el.onerror = null; el.outerHTML = face3d(l,el.getAttribute("width"),el.dataset.sh);
}
function facePhoto(src,l,sz,shirt){
  return faceTag(src,sz,` data-sk="${l.skin??2}" data-hc="${l.hairC??0}" data-h="${l.hair??1}" data-sh="${esc(shirt)}" onerror="faceMissing(this)"`);
}
// ton joueur (ou tout personnage qui a un visage choisi) ; un look sans visage prend le buste 3D
function avatarSvg(look,size,shirtColor){
  const l = look||lookFromName("?"), sz = size||48, shirt = shirtColor||"#5b3fd6";
  if(l.face!=null&&FACES[l.face]) return facePhoto(`img/visages/joueur-${l.face+1}.webp`,l,sz,shirt);
  return face3d(l,sz,shirt);
}
// un personnage du jeu d'après son rôle et son nom
function npcAvatar(role,name,size,shirtColor){
  const l = lookFromName(String(name)), sz = size||48, shirt = shirtColor||"#3b3f6b", src = npcSrc(role,name);
  return src?facePhoto(src,l,sz,shirt):face3d(l,sz,shirt);
}
// éditeur : les visages côte à côte, celui choisi en grand ; fn est appelée avec ("face", numéro)
function lookEditor(look,fn){
  const cur = lookFace(look);
  return `<div class="look"><div class="look-prev">${avatarSvg(faceLook(cur),88)}</div><div class="look-faces" role="radiogroup" aria-label="Visage">${FACES.map((f,i)=>
    `<button type="button" class="look-face${i===cur?" on":""}" role="radio" aria-checked="${i===cur}" aria-label="Visage ${i+1}" onclick="${fn}('face',${i})">${avatarSvg(faceLook(i),44)}</button>`).join("")}</div></div>`;
}
const cycle = (look,k,d)=>{ if(k==="face") Object.assign(look,faceLook(d)); };
// pendant la création
function draftLook(k,d){ draft.name = $("#nm").value; cycle(draft.look,k,d); draft.keep = true; createStep(0); }
// depuis « Ma vie »
function myLook(k,d){ cycle(p.look,k,d); try{ localStorage.setItem("trajectoire_look",JSON.stringify(p.look)); }catch(e){} save(); document.querySelector(".overlay")?.remove(); vieScreen(); }
