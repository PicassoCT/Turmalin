'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Sim=global.Sim=require('../Turmalin/dist/sim.js');
const duel=require('../Turmalin/dist/duel.js');
const matte=require('../Turmalin/dist/theatre.js');
const {CaptureCues,CaptureSound}=require('../Turmalin/dist/capture.js');
const w=new Sim.World(4,1),base=w.lifts[0],balcony=w.boxes[1],events=[];
let shots=0,finished=0;
const show=duel(w,{
 title(p){assert.ok([p.x,p.y,p.z,p.yaw,p.pitch,p.shift,p.fov].every(Number.isFinite));shots++},
 event(e){events.push(e)},finishTitle(){finished++}
});
const pose=()=>w.players.map(p=>[p.x,p.y,p.z,p.yaw,p.pitch]);
show.draw(0,0,-1,.1);
const start=pose();
let flight=false;
for(let i=1;i<=720;i++){
 show.draw(i/30,1/30,(i-1)/30,.1);
 assert.ok(pose().flat().every(Number.isFinite));
 if(w.rounds.length)flight=true
}
assert.deepEqual(pose(),start);
assert.ok(flight&&shots===721);
assert.equal(events.filter(e=>e[0]==='bang').length,2);
assert.ok(events.filter(e=>e[0]==='shot').length>=80);
show.reset(50,2);
assert.equal(finished,1);
assert.equal(w.lifts[0],base);assert.equal(w.boxes[1],balcony);
const clean=new Sim.World(50,2);
for(const key of ['players','t','score','goal','skill','revision','cells','lowest','highest','ammo','baseY','serial','events','rounds','gates','cores']){
 assert.deepEqual(w[key],clean[key],key)
}
assert.equal(w.boxes.length,clean.boxes.length);
for(const key of ['x','y','z','w','d'])assert.equal(w.entry[key],clean.entry[key]);
for(const [width,height] of [[1280,720],[3440,1440],[810,1120]]){
 const fit=matte(width,height);
 assert.doesNotMatch(fit.clip,/[\r\n]/,'CSS path must fit inside a quoted string');
 assert.ok(fit.shift>=0&&fit.shift<=.18&&!/NaN|undefined/.test(fit.clip))
}
const bank=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/memorybank.js'),'utf8')+'\nCaptureAudio');
const pcm=Buffer.from(bank,'base64');
assert.equal(pcm.length,15*16000*2);
assert.ok(pcm.subarray(0,32000).some(x=>x>50));
const played=[];
const context={
 currentTime:13,
 createGain:()=>({connect(){},gain:{setTargetAtTime(){}}}),
 createStereoPanner:()=>({connect(){},pan:{}}),
 createBufferSource:()=>({connect(){},playbackRate:{},start(at,offset){played.push({at,offset,source:this})},stop(){this.stopped=true}})
};
const sound=CaptureSound(context,{},Object.fromEntries(['memory','shot','snap','fly','bolt','return'].map(x=>[x,x])));
sound.play(0);
assert.deepEqual(played.filter(e=>e.at<15.9).map(e=>e.source.buffer),['memory']);
assert.equal(played.filter(e=>e.source.buffer==='shot').length,CaptureCues.slice(0,3).flat().length);
sound.stop();assert.ok(played.every(e=>e.source.stopped));played.length=0;
sound.play(10);assert.equal(played.length,1);assert.equal(played[0].offset,10);sound.stop();
console.log('Living shaft, reset, capture timing and audio passed');
