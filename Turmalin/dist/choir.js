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
 let track=null;
 function bufferFor(cue){
  return buffers[cue]||(buffers[cue]=decode(bank[cue],16000))
 }
 function stop(){
  if(!track)return;
  track.gain.setTargetAtTime(0,ac.currentTime,.018);
  track.source.stop(ac.currentTime+.12);
  track=null
 }
 function play(cue,offset,amount,announcing){
  if(track&&track.cue!==cue)stop();
  const buffer=bufferFor(cue);
  if(offset>=buffer.duration){stop();return}
  if(!track){
   const source=ac.createBufferSource(),volume=ac.createGain();
   source.buffer=buffer;volume.gain.value=0;
   source.connect(volume);volume.connect(mix);
   source.start(ac.currentTime,Math.max(0,offset));
   track={cue,source,gain:volume.gain,level:0}
  }
  // Leave the Herald's gameplay calls intelligible above the chorus.
  const level=amount*(announcing?.12:cue==='intro'?.52:.83);
  if(level!==track.level){
   track.gain.setTargetAtTime(level,ac.currentTime,level<track.level?.035:.14);
   track.level=level
  }
 }
 return {play,stop,duration:cue=>bufferFor(cue).duration}
}
if(typeof module!=='undefined')module.exports={ArenaChoir,shaftGain};
