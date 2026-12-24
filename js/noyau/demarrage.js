// Trajectoire · Raccourcis clavier et lancement du jeu (chargé en dernier)
/* ============ Raccourcis clavier ============ */
document.addEventListener("keydown",e=>{
  const target = /** @type {HTMLElement} */ (e.target);
  if(target.tagName==="INPUT"||target.tagName==="TEXTAREA"||e.ctrlKey||e.metaKey||e.altKey) return;
  const ov = document.querySelector(".overlay");
  if(ov){
    if(e.key==="Escape") closeOverlay(ov);
    // un appel urgent se répond au clavier, comme les événements
    else if(/^[1-9]$/.test(e.key)&&ov.querySelector(".urgent")){
      const b = /** @type {HTMLElement} */ (ov.querySelectorAll(".btn")[+e.key-1]);
      if(b){ b.click(); e.preventDefault(); }
    }
    return;
  }
  // une autre fenêtre est ouverte (la une du journal, la consigne d'un mini-jeu) : les touches ne traversent pas
  if(document.querySelector("[aria-modal=true]")) return;
  if(/^[1-9]$/.test(e.key)){
    const t = /** @type {HTMLElement[]} */ ([...document.querySelectorAll("#app .btn")]).filter(x=>x.querySelector("kbd"))[+e.key-1];
    if(t){ t.click(); e.preventDefault(); }
  } else if(e.key==="Enter"&&!(document.activeElement instanceof HTMLButtonElement)){
    const b = /** @type {HTMLElement} */ (document.querySelector("#app .btn.primary"));
    if(b){ b.click(); e.preventDefault(); }
  }
});

// un lien de défi (entre amis, les 5 du jour, une ligue, la carrière d'un pote) ouvre directement le défi ; sinon, l'accueil
if(!friendFromLink()&&!cinqFromLink()&&!ligueFromLink()&&!poteFromLink()) home();
