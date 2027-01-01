'use strict';
// Base lifts share their footprint with the refuge below. Keep the entire
// bay silent and blend across the adjoining gallery on the shaft side.
function shaftGain(w,id){
 if(w.control===id)return 1;
 const p=w.players[id],b=w.lifts[p.z<0?1:0];
 const d=Math.hypot(Math.max(0,Math.abs(p.x-b.x)-b.w/2),Math.max(0,Math.abs(p.z-b.z)-b.d/2));
 const t=Math.min(1,d/5);
 return t*t*(3-2*t)
}

function ArenaChoir(ac,mix,bank,decode){
 // Same signed mono PCM as the Herald. Decode on first use and keep the
 // two mutually exclusive endings out of memory until a player hears them.
 const buffers={};
 let track=null,menuOffset=0;
 function bufferFor(cue){
  return buffers[cue]||(buffers[cue]=decode(bank[cue],16000))
 }
 function stop(){
  if(!track)return;
  const menu=track.cue==='menu';
  if(menu)menuOffset=(ac.currentTime-track.started+menuOffset)%track.source.buffer.duration;
  track.gain.setTargetAtTime(0,ac.currentTime,menu?.065:.018);
  track.source.stop(ac.currentTime+(menu?.34:.12));
  track=null
 }
 function play(cue,offset,amount,announcing){
  const menu=cue==='menu';
  if(menu&&(!bank.menu||track?.cue==='menu'))return;
  if(track&&track.cue!==cue)stop();
  const buffer=bufferFor(cue);
  if(menu)offset=menuOffset;
  if(offset>=buffer.duration){stop();return}
  if(!track){
   const source=ac.createBufferSource(),volume=ac.createGain();
   source.buffer=buffer;source.loop=menu;volume.gain.value=0;
   source.connect(volume);volume.connect(mix);
   source.onended=()=>{source.disconnect();volume.disconnect()};
   const started=ac.currentTime;
   source.start(started,Math.max(0,offset));
   track={cue,source,gain:volume.gain,level:0,started}
  }
  // Leave the Herald's gameplay calls intelligible above the chorus.
  const level=amount*(menu?.54:announcing?.12:cue==='intro'?.52:.83);
  if(level!==track.level){
   track.gain.setTargetAtTime(level,ac.currentTime,menu?.38:level<track.level?.035:.14);
   track.level=level
  }
 }
 return {play,stop,duration:cue=>bufferFor(cue).duration}
}
if(typeof module!=='undefined')module.exports={ArenaChoir,shaftGain};
