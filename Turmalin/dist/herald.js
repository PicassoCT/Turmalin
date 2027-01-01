'use strict';
// Arena-wide public address. Observe authoritative state, including while
// muted, so returning to the match never plays a backlog of announcements.
const ArenaHerald=(()=>{
 const phrases={
  tide:['tide1','tide2'],ember:['ember1','ember2'],
  layer:['layer1','layer2'],multi:['multi'],fast:['fast1','fast2']
 };
 return function ArenaHerald(ac,mix,bank,decode){
  const buffers={},rotation={};
  // Placeholders use the same arena voice until the three new takes land.
  const calls={...phrases,verdict:[bank.verdict?'verdict':'fast1'],
   mercy:[bank.mercy?'mercy':'tide1'],exile:[bank.exile?'exile':'ember1']};
  let team=-1,lastFall=-1,nextFast=0,voice=null;
  function stop(){
   if(!voice)return;
   voice.level.gain.setTargetAtTime(0,ac.currentTime,.012);
   voice.source.stop(ac.currentTime+.065);
   voice=null
  }
  function begin(){
   stop();team=lastFall=-1;nextFast=0
  }
  function play(kind){
   const list=calls[kind],index=rotation[kind]||0,key=list[index];
   rotation[kind]=(index+1)%list.length;
   const source=ac.createBufferSource(),level=ac.createGain();
   source.buffer=buffers[key]||(buffers[key]=decode(bank[key],16000));
   level.gain.value=kind==='fast' ? .33 : .47;
   source.connect(level);level.connect(mix);
   stop();
   voice={source,level,kind};
   source.onended=()=>{if(voice?.source===source)voice=null};
   // A short lead lets the physical impact or the previous relay die away.
   source.start(ac.currentTime+(kind==='layer'||kind==='multi' ? .22 : .09));
   return kind
  }
  function update(w,events,audible,initial=false){
   let removed=0,changed=false,fast=false,verdict;
   // Network packets may carry several captures. Only call the last team.
   // A neutral gap does not forget the team that last held DropIn.
   function observe(owner){
    if(owner<0)return;
    const incoming=w.players[owner].team;
    if(team>=0&&incoming!==team)changed=true;
    team=incoming
   }
   for(const e of events){
    if(e[0]==='dissolve')removed+=e[2].length;
    if(e[0]==='verdict')verdict=e[1];
    if(e[0]==='in')observe(e[1])
   }
   observe(w.control);
   // IDs advance in release order, including across captures. A staged
   // piece can wait for a rotation or the previous stone to clear the shaft.
   for(const c of w.drops){
    if(!c.staged&&c.fallSpeed>0&&c.uid>lastFall){
     lastFall=c.uid;fast=true
    }
   }
   if(!audible){stop();return}
   if(initial)return;
   if(removed)return play(removed>100?'multi':'layer');
   if(w.over||voice?.kind==='layer'||voice?.kind==='multi')return;
   if(verdict!==undefined)return play(!verdict?'verdict':verdict>0?'mercy':'exile');
   if(['verdict','mercy','exile'].includes(voice?.kind))return;
   if(changed)return play(team?'ember':'tide');
   if(fast&&!voice&&ac.currentTime>=nextFast){
    nextFast=ac.currentTime+16;
    return play('fast')
   }
  }
  return {begin,update,stop,active:()=>!!voice}
 }
})();
if(typeof module!=='undefined')module.exports={ArenaHerald};
