'use strict';
(()=>{
const $=id=>document.getElementById(id),panel=$('panel'),home=$('home'),view=$('view'),hud=$('hud'),g=hud.getContext('2d'),ash=$('ash'),ag=ash.getContext('2d'),clamp=Sim.clamp;
const icons={
 team:'<circle cx="9" cy="8" r="3.6"/><path d="M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M16 5q6 3 0 6m2 3q4 1 4 6"/>',
 book:'<path d="M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-5-2-10 1v14"/>',
 settings:'<circle cx="12" cy="12" r="3.5"/><path d="m9 4 1-2h4l1 2 2 1 2-.4 2.2 3.6L20 10v4l1.2 1.8-2.2 3.6-2-.4-2 1-1 2h-4l-1-2-2-1-2 .4-2.2-3.6L4 14v-4L2.8 8.2 5 4.6 7 5Z"/>',
 play:'<path fill="currentColor" d="M5 3v18l15-9Z"/>',
 edit:'<path d="m4 15-1 6 6-1L22 7l-5-5Zm10-10 5 5"/>',
 on:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 off:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6"/>',
 full:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
 pin:'<path d="M5 10a7 7 0 0 1 14 0q0 4-7 12-7-8-7-12Z"/><circle cx="12" cy="10" r="2.3"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+icons[k]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const opts={name:'Rook',form:0,role:0,count:10,skill:1,fov:78,sens:1,motion:true,quality:1,adaptive:true,pbr:true,normals:true,sound:true,commentary:true,music:true};
try{Object.assign(opts,JSON.parse(localStorage.turmalin||'{}'))}catch{}
function save(){try{localStorage.turmalin=JSON.stringify(opts)}catch{}$('callsign').textContent=opts.name;$('sound').innerHTML=icon(opts.sound?'on':'off')}
save();
function bladeName(p){return p.role===2?'Reflux':p.role===1?'Lance':'Fang'}
const forms=['Human','Android','Galerta'],roles=['Warrior','Trapper','Medic','Sniper'],guns=['Vesper','Thorn','Bloom','Railgun'],skills=['Carapace','Pulse scan','Mend','Echo'],desc=['The Vesper is a balanced automatic rifle. Carapace absorbs 40% of incoming damage for four seconds.','Thorn fires precise shots. Equip the harpoon with 4 or deploy a sentry with 5. Pulse scan reveals enemies and traps for eight seconds. Tap G to seal a hatch. Hold G with solid footing to unseal. Hold 6 inside a floating-core room to rig a Crucible.','The Bloom fires rapid, lighter shots. Mend restores 50 health to you and allies within 11 metres. Catch fire with 2. Raise Aegis with 6 and look up for overhead cover. Tap again to plant it. Place a red mirror with 7.',`Hold fire for ${Sim.railSeconds} seconds to fire the Railgun through walls. Aim with right click. Echo reveals enemies within 80 m for two seconds.`];
let heavyHeld=false,spiral=false,blade=false,launcher=0,stroke=null,release=null;
// Look around the planted aim without feeding the offset back into aim or movement.
let predictions=new Set();
const theatre=Theatre(view,home,$('matte'),opts);
let memory=null;
let w=null,id=0,arena=null,paused=false,ending=false,net=null,seq=0,pending=[],outbox=[],frames=[],lastSnap=0,online=false;
let keys={},edge={},yaw=0,pitch=0,ads=false,fire=false,locked=false,drag=false,tab=false,notice='',noticeEnd=0,damage=0,hit=0,kick=0,feed=[],frag=0,aimHead=false;
let ac,noise;
const samples={};

// One stereo voice surrounds the listener on the moving deck. Use the
// sample clock for the seal, even if a network snapshot adjusts world time.
let cradleVoice=null,cradleLoading=false;
function stopCradle(){
 if(!cradleVoice)return;
 const {source,gain}=cradleVoice;
 gain.gain.setTargetAtTime(0,ac.currentTime,.046);
 source.stop(ac.currentTime+.28);cradleVoice=null;Cradle.sync(null)
}
function cradleSound(p){
 if(!ac||!mix||!opts.sound||paused||ending||p.dead||w.control===id||document.hidden){stopCradle();return}
 const z=p.z*(p.team?-1:1),v=p.y-w.baseY;
 const inside=clamp((z-42.2)/5.3,0,1)*clamp((11-Math.abs(p.x))/2,0,1)*clamp((v+2.25)/2,0,1)*clamp((7-v)/3,0,1);
 if(inside<=0){stopCradle();return}
 if(!samples.cradle){
  if(!cradleLoading){
   cradleLoading=true;
   fetch('mother.mp3').then(r=>r.arrayBuffer()).then(buf=>ac.decodeAudioData(buf))
    .then(buf=>{samples.cradle=buf}).catch(()=>console.warn('Cradle ambience unavailable'))
  }
  return
 }
 const t=ac.currentTime;
 if(!cradleVoice){
  const source=ac.createBufferSource(),gain=ac.createGain();
  source.buffer=samples.cradle;source.loop=true;gain.gain.value=0;
  source.connect(gain);gain.connect(mix);
  const offset=w.t%source.buffer.duration;
  source.start(t,offset);cradleVoice={source,gain,start:t-offset}
 }
 const a=cradleVoice;
 a.gain.gain.setTargetAtTime(inside*((p.hurt||guideVoice?.active()) ? .12 : .29),t,.115);
 Cradle.sync((t-a.start)%a.source.buffer.duration)
}
let mix,whizTime=-1,pods,herald,guideVoice,combat,choir;
function pcmBuffer(data,rate){
 const bytes=atob(data),buf=ac.createBuffer(1,bytes.length/2,rate),out=buf.getChannelData(0);
 for(let j=0;j<out.length;j++){
 const n=bytes.charCodeAt(2*j)+bytes.charCodeAt(2*j+1)*256;out[j]=(n>32767?n-65536:n)/32768
 }
 return buf
}
function loadSamples(){
 if(typeof ShotAudio==='undefined')return;
 mix=ac.createDynamicsCompressor();mix.threshold.value=-12;mix.ratio.value=5;mix.connect(ac.destination);
 for(let [key,data] of Object.entries(ShotAudio))samples[key]=pcmBuffer(data,32000);
 combat=CombatAudio(ac,mix,CombatBank,pcmBuffer);
 if(typeof GuideBank!=='undefined'&&typeof TutorialVoice!=='undefined')guideVoice=TutorialVoice(ac,mix,GuideBank,pcmBuffer,ResistanceBank);
 samples.groan=pcmBuffer(TowerGroan,16000);
 if(typeof ChoirBank!=='undefined')choir=ArenaChoir(ac,mix,ChoirBank,pcmBuffer);
 if(typeof HeraldBank!=='undefined'&&typeof ArenaHerald!=='undefined')herald=ArenaHerald(ac,mix,HeraldBank,pcmBuffer);
 if(typeof PodBank!=='undefined'&&typeof ElevatorPods!=='undefined')pods=ElevatorPods(ac,mix,PodBank,pcmBuffer,PleaBank);
 // Bake a short flexing shaft once. Its higher modes die before the low
 // one settles. The same oscillation drives the tip-anchored visual.
 const twang=ac.createBuffer(1,25600,32000),wave=twang.getChannelData(0);
 let phase=0;
 for(let i=0;i<wave.length;i++){
 const t=i/32000;
 phase+=2*Math.PI/32000*(148+111*Math.exp(-t*7)+33*Sim.spearFlex(t));
 const ring=Math.sin(phase)+.68*Math.exp(-t*1.7)*Math.sin(2.74*phase)+.44*Math.exp(-t*5)*Math.sin(5.41*phase);
 wave[i]=ring*(1-Math.exp(-t*21))*Math.exp(-t*4)*Math.min(1,(.8-t)*24)
 }
 samples.twang=twang
}
function sample(name,gain,rate=1,pan=0,delay=0,low=16000){
 if(!ac||!opts.sound||!samples[name]||gain<.006)return;
 let s=ac.createBufferSource(),st=ac.createStereoPanner(),g=ac.createGain(),f=ac.createBiquadFilter();
 s.buffer=samples[name];s.playbackRate.value=rate*(.966+.068*Math.random());
 st.pan.value=clamp(pan,-1,1);g.gain.value=gain;f.type='lowpass';f.frequency.value=low;
 s.connect(f);f.connect(st);st.connect(g);g.connect(mix);s.start(ac.currentTime+delay)
}
const whistles=new Map();
function cutWhistle(serial){
 const voice=whistles.get(serial);
 if(!voice)return;
 let now=ac.currentTime;
 voice.gain.gain.setTargetAtTime(0,now,.008);
 voice.src.stop(now+.035);whistles.delete(serial)
}
function fallingSpears(p){
 if(!ac||!mix||!samples.whistle)return;
 const active=new Set(),now=ac.currentTime;
 if(opts.sound&&!paused&&!ending&&!p.dead)for(let s of w.spears){
 let sky=s.owner===undefined;
 if(sky?s.wait<=0:s.stuck)continue;
 let x=s.x-p.x,z=s.z-p.z,h=s.y-p.y-1.6+(sky?100*Math.pow(s.wait,1.3):0);
 const d=Math.hypot(x,h,z),own=s.owner===id;
 if(!own&&(d>48||h< -12))continue;
 active.add(s.serial);
 let voice=whistles.get(s.serial);
 if(!voice){
 let src=ac.createBufferSource(),gain=ac.createGain(),pan=ac.createStereoPanner();
 src.buffer=samples.whistle;gain.gain.value=0;
 src.connect(pan);pan.connect(gain);gain.connect(mix);
 // The near pass is about half a second. Only the player casting from
 // overhead gets the long flight, with a quiet sustained middle section.
 let duration=sky?s.wait:Math.max(.16,(h+9)/96);
 src.loop=own&&duration>.72;src.loopStart=.255;src.loopEnd=.52;
 src.playbackRate.value=sky?clamp(.721/duration,1.15,2.35):own?.98:1.26;
 src.start(now);voice={src,gain,pan};whistles.set(s.serial,voice)
 }
 voice.pan.pan.setTargetAtTime(own?0:clamp((x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(1.8,Math.hypot(x,z)),-1,1),now,.016);
 voice.gain.gain.setTargetAtTime(own?.21:.75/(1+.092*d),now,.016)
 }
 for(let key of whistles.keys())if(!active.has(key))cutWhistle(key)
}
function blast(type,spin,gain,pan=0,far=0){
 let rate=[1,.72,1.32,.93+spin/180][type],cut=16000/(1+far*.125);
 sample('shot',gain*[.54,.72,.42,.37][type],rate,pan,0,cut);
 sample('bolt',gain*.31,rate*1.6,pan,.009,cut);
 sample('return',gain*.22,rate*1.42,pan,type===1?.108:.053,cut)
}
function passingShot(e,p){
 if(!ac||!opts.sound||w.control===id||p.dead)return;
 const [,,x,y,z,hit,,type,spin,ox,oy,oz,solid]=e;
 let ear=p.y+(p.crouch?.94:1.55),rx=Math.cos(p.yaw),rz=Math.sin(p.yaw);
 const pan=(x,z)=>((x-p.x)*rx+(z-p.z)*rz)/Math.max(.15,Math.hypot(x-p.x,z-p.z));
 if(e[1]!==id){
 let far=Math.hypot(ox-p.x,oy-ear,oz-p.z);
 blast(type,spin,.74/(1+far*.105),pan(ox,oz),far);
 let dx=x-ox,dy=y-oy,dz=z-oz;
 let k=((p.x-ox)*dx+(ear-oy)*dy+(p.z-oz)*dz)/(dx*dx+dy*dy+dz*dz||1);
 if(k>0&&k<1&&far>2&&ac.currentTime-whizTime>.075){
 let a=ox+k*dx,b=oy+k*dy,c=oz+k*dz,r=Math.hypot(a-p.x,b-ear,c-p.z);
 if(r<3.6&&r>.08){
 whizTime=ac.currentTime;
 sample(r<1.6?'fly':'snap',.53/(1+.66*r),.95+Math.random()*.38,pan(a,c))
 }
 }
 }
 let distance=Math.hypot(x-p.x,y-ear,z-p.z);
 if(solid&&!hit&&distance<22){
 sample(Math.random()<.76?'ping':'skip',.37/(1+distance*.28),.93+Math.random()*.41,pan(x,z),.015);
 fx(0,.29/(1+distance*.35),.12,5600)
 }
}

// Short overlapping sweeps follow the loudest nearby charging rifle.
// Scheduling in small slices stops the sound on cancellation, death and pause.
let nextHum=0;
function railTone(freq,end,gain,span,pan,delay=0,wave='sine'){
 if(!ac||!mix||!opts.sound)return;
 let s=ac.createOscillator(),env=ac.createGain(),st=ac.createStereoPanner(),t=ac.currentTime+delay;
 s.type=wave;st.pan.value=pan;s.frequency.setValueAtTime(freq,t);s.frequency.exponentialRampToValueAtTime(end,t+span);
 env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(gain,t+Math.min(.035,span*.15));env.gain.exponentialRampToValueAtTime(.0001,t+span);
 s.connect(env);env.connect(st);st.connect(mix);s.start(t);s.stop(t+span+.01)
}
// The local jet follows predicted thrust. A late server launch event must
// never restart a motor that is already running or has landed.
let huntRise=null,huntMotor=null,huntRoar=null;
function huntSource(buffer,loop,offset=0){
 const src=ac.createBufferSource(),level=ac.createGain();
 src.buffer=buffer;src.loop=loop;level.gain.value=0;
 src.connect(level);level.connect(mix);src.start(ac.currentTime,offset);
 return {src,level,full:false,flying:false}
}
function fadeHunt(voice,decay){
 if(!voice)return;
 const t=ac.currentTime;
 voice.level.gain.setTargetAtTime(0,t,decay);
 if(voice.src.loop)voice.src.playbackRate.setTargetAtTime(.42,t,decay*1.6);
 voice.src.stop(t+decay*6)
}
function stopHunt(decay=.012){
 fadeHunt(huntRise,.012);fadeHunt(huntMotor,decay);
 fadeHunt(huntRoar,Math.min(decay,.026));
 huntRise=huntMotor=huntRoar=null
}
function huntHum(p){
 if(!ac||!samples.huntTurbine||!opts.sound||paused||ending||w.control===id||p.dead){stopHunt();return}
 const charging=p.charge>Sim.tapTicks&&p.jet>0,flying=p.dash>0;
 if(!charging&&!flying&&!p.wall){stopHunt(huntMotor&&huntMotor.flying?.052:.018);return}
 const t=ac.currentTime,power=charging?Sim.launchPlan(p).power:0;
 if(charging){
 const progress=(p.charge-Sim.tapTicks)/(Sim.chargeTicks-Sim.tapTicks);
 if(!huntRise){
 const buf=samples.huntCharge;
 huntRise=huntSource(buf,false,Math.min(progress*buf.duration,buf.duration-.001));
 huntRise.src.playbackRate.value=buf.duration/((Sim.chargeTicks-Sim.tapTicks)*Sim.dt)
 }
 // When fuel runs short, the rising sample yields to the fuel-dependent idle.
 const rise=clamp(1-(progress-power)*12,0,1);
 huntRise.level.gain.setTargetAtTime(.5*rise,t,.022);
 if(power>=1&&!huntRise.full){
 huntRise.full=true;
 sample('bolt',.29,.87);railTone(670,930,.058,.19,0)
 }
 }else if(huntRise){fadeHunt(huntRise,.016);huntRise=null}
 if(!huntMotor)huntMotor=huntSource(samples.huntTurbine,true);
 const motor=huntMotor;
 // Keep the turbine spinning low under alternating footfalls.
 if(p.wall){
 const foot=Math.floor(p.step/3.2);
 if(foot!==motor.foot){
 const pan=Sim.wallSide(p)*.71;
 sample('bolt',.15,foot%2?.62:.54,pan,0,1800);
 sample('skip',.079,.66,pan,.009,3300);
 fx(92,.11,.11);motor.foot=foot
 }
 }else motor.foot=null;
 if(flying){
 const remaining=clamp(p.dash/p.flight,0,1),thrust=Math.min(1,remaining*5);
 const strength=clamp(p.flight/84,0,1);
 if((!motor.flying||p.dash>motor.lastDash+2)&&remaining>.72){
 if(samples.jaguar){
 fadeHunt(huntRoar,.014);
 huntRoar=huntSource(samples.jaguar,false);
 huntRoar.src.playbackRate.value=1.18-.26*strength
 }
 fx(0,.35,.27,1650);fx(123,.24,.31)
 }
 motor.src.playbackRate.setTargetAtTime(.58+thrust*(.29+.32*remaining),t,.064);
 motor.lastDash=p.dash;
 if(huntRoar)huntRoar.level.gain.setTargetAtTime((.18+.24*strength)*thrust,t,.021);
 motor.level.gain.setTargetAtTime(.17+(huntRoar?.32:.37)*thrust,t,.024)
 }else{
 if(huntRoar){fadeHunt(huntRoar,.016);huntRoar=null}
 motor.src.playbackRate.setTargetAtTime((p.wall?.73:.46)+.39*power,t,.042);
 motor.level.gain.setTargetAtTime((p.wall?.15:.074)+.11*power,t,.05)
 }
 motor.flying=flying
}
// The descent follows actual cube poses. Use the same mix for local and
// remote cursors. The authoritative build event alone triggers the slam.
const stoneVoices=new Map();
function stopStone(uid){
 for(const [key,voice] of stoneVoices){
 if(uid!==undefined&&key!==uid)continue;
 const {sources,level}=voice,t=ac.currentTime;
 level.gain.setTargetAtTime(0,t,.024);
 for(let s of sources)s.stop(t+.14);
 stoneVoices.delete(key)
 }
}
function stoneSpace(p,points,keeper){
 let d=Infinity,x=0,z=0;
 for(let pt of points){
 let dx=pt.x-p.x,dy=pt.y+4-p.y-1.55,dz=pt.z-p.z,h=Math.hypot(dx,dy,dz);
 d=Math.min(d,h);x+=dx;z+=dz
 }
 if(keeper)return {pan:0,volume:.76};
 let pan=(x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(14*points.length,Math.hypot(x,z));
 return {pan:.83*pan,volume:.09+.91/(1+Math.max(0,d-8)*.023)}
}
function stoneMotion(p){
 if(!ac||!mix||!opts.sound||paused||ending||p.dead){stopStone();return}
 const moving=w.airborne;
 for(const uid of stoneVoices.keys())if(!moving.some(c=>c.uid===uid))stopStone(uid);
 for(const c of moving)stoneSound(p,c,1/Math.sqrt(moving.length))
}
function stoneSound(p,c,scale){
 let stoneVoice=stoneVoices.get(c.uid);
 const {pan,volume}=stoneSpace(p,c.poses,w.control===id),t=ac.currentTime;
 const speed=clamp((c.fallSpeed||3.4)/70,0,1);
 if(!stoneVoice){
 const level=ac.createGain(),stereo=ac.createStereoPanner(),sources=[];
 level.gain.value=0;stereo.pan.value=pan;level.connect(stereo);stereo.connect(mix);
 // The moving slab forces air through its vents. Resonances at different
 // depths drift past each other as gravity accelerates the stone.
 function air(hz,q,gain,rate){
 let wind=ac.createBufferSource(),filter=ac.createBiquadFilter(),amp=ac.createGain();
 wind.buffer=noise;wind.loop=true;wind.playbackRate.value=rate;
 filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
 amp.gain.value=gain;wind.connect(filter);filter.connect(amp);amp.connect(level);
 wind.start(t,Math.random()*.9);sources.push(wind);return filter.frequency
 }
 const deep=air(51,6,3.8,.42),throat=air(125,14,2.1,.69),vent=air(410,.74,.24,.92);
 // Stretch the existing metal slide through a resonant low-pass. Overlap
 // short, windowed grains so neither a long turn nor a stall loops a seam.
 stoneVoice={uid:c.uid,sources,level,stereo,deep,throat,vent,next:t,seed:1+(c.shape-3)*.033};
 stoneVoices.set(c.uid,stoneVoice)
 }
 let v=stoneVoice;
 v.stereo.pan.setTargetAtTime(pan,t,.07);
 v.level.gain.setTargetAtTime(scale*volume*(.36+.44*speed+(c.hard?.21:0)),t,.12);
 v.deep.setTargetAtTime(49+21*speed+3*Math.sin(w.t*3),t,.085);
 v.throat.setTargetAtTime((137-55*speed+9*Math.sin(w.t*2.7))*v.seed,t,.1);
 v.vent.setTargetAtTime(270+1040*speed,t,.08);
 if(t>=v.next){
 let source=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
 source.buffer=samples.ping;source.playbackRate.value=(.102+.043*speed+.013*Math.sin(w.t*2))*v.seed;
 f.type='lowpass';f.frequency.value=490+speed*480;f.Q.value=3;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.31,t+.38);g.gain.linearRampToValueAtTime(0,t+1.52);
 source.connect(f);f.connect(g);g.connect(v.level);
 source.start(t,.012+Math.random()*.15);source.stop(t+1.54);
 v.next=t+.69-.18*speed
 }
}
function stoneImpact(p,pts,y,mine){
 if(!ac||!mix||!opts.sound||paused||ending||p.dead)return;
 const places=pts.map(([i,j,l])=>({x:i*Sim.S,y:(y+l)*Sim.H,z:j*Sim.S}));
 const {pan,volume}=stoneSpace(p,places,mine||w.control===id),v=.35*volume;
 // Stagger the corner strikes around a deep pressure transient. Reflections
 // reach opposite sides of the shaft after the direct hit.
 sample('shot',1.25*v,.32,pan,0,970);
 sample('bolt',.88*v,.36,pan,.009,3300);
 sample('return',.81*v,.23,pan,.078,2040);
 railTone(119,33,.88*v,1.31,pan);
 railTone(77,29,.46*v,2.25,pan,.056,'triangle');
 for(let i=0;i<3;i++){
 let side=i%2?.66:-.66;
 sample('shot',v*.42/(i+1),.43-.066*i,side,.19+i*.29,730-142*i);
 sample('skip',v*.34/(i+1),.47+.23*i,-side,.105+i*.18,3300)
 }
}
let heardLock=0;
function railHum(p){
 // Play each breech latch once, including when a frame spans several ticks.
 const ticks=Math.max(0,p.heavy||0);
 if(ticks===0)heardLock=0;
 if(ticks>0&&!p.dead&&!paused&&ac&&mix&&opts.sound){
 const latches=Sim.missile.locks;
 for(let i=0;i<latches.length;i++){
 const t=latches[i];
 if(heardLock<t&&ticks>=t){
 sample('bolt',.42,.84+i*.085,.23,0,5100);
 sample('return',.25,.68+i*.061,.16,.044,3600);
 railTone(142+i*24,61+i*8,.18,.16,.19)
 }}
 heardLock=Math.max(heardLock,ticks)
 }
 if(!ac||!mix||!opts.sound||ac.currentTime<nextHum)return;
 nextHum=ac.currentTime+.09;
 // A low pulsing bore and a rising whine track the actual warhead.
 for(const r of w.rounds)if(r.heavy&&!r.spent){
 const x=r.x-p.x,z=r.z-p.z,d=Math.hypot(x,r.y-p.y-1.58,z);
 if(d>57)continue;
 const dir=clamp((x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(.5,d),-1,1);
 const level=.19/(1+.092*d),hz=89+126/(1+d*.17);
 railTone(hz,hz*.92,level,.29,dir,0,'triangle');
 railTone(hz*3.1,hz*2.88,level*.35,.27,dir,.017)
 }
 let gain=0,pan=0,f=0,heavy=false;
 for(let q of w.players)if((q.rail||q.heavy>0)&&!q.dead&&q.id!==w.control){
 let power=q.heavy>0?q.heavy/Sim.warhead.ticks:q.rail/Sim.railTicks,d=Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y),g=(.025+.15*power*power)/(1+.085*d);
 if(g>gain){heavy=q.heavy>0;gain=g;f=power;pan=((q.x-p.x)*Math.cos(p.yaw)+(q.z-p.z)*Math.sin(p.yaw))/Math.max(.5,d)}
 }
 if(gain<.003)return;
 if(heavy){
 const pitch=49*Math.pow(3.2,f);
 railTone(pitch,pitch*1.042,gain*1.36,.41,pan,0,'triangle');
 railTone(pitch*1.52,pitch*1.66,gain*.65,.35,pan,.04);
 railTone(37,32,gain*.9,.18,pan);
 return
 }
 let hz=71*Math.pow(6,f);
 railTone(hz,hz*1.024,gain,.35,pan,0,'triangle');
 railTone(hz*2.013,hz*2.1,gain*.45,.32,pan,.04)
}
// Pressure wave, turbulent combustion and staggered shaft reflections.
function heavyBoom(p,x,y,z,power){
 if(!ac||!mix||!opts.sound)return;
 const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,y-p.y-1.58,dz);
 const pan=clamp((dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw))/Math.max(.5,d),-1,1);
 const level=power/(1+.029*d),t=ac.currentTime;
 sample('shot',level,.39,pan,.018,5100);
 railTone(127,26,1.08*level,1.25,pan);
 railTone(66,32,.59*level,1.84,pan,.06,'triangle');
 for(let i=0;i<3;i++){
 const src=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter(),st=ac.createStereoPanner();
 const at=t+.019+i*.173;
 src.buffer=noise;src.loop=true;src.playbackRate.value=.68-i*.17;
 st.pan.value=clamp(pan+(i===0?0:i===1?-.3:.3),-1,1);
 f.type='lowpass';f.Q.value=1.62;
 f.frequency.setValueAtTime(1750-i*458,at);
 f.frequency.exponentialRampToValueAtTime(99,at+.89);
 g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(level*.88,at+.026+i*.054);
 g.gain.exponentialRampToValueAtTime(.0001,at+1.93);
 src.connect(f);f.connect(g);g.connect(st);st.connect(mix);src.start(at);src.stop(at+2);
 sample('return',level*.74/(i+1),.47-i*.068,i%2?-.68:.68,.29+i*.32,1800-i*405)
 }
}
function railBoom(e,p){
 if(e[1]===id){pitch=clamp(pitch+(ads?.035:.078),-1.52,1.52);kick=2.1}
 if(!ac||!opts.sound)return;
 let [x,y,z]=e[2],d=Math.hypot(x-p.x,y-p.y-1.58,z-p.z),pan=((x-p.x)*Math.cos(p.yaw)+(z-p.z)*Math.sin(p.yaw))/Math.max(.5,d);
 let power=1/(1+d*.014);
 sample('shot',1.45*power,.56,pan);
 sample('shot',.92*power,1.31,pan,.012);
 sample('bolt',.73*power,.66,pan,.05);
 sample('return',.56*power,.6,pan,.29);
 railTone(2600,69,.55*power,.62,pan,0,'triangle');
 railTone(164,34,.97*power,1.35,pan,.012);
 for(let i=0;i<3;i++)sample('shot',power*.46/(i+1),.47-i*.053,i%2?-.79:.79,.19+i*.25,2100-i*410)
}
function audio(){
 try{if(!ac){ac=new AudioContext();loadSamples();noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);let v=noise.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1}if(ac.state!=='running')ac.resume().catch(()=>{})}catch{}
}
function fx(freq=.0,gain=.1,length=.14,lo=0){
 if(!ac||!opts.sound)return;
 let t=ac.currentTime,n=ac.createGain(),s=freq?ac.createOscillator():ac.createBufferSource(),f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=lo||4200;
 if(freq){s.type='triangle';s.frequency.setValueAtTime(freq,t);s.frequency.exponentialRampToValueAtTime(freq*.27,t+length)}
 else s.buffer=noise;
 n.gain.setValueAtTime(gain,t);n.gain.exponentialRampToValueAtTime(.0001,t+length);
 s.connect(f);f.connect(n);n.connect(ac.destination);s.start(t);s.stop(t+length)
}
// A short impact and a sustained, filtered hiss with irregular crackles.
// Bake it once per audio context. Play at most one source per lava death.
function quench(p,at){
 if(!ac||!mix||!opts.sound||!at||at[1]>Sim.lavaY+.06||w.control===id)return;
 const x=at[0]-p.x,z=at[2]-p.z,d=Math.hypot(x,at[1]-p.y,z);
 if(d>28)return;
 if(!samples.quench){
 const rate=ac.sampleRate,buf=ac.createBuffer(1,Math.floor(rate*4.6),rate),out=buf.getChannelData(0);
 let rumble=0,hiss=0,pop=0;
 for(let i=0;i<out.length;i++){
 const t=i/rate,n=Math.random()*2-1;
 rumble+=.024*(n-rumble);hiss+=.36*(n-hiss);
 if(Math.random()<18/rate)pop=.06+.44*Math.random();
 const spray=(1-Math.exp(-11*t))*Math.exp(-t*.88);
 out[i]=(rumble*(1.9*Math.exp(-4.3*t)+.64*spray)+hiss*(.21*spray+.39*Math.exp(-9*t))+pop*n)*Math.min(1,t*120)*(1-t/4.6);
 pop*=Math.exp(-360/rate)
 }
 samples.quench=buf
 }
 sample('quench',.82/(1+.24*d),1,(x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(.5,d),0,10000/(1+.12*d))
}
function click(){audio();fx(920,.07,.07)}
$('sound').onclick=()=>{opts.sound=!opts.sound;save();click();menuMusic()};
$('full').onclick=()=>{click();if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>modal('Fullscreen','<p>Use your browser’s fullscreen shortcut.</p>'))};
let back=null;
function modal(title,body,close=()=>panel.close(),tag='Turmalin  /  The Shaft'){
 back=close;
 panel.innerHTML='<button aria-label="Close" class="close" id="close">×</button><div class="modalTag">'+tag+'</div><h2>'+title+'</h2>'+body;
 $('close').onclick=close;if(!panel.open)panel.showModal()
}
panel.oncancel=e=>{e.preventDefault();if(back)back()};
function button(id,label,alt=false){return '<button class="cta '+(alt?'alt':'')+'" id="'+id+'">'+label+'</button>'}
function select(k,label,values,selected){
 return '<label>'+label+'<select id="'+k+'">'+values.map((v,i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
}
const sizes=[10,20,30,40,50];
function loadout(action){
 click();modal(action?'Quick play':'Competitor',
 '<label>Callsign <input type="text" id="nick" maxlength="14"></label>'+select('form','Body',forms,opts.form)+select('role','Class',roles,opts.role)+'<p class="notice" id="about">'+desc[opts.role]+'</p>'+
 (action?select('count','Teams',sizes.map(n=>n/2+' vs '+n/2),sizes.indexOf(opts.count))+select('level','Bot skill',['Initiate','Veteran','Relentless'],opts.skill):'')+
 button('go',action?'Enter the shaft':'Save competitor'));
 $('nick').value=opts.name;$('role').onchange=()=>$('about').textContent=desc[+$('role').value];
 $('go').onclick=()=>{
 opts.name=Net.safeName($('nick').value);opts.role=+$('role').value;opts.form=+$('form').value;
 if(action){opts.count=sizes[+$('count').value];opts.skill=+$('level').value}
 save();click();panel.close();if(action)start()
 }}
$('quick').onclick=()=>loadout(true);$('player').onclick=()=>loadout(false);
function manual(exit){
 click();modal('Field manual',`<p>First to the score limit wins. The higher score takes the match after ten minutes. The abyss is watching. Keep moving under open sky. F8 downloads a screenshot. Esc releases your mouse without an overlay. Press Esc again or click to return. P opens the menu. Press L to switch class on your base deck or choose a class for your next respawn.</p>
 <dl><dt>W A S D</dt><dd>Move</dd><dt>Mouse / LMB</dt><dd>Look / fire</dd><dt>RMB / R</dt><dd>Aim or use secondary fire / reload</dd><dt>Shift / C</dt><dd>Sprint / crouch or slide</dd><dt>Space</dt><dd>Tap to jump / hold to charge</dd><dt>F / T</dt><dd>Class ability / lay mine</dd><dt>Tab / P</dt><dd>Scores / menu</dd></dl>
 <p>Tap Space for a normal jump. Hold to charge Huntjump, then release to launch where you aim. Full charge takes 1.5 seconds. Full range is 23.6 m. The line under health shows energy. Shorter launches use less. Energy refills in eight seconds or instantly on a kill. Steer with WASD in the air. Huntjump protects your next landing. Even at zero charge, tap Space just before touching down to brake and avoid all fall damage.</p>
 <p>Wall run • Huntjump at a shallow angle along a shaft wall or a settled cube. Hold Shift as you make contact. Keep aiming and firing while you run. Tap Space to kick away, even with no energy. Release Shift to drop. A full jump gives up to 1.6 seconds on the wall. Gaps, corners and landing end the run.</p>
 <p>V switches to slot 2 and back. Warriors and Snipers have the Fang. Trappers have the Lance. Both thrust, sweep and parry. Stab a settled cube wall with the Fang to lodge the blade; click again with the Fang selected to recall it. Anyone can land on the exposed steel and recharge their Huntjump. With the Fang drawn, look at least 60° up to knock a Skyspear aside. For gunfire, hold right-click to deflect incoming bullets while facing the shooter. A block stops a blade mid-swing. Attacking opens your guard. Rails and explosives get through. A charged sweep can kill teammates. Use 1 for your class gun, 2 for close combat and 3 for Spiral. Hold fire with Spiral to ramp from 240 to 900 rounds per minute. Body hits rise from 10 to 22 damage. Release to reset. All guns draw from your ammunition pool. Tap primary fire with the Fang to thrust one cube along your aim. Walls stop the lunge. Hold for 0.4 seconds until the meter fills and release for one complete 360° swing. You can turn while charging. With the Trapper’s Lance, hold still for a thrust or drag to sweep. The swing pulls you forward. Leave space near ledges. A blade can intercept another active blade.</p>
 <p>Gunfire pushes you back and hits push enemies along the shot. Crouch or aim down sights to brace. Spiral kicks harder as it spins up. Watch your footing near open hatches.</p>
 <p>Choose Sniper in Class for the Railgun. Hold fire for ${Sim.railSeconds} seconds. It fires automatically through cover and every enemy in line. Release early to cancel. Right click for magnification. Press F for a two-second Echo scan out to 80 m. Particle trails draw attention from 16 m around the muzzle. Keep moving to avoid the spear.</p>
 <p>Medic 2 equips Reflux. Face incoming fire and hold right-click to catch up to eight bullets or one rocket or grenade. Left-click to throw the load down the sightline. Explosives keep ticking even if you swap weapons. Rail shots pierce the catcher.</p>
 <p>Medic 6 raises a blue Aegis. It follows your aim. Look up to cover your head and expose your front. Tap 6 on clear ground to plant it upright, then again to recall. It absorbs 300 damage and recharges 18 seconds after breaking. Medic 7 plants a blood-red mirror. It reflects friendly and enemy shots including Railgun beams. Break it with a melee hit or a charged rocket. Hits shove the carrier or anyone pressed against the back of a planted shield. Crouch to brace. Huntjump over planted shields. Face either shield into a Crucible ray to stop it.</p>
 <p>Trapper 6 charges a Crucible inside a settled cube with a floating core. Hold up to two seconds for more damage. Release to spend 60 rounds and start a six-second fuse. A faster beat warns of ignition. Each open hatch fires a ray one cube wide. One open hatch reaches 10 cubes, two reach 5 each and three or more reach 3 each. A sealed hatch stops the ray. Use G before the last beat. Seal all six to destroy the core room. A full charge can topple a freestanding stack of one to six rooms above it. Otherwise the column drops one level.</p>
 <p>A severed tower leans toward the Trapper’s enemy base where space permits. DropIn has 2.6 seconds to redirect it. Slide with WASD, turn with Q/E and commit with Space. Once clear, R or Z switches between standing and toppling. The red square must stay clear. Once you commit, keep building around the amber cells.</p>
 <p>Trapper 4 fires a four-round harpoon. Hold fire to reel. Move or drop to drag your catch. The line stays attached until either fighter dies, a blade (2) cuts the cable or a Railgun hits it. Cover and shields pause the pull. A hooked fighter can still shoot. Press 5 on firm ground to build a sentry for 45 rounds. One per Trapper, 42 seconds, 22 m range. Shots can destroy it.</p>
 <p>Trappers can aim at the center opening of any settled face within 6.5 m and press G to seal it. To reopen it, keep your feet on a surface and aim at the same hatch while holding G for ${Sim.unsealTicks*Sim.dt} seconds. Releasing G, losing your footing or aiming away cancels the attempt. Both sides lock together. A seal requires a clear doorway. Every seventh cube carries a floating mechanism. The central floor opening goes straight through.</p>
 <p>Warriors select rockets with 4 or bouncing grenades with 5. Hold right-click on 4 to charge a heavy rocket. Release to fire at any charge, or hold for ten seconds to fire automatically. Each shot uses 30 rounds. A direct hit while charging detonates it on you. The first second carries a normal payload. Damage and blast width then increase until launch. The primary rocket leads the stack. Four sections lock in behind it as you charge. Watch for a red nose flare. Shoot down incoming heavy rockets before the 24 m wide blast reaches you. The shockwave can fling survivors off a ledge. Right-click on 5 fires a sticky charge (15 rounds). It arms after 0.75 seconds, triggers on nearby enemies and expires when you die. Shoot incoming projectiles to detonate them. Cover blocks the blast. Kills recover enemy ammo into reserve up to 90 rounds total. Walk toward your team's gate to open it. Its field blocks shots both ways. Ride your base for ammo. Mines cost 60 rounds, or 50 for trappers. Shoot enemy mines to disarm them. Green drops heal, blue protects, gold boosts speed. Check inside rooms for buried drops.</p>
 <p>After a long duel the arena can judge the fallen. Shake your view left and right for life, or nod up and down for death. The green or red rim shows your vote. Keep moving to change it before time runs out. The victor earns two bonus team points and six seconds of Haste. A tie grants life. Death means watching your team for 60 seconds. Click to follow another ally.</p>
 <p>The shaft starts empty. Race to the orange DropIn platform to start building. DropIn moves to the highest settled roof. Both bases follow one storey below that roof, starting at the lowest gallery. Use a Huntjump through an open ceiling hatch to reach the flag. Cyan express lifts stop every fourth level. Orange locals stop on every gallery. The blue DropOut flag sits inside the lowest settled room. While the shaft is empty, hold W during the return launch to reach the east gallery. A teammate can defend DropIn without replacing you. An enemy capture sends you to the blue DropOut flag. Each reign lasts up to 25 seconds.</p>
 <dl><dt>Arrow keys</dt><dd>Orbit and tilt the view</dd><dt>Wheel</dt><dd>Zoom toward the stone</dd><dt>W A S D</dt><dd>Position rooms</dd><dt>Q E / R Z</dt><dd>Turn / tip on two axes</dd><dt>Space / X</dt><dd>Fast Fall / relinquish</dd></dl>
 <p>Each enemy crushed beneath your falling stone earns you one spear. While controlling DropIn, aim with the mouse and left-click to throw. Lead moving targets. Roofs, hatches and falling stones can intercept the spear. Unspent spears stay yours for the match.</p>
 <p>Build on the 10 × 10 field, up to 32 levels high. Each room is an 8 m cube. Stones spawn in the center of the top storey. Bots compete to raise a tower near home, build flanking positions and fill the lowest layer. After the first placement you can build on the original platform cell. Start at the edge for a walkable route from a gallery. The first contact stops the whole stone. You can bridge a gap or bury a hole. Clear the roof above a hole before you can fill it. Red means blocked. A quarter-turn takes 2.4 seconds. Space commits a stone to Fast Fall and gives you the next one immediately. Up to three drops can be active. You can aim a fourth while the slots are full. Press Space when a slot opens. The next stone becomes solid when the spawn is clear. Dropped stones keep their original owner after a takeover. X leaves DropIn. A stone costs 10 team points unless it completes a layer. Fill all 100 cells of a horizontal layer to dissolve it for 2,000 points. Higher rooms drop into place. Blocking the next central spawn loses the match, regardless of score. Individual lines stay in place. Gallery doors open on landing. A lower guard stays over lift gaps. Jump through a roof hatch and steer onto the rim inside. Wall contact lets you slide as the cube turns. A descending floor can crush you. Solid roofs stop spears. Aim above the lip of a roof and release a charged jump to reach it.</p>
 <p>Huntjump uses a filtered excerpt of Günter Tembrock’s <a style="color:#ffac73" target="_blank" rel="noopener" href="https://suche.tierstimmenarchiv.de/search/showdetails.html?from_search=true&amp;language=deutsch&amp;unique_identifier=TSA%3A0622_Jaguar_Knurren">Jaguar</a> from the Tierstimmenarchiv, Museum für Naturkunde Berlin, under <a style="color:#ffac73" target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/3.0/de/">CC BY-SA 3.0 DE</a>.</p>
 <p>Freesound effects under <a style="color:#ffac73" target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> include <a style="color:#ffac73" href="https://freesound.org/people/CGEffex/sounds/123222/" target="_blank" rel="noopener">Bullet_whiz</a> and <a style="color:#ffac73" href="https://freesound.org/people/CGEffex/sounds/96632/" target="_blank" rel="noopener">Ricochet metal4</a> by CGEffex and <a style="color:#ffac73" href="https://freesound.org/people/Benboncan/sounds/78091/" target="_blank" rel="noopener">Ricochet 2_2</a> by Benboncan. Clips were trimmed, converted to mono, faded and mixed with variable pitch. Other CC0 effects by haydensayshi123, awrmacd and qubodup.</p>`,exit)
}
$('guide').onclick=()=>manual();
function settings(exit){
 click();modal('Settings',`<label>Look sensitivity <input type="range" id="sens" min=".25" max="3" step=".05" value="${opts.sens}"></label>
 <label>Field of view <input type="range" id="fov" min="60" max="100" step="1" value="${opts.fov}"></label>
 ${select('quality','Render scale',['60%','80%','100%'],[.6,.8,1].indexOf(opts.quality))}
 <label>Adaptive detail · 30 FPS <input type="checkbox" id="adaptive" ${opts.adaptive?'checked':''}></label>
 <label>PBR shading <input type="checkbox" id="pbr" ${opts.pbr?'checked':''}></label>
 <label>Normal maps <input type="checkbox" id="normals" ${opts.normals?'checked':''}></label>
 <label>Camera motion <input type="checkbox" id="motion" ${opts.motion?'checked':''}></label>
 <label>Sound effects <input type="checkbox" id="audio" ${opts.sound?'checked':''}></label>
 <label>Menu &amp; shaft music <input type="checkbox" id="music" ${opts.music?'checked':''}></label>
 <label>Arena commentator <input type="checkbox" id="commentary" ${opts.commentary?'checked':''}></label>`+button('apply','Apply')+(!w?button('testFps','Benchmark   ·   50 players',true):''),exit);
 if(!w)$('testFps').onclick=()=>{$('apply').click();beginTest()};
 $('apply').onclick=()=>{
 let materials=opts.adaptive!==$('adaptive').checked||opts.pbr!==$('pbr').checked||opts.normals!==$('normals').checked;
 Object.assign(opts,{adaptive:$('adaptive').checked,pbr:$('pbr').checked,normals:$('normals').checked,sens:+$('sens').value,fov:+$('fov').value,motion:$('motion').checked,sound:$('audio').checked,music:$('music').checked,commentary:$('commentary').checked,quality:[.6,.8,1][+$('quality').value]});
 save();menuMusic();if(!w&&materials)theatre.discard();if(arena&&materials){arena.dispose();arena=Arena(view,w,opts)}else if(arena)arena.resize();if(exit)exit();else panel.close()
 }}
$('settings').onclick=()=>settings();
const publicSite=document.documentElement.dataset.public==='1';
const roomCode=x=>typeof x==='string'&&/^[A-Z0-9]{3,8}$/.test(x);
const invited=(new URLSearchParams(location.search).get('room')||'').trim().toUpperCase();
const sameServer=location.protocol==='file:'?'':(location.protocol==='https:'?'wss://':'ws://')+location.host+'/match';
if(publicSite){
 const play=$('multi'),solo=$('quick');
 play.className='primary';solo.className='';
 play.innerHTML=icon('team')+'Play online<span class="hatch"></span>';
 solo.innerHTML=icon('play')+'Bot match';
 solo.before(play)
}
$('multi').onclick=()=>{click();multiplayer()};
function multiplayer(invite=''){
 const serverField=publicSite?'':'<label>Match server <input id="host" type="text" style="text-transform:none;width:62%;font-size:14px" placeholder="wss://host/match"></label>';
 const coded='<label>Room code <input id="room" type="text" maxlength="8" autocomplete="off" placeholder="3–8 letters or digits"></label>'+
 select('cap','New room size',sizes.map(n=>n/2+' vs '+n/2),publicSite?0:4)+
 button('join','Join or create',publicSite);
 modal(invite?'Join '+invite:publicSite?'Play online':'Multiplayer',
 '<label>Callsign <input type="text" id="netNick" maxlength="14"></label>'+select('netRole','Class',roles,opts.role)+
 serverField+'<p id="connectInfo" role="status" aria-live="polite"></p>'+
 (invite?button('accept','Join match')+button('other','Other matches',true):
 publicSite?button('publicJoin','Find a match')+'<details class="coded"><summary>Use a room code</summary><p>New codes create unlisted matches. Anyone with the code can join.</p>'+coded+'</details>':coded));
 $('netNick').value=opts.name;
 if($('host'))$('host').value=sameServer;
 const info=$('connectInfo');
 if(invite){
  info.textContent='You have an invitation to room '+invite+'.';
  $('other').onclick=()=>multiplayer();
  $('accept').onclick=()=>connect({room:invite,invite:true})
 }else{
  $('join').onclick=()=>{
   const room=$('room').value.trim().toUpperCase();
   if(!roomCode(room)){info.textContent='Enter a room code of 3–8 letters or digits.';return}
   connect({room,count:sizes[+$('cap').value]})
  };
  if(publicSite){
   info.textContent='Bots fill open slots until more players arrive.';
   $('publicJoin').onclick=()=>connect({quick:true});
   fetch('/api/lobby',{cache:'no-store'}).then(r=>r.json()).then(({players,slots})=>{
    if(!info.isConnected||net||$('room').value||info.classList.contains('notice'))return;
    info.textContent=slots/2+' vs '+slots/2+'  ·  '+(players?players+' online. Bots fill open slots.':'Start the first public match. Bots fill open slots.')
   }).catch(()=>{})
  }else info.textContent=sameServer?'Enter a shared room code. A new code creates an unlisted match.':'For online play, open the game at its public web address or enter a compatible server URL.'
 }
 function connect(request){
  const url=publicSite?sameServer:$('host').value.trim();
  if(net)return;
  if(!/^wss?:\/\//i.test(url)){info.textContent='Enter a WebSocket address.';return}
  opts.name=Net.safeName($('netNick').value);opts.role=+$('netRole').value;save();click();
  let socket;
  try{socket=new WebSocket(url)}catch{info.textContent='Check your match server URL.';return}
  const controls=panel.querySelectorAll('input,select,.cta');
  controls.forEach(e=>e.disabled=true);info.className='';
  info.textContent=request.quick?'Finding a match…':'Connecting to '+request.room+'…';
  socket.binaryType='arraybuffer';net=socket;
  const cancel=()=>{net=null;socket.close();panel.close()};
  back=$('close').onclick=cancel;
  const timeout=setTimeout(()=>{if(net===socket&&!w)socket.close()},20000);
  socket.onopen=()=>{if(net===socket)socket.send(JSON.stringify({asset:Net.version,name:opts.name,form:opts.form,role:opts.role,...request}))};
  socket.onmessage=e=>{
   if(net!==socket)return;
   if(typeof e.data==='string'){
    clearTimeout(timeout);
    const hello=JSON.parse(e.data),code=hello.room||request.room;
    if(w||!roomCode(code)||!sizes.includes(hello.count)||!Number.isInteger(hello.id)||hello.id<0||hello.id>=hello.count){socket.close();return}
    id=hello.id;start(hello.count,code);return
   }
   if(!w||ending)return;
   receive(new DataView(e.data).getInt32(0,true),Net.unpack(e.data.slice(4)))
  };
  socket.onclose=e=>{
   clearTimeout(timeout);
   if(socket!==net)return;net=null;
   if(w&&!ending){menu();modal('Disconnected','<p>Connection to the match server ended.</p>')}
   else if(!w){
    controls.forEach(e=>e.disabled=false);
    info.className='notice';
    info.textContent=e.code===4001?'Refresh the page to match the server version.':
     e.code===4004?'This match has ended. Choose another match.':
     e.code===1013?(e.reason==='Host at capacity'?'No room available. Try again shortly.':'Match full. Try another room.'):
     e.code===1008?'Open the game on the match server’s website.':'Could not reach the match server. Try again shortly.'
   }
  }
 }
}
function copyInvite(){
 const link=new URL('/',location.origin);link.searchParams.set('room',roomName);
 const btn=$('invite');
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(link.href).then(()=>{btn.textContent='Link copied'}).catch(fallback);
 else fallback();
 function fallback(){
  if(!btn.isConnected)return;
  const input=document.createElement('input');input.type='text';input.readOnly=true;
  input.className='inviteUrl';input.value=link.href;input.setAttribute('aria-label','Match invitation');
  btn.replaceWith(input);input.select()
 }
}
function say(text,seconds=2){notice=text;noticeEnd=performance.now()+seconds*1000}
// Filtered air crosses the listener as the cutting edge picks up speed.
// Align the pressure peak to the contact frames, rather than mouse-up.
function fangRush(swing,volume,local){
 if(!ac||!mix||!noise||!opts.sound||volume<.085)return;
 const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),env=ac.createGain(),pan=ac.createStereoPanner();
 const t=ac.currentTime+.036,crest=t+(swing?.24:.128),end=t+(swing?.64:.32);
 src.buffer=noise;filter.type='bandpass';filter.Q.value=.72;
 filter.frequency.setValueAtTime(190,t);
 filter.frequency.exponentialRampToValueAtTime(swing?930:1460,crest);
 filter.frequency.exponentialRampToValueAtTime(105,end);
 env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(volume*(swing?.67:.51),crest);
 env.gain.exponentialRampToValueAtTime(.0001,end);
 if(local&&swing){pan.pan.setValueAtTime(-.66,t);pan.pan.linearRampToValueAtTime(.67,crest+.1);pan.pan.linearRampToValueAtTime(0,end)}
 src.connect(filter);filter.connect(env);env.connect(pan);pan.connect(mix);src.start(t);src.stop(end);
 railTone(swing?104:157,39,.26*volume,swing?.36:.21,0,swing?.205:.107);
 sample('bolt',.23*volume,swing?.53:.75,0,0,1300);
 sample('return',.18*volume,.57,0,swing?.56:.35,1100)
}
function bladeSound(p,q,cut,volume){
 if(!opts.sound||paused||ending||document.hidden)return;
 combat?.swing(p,q,cut);
 if(q.role!==1)fangRush(cut===2,volume*.75,p.id===q.id)
}
function recoil(p,type=p.spiral?3:p.role){
 pitch=clamp(pitch+(ads?.004:.01)*[1,1.9,.65,.56+p.spin*.006][type],-1.52,1.52);kick=1;
 blast(type,p.spin,1);
 fx(0,.19,.18,2200);fx([153,97,209,127+p.spin*2][type],.16,.19);fx([740,430,1160,860+p.spin*4][type],.048,.09)
}
let spearNoticeUntil=0,lastLayer=null;
function playEvent(e){
 if(e[0]==='shot'&&id===e[1]&&online&&predictions.delete(e[6]))e.predicted=true;
 arena.event(e,id);
 let [k,a,b,n,head]=e,p=w.players[id],mine=a===id;
 if(opts.sound&&!paused&&!ending&&!document.hidden)combat?.event(e,watching()?watchTarget():p,w.players);
 let vol=k==='bang'?1/(1+Math.hypot(p.x-a,p.z-n)*.12):w.players[a]?1/(1+Sim.dist(p,w.players[a])*.2):0;
 if(k==='rigDenied'&&mine)say({core:'ENTER A FLOATING-CORE CHAMBER',ammo:'CRUCIBLE   /   NEED 60 ROUNDS AND A READY WEAPON',busy:'CRUCIBLE ALREADY ARMED'}[b],1.45);
 else if(k==='armed'&&mine){say('CRUCIBLE ARMED   /   6 S',1.1);sample('bolt',.58,.63)}
 else if(k==='timber'){
 const d=Math.hypot(p.x-b,p.y-n,p.z-head);
 const pan=((b-p.x)*Math.cos(p.yaw)+(head-p.z)*Math.sin(p.yaw))/34;
 sample('groan',w.control===id?.9:1.26/(1+d*.032),.86,clamp(pan,-.8,.8))
 }
 else if(k==='toll'){
 const bomb=w.bombs.find(q=>q.id===b);
 if(!bomb)return;
 const reach=Sim.inFire(bomb,p),gain=Math.max(reach?.28:0,1/(1+.08*Math.hypot(p.x-bomb.x,p.y-bomb.y,p.z-bomb.z)));
 if(gain<.12)return;
 const pan=clamp(((bomb.x-p.x)*Math.cos(p.yaw)+(bomb.z-p.z)*Math.sin(p.yaw))/16,-.75,.75);
 const hz=370+490*(1-n/Sim.crucible.fuse);
 railTone(hz,hz*.92,.3*gain,.21,pan,0,'triangle');
 railTone(2.07*hz,1.97*hz,.12*gain,.22,pan,.009)
 }else if(k==='crucible'){
 const gain=Math.max(Sim.inFire(a,p)?.71:0,1/(1+.048*Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)));
 fx(0,.66*gain,1,1650);railTone(135,28,.76*gain,1.38,0);sample('shot',gain,.45);
 if(!a.open)sample('bolt',gain,.5,0,.24)
 }else if(k==='wardDenied'&&mine)say(b?'ONE MIRROR PER MEDIC':'FIND CLEAR GROUND FOR THE SHIELD',1.3);
 else if(k==='ward'){if(mine)say(n?'MIRROR SET':b?'AEGIS RAISED':'AEGIS PLANTED',.85);sample('bolt',vol*.52,n?.81:1.32)}
 else if(k==='throw')sample('shot',.78*vol,.71);
 else if(k==='door'){
 let dist=Math.hypot(p.x,p.y-w.baseY,p.z-w.doors[a].field.z);
 if(dist<22){sample('bolt',.52/(1+.18*dist),b?.49:.37);sample('return',.32/(1+.18*dist),b?.45:.31,0,b?.22:.36)}
 }else if(k==='hatch'){
 let g=.19/(1+.18*Math.hypot(n-p.x,head-p.y,e[5]-p.z));
 fx(b?142:330,g,.33);sample(b?'bolt':'return',g*2,.72);
 if(mine)say(b?'HATCH SEALED':'HATCH OPEN',1.2)
 }else if(k==='obstructed'&&mine)say('PASSAGE OCCUPIED',1.2);
 else if(k==='fangLodge'||k==='fangRelease'){
 const d=Math.hypot(p.x-b[0],p.y-b[1],p.z-b[2]);
 sample(k==='fangLodge'?'bolt':'return',.55/(1+.2*d),k==='fangLodge'?.72:.85);
 }else if(k==='fangLand'&&mine){sample('bolt',.35,.96);say('FANG FOOTHOLD   /   HUNTJUMP READY',.85)}
 else if(k==='wallKick'){
 sample('return',.42*vol,.71);sample('bolt',.31*vol,.62);
 if(mine){fx(0,.27,.25,1400);fx(150,.14,.18)}
 }
 else if(k==='brake'&&mine){fx(0,.19,.15,600);fx(150,.12,.17)}
 else if(k==='impact'&&mine){damage=.64;fx(0,.56,.27,380);fx(73,.29,.26)}
 else if(k==='cut'){
 if(!mine||!online)bladeSound(p,w.players[a],b,vol)
 }
 else if(k==='deflect'){
 const level=mine?.58:vol*.49;
 sample('ping',level*.66,1.22);
 railTone(1520,1350,.095*level,.175,0)
 }
 else if(k==='rail'){railBoom(e,p)
 }else if(k==='tube'){
 if(mine){pitch=clamp(pitch+(e[4]?.086:.034),-1.52,1.52);kick=e[4]?2.1:1}
 if(e[4]){
 sample('shot',1.09*vol,.52);railTone(135,29,.72*vol,.95,0);
 sample('return',.76*vol,.43,0,.19)
 }
 if(b!==7){fx(b===5?105:158,.3*vol,.38);sample('bolt',.52*vol,.54);fx(0,.35*vol,.48,1350)}
 }else if(k==='attach'){
 const gain=1/(1+Math.hypot(p.x-b,p.y-n,p.z-e[4])*.17);
 sample('bolt',.42*gain,.92);
 if(mine)say('CHARGE SET   /   ARMING',.74)
 }else if(k==='emptyLauncher'&&mine)say('NEED '+b+' ROUNDS   /   RETURN TO BASE')
 else if(k==='blast'){
 let gain=1/(1+Math.hypot(p.x-a,p.y-b,p.z-n)*.084);
 fx(81,.62*gain,.73);fx(0,.69*gain,.9,1700);sample('shot',gain,.45);
 if(e[6]){
 heavyBoom(p,a,b,n,e[6]);
 if(opts.motion)kick=Math.max(kick,1.44*gain*e[6])
 }
 if(e[5]===id)say(e[7]>=0?'WARHEAD IGNITED':'INTERCEPTED',.85)
 }else if(k==='shot'){
 if(mine&&!e.predicted)recoil(p,e[7]);
 passingShot(e,p)
 }else if(k==='bang'&&head==='spear'){
 cutWhistle(e[5]);
 const x=a-p.x,z=n-p.z,d=Math.hypot(x,b-p.y-1,z),side=(x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(1.5,Math.hypot(x,z));
 let level=w.control===id?.53:1.06/(1+d*.087);
 sample('strike',level,.91,side);sample('strike',level*.21,.78,-side,.155,3500);
 if(e[6]&&d<12&&w.control!==id&&!p.dead&&!paused&&!ending){
 sample('twang',.28*(1-d/12)**1.5,1,side,.075,3200)
 }
 }else if(k==='hook'){
 if(mine||b===id){say(mine?'HOOKED   /   HOLD FIRE TO REEL':'TETHERED   /   CUT THE CABLE WITH 2 OR A RAILGUN',1.45)}
 }else if(k==='sever'){
 const d=Math.hypot(p.x-head[0],p.y-head[1],p.z-head[2]);
 if(mine||b===id)say(n==='rail'?'TETHER SEVERED   /   RAILGUN':'TETHER SEVERED   /   BLADE',1.25);
 if(mine||b===id||d<14)sample('twang',(mine||b===id)?.39:.35/(1+d*.26),1.72)
 }else if(k==='sentryShot'){
 let d=Math.hypot(p.x-b[0],p.y-b[1],p.z-b[2]);sample('shot',.32/(1+d*.21),1.53)
 }else if(k==='sentry'&&mine){say('SENTRY ARMED',1.1);sample('bolt',.62,.66)
 }else if(k==='sentryDenied'&&mine)say('SENTRY NEEDS 45 ROUNDS AND CLEAR GROUND   /   LIMIT ONE',1.8)
 else if(k==='bang'){fx(0,.68*vol,.79,1100);fx(87,.7*vol,.62)}
 else if(k==='hit'){
 if(b===id){damage=1;fx(0,.46,.32,590);fx(90,.32,.38)}
 if(mine&&w.players[b].team!==p.team){hit=1;aimHead=head;fx(head?1450:1010,.11,.09)}
 }else if(k==='kill'){
 quench(p,e[4]);
 if(b===id)heavyHeld=false;
 if(b===id)killer=a===id?'THE SHAFT':'ELIMINATED BY   /   '+w.players[a].name;
 feed.unshift({text:(a===b?'THE SHAFT':w.players[a].name)+'   ×   '+w.players[b].name,until:performance.now()+3900,team:w.players[a].team});feed.length=Math.min(4,feed.length);
 if(mine&&b!==id){
 if(w.players[b].team===p.team)say('TEAM KILL   /   '+w.players[b].name,1.8);
 else if(w.verdict?.winner===id&&w.verdict.loser===b&&!w.verdict.result){frag=1;noticeEnd=0}
 else{frag=1;say('ELIMINATED   /   '+w.players[b].name+(e[5]?'    +'+e[5]+' AMMO':''),1.4)}
 }
 }else if(k==='cost'&&mine){
 if(performance.now()>spearNoticeUntil)say('STONE LANDED   /   −10',1.25)
 }else if(k==='dissolve'){
 let label=(a?'EMBER':'TIDE')+'   +'+n+(b.length===100?'   /   LAYER CLEARED':'   /   LAYERS CLEARED');
 lastLayer={label,t:w.t};say(label,2.1);feed.unshift({text:label,team:a,until:performance.now()+3600});fx(125,.24,.63)
 }else if(k==='earned'&&mine){spearNoticeUntil=performance.now()+1800;say('CRUSH   /   +1 SPEAR   /   '+b+' READY',1.8);fx(360,.16,.22)}
 else if(k==='cast'&&mine){fx(0,.27,.39,2100);fx(124,.22,.19)}
 else if(k==='build'){stoneImpact(p,b,n,mine);if(mine&&performance.now()>spearNoticeUntil)say('ROOMS LOCKED',.7)}
 else if(k==='in'){
 if(mine){pointerAim=null;fire=heavyHeld=ads=false;stroke=release=null;delete keys.Space;delete edge.launch}
 say(mine?'YOU HOLD THE SHAFT':w.players[a].team===p.team?'DEFEND DROPIN   /   '+w.players[a].name:w.players[a].name+' TOOK DROPIN')
 }
 else if(mine){
 if(k==='out'){
 delete keys.Space;delete edge.launch;fire=heavyHeld=ads=false;pointerAim=null;
 yaw=w.exitYaw;pitch=w.lowest?0:.24;
 if(!w.lowest){say('DROPOUT   /   HOLD W TO REACH THE GALLERY',2);return}
 }
 if(k==='loot')say(['HEALTH RESTORED','SHIELD   /   6 S','HASTE   /   12 S'][b]);
 if(k==='skill')say(skills[b]);
 if(k==='load'){sample('bolt',.51,.72);sample('return',.5,.8,0,1.19);fx(0,.12,.3,1800)}
 let msg={ammo:'AMMO REPLENISHED',mine:'MINE ARMED',deny:'NEED AMMO AND CLEAR, STABLE GROUND',dropFull:'3 DROPS IN PROGRESS   /   PREPARE THE NEXT STONE',invalid:'ABOVE HEIGHT LIMIT OR RESERVED CELL',out:'RETURNED TO DROPOUT',crush:'CRUSHED BY A FALLING ROOM',impale:k!=='impale'||!w.players[b]?'CLAIMED BY THE WATCHER':'SPEARED BY '+w.players[b].name};
 if(msg[k])say(msg[k]);
 if(['ammo','skill','loot','mine'].includes(k))fx(490,.11,.24)
 }}


let lesson=null;
const lessons=[
 ['Move','Walk two metres with WASD. Look around with the mouse.'],
 ['Jump','Tap Space for an ordinary jump.'],
 ['Fire','Aim at the orange android. Left click to hit it. R reloads.'],
 ['Fang','Press 2. Tap left click to stab.'],
 ['Sweep','Hold left click until the meter fills. Release for one 360° swing. Allies can be hit too.'],
 ['Huntjump','Aim up at the open hatch. Hold Space until full, then release.'],
 ['Wall run','Hold Shift and Space. Release Space at full charge. Tap it on the wall.'],
 ['DropIn','Walk forward and jump onto the orange flag. E also takes it.'],
 ['Build','WASD moves. Q/E turn. R/Z tip. Space drops. First contact stops the whole stone.'],
 ['Scoring','A stone costs 10 unless it clears a 10 × 10 layer for 2,000. X returns you to battle.'],
 ['Ready','F8 saves a screenshot. Press Enter to return to the main menu.']
];
$('tutorial').onclick=()=>{
 audio();lesson={step:0};start();if(!w)return;
 rect(0,0,innerWidth,innerHeight,'black');
 try{
  const film=arena.memory();
  memory={film,time:0,last:null,track:null};
  if(opts.sound&&mix){
   samples.memory??=pcmBuffer(CaptureAudio,16000);
   memory.track=CaptureSound(ac,mix,samples)
  }
 }catch(err){console.warn('Opening memory skipped',err);finishMemory()}
};
function finishMemory(play=true){
 memory?.track?.stop();memory?.film.dispose();memory=null;
 g.clearRect(0,0,innerWidth,innerHeight);
 if(play){acc=0;stage(0)}
}
function memoryFrame(now){
 const m=memory;
 if(document.hidden)return;
 if(m.last===null){m.last=now;m.track?.play(m.time)}
 m.time+=Math.max(0,now-m.last)/1000;m.last=now;
 if(m.time>=15){finishMemory();return}
 const t=m.time,X=innerWidth,Y=innerHeight;
 g.clearRect(0,0,X,Y);
 if(t<1.8||t>=14.76){
  rect(0,0,X,Y,'black');
  // Upload the clearing and compile its first view behind the blackout.
  if(t>.42&&t<1.8&&!m.warm){m.warm=true;m.film.frame(1.8)}
 }
 else{
  m.film.frame(t);
  const lens=g.createRadialGradient(X*.5,Y*.49,Y*.22,X*.5,Y*.49,Math.hypot(X,Y)*.58);
  lens.addColorStop(0,'#00000000');lens.addColorStop(.67,'#02051630');lens.addColorStop(1,'#000008de');
  rect(0,0,X,Y,lens);
  if(t<3.36)rect(0,0,X,Y,'rgba(0,0,0,'+clamp((3.36-t)/1.56,0,1)+')');
  if(t>13.33)rect(0,0,X,Y,'rgba(213,255,255,'+clamp((t-13.33)/1.19,0,1)+')');
  if(t>3.36&&t<12)text('N    SKIP MEMORY',X-32,Y-30,13,'#c9dbdfac','right')
 }
 if(shotPending){shotPending=false;saveFrame()}
}
function stage(n){
 clear();emptyFilm();noticeEnd=0;
 let [p,q]=w.players;
 if(w.control>=0)w.exit();
 w.cursor=null;w.drops=[];w.tower=null;w.rebuild([]);w.items=[];w.rounds=[];w.spears=[];w.mines=[];w.hooks=[];w.sentries=[];w.bombs=[];w.wards=[];w.fangs=[];w.events=[];
 w.baseY=0;w.baseSpeed=0;w.updateLifts();
 for(let a of w.players){w.spawn(a);a.bot=false;a.shield=0;a.role=0}
 lesson={step:n,time:w.t,done:0};
 blade=p.blade=n===3||n===4;spiral=false;launcher=0;
 yaw=0;pitch=0;
 Object.assign(p,{z:n===2?44:51,x:0,lift:n===2?-1:0});
 Object.assign(q,{x:0,z:n===2?40.65:48.6,y:0,form:1,lift:n===2?-1:0,dead:n>=2&&n<=4?0:10000});
 if(n===5){
 w.room(.5,.5,0,0,0,3);Object.assign(p,{x:4,y:.375,z:6.25,lift:-1});pitch=1.2
 }
 if(n===6){
 // A shallow, pre-aimed run over lava with a wide green catch platform.
 for(let j of [1.5,2.5])w.room(-.5,j,1,0,0,3);
 for(let j of [.5,-.5,-1.5,-2.5,-3.5])w.room(.5,j,2,1,0,1);
 for(let j of [-1.5,-2.5,-3.5])for(let i of [-1.5,-.5])w.room(i,j,1,0,0,4);
 Object.assign(p,{x:-1.85,y:16,z:13,lift:-1});yaw=.22;pitch=.055
 }
 if(n===7){
 const x=Math.min(-41.4,w.entry.x-5.8);
 Object.assign(p,{x,y:0,z:w.entry.z,lift:-1});yaw=Math.PI/2
 }
 if(n>7){
 w.piece=0;w.enter(p);
 if(n>=9){w.room(1.5,2.5,0,0,0,1);w.room(2.5,2.5,0,0,0,1);w.room(1.5,3.5,0,0,0,1)}
 if(n===10)w.exit()
 }
 p.yaw=yaw;p.pitch=pitch;w.events=[]
}
function teach(){
 let [p,q]=w.players,n=lesson.step;
 w.time=600;w.over=false;p.still=q.still=0;
 if(n===8||n===9)w.end=w.t+25;
 if(n===10){p.shield=10;return}
 if(lesson.done){
 if(w.t>=lesson.done){
 if(n===7||n===8){lesson={step:n+1,time:w.t,done:0};noticeEnd=0}
 else stage(n+1)
 }
 return
 }
 if(p.dead||n===5&&p.y<0||n===8&&w.control!==id||n===6&&(p.y<13||p.ground&&p.z<8)){stage(n);return}
 let ok=[Math.hypot(p.x,p.z-51)>2,p.vy>3,q.hp<100,p.strike&&p.cut===1,p.strike&&p.cut===2,p.y>8.38,w.events.some(e=>e[0]==='wallKick'),w.control===id,w.cells.length>0,w.control!==id][n];
 if(ok){lesson.done=w.t+(n===6?1.12:.58);fx(550,.1,.15)}
}
function teachHud(){
 const [name,tip]=lessons[lesson.step],X=innerWidth,y=innerHeight*.155;
 const instruction=lesson.step!==6?tip:lesson.done?'Kick complete. You can also release Shift to drop.':w.players[id].wall?'Tap Space to kick to the green roof.':tip;
 const width=Math.min(610,X-36);
 rect((X-width)/2,y-48,width,22,'#1b1110df');
 text('CRADLE    /    FORCED HALLUCINATION    /    YOU ARE STILL IN THE POD',X/2,y-37,Math.min(13,width/34),'#ffbc89');
 rect((X-width)/2,y-26,width,85,'#071219f2');
 const color=lesson.done?'#56ffcd':orange;
 rect((X-width)/2,y-26,3,85,color);
 text((lesson.step+1)+' / '+lessons.length+'    '+(lesson.done?'COMPLETE':name),X/2,y-6,17,color);
 g.font='16px ops';
 text(instruction,X/2,y+18,16*Math.min(1,(width-32)/g.measureText(instruction.toUpperCase()).width),white);
 text('B   RESTART STEP      N   SKIP      P   MENU',X/2,y+42,13,'#abc0c8')
}
let cradleGlance=false,glancePhase=0;
let acc=0,roomName='',startTime=0;
function start(count,room){
 choir?.stop();
 online=!!count;if(!online)id=0;
 roomName=room||'';
 const seats=lesson?2:count||opts.count;
 let ready;
 try{
  ready=theatre.take(seats,opts.skill);
  w=ready?.world||new Sim.World(seats,opts.skill);
  arena=ready?.arena||Arena(view,w,opts)
 }catch(e){
 console.error(e);menu();modal('Graphics unavailable','<p>Turmalin needs WebGL and hardware acceleration. Open the game in a desktop browser with WebGL enabled.</p>');return
 }
 w.remote=online;w.noVerdicts=!!lesson;preview=null;watchId=-1;
 Net.setup(w.players[id],opts);
 launcher=0;spiral=blade=false;predictions.clear();seq=0;pending=[];outbox=[];frames=[];lastSnap=0;acc=0;feed=[];lastLayer=null;damage=hit=kick=frag=0;startTime=performance.now();
 // A single waking glance in solo play. Use the actual aim direction so
 // the weapon and reticle agree. Any mouse input hands over immediately.
 cradleGlance=opts.motion&&!online&&!lesson;glancePhase=0;
 yaw=w.players[id].yaw;pitch=cradleGlance?.94:-.05;
 home.hidden=true;panel.close();ending=false;paused=false;clear();capture();
 pods?.begin();herald?.begin();
 if(!online)singIntro();
 say((w.players[id].team?'EMBER':'TIDE')+'    /    FIRST TO '+w.goal,3.8)
}
function musicEnabled(){return opts.sound&&opts.music&&!lesson&&!document.hidden}
function menuMusic(){
 if(w||typeof ChoirBank==='undefined'||!ChoirBank.menu)return;
 if(!musicEnabled()){choir?.stop();return}
 if(ac?.state!=='running')audio();
 choir?.play('menu',0,1)
}
// A browser may leave the initial audio context suspended until a real
// gesture. Resume that same context before the clicked button runs.
function unlockMenu(){
 if(!w&&ac?.state!=='running')menuMusic()
}
for(const event of ['pointerdown','pointerup','keydown'])document.addEventListener(event,unlockMenu,true);
function singIntro(){
 if(paused||watching()||!musicEnabled())choir?.stop();
 else choir?.play('intro',w.t,shaftGain(w,id),herald?.active()||pods?.pleading)
}
function announce(events,initial=false){
 herald?.update(w,events,opts.sound&&opts.commentary&&!lesson&&!paused&&!ending&&!document.hidden,initial)
}
function receive(ack,s){
 let prev=w.players[id],time=performance.now(),p=s.players[id],reset=!!prev.dead!==!!p.dead||s.control!==w.control;
 if(s.cells)w.syncRooms(s.cells);
 if(s.roster)s.roster.forEach(([name,bot],i)=>Object.assign(w.players[i],{name:Net.safeName(name),bot}));
 for(let k of ['verdict','exile','t','time','score','goal','over','topOut','control','cursor','drops','tower','end','items','mines','hooks','sentries','bombs','wards','fangs','rounds','spears','ammo'])w[k]=s[k];
 w.updateLifts(s.baseY,s.returns,s.doors);
 for(let b of w.lifts)b.dy=b.dx=b.dz=0;
 pending=pending.filter(u=>u.seq>ack);
 if(!p.dead&&prev.dead){yaw=p.yaw;pitch=p.pitch}
 const px=prev.x,py=prev.y,pz=prev.z;
 if(lastSnap)classChanged(p,prev.role,prev.nextRole);
 Object.assign(prev,p);
 if(paused)classStatus(prev);
 if(!p.dead&&w.control!==id&&!reset){
 for(let u of pending.slice(-12))w.predict(prev,u);
 // Blend only small corrections. Death, flags and large errors snap.
 if(!prev.ride&&Math.hypot(prev.x-px,prev.y-py,prev.z-pz)<.7){
 if(Math.abs(prev.wallFace)!==1)prev.x+=.6*(px-prev.x);
 if(Math.abs(prev.wallFace)!==2)prev.z+=.6*(pz-prev.z);
 if(!prev.ground)prev.y+=.45*(py-prev.y)
 }}
 if(!lastSnap)for(let q of s.players)if(q.id!==id)Object.assign(w.players[q.id],q);
 announce(s.events,!lastSnap);
 frames.push({time,s});if(frames.length>6)frames.shift();lastSnap=time;
 for(let e of s.events)playEvent(e);
 if(s.stats)s.stats.forEach((v,i)=>Object.assign(w.players[i],{stats:v,kills:s.players[i].kills,deaths:s.players[i].deaths}));
 if(w.over)finish()
}
function interpolate(now){
 if(!frames.length)return;
 let time=now-84;
 while(frames.length>2&&frames[1].time<time)frames.shift();
 let a=frames[0],b=frames[1]||a,f=clamp((time-a.time)/(b.time-a.time||1),0,1);
 for(let q of a.s.players)if(q.id!==id){
 let p=w.players[q.id],end=b.s.players[q.id];Object.assign(p,q);
 if(!end.dead&&!q.dead&&Sim.dist(q,end)<4){
 for(let k of ['x','y','z','pitch','step'])p[k]+=f*(end[k]-q[k]);
 if(q.blade&&end.blade&&q.role!==1){
 if(q.strike&&end.strike>=q.strike&&q.cut===end.cut)p.strike+=f*(end.strike-q.strike);
 if(!q.strike&&!end.strike&&end.draw>=q.draw)p.draw+=f*(end.draw-q.draw)
 }
 p.yaw+=f*Math.atan2(Math.sin(end.yaw-q.yaw),Math.cos(end.yaw-q.yaw))
 }}
}
let shotPending=false,ungrabbed=false;
function saveFrame(){
 const match=w;
 function report(ok){
 if(w!==match)return;
 const message=ok?'PNG DOWNLOAD STARTED':'SCREENSHOT FAILED';
 const button=panel.open&&$('snap');
 if(!button){
 // Keep confirmation outside the canvases so the next PNG stays clean.
 $('shotStatus')?.remove();
 const label=document.createElement('output');
 label.id='shotStatus';label.textContent=message;
 document.body.appendChild(label);setTimeout(()=>label.remove(),1350);
 return
 }
 button.textContent=message;
 setTimeout(()=>{if(button.isConnected)button.textContent='Save screenshot  ·  F8'},1650)
 }
 const image=document.createElement('canvas');
 image.width=Math.max(view.width,hud.width);image.height=Math.max(view.height,hud.height);
 const ctx=image.getContext('2d');
 ctx.drawImage(view,0,0,image.width,image.height);
 ctx.drawImage(hud,0,0,image.width,image.height);
 image.toBlob(blob=>{
 if(!blob){report(false);return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download='Turmalin-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
 document.body.appendChild(a);a.click();a.remove();report(true);
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 },'image/png')
}
function releaseMouse(){
 if(!w||memory||ending||panel.open)return;
 ungrabbed=paused=true;clear();
 if(document.pointerLockElement)document.exitPointerLock()
}
function clear(keepHerald=false){combat?.stop();choir?.stop();if(!keepHerald)herald?.stop();for(let k of whistles.keys())cutWhistle(k);stopHunt();stopStone();stopCradle();guideVoice?.stop();pods?.stop();pointerAim=null;stroke=release=null;keys={};edge={};fire=heavyHeld=ads=drag=tab=false}
function capture(){
 try{let a=view.requestPointerLock();if(a&&a.catch)a.catch(()=>say('DRAG TO LOOK   /   CLICK TO FIRE'))}catch{}
}
function menu(){
 if(memory)finishMemory(false);
 $('finale').hidden=true;outro=null;
 ending=false;paused=false;let socket=net;net=null;if(socket)socket.close();online=false;
 lesson=null;emptyFilm();spares=[];w=null;ungrabbed=shotPending=false;if(arena)arena.dispose();arena=null;clear();panel.close();home.hidden=false;
 if(document.pointerLockElement)document.exitPointerLock();g.clearRect(0,0,innerWidth,innerHeight);
 // Play again goes straight into a match in the same task.
 requestAnimationFrame(menuMusic)
}
function resume(){panel.close();ungrabbed=paused=false;clear();capture()}
function classChanged(p,oldRole,oldNext){
 if(p.role!==oldRole){
 launcher=0;heavyHeld=ads=fire=blade=spiral=false;stroke=release=null;
 say(roles[p.role]+'    /    '+guns[p.role])
 }else if(p.nextRole!==oldNext){
 say(p.nextRole>=0?'NEXT SPAWN    /    '+roles[p.nextRole]:'CLASS CHANGE CANCELLED')
 }
}
function classMenu(exit=resume){
 if(!w||lesson||ending)return;
 ungrabbed=false;paused=true;clear();
 if(document.pointerLockElement)document.exitPointerLock();
 const p=w.players[id];
 const choices=roles.map((name,i)=>button('class'+i,'<span>'+name+'</span><small>'+guns[i]+' · '+skills[i]+'</small>',true)).join('');
 modal('Change class','<p id="classStatus"></p><div id="classList">'+choices+'</div><p class="classHint">Switch immediately on your base deck. Elsewhere, your choice applies at respawn. Pick your current class to cancel.</p>',exit,online?'Loadout  /  Match live':'Loadout  /  L');
 roles.forEach((name,role)=>{
 $('class'+role).onclick=()=>{
 click();opts.role=role;save();
 if(online){
 if(net&&net.readyState===1)net.send(JSON.stringify({type:'class',role}))
 }else{
 const {role:before,nextRole}=p;
 w.switchClass(p,role);classChanged(p,before,nextRole)
 }
 resume()
 }
 });
 classStatus(p)
}
function classStatus(p){
 const status=$('classStatus');
 if(!panel.open||!status)return;
 const label='Current · '+roles[p.role]+'     /     '+(p.nextRole>=0?'Next spawn · '+roles[p.nextRole]:w.canSwitchClass(p)?'Switch now':'On respawn');
 if(status.textContent===label)return;
 status.textContent=label;
 roles.forEach((name,i)=>$('class'+i).classList.toggle('alt',i!==(p.nextRole>=0?p.nextRole:p.role)))
}
function pause(){
 if(!w||ending)return;
 ungrabbed=false;paused=true;clear();
 if(document.pointerLockElement)document.exitPointerLock();
 modal(online?'Match live':'Paused','<p>1 &nbsp; '+guns[w.players[id].role]+' &nbsp; · &nbsp; 2 &nbsp; '+bladeName(w.players[id])+' &nbsp; · &nbsp; 3 &nbsp; Spiral</p>'+button('resume','Resume')+(online&&net&&net.url===sameServer?button('invite','Copy invite link  ·  '+roomName,true):'')+(lesson?'':button('classes','Change class  ·  L',true))+button('snap','Save screenshot  ·  F8',true)+button('read','Field manual',true)+button('tune','Settings',true)+button('leave','Leave match',true),resume);
 if($('invite'))$('invite').onclick=copyInvite;
 if(!lesson)$('classes').onclick=()=>classMenu(pause);
 $('resume').onclick=resume;$('snap').onclick=()=>{shotPending=true};$('read').onclick=()=>manual(pause);$('tune').onclick=()=>settings(pause);$('leave').onclick=menu
}
function report(){
 const columns={
 Combat:['Kills','Duels won','Deaths','Assists','Best streak','Damage','Taken','Aim','Head hits','Healing'],
 Arsenal:['Shots','Hits','Rockets','Grenades','Intercepts','Melee hits','Mines','Spears','Huntjumps','Wall runs','Kicks','Hooks','Sentries','Sentry hits','Bombs','Absorbed'],
 Shaft:['Captures','Control','Stones','Cubes','Crushes','Layers','Costs','Payout','Net']
 };
 const row=(p,tab)=>{
 const s=p.stats;
 if(tab==='Combat')return [p.kills,s.duels,p.deaths,s.assists,s.best,s.damage,s.taken,s.shots?Math.round(s.hits/s.shots*100)+'%':'–',s.heads,s.healed];
 if(tab==='Arsenal')return [s.shots,s.hits,s.rockets,s.grenades,s.intercepts,s.fang,s.mines,s.spears,s.jumps,s.wallRuns,s.wallKicks,s.hooks,s.sentries,s.sentryHits,s.bombs,s.absorbed];
 return [s.caps,Math.round(s.control/60)+'s',s.stones,s.cubes,s.crushes,s.layers,-s.cost,s.paid,p.kills+ArenaVerdict.bonusPoints*s.duels-s.cost+s.paid]
 };
 let out='<div class="summary">';
 for(let team of [0,1]){
 let members=w.players.filter(p=>p.team===team),sum=k=>members.reduce((a,p)=>a+p.stats[k],0);
 out+='<section style="color:'+colors[team]+'">'+(team?'EMBER':'TIDE')+' &nbsp; '+w.score[team]+'<small>'+members.reduce((a,p)=>a+p.kills,0)+' kills &nbsp; +'+sum('duels')*ArenaVerdict.bonusPoints+' duel bonus &nbsp; −'+sum('cost')+' stones &nbsp; +'+sum('paid')+' layers</small></section>'
 }
 out+='</div><div class="reports">'+Object.keys(columns).map(t=>'<button id="r'+t+'">'+t+'</button>').join('')+'</div><div class="results" id="results"></div><small id="footnote"></small>';
 function selectReport(k){
 let html='<table><thead><tr><th>Player</th>'+columns[k].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>';
 for(let team of [0,1])for(let q of w.players.filter(q=>q.team===team).sort((a,b)=>b.kills-a.kills||b.stats.damage-a.stats.damage)){
 html+='<tr class="'+(q.id===id?'mine':'')+'"><td style="color:'+colors[team]+'">'+Net.safeName(q.name)+(q.id===id?' • YOU':q.bot?' • AI':'')+'</td>'+row(q,k).map(x=>'<td>'+x+'</td>').join('')+'</tr>'
 }
 $('results').innerHTML=html+'</tbody></table>';
 for(let t in columns)$('r'+t).classList.toggle('selected',t===k);
 $('footnote').textContent=k==='Shaft'?'Net includes kills and duel bonuses. A clear pays 2,000 per layer and waives the stone fee.':k==='Arsenal'?'Shots and hits count rifles and rail discharges. Each shot counts at most once.':'Assists count damage in the final 8 seconds. Healing counts health restored to allies.'
 }
 return {out,init(){
 for(let k in columns)$('r'+k).onclick=()=>selectReport(k);
 selectReport('Combat')
 }}
}
let outro=null;
function finish(){
 // A layer payout usually ends the round on the very tick of the clear.
 if(ending)return;ending=true;clear(!!lastLayer&&lastLayer.t===w.t);if(document.pointerLockElement)document.exitPointerLock();
 let p=w.players[id],score=w.topOut==null?w.score[p.team]-w.score[1-p.team]:w.topOut===p.team?-1:1;
 panel.close();paused=ungrabbed=false;
 g.clearRect(0,0,innerWidth,innerHeight);
 if(score===0)return showResults(score);
 const cue=score>0?'win':'loss';
 // Use the exact take length, even when the final blow lands in a base.
 const duration=opts.sound&&opts.music&&choir?choir.duration(cue):(score>0?12:16);
 outro={score,cue,elapsed:0,duration,previous:null};
 $('verdictTeam').textContent=(p.team?'Ember':'Tide')+'   /   '+w.score[p.team]+' – '+w.score[1-p.team]+(w.topOut==null?'':'   /   TOP OUT');
 $('verdict').textContent=score>0?'Victory':'Defeat';
 $('finale').style.setProperty('--team',colors[p.team]);
 $('finale').hidden=false
}
function flyout(now,dt){
 if(document.hidden){outro.previous=null;return}
 const {cue,score,previous}=outro;
 if(previous!==null)outro.elapsed+=(now-previous)/1000;
 outro.previous=now;
 if(musicEnabled())choir?.play(cue,outro.elapsed,1,herald?.active());
 const progress=Math.min(1,outro.elapsed/outro.duration);
 arena.finale(score>0,progress,dt);
 if(progress===1)showResults(score)
}
function showResults(score){
 outro=null;$('finale').hidden=true;choir?.stop();
 const p=w.players[id],results=report();
 modal(score===0?'Draw':score>0?'Victory':'Defeat',(w.topOut==null?'':'<p>'+(w.topOut?'EMBER':'TIDE')+' BLOCKED THE SPAWN &nbsp; / &nbsp; TOP OUT</p>')+results.out+(lastLayer&&w.t-lastLayer.t<1?'<p>'+lastLayer.label+'</p>':'')+'<p>'+p.kills+' eliminations · '+p.deaths+' deaths</p>'+(!online?button('again','Play again'):'')+button('leave','Main menu',true),menu,'Rite complete');
 results.init();$('leave').onclick=menu;if($('again'))$('again').onclick=()=>{menu();start()}
}
$('skip').onclick=()=>{if(outro)showResults(outro.score)};
document.addEventListener('pointerlockchange',()=>{let was=locked;locked=document.pointerLockElement===view;if(was&&!locked&&w&&!paused&&!ending)releaseMouse()});
window.addEventListener('blur',()=>{if(!w)return;clear();if(!bench&&!paused&&!ending)releaseMouse()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(memory){memory.track?.stop();memory.last=null}stopCradle();guideVoice?.stop();pods?.stop();combat?.stop();herald?.stop();choir?.stop();if(outro)outro.previous=null}else menuMusic()});
view.oncontextmenu=e=>e.preventDefault();
window.addEventListener('wheel',e=>{
 if(w&&!paused&&!ending&&w.control===id){e.preventDefault();arena.zoomBoard(e.deltaY*(e.deltaMode===1?16:1))}
},{passive:false});
let pointerX=0,pointerY=0;
view.onmousedown=e=>{if(bench||memory)return;if(ungrabbed&&w&&!ending){resume();return}if(!w||paused||ending)return;pointerX=e.clientX;pointerY=e.clientY;audio();
 if(watching()){
  if(!locked){capture();drag=true}
  if(e.button===0)watchTarget(true);
  return
 }
 if(id===w.control){
 if(!locked)pointerAim={x:e.clientX,y:e.clientY};
 if(e.button===0&&w.players[id].spearCount){
 let aim=spearAim(w.players[id]);
 if(aim.target)edge.spear=aim.target
 }
 return
 }
 if(!locked){capture();drag=true}if(e.button===0&&blade&&w.control!==id&&!w.players[id].dead&&(w.players[id].role===2||w.fangs.some(f=>f.owner===id))){
 release={cut:1}
 }else if(e.button===0&&blade&&w.control!==id&&!w.players[id].dead){
 stroke={x:0,y:0,side:0,lance:w.players[id].role===1}
 }else if(e.button===0)fire=true;
 if(e.button===2){
 if(!blade&&!spiral&&launcher===5)edge.heavy=heavyHeld=!w.players[id].dead;
 else if(!blade&&!spiral&&launcher===6)edge.sticky=true;
 else ads=true
 }};
window.addEventListener('mouseup',e=>{drag=!!e.buttons;if(e.button===0){
 fire=false;if(stroke){
 release={cut:stroke.side?2:1,sxCut:stroke.side,syCut:0};stroke=null
 }}if(e.button===2)heavyHeld=ads=false});
document.addEventListener('mousemove',e=>{
 if(!w||memory||paused||ending)return;
 if(id===w.control){
 let aim=keeperAim();
 castLook((e.movementX||0)*.0021,(e.movementY||0)*.0021);
 aim.x=clamp(locked?aim.x+(e.movementX||0):e.clientX,0,innerWidth);
 aim.y=clamp(locked?aim.y+(e.movementY||0):e.clientY,0,innerHeight);
 return
 }
 if(!locked&&!drag)return;
 let dx=Number.isFinite(e.movementX)?e.movementX:e.clientX-pointerX;
 let dy=Number.isFinite(e.movementY)?e.movementY:e.clientY-pointerY;
 pointerX=e.clientX;pointerY=e.clientY;
 if(dx||dy)cradleGlance=false;
 if(stroke&&stroke.lance&&!ads){
 stroke.x+=dx;stroke.y+=dy;
 if(!stroke.side&&Math.hypot(stroke.x,stroke.y)>=9)stroke.side=Math.sign(Math.abs(stroke.x)>Math.abs(stroke.y)?stroke.x:stroke.y);
 return
 }
 let scale=.0021*opts.sens*(blade?1:ads?(Sim.gunType(w.players[id])===4?.31:.64):1);
 castLook(dx*.0021*opts.sens,dy*.0021*opts.sens);
 yaw=(yaw+dx*scale)%(2*Math.PI);pitch=clamp(pitch-dy*scale,-1.52,1.52)
});
window.addEventListener('keydown',e=>{
 if(outro&&e.code==='Escape'){
  e.preventDefault();if(!e.repeat)showResults(outro.score);return
 }
 if(!w||ending)return;
 let k=e.code;
 if(bench){if(k==='Escape'){e.preventDefault();endTest(true)}return}
 if(k==='F8'){e.preventDefault();if(!e.repeat)shotPending=true;return}
 if(memory){
  e.preventDefault();
  if(!e.repeat){
   if(['KeyN','Space','Enter','Escape'].includes(k))finishMemory();
   else if(k==='KeyP')menu()
  }
  return
 }
 if(k==='Escape'&&!panel.open){
 e.preventDefault();if(!e.repeat){if(ungrabbed)resume();else releaseMouse()}return
 }
 if(k==='KeyP'&&!e.repeat){
 e.preventDefault();if(paused&&panel.open)resume();else pause();return
 }
 if(k==='KeyL'&&!e.repeat&&!lesson&&(!panel.open||$('classes')||$('classList'))){
 e.preventDefault();if(panel.open&&$('classList'))back();else classMenu(panel.open?pause:resume);return
 }
 if(paused||panel.open)return;
 if(lesson&&!e.repeat){
 if(k==='KeyB'){stage(lesson.step);return}
 if(k==='KeyN'||k==='Enter'&&lesson.step===lessons.length-1){if(lesson.step===lessons.length-1)menu();else stage(lesson.step+1);return}
 }
 if(k==='Space'&&!e.repeat&&opts.sound)audio();
 if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
 if(!e.repeat&&['Digit1','Digit2','Digit3','Digit4','Digit5','KeyV'].includes(k)&&w.control!==id){
 if(k==='Digit4'||k==='Digit5'){
 if(w.players[id].role===1){
 if(k==='Digit5'){edge.sentry=true;return}
 launcher=7
 }else if(w.players[id].role===0)launcher=k==='Digit4'?5:6;
 else{say('WARRIOR OR TRAPPER EQUIPMENT',1);return}
 spiral=false
 }
 if(k==='Digit1'||k==='Digit3'){launcher=0;spiral=k==='Digit3'}
 blade=k==='KeyV'?!blade:k==='Digit2';delete edge.heavy;stroke=release=null;fire=heavyHeld=ads=false;
 say(blade?(w.players[id].role===2?'REFLUX   /   HOLD RMB TO CATCH   •   LMB TO RETURN':w.players[id].role===1?'LANCE   /   HOLD TO THRUST   •   DRAG TO SWEEP':'FANG   /   TAP TO STAB   •   HOLD FOR 360°   •   RMB TO BLOCK'):launcher?launcher===7?'HARPOON   /   HOLD TO REEL   •   BLADE OR RAIL CUTS':launcher===5?'4   /   ROCKET   •   HOLD RMB   /   RELEASE TO FIRE':'5   /   GRENADE   •   RMB FOR STICKY':spiral?'SPIRAL   /   HOLD FIRE TO ACCELERATE':['VESPER','THORN','BLOOM',`RAILGUN   /   HOLD FIRE FOR ${Sim.railSeconds} S`][w.players[id].role],1.65)
 }
 if(k==='Tab')tab=true;
 if(!e.repeat)edge[k]=1;keys[k]=1
});
window.addEventListener('keyup',e=>{
 if(e.code==='Space'&&keys.Space&&w&&!paused&&!ending&&w.control!==id)edge.launch=1;
 if(e.code==='Digit6'&&keys.Digit6&&!paused)edge.arm=1;
 delete keys[e.code];if(e.code==='Tab')tab=false});
// Collect voluntary camera motion before recoil, camera shake, killcam and
// spectator tracking. Only compact deltas from an active poll leave the client.
let preview=null,watchId=-1;
function ballot(){
 const v=w.verdict;
 if(!ArenaVerdict.open(v,w.t))return null;
 if(!preview||preview.id!==v.id)preview={id:v.id,motion:new ArenaVerdict.Motion(),x:0,y:0};
 return preview
}
function castLook(dx,dy){
 if(!w.verdict||paused||document.hidden)return;
 const b=ballot();
 if(b){b.x+=dx;b.y+=dy}
}
function takeLook(){
 const b=ballot();
 if(!b||(!b.x&&!b.y))return;
 const k=.32/Math.max(.32,Math.abs(b.x),Math.abs(b.y));
 const x=clamp(b.x*k,-.32,.32),y=clamp(b.y*k,-.32,.32);
 b.x=b.y=0;b.motion.add(x,y);
 return [b.id,x,y]
}
function watching(){
 return w.exile?.id===id
}
function watchTarget(next=false){
 const me=w.players[id],n=w.players.length;
 if(w.verdict?.result<0&&w.t-w.verdict.rite.start<ArenaVerdict.showSeconds)return me;
 if(watchId<0)watchId=id;
 for(let i=0;i<n;i++){
  const q=w.players[(watchId+i+(next?1:0))%n];
  if(q!==me&&q.team===me.team&&!q.dead&&q.id!==w.control){watchId=q.id;return q}
 }
 // No living ally at present. The only other vantage is a fixed home camera.
 const b=w.lifts[me.team];
 return {...me,x:b.x,y:b.y+1,z:b.z,yaw:me.team?Math.PI:0,pitch:-.16,
  vx:0,vy:0,vz:0,dead:0,crouch:false,wall:0,blade:false,strike:0,observer:true}
}
function watchView(dt){
 const X=innerWidth,Y=innerHeight,q=watchTarget();
 combat?.update(w,q,opts.sound&&!paused&&!document.hidden);
 arena.frame(q,dt,{x:0,z:0});
 g.clearRect(0,0,X,Y);
 if(q===w.players[id])return;
 const until=w.exile?.until;
 rect(0,Y-66,X,66,'rgba(3,10,14,.86)');
 rect(0,Y-66,X*(until?clamp((until-w.t)/ArenaVerdict.penalty,0,1):1),2,until?'#ff5445':orange);
 text(until?'SPECTATING   /   '+Math.ceil(until-w.t)+' S':'AWAITING VERDICT',24,Y-33,19,white,'left');
 text(q.observer?'HOME BASE':q.name,X/2,Y-33,21,colors[q.team]);
 if(X>680)text('CLICK   /   NEXT ALLY',X-24,Y-33,16,white,'right');
 if(tab)board(X,Y)
}
function verdictHud(){
 const v=w.verdict;
 if(!v)return;
 const X=innerWidth,Y=innerHeight,choice=v.result||ballot()?.motion.choice||0;
 const green='#64f8b1',red='#ff665a',ink=choice>0?green:choice<0?red:'#ebc58b';
 // Only the defeated player needs a personal result. Other fighters
 // see the winning gesture briefly, then the rim fades with the hologram.
 if(v.result&&v.loser===id){
  const result=v.result>0?'YOU LIVE':'YOU DIED   /   SPECTATE 60 S';
  text(result+'     ·     '+v.life+' LIFE    /    '+v.death+' DEATH',X/2,80,16,ink)
 }
 const alpha=v.result?clamp((ArenaVerdict.showSeconds-(w.t-v.rite.start))/.95,0,1):1;
 if(!alpha)return;
 g.save();g.globalAlpha=alpha;
 if(choice){
  const reach=Math.min(62,Y*.08);
  for(const [x,y,a,b] of [[0,0,reach,0],[X,0,X-reach,0],[0,0,0,reach],[0,Y,0,Y-reach]]){
   const fade=g.createLinearGradient(x,y,a,b);
   fade.addColorStop(0,ink+'4d');fade.addColorStop(.33,ink+'19');fade.addColorStop(1,ink+'00');
   rect(Math.min(x,a),Math.min(y,b),x===a?X:reach,y===b?Y:reach,fade)
  }
 }
 // Flank the home label below the score. No panel or interaction target.
 g.translate(X/2,58);g.lineCap='round';g.lineJoin='round';
 g.shadowColor='#03070c';g.shadowBlur=3;
 for(const dir of [1,-1]){
  if(v.result&&v.result!==dir)continue;
  const selected=choice===dir;
  g.save();g.translate(-dir*70,0);if(dir<0)g.rotate(Math.PI/2);
  g.globalAlpha*=selected?1:choice?.38:.77;
  g.strokeStyle=dir>0?green:red;g.lineWidth=selected?2:1.55;
  g.beginPath();g.moveTo(-8,0);g.lineTo(8,0);
  for(const a of [-1,1]){g.moveTo(4*a,-3.6);g.lineTo(8*a,0);g.lineTo(4*a,3.6)}
  g.stroke();g.restore()
 }
 if(!v.result){
  const remaining=clamp((v.until-w.t)/ArenaVerdict.windowSeconds,0,1);
  rect(-70,12,140,1,'#e7ebf148');
  rect(-70,12,140*remaining,1,ink)
 }
 g.restore()
}
function input(){
 if(w.verdict)castLook(((keys.ArrowRight||0)-(keys.ArrowLeft||0))*.044,((keys.ArrowDown||0)-(keys.ArrowUp||0))*.033);
 const look=w.verdict?takeLook():undefined;
 if(watching()||w.verdict?.loser===id&&!w.verdict.result){
  edge={};stroke=release=null;fire=heavyHeld=ads=false;
  return {yaw,pitch,seq:++seq,x:0,z:0,look}
 }
 if(cradleGlance){
  if(fire||heavyHeld||edge.heavy||ads||stroke||keys.ArrowUp||keys.ArrowDown||!opts.motion)cradleGlance=false;
  else{
   const moving=keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.Space;
   if(moving||glancePhase>0||w.t>.38)glancePhase=Math.min(1,glancePhase+Sim.dt/(moving?.22:1.21));
   pitch=.94-.99*glancePhase*glancePhase*(3-2*glancePhase);
   if(glancePhase===1)cradleGlance=false
  }
 }
 if(!paused&&w.control!==id){yaw+=((keys.ArrowRight||0)-(keys.ArrowLeft||0))*.044;pitch=clamp(pitch+((keys.ArrowUp||0)-(keys.ArrowDown||0))*.033,-1.52,1.52)}
 let a=edge,attack=release;edge={};release=null;
 return {yaw,pitch,look,blade,spiral,launcher,heavy:heavyHeld||!!a.heavy,sticky:!!a.sticky,mirror:!!a.Digit7,rig:!!a.Digit6,prime:!!keys.Digit6,arm:!!a.arm,sentry:!!a.sentry,spear:a.spear,draw:!!stroke,...attack,seq:++seq,x:(keys.KeyD||0)-(keys.KeyA||0),z:(keys.KeyW||0)-(keys.KeyS||0),run:!!(keys.ShiftLeft||keys.ShiftRight),wind:!!keys.Space&&w.control!==id,launch:!!a.launch,ads:ads&&!blade,block:ads&&blade,crouch:!!(keys.KeyC||keys.ControlLeft),reload:!!a.KeyR,fire:fire&&!blade,trap:!!a.KeyT,hatch:!!a.KeyG,unseal:!!keys.KeyG,skill:!!a.KeyF,use:!!a.KeyE,
 orbit:(keys.ArrowRight||0)-(keys.ArrowLeft||0),tiltView:(keys.ArrowUp||0)-(keys.ArrowDown||0),
 dx:(a.KeyD||0)-(a.KeyA||0),dz:(a.KeyS||0)-(a.KeyW||0),rot:(a.KeyE||0)-(a.KeyQ||0),tilt:!!a.KeyR,roll:!!a.KeyZ,exit:!!a.KeyX,drop:!!a.Space}
}
function advance(){
 let u=input(),p=w.players[id];
 const draw=p.draw,brace=p.brace;
 if(online){
 if(!net||net.readyState!==1||!lastSnap)return u;
 if(!p.dead&&w.control!==id&&w.predict(p,u)&&Sim.gunType(p)<4){
 predictions.add(seq);arena.discharge();recoil(p,Sim.gunType(p));
 for(let v of predictions)if(v<seq-60)predictions.delete(v)
 }
 if(u.cut&&p.strike===1)bladeSound(p,p,p.cut,1);
 outbox.push(u);pending.push(u);if(pending.length>90)pending.shift();
 if(outbox.length>=2){net.send(JSON.stringify(outbox));outbox=[]}
 }else{
 let dead=p.dead,role=p.role,next=p.nextRole;w.step({[id]:u});if(lesson)teach();
 if(dead&&!p.dead){yaw=p.yaw;pitch=p.pitch;classChanged(p,role,next)}
 announce(w.events);
 for(let e of w.events)playEvent(e);w.events.length=0;if(w.over)finish()
 }
 if(p.blade&&p.role!==1&&p.role!==2&&!p.dead&&w.control!==id){
 if(brace<=0&&p.brace>0)sample('bolt',.29,1.13);
 if(draw<Sim.fangTicks&&p.draw===Sim.fangTicks)sample('return',.35,.49,-.41,0,1800)
 }
 return u
}
function size(){
 let r=Math.min(devicePixelRatio,1.5);
 hud.width=innerWidth*r;hud.height=innerHeight*r;g.setTransform(r,0,0,r,0,0);
 ash.width=innerWidth;ash.height=innerHeight;theatre.resize();if(arena)arena.resize()
}
size();window.addEventListener('resize',size);
const embers=Array.from({length:104},()=>[Math.random(),Math.random(),.4+Math.random()*1.4]);
const mote=document.createElement('canvas');
mote.width=mote.height=48;
const mc=mote.getContext('2d'),coal=mc.createRadialGradient(24,24,0,24,24,24);
for(const [stop,color] of [[0,'#fff5b7'],[.11,'#ffb74c'],[.26,'#ff742786'],[.55,'#ff542523'],[1,'#ff481700']])coal.addColorStop(stop,color);
mc.fillStyle=coal;mc.fillRect(0,0,48,48);
function menuDraw(t){
 let x=innerWidth,y=innerHeight;ag.clearRect(0,0,x,y);
 ag.globalCompositeOperation='lighter';
 for(let [a,b,c] of embers){
 let v=(b+t*.000039*c)%1;
 ag.globalAlpha=Math.sin(Math.PI*v)*(.81+.19*Math.sin(t*.006+b*16));
 ag.drawImage(mote,x*(.24+.73*a)+Math.sin(a+t*.0012)*9-2.7*c,y*(1-v*.69)-4*c,5.4*c,8*c)
 }}
const orange='#ff803b',white='#f6f7f6',colors=['#57e0ff','#ff6547'],dark='rgba(6,12,17,.81)';
function rect(x,y,width,height,c){g.fillStyle=c;g.fillRect(x,y,width,height)}
function text(str,x,y,size=16,c=white,align='center',family='ops'){
 g.font=size+'px '+family;g.fillStyle=c;g.textAlign=align;g.textBaseline='middle';g.shadowColor='#01060b';g.shadowBlur=5;g.fillText(String(str).toUpperCase(),x,y);g.shadowBlur=0
}
function board(X,Y){
 let r=Math.min(800,X*.66),h=Math.min(23,(Y-165)/(w.players.length/2)),top=(Y-h*w.players.length/2)/2;
 rect((X-r)/2,top-59,r,h*w.players.length/2+85,'#071017ef');
 for(let s of [0,1]){
 let x=(X-r)/2+s*r/2+22;
 text(s?'EMBER':'TIDE',x,top-28,22,colors[s],'left');
 text('K     D',x+r/2-48,top-28,15,white,'right');
 let list=w.players.filter(p=>p.team===s).sort((a,b)=>b.kills-a.kills);
 list.forEach((p,i)=>{
 let c=p.id===id?orange:p.dead?'#9099a1':white;
 text(p.name+(p.bot?'   • AI':''),x,top+i*h,Math.min(16,h),c,'left');
 text(p.kills+'      '+p.deaths,x+r/2-48,top+i*h,Math.min(16,h),c,'right')
 })
 }}
// Keep a bearing on the moving home elevator, even through solid rooms.
function homeBeacon(p,X,Y){
 const b=w.lifts[p.team],color=colors[p.team],delta=b.y-p.y;
 const n=Sim.dist(p,b),range=Math.round(Math.hypot(n,delta));
 if(p.lift===p.team||range<5){
 text(p.team?'EMBER   /   HOME':'TIDE   /   HOME',X/2,58,14,color);return
 }
 const s=arena.project(b.x,b.y+2.6,b.z);
 let label='BASE   '+range+' M',bearing=Math.atan2(b.x-p.x,p.z-b.z)-p.yaw;
 const visible=s&&s[0]>82&&s[0]<X-82&&s[1]>114&&s[1]<Y-142;
 let x=visible?s[0]:(Math.sin(bearing)<0?69:X-69);
 let y=visible?s[1]:Y*.46;
 if(visible&&Math.abs(x-X/2)<82&&Math.abs(y-Y/2)<48)y=Y/2-61;
 const dy=Math.round(delta/8);
 if(dy)label+=(dy>0?'   +':'   ')+dy+'F';
 g.save();g.translate(x,y);
 rect(-51,-11,102,22,'#06101bc7');text(label,0,0,14,color);
 if(visible){
 line(-5,15,0,19,1.8,color);line(0,19,5,15,1.8,color)
 }else{
 let d=x<X/2?-1:1;
 line(54*d,-5,59*d,0,1.8,color);line(59*d,0,54*d,5,1.8,color)
 }
 g.restore()
}
function radar(p){
 const size=Math.min(146,innerWidth*.128),x=31+size/2,y=63+size/2,z=size/104;
 rect(30,62,size+2,size+2,'#121a20cc');
 g.save();g.translate(x,y);
 g.scale(z,z);g.lineWidth=.85;g.strokeStyle='#99b8c5a6';g.strokeRect(-42,-42,84,84);
 for(let [i,j,l] of w.cells)if(l===Math.max(0,Math.floor(p.y/8)))rect(i*8-3.85,j*8-3.85,7.7,7.7,'#6885937a');

 for(let q of w.players)if(!q.dead&&q.id!==w.control&&(q.team===p.team||p.scan&&Sim.dist(p,q)<(p.role===3?80:32)))rect(q.x-1,q.z-1,2,2,colors[q.team]);
 for(let [b,color] of [[w.entry,orange],[w.outlet,colors[0]]]){
 g.strokeStyle=color;g.lineWidth=1.5;g.beginPath();g.arc(b.x,b.z,3,0,Math.PI*2);g.stroke()
 }
 g.translate(p.x,clamp(p.z,-55,55));g.rotate(p.yaw);
 g.fillStyle=white;g.beginPath();g.moveTo(0,-6);g.lineTo(3.9,4);g.lineTo(0,2.4);g.lineTo(-3.9,4);g.fill();g.restore();
 text('DECK  '+Math.floor((p.y+.15)/8),30,79+size,14,'#deebf1','left')
}
function blueprint(d){
 if(innerWidth<810)return;
 const x=33,y=innerHeight*.28,width=Math.min(195,innerWidth*.175),color=d.valid?Sim.palette[w.cursor.shape]:'#ff6532';
 rect(x,y,width,322,dark);rect(x,y,width,2,color);
 text('FORMATION',x+16,y+24,18,white,'left');text(w.cursor.staged?'NEXT':Math.floor(w.cursor.base)+' M',x+width-12,y+24,14,color,'right');
 const model=w.cursor.staged?d.pts.map(([i,j,k])=>({x:i*8,z:j*8,y:k*8})):w.cursor.poses;
 let cells=model.map(b=>{
 let i=b.x/8,j=b.z/8,k=b.y/8;return [i-j,(i+j)/2-k*1.35,i+j+k]
 });
 let offset=[0,1].map(n=>(Math.min(...cells.map(p=>p[n]))+Math.max(...cells.map(p=>p[n])))/2);
 function face(x,y,points,c){g.fillStyle=c;g.beginPath();for(let [i,j] of points)g.lineTo(x+i,y+j);g.closePath();g.fill();g.strokeStyle='#0d171bcc';g.lineWidth=1.6;g.stroke()}
 for(let [i,j] of cells.sort((a,b)=>a[2]-b[2])){
 let a=x+width/2+(i-offset[0])*20,b=y+91+(j-offset[1])*20;
 face(a,b,[[0,-10],[20,0],[0,10],[-20,0]],color);
 face(a,b,[[-20,0],[0,10],[0,36],[-20,26]],d.valid?color+'a6':'#a43123');
 face(a,b,[[20,0],[0,10],[0,36],[20,26]],d.valid?color+'5e':'#772115')
 }
 let l=1+Math.max(...d.pts.map(a=>a[2]));
 text(l+' HIGH   /   '+d.pts.length+' ROOMS',x+16,y+173,16,color,'left');
 for(let i=0;i<32;i++)rect(x+15+i*(width-30)/32,y+193,(width-30)/32-1,9,i<d.y?'#7295a1':i<d.y+l?color:'#35424a');
 text('STACK   '+(d.y+l)+'  /  32',x+16,y+223,15,white,'left');
 let count=0;for(let cell of w.cells)if(cell[2]===d.y)count++;
 text('LAYER   '+count+'  /  100',x+16,y+247,15,color,'left');
 text('FAST FALL',x+16,y+278,15,white,'left');
 text(w.drops.length+' / '+Sim.maxDrops,x+width-15,y+278,15,white,'right');
 const lane=(width-26)/Sim.maxDrops;
 for(let i=0;i<Sim.maxDrops;i++){
 const c=w.drops[i],u=x+15+i*lane;
 rect(u,y+295,lane-4,6,c?Sim.palette[c.shape]:'#35424a');
 if(c&&!c.staged)rect(u+(lane-7)*(1-clamp(c.base/248,0,1)),y+292,3,12,white)
 }
}
function line(x,y,a,b,w,c){
 g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke()
}
let pointerAim=null;
function keeperAim(){
 if(!pointerAim){
 const pt=arena.project(0,0,0);
 pointerAim=pt?{x:pt[0],y:pt[1]}:{x:innerWidth/2,y:innerHeight/2}
 }
 return pointerAim
}
function spearAim(p){
 let mouse=keeperAim(),best=9,target=null,markers=[];
 let y=w.spearHeight();
 for(let q of w.players){
 if(q.dead||q.team===p.team||q.shield||Math.abs(q.x)>=Sim.R||Math.abs(q.z)>=Sim.R)continue;
 let top=q.y+(q.crouch?1.12:1.82);
 if(top>=y||w.blockRay({x:q.x,y,z:q.z},{x:0,y:-1,z:0},y-top)<y-top-.02)continue;
 let pos=arena.project(q.x,top,q.z);if(!pos)continue;
 markers.push(pos);
 // A click inside a marker locks the point at this instant. No tracking in flight.
 let d=Math.hypot(pos[0]-mouse.x,pos[1]-mouse.y);
 if(d<best){best=d;target=[q.x,q.z]}
 }
 return {mouse,markers,target:target||arena.spearPoint(mouse.x,mouse.y)}
}
function drawSpears(p,X,Y){
 let count=p.spearCount,ink=count?'#ffcd76':'#b8c5cb';
 let x=X-26,y=Y*.27;
 rect(x-161,y-16,161,53,dark);rect(x-161,y-16,2,53,ink);
 text('SPEARS',x-147,y,16,ink,'left');text(count,x-12,y,21,ink,'right');
 text(count?'LMB   /   THROW':'CRUSH AN ENEMY',x-147,y+21,13,white,'left');
 if(!count)return;
 let {mouse,markers,target}=spearAim(p);
 for(let [mx,my] of markers){
 g.beginPath();g.arc(mx,my,8,0,Math.PI*2);g.strokeStyle='#ff9562';g.lineWidth=1.5;g.stroke()
 }
 if(target){
 let [x,z]=target,sky=w.spearHeight(),hit=sky-w.blockRay({x,y:sky,z},{x:0,y:-1,z:0},sky-Sim.lavaY);
 let end=arena.project(x,hit,z),start=arena.project(x,hit+9,z);
 if(start&&end){
 line(...start,...end,1.3,'#ffcb71bf');
 line(end[0]-4,end[1],end[0],end[1]+4,2,ink);line(end[0]+4,end[1],end[0],end[1]+4,2,ink)
 }
 }
 let c=target?ink:'#88959d';
 g.save();g.translate(mouse.x,mouse.y);
 for(let i=0;i<4;i++){line(6,0,14,0,4,'#101215bf');line(6,0,14,0,2,c);g.rotate(Math.PI*.5)}
 rect(-1,-1,2,2,c);g.restore()
}
function combatHud(p,X,Y,now){
 let L=Math.max(22,X*.036),R=X-L,base=Y-Math.max(32,Y*.055),c=colors[p.team],width=Math.min(X*.2,196);
 let grad=g.createLinearGradient(0,Y-156,0,Y);grad.addColorStop(0,'#0000');grad.addColorStop(1,'#04080ad6');rect(0,Y-156,X,156,grad);
 g.save();g.shadowColor='#03080a';g.shadowBlur=6;
 rect(L,base-23,16,4,c);rect(L+6,base-29,4,16,c);
 text(Math.ceil(p.hp),L+24,base-22,34,white,'left');
 if(X>680)text(roles[p.role]+(lesson?'':'   [L]'),L+width,base-17,15,'#e1e9ee','right');
 if(p.nextRole>=0&&X>680)text('NEXT   /   '+roles[p.nextRole],L,base-53,14,orange,'left');
 function segments(x,y,ratio,col,n,h){
 let d=width/n;
 for(let i=0;i<n;i++){
 let k=clamp(ratio*n-i,0,1);rect(x+i*d,y,d-3,h,'#ffffff3c');if(k)rect(x+i*d,y,(d-3)*k,h,col)
 }}
 segments(L,base,p.hp/100,p.hp<30?'#ff533d':white,5,4);
 let ready=p.jet>=Sim.huntTicks;
 segments(L,base+10,p.jet/Sim.huntTicks,c,1,2);
 for(let i=0;i<2;i++){let y=base+9+4*i;line(L+width+4,y,L+width+9,y-4,1.7,ready?c:white);line(L+width+9,y-4,L+width+14,y,1.7,ready?c:white)}
 let winding=p.charge>Sim.tapTicks;
 if(winding){
 let plan=Sim.launchPlan(p),span=Math.min(306,X*.37),left=(X-span)*.5,top=base-7;
 let col=plan.power>=1?'#fff5b9':c;
 rect(left-11,top-34,span+22,57,'#051017df');
 text(w.guideJump(p,{...plan})?'HATCH LOCK':'HUNTJUMP',left,top-17,15,col,'left');
 text(plan.range.toFixed(1)+' M',left+span,top-17,16,white,'right');
 rect(left,top,span,5,'#ffffff3f');rect(left,top,span*plan.power,5,col);
 for(let i=1;i<4;i++)rect(left+span*i/4-1,top-2,1,9,white);
 if(span>202)text(plan.power>=1?'RELEASE':(p.charge/60).toFixed(2)+' S',X/2,top-17,13,white)
 }
 if(p.wall){
 const y=base-(p.nextRole>=0?81:55);
 text('Wall run',L,y,15,c,'left');
 text('Space  /  Kick',L+width,y,14,white,'right');
 segments(L,y+12,p.wall/Sim.wallLimit(p),c,1,2)
 }else if(!winding&&p.fangFoot>=0)text('Fang foothold   /   Hold Space',L,base-55,15,c,'left');
 else if(!winding&&p.safeFall)text('Safe landing',L,base-55,15,c,'left');
 else if(!winding&&!ready)text('Huntjump   '+Math.ceil((Sim.huntTicks-p.jet)/60)+'s',L,base-55,15,c,'left');
 else if(!winding)text('Hold Space   /   Huntjump',L,base-55,14,c,'left');
 if(p.blade){
 if(p.role===2){
 const load=p.held?'LIVE   '+p.held.life.toFixed(1)+' S':p.pellets+' / 8';
 text(load+(p.held||p.pellets?'    LMB   RETURN':p.brace>0?'    CATCHING':'    RMB   CATCH'),R,base-59,15,p.held?orange:c,'right')
 }else if(w.fangs.some(f=>f.owner===p.id))text('LODGED   /   LMB RECALL',R,base-59,15,orange,'right');
 else if(p.role!==1&&!stroke&&!p.strike)text(p.brace>0?'GUARD':'RMB   BLOCK',R,base-59,15,p.brace>0?c:white,'right');
 text(bladeName(p).toUpperCase(),R,base-20,29,white,'right');
 if(p.role===2)segments(R-width,base,p.held?1:p.pellets/8,p.held?orange:c,8,3);
 else segments(R-width,base,1-p.recovery/(p.cut===2?63:51),orange,1,3)
 }else{
 text(p.mag,R-56,base-21,35,p.mag<7?orange:white,'right');
 text('/  '+p.res,R,base-17,19,'#d7e2e8','right');
 if(X>700)text(p.load?'Reload':p.spiral?'Spiral':p.launcher===7?'Harpoon':p.launcher===5?'Rocket':p.launcher===6?'Grenade':guns[p.role],R-width,base-18,15,white,'left');
 segments(R-width,base,p.load?1-p.load/1.55:p.mag/30,orange,p.load?1:10,3)
 }
 if(p.role===1&&!p.blade&&X>710){
 let line=w.hooks.find(h=>h.owner===p.id),turret=w.sentries.find(m=>m.owner===p.id);
 let title=line&&line.target>=0?'HOOKED   /   '+Math.ceil(line.length)+' M'+(p.launcher===7?'    FIRE  REEL    2  BLADE':'    4  REEL'):'4   HARPOON    /    6   BOMB    /    5   SENTRY '+(turret?Math.ceil(turret.life)+' S':'· 45');
 text(title,R,base-(p.spiral?75:54),14,line?orange:white,'right')
 }
 if(w.hooks.some(h=>h.target===p.id))text(p.role===2?'TETHERED   /   BREAK LINE WITH ALLIED BLADE OR RAIL':p.blade?'TETHERED   /   STRIKE THE CABLE':'TETHERED   /   2  BLADE',X/2,base-94,17,orange);
 if(!p.role&&!p.blade&&p.launcher!==5&&X>710)text(p.launcher?'RMB   STICKY   /   15     •     '+w.mines.filter(m=>m.sticky&&m.owner===p.id).length+'   SET':'4   ROCKET    /    5   GRENADE',R,base-(p.spiral?75:54),14,p.launcher?orange:white,'right');
 if(Sim.gunType(p)===5&&!p.blade){
 const {ticks,ammo}=Sim.warhead,charge=Math.max(0,p.heavy)/ticks,col='#ffae57';
 const label=p.load?'RELOADING':charge?'RELEASE TO FIRE   /   AUTO IN '+((ticks-p.heavy)*Sim.dt).toFixed(1)+' S':
 p.mag+p.res<ammo?'HEAVY   /   NEED '+ammo:p.heavy<0?'RELEASE RMB':'RMB   /   HEAVY   •   '+Math.round(ticks*Sim.dt)+' S   •   '+ammo;
 text(label,R,base-54,15,col,'right');
 if(charge){
 segments(R-width,base+8,charge,col,10,3);
 text('VOLATILE',X/2,Y/2+49,13,col);
 g.beginPath();g.arc(X/2,Y/2,32,-Math.PI/2,charge*2*Math.PI-Math.PI/2);
 g.strokeStyle=col;g.lineWidth=2.5;g.stroke()
 }
 }
 if(Sim.gunType(p)===4&&!p.blade&&!p.load){
 let charge=p.rail/Sim.railTicks,col='#c5ff72';
 text(p.rail?'PIERCE    /    '+((Sim.railTicks-p.rail)*Sim.dt).toFixed(2)+' S':`HOLD FIRE    /    ${Sim.railSeconds} S`,R,base-54,16,col,'right');
 segments(R-width,base+8,charge,col,10,3);
 if(p.rail){
 let x=X/2,y=Y/2,sz=ads?46:32;
 g.beginPath();g.arc(x,y,sz,-Math.PI/2,charge*2*Math.PI-Math.PI/2);g.strokeStyle=col;g.lineWidth=2;g.stroke()
 }
 }
 if(p.spiral&&!p.blade){
 let stats=Sim.spiralStats(p.spin);
 text(Math.round(stats.rpm)+' RPM    /    '+stats.damage+' DMG',R,base-54,16,'#e1a3ff','right');
 segments(R-width,base+8,p.spin/90,'#df8aff',12,3)
 }
 if(X>790)text('1  '+guns[p.role]+'     2  '+bladeName(p)+'     3  Spiral',R,base+22,13,'#e8ebee','right');
 if(X>660&&!winding){
 let cx=X*.5;
 text('F   '+(p.skillCD?Math.ceil(p.skillCD)+'s':skills[p.role]),cx-16,base-4,16,p.skillCD?'#abbac4':white,'right');
 line(cx-4,base+4,cx+4,base-12,1,orange);
 text('T   MINE',cx+16,base-4,16,p.res+p.mag>=(p.role===1?50:60)?white:'#a2abb2','left')
 }
 g.restore();
 if(p.load&&!p.blade)text('RELOADING',X/2,Y/2+54,16);
 const duel=w.verdict?.winner===p.id?w.verdict:null;
 const guard=duel?.rite?.guardUntil-w.t;
 const status=guard>0?'PROTECTED   '+Math.min(ArenaVerdict.protection,guard).toFixed(1)+' S':
  p.shield?'SHIELD':p.guard?'CARAPACE':p.scan?(p.role===3?'ECHO':'SCAN'):
  p.boost?(duel&&!duel.result?'HASTE   /   +'+ArenaVerdict.bonusPoints+' TEAM':'HASTE'):'';
 if(status)text(status,X/2,base-(winding?62:41),15,c);
 if(stroke&&p.blade&&p.role!==2&&!p.strike){
 if(stroke.lance)text(stroke.side?'SWEEP':'THRUST',R,base-56,15,orange,'right');
 else{
 const power=p.draw/Sim.fangTicks,ready=power>=1;
 text(p.recovery?'RECOVERING':ready?'360°   /   RELEASE':'STAB',R,base-59,15,ready?c:white,'right');
 segments(R-width,base-44,power,ready?c:orange,1,3)
 }
 }
}

function display(now,dt){
 let X=innerWidth,Y=innerHeight,cx=X/2,cy=Y/2,p=w.players[id],god=w.control===id,c=colors[p.team];
 g.clearRect(0,0,X,Y);
 let vignette=g.createRadialGradient(cx,cy,Y*.29,cx,cy,Math.max(X,Y)*.61);vignette.addColorStop(0,'#0000');// Keep hit feedback visible without borrowing the opposite ballot colour.
 if(w.verdict){
  vignette.addColorStop(1,damage>.08||p.hp<30?'rgba(181,99,29,'+Math.min(.4,damage*.28+.13)+')':'#04080a97')
 }else vignette.addColorStop(1,damage>.08?'rgba(181,9,3,'+Math.min(.95,damage+.22)+')':p.hp<30?'#780400bd':'#04080a97');
 rect(0,0,X,Y,vignette);
 damage*=Math.exp(-dt*3);hit*=Math.exp(-dt*7);kick*=Math.exp(-dt*12);frag*=Math.exp(-dt*3);
 if(!god){

 function marker(x,y,z,label,color){
 let v=arena.project(x,y,z);if(!v||v[0]<10||v[0]>X-10||v[1]<83||v[1]>Y-105)return;
 text('◇',v[0],v[1],20,color);if(label)text(label,v[0],v[1]-19,14,color)
 }
 const eye={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z};
 for(let q of w.players)if(q.id!==id&&!q.dead&&w.control!==q.id&&Sim.dist(p,q)<70){
 if(q.team===p.team){
 marker(q.x,q.y+(q.crouch?1.44:2.22),q.z,Sim.dist(p,q)<20?q.name:'',colors[q.team]);continue
 }
 // Keep the hostile chevron clear of the head, even across the shaft.
 const point=arena.project(q.x,q.y+(q.crouch?1.28:1.93),q.z);
 if(!point||point[0]<10||point[0]>X-10||point[1]<92||point[1]>Y-96)continue;
 const dx=q.x-eye.x,dy=q.y+(q.crouch?.82:1.44)-eye.y,dz=q.z-eye.z;
 const d=Math.hypot(dx,dy,dz);
 if(!d)continue;
 const scanned=p.scan>0&&Math.hypot(dx,q.y-p.y,dz)<(p.role===3?80:32);
 if(!scanned&&w.blockRay(eye,{x:dx/d,y:dy/d,z:dz/d},d)<d-.2)continue;
 const x=Math.round(point[0]),y=Math.round(point[1])-6;
 g.beginPath();g.moveTo(x-6,y-4);g.lineTo(x,y);g.lineTo(x+6,y-4);
 g.lineWidth=5;g.strokeStyle=dark;g.stroke();
 g.lineWidth=2.5;g.strokeStyle=colors[q.team];g.stroke()
 }
 if(p.scan)for(let m of w.mines)if(m.team!==p.team&&Sim.dist(p,m)<32)marker(m.x,m.y+.36,m.z,'MINE',orange);
 if(!p.dead)homeBeacon(p,X,Y);
 let defend=w.defending(p);
 marker(w.entry.x,w.entry.y+4.7,w.entry.z,defend?'Defend DropIn':'DropIn',defend?c:orange);marker(w.outlet.x,w.outlet.y+4.7,w.outlet.z,'DropOut',colors[0]);
 for(let lift of w.lifts.slice(2,w.flagLift))if((p.y<0||Sim.dist(p,lift)<16)&&Math.abs(p.y-lift.y)<28)marker(lift.x,lift.y+1,lift.z,lift.k==='express'?'Express':'Local',white);
 for(let b of w.returns)if(Math.abs(p.z)>37&&b.z*p.z>0&&p.y<w.baseY-1){
 if(p.lift===b.index)text('RETURNING TO BASE',cx,89,17,colors[b.team]);
 else marker(b.x,b.y+1,b.z,'Return lift',colors[b.team])
 }
 if(p.lift>=2&&p.lift<w.flagLift)text((w.lifts[p.lift].k==='express'?'EXPRESS':'LOCAL')+'   /   '+Math.max(0,Math.round(p.y/8))+' OF 32',cx,89,17,white);
 if(Sim.dist(p,w.entry)<2.6&&Math.abs(p.y-w.entry.y)<2)say(defend?'DEFEND DROPIN':'E   /   TAKE DROPIN',.15);
 if(!p.dead){
 g.save();g.translate(cx,cy);let gap=ads?3:6+kick*7;
 if(hit>.12)g.rotate(Math.PI/4);
 for(let i=0;i<4;i++){rect(gap,-1,hit>.12?11:7,2,hit>.12?(aimHead?orange:'#fff'):white);g.rotate(Math.PI/2)}
 rect(-1,-1,2.4,2.4,orange);g.restore();
 combatHud(p,X,Y,now);
 if(p.role===2){
 const ward=w.wards.find(m=>m.owner===p.id&&!m.mirror);
 const state=p.wardCD>0?Math.ceil(p.wardCD)+' S':ward?(ward.carried?'PLANT':'RECALL')+'  '+ward.hp:'RAISE';
 text('6   AEGIS   '+state+'     /     7   MIRROR'+(w.wards.some(m=>m.owner===p.id&&m.mirror)?' SET':''),cx,Y-114,14,'#a4e8ff');
 if(p.held)text('LIVE   /   '+p.held.life.toFixed(1)+' S    '+(p.blade?'LMB   RETURN':'2   REFLUX'),cx,cy-66,18,orange)
 }
 const hazard=w.bombs.filter(b=>b.owner===id||b.team!==p.team&&Sim.inFire(b,p)).sort((a,b)=>a.end-b.end)[0];
 if(hazard){
 const left=Math.max(0,hazard.end-w.t);
 const status=!hazard.open?'CONTAINED':Sim.inFire(hazard,p)?'LEAVE FIRE PATH':hazard.open+(hazard.open===1?' VENT':' VENTS');
 const reach=hazard.owner===id&&hazard.open?'   ·   MAX '+hazard.range+' CUBES':'';
 text('CRUCIBLE   /   '+status+reach+'   /   '+left.toFixed(1)+' S',cx,cy-98,18,orange)
 }
 if(p.role===1&&Sim.Room.cross){
 const core=w.coreAt(p);
 if(core&&!w.bombs.some(b=>b.id===core[6])){
 const amount=p.rigTicks/Sim.crucible.ticks;
 text(p.rigTicks?'RELEASE 6 TO ARM    '+Math.round(amount*100)+'%':'HOLD 6   /   CRUCIBLE   ·   60',cx,cy+55,16,orange);
 if(amount){rect(cx-73,cy+66,146,6,dark);rect(cx-72,cy+67,144*amount,4,orange)}
 }
 const hatch=w.hatchTarget(p,p.unsealKey);
 if(hatch&&hatch.sealed){
 const duration=Sim.unsealTicks,progress=p.unseal/duration;
 const left=Math.ceil((duration-p.unseal)*Sim.dt*10)/10;
 let label='HOLD G   /   UNSEAL   '+(duration*Sim.dt)+' S';
 if(!p.ground)label='UNSEAL   /   NEED FOOTING';
 else if(p.unseal)label=left?'UNSEALING   /   '+left.toFixed(1)+' S':'UNSEALING';
 else if(keys.KeyG&&!edge.KeyG)label='RELEASE G   /   TRY AGAIN';
 text(label,cx,cy-57,16,orange);
 if(p.unseal&&p.ground){
 rect(cx-73,cy-47,146,6,dark);
 rect(cx-72,cy-46,144*progress,4,orange)
 }
 }else if(hatch)text('G   /   SEAL HATCH',cx,cy-57,16,white);
 else if(X>680)text('G  HATCH',X*.5,Y-114,13,'#c7eaea')
 }
 if(!lesson&&!w.verdict&&!w.cells.length&&!w.cursor&&!w.drops.length&&now-startTime<14000)text('FOLLOW THE GALLERY   /   JUMP ON DROPIN TO BUILD',cx,86,16,orange);
 else if(!lesson&&!w.verdict&&p.lift>=0&&p.lift<2&&now-startTime<5500)text('WASD   MOVE     HOLD SPACE   HUNTJUMP     V   BLADE     P   MENU     F8   SHOT',cx,86,16);
 }else{
 rect(0,cy-66,X,132,dark);text('FALLEN',cx,cy-19,42,orange);text(w.verdict?.loser===id&&!w.verdict.result?'AWAITING VERDICT':'RETURNING IN '+p.dead.toFixed(1),cx,cy+27,20)
 }
 }else{
 const steering=w.tower&&w.tower.time<w.tower.limit;
 let d=w.landing();if(!steering)blueprint(d);let c=d.valid?'#65ffe6':orange;
 // Use the same camera as the scene for each roof, guide and landing outline.
 function cell(i,j,y,ink,border,weight){
 let points=[[-4,-4],[4,-4],[4,4],[-4,4]].map(([a,b])=>arena.project(8*i+a,y,8*j+b));
 if(points.some(pt=>!pt))return;
 g.beginPath();for(let point of points)g.lineTo(...point);g.closePath();
 if(ink){g.fillStyle=ink;g.fill()}
 g.lineWidth=weight;g.strokeStyle=border;g.stroke()
 }
 for(let i=-4.5;i<=4.5;i++)for(let j=-4.5;j<=4.5;j++){
 let level=w.height(i,j);
 cell(i,j,level*8,!w.highest&&Sim.reserved(i,j)?'#080b15bd':level?null:'#150e1c4d','#e9f4fe64',.85);
 let pt=arena.project(8*i,level*8,8*j);
 if(pt&&level)text(level,...pt,13)
 }
 for(let [flag,label,col] of [[w.entry,'IN',orange],[w.outlet,'OUT',colors[0]]]){
 let pt=arena.project(flag.x,flag.y+4,flag.z);
 if(pt){rect(pt[0]-15,pt[1]-9,30,18,dark);text(label,...pt,13,col)}
 }
 for(let b of w.lifts.slice(0,2)){
 let pt=arena.project(0,b.y+1,b.z);
 if(pt){rect(pt[0]-37,pt[1]-10,74,20,dark);text(b.team===p.team?'HOME BASE':'ENEMY BASE',...pt,13,colors[b.team])}
 }
 if(w.tower)for(const [x,z,h] of w.tower.plan.pts)cell(x,z,(h+w.tower.plan.y)*8,'#ffb4565e','#ffdc99',2.2);
 if(steering){
 const {plan,limit,time,i,j,poses,freed}=w.tower;
 const left=Math.max(0,limit-time);
 cell(i,j,w.height(i,j)*8,'#fc5c3f5c','#ff9768',2);
 const start=arena.project(poses[0].x,poses[0].y+4,poses[0].z);
 const last=plan.pts.at(-1),end=arena.project(last[0]*8,(plan.y+last[2])*8,last[1]*8);
 if(start&&end){
  g.setLineDash([6,4]);line(...start,...end,2,'#ffdd9c');g.setLineDash([]);
  text(plan.upright?'UPRIGHT':'FALL',end[0],end[1]-14,15,white)
 }
 rect(cx-282,Y-105,564,86,dark);
 rect(cx-282,Y-105,564*left/2.6,3,orange);
 text('SEVERED TOWER    /    '+left.toFixed(1)+' S',cx,Y-79,21,orange);
 text('WASD   SLIDE      Q E   TURN      SPACE   COMMIT',cx,Y-53,16,white);
 text(freed?'R Z   '+(plan.upright?'TIP OVER':'STAND UPRIGHT'):'CLEAR THE STUMP TO STAND UPRIGHT',cx,Y-32,14,'#ffc794');
 }else{
 // The landing outline follows each column's underside, including a
 // raised arm on a tipped piece. Leave open space visible underneath.
 for(const foot of d.feet){
 const [i,j,l]=foot,pose=w.cursor.poses[d.pts.indexOf(foot)];
 const y=(d.y+l)*Sim.H,pt=arena.project(8*i,y,8*j),air=arena.project(pose.x,pose.y,pose.z);
 if(!pt||!air)continue;
 cell(i,j,y,d.valid?'#3ae8c36b':'#df21399e',d.valid?'#b4fff3':'#ff675d',2);
 g.setLineDash([4,5]);line(...pt,...air,1.3,d.valid?'#ddfff9cc':'#ff634d');g.setLineDash([])
 }
 const full=w.drops.length===Sim.maxDrops;
 const status=full?'3 / 3   •   PREPARE NEXT':(w.cursor.staged?'NEXT IN ':'DROP IN ')+Math.ceil(w.cursor.fall);
 rect(cx-284,Y-96,568,81,dark);text((d.valid?'LEVEL '+(d.y+1)+' / 32':'BLOCKED')+'   /   '+status+'   /   REIGN '+Math.ceil(w.end-w.t),cx,Y-72,21,c);
 text('WASD   MOVE     Q E   ROTATE     R Z   TIP     SPACE   FAST FALL     X   RETURN',cx,Y-39,17);text('ARROWS   ORBIT & TILT     WHEEL   ZOOM',cx,Y-15,13,white)
 }
 drawSpears(p,X,Y);
 }
 let sec=Math.max(0,Math.ceil(w.time));let fade=g.createLinearGradient(0,0,0,94);fade.addColorStop(0,'#020609bc');fade.addColorStop(1,'#02060900');rect(0,0,X,94,fade);
 for(let i=0;i<2;i++){
 let d=i?1:-1;line(cx+d*47,27,cx+d*42,44,2,colors[i]);
 text(w.score[i],cx+d*72,35,25,colors[i]);line(cx+d*97,35,cx+d*142,35,1,'#ffffff63');
 line(cx+d*97,35,cx+d*(97+45*clamp(w.score[i]/w.goal,0,1)),35,2,colors[i])
 }
 text(Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'),cx,35,21);
 if(tab)text((roomName?roomName+'   /   ':'')+'FIRST TO '+w.goal,30,40,17,white,'left');
 feed.filter(a=>a.until>now).forEach((a,i)=>text(a.text,X-30,39+24*i,16,colors[a.team],'right'));
 if(now<noticeEnd)text(notice,cx,Y*.71,20,frag>.3?orange:white);
 if(online&&now-lastSnap>1400)text('WAITING FOR SERVER',cx,128,20,orange);
 if(tab){board(X,Y);if(X>740){g.save();g.scale(.78,.78);radar(p);g.restore()}}
}
// Store only the local view, captured after drawing and before the browser
// discards the WebGL framebuffer. Reuse a bounded pool across lives.
let film=[],spares=[],replaying=false,killer='';
function emptyFilm(){
 spares.push(...film);film.length=0;replaying=false;killer=''
}
function killcam(p){
 if(!p.dead){
 if(replaying||w.control===id){emptyFilm();if(w.control===id)return}
 if(paused||film.length&&w.t-film[film.length-1].time<.061)return;
 const scale=Math.min(1,768/view.width,432/view.height);
 const frame=film.length>=Math.ceil(Sim.replaySeconds/.061)+1?film.shift():spares.pop()||document.createElement('canvas');
 let width=Math.max(1,Math.round(view.width*scale)),height=Math.max(1,Math.round(view.height*scale));
 if(frame.width!==width||frame.height!==height){frame.width=width;frame.height=height}
 frame.getContext('2d',{alpha:false}).drawImage(view,0,0,width,height);
 frame.time=w.t;film.push(frame);
 return
 }
 replaying=true;
 if(tab)return;
 let X=innerWidth,Y=innerHeight,progress=clamp(1-p.dead/Sim.respawnTime,0,1);
 const finish=p.dead<=Sim.reverseSeconds;
 if(film.length&&!finish){
 let end=film[film.length-1].time,start=Math.max(end-Sim.replaySeconds,film[0].time);
 let t=start+(end-start)*clamp((Sim.respawnTime-p.dead)/Sim.replaySeconds,0,1),frame=film.find(f=>f.time>=t)||film[film.length-1];
 g.drawImage(frame,0,0,X,Y);
 }else g.clearRect(0,0,X,Y);
 const vote=w.verdict;
 if(vote?.loser===id&&!vote.result){
  const victor=Net.safeName(vote.champion);
  const k=Math.min(1,(X-24)/630,Y/460);
  g.save();g.translate(X/2,Y);g.scale(k,k);
  const fade=g.createLinearGradient(0,-132,0,0);
  fade.addColorStop(0,'#05080b00');fade.addColorStop(.4,'#05080be0');fade.addColorStop(1,'#04080aff');
  rect(-X/k/2,-132,X/k,132,fade);
  text(victor+' WON YOUR '+vote.duration.toFixed(1)+' S DUEL',0,-81,23,'#fbd197');
  text('A prolonged duel puts your fate to a vote. You can vote too.',0,-52,17,white);
  text('SHAKE    /    LIFE    /    RESPAWN',-146,-23,16,'#64f8b1');
  text('NOD    /    DEATH    /    SPECTATE 60 S',132,-23,16,'#ff8377');
  g.restore();return
 }
 rect(0,0,X,54,'#040a12d9');rect(0,Y-54,X,54,'#040a12d9');
 rect(27,22,9,9,orange);text(finish?'REPLAY   /   '+arena.fatal():'REPLAY   /   YOUR VIEW',46,27,17,white,'left');
 text('RETURNING  '+p.dead.toFixed(1)+' S',X-28,27,17,white,'right');
 if(X>680)text('L    /    '+(p.nextRole>=0?'NEXT  '+roles[p.nextRole]:'CHANGE CLASS'),28,Y-27,15,white,'left');
 text(killer||'THE SHAFT',X*.5,Y-27,19,white);
 rect(0,Y-56,X,2,'#303439');rect(0,Y-56,X*progress,2,orange);
}
// Time the work submitted by this callback against the interval ending
// at the NEXT animation timestamp. Timer queries never block for results.
function gpuTimings(){
 const gl=view.getContext('webgl2');
 const ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
 if(!ext)return null;
 const waiting=[];
 function poll(){
  const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
  while(waiting.length&&(invalid||gl.getQueryParameter(waiting[0].query,gl.QUERY_RESULT_AVAILABLE))){
   const {row,query}=waiting.shift();
   if(!invalid)row.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
   gl.deleteQuery(query)
  }
 }
 return {
  start(row){
   poll();if(waiting.length>7)return false;
   const query=gl.createQuery();if(!query)return false;
   waiting.push({row,query});gl.beginQuery(ext.TIME_ELAPSED_EXT,query);return true
  },
  end(){gl.endQuery(ext.TIME_ELAPSED_EXT)},
  dispose(){poll();for(const {query} of waiting)gl.deleteQuery(query)}
 }
}
function exportTimings(samples){
 const keys=Object.keys(samples[0]);
 const rows=samples.map(r=>keys.map(k=>typeof r[k]==='number'?+r[k].toFixed(3):r[k]).join(','));
 const blob=new Blob([[keys.join(','),...rows].join('\n')],{type:'text/csv'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download='Turmalin-frames.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
let bench=null;
function beginTest(){
 theatre.discard();panel.close();home.hidden=true;
 w=new Sim.World(50,1);w.noVerdicts=true;id=0;online=paused=ending=false;clear();
 bench={t:0,prev:0,frames:[],minScale:1,acc:0};
 try{
 for(let l=0;l<32;l++)for(let n=0;n<100;n++){
 let i=n%10,j=Math.floor(n/10);
 if(n===44||l===31&&i>=2&&i<=6&&j>=2&&j<=6)continue;
 w.room(i-4.5,j-4.5,l,(n+l)%2,0,(l+3*i+j)%7)
 }
 w.updateLifts(w.baseTarget);
 for(let q of w.players){w.spawn(q);q.form=q.id%3}
 // Reserve the flag for the duration so the 3,144-room load never
 // disappears because the first bot tops out. All 49 bots still fight.
 for(let q of w.players){q.lock=180;q.shield=0}
 Net.setup(w.players[0],opts);
 arena=Arena(view,w,opts);
 }catch(e){endTest(true);console.error(e);return}
 bench.gpu=gpuTimings();bench.prev=0
}
function endTest(cancel=false){
 let b=bench;bench=null;
 b.gpu?.dispose();
 const size=view.width+' × '+view.height;
 menu();if(cancel||!b.frames.length)return;
 let times=b.frames.map(r=>r.interval).sort((a,b)=>a-b),n=times.length;
 const peak=b.frames.find(r=>r.interval===times[n-1]);
 let worst=times[n-1],fails=times.filter(t=>t>=1000/30).length;
 let rows=[
 ['Average FPS',(n*1000/times.reduce((a,b)=>a+b,0)).toFixed(1)],
 ['99th percentile frame',times[Math.ceil(n*.99)-1].toFixed(1)+' ms'],
 ['Worst frame',worst.toFixed(1)+' ms · '+(1000/worst).toFixed(1)+' FPS'],
 ['Worst interval began',peak.seconds.toFixed(2)+' s · '+peak.area],
 ['Eye X / Y / Z',[peak.x,peak.y,peak.z].map(v=>v.toFixed(1)).join(' / ')+' m'],
 ['Frames at or below 30 FPS',fails+' / '+n],
 ['Final render size',size],['Lowest render scale',Math.round(b.minScale*opts.quality*100)+'%']
 ];
 modal(fails?'Below target':'Above 30 FPS','<p>50 players · 3,144 rooms · 15 seconds</p><dl>'+rows.map(r=>'<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>').join('')+'</dl><p>'+(opts.pbr?'PBR':'Phong')+' · Normal maps '+(opts.normals?'on':'off')+' · Adaptive detail '+(opts.adaptive?'on':'off')+'</p>'+button('repeatBench','Run again')+button('timings','Save frame report',true)+button('doneBench','Main menu',true),()=>panel.close(),'Performance   /   The Shaft');
 const samples=b.frames;
 $('timings').onclick=()=>exportTimings(samples);
 $('doneBench').onclick=()=>panel.close();$('repeatBench').onclick=beginTest
}
function benchmark(now){
 const b=bench;
 if(document.hidden){b.prev=0;b.pending=null;return}
 const start=performance.now();
 let ms=b.prev?now-b.prev:0;b.prev=now;
 if(b.pending&&b.pending.seconds>=0&&ms>0){
  b.pending.interval=ms;b.pending.nextCallback=start-now;b.frames.push(b.pending)
 }
 b.t+=ms*.001;
 let elapsed=b.t-4;
 const dt=Math.min(.1,ms*.001),p=w.players[0];
 const row={seconds:elapsed,interval:0,area:elapsed<6?'Crown':elapsed<11?'Gallery':'Interior',
  x:0,y:0,z:0,yaw:0,pitch:0,ticks:0,sim:0,events:0,rooms:0,scene:0,draw:0,hud:0,cpu:0,
  gpu:null,callback:start-now,nextCallback:0,calls:0,triangles:0,near:0,far:0,
  shots:0,spears:0,fallen:0,programs:0};
 b.pending=row;
 arena.adapt(ms);
 b.acc+=dt;
 while(b.acc>=Sim.dt){
 p.dead=0;p.hp=100;p.shield=1;p.lock=100;
 const tick=performance.now();
 w.step({0:{yaw:0,pitch:0}});
 row.ticks++;row.sim+=performance.now()-tick;
 row.events+=w.events.length;
 for(let a of w.players)a.lock=100;
 for(let e of w.events)arena.event(e,0);w.events.length=0;
 b.acc-=Sim.dt
 }
 let t=Math.max(0,elapsed);
 // A full sweep of the occupied crown, side access and interior.
 const route=t<6?[21*Math.sin(t*.68),258,39,.32*Math.cos(t),-.26]:
 t<11?[42,244+12*Math.cos((t-6)*.62),28*Math.sin(t*.76),-Math.PI/2+.53*Math.cos(t),-.17]:
 [-10-1.6*Math.cos(t*2),240.42,-12,1.52*(t-11),.17*Math.sin(t*2)];
 Object.assign(p,{x:route[0],y:route[1],z:route[2],yaw:route[3],pitch:route[4],lift:-1,dead:0,role:0,spiral:true,spin:90});
 if(Math.floor(b.t*14)!==b.shot){
 b.shot=Math.floor(b.t*14);arena.discharge();
 let a=Sim.aim(p.yaw,p.pitch),o={x:p.x,y:p.y+1.58,z:p.z},d=w.blockRay(o,a,95);
 arena.event(['shot',0,o.x+a.x*d,o.y+a.y*d,o.z+a.z*d,false,0,3,90,o.x,o.y,o.z,d<95],0)
 }
 row.shots=w.rounds.length;row.spears=w.spears.length;row.yaw=p.yaw;row.pitch=p.pitch;
 const query=b.gpu?.start(row);
 arena.frame(p,dt,{x:0,profile:row});
 if(query)b.gpu.end();
 const hudStart=performance.now();display(now,dt);
 b.minScale=Math.min(b.minScale,view.width/(innerWidth*Math.min(devicePixelRatio,1.5)*opts.quality));
 const fps=ms?Math.round(1000/ms):0;
 rect(20,66,294,91,'#050a12ed');
 text('50 PLAYERS   /   3,144 ROOMS',35,85,16,white,'left');
 text(elapsed<0?'WARMING UP':fps+' FPS     '+ms.toFixed(1)+' MS',35,113,22,elapsed<0||fps>30?white:orange,'left');
 text('ESC  EXIT      '+Math.max(0,15-t).toFixed(1)+' S LEFT',35,140,14,'#adc7db','left');
 rect(20,156,294*t/15,3,orange);
 const stop=performance.now();
 row.hud=stop-hudStart;row.cpu=stop-start;
 if(elapsed>=15)endTest()
}
let last=performance.now(),u={x:0};
function loop(now){
 let elapsed=now-last,dt=Math.min(.1,elapsed/1000);last=now;
 if(bench){benchmark(now);requestAnimationFrame(loop);return}
 if(!w){if(!panel.open)theatre.draw(now);menuDraw(now)}
 else if(memory)memoryFrame(now);
 else if(outro)flyout(now,dt);
 else if(!ending&&(!paused||online||shotPending)){
 if(paused&&!online)dt=0;
 if(!paused)arena.adapt(elapsed);
 acc+=dt;
 while(acc>=Sim.dt&&!ending){u=advance();acc-=Sim.dt}
 if(ending){requestAnimationFrame(loop);return}
 if(online)interpolate(now);
 if(!online||lastSnap)singIntro();
 if(watching()){
  if(!replaying||film.length){emptyFilm();replaying=true;pods?.stop()}
  watchView(dt);verdictHud();
  if(shotPending){shotPending=false;saveFrame()}
  requestAnimationFrame(loop);return
 }
 watchId=-1;
 railHum(w.players[id]);huntHum(w.players[id]);stoneMotion(w.players[id]);fallingSpears(w.players[id]);
 let p=w.players[id];if(!p.dead){p.yaw=yaw;p.pitch=pitch}
 if(!online||lastSnap){
  const audible=opts.sound&&!paused&&!ending&&!document.hidden;
  combat?.update(w,p,audible);
  guideVoice?.update(lesson,audible&&!p.dead,p.wall,w.control===id&&!w.reignDrops&&!!w.cursor&&!w.cursor.hard);
  pods?.update(w,id,audible,!!lesson,!!herald?.active(),!!guideVoice?.active());
  Cradle.speaking(pods?.speaker,ac?.currentTime);
  cradleSound(p)
 }
 if(p.dead||w.control===id)stroke=release=null;
 // Render between ticks without changing authoritative movement state.
 let x=p.x,y=p.y,z=p.z,strike=p.strike;
 if(!p.dead&&w.control!==id){
 // The lunge is a swept displacement. Interpolate between actual safe
 // poses so the camera never extrapolates the pull through a wall.
 const last=p.previousGrip;
 if(last&&p.strike>1&&p.role!==1&&Math.hypot(x-last.x,y-last.y,z-last.z)<1.5){
 const rem=1-clamp(acc/Sim.dt,0,1);
 p.x+=(last.x-x)*rem;p.y+=(last.y-y)*rem;p.z+=(last.z-z)*rem;p.strike-=rem
 }else{p.x+=p.vx*acc;p.z+=p.vz*acc;p.y+=p.vy*acc}
 }
 w.tutorial=lesson;arena.frame(p,dt,u);p.x=x;p.y=y;p.z=z;p.strike=strike;display(now,dt);
 if(lesson)teachHud();else{killcam(p);verdictHud()}
 if(shotPending){shotPending=false;saveFrame()}
 }
 requestAnimationFrame(loop)
}
if(sameServer&&roomCode(invited))multiplayer(invited);
menuMusic();
requestAnimationFrame(loop)
})();
