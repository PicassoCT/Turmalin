'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {World}=require('../Turmalin/dist/sim.js'),ElevatorPods=require('../Turmalin/dist/pods.js');
const bank=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/podbank.js'),'utf8')+'\nPodBank');
const delays={},keys=new Map();
for(const [key,data] of Object.entries(bank)){
 const size=Buffer.from(data,'base64').length;
 assert(size>0&&size%2===0);
 delays[key]=size/32000;
 if(key!=='bed')assert(delays[key]<=10,key+' runs over ten seconds');
 keys.set(data,key)
}
assert.equal(keys.size,9,'one ambience and eight distinct cues');

// Mock time and AudioNodes only. Keep the actual deck geometry, spawn
// positions, packed audio lengths and mixer's scheduling code under test.
const started=[],decoded=[];
function param(){return {setTargetAtTime(value){this.value=value}}}
function node(){return {connect(to){this.to=to}}}
const ac={
 currentTime:0,
 createGain:()=>({...node(),gain:param()}),
 createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
 createStereoPanner:()=>({...node(),pan:param()}),
 createBufferSource:()=>({...node(),playbackRate:param(),start(t){this.startAt=t;started.push(this)},stop(t){this.stopAt=t}})
};
const pods=ElevatorPods(ac,{},bank,(data,rate)=>{
 assert.equal(rate,16000);
 const key=keys.get(data);decoded.push(key);
 return {key,duration:delays[key]}
});
const w=new World(50),[p,opponent,ally]=w.players;
function step(t,on=true,tutorial=false){
 ac.currentTime=t;
 for(const s of started)if(s.onended&&t>=Math.min(s.stopAt??Infinity,s.startAt+s.buffer.duration)){
  s.onended();s.onended=null
 }
 pods.update(w,0,on,tutorial)
}
const lines=()=>started.filter(s=>!s.loop).map(s=>s.buffer.key);
pods.begin();step(0,false);step(.1);
assert.deepEqual(decoded,['bed'],'unmute must not replay a missed wake');
pods.begin();step(1);
assert.deepEqual(decoded,['bed','human1']);
let voice=started.at(-1),filter=voice.to,pan=filter.to.pan,gain=filter.to.to.gain;
assert.equal(voice.startAt,1.3);
const near=gain.value;
ac.currentTime=1.5;pods.update(w,0,true,false,true);
assert(gain.value<near*.25&&gain.value>0,'announcements duck the captive without cutting off the wake');
step(1.7);assert.equal(gain.value,near);
p.x=15;step(2);
assert(pan.value<0&&gain.value>0&&gain.value<near);
p.yaw=Math.PI;step(3);
assert(pan.value>0);
p.x=0;w.lifts[0].y=p.y=80;step(4);
assert.equal(gain.value,near);
w.lifts[0].y=0;step(5);
assert.equal(gain.value,0);assert(voice.stopAt<=5.11);
w.spawn(p);step(6);
pods.stop();step(7);step(31);
assert.deepEqual(lines(),['human1'],'returning to the lift or resuming must not trigger speech');
opponent.dead=ally.dead=1;step(32);
w.spawn(opponent);step(33);
assert.equal(lines().length,1,'opposite elevator is out of range');
w.spawn(ally);step(34);
assert.deepEqual(lines(),['human1','galerta1']);
ally.dead=1;step(44);
w.spawn(ally);step(45);
assert.equal(lines().length,2,'nearby respawn cooldown');
p.dead=ally.dead=1;step(65);
w.spawn(p);w.spawn(ally);step(66);
assert.equal(lines().length,3);assert.match(lines().at(-1),/^human[234]$/,'listener priority and variety');
w.control=0;step(67);assert(started.at(-1).stopAt<=67.11);
w.control=-1;step(68);
p.dead=1;step(69);assert(started.at(-1).stopAt<=69.11);
w.spawn(p);step(70);
assert.equal(lines().length,3,'no overlapping speech on rapid respawn');
pods.begin();step(71,true,true);assert.equal(lines().length,3,'tutorial');
p.form=1;pods.begin();step(72);pods.begin();step(73);
assert.deepEqual(lines().slice(-2),['android1','android2']);
p.form=0;
for(let i=0;i<3;i++){pods.begin();step(74+i)}
const human=lines().filter(key=>key.startsWith('human'));
assert.equal(new Set(human.slice(0,4)).size,4);
assert.notEqual(human[3],human[4],'no repeats across a rotation boundary');
assert.equal(new Set(decoded).size,decoded.length,'decoded each clip once');
console.log('Pass: elevator audio, duration, proximity, gating, cooldowns and variant selection');
const plea=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/pleabank.js'),'utf8')+'\nPleaBank');
const court=ElevatorPods(ac,{},bank,(data,rate)=>{
 assert.equal(data,plea);assert.equal(rate,16000);
 return {duration:Buffer.from(data,'base64').length/(rate*2)}
},plea);
Object.assign(p,{dead:3,x:0,y:8,z:0});w.verdict={id:1,until:6,loser:p.id,form:1,result:0};
const before=started.length;
function listen(t,on=true){w.t=t;ac.currentTime=t+90;court.update(w,p.id,on,false)}
listen(0);assert.equal(started.length,before);
listen(.65);listen(1);const cry=started.at(-1);
assert.equal(started.length,before+1);
assert(cry.buffer.duration/cry.playbackRate.value<5.35);
assert(cry.to.to.to.gain.value>.3);
listen(1.2,false);listen(1.3);
assert(cry.stopAt<91.31);assert.equal(started.length,before+1);
w.verdict={...w.verdict,id:2,loser:opponent.id};p.dead=0;opponent.x=40;
listen(.65);assert.equal(started.length,before+1);
Object.assign(opponent,{x:5,z:0,y:8});w.verdict.id=3;listen(.65);
assert.equal(started.length,before+2);
opponent.x=27;listen(1.2);assert.equal(started.at(-1).to.to.to.gain.value,0);
w.verdict.result=1;listen(6);assert(started.at(-1).stopAt<=96.11);
