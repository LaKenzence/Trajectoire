// Trajectoire · Ma carrière en vidéo : un clip vertical (9:16) d'une vingtaine de secondes, monté sur le rythme de sa
// musique, prêt pour TikTok : toi dans le stade, trois buts en 3D, tes unes, tes trophées, ton titre et le lien du jeu.
// clipPlan() écrit le montage à partir des données de la carrière (aucun dessin, donc testable) ; clipStage() prépare les
// images et le stade ; draw(t) peint n'importe quel instant ; clipSound() compose la bande-son ; noyau/mp4.js fait le fichier.

const CLIP_FPS = 30, BEAT = .5;      // 120 battements par minute : chaque coupe tombe sur un temps
const GOAL_KICK = 1, GOAL_IN = 1.5, GOAL_CUT = 2; // dans une scène de but : la frappe, le filet, puis toi qui exultes

/* ============ Le montage ============ */
// trois saisons à montrer : la première où tu marques, la plus belle, la dernière (dans l'ordre de la carrière)
function clipGoals(){
  const gb = p.pos==="GB", val = s=>(gb?s.clean:s.goals)||0;
  let sum = 0;
  const all = p.seasons.map((s,i)=>{ sum += val(s); return {i,s,n:val(s),sum}; }).filter(x=>x.n>0);
  if(!all.length) return [];
  const best = all.reduce((a,x)=>x.n>a.n?x:a), first = all[0], last = all[all.length-1], keep = new Set([best,first,last]);
  for(const x of [...all].sort((a,b)=>b.n-a.n)) if(keep.size<3) keep.add(x);
  const one = first.n===1;
  return [...keep].sort((a,b)=>a.i-b.i).map(x=>({age:x.s.age,club:x.s.club,cc:x.s.cc,div:x.s.div,y:x.s.y,n:x.n,sum:x.sum,from:x.sum-x.n,
    cap:x===best&&all.length>1?"Ma plus belle saison":x===first?(gb?(one?"Mon premier clean sheet":"Mes premiers clean sheets"):one?"Mon premier but":"Mes premiers buts")
      :x===last?(p.retired?(gb?"Mes derniers clean sheets":"Mes derniers buts"):"Ma dernière saison"):"Toujours là"}));
}
// trois unes : la plus grande d'abord dans le choix, puis des moments répartis sur la carrière
const CLIP_RANK = [/Ballon d'Étoile/,/Championnat du Monde/,/Coupe des Champions/,/Coupe Continentale/,/Premier trophée/,/Transfert/];
function clipUnes(){
  const A = (p.album||[]).map((u,i)=>({u,i}));
  if(!A.length) return bigMoments().slice(-3).map(m=>({k:"Grand moment",h:m.t.toUpperCase(),s:"",img:"tribunes",date:m.y}));
  const rank = x=>{ const r = CLIP_RANK.findIndex(re=>re.test(x.u.k)); return r<0?CLIP_RANK.length:r; };
  const out = [], seen = new Set(), by = [...A].sort((a,b)=>rank(a)-rank(b)||b.i-a.i);
  // une une de chaque sorte avant d'en montrer deux pareilles
  for(const x of by) if(out.length<3&&!seen.has(rank(x))){ out.push(x); seen.add(rank(x)); }
  for(const x of by) if(out.length<3&&!out.includes(x)) out.push(x);
  return out.sort((a,b)=>a.i-b.i).map(x=>x.u);
}
/** @type {[RegExp,string][]} */
const CLIP_CUPS = [[/^Ballon d'Étoile/,"ballon-etoile"],[/^Championnat du Monde/,"coupe-monde"],[/^Coupe des Champions/,"coupe-champions"],[/^Coupe Continentale/,"selection"],[/^Champion –/,"une-trophee"],[/./,"tribunes"]];
function clipCups(){
  const by = {}; for(const x of p.trophies){ const n = x.t.replace(/ \d{4}$/,""); by[n] = (by[n]||0)+1; }
  const rank = n=>CLIP_CUPS.findIndex(([re])=>re.test(n));
  return Object.entries(by).map(([n,c])=>({n,c,r:rank(n)})).sort((a,b)=>a.r-b.r||b.c-a.c).slice(0,4);
}
function clipPlan(){
  const S = p.seasons, T = careerTotals(), gb = p.pos==="GB", goals = clipGoals(), unes = clipUnes(), cups = clipCups(), sc = [];
  const add = (k,d,o)=>{ const l = sc[sc.length-1]; sc.push({k,at:l?l.at+l.d:0,d,...o}); };
  const n = gb?T.cs:T.g, a0 = p.cf?16:S[0]?.age??p.age;
  add("moi",2,{age0:a0,age1:p.age,n,unit:gb?"clean sheet":"but",tr:p.trophies.length});
  goals.forEach((x,i)=>add("but",3,{...x,i,gb,unit:gb?"clean sheet":"but"}));
  if(!goals.length) add("matchs",2.5,{n:T.apps});
  if(unes.length) add("unes",unes.length+1,{unes});
  add("trophees",2.5,{cups,n:p.trophies.length,caps:p.caps});
  const g = careerGrade(), title = p.retired?careerTitles()[0]:null;
  add("fin",2.5,{title:title?title.n:null,label:g.label,v:g.v});
  const l = sc[sc.length-1];
  return {scenes:sc,total:l.at+l.d};
}
const clipOk = ()=>typeof document!=="undefined"&&!!p&&p.seasons.length>0&&(typeof VideoEncoder!=="undefined"||filmVideoOk());
// le texte à coller sous la vidéo
function clipCaption(){
  const s = clipPlan().scenes[0];
  return `${t("De {0} à {1} ans",[s.age0,s.age1])} : ${t(nPl(s.n,s.unit))}, ${t(nPl(s.tr,"trophée"))}. ${t("Ma carrière en vidéo sur Trajectoire. Et toi, tu ferais mieux ?")} ${momentLink()}`;
}

/* ============ Le dessin ============ */
const cl01 = v=>Math.max(0,Math.min(1,v)), eOut = u=>1-Math.pow(1-cl01(u),3), mixN = (a,b,u)=>a+(b-a)*u;
// une ligne de texte qui rapetisse pour tenir dans la largeur ; o.in : elle claque à cet instant (0 → 1)
function clipText(g,s,y,size,o={}){
  const u = o.in==null?1:cl01(o.in); if(u<=0) return;
  const max = o.max||900, x = o.x??SW/2; let fs = size;
  const font = ()=>g.font = `${o.w||800} ${fs}px ${SD}`;
  font(); const w = g.measureText(s).width; if(w>max){ fs = Math.floor(fs*max/w); font(); }
  g.save(); g.translate(x,y-fs*.35); const z = 1+(1-eOut(u))*(o.slam??.5); g.scale(z,z); if(o.rot) g.rotate(o.rot); g.globalAlpha *= cl01(u*3);
  g.textAlign = "center"; g.lineJoin = "round";
  if(o.edge!==0){ g.lineWidth = fs*.16; g.strokeStyle = o.edgeC||"rgba(7,10,32,.8)"; g.strokeText(s,0,fs*.35); }
  g.fillStyle = o.c||"#fff"; g.fillText(s,0,fs*.35); g.restore();
}
function clipShade(g,top,bottom){
  const a = g.createLinearGradient(0,0,0,760); a.addColorStop(0,`rgba(7,10,32,${top})`); a.addColorStop(1,"rgba(7,10,32,0)"); g.fillStyle = a; g.fillRect(0,0,SW,760);
  const b = g.createLinearGradient(0,1120,0,SH); b.addColorStop(0,"rgba(7,10,32,0)"); b.addColorStop(1,`rgba(7,10,32,${bottom})`); g.fillStyle = b; g.fillRect(0,1120,SW,SH-1120);
}
// tout ce qui se prépare une fois : polices, photos, unes déjà composées, stade
async function clipStage(plan){
  const F = [`800 80px ${SD}`,`600 80px ${SD}`,`800 italic 80px ${SD}`];
  await Promise.all(F.map(f=>document.fonts.load(f).catch(()=>null)));
  const pics = {}, need = new Set(["tirs-au-but","tribunes"]);
  const tro = plan.scenes.find(s=>s.k==="trophees"), und = plan.scenes.find(s=>s.k==="unes");
  tro.img = tro.cups.length?CLIP_CUPS[tro.cups[0].r][1]:"pelouse-ciel"; need.add(tro.img);
  const [, papers, face, ok3d] = await Promise.all([
    Promise.all([...need].map(async n=>{ pics[n] = await loadImg(`img/${n}.webp`); })),
    Promise.all((und?und.unes:[]).map(u=>drawPaper(u))),
    svgImage(avatarSvg(p.look||lookFromName(p.name),360,clubColors(p.club).a)),
    typeof Stade3D!=="undefined"?Stade3D.whenReady(20000):false
  ]);
  let film = null, on = -1;
  const w = 800, h = Math.round(w*SH/SW), look = p.look||lookFromName(p.name);
  const team = n=>{ const k = clubColors(n); return {name:n,short:String(n).split(" ").pop(),a:k.a,b:k.b}; };
  // l'adversaire : un club du même championnat, toujours le même pour une saison donnée
  const foe = s=>{ const l = (s.div===2?DIV2:CLUBS).filter(c=>c.country===s.cc&&c.name!==s.club), c = l[hashStr(s.y+s.club)%l.length], x = team(c?c.name:"Adversaire"); return x.a===team(s.club).a?{...x,a:"#f2f4fb",b:"#20263f"}:x; };
  const set = (s,i)=>{
    if(on===i) return; on = i; film?.end();
    const gb = p.pos==="GB", you = {id:"me",team:"us",you:true,gk:gb};
    const cast = s.k==="moi"?[you]:gb?[you,{id:"sh",team:"them",number:9},{id:"d0",team:"us",number:4}]:[you,{id:"gk",team:"them",gk:true,number:1},{id:"d0",team:"them",number:4},{id:"d1",team:"them",number:5}];
    const club = s.k==="moi"?{club:p.club.name,cc:p.club.country,y:""}:s;
    film = Stade3D.film({us:team(club.club),them:foe(club),look,number:10},cast,w,h,SW);
  };
  /** @type {any} */ const St = {pics,papers,face,ok3d,
    shot(g,s,i,v){ set(s,i); if(!film) return false; film.draw(v); g.drawImage(film.cv,0,0,SW,SH); return true; },
    draw(g,t){ const i = Math.max(0,plan.scenes.findIndex(s=>t<s.at+s.d)), s = plan.scenes[i], u = t-s.at; g.save(); CLIP_DRAW[s.k](g,s,u,St,i,t); g.restore(); clipCut(g,s,u,i); },
    end(){ film?.end(); film = null; on = -1; }};
  return St;
}
// un éclair blanc à chaque coupe, sauf à l'ouverture
function clipCut(g,s,u,i){ if(i&&u<.12){ g.fillStyle = `rgba(255,255,255,${.75*(1-u/.12)})`; g.fillRect(0,0,SW,SH); } }

// un but en 3D, vu de trois endroits : dans ton dos, derrière le filet, au ras de la pelouse
const CLIP_GOALS = [{x:1.6,z:15.5,tx:-2.7,ty:1.85},{x:-2.4,z:14.5,tx:2.75,ty:1.6},{x:-1.2,z:17,tx:2.6,ty:2.05}];
function goalView(s,u,now){
  const G = CLIP_GOALS[s.i%3], F = GOAL_IN-GOAL_KICK, cam = s.i%3, sd = Math.sign(G.tx), RUN = 5.6;
  const after = Math.max(0,u-GOAL_KICK), mz = u<GOAL_KICK?G.z+(GOAL_KICK-u)*RUN:G.z-1.4*(1-Math.exp(-after*2.2)), mx = G.x-(GOAL_KICK-Math.min(u,GOAL_KICK))*.7*Math.sign(G.x);
  const b0 = {x:G.x+.1,z:G.z-.75}, q = (u-GOAL_KICK)/F; let ball;
  if(q<0) ball = {x:mx+.1,y:.11,z:mz-.75-.45*Math.abs(Math.sin((GOAL_KICK-u)*Math.PI/.5))};
  else if(q<1) ball = {x:mixN(b0.x,G.tx,q)-sd*Math.sin(Math.PI*q)*.4,y:mixN(.11,G.ty,q)+Math.sin(Math.PI*q)*.5,z:b0.z*(1-q)};
  else { const e = u-GOAL_IN; ball = {x:G.tx,y:Math.max(.11,G.ty-4.9*e*e),z:-Math.min(1.25,e*14)+Math.max(0,Math.min(.4,e-.15))}; }
  const cut = u>=GOAL_CUT, k = u-GOAL_KICK+.42, A = {};
  if(cut) A.me = {x:mx,z:mz,ry:Math.PI,anim:"attente",time:u,loop:true,cheer:true,fade:0};
  else if(k<0) A.me = {x:mx,z:mz,ry:Math.PI+.1*Math.sign(G.x),tilt:.1,anim:"sprint",time:u*1.54,loop:true};
  else A.me = {x:mx,z:mz,ry:Math.PI-.12*sd,anim:"frappe_course",time:k,fade:90};
  // le gardien part du bon côté, trop tard ; un défenseur revient, l'autre se retourne
  const gx = G.x*.16, da = GOAL_KICK+.14;
  A.gk = u<da?{x:gx,z:.8,ry:0,anim:"gb_attente",time:u,loop:true}:{x:gx,z:.8,ry:0,dive:{name:sd>0?"gb_plongeon_g":"gb_plongeon_d",x:G.tx*.62,y:1.15,u:(u-da)/(GOAL_IN-da),after:u-GOAL_IN}};
  A.d0 = cut?null:{x:mx+sd*-1.9,z:mz+1.9+after*.5,ry:Math.PI,anim:u<GOAL_IN?"sprint":"attente",time:u*1.45+.3,loop:true,tilt:u<GOAL_IN?.08:0};
  A.d1 = cut?null:{x:-sd*2.9,z:7.5,ry:Math.atan2(mx+sd*2.9,mz-7.5),anim:"gb_attente",time:u+1.2,loop:true};
  let c;
  if(cut){ const e = u-GOAL_CUT, a = mixN(-.38,.22,e)*sd; c = {p:[mx+Math.sin(a)*4.3,1.05,mz-Math.cos(a)*4.3+e*.5],l:[mx,1.32,mz],fov:50}; }
  else if(cam===0){ const f = eOut(q*.7); c = {p:[mx*.9-sd*.5,2.5,mz+5.4-f*2.4],l:[mixN(mx*.5,G.tx*.55+mx*.25,f),mixN(.9,1.1,f),mixN(mz-8,0,f)],fov:mixN(58,44,f)}; }
  else if(cam===1) c = {p:[-sd*1.5,3.5,-5.4],l:[mixN(mx*.6,G.tx*.6,cl01(q)),1.15,mixN(8,1.5,cl01(q))],fov:mixN(34,58,eOut(q))};
  else { const f = eOut(cl01(q)); c = {p:[mx+4.6*sd,.7,G.z+3.4-f*1.4],l:[mixN(mx,G.tx,f),mixN(.95,1.5,f),mixN(mz-.4,0,f)],fov:mixN(56,34,f)}; }
  if(cut) ball = {x:mx+.9*sd,y:.11,z:mz+1.6};
  return {now,actors:A,ball,cam:c,net:u>GOAL_IN&&!cut?{x:G.tx,y:G.ty,k:Math.max(0,1-(u-GOAL_IN)*.9)}:null,jump:u<GOAL_KICK?.1:u<GOAL_IN?.5:1,party:cut,focus:{x:mx,z:cut?mz:mz-4},shake:u>GOAL_IN&&u<GOAL_IN+.25?.8:0};
}
// le gardien : le tir arrive par-dessus la caméra, tu le sors
function saveView(s,u,now){
  const G = CLIP_GOALS[s.i%3], F = GOAL_IN-GOAL_KICK, sd = Math.sign(G.tx), tx = G.tx*.86, ty = Math.min(G.ty,1.7), z1 = .9, cut = u>=GOAL_CUT, q = (u-GOAL_KICK)/F, A = {};
  const sz = u<GOAL_KICK?G.z+(GOAL_KICK-u)*5.6:G.z-1, b0 = {x:G.x,z:G.z-.75}, k = u-GOAL_KICK+.42, da = GOAL_KICK+.1; let ball;
  if(q<0) ball = {x:G.x,y:.11,z:sz-.9};
  else if(q<1) ball = {x:mixN(b0.x,tx,q),y:mixN(.11,ty,q)+Math.sin(Math.PI*q)*.35,z:mixN(b0.z,z1,q)};
  else { const e = u-GOAL_IN; ball = {x:tx+sd*5*e,y:Math.max(.11,ty+2.2*e-4.9*e*e),z:z1+3.5*e}; }
  A.me = cut?{x:0,z:3,ry:0,anim:"attente",time:u,loop:true,cheer:true,fade:0}:u<da?{x:0,z:z1,ry:0,anim:"gb_attente",time:u,loop:true}:{x:0,z:z1,ry:0,dive:{name:sd>0?"gb_plongeon_g":"gb_plongeon_d",x:tx,y:ty,u:(u-da)/(GOAL_IN-da),after:u-GOAL_IN}};
  A.sh = cut?null:k<0?{x:G.x,z:sz,ry:Math.PI,anim:"sprint",time:u*1.54,loop:true,tilt:.1}:{x:G.x,z:sz,ry:Math.PI,anim:"frappe_course",time:k,fade:90};
  A.d0 = cut?null:{x:-sd*2.6,z:8,ry:.2,anim:"gb_attente",time:u,loop:true};
  let c; const f = cl01(q);
  if(cut){ const e = u-GOAL_CUT, a = mixN(-.4,.25,e)*sd; c = {p:[Math.sin(a)*4.3,1.05,3+Math.cos(a)*4.3-e*.5],l:[0,1.32,3],fov:50}; ball = {x:sd*1.1,y:.11,z:1.8}; }
  else if(s.i%3===1) c = {p:[-sd*1.3,3.3,-5.2],l:[mixN(0,tx*.6,f),1.1,mixN(6,1.5,f)],fov:54};
  else c = {p:[mixN(-sd*1.8,tx*.2,f),1.25,mixN(9.5,7.6,f)],l:[tx*.35*f,1.15,.5],fov:mixN(60,52,f)};
  return {now,actors:A,ball,cam:c,net:null,jump:u<GOAL_KICK?.1:u<GOAL_IN?.5:1,party:cut,focus:{x:0,z:3},shake:u>GOAL_IN&&u<GOAL_IN+.25?.8:0};
}
const CLIP_DRAW = {
  moi(g,s,u,St,i,now){
    const a = mixN(-.62,.12,eOut(u/2.4)), r = mixN(4.6,3.5,eOut(u/2));
    if(!St.ok3d||!St.shot(g,s,i,{now:now*1000,actors:{me:{x:0,z:8,ry:.05,anim:"attente",time:u+.4,loop:true}},ball:{x:.55,y:.11,z:8.35},cam:{p:[Math.sin(a)*r,.75,8+Math.cos(a)*r],l:[0,1.42,8],fov:50},jump:.45,party:false,focus:{x:0,z:8}})){
      storyBg(g,clubColors(p.club)); if(St.face) g.drawImage(St.face,SW/2-300,620,600,600);
    }
    clipShade(g,.82,.85);
    clipText(g,t("Ma carrière en vidéo").toUpperCase(),300,74,{c:"#f7c548",w:800});
    clipText(g,p.name.toUpperCase(),440,150,{in:(u-.02)/.2,slam:.9});
    clipText(g,t("De {0} à {1} ans",[s.age0,s.age1]).toUpperCase(),1400,92,{in:(u-BEAT)/.2});
    if(s.n) clipText(g,t(nPl(s.n,s.unit)).toUpperCase(),1525,130,{c:"#f7c548",in:(u-BEAT*2)/.2});
  },
  but(g,s,u,St,i,now){
    if(!St.ok3d||!St.shot(g,s,i,(s.gb?saveView:goalView)(s,u,now*1000))) clipFlat(g,s,u,St);
    clipShade(g,.8,.8);
    clipText(g,t(s.cap).toUpperCase(),270,66,{c:"#f7c548",in:u/.15+.2});
    clipText(g,s.club.toUpperCase(),385,118,{in:(u-.08)/.18});
    clipText(g,`${s.age} ${t("ans")} · ${s.y}`,460,54,{w:600,c:"#dfe5ff",in:(u-.16)/.18});
    if(u>=GOAL_IN&&u<GOAL_CUT) clipText(g,t(s.gb?"ARRÊT !":"BUT !"),1290,330,{in:(u-GOAL_IN)/.14,slam:1.4,rot:-.07,c:"#fff",edgeC:clubColors(s.club).a});
    if(u>=GOAL_CUT){
      const v = Math.round(mixN(s.from,s.sum,eOut((u-GOAL_CUT)/.55)));
      if(s.from) clipText(g,`+${s.n} ${t("cette saison")}`.toUpperCase(),1330,72,{c:"#f7c548",in:(u-GOAL_CUT)/.18});
      clipText(g,t(nPl(v,s.unit)).toUpperCase(),1500,170,{in:(u-GOAL_CUT)/.18});
    }
  },
  matchs(g,s,u,St){
    const im = St.pics["tirs-au-but"]; if(im) coverImg(g,im,0,0,SW,SH,1.05+u*.04); clipShade(g,.8,.8);
    clipText(g,t(nPl(Math.round(s.n*eOut(u/1.4)),"match")).toUpperCase(),980,220,{in:u/.2});
  },
  // les unes tombent l'une sur l'autre en tournoyant, une par seconde
  unes(g,s,u,St){
    storyBg(g,clubColors(p.club));
    clipText(g,t("À la une").toUpperCase(),260,96,{c:"#f7c548",in:u/.2+.2});
    St.papers.forEach((cv,j)=>{
      const e = u-j; if(e<0) return;
      const q = eOut(e/.42), rest = [-.05,.045,-.02][j%3], z = mixN(.12,.94,q)*(1+Math.min(e,2)*.018);
      g.save(); g.translate(SW/2+[-14,16,0][j%3]*q,960); g.rotate(rest+(1-q)*(j%2?4.6:-4.6)); g.scale(z,z); g.globalAlpha = cl01(e/.1);
      g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(-cv.width/2+14,-cv.height/2+20,cv.width,cv.height);
      g.drawImage(cv,-cv.width/2,-cv.height/2); g.restore();
    });
  },
  trophees(g,s,u,St){
    const im = St.pics[s.img]; if(im) coverImg(g,im,0,0,SW,SH,1.04+u*.05,.15); else storyBg(g,clubColors(p.club));
    g.fillStyle = "rgba(7,10,32,.5)"; g.fillRect(0,0,SW,SH); clipShade(g,.7,.8);
    if(!s.cups.length){
      clipText(g,t(s.caps?nPl(s.caps,"sélection"):"Une carrière").toUpperCase(),820,170,{in:u/.2});
      g.font = `600 64px ${SD}`; g.fillStyle = "#fff"; g.textAlign = "center"; wrapText(g,t(p.retired?"Une carrière sans trophée, mais pas sans histoire.":"Le premier trophée reste à gagner."),SW/2,960,860,78); return;
    }
    clipText(g,t(nPl(Math.round(mixN(0,s.n,eOut(u/1.1))),"trophée")).toUpperCase(),420,170,{c:"#f7c548",in:u/.18+.2});
    s.cups.forEach((c,j)=>{
      const e = (u-BEAT*.5*(j+1))/.2; if(e<=0) return;
      const y = 560+j*200, q = eOut(e);
      g.save(); g.globalAlpha = cl01(e*2); g.translate((1-q)*(j%2?500:-500),0);
      g.fillStyle = "rgba(10,14,44,.82)"; roundRect(g,90,y,SW-180,170,28); g.fill(); g.fillStyle = "#f7c548"; roundRect(g,90,y,14,170,7); g.fill();
      g.textAlign = "left"; g.font = `800 104px ${SD}`; g.fillStyle = "#f7c548"; const n = `×${c.c}`; if(c.c>1) g.fillText(n,140,y+121); const x = c.c>1?170+g.measureText(n).width:140;
      const name = t(c.n); let fs = 68; g.font = `800 ${fs}px ${SD}`; const w = g.measureText(name).width, max = SW-120-x; if(w>max){ fs = Math.max(34,fs*max/w); g.font = `800 ${fs}px ${SD}`; }
      g.fillStyle = "#fff"; g.fillText(name,x,y+85+fs*.35,max); g.restore();
    });
  },
  fin(g,s,u,St){
    const k = clubColors(p.club); storyBg(g,k);
    if(St.face){ const z = 1+u*.02, d = 380*z; g.save(); g.beginPath(); g.arc(SW/2,500,d/2,0,7); g.fillStyle = k.a; g.fill(); g.clip(); g.drawImage(St.face,SW/2-d/2,500-d/2,d,d); g.restore(); g.lineWidth = 12; g.strokeStyle = "#f7c548"; g.beginPath(); g.arc(SW/2,500,d/2,0,7); g.stroke(); }
    clipText(g,p.name.toUpperCase(),830,120,{edge:0});
    clipText(g,s.title?`« ${t(s.title)} »`:t("La suite s'écrit"),950,100,{edge:0,c:"#f7c548",in:u/.2});
    clipText(g,`${t(s.label)} · ${s.v}/100`.toUpperCase(),1035,60,{edge:0,w:600,c:"#dfe5ff",in:(u-.1)/.2});
    if(u>=BEAT){
      const e = (u-BEAT)/.2, b = 1+Math.max(0,Math.sin((u-BEAT)*Math.PI/BEAT))*.015;
      clipText(g,t("Et toi, tu ferais mieux ?").toUpperCase(),1235,112,{edge:0,in:e});
      g.save(); g.globalAlpha = cl01(e); g.translate(SW/2,1355); g.scale(b,b); g.fillStyle = "#f7c548"; roundRect(g,-440,-62,880,124,62); g.fill();
      let fs = 58; const link = momentLink().replace(/^https?:\/\//,"").replace(/\/$/,""); g.font = `800 ${fs}px ${SD}`; const w = g.measureText(link).width; if(w>800){ fs *= 800/w; g.font = `800 ${fs}px ${SD}`; }
      g.fillStyle = "#14172b"; g.textAlign = "center"; g.fillText(link,0,fs*.35); g.restore();
    }
    clipText(g,"TRAJECTOIRE",1500,70,{edge:0,c:"rgba(255,255,255,.85)",in:(u-BEAT*2)/.2});
  }
};
// sans 3D : le même but sur une photo du stade, le ballon dessiné
function clipFlat(g,s,u,St){
  const im = St.pics[u<GOAL_CUT?"tirs-au-but":"tribunes"]; if(im) coverImg(g,im,0,0,SW,SH,1.05+u*.05,s.i%2?.3:-.3); else storyBg(g,clubColors(s.club));
  if(u<GOAL_CUT){
    const q = cl01((u-GOAL_KICK)/(GOAL_IN-GOAL_KICK)), sd = s.i%2?1:-1, r = mixN(95,26,q), x = SW/2+sd*q*230, y = mixN(1450,800,q)-Math.sin(q*Math.PI)*170;
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); g.fillStyle = "#20263f"; for(let i=0;i<5;i++){ const a = i*1.257+u*9; g.beginPath(); g.arc(x+Math.cos(a)*r*.62,y+Math.sin(a)*r*.62,r*.2,0,7); g.fill(); }
  }
}

/* ============ La bande-son ============ */
// composée ici, donc libre de droits : une boucle à 120, la foule qui monte sur chaque but, un choc sur chaque une
async function clipSound(plan){
  const Off = typeof OfflineAudioContext!=="undefined"?OfflineAudioContext:null; if(!Off) return null;
  const rate = 48000, a = new Off(2,Math.round(plan.total*rate),rate), out = a.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.connect(a.destination);
  const noise = pinkBuffer(a,4), T = plan.total;
  const env = (at,peak,dur,att=.004)=>{ const g = a.createGain(); g.gain.setValueAtTime(0,at); g.gain.linearRampToValueAtTime(peak,at+att); g.gain.exponentialRampToValueAtTime(.0008,at+dur); g.connect(out); return g; };
  const osc = (type,f,at,dur,peak,to,att)=>{ const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f,at); if(to) o.frequency.exponentialRampToValueAtTime(to,at+dur*.7); o.connect(env(at,peak,dur,att)); o.start(at); o.stop(at+dur+.02); };
  const hiss = (at,dur,peak,type,f,to,att)=>{ const n = a.createBufferSource(), b = a.createBiquadFilter(); n.buffer = noise; n.loop = true; b.type = type; b.frequency.setValueAtTime(f,at); if(to) b.frequency.exponentialRampToValueAtTime(to,at+dur*.8); n.connect(b).connect(env(at,peak,dur,att)); n.start(at,at%3); n.stop(at+dur+.02); };
  const kick = at=>osc("sine",150,at,.28,.85,44), clap = at=>hiss(at,.16,1.1,"bandpass",1700), hat = at=>hiss(at,.05,.5,"highpass",8200);
  const boom = at=>{ osc("sine",110,at,.7,.9,32); hiss(at,.45,1.2,"lowpass",900,120); }, whoosh = (at,d=.4)=>hiss(at,d,.9,"bandpass",300,3800,d*.8);
  const end = plan.scenes[plan.scenes.length-1].at;
  // la mineur, fa, do, sol : deux secondes par accord
  const CH = [[55,220,261.63,329.63],[43.65,174.61,261.63,349.23],[65.41,196,261.63,329.63],[49,196,246.94,293.66]];
  for(let b=0;b*BEAT<T-.01;b++){
    const at = b*BEAT, c = CH[(b>>2)%4];
    if(at<end+BEAT){ kick(at); if(b%2) clap(at); hat(at+BEAT/2); osc("triangle",c[0],at+BEAT/2,.24,.5); osc("square",c[0]*2,at+BEAT*.75,.1,.07); }
    if(at<end) for(let j=0;j<2;j++) osc("sawtooth",c[1+(b*2+j)%3]*2,at+j*BEAT/2,.2,.05);
    if(b%4===0) for(const f of c.slice(1)) osc("triangle",f,at,at<end?1.9:T-at,.09,null,.05);
  }
  // le dernier accord résonne jusqu'à la fin
  boom(end); for(const f of [110,220,261.63,329.63,440]) osc("triangle",f,end,T-end,.12,null,.01);
  // la foule : un fond, et une montée au moment de chaque but
  const crowd = a.createGain(), bed = a.createBufferSource(), v1 = a.createBiquadFilter(), v2 = a.createBiquadFilter(); bed.buffer = noise; bed.loop = true;
  v1.type = v2.type = "bandpass"; v1.frequency.value = 620; v1.Q.value = .8; v2.frequency.value = 1500; v2.Q.value = 1; bed.connect(v1).connect(crowd); bed.connect(v2).connect(crowd); crowd.connect(out); bed.start(0);
  const cg = crowd.gain; cg.setValueAtTime(.5,0);
  for(const s of plan.scenes){
    if(s.at) whoosh(s.at-.4);
    if(s.k==="but"){
      cg.setTargetAtTime(.35,s.at,.1); cg.setTargetAtTime(1,s.at+GOAL_KICK-.3,.2); cg.setTargetAtTime(3,s.at+GOAL_IN,.05); cg.setTargetAtTime(.9,s.at+GOAL_CUT+.3,.35);
      osc("sine",210,s.at+GOAL_KICK,.12,.8,70); hiss(s.at+GOAL_KICK,.06,1.2,"lowpass",2600); boom(s.at+GOAL_IN);
    } else if(s.k==="unes"){ cg.setTargetAtTime(.25,s.at,.2); s.unes.forEach((_,j)=>{ if(j) whoosh(s.at+j-.25,.3); boom(s.at+j+.2); }); }
    else if(s.k==="trophees"){ cg.setTargetAtTime(.8,s.at,.2); s.cups.forEach((_,j)=>{ const at = s.at+BEAT*.5*(j+1); for(const m of [1,2.01,3]) osc("sine",[659.25,783.99,880,1046.5][j]*m,at,.7/m,.2/m); }); }
    else if(s.k==="fin"){ cg.setTargetAtTime(1.4,s.at,.15); cg.setTargetAtTime(.01,T-.9,.25); }
  }
  const buf = await a.startRendering();
  // même volume pour toutes les carrières, sans jamais saturer
  let top = 0; for(let c=0;c<2;c++) for(const v of buf.getChannelData(c)) top = Math.max(top,Math.abs(v));
  if(top>0) for(let c=0;c<2;c++){ const d = buf.getChannelData(c), k = .89/top; for(let i=0;i<d.length;i++) d[i] *= k; }
  return buf;
}

/* ============ Le fichier ============ */
// le chemin normal (WebCodecs), à la vitesse de l'appareil ; cv montre le clip en train de se faire
async function clipMake(cv,onStep,alive){
  const plan = clipPlan(), St = await clipStage(plan);
  try{
    if(!alive()) return null;
    const sound = await clipSound(plan).catch(()=>null), n = Math.round(plan.total*CLIP_FPS), g = cv.getContext("2d",{alpha:false});
    for(const cfg of await mp4Sizes(CLIP_FPS)){
      cv.width = cfg.width; cv.height = cfg.height;
      try{
        const v = await mp4Video(cfg,cv,n,i=>{ g.setTransform(cv.width/SW,0,0,cv.height/SH,0,0); St.draw(g,i/CLIP_FPS); onStep(i/n); },alive);
        if(!v) return null;
        const au = await mp4Audio(sound);
        return new Blob([Mp4.build(au?[v,au]:[v])],{type:"video/mp4"});
      }catch(e){ if(!alive()) return null; /* une taille plus petite, puis l'enregistrement en direct */ }
    }
    return filmVideoOk()?await clipRecord(cv,g,plan,St,sound,onStep,alive):null;
  } finally { St.end(); }
}
// repli pour les navigateurs sans WebCodecs : le clip se joue et s'enregistre en direct
async function clipRecord(cv,g,plan,St,sound,onStep,alive){
  cv.width = 720; cv.height = 1280; g.setTransform(720/SW,0,0,1280/SH,0,0); St.draw(g,0);
  const mime = filmMime(), stream = cv.captureStream(CLIP_FPS), chunks = []; let src = null, a = null;
  try{ if(sound&&(a = ac())){ const d = a.createMediaStreamDestination(); src = a.createBufferSource(); src.buffer = sound; src.connect(d); d.stream.getAudioTracks().forEach(x=>stream.addTrack(x)); } }catch(e){ src = null; }
  // avec du son, le format précis de l'image seule est parfois refusé : on laisse alors le navigateur choisir le codec
  const kind = mime.split(";")[0], rec = new MediaRecorder(stream,{mimeType:src&&MediaRecorder.isTypeSupported(kind)?kind:mime,videoBitsPerSecond:4.5e6});
  rec.ondataavailable = e=>{ if(e.data.size) chunks.push(e.data); };
  const done = new Promise(r=>rec.onstop = r); rec.start(500); if(src) src.start();
  const t0 = performance.now();
  for(;;){
    const now = (performance.now()-t0)/1000; if(now>=plan.total||!alive()) break;
    St.draw(g,now); onStep(now/plan.total); await new Promise(r=>setTimeout(r,1000/CLIP_FPS));
  }
  rec.stop(); if(src) src.stop(); await done;
  return alive()?new Blob(chunks,{type:kind}):null;
}

/* ============ La fenêtre ============ */
let clipLast = null; // le dernier clip : le rouvrir sans rien refaire tant que la carrière n'a pas bougé
const clipKey = ()=>[p.name,p.club.name,p.seasons.length,p.trophies.length,(p.album||[]).length,!!p.retired,LANG].join("|");
async function clipScreen(){
  if(!clipOk()) return;
  const div = openOverlay(`<div class="img-sheet clip-sheet"><h2>Ma carrière en vidéo</h2><div class="clip-box"><canvas width="720" height="1280" aria-hidden="true"></canvas></div>
    <div class="clip-bar" role="progressbar" aria-label="Montage du clip" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="muted" aria-live="polite">Le stade s'allume…</p><div class="clip-acts"></div>
    <button class="btn" data-act="close">Annuler</button></div>`,"Ma carrière en vidéo");
  const q = s=>/** @type {any} */ (div.querySelector(s)), msg = q("p"), bar = q(".clip-bar"), acts = q(".clip-acts"), alive = ()=>div.isConnected;
  let url = null;
  const drop = new MutationObserver(()=>{ if(!alive()){ drop.disconnect(); if(url) URL.revokeObjectURL(url); } }); drop.observe(document.body,{childList:true});
  q('[data-act="close"]').addEventListener("click",()=>closeOverlay(div));
  let blob = null; const key = clipKey();
  if(clipLast&&clipLast.key===key) blob = clipLast.blob;
  else {
    let shown = -1;
    try{ blob = await clipMake(q("canvas"),u=>{ const v = Math.round(u*100); if(v===shown) return; if(shown<0) msg.textContent = "Montage de ton clip…"; shown = v; bar.firstElementChild.style.width = v+"%"; bar.setAttribute("aria-valuenow",String(v)); },alive); }
    catch(e){ blob = null; }
    if(!alive()) return;
  }
  bar.remove(); q('[data-act="close"]').textContent = "Fermer";
  if(!blob){ q(".clip-box").remove(); msg.textContent = "Ce navigateur n'arrive pas à fabriquer la vidéo. Essaie avec Chrome ou Safari à jour."; return; }
  clipLast = {key,blob};
  const ext = blob.type.includes("mp4")?"mp4":"webm", fn = `trajectoire-clip-${slug(p.name)||"carriere"}.${ext}`, share = !window.claude?.use&&canShareFile(blob,fn);
  url = URL.createObjectURL(blob);
  q(".clip-box").innerHTML = `<video src="${url}" controls loop playsinline aria-label="Ma carrière en vidéo"></video>`;
  const vid = /** @type {HTMLVideoElement} */ (q("video")); vid.muted = !soundOn; vid.play().catch(()=>{ vid.muted = true; vid.play().catch(()=>{}); });
  msg.textContent = share?"Choisis TikTok, Instagram ou WhatsApp dans la liste.":"Enregistre-la, puis publie-la sur TikTok, Instagram ou WhatsApp.";
  acts.innerHTML = `${share?`<button class="btn primary" data-act="share">📤 Partager</button>`:""}<button class="btn${share?"":" primary"}" data-act="save">⬇️ Enregistrer la vidéo</button><button class="btn" data-act="copy">📋 Copier un texte à coller dessous</button>`;
  acts.addEventListener("click",async e=>{
    const b = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest("[data-act]")), act = b?.dataset.act;
    if(act==="share"){ const r = await shareBlob(blob,fn); if(r==="ok") b.textContent = "✅ Partagé"; else if(r==="refuse") downloadBlob(blob,fn,b,"✅ Vidéo enregistrée"); }
    else if(act==="save"){ if(window.claude?.use) await saveBlob(blob,fn,b,"✅ Vidéo enregistrée"); else downloadBlob(blob,fn,b,"✅ Vidéo enregistrée"); }
    else if(act==="copy"){ try{ await navigator.clipboard.writeText(clipCaption()); b.textContent = "✅ Texte copié"; }catch(x){ b.textContent = "Copie impossible ici"; } }
  });
  (/** @type {HTMLElement} */ (acts.querySelector("button"))).focus({preventScroll:true});
}
const clipBtn = ()=>typeof clipOk==="function"&&clipOk()?`<button class="btn primary clip-go" onclick="clipScreen()">🎬 Ma carrière en vidéo<small>Tes buts, tes unes et tes trophées, prêts pour TikTok</small></button>`:"";
