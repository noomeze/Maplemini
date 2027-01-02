import { TOWN_MAP_ID } from "../town.js";

export function createPixelFXEngine(){
  const bufW=128,bufH=72;
  const colorCanvas=document.createElement("canvas");colorCanvas.width=bufW;colorCanvas.height=bufH;const cCtx=colorCanvas.getContext("2d");
  const lightCanvas=document.createElement("canvas");lightCanvas.width=bufW;lightCanvas.height=bufH;const lCtx=lightCanvas.getContext("2d");
  const PALETTES={
    fire:["#450a0a","#b91c1c","#f97316","#fde047","#ffffff"],
    water:["#082f49","#0284c7","#38bdf8","#bae6fd","#ffffff"],
    nature:["#052e16","#15803d","#34d399","#bef264","#ffffff"],
    lightning:["#2e1065","#7c3aed","#c084fc","#fef08a","#ffffff"]
  };
  let active=null;
  const seeded=(seed,i)=>{const x=Math.sin(seed*91.7+i*19.31)*43758.5453;return x-Math.floor(x)};
  function trigger(kind,dir,elem){const durMap={orb:0.34,nova:0.74,slash:0.24,dragon:0.62,volley:0.28,storm:0.68};active={kind,t:0,dur:durMap[kind]||0.34,dir:dir||1,elem:PALETTES[elem]?elem:"fire",seed:((Date.now()^Math.floor(Math.random()*9999))%997)+1}}
  function step(dt){if(!active)return;active.t+=dt;if(active.t>=active.dur)active=null}
  function drawOrb(p,pal,seed){
    const cx=Math.round(24+p*78),cy=Math.round(38-Math.sin(p*Math.PI)*6),r=Math.max(3,Math.round((1-Math.abs(p-0.35))*8));
    for(let i=0;i<14;i++){const u=seeded(seed,i),tx=Math.round(cx-(8+u*34)),ty=Math.round(cy+(seeded(seed,i+50)-0.5)*(10+u*16)),sz=u>0.65?2:1;cCtx.fillStyle=pal[u>0.75?3:u>0.35?2:1];cCtx.fillRect(tx,ty,sz,sz);lCtx.fillStyle=pal[2];lCtx.fillRect(tx,ty,sz+1,sz+1)}
    cCtx.fillStyle=pal[1];cCtx.fillRect(cx-r-2,cy-2,r*2+4,4);cCtx.fillRect(cx-2,cy-r-2,4,r*2+4);
    cCtx.fillStyle=pal[2];cCtx.beginPath();cCtx.arc(cx,cy,r,0,Math.PI*2);cCtx.fill();cCtx.fillStyle=p<0.22?pal[4]:pal[3];cCtx.beginPath();cCtx.arc(cx,cy,Math.max(2,r-2),0,Math.PI*2);cCtx.fill();
    lCtx.fillStyle=pal[3];lCtx.beginPath();cCtx.arc(cx,cy,r+4,0,Math.PI*2);lCtx.fill();
  }
  function drawNova(p,pal,seed){
    const cx=76,cy=42,easeOut=1-Math.pow(1-p,3),segs=16,rad=10+easeOut*28;
    cCtx.strokeStyle=pal[2];cCtx.lineWidth=2;
    for(let i=0;i<segs;i++){if((i+Math.floor(p*12))%2===0)continue;const a0=(i/segs)*Math.PI*2+p*1.4,a1=((i+0.7)/segs)*Math.PI*2+p*1.4;cCtx.beginPath();cCtx.moveTo(Math.round(cx+Math.cos(a0)*rad),Math.round(cy+Math.sin(a0)*rad*0.55));cCtx.lineTo(Math.round(cx+Math.cos(a1)*rad),Math.round(cy+Math.sin(a1)*rad*0.55));cCtx.stroke()}
    for(let i=0;i<26;i++){const ang=(i/26)*Math.PI*2+seeded(seed,i)*0.25,dist=(6+seeded(seed,i+10)*10)+easeOut*36,sx=Math.round(cx+Math.cos(ang)*dist),sy=Math.round(cy+Math.sin(ang)*dist*0.65),life=1-p;if(life<=0.08)continue;cCtx.fillStyle=p<0.14?pal[4]:life>0.55?pal[3]:pal[2];cCtx.fillRect(sx,sy,life>0.5?3:2,life>0.5?3:2);lCtx.fillStyle=pal[2];lCtx.fillRect(sx-1,sy-1,4,4)}
    for(let k=-2;k<=2;k++){const px=cx+k*18,drop=Math.min(1,Math.max(0,(p*1.45)-Math.abs(k)*0.12)),py=Math.round(4+drop*38);cCtx.fillStyle=pal[3];cCtx.fillRect(px-1,py-14,3,14);cCtx.fillStyle=pal[4];cCtx.fillRect(px,py-3,2,3);lCtx.fillStyle=pal[2];lCtx.fillRect(px-2,py-10,5,12)}
  }
  function drawSlash(p,pal,seed){
    const cx=34,cy=38,steps=14;
    for(let i=0;i<steps;i++){const t=i/steps,ang=-1.15+t*2.3,r=18+Math.sin(p*Math.PI)*7,x=Math.round(cx+Math.cos(ang)*r),y=Math.round(cy+Math.sin(ang)*r*1.05),fade=1-Math.abs(t-(0.35+p*0.65))*1.4;if(fade<=0)continue;cCtx.fillStyle=p<0.2?pal[4]:fade>0.55?pal[3]:pal[2];cCtx.fillRect(x-2,y-2,4,4);lCtx.fillStyle=pal[2];cCtx.fillRect(x-3,y-3,6,6)}
    for(let i=0;i<8;i++){const u=seeded(seed,i+20);cCtx.fillStyle=pal[3];cCtx.fillRect(Math.round(cx+10+u*28+p*14),Math.round(cy+(u-0.5)*28),2,2)}
  }
  function drawDragon(p,pal,seed){
    const headX=Math.round(30+p*84),cy=38;
    for(let s=0;s<6;s++){const wx=headX-s*11,wy=Math.round(cy+Math.sin(p*10-s*0.9)*6),r=Math.max(3,11-s*1.5);cCtx.fillStyle=s===0&&p<0.25?pal[4]:s<2?pal[3]:pal[2];cCtx.beginPath();cCtx.arc(wx,wy,r,0,Math.PI*2);cCtx.fill();lCtx.fillStyle=pal[2];cCtx.beginPath();cCtx.arc(wx,wy,r+3,0,Math.PI*2);lCtx.fill()}
    for(let i=0;i<16;i++){const u=seeded(seed,i+70);cCtx.fillStyle=u>0.6?pal[4]:pal[3];cCtx.fillRect(Math.round(headX-u*42),Math.round(cy+(seeded(seed,i+90)-0.5)*26),2,2)}
  }
  function drawVolley(p,pal,seed){
    const ax=Math.round(28+p*86),cy=38;
    for(let i=0;i<10;i++){const u=seeded(seed,i+30);cCtx.fillStyle=pal[2];cCtx.fillRect(Math.round(ax-12-u*22),Math.round(cy+(u-0.5)*14),6,1)}
    cCtx.fillStyle=pal[4];cCtx.fillRect(ax-14,cy-1,16,2);cCtx.fillStyle=pal[3];cCtx.fillRect(ax-2,cy-3,4,6);lCtx.fillStyle=pal[3];lCtx.fillRect(ax-18,cy-3,24,6)
  }
  function drawStorm(p,pal,seed){
    for(let i=0;i<9;i++){const u=seeded(seed,i+120),baseX=42+i*10,drop=Math.min(1,Math.max(0,p*1.45-u*0.25)),ax=Math.round(baseX+drop*26),ay=Math.round(6+drop*48);cCtx.fillStyle=pal[3];cCtx.fillRect(ax-6,ay-14,2,14);cCtx.fillStyle=pal[4];cCtx.fillRect(ax-7,ay-3,4,3);lCtx.fillStyle=pal[2];cCtx.fillRect(ax-8,ay-10,5,10)}
  }
  function render(targetCtx,px,py,dir){
    if(!active)return;
    const p=Math.min(1,active.t/active.dur),pal=PALETTES[active.elem]||PALETTES.fire;
    cCtx.clearRect(0,0,bufW,bufH);lCtx.clearRect(0,0,bufW,bufH);
    if(active.kind==="orb")drawOrb(p,pal,active.seed);else if(active.kind==="nova")drawNova(p,pal,active.seed);else if(active.kind==="slash")drawSlash(p,pal,active.seed);else if(active.kind==="dragon")drawDragon(p,pal,active.seed);else if(active.kind==="volley")drawVolley(p,pal,active.seed);else drawStorm(p,pal,active.seed);
    targetCtx.save();targetCtx.imageSmoothingEnabled=false;
    const isBig=["nova","dragon","storm"].includes(active.kind),drawW=isBig?360:220,drawH=isBig?204:124;
    targetCtx.translate(px+20,py+28);targetCtx.scale(dir,1);
    targetCtx.drawImage(colorCanvas,-36,-drawH*0.58,drawW,drawH);
    targetCtx.globalCompositeOperation="lighter";targetCtx.globalAlpha=isBig?0.62:0.48;
    targetCtx.drawImage(lightCanvas,-36,-drawH*0.58,drawW,drawH);
    targetCtx.restore();
  }
  return{trigger,step,render};
}

export function createAudioEngine(){
  let ctx=null,masterGain=null,sfxGain=null,bgmGain=null;
  let bgmEnabled=true,sfxEnabled=true,bgmTimer=null,stepIdx=0,activeTrackKey="",bossMode=false;

  const MAP_TRACKS={
    [TOWN_MAP_ID]:{bpm:114,scale:[523.25,659.25,783.99,1046.5,987.77,783.99,659.25,587.33],bass:[130.81,130.81,164.81,146.83],filter:2200,drive:0.1},
    henesys:{bpm:136,scale:[523.25,659.25,783.99,987.77,1046.5,783.99,659.25,587.33],bass:[130.81,130.81,196.00,146.83],filter:2600,drive:0.2},
    ellinia:{bpm:122,scale:[440.00,554.37,659.25,880.00,987.77,880.00,659.25,554.37],bass:[110.00,110.00,164.81,123.47],filter:2100,drive:0.15},
    perion:{bpm:144,scale:[293.66,440.00,523.25,587.33,440.00,392.00,349.23,440.00],bass:[73.42,73.42,110.00,82.41],filter:2800,drive:0.45},
    elnath:{bpm:118,scale:[587.33,880.00,1174.66,880.00,783.99,659.25,587.33,783.99],bass:[146.83,146.83,110.00,98.00],filter:2400,drive:0.2},
    leafre:{bpm:154,scale:[329.63,493.88,659.25,783.99,987.77,783.99,659.25,493.88],bass:[82.41,82.41,123.47,73.42],filter:3200,drive:0.55},
    arcane:{bpm:142,scale:[493.88,739.99,987.77,1174.66,987.77,739.99,622.25,739.99],bass:[123.47,123.47,92.50,110.00],filter:2900,drive:0.4},
    stormspire:{bpm:160,scale:[587.33,880.00,1174.66,1318.51,1174.66,880.00,783.99,880.00],bass:[146.83,146.83,164.81,130.81],filter:3600,drive:0.5},
    stargrave:{bpm:132,scale:[440.00,659.25,830.61,987.77,830.61,659.25,554.37,659.25],bass:[110.00,92.50,82.41,98.00],filter:2300,drive:0.35},
    eternity:{bpm:164,scale:[523.25,783.99,1046.5,1567.98,1318.51,1046.5,783.99,1046.5],bass:[130.81,130.81,196.00,146.83],filter:3800,drive:0.6}
  };
  const BOSS_TRACK={bpm:176,scale:[220.00,311.13,440.00,622.25,880.00,622.25,440.00,329.63],bass:[55.00,55.00,61.74,51.91],filter:3400,drive:0.75};

  function makeDistortionCurve(amount=0.35){
    const n=256,curve=new Float32Array(n),k=amount*120;
    for(let i=0;i<n;i++){const x=(i*2)/n-1;curve[i]=((3+k)*x*20*(Math.PI/180))/(Math.PI+k*Math.abs(x))}
    return curve;
  }
  function ensureContext(){
    if(!bgmEnabled&&!sfxEnabled)return null;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return null;
    if(!ctx){
      ctx=new AC();
      masterGain=ctx.createGain();sfxGain=ctx.createGain();bgmGain=ctx.createGain();
      const comp=ctx.createDynamicsCompressor();
      comp.threshold.value=-14;comp.ratio.value=6;comp.attack.value=0.005;comp.release.value=0.12;
      masterGain.gain.value=0.92;
      sfxGain.gain.value=sfxEnabled?0.62:0.0001;
      bgmGain.gain.value=bgmEnabled?0.24:0.0001;
      sfxGain.connect(comp);bgmGain.connect(comp);comp.connect(masterGain);masterGain.connect(ctx.destination);
    }
    if(ctx.state==="suspended")ctx.resume().catch(()=>{});
    return ctx;
  }
  function synthVoice(freq,dur,type="sawtooth",gainPeak=0.22,{slideTo=null,filterFreq=2800,q=2.2,drive=0,bus="sfx",delay=0,detune=0}={}){
    const c=ensureContext();if(!c)return;
    if(bus==="sfx"&&!sfxEnabled)return;if(bus==="bgm"&&!bgmEnabled)return;
    const now=c.currentTime+delay,osc=c.createOscillator(),flt=c.createBiquadFilter(),g=c.createGain();
    osc.type=type;osc.frequency.setValueAtTime(freq,now);if(detune)osc.detune.setValueAtTime(detune,now);
    if(slideTo)osc.frequency.exponentialRampToValueAtTime(Math.max(24,slideTo),now+dur);
    flt.type="lowpass";flt.frequency.setValueAtTime(filterFreq,now);flt.Q.setValueAtTime(q,now);
    g.gain.setValueAtTime(0.0001,now);g.gain.linearRampToValueAtTime(gainPeak,now+0.008);g.gain.exponentialRampToValueAtTime(0.0001,now+dur);
    if(drive>0){const sh=c.createWaveShaper();sh.curve=makeDistortionCurve(drive);osc.connect(sh);sh.connect(flt)}else osc.connect(flt);
    flt.connect(g);g.connect(bus==="bgm"?bgmGain:sfxGain);osc.start(now);osc.stop(now+dur+0.025);
  }
  function drumHit(kind,delay=0,bus="sfx"){
    const c=ensureContext();if(!c)return;
    if(bus==="sfx"&&!sfxEnabled)return;if(bus==="bgm"&&!bgmEnabled)return;
    const now=c.currentTime+delay;
    if(kind==="kick"){
      const osc=c.createOscillator(),g=c.createGain();
      osc.type="sine";osc.frequency.setValueAtTime(145,now);osc.frequency.exponentialRampToValueAtTime(38,now+0.13);
      g.gain.setValueAtTime(0.55,now);g.gain.exponentialRampToValueAtTime(0.001,now+0.16);
      osc.connect(g);g.connect(bus==="bgm"?bgmGain:sfxGain);osc.start(now);osc.stop(now+0.18);
    }else{
      const len=Math.max(1,Math.floor(c.sampleRate*(kind==="hat"?0.045:0.12))),buf=c.createBuffer(1,len,c.sampleRate),data=buf.getChannelData(0);
      for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/len,kind==="hat"?2.6:1.5);
      const src=c.createBufferSource();src.buffer=buf;
      const flt=c.createBiquadFilter();flt.type=kind==="hat"?"highpass":"bandpass";flt.frequency.value=kind==="hat"?7500:1600;
      const g=c.createGain();g.gain.value=kind==="hat"?0.16:0.32;
      src.connect(flt);flt.connect(g);flt.connect(bus==="bgm"?bgmGain:sfxGain);src.start(now);
    }
  }
  function playSfx(kind){
    if(!sfxEnabled)return;
    if(kind==="hit"){drumHit("kick",0,"sfx");drumHit("snare",0.015,"sfx");synthVoice(260,0.12,"sawtooth",0.32,{slideTo:78,filterFreq:2200,drive:0.55,detune:-8});synthVoice(520,0.09,"triangle",0.18,{slideTo:160,filterFreq:3400,detune:12})}
    else if(kind==="crit"){drumHit("kick",0,"sfx");drumHit("hat",0.02,"sfx");synthVoice(660,0.16,"sawtooth",0.34,{slideTo:1580,filterFreq:4800,q:4,drive:0.45});synthVoice(990,0.22,"square",0.22,{slideTo:1980,filterFreq:5600,delay:0.03,detune:14})}
    else if(kind==="skill"){synthVoice(392,0.22,"sawtooth",0.26,{slideTo:1174,filterFreq:3800,q:3.5,drive:0.3});synthVoice(587.33,0.26,"triangle",0.22,{slideTo:1567.98,filterFreq:4600,delay:0.05})}
    else if(kind==="ulti"){drumHit("kick",0,"sfx");drumHit("snare",0.06,"sfx");[146.83,220,293.66,440,587.33,880].forEach((f,i)=>synthVoice(f,0.34,"sawtooth",0.22,{slideTo:f*1.4,filterFreq:4400,drive:0.65,delay:i*0.04,detune:(i%2?-1:1)*11}))}
    else if(kind==="loot"){synthVoice(1046.5,0.09,"triangle",0.24,{filterFreq:5200});synthVoice(1567.98,0.15,"sine",0.25,{filterFreq:6400,delay:0.055})}
    else if(kind==="heal"){synthVoice(440,0.18,"sine",0.24,{slideTo:660,filterFreq:2600});synthVoice(659.25,0.24,"triangle",0.22,{slideTo:880,filterFreq:3600,delay:0.07})}
    else if(kind==="levelup"){drumHit("kick",0,"sfx");[523.25,659.25,783.99,1046.5,1318.51].forEach((f,i)=>synthVoice(f,0.28,"sawtooth",0.23,{filterFreq:4800,q:2.5,drive:0.25,delay:i*0.075,detune:8}))}
    else if(kind==="bossAlert"){drumHit("kick",0,"sfx");[146.83,138.59,98.0].forEach((f,i)=>synthVoice(f,0.42,"sawtooth",0.34,{slideTo:f*0.72,filterFreq:1800,drive:0.8,delay:i*0.18}))}
    else if(kind==="gift"){[659.25,987.77,1318.51].forEach((f,i)=>synthVoice(f,0.22,"triangle",0.24,{filterFreq:5200,delay:i*0.065}))}
  }
  function scheduleLoop(){
    clearTimeout(bgmTimer);if(!bgmEnabled)return;
    const track=bossMode?BOSS_TRACK:(MAP_TRACKS[activeTrackKey]||MAP_TRACKS.henesys),stepDur=60/track.bpm/2;
    const note=track.scale[stepIdx%track.scale.length],bass=track.bass[Math.floor(stepIdx/2)%track.bass.length];
    synthVoice(note,stepDur*0.78,bossMode?"sawtooth":"triangle",bossMode?0.16:0.12,{filterFreq:track.filter,q:2.4,drive:track.drive*0.5,bus:"bgm"});
    synthVoice(note*1.5,stepDur*0.55,"sine",0.05,{filterFreq:track.filter*1.2,bus:"bgm"});
    if(stepIdx%2===0){synthVoice(bass,stepDur*1.75,"sawtooth",bossMode?0.24:0.16,{filterFreq:920,q:3.2,drive:track.drive,bus:"bgm"});drumHit("kick",0,"bgm")}
    if(stepIdx%4===2)drumHit("snare",0,"bgm");
    if(stepIdx%2===1)drumHit("hat",0,"bgm");
    stepIdx++;bgmTimer=setTimeout(scheduleLoop,stepDur*1000);
  }
  function setMusicContext(mapId,hasBoss){
    const key=MAP_TRACKS[mapId]?mapId:"henesys",changed=key!==activeTrackKey||Boolean(hasBoss)!==bossMode;
    activeTrackKey=key;bossMode=Boolean(hasBoss);
    if(changed&&bgmEnabled){stepIdx=0;scheduleLoop()}
  }
  function unlock(){if(!bgmEnabled&&!sfxEnabled)return;ensureContext();if(bgmEnabled&&!bgmTimer)scheduleLoop()}
  function setBgm(on){
    bgmEnabled=Boolean(on);
    if(!bgmEnabled){clearTimeout(bgmTimer);bgmTimer=null;if(bgmGain&&ctx)bgmGain.gain.setTargetAtTime(0.0001,ctx.currentTime,0.03)}
    else{ensureContext();if(bgmGain&&ctx)bgmGain.gain.setTargetAtTime(0.24,ctx.currentTime,0.03);stepIdx=0;scheduleLoop()}
  }
  function setSfx(on){
    sfxEnabled=Boolean(on);
    if(sfxEnabled){ensureContext();if(sfxGain&&ctx)sfxGain.gain.setTargetAtTime(0.62,ctx.currentTime,0.03)}
    else if(sfxGain&&ctx)sfxGain.gain.setTargetAtTime(0.0001,ctx.currentTime,0.03);
  }
  return{playSfx,setMusicContext,unlock,setBgm,setSfx,isBgmEnabled:()=>bgmEnabled,isSfxEnabled:()=>sfxEnabled};
}

