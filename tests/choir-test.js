'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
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
const sources=[],decoded=[];
const bank=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/choirbank.js'),'utf8')+'\nChoirBank');
assert.deepEqual(Object.keys(bank).sort(),['intro','loss','win']);
function decode(data,rate){
 assert.equal(rate,16000);
 const bytes=Buffer.from(data,'base64'),key=Object.keys(bank).find(k=>bank[k]===data);
 assert.equal(bytes.toString('base64'),data);
 assert.equal(bytes.length%2,0);
 assert.equal(bytes.readInt16LE(0),0);
 assert.equal(bytes.readInt16LE(bytes.length-2),0);
 let peak=0;
 for(let i=0;i<bytes.length;i+=2)peak=Math.max(peak,Math.abs(bytes.readInt16LE(i)));
 assert(peak>4096&&peak<32767,key+' has a signal with headroom');
 const duration=bytes.length/(2*rate);
 assert(duration>10&&duration<120);
 decoded.push(key);
 return {key,duration}
}
const ac={
 currentTime:10,
 createGain:()=>({connect(){},gain:{setTargetAtTime(v,t,fade){
  this.value=v;assert.equal(t,ac.currentTime);assert(fade>0)
 }}}),
 createBufferSource:()=>({connect(v){this.volume=v.gain},start(t,offset){
  this.offset=offset;assert.equal(t,ac.currentTime);sources.push(this)
 },stop(t){this.end=t}})
};
const choir=ArenaChoir(ac,{},bank,decode);
assert.equal(decoded.length,0);
choir.play('intro',0,0);
assert.deepEqual(decoded,['intro']);
assert.equal(sources[0].offset,0);
assert.equal(sources[0].volume.value,0);
choir.stop();assert(sources[0].end>ac.currentTime);
choir.play('intro',5,0);
const intro=sources.at(-1);
assert.equal(intro.buffer.key,'intro');
assert.equal(intro.offset,5,'network joins start at match time');
assert.equal(intro.volume.value,0,'intro advances behind closed gates');
choir.play('intro',6,1);
const level=intro.volume.value;
assert(level>0);
choir.play('intro',7,1,true);
assert(intro.volume.value<level,'the Herald takes priority');
choir.play('intro',8,0);
assert.equal(intro.volume.value,0);
assert.equal(sources.length,2,'returning to base never restarts the music');
choir.stop();assert(intro.end>ac.currentTime);
choir.play('intro',choir.duration('intro')+1,1);
assert.equal(sources.length,2,'no replay after the song ends');
for(const cue of ['win','loss']){
 choir.play(cue,0,1);
 assert.equal(sources.at(-1).buffer.key,cue);
 assert.equal(choir.duration(cue),sources.at(-1).buffer.duration);
 choir.stop();assert.equal(sources.at(-1).volume.value,0)
}
assert.deepEqual(decoded,['intro','win','loss'],'each track decodes once');
console.log('Pass: base fades, intro timing, announcer priority, both finales and cleanup')
