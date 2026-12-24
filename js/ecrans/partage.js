// Trajectoire · Le partage : la carte de fin de carrière en format story (1080 × 1920) et le film de carrière en vidéo
// courte (canvas + MediaRecorder, sans dépendance). Les deux reprennent les données de la carrière ; la vidéo relit les
// images du film (careerFilmFrames) et les anime une à une.

const SW = 1080, SH = 1920;
const SD = "'Barlow Condensed','Arial Narrow',sans-serif", SB = "system-ui,'Segoe UI',sans-serif";
const slug = s=>String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
// enregistre un fichier : par la capacité de téléchargement si elle existe, sinon par un lien classique
// label : le texte du bouton à remettre si le joueur ferme la feuille de partage sans rien choisir
async function saveBlob(blob,fn,btn,okLabel,label){
  const dl = window.claude?.use?await window.claude.use("downloads").catch(()=>null):null;
  if(dl){ try{ await dl.save({filename:fn,data:blob}); if(btn) btn.textContent = okLabel; return true; }catch(e){ if(e?.code==="declined"){ if(btn) btn.textContent = "Téléchargement annulé"; return false; } } }
  // sur téléphone, la feuille de partage du système : Instagram, WhatsApp, Photos… plutôt qu'un fichier perdu dans Téléchargements
  const shared = await shareBlob(blob,fn);
  if(shared==="ok"){ if(btn) btn.textContent = "✅ Partagé"; return true; }
  if(shared==="annule"){ if(btn&&label) btn.textContent = label; return true; }
  // le geste du joueur a expiré pendant la préparation : une image s'affiche avec son propre bouton Partager, une vidéo se télécharge
  if(shared==="refuse"&&blob.type.startsWith("image/")) return false;
  return downloadBlob(blob,fn,btn,okLabel);
}
function downloadBlob(blob,fn,btn,okLabel){
  try{ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); if(btn) btn.textContent = okLabel; return true; }
  catch(e){ return false; }
}
// partage natif d'un fichier, seulement sur un écran tactile (sur ordinateur, un vrai téléchargement est plus utile)
// "ok" partagé · "annule" le joueur a fermé la feuille · "refuse" le navigateur a refusé · null pas de partage possible
const touchDevice = ()=>typeof matchMedia==="function"&&matchMedia("(pointer: coarse)").matches;
function canShareFile(blob,fn){
  try{ return touchDevice()&&!!navigator.canShare&&navigator.canShare({files:[new File([blob],fn,{type:blob.type})]}); }
  catch(e){ return false; }
}
async function shareBlob(blob,fn){
  if(!canShareFile(blob,fn)) return null;
  try{ await navigator.share({files:[new File([blob],fn,{type:blob.type})],title:"Trajectoire"}); return "ok"; }
  catch(e){ return e?.name==="AbortError"?"annule":"refuse"; }
}
// l'image prête, dans une fenêtre : partager (téléphone), enregistrer, ou appui long en dernier recours
function showImage(src,blob,fn,alt){
  const share = blob&&canShareFile(blob,fn);
  const div = openOverlay(`<div class="img-sheet"><img src="${src}" alt="${esc(alt||t("Carte joueur de {0}",[p.name]))}">
    ${share?`<button class="btn primary" data-act="share">📤 Partager</button>`:""}${blob?`<button class="btn${share?"":" primary"}" data-act="save">⬇️ Enregistrer l'image</button>`:""}
    <p class="muted">${blob?"Ou appui long sur l'image pour l'enregistrer.":"Clic droit ou appui long sur l'image pour l'enregistrer."}</p>
    <button class="btn" data-act="close">Fermer</button></div>`,alt||"Image");
  div.addEventListener("click",async e=>{
    const b = /** @type {HTMLElement} */ (e.target)?.closest?.("[data-act]"), act = b?.getAttribute("data-act");
    if(act==="close") closeOverlay(div);
    else if(act==="save") downloadBlob(blob,fn,b,"✅ Image enregistrée");
    else if(act==="share"){ const r = await shareBlob(blob,fn); if(r==="ok") b.textContent = "✅ Partagé"; else if(r==="refuse") downloadBlob(blob,fn,b,"✅ Image enregistrée"); }
  });
}
// texte sur plusieurs lignes, centré, renvoie le bas du bloc
function wrapText(g,txt,x,y,maxW,lh){
  const words = String(txt).split(/\s+/), lines = []; let cur = "";
  for(const w of words){ const t = cur?cur+" "+w:w; if(g.measureText(t).width>maxW&&cur){ lines.push(cur); cur = w; } else cur = t; }
  if(cur) lines.push(cur);
  lines.forEach((l,i)=>g.fillText(l,x,y+i*lh));
  return y+lines.length*lh;
}
function storyBg(g,k){
  const gr = g.createLinearGradient(0,0,0,SH); gr.addColorStop(0,"#070a20"); gr.addColorStop(.45,"#141a4a"); gr.addColorStop(1,"#070a20");
  g.fillStyle = gr; g.fillRect(0,0,SW,SH);
  // halo aux couleurs du club, et les projecteurs
  const h = g.createRadialGradient(SW/2,640,40,SW/2,640,900); h.addColorStop(0,k.a); h.addColorStop(1,"rgba(0,0,0,0)");
  g.globalAlpha = .55; g.fillStyle = h; g.fillRect(0,0,SW,SH); g.globalAlpha = 1;
  for(const x of [140,SW-140]){ const s = g.createRadialGradient(x,90,0,x,90,420); s.addColorStop(0,"rgba(255,248,220,.35)"); s.addColorStop(1,"rgba(255,248,220,0)"); g.fillStyle = s; g.fillRect(0,0,SW,700); }
}
async function drawStory(){
  const cv = document.createElement("canvas"); cv.width = SW; cv.height = SH;
  const g = cv.getContext("2d"), t = careerTotals(), s = careerSummary(), k = clubColors(p.club), gr = careerGrade();
  try{ await document.fonts.load(`800 80px ${SD}`); }catch(e){}
  storyBg(g,k);
  g.textAlign = "center"; g.fillStyle = "#f7c548"; g.font = `800 italic 64px ${SD}`; g.fillText("TRAJECTOIRE",SW/2,150);
  const av = await svgImage(avatarSvg(p.look||lookFromName(p.name),360,k.a)); if(av) g.drawImage(av,SW/2-180,230,360,360);
  g.fillStyle = "#fff"; let fs = 120; g.font = `800 ${fs}px ${SD}`;
  while(g.measureText(p.name.toUpperCase()).width>SW-120&&fs>60){ fs -= 4; g.font = `800 ${fs}px ${SD}`; }
  g.fillText(p.name.toUpperCase(),SW/2,720);
  g.font = `600 38px ${SB}`; g.fillStyle = "rgba(255,255,255,.75)"; g.fillText(`${POS[p.pos].n} · ${COUNTRIES[p.country].name} · ${p.seasons.length} saisons`,SW/2,785);
  const title = careerTitles()[0];
  if(title){ g.fillStyle = "#f7c548"; g.font = `800 italic 72px ${SD}`; wrapText(g,`« ${title.n} »`,SW/2,890,SW-140,80); }
  g.fillStyle = "rgba(255,255,255,.9)"; g.font = `700 44px ${SD}`; g.fillText(`${gr.label.toUpperCase()} · ${gr.v}/100`,SW/2,1010);
  // les chiffres, en grille
  const cells = [["Matchs",t.apps],[p.pos==="GB"?"Clean sheets":"Buts",p.pos==="GB"?t.cs:t.g],["Trophées",s.trophies],["Ballons d'Étoile",s.stars],["Sélections",p.caps],["Niveau max",s.peak]];
  cells.forEach(([lab,v],i)=>{
    const x = 120+(i%3)*(SW-240)/3, y = 1080+Math.floor(i/3)*210, w = (SW-240)/3-24;
    g.fillStyle = "rgba(255,255,255,.07)"; roundRect(g,x,y,w,180,26); g.fill();
    g.fillStyle = "#fff"; g.font = `800 88px ${SD}`; g.fillText(String(v),x+w/2,y+105);
    g.fillStyle = "rgba(255,255,255,.65)"; g.font = `600 28px ${SB}`; g.fillText(lab,x+w/2,y+150);
  });
  // les plus beaux trophées et le parcours
  const grouped = {}; p.trophies.forEach(x=>{ const n = x.t.replace(/ \d{4}$/,""); grouped[n] = (grouped[n]||0)+1; });
  const best = Object.entries(grouped).sort((a,b)=>b[1]-a[1]).slice(0,4);
  g.font = `600 36px ${SB}`; g.fillStyle = "#fff";
  let y = 1560;
  if(best.length) for(const [n,c] of best){ g.fillText(`🏆 ${c>1?c+"× ":""}${n}`,SW/2,y); y += 52; }
  else { g.fillStyle = "rgba(255,255,255,.7)"; g.fillText("Une carrière sans trophée, mais pas sans histoire.",SW/2,y); y += 52; }
  g.fillStyle = "rgba(255,255,255,.6)"; g.font = `500 30px ${SB}`;
  wrapText(g,p.clubsHist.join(" → "),SW/2,Math.max(y+20,1790),SW-160,38);
  return cv;
}
async function exportStory(btn){
  const label = btn.textContent; btn.textContent = "Préparation de l'image…";
  try{
    const cv = await drawStory(), blob = await new Promise(r=>cv.toBlob(r,"image/png"));
    if(!blob||!(await saveBlob(blob,`trajectoire-story-${slug(p.name)}.png`,btn,"✅ Image enregistrée",label))){ btn.textContent = label; showImage(cv.toDataURL("image/png"),blob,`trajectoire-story-${slug(p.name)}.png`,t("Story de carrière de {0}",[p.name])); }
  }catch(e){ btn.textContent = label; }
}

/* ============ Un grand moment à partager : la une du journal au format story ============ */
// Premier contrat pro, premier trophée, gros transfert, Ballon d'Étoile… la une s'affiche avec « Partager ce moment ».
// L'image porte le lien du jeu (celui du défi quand la carrière en est un) pour que l'ami puisse jouer tout de suite.
const plain = h=>{ const d = document.createElement("div"); d.innerHTML = String(h||""); return d.textContent||""; };
function loadImg(src){ return new Promise(r=>{ const im = new Image(); im.onload = ()=>r(im); im.onerror = ()=>r(null); im.src = src; }); }
// la une elle-même : papier crème, bandeau, titre, photo, chapeau (940 × 1300) ; elle sert aussi au clip de carrière
async function drawPaper(u){
  const w = SW-140, h = 1300, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  g.fillStyle = "#f4efe3"; roundRect(g,0,0,w,h,14); g.fill();
  g.fillStyle = "#14172b"; g.font = `800 52px ${SD}`; g.textAlign = "left"; g.fillText(t("Le Quotidien du Ballon").toUpperCase(),50,90);
  g.textAlign = "right"; g.font = `600 34px ${SB}`; g.fillText(String(u.date||""),w-50,88);
  g.fillRect(50,115,w-100,5);
  g.textAlign = "center"; g.fillStyle = "#b8202f"; g.font = `800 38px ${SD}`; g.fillText(t(plain(u.k)).toUpperCase(),w/2,180);
  g.fillStyle = "#14172b"; let fs = 104; const head = t(plain(u.h));
  g.font = `800 ${fs}px ${SD}`;
  // le titre tient sur trois lignes au plus
  const lines = s=>{ const ws = s.split(/\s+/); let n = 1, cur = ""; for(const x of ws){ const tt = cur?cur+" "+x:x; if(g.measureText(tt).width>w-110&&cur){ n++; cur = x; } else cur = tt; } return n; };
  while(lines(head)>3&&fs>64){ fs -= 6; g.font = `800 ${fs}px ${SD}`; }
  const py = wrapText(g,head,w/2,180+fs,w-110,fs*.98)+10, im = u.img?await loadImg(`img/${u.img}.webp`):null, ph = Math.min(560,h-py-190);
  if(im) coverImg(g,im,50,py,w-100,ph);
  g.fillStyle = "#2a2d40"; g.font = `500 36px ${SB}`;
  wrapText(g,t(plain(u.s)),w/2,py+ph+60,w-120,46);
  return cv;
}
// une photo qui remplit un cadre sans se déformer ; z la grossit, dx la fait glisser
function coverImg(g,im,x,y,w,h,z=1,dx=0){
  const r = Math.max(w/im.width,h/im.height)*z, iw = im.width*r, ih = im.height*r;
  g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip(); g.drawImage(im,x+(w-iw)/2+dx*(iw-w)/2,y+(h-ih)/2,iw,ih); g.restore();
}
async function drawMoment(u){
  const cv = document.createElement("canvas"); cv.width = SW; cv.height = SH;
  const g = cv.getContext("2d"), k = clubColors(p.club);
  try{ await document.fonts.load(`800 80px ${SD}`); }catch(e){}
  storyBg(g,k);
  g.textAlign = "center"; g.fillStyle = "#f7c548"; g.font = `800 italic 64px ${SD}`; g.fillText("TRAJECTOIRE",SW/2,140);
  g.save(); g.translate(SW/2,860); g.rotate(-.025); g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 50;
  g.drawImage(await drawPaper(u),-(SW-140)/2,-650); g.restore();
  // le joueur, puis l'invitation
  const av = await svgImage(avatarSvg(p.look||lookFromName(p.name),170,k.a)); if(av) g.drawImage(av,90,1560,170,170);
  g.textAlign = "left"; g.fillStyle = "#fff"; g.font = `800 72px ${SD}`; g.fillText(p.name.toUpperCase(),290,1640);
  g.font = `600 34px ${SB}`; g.fillStyle = "rgba(255,255,255,.75)"; g.fillText(`${POS[p.pos].n} · ${p.age} ${t("ans")} · ${p.club.name}`,290,1695);
  g.textAlign = "center"; g.fillStyle = "#f7c548"; g.font = `800 italic 52px ${SD}`;
  g.fillText(p.friend?t("Même joueur, à toi de faire mieux :"):t("Écris ta légende toi aussi :"),SW/2,1810);
  g.fillStyle = "#fff"; g.font = `600 34px ${SB}`; g.fillText(momentLink().replace(/^https:\/\//,""),SW/2,1865);
  return cv;
}
const momentLink = ()=>typeof gameLink==="function"?gameLink(p.friend||null):"https://lakenzence.github.io/Trajectoire/";
async function exportMoment(btn,u){
  const label = btn.textContent; btn.textContent = "Préparation de l'image…";
  const fn = `trajectoire-${slug(p.name)}-${slug(plain(u.k))||"moment"}.png`;
  try{
    const cv = await drawMoment(u), blob = await new Promise(r=>cv.toBlob(r,"image/png"));
    if(!blob||!(await saveBlob(blob,fn,btn,"✅ Image enregistrée",label))){ btn.textContent = label; /** @type {HTMLElement|null} */ (document.querySelector(".une-ov .une-go"))?.click(); showImage(cv.toDataURL("image/png"),blob,fn,plain(u.h)); }
  }catch(e){ btn.textContent = label; }
}

/* ============ Le film en vidéo ============ */
const filmMime = ()=>typeof MediaRecorder==="undefined"?null:["video/mp4;codecs=avc1","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(m=>MediaRecorder.isTypeSupported(m))||null;
const filmVideoOk = ()=>typeof document!=="undefined"&&!!document.createElement("canvas").captureStream&&!!filmMime();
// les images du film, lues dans le HTML : l'âge, la phrase, et la réplique s'il y en a une
function filmScenes(){
  const doc = new DOMParser().parseFromString(`<div>${careerFilmFrames().join("")}</div>`,"text/html");
  return [...doc.querySelectorAll(".cf-frame")].map(f=>({age:f.querySelector(".cf-age")?.textContent||"",title:f.querySelector(".cf-endt")?.textContent||"",
    text:f.querySelector(".cf-ft")?.textContent||"",who:f.querySelector(".cf-say b")?.childNodes[0]?.textContent||"",quote:f.querySelector(".cf-say p")?.textContent||""}));
}
function drawScene(g,sc,u,k){
  storyBg(g,k);
  const a = Math.min(1,u*4,(1-u)*5), z = 1+u*.04;
  g.save(); g.globalAlpha = Math.max(0,a); g.translate(SW/2,SH/2); g.scale(z,z); g.translate(-SW/2,-SH/2);
  g.textAlign = "center"; g.fillStyle = "#f7c548"; g.font = `800 italic 52px ${SD}`; g.fillText("TRAJECTOIRE",SW/2,170);
  g.fillStyle = "rgba(255,255,255,.7)"; g.font = `700 64px ${SD}`; g.fillText(sc.age.toUpperCase(),SW/2,720);
  g.fillStyle = "#fff";
  let y = 830;
  if(sc.title){ g.fillStyle = "#f7c548"; g.font = `800 italic 104px ${SD}`; y = wrapText(g,sc.title,SW/2,y+40,SW-140,110); g.fillStyle = "#fff"; }
  if(sc.text){ g.font = `600 58px ${SB}`; y = wrapText(g,sc.text,SW/2,y+40,SW-160,76); }
  if(sc.quote){ g.font = `italic 500 46px ${SB}`; g.fillStyle = "rgba(255,255,255,.88)"; y = wrapText(g,sc.quote,SW/2,y+70,SW-200,62);
    g.fillStyle = "#f7c548"; g.font = `700 40px ${SD}`; g.fillText(`— ${sc.who}`,SW/2,y+30); }
  g.restore();
}
async function exportFilm(btn){
  const mime = filmMime(); if(!mime) return;
  const label = btn.textContent, scenes = filmScenes(), k = clubColors(p.club), per = 3200;
  const cv = document.createElement("canvas"); cv.width = SW; cv.height = SH;
  const g = cv.getContext("2d"), stream = cv.captureStream(30), rec = new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4e6}), chunks = [];
  try{ await document.fonts.load(`800 80px ${SD}`); }catch(e){}
  rec.ondataavailable = e=>{ if(e.data.size) chunks.push(e.data); };
  const done = new Promise(r=>rec.onstop = r);
  rec.start(500);
  const total = scenes.length*per, t0 = performance.now();
  await new Promise(res=>{
    const tick = ()=>{
      const t = performance.now()-t0;
      if(t>=total){ res(); return; }
      const i = Math.floor(t/per); drawScene(g,scenes[i],(t%per)/per,k);
      btn.textContent = `Enregistrement… ${Math.round(t/total*100)} %`;
      // setTimeout plutôt que requestAnimationFrame : la vidéo continue même si l'onglet passe en arrière-plan
      setTimeout(tick,1000/30);
    };
    tick();
  });
  rec.stop(); await done;
  const blob = new Blob(chunks,{type:mime.split(";")[0]}), ext = mime.includes("mp4")?"mp4":"webm";
  const fn = `trajectoire-film-${slug(p.name)}.${ext}`;
  // trente secondes d'enregistrement : le geste qui a lancé l'export a expiré, le partage demande une nouvelle touche
  if(!window.claude?.use&&canShareFile(blob,fn)){
    btn.textContent = "📤 Partager la vidéo";
    btn.onclick = async()=>{ const r = await shareBlob(blob,fn); if(r==="ok") btn.textContent = "✅ Partagé"; else if(r==="refuse") downloadBlob(blob,fn,btn,"✅ Vidéo enregistrée"); };
    return;
  }
  if(!(await saveBlob(blob,fn,btn,"✅ Vidéo enregistrée",label))) btn.textContent = label;
}
