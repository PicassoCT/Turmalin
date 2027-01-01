'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {World}=require('../Turmalin/dist/sim.js'),Net=require('../Turmalin/dist/net.js');
const {ArenaHerald}=require('../Turmalin/dist/herald.js');
const bank=vm.runInNewContext(fs.readFileSync(require.resolve('../Turmalin/dist/heraldbank.js'),'utf8')+'\nHeraldBank');
const keys=new Map();
for(const [key,data] of Object.entries(bank)){
 const bytes=Buffer.from(data,'base64');
 assert(bytes.length>0&&bytes.length%2===0&&bytes.toString('base64')===data,key);
 keys.set(data,{key,duration:bytes.length/32000})
}

// Keep the game events and packed audio real. Only mock the Web Audio clock and nodes.
const started=[];
function node(){return {connect(to){return to}}}
const ac={
 currentTime:0,
 createGain:()=>({...node(),gain:{setTargetAtTime(v){this.value=v}}}),
 createBufferSource:()=>({...node(),start(t=ac.currentTime){
  assert(this.buffer?.key);this.startAt=t;started.push(this)
 },stop(t=ac.currentTime){this.stopAt=t}})
};
const herald=ArenaHerald(ac,node(),bank,(data,rate)=>{
 assert.equal(rate,16000);assert(keys.has(data),'the selected phrase must exist in the audio bank');
 return keys.get(data)
});
let w;
function begin(){
 herald.begin();assert.equal(herald.active(),false);
 w=new World(3);for(const p of w.players)p.bot=false
}
function check(t,expected,enabled=true,initial=false){
 ac.currentTime=t;
 for(const s of started)if(s.onended&&t>=Math.min(s.stopAt??Infinity,s.startAt+s.buffer.duration)){
  s.onended();s.onended=null
 }
 const before=started.length;
 assert.equal(herald.update(w,w.events,enabled,initial),expected,'cue at '+t);
 assert.equal(started.length-before,expected?1:0,'one source per accepted cue at '+t);
 if(expected){
  assert(herald.active());
  const fallback={verdict:'fast',mercy:'tide',exile:'ember'};
  assert.equal(started.at(-1).buffer.key.replace(/\d+$/,''),bank[expected]?expected:fallback[expected]||expected)
 }
 w.events.length=0
}

begin();
const [tide,ember,ally]=w.players;
w.enter(tide);check(0);
assert(!w.enter(ally));check(1);
w.exit();check(2);w.enter(ally);check(3); // same team after a gap
w.enter(ember);check(5,'ember');
w.exit();check(10);w.enter(tide);check(12,'tide');
herald.stop();assert(!herald.active());assert(started.at(-1).stopAt<13);
w.enter(ember);check(18,undefined,false);check(22); // a paused client still observes ownership
w.enter(tide);check(28,'tide');
w.enter(ember);check(28.5,'ember');
check(28.7);assert(herald.active(),'an interrupted source ending must not cancel the next voice');
begin();
w.enter(w.players[0]);w.enter(w.players[1]);w.exit();check(28.8,'ember');
w.enter(w.players[1]);check(28.9); // already heard this team in the last batch

// A committed turn takes time to align and the next stone is staged
// behind it. Neither the button press nor dispatch starts Fast Fall.
begin();
w.enter(w.players[0]);check(29);
w.step({0:{rot:1,drop:true}});check(29.1);
w.step({0:{dx:1,drop:true}});check(29.2);
assert(w.drops[0].hard&&!w.drops[0].fallSpeed&&w.drops[1].staged);
for(let i=0;i<180&&!w.drops[0].fallSpeed;i++)w.step();
assert(w.drops[0].fallSpeed>0&&w.drops[1].staged);
check(31.5,'fast');

// Recreate the network drops on every snapshot. A late join must not
// announce a stone that was already falling when the listener connected.
begin();
w.enter(w.players[1]);w.events.length=0;
const snapshot=()=>{w.drops=Net.unpack(Net.pack(w,false).buffer).drops};
w.drops=[{uid:1,hard:true,fallSpeed:18}];snapshot();check(32,undefined,true,true);
snapshot();check(50);
w.enter(w.players[0]);check(51,'tide');
w.drops=[{uid:2,hard:true,staged:true}];check(60);
w.drops[0].staged=false;check(61); // still aligning
w.drops[0].fallSpeed=3.56;snapshot();check(62,'fast');
w.drops[0].fallSpeed=22;snapshot();check(65);
w.drops.push({uid:3,hard:true,fallSpeed:3.56});snapshot();check(77.9);
snapshot();check(79); // the suppressed UID must not play after cooldown
w.drops=[{uid:4,hard:true,fallSpeed:3.56}];check(80,'fast');
w.drops=[{uid:5,hard:true,fallSpeed:3.56}];check(98,undefined,false);
snapshot();check(120);

// The last cube wins immediately. A result screen must not prevent
// accepting a real dissolve, even alongside a takeover in the same batch.
for(const [index,layers] of [1,2,1].entries()){
 begin();
 const t=130+10*index;
 w.enter(w.players[1]);check(t);
 for(let l=0;l<layers;l++)for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++){
  if(i!==.5||j!==.5)w.room(i,j,l,1,0,2)
 }
 assert.equal(w.cells.length,99*layers);check(t+1);
 w.enter(w.players[0]);
 w.cursor={x:.5,z:.5,r:0,tilt:1,roll:0,shape:layers===1?2:1,fall:10};
 w.spawnFormation();w.cursor.base=.03;w.pose();w.step({0:{drop:true}});
 assert(w.over);assert.equal(w.score[0],2000*layers);
 assert.deepEqual(w.events.map(e=>e[0]),['out','in','build','dissolve']);
 check(t+2,layers===1?'layer':'multi');
 const clip=started.at(-1),end=clip.startAt+clip.buffer.duration;
 check(end-.05);assert(herald.active(),'leave a decisive clear audible until its last syllable');
 check(end+.05);assert(!herald.active())
}
begin();
for(const [t,value,label] of [[185,0,'verdict'],[191,1,'mercy'],[374,0,'verdict'],[380,-1,'exile']]){
 w.event('verdict',value);check(t,label)
}
w.event('verdict',0);check(461,undefined,false);
w.event('verdict',0);check(462,undefined,true,true);
assert.equal(new Set(started.map(s=>s.buffer.key)).size,keys.size,'all recorded variants should rotate into play');
console.log('Pass: arena herald, team changes, first snapshots, Fast Fall cooldown, mute and decisive layer clears');
