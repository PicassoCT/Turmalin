'use strict';
// Audio-only test. Simulate a changing lesson and a Web Audio clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const TutorialVoice=require('../Turmalin/dist/guide.js');
const bank=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/guidebank.js'),'utf8')+'\nGuideBank');
const names=new Map(),plays=[];
for(const [key,data] of Object.entries(bank)){
 const pcm=Buffer.from(data,'base64');
 assert.equal(pcm.toString('base64'),data);
 assert.ok(pcm.length>32000&&pcm.length%2===0);
 names.set(data,key)
}
assert.equal(names.size,13);
const ac={
 currentTime:0,
 createGain:()=>({connect(){},gain:{setTargetAtTime(v){this.value=v}}}),
 createBufferSource:()=>({connect(){},start(t){this.at=t;plays.push(this)},stop(t){this.stopped=t}})
};
const decoded=new Set();
const guide=TutorialVoice(ac,{},bank,(data,rate)=>{
 assert.equal(rate,16000);assert.ok(!decoded.has(data));
 decoded.add(data);return names.get(data)
});
const last=()=>plays.at(-1),lines=()=>plays.map(v=>v.buffer);
let l;
function step(step){l={step};ac.currentTime+=1;guide.update(l,true,false,step===8)}
for(let i=0;i<11;i++){
 step(i);const first=last();guide.update(l,true,false,i===8);assert.equal(first,last());
 if(i===6){
  guide.update(l,true,true,false);assert.ok(first.stopped);
  first.onended();assert.ok(guide.active());assert.equal(last().buffer,'07-kick');
  guide.update(l,true,false,false);guide.update(l,true,true,false)
 }
 if(i===8){
  first.onended();guide.update(l,true,false,true);guide.update(l,true,false,true);
  assert.equal(last().buffer,'09-drop')
 }
 l.done=true;guide.update(l,true,false,false);
 assert.equal(guide.active(),false)
}
assert.deepEqual(lines(),['01-move','02-jump','03-fire','04-fang','05-sweep','06-huntjump','07-wall','07-kick','08-dropin','09-build','09-drop','10-score','11-ready']);
step(8);last().onended();guide.update(l,true,false,false);assert.equal(last().buffer,'09-build');
step(8);const prior=last();guide.stop();prior.onended();guide.update(l,true,false,true);
assert.equal(last(),prior);assert.equal(guide.active(),false);
step(0);const old=last();step(0);assert.ok(old.stopped);old.onended();assert.equal(guide.active(),true);
guide.update(l,false,false,false);assert.equal(guide.active(),false);
guide.update(null,false,false,false);assert.equal(decoded.size,13);
console.log('Pass: 13 tutorial cues, step transitions, restart, wall contact, first drop, pause and mute');
const captive=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/captivebank.js'),'utf8')+'\nResistanceBank');
assert.equal(new Set(captive).size,11);
const dream=TutorialVoice(ac,{},bank,data=>names.get(data)||captive.indexOf(data),captive);
for(let i=0;i<11;i++){
 const lesson={step:i};dream.update(lesson,true,false,false);
 const first=last();assert.equal(first.buffer,i);
 first.onended();assert.equal(Number(last().buffer.slice(0,2)),i+1);
 dream.stop()
}
dream.update({step:2},true,false,false);
const cut=last();dream.update({step:3},true,false,false);cut.onended();
assert.equal(last().buffer,3);
console.log('All 11 captive prefaces play before instruction. Skipping cancels the queued voice.');
