/* ============ Sensations : chaque geste répond ============ */
// - Sur écran tactile, une petite vibration à chaque bouton touché (seulement si le son est activé, comme les autres vibrations).
// - Les jauges glissent de l'ancienne valeur à la nouvelle, le chiffre défile, et un éclair vert ou rouge dit dans quel sens ça a bougé.
// - Après un choix risqué, le résultat s'allume en or quand ça passe (vibration courte et joyeuse) ou tremble en rouge quand ça casse.
// Tout passe par l'observation de la page : aucun écran n'a besoin de savoir que ce fichier existe.
(function(){
  if(typeof document==="undefined"||!document.body||typeof MutationObserver==="undefined"||typeof matchMedia!=="function") return;
  const reduce = ()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = ()=>matchMedia("(pointer: coarse)").matches;
  const buzz = pat=>{ try{ if(soundOn&&navigator.vibrate&&navigator.userActivation?.hasBeenActive) navigator.vibrate(pat); }catch(e){} };

  document.addEventListener("pointerdown",e=>{
    if(!coarse()||!(e.target instanceof Element)) return;
    const b = e.target.closest("button,.btn,[role=button]");
    if(b&&!b.hasAttribute("disabled")) buzz(8);
  },{capture:true,passive:true});

  // dernière valeur vue pour chaque jauge du joueur en cours
  const last = new Map();
  function animBar(el){
    const k = `${typeof p!=="undefined"&&p?p.name:""}|${el.dataset.bar}`, v = Number(el.dataset.v);
    if(!el.dataset.bar||isNaN(v)) return;
    const was = last.get(k); last.set(k,v);
    if(was==null||was===v||reduce()) return;
    const f = /** @type {HTMLElement|null} */ (el.querySelector(".f")), num = el.querySelector("b");
    if(f){
      f.style.transition = "none"; f.style.width = Math.max(0,Math.min(100,was))+"%"; void f.offsetWidth;
      f.style.transition = "width .9s cubic-bezier(.2,.9,.3,1)"; f.style.width = Math.max(0,Math.min(100,v))+"%";
    }
    if(num&&typeof requestAnimationFrame==="function"){
      const t0 = performance.now(), d = 800;
      const step = t=>{ const x = Math.min(1,(t-t0)/d), e = 1-Math.pow(1-x,3); num.textContent = String(Math.round(was+(v-was)*e)); if(x<1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    el.classList.remove("bar-up","bar-down"); void el.offsetWidth;
    el.classList.add(v>was?"bar-up":"bar-down");
    setTimeout(()=>el.classList.remove("bar-up","bar-down"),1300);
  }

  function seen(n){
    if(!(n instanceof Element)) return;
    const bars = n.matches(".bar[data-bar]")?[n]:n.querySelectorAll(".bar[data-bar]");
    bars.forEach(b=>animBar(/** @type {HTMLElement} */ (b)));
    const t = n.matches(".toast-win,.toast-lose")?n:n.querySelector(".toast-win,.toast-lose");
    if(t) buzz(t.classList.contains("toast-win")?[18,40,18,40,70]:140);
  }
  new MutationObserver(list=>{ for(const r of list) r.addedNodes.forEach(seen); }).observe(document.body,{childList:true,subtree:true});
})();
