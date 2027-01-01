'use strict';
const assert=require('node:assert/strict');
const {World}=require('../Turmalin/dist/sim.js');
const {ArenaChoir,shaftGain}=require('../Turmalin/dist/choir.js');

const w=new World(2);
for(const p of w.players){
 const side=Math.sign(p.z);
 assert.equal(shaftGain(w,p.id),0,'spawn is silent');
 for(const [z,gain] of [[45,0],[42.5,.5],[40,1],[0,1]]){
  p.z=side*z;
  assert.equal(shaftGain(w,p.id),gain)
 }
 p.z=-side*50;assert.equal(shaftGain(w,p.id),0,'both bays are silent');
 w.control=p.id;assert.equal(shaftGain(w,p.id),1,'overhead camera hears the shaft');w.control=-1
}
const sources=[],files=[];
const ac={
 currentTime:10,
 async decodeAudioData(key){return {key,duration:40}},
 createGain:()=>({connect(){},gain:{setTargetAtTime(v,t,fade){
  this.value=v;assert.equal(t,ac.currentTime);assert(fade>0)
 }}}),
 createBufferSource:()=>({connect(v){this.volume=v.gain},start(t,offset){
  this.offset=offset;assert.equal(t,ac.currentTime);sources.push(this)
 },stop(t){this.end=t}})
};
global.fetch=async url=>{
 files.push(url);return {ok:true,arrayBuffer:async()=>url}
};
(async()=>{
 const choir=ArenaChoir(ac,{});
 choir.play('intro',0,0);
 assert.equal(sources.length,0);
 choir.stop();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(sources.length,0,'a late decode never starts audio after leaving');
 choir.play('intro',5,0);
 const intro=sources[0];
 assert.equal(intro.buffer.key,'choir-intro.ogg');
 assert.equal(intro.offset,5,'network joins start at match time');
 assert.equal(intro.volume.value,0,'intro advances behind closed gates');
 choir.play('intro',6,1);
 const level=intro.volume.value;
 assert(level>0);
 choir.play('intro',7,1,true);
 assert(intro.volume.value<level,'the Herald takes priority');
 choir.play('intro',8,0);
 assert.equal(intro.volume.value,0);
 assert.equal(sources.length,1,'returning to base never restarts the music');
 choir.stop();assert(intro.end>ac.currentTime);
 choir.play('intro',41,1);
 assert.equal(sources.length,1,'no replay after the song ends');
 for(const cue of ['win','loss']){
  choir.play(cue,0,1);
  assert.equal(sources.at(-1).buffer.key,'choir-'+cue+'.ogg');
  assert.equal(choir.duration(cue),40);
  choir.stop();assert.equal(sources.at(-1).volume.value,0)
 }
 assert.equal(files.length,3,'each track loads just once');
 console.log('Pass: base fades, intro timing, announcer priority, both finales and cleanup')
})().catch(err=>{console.error(err);process.exitCode=1});
