'use strict';
// Isolated audio clock. No browser, simulation, device or live playback.
const assert=require('node:assert/strict'),fs=require('node:fs');
const CombatAudio=require('../Turmalin/dist/combat.js');
const bank=JSON.parse(fs.readFileSync(require.resolve('../Turmalin/dist/combatbank.js'),'ascii').split('const CombatBank=')[1].split(';')[0]);
const labels=new Map(),plays=[];
for(const [key,data] of Object.entries(bank)){
 const pcm=Buffer.from(data,'base64');
 assert.equal(pcm.toString('base64'),data);
 assert(pcm.length>18000&&pcm.length%2===0);
 assert.equal(pcm.readInt16LE(0),0);assert.equal(pcm.readInt16LE(pcm.length-2),0);
 let peak=0;
 for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
 assert(peak>22000&&peak<28500,key);
 labels.set(data,key)
}
const param=()=>({setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.end=v}});
const connect=function(node){this.next=node};
const ac={currentTime:0,
 createBufferSource:()=>({connect,playbackRate:param(),start(time){this.time=time;plays.push(this)},stop(){this.stopped=true}}),
 createGain:()=>({connect,gain:param()}),createBiquadFilter:()=>({connect,frequency:param()}),createStereoPanner:()=>({connect,pan:param()})
};
const decoded=new Set();
const mixer=CombatAudio(ac,{},bank,(data,rate)=>{
 assert.equal(rate,24000);assert(labels.has(data));assert(!decoded.has(data));
 decoded.add(data);return labels.get(data)
});
const p={id:0,x:0,y:0,z:0,yaw:0,role:0},q={id:1,x:4,y:0,z:-1,yaw:0,role:1,form:0};
const w={players:[p,q],hooks:[]},at=[4,1,-1];
function emit(...e){mixer.event(e,p,w.players)}
function reset(){mixer.stop();plays.length=0;ac.currentTime+=2}
const cues=()=>plays.map(v=>v.buffer);
mixer.swing(p,p,2);mixer.swing(p,q,1);
assert(plays[1].playbackRate.value>plays[0].playbackRate.value);
assert(plays[0].next.next.pan.value<0&&plays[0].next.next.pan.end>0);
emit('slash',...at,0,[1,0,0],false,2);
assert(cues().includes('slice'));
reset();
emit('slash',...at,1,[1,0,0],false,2);
assert.deepEqual(cues(),['edge','weight']);
emit('slash',...at,2,[0,0,1],true,1);
assert(cues().includes('stab')&&cues().includes('mirror'));
reset();
emit('tube',0,7);emit('hook',0,1,at,0);
assert.deepEqual(cues(),['launch','barb','stab']);
w.hooks=[{owner:0,target:1,length:5,reel:true}];
mixer.update(w,p,true);const reel=plays.at(-1);assert.equal(reel.buffer,'winch');
w.hooks=[];mixer.update(w,p,true);assert(reel.stopped);
emit('yank',0,1,at,0);emit('yank',0,1,at,0);
assert.equal(cues().filter(key=>key==='panic').length,1);
const scream=plays.at(-1),pan=scream.next.next.pan,level=scream.next.next.next.gain;
const close=level.value;assert(pan.value>0);
q.x=-6;q.y=-16;mixer.update(w,p,true);
assert(pan.value<0&&level.value<close);
mixer.update(w,p,false);assert(scream.stopped);
reset();
emit('soak',1,at,220,4);emit('ripple',1,at,3);emit('shatter',1,at);
assert.deepEqual(cues(),['aegis','mirror','break']);
assert.equal(decoded.size,12);
reset();
emit('clang',50,1,1);assert.equal(plays.length,0);
for(let i=0;i<100;i++)emit('chip',1,1,0);
assert(plays.length<=22);
emit('yank',0,1,at,0);assert.equal(plays.at(-1).buffer,'panic');
mixer.stop();assert(plays.every(v=>v.stopped));
console.log('12 combat cues, swing direction, materials, reel, moving cry, shields, distance, mute and voice limits passed')
