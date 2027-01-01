'use strict';
// Dry one-shots share the effects compressor. Reserve headroom for a nearby
// strike or a falling fighter even when several mirrors are exchanging fire.
function CombatAudio(ac,mix,bank,decode){
 const buffers={},active=new Set(),recent=new Map();
 function stopVoice(v){
  v.level.gain.setTargetAtTime(0,ac.currentTime,.009);
  v.src.stop(ac.currentTime+.05);
  active.delete(v)
 }
 function stop(){
  for(const v of active)stopVoice(v);
  recent.clear()
 }
 function position(p,at){
  const x=at[0]-p.x,z=at[2]-p.z,y=at[1]-p.y-(p.crouch?.94:1.58);
  const d=Math.hypot(x,y,z),right=x*Math.cos(p.yaw)+z*Math.sin(p.yaw);
  return {d,pan:.88*right/Math.max(1,d),gain:Math.max(0,1-d/48)/(1+.095*d),low:13500/(1+.08*d)}
 }
 const chest=q=>[q.x,q.y+(q.crouch?.76:1.32),q.z];
 function play(pos,key,gain,rate=1,delay=0,panTo=null,follow=null){
  const volume=pos.gain*gain,priority=key==='panic'||pos.d<3;
  if(volume<.018||active.size>=(key==='panic'?24:priority?22:16))return;
  const src=ac.createBufferSource(),st=ac.createStereoPanner(),level=ac.createGain(),filter=ac.createBiquadFilter();
  const t=ac.currentTime+delay;
  src.buffer=buffers[key]||(buffers[key]=decode(bank[key],24000));
  src.playbackRate.value=rate*(.951+.098*Math.random());
  st.pan.value=pos.pan;
  if(panTo!==null){
   st.pan.setValueAtTime(pos.pan,t);
   st.pan.linearRampToValueAtTime(panTo,t+.29/rate)
  }
  level.gain.value=volume;filter.type='lowpass';filter.frequency.value=pos.low;
  src.connect(filter);filter.connect(st);st.connect(level);level.connect(mix);
  const v={src,level,st,filter,follow,gain};
  active.add(v);src.onended=()=>active.delete(v);src.start(t);
  return v
 }
 function ready(key,interval){
  if(ac.currentTime<recent.get(key))return false;
  recent.set(key,ac.currentTime+interval);return true
 }
 function swing(p,q,cut){
  const pos=position(p,chest(q)),wide=cut===2,lance=q.role===1;
  const sweep=wide&&p.id===q.id?(q.sxCut||1):0;
  if(sweep)pos.pan=-.72*sweep;
  // The thrust arrives sooner and the longer edge travels across the ears.
  play(pos,'rush',lance?.53:.7,lance?(wide?1.12:1.38):(wide?.74:.97),wide?.05:.015,sweep?.72*sweep:null)
 }
 function wound(pos,form,thrust){
  if(form===1){
   play(pos,'edge',.57,.82);play(pos,'weight',.55,1.21,.018)
  }else{
   play(pos,thrust?'stab':'slice',.83,form===2?1.16:.91);
   play(pos,'weight',.37,thrust?1.1:.8,.013);
   if(form===2)play(pos,'mirror',.18,1.36,.018)
  }
 }
 function event(e,p,players){
  const [kind,a,b,c,d]=e;
  if(kind==='sentence'){
   const pos=position(p,[a,b,c]);
   play(pos,'mirror',.36,.63);play(pos,'rush',.72,.79,.085)
  }else if(kind==='slash'||kind==='clang'||kind==='chip'){
   const pos=position(p,[a,b,c]);
   if(kind==='slash'){
    wound(pos,d,e[7]===1);
    if(e[6]&&d!==1)play(pos,'edge',.23,1.34,.049)
   }
   else{
    play(pos,'edge',kind==='clang'?.77:.49,kind==='clang'?.91:.66);
    play(pos,'weight',.54,kind==='clang'?1:.86,.008)
   }
  }else if(kind==='tube'&&b===7){
   play(position(p,chest(players[a])),'launch',.66,.94)
  }else if(kind==='hook'){
   const pos=position(p,c||chest(players[b]));
   play(pos,'barb',.72);play(pos,d===1?'edge':'stab',.53,1.17,.008)
  }else if(kind==='yank'){
   const pos=position(p,c);
   if(pos.d>=46||!ready('cry'+b,1.5))return;
   play(pos,'winch',.32,1.3);
   play(pos,'panic',.55,[.96,.72,1.19][d]||1,.028,null,b);
   if(d===1)play(pos,'mirror',.19,.86,.04)
  }else if(kind==='sever'){
   play(position(p,d),'edge',.35,1.41)
  }else if(kind==='deflect'){
   if(ready('parry'+a,.061))play(position(p,b),'edge',.41,1.31)
  }else if(kind==='impale'){
   wound(position(p,chest(players[a])),players[a].form,true)
  }else if(kind==='ward'){
   play(position(p,chest(players[a])),c?'mirror':'aegis',.36,b?1.26:.85)
  }else if(kind==='soak'||kind==='ripple'||kind==='shatter'||kind==='catch'){
   const pos=position(p,b),broken=kind==='shatter'||kind==='soak'&&!c;
   if(pos.d>44)return;
   if(broken){play(pos,'break',.74);return}
   const mirror=kind==='ripple',force=(mirror?c:d)||3;
   // A rail can bounce several times within one server tick.
   if(!ready(kind+a,.042))return;
   play(pos,mirror?'mirror':'aegis',.32+Math.min(.38,force*.04),kind==='catch'?1.56:force>9?.75:1.07);
   if(force>7)play(pos,'weight',.44,.78)
  }
 }
 function update(w,p,audible){
  if(!audible){if(active.size)stop();return}
  // Follow the voice through the fall, even if the rope was just cut.
  for(const v of active){
   if(v.follow!==null){
    const q=w.players[v.follow];
    if(!q||q.dead){stopVoice(v);continue}
    const pos=position(p,chest(q));
    v.st.pan.setTargetAtTime(pos.pan,ac.currentTime,.035);
    v.level.gain.setTargetAtTime(v.gain*pos.gain,ac.currentTime,.04);
    v.filter.frequency.setTargetAtTime(pos.low,ac.currentTime,.04)
   }
   if(v.motor!==undefined&&!w.hooks.some(h=>h.owner===v.motor&&h.target===v.target&&h.reel&&h.length>1.61))stopVoice(v)
  }
  for(const h of w.hooks){
   if(h.target<0||!h.reel||h.length<=1.61||!ready('motor'+h.owner,.71))continue;
   const source=play(position(p,chest(w.players[h.owner])),'winch',.33,1.08);
   if(source){source.motor=h.owner;source.target=h.target}
  }
 }
 return {swing,event,update,stop}
}
if(typeof module!=='undefined')module.exports=CombatAudio;
