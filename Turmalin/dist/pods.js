'use strict';
// Listener-side only. Local simulation and interpolated network snapshots
// expose the same body, team and dead timer. Never enqueue inaudible spawns.
function ElevatorPods(ac,mix,bank,decode,plea){
 const buffers={},dead=[],variants=[['human1','human2','human3','human4'],['android1','android2'],['galerta1','galerta2']];
 const remaining=variants.map(()=>[]),last=[];
 let bed,voice,team=-1,kickoff=false,nextLocal=0,nextOther=0,nextMove=0;
 let captive,heard=0;
 function begin(){
  stop();heard=0;dead.length=0;kickoff=true;nextLocal=nextOther=0
 }
 function play(key,level,x,delay=0){
  const data=key==='plea'?plea:bank[key];
  if(!data)return;
  const src=ac.createBufferSource(),gain=ac.createGain(),pan=ac.createStereoPanner(),filter=ac.createBiquadFilter();
  src.buffer=buffers[key]||(buffers[key]=decode(data,16000));
  src.loop=key==='bed';
  gain.gain.value=0;filter.type='lowpass';filter.Q.value=-3;
  src.connect(filter);filter.connect(pan);pan.connect(gain);gain.connect(mix);
  src.start(ac.currentTime+delay,src.loop?ac.currentTime%src.buffer.duration:0);
  return {src,gain,filter,pan,x,level}
 }
 function fade(track){
  if(!track)return;
  track.gain.gain.setTargetAtTime(0,ac.currentTime,.018);
  track.src.stop(ac.currentTime+.1)
 }
 function stopDeck(){
  fade(bed);fade(voice);bed=voice=null;team=-1;nextMove=0
 }
 function stop(){
  stopDeck();fade(captive);captive=null
 }
 function submission(w,p,on,announcing){
  const v=w.verdict;
  if(!plea||!v||v.result||!on||w.control===p.id||p.dead&&v.loser!==p.id){
   if(captive){fade(captive);captive=null}
   return
  }
  const q=w.players[v.loser],own=q===p;
  const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,q.y-p.y,z);
  const left=v.until-w.t;
  if(heard!==v.id&&left<=5.4){
   heard=v.id;
   if(d>=26||left<4.96||v.drowned)return;
   const track=captive=play('plea',.48,0);
   track.src.playbackRate.value=[1, .95, 1.075][v.form];
   track.src.onended=()=>{if(captive===track)captive=null}
  }
  if(!captive)return;
  const level=v.drowned?0:Math.min(1,Math.max(0,(26-d)/19));
  const pan=own?0:(x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(1,d);
  const now=ac.currentTime;
  captive.pan.pan.setTargetAtTime(pan*.84,now,.04);
  captive.filter.frequency.setTargetAtTime(900+6600*level,now,.07);
  captive.gain.gain.setTargetAtTime(captive.level*level*(announcing?.54:1),now,.035)
 }
 function nextTake(form){
  // Start with each body's first line, then exhaust its pool before
  // repeating. Keep the last line out of the next cycle's first draw.
  const pool=remaining[form];
  if(!pool.length)pool.push(...variants[form]);
  let i=last[form]?Math.floor(Math.random()*pool.length):0;
  if(pool[i]===last[form])i=(i+1)%pool.length;
  return last[form]=pool.splice(i,1)[0]
 }
 function wake(q,lift,now){
  const offset=Math.max(-7,Math.min(7,q.x-lift.x));
  voice=play(nextTake(q.form),.40,offset,.3);
  if(!voice)return;
  const playing=voice;
  voice.speaker={team:q.team,form:q.form,x:offset,at:now+.3,length:voice.src.buffer.duration};
  voice.src.onended=()=>{if(voice===playing)voice=null};
  nextLocal=now+.3+voice.src.buffer.duration;
  nextOther=now+18+12*Math.random();
  nextMove=0
 }
 function place(track,p,lift,volume,now){
  const x=lift.x+track.x-p.x,z=lift.z-p.z,h=lift.y+6.6-p.y-1.6;
  const pan=(x*Math.cos(p.yaw)+z*Math.sin(p.yaw))/Math.max(1,Math.hypot(x,h,z));
  track.pan.pan.setTargetAtTime(pan*(track.src.loop?.42:.84),now,.04);
  track.filter.frequency.setTargetAtTime(900+6600*volume,now,.08);
  track.gain.gain.setTargetAtTime(track.level*volume,now,.08)
 }
 function update(w,id,audible,tutorial,announcing=false,guiding=false){
  const p=w.players[id],now=ac.currentTime;
  submission(w,p,audible&&!tutorial,announcing);
  // The decks sit 100 m apart, so at most one suspended stack is audible.
  const side=p.z<0?1:0,lift=w.lifts[side];
  const distance=Math.hypot(lift.x-p.x,lift.y+6.6-p.y-1.6,lift.z-p.z);
  const near=audible&&!p.dead&&w.control!==id&&distance<26;
  if(team!==-1&&(!near||side!==team))stopDeck();
  let selected=null;
  if(near){
   team=side;
   if(!bed)bed=play('bed',.105,0);
   if(!tutorial&&!voice&&now>=nextLocal&&p.team===side&&(kickoff||dead[id]))selected=p
  }
  // Update every flag even when muted, observing DropIn, or on cooldown.
  for(const q of w.players){
   if(!selected&&near&&!tutorial&&!voice&&q.team===side&&q.id!==id&&dead[q.id]&&!q.dead&&now>=nextOther)selected=q;
   dead[q.id]=!!q.dead
  }
  kickoff=false;
  if(selected)wake(selected,lift,now);
  if(!near||now<nextMove)return;
  nextMove=now+.035;
  const t=Math.min(1,(26-distance)/18),volume=t*t*(3-2*t);
  if(bed)place(bed,p,lift,guiding ? .33*volume : voice ? .64*volume : volume,now);
  // Keep the foreground clear for the arena loudspeakers.
  if(voice)place(voice,p,lift,announcing||captive?volume*.19:volume,now)
 }
 return {begin,update,stop,get pleading(){return !!captive},get speaker(){return voice?.speaker}}
}
if(typeof module!=='undefined')module.exports=ElevatorPods;
