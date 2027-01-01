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

function ArenaChoir(ac,mix){
 const files={intro:'choir-intro.ogg',win:'choir-win.ogg',loss:'choir-loss.ogg'};
 const buffers={};
 let loading=false,track=null;
 function prepare(){
  if(loading)return;
  loading=true;
  // Preload both endings with the intro. A failed cue must never stall a match.
  for(const [cue,url] of Object.entries(files)){
   if(!url)continue;
   fetch(url).then(async response=>{
    if(response.status===204)return;
    if(!response.ok)throw Error(response.status);
    buffers[cue]=await ac.decodeAudioData(await response.arrayBuffer())
   })
    .catch(e=>console.warn('Cannot load choir '+cue,e))
  }
 }
 function stop(){
  if(!track)return;
  track.gain.setTargetAtTime(0,ac.currentTime,.018);
  track.source.stop(ac.currentTime+.12);
  track=null
 }
 function play(cue,offset,amount,announcing){
  if(track&&track.cue!==cue)stop();
  prepare();
  const buffer=buffers[cue];
  if(!buffer)return;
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
 return {play,stop,duration:cue=>buffers[cue]?.duration}
}
if(typeof module!=='undefined')module.exports={ArenaChoir,shaftGain};
