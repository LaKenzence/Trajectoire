// Trajectoire · Fabrique un fichier MP4 dans le navigateur, sans dépendance : WebCodecs compresse les images et le son,
// ce module les range dans le fichier. Contrairement à MediaRecorder, rien ne se joue en direct : chaque image prend le
// temps qu'il lui faut, donc un téléphone lent donne une vidéo aussi fluide qu'un ordinateur.

/* ============ Le fichier : des boîtes emboîtées (ISO 14496-12) ============ */
const Mp4 = (()=>{
  const u8 = (...a)=>a, u16 = n=>[n>>>8&255,n&255], u32 = n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255], txt = s=>[...s].map(c=>c.charCodeAt(0));
  const zeros = n=>new Array(n).fill(0);
  const box = (type,...parts)=>{ const d = parts.flat(); return [...u32(d.length+8),...txt(type),...d]; };
  const full = (type,v,flags,...parts)=>box(type,u32(v*0x1000000+flags),...parts);
  const MATRIX = [0x10000,0,0,0,0x10000,0,0,0,0x40000000].flatMap(u32);
  // une valeur répétée tient sur une ligne : [[nombre, valeur], …]
  const runs = a=>{ const r = []; for(const v of a){ const l = r[r.length-1]; if(l&&l[1]===v) l[0]++; else r.push([1,v]); } return r; };
  const desc = (tag,...parts)=>{ const d = parts.flat(); return [tag,0x80,0x80,d.length>>7|0x80,d.length&127,...d]; };

  function entry(tk){
    const b = tk.desc?[...tk.desc]:[];
    if(tk.kind==="video"){
      const cs = tk.color, P = {bt709:1,smpte170m:6,bt470bg:5}, T = {bt709:1,smpte170m:6,"iec61966-2-1":13}, M = {rgb:0,bt709:1,smpte170m:6,bt470bg:5};
      const colr = cs&&P[cs.primaries]&&T[cs.transfer]&&M[cs.matrix]!=null?box("colr",txt("nclx"),u16(P[cs.primaries]),u16(T[cs.transfer]),u16(M[cs.matrix]),u8(cs.fullRange?128:0)):[];
      return box("avc1",zeros(6),u16(1),zeros(16),u16(tk.w),u16(tk.h),u32(0x480000),u32(0x480000),u32(0),u16(1),zeros(32),u16(24),u16(0xffff),box("avcC",b),colr);
    }
    const head = [zeros(6),u16(1),zeros(8),u16(2),u16(16),u32(0),u32(tk.rate*65536)];
    if(tk.codec==="opus"){
      // l'en-tête Opus (petit-boutiste) devient la boîte dOps (gros-boutiste)
      const skip = b.length>=12?b[10]|b[11]<<8:312;
      return box("Opus",...head,box("dOps",u8(0,2),u16(skip),u32(tk.rate),u16(0),u8(0)));
    }
    return box("mp4a",...head,full("esds",0,0,desc(3,u16(1),u8(0),desc(4,u8(0x40,0x15,0,0,0),u32(tk.bitrate),u32(tk.bitrate),desc(5,b)),desc(6,u8(2)))));
  }
  // tk : {kind, scale (unités par seconde), samples:[{data, dur, cts, key}], …} ; offs : où commence chaque paquet du fichier
  function trak(tk,id,offs,per,movieDur){
    const S = tk.samples, dur = S.reduce((a,s)=>a+s.dur,0), vid = tk.kind==="video";
    let dts = 0; const lag = S.map(s=>{ const d = s.cts-dts; dts += s.dur; return d; }), shift = Math.max(0,-Math.min(0,...lag));
    const cts = lag.map(x=>x+shift), stts = runs(S.map(s=>s.dur)), ctts = runs(cts), counts = runs(per);
    // stsc : à partir de quel paquet leur taille change
    let first = 1; const stsc = counts.map(([n,k])=>{ const r = [...u32(first),...u32(k),...u32(1)]; first += n; return r; });
    const keys = S.map((s,i)=>s.key?i+1:0).filter(Boolean);
    return box("trak",
      full("tkhd",0,3,u32(0),u32(0),u32(id),u32(0),u32(movieDur),zeros(8),u16(0),u16(0),u16(vid?0:0x100),u16(0),MATRIX,u32((tk.w||0)*65536),u32((tk.h||0)*65536)),
      // des images réordonnées par le compresseur : la lecture commence à la première vraie image
      shift?box("edts",full("elst",0,0,u32(1),u32(movieDur),u32(shift),u32(0x10000))):[],
      box("mdia",full("mdhd",0,0,u32(0),u32(0),u32(tk.scale),u32(dur),u16(0x55c4),u16(0)),
        full("hdlr",0,0,u32(0),txt(vid?"vide":"soun"),zeros(12),txt("Trajectoire"),u8(0)),
        box("minf",vid?full("vmhd",0,1,zeros(8)):full("smhd",0,0,zeros(4)),box("dinf",full("dref",0,0,u32(1),full("url ",0,1))),
          box("stbl",full("stsd",0,0,u32(1),entry(tk)),full("stts",0,0,u32(stts.length),...stts.map(r=>r.flatMap(u32))),
            cts.some(Boolean)?full("ctts",0,0,u32(ctts.length),...ctts.map(r=>r.flatMap(u32))):[],
            vid?full("stss",0,0,u32(keys.length),keys.flatMap(u32)):[],
            full("stsc",0,0,u32(stsc.length),stsc.flat()),full("stsz",0,0,u32(0),u32(S.length),S.flatMap(s=>u32(s.data.length))),full("stco",0,0,u32(offs.length),offs.flatMap(u32))))));
  }
  // l'index d'abord, les données ensuite : la vidéo se lit avant d'être entièrement chargée
  function build(tracks){
    // les pistes sont mêlées par tranches d'une demi-seconde
    const packs = []; // {tk, from, to, at}
    tracks.forEach((tk,ti)=>{ let from = 0, t0 = 0, t = 0; tk.samples.forEach((s,i)=>{ t += s.dur; if(t-t0>=tk.scale/2||i===tk.samples.length-1){ packs.push({ti,from,to:i+1,at:t0/tk.scale}); from = i+1; t0 = t; } }); });
    packs.sort((a,b)=>a.at-b.at||a.ti-b.ti);
    const dur = Math.round(Math.max(...tracks.map(tk=>tk.samples.reduce((a,s)=>a+s.dur,0)/tk.scale))*1000);
    const ftyp = box("ftyp",txt("isom"),u32(512),txt("isomiso2avc1mp41"));
    const moov = base=>{
      let o = base; const offs = tracks.map(()=>[]), per = tracks.map(()=>[]);
      for(const k of packs){ offs[k.ti].push(o); per[k.ti].push(k.to-k.from); for(let i=k.from;i<k.to;i++) o += tracks[k.ti].samples[i].data.length; }
      return {o,b:box("moov",full("mvhd",0,0,u32(0),u32(0),u32(1000),u32(dur),u32(0x10000),u16(0x100),zeros(10),MATRIX,zeros(24),u32(tracks.length+1)),...tracks.map((tk,i)=>trak(tk,i+1,offs[i],per[i],dur)))};
    };
    const base = ftyp.length+moov(0).b.length+8, m = moov(base), out = new Uint8Array(m.o);
    out.set(ftyp,0); out.set(m.b,ftyp.length); out.set([...u32(m.o-base+8),...txt("mdat")],base-8);
    let o = base; for(const k of packs) for(let i=k.from;i<k.to;i++){ const d = tracks[k.ti].samples[i].data; out.set(d,o); o += d.length; }
    return out;
  }
  return {build};
})();

/* ============ La compression ============ */
const bytesOf = b=>b?ArrayBuffer.isView(b)?new Uint8Array(b.buffer,b.byteOffset,b.byteLength):new Uint8Array(b):null;
// rend la main au navigateur sans attendre : contrairement à setTimeout, n'est pas ralenti quand l'onglet passe derrière
const breather = ()=>new Promise(r=>{ const c = new MessageChannel(); c.port1.onmessage = ()=>{ c.port1.close(); r(); }; c.port2.postMessage(0); });
// la plus belle taille que l'appareil sait compresser en H.264 (le format que TikTok, Instagram et WhatsApp acceptent)
async function mp4Sizes(fps){
  if(typeof VideoEncoder==="undefined"||typeof VideoFrame==="undefined") return [];
  const out = [];
  for(const [w,h,bitrate] of [[1080,1920,8e6],[720,1280,4.5e6]])
    for(const codec of ["avc1.640028","avc1.4d0028","avc1.42e028"]){
      const c = /** @type {VideoEncoderConfig} */ ({codec,width:w,height:h,bitrate,framerate:fps,avc:{format:"avc"}});
      if(await VideoEncoder.isConfigSupported(c).then(r=>r.supported,()=>false)){ out.push(c); break; }
    }
  return out;
}
async function mp4Video(cfg,cv,n,draw,alive){
  const samples = [], fps = cfg.framerate, scale = fps*1000; /** @type {any} */ const st = {err:null,meta:null};
  const enc = new VideoEncoder({error:e=>{ st.err = e; },output:(c,m)=>{ if(m?.decoderConfig&&!st.meta) st.meta = m.decoderConfig; const data = new Uint8Array(c.byteLength); c.copyTo(data); samples.push({data,dur:1000,cts:Math.round(c.timestamp*scale/1e6/1000)*1000,key:c.type==="key"}); }});
  try{
    enc.configure(cfg);
    for(let i=0;i<n;i++){
      draw(i);
      const f = new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
      enc.encode(f,{keyFrame:i%(fps*2)===0}); f.close();
      do await breather(); while(enc.encodeQueueSize>3&&!st.err&&alive());
      if(st.err) throw st.err;
      if(!alive()) return null;
    }
    await enc.flush(); if(st.err) throw st.err;
  } finally { if(enc.state!=="closed") enc.close(); }
  if(samples.length!==n||!st.meta?.description) throw new Error("vidéo incomplète");
  return {kind:"video",scale,w:cfg.width,h:cfg.height,samples,desc:bytesOf(st.meta.description),color:st.meta.colorSpace};
}
// le son : AAC partout où c'est possible, sinon Opus ; un appareil qui ne sait compresser ni l'un ni l'autre donne une vidéo muette
async function mp4Audio(buf){
  if(typeof AudioEncoder==="undefined"||!buf) return null;
  for(const codec of ["mp4a.40.2","opus"]){
    const cfg = {codec,sampleRate:buf.sampleRate,numberOfChannels:2,bitrate:160000};
    if(!await AudioEncoder.isConfigSupported(cfg).then(r=>r.supported,()=>false)) continue;
    const samples = [], size = codec==="opus"?960:1024; /** @type {any} */ const st = {err:null,meta:null};
    const enc = new AudioEncoder({error:e=>{ st.err = e; },output:(c,m)=>{ if(m?.decoderConfig&&!st.meta) st.meta = m.decoderConfig; const data = new Uint8Array(c.byteLength); c.copyTo(data); samples.push({data,dur:c.duration?Math.round(c.duration*buf.sampleRate/1e6):size,key:true,cts:0}); }});
    try{
      enc.configure(cfg);
      const L = buf.getChannelData(0), R = buf.getChannelData(1), step = size*20;
      for(let o=0;o<buf.length;o+=step){
        const k = Math.min(step,buf.length-o), d = new Float32Array(k*2); d.set(L.subarray(o,o+k)); d.set(R.subarray(o,o+k),k);
        const a = new AudioData({format:"f32-planar",sampleRate:buf.sampleRate,numberOfFrames:k,numberOfChannels:2,timestamp:Math.round(o*1e6/buf.sampleRate),data:d}); enc.encode(a); a.close();
        await breather(); if(st.err) throw st.err;
      }
      await enc.flush(); if(st.err) throw st.err;
      if(codec==="mp4a.40.2"&&!st.meta?.description) throw new Error("AAC sans description");
      let t = 0; for(const s of samples){ s.cts = t; t += s.dur; }
      return {kind:"audio",scale:buf.sampleRate,rate:buf.sampleRate,bitrate:cfg.bitrate,codec,samples,desc:bytesOf(st.meta?.description)};
    }catch(e){ /* le format suivant */ } finally { if(enc.state!=="closed") enc.close(); }
  }
  return null;
}
