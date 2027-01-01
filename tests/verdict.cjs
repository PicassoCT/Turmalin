'use strict';
const assert=require('node:assert/strict');
const Verdict=require('../Turmalin/dist/verdict.js');
const Net=require('../Turmalin/dist/net.js'),Sim=require('../Turmalin/dist/sim.js');
const {interval,windowSeconds,penalty,Motion}=Verdict;
const motion=new Motion();
motion.add(.32,0);motion.add(.32,0);motion.add(-.01,.018);
assert.equal(motion.choice,0,'pan and jitter');
motion.add(-.21,0);assert.equal(motion.choice,1);
motion.add(.01,.3);motion.add(0,-.3);assert.equal(motion.choice,-1,'changed mind');
let diagonal=new Motion();diagonal.add(.2,.2);diagonal.add(-.2,-.2);assert.equal(diagonal.choice,0);
function arena(count=4){
 const host=new Net.Host(count);
 for(let i=0;i<count;i++)host.join(i,{name:'Player '+i});
 const w=host.w;
 return {host,w,a:w.players[0],b:w.players[1]}
}
function at(w,t){w.t=t;w.tick=Math.round(60*t);w.time=600-t}
function setup(w,a,b){
 Object.assign(a,{x:0,y:40,z:18,shield:0,dead:0,hp:100,lift:-1});
 Object.assign(b,{x:0,y:40,z:15,shield:0,dead:0,hp:100,lift:-1})
}
function tag(w,a,b,damage=4){w.hurt(a,b,damage,false,null,false,[-2,[0,40,a.z],[0,40,b.z]])}
function duel(w,a,b,start=0,seconds=6){
 setup(w,a,b);
 for(let t=0;t<seconds;t++){
  at(w,start+t);
  if(t%2)tag(w,b,a);else tag(w,a,b);
 }
 at(w,start+seconds);tag(w,a,b,105)
}
for(const kind of ['short','distant','break','one-way','trap','bots','third','tutorial','controller']){
 const {w,a,b}=arena();setup(w,a,b);
 if(kind==='short')duel(w,a,b,0,2);
 else{
  if(kind==='bots')a.bot=b.bot=true;
  if(kind==='tutorial')w.noVerdicts=true;
  for(let t=0;t<6;t++){
   at(w,t);
   if(t%2&&kind!=='one-way')tag(w,b,a);else tag(w,a,b);
   if(t===3){
    if(kind==='break')a.y+=8;
    if(kind==='controller')w.control=a.id;
    w.court.tick(w,{});
    a.y=40;w.control=-1
   }
  }
  at(w,6);
  if(kind==='distant')a.y+=9;
  if(kind==='trap')w.hurt(a,b,120);
  else if(kind==='third')tag(w,w.players[2],b,120);
  else tag(w,a,b,120)
 }
 assert.equal(w.verdict,null,kind);assert.equal(a.stats.duels,0);assert.equal(a.boost,0)
}
{
 const {w,a,b}=arena();setup(w,a,b);
 for(let t=0;t<6;t++){
  at(w,t);
  w.court.threat(w,t%2?b:a,Sim.aim(t%2?Math.PI:0,0),25,false)
 }
 at(w,6);w.bulletHit(a,b,120,false,{x:0,y:0,z:-1},[0,41,18],[0,41,15]);
 assert(w.verdict,'aimed misses followed by a lethal bullet');
 const first=w.court.target;
 at(w,12);w.court.tick(w,{});at(w,16);w.court.tick(w,{});
 duel(w,a,b,25,9);
 assert(!w.verdict,'cooldown');
 assert(w.court.target>first,'frequent duels raise target');
 const late=w.court.required(290);
 assert(late<w.court.required(90)&&late>=3,'quiet matches soften target');
 duel(w,a,b,6+interval-10,10);assert.equal(w.verdict.id,2,'opens at the three minute boundary')
}
{
 const {w,a,b}=arena();setup(w,a,b);
 for(let t=0;t<6;t++){at(w,t);w.court.clash(w,a,b)}
 at(w,6);tag(w,a,b,120);
 assert(w.verdict,'a chain of blade clashes can end in a verdict')
}
function snap(w){return Net.unpack(Net.pack(w,true).buffer)}
function gesture(host,id,x,y,serial=1){
 const c=host.clients.get(id);
 host.input(id,[{seq:c.last+1,yaw:0,pitch:0,look:[serial,x,y]}])
}
function tick(host,n=1){
 for(let i=0;i<n;i++)host.step(()=>{})
}
for(const result of ['death','tie','none','life']){
 const {host,w,a,b}=arena();a.boost=3;duel(w,a,b);
 assert.equal(w.score[a.team],3);assert.equal(a.stats.duels,1);assert.equal(a.boost,9);
 assert.equal(w.verdict.duration,6);assert.equal(w.verdict.champion,a.name);
 assert.equal(w.verdict.kneelAt,w.t);assert.equal(w.verdict.facing,Math.PI);
 assert.equal(snap(w).players[a.id].boost,9);
 w.spawn(a);
 assert.equal(w.verdict.loser,b.id);assert.equal(w.verdict.winner,a.id);
 assert.equal(b.deaths,1);assert.equal(a.kills,1);
 assert.equal(a.bot,false);assert.equal(b.bot,false);
 const st=snap(w);assert.equal(st.verdict.id,1);assert(!('ballots' in st.verdict));
 const [killer,loser,third]=[a,b,w.players[2]].map(p=>[...host.clients].find(([,c])=>c.p===p)[0]);
 for(const sign of [1,-1]){
  if(result!=='none')gesture(host,loser,.2*sign,0);
  if(result==='death'||result==='tie')gesture(host,killer,0,.2*sign);
  if(result==='death')gesture(host,third,0,.2*sign);
  gesture(host,3,0,.25*sign,99);
  tick(host)
 }
 gesture(host,3,0,99);tick(host);gesture(host,3,0,-99);tick(host);
 const v=w.verdict;
 assert.equal(v.life,result==='none'?0:1);
 assert.equal(v.death,result==='death'?2:result==='tie'?1:0);
 tick(host,windowSeconds*60-5);
 assert(b.dead&&v.result===0,'no early spawn while the verdict is open');
 tick(host);
 assert.equal(v.result,result==='death'?-1:1);
 if(result!=='death'){
  assert.equal(v.rite.guardUntil,undefined);assert.equal(w.exile,null);
  assert(!w.events.some(e=>e[0]==='sentence'))
 }
 if(result==='death'){
  assert.equal(w.exile.id,b.id);assert.equal(b.dead,60);
  assert.equal(snap(w).players[b.id].dead,60);
  w.switchClass(b,2);
  host.input(loser,[{yaw:0,pitch:0,seq:1000,fire:true,trap:true,skill:true}]);
  tick(host,penalty*60-1);
  assert(b.dead>0&&!w.verdict);assert.equal(b.stats.shots,0);
  assert.equal(snap(w).exile.id,b.id);
  tick(host);assert.equal(b.role,2);assert.equal(w.exile,null)
 }
 assert(!b.dead&&b.hp===100);assert.equal(a.kills,1);assert.equal(b.deaths,1);
 assert.equal(w.score[a.team],3,'the outcome never repeats or retracts the reward')
}
{
 const {w,a,b}=arena();duel(w,a,b);
 Object.assign(a,{x:43,y:16,z:-4,yaw:Math.PI/2,pitch:0,role:0,blade:false,shield:0});
 const vote=dy=>w.court.tick(w,{[b.id]:{look:[1,0,dy]}});
 vote(.2);vote(-.2);at(w,12);vote(0);
 const v=w.verdict,r=v.rite,impact=r.start+Verdict.windup;
 assert.equal(v.result,-1);assert.equal(b.x,r.x);assert.equal(b.y,a.y);
 assert(b.x>a.x&&b.x<=a.x+1.64&&Math.abs(b.z-a.z)<1e-5,'teleport along the current heading');
 assert.equal(r.guardUntil,impact+3);
 assert.equal(snap(w).verdict.rite.guardUntil,r.guardUntil);
 const hp=a.hp,mag=a.mag;
 w.hurt(a,a,500,false,null,true);assert.equal(a.hp,hp);
 w.step({[a.id]:{yaw:.72,pitch:.16,x:1,z:0,fire:true}});
 assert.equal(a.mag,mag-1);assert.equal(a.yaw,.72);
 assert(!a.blade&&!a.strike&&a.stats.shots===1);
 assert(!w.events.some(e=>e[0]==='slash'));
 at(w,impact);vote(0);vote(0);
 assert.equal(w.events.filter(e=>e[0]==='slash').length,1);
 assert.equal(a.kills,1);assert.equal(b.deaths,1);
 at(w,impact+2.99);vote(0);tag(w,w.players[3],a,20);assert.equal(a.hp,hp);
 at(w,impact+3);vote(0);tag(w,w.players[3],a,20);assert.equal(a.hp,hp-20)
}
{
 const {host,w,a,b}=arena(2);duel(w,a,b);
 for(const dy of [.2,-.2])w.court.tick(w,{[b.id]:{look:[1,0,dy]}});
 host.leave(0);assert(!host.hasSpace());
 at(w,12);w.court.tick(w,{});
 assert.equal(w.verdict.result,-1);assert.equal(w.verdict.rite.guardUntil,undefined);
 assert.equal(w.verdict.rite.x,b.x,'absent champion leaves the ceremony at the duel');
 at(w,16);w.court.tick(w,{});assert(host.hasSpace())
}
{
 const {host,w,a,b}=arena(2);duel(w,a,b);w.spawn(a);
 gesture(host,1,0,.3);tick(host);gesture(host,1,0,-.3);tick(host);
 assert.equal(w.verdict.death,1);host.leave(1);tick(host);
 assert(!host.hasSpace());assert.equal(host.join(3,{}),null);
 assert.equal(w.verdict.death,0);
 tick(host,360);assert(host.hasSpace());assert.equal(host.join(3,{}),1)
}
{
 const {host,w,a,b}=arena(2);duel(w,a,b);w.spawn(a);
 Object.assign(b,{x:43,z:4.7,y:17,lift:-1,vy:0,ground:false});
 tick(host);assert.equal(w.verdict.kneelAt,null,'no floating pose');
 tick(host,30);assert(b.ground);assert(w.verdict.kneelAt>6);
 const packet=snap(w);assert(Math.abs(packet.verdict.kneelAt-w.verdict.kneelAt)<.001);
 assert.equal(packet.verdict.champion,a.name);
 Object.assign(b,{x:0,z:-50,y:w.lifts[1].y,lift:1});
 tick(host,3);assert.equal(b.y,w.lifts[1].y);
 Object.assign(b,{x:18,y:0,z:13,lift:-1,ground:false});
 tick(host,35);assert(w.verdict.drowned);assert.equal(b.y,Sim.lavaY);
 assert.equal(b.deaths,1)
}
console.log('Pass: reciprocal close combat, adaptive timing, ballots, host snapshots, killcam hold and 60 s spectating')
