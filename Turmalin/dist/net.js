'use strict';
const Net=(()=>{
const game=typeof module==='undefined'?Sim:require('./sim.js');
const fields={pellets:1,wardCD:100,x:100,y:100,z:100,vx:100,vy:100,vz:100,kx:100,kz:100,yaw:4000,pitch:4000,hp:10,dead:100,shield:100,mag:1,spiral:1,spin:1,rail:1,heavy:1,res:1,cd:10000,load:1000,slide:100,crouch:1,ground:1,jet:1,charge:1,dash:1,wall:1,wallFace:1,flight:1,skim:10000,safeFall:1,braked:1,lift:1,kills:1,deaths:1,spearCount:1,skillCD:100,guard:100,scan:100,boost:100,hurt:100,step:10,role:1,nextRole:1,form:1,blade:1,brace:1,compact:1,launcher:1,draw:1,strike:1,cut:1,sxCut:1000,syCut:1000,recovery:1,releaseReel:1,strikeYaw:4000,strikePitch:4000};
const keys=Object.keys(fields),encode=new TextEncoder(),decode=new TextDecoder();
function pack(w,full){
 let arr=new Int16Array(2+w.players.length*keys.length);
 arr[0]=w.players.length;arr[1]=w.revision;
 let i=2;
 for(let p of w.players)for(let k of keys)arr[i++]=Math.round((k==='step'?p.step%3000:p[k])*fields[k]);
 let extra={caught:w.players.filter(p=>p.held).map(p=>[p.id,p.held]),bombs:w.bombs,wards:w.wards,guides:w.players.filter(p=>p.guide).map(p=>[p.id,p.guide]),riders:w.players.filter(p=>p.ride).map(p=>[p.id,p.ride]),t:w.t,doors:w.doors.map(d=>d.open),baseY:w.baseY,returns:w.returns.map(b=>b.y),time:w.time,score:w.score,goal:w.goal,over:w.over,topOut:w.topOut,control:w.control,cursor:w.cursor,drops:w.drops,tower:w.tower,end:w.end,items:w.items,mines:w.mines,hooks:w.hooks,sentries:w.sentries,rounds:w.rounds,spears:w.spears,ammo:w.ammo,events:w.events};
 for(const p of w.players)if(p.unseal)(extra.unseals??=[]).push([p.id,p.unsealKey,p.unseal]);
 for(const p of w.players)if(p.rigTicks)(extra.rigs??=[]).push([p.id,p.rigId,p.rigTicks]);
 if(w.verdict)extra.verdict=w.verdict;
 if(w.exile)extra.exile=w.exile;
 if(w.over)extra.stats=w.players.map(p=>p.stats);
 if(full){extra.cells=w.cells;extra.roster=w.players.map(p=>[p.name,p.bot])}
 let body=encode.encode(JSON.stringify(extra,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v));
 let data=new Uint8Array(arr.byteLength+body.length);data.set(new Uint8Array(arr.buffer));data.set(body,arr.byteLength);return data
}
function unpack(buf){
 let count=new Int16Array(buf,0,1)[0],n=2+count*keys.length,arr=new Int16Array(buf,0,n),i=2;
 let state=JSON.parse(decode.decode(new Uint8Array(buf,n*2)));state.players=[];
 for(let id=0;id<count;id++){let p={id};for(let k of keys)p[k]=arr[i++]/fields[k];state.players.push(p)}
 for(let p of state.players){p.ride=p.guide=p.unsealKey=null;p.unseal=p.rigTicks=0;p.rigId=p.held=null}
 for(const [id,r] of state.caught)state.players[id].held=r;
 for(const [id,key,ticks] of state.rigs||[]){state.players[id].rigId=key;state.players[id].rigTicks=ticks}
 for(const [id,key,ticks] of state.unseals||[]){
 state.players[id].unsealKey=key;state.players[id].unseal=ticks
 }
 for(let [id,g] of state.guides)state.players[id].guide=g;
 for(let [id,r] of state.riders)state.players[id].ride=r;
 return state
}
function safeName(s){return String(s||'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,14)||'Rook'}
function setup(p,config){
 p.name=safeName(config.name);p.form=[0,1,2].includes(config.form)?config.form:0;p.role=[0,1,2,3].includes(config.role)?config.role:0;p.bot=false;p.spearCount=0;p.nextRole=-1
}
const flags=['mirror','rig','prime','arm','heavy','sticky','sentry','hatch','unseal','spiral','wind','launch','jump','use','run','ads','crouch','skill','trap','fire','reload','exit','drop','tilt','roll','blade','draw','block'];
function sanitize(u){
 if(!u||!Number.isFinite(u.yaw)||!Number.isFinite(u.pitch)||!Number.isSafeInteger(u.seq)||u.seq<0||u.seq>2147483647)return null;
 let v={seq:u.seq,yaw:u.yaw%(2*Math.PI),pitch:game.clamp(u.pitch,-1.52,1.52)};
 for(let k of ['x','z','dx','dz','rot'])v[k]=[-1,1].includes(u[k])?u[k]:0;
 for(let k of flags)v[k]=!!u[k];
 if(Array.isArray(u.spear)&&u.spear.length===2&&u.spear.every(n=>Number.isFinite(n)&&Math.abs(n)<=game.R))v.spear=u.spear.slice();
 // Ballots use fresh manual look samples only. Held inputs cannot repeat them.
 if(Array.isArray(u.look)&&u.look.length===3&&Number.isSafeInteger(u.look[0])&&
    u.look.every(Number.isFinite)&&Math.max(Math.abs(u.look[1]),Math.abs(u.look[2]))<=.32)v.look=u.look.slice();
 v.launcher=[5,6,7].includes(u.launcher)?u.launcher:0;
 v.cut=u.cut===1||u.cut===2?u.cut:0;
 for(let k of ['sxCut','syCut'])v[k]=Number.isFinite(u[k])?game.clamp(u[k],-1,1):0;
 return v
}
class Host{
 constructor(count=50,skill=1,encodeFrame=null){
 this.encodeFrame=encodeFrame;
 this.w=new game.World(count,skill);this.clients=new Map();this.history=[];this.dirty=true;this.lastRev=-1;this.finished=false
 }
 available(p){
 const w=this.w;
 return p.bot&&w.exile?.id!==p.id&&w.verdict?.winner!==p.id&&!(w.verdict?.loser===p.id&&!w.verdict.result)
 }
 hasSpace(){return !this.finished&&this.w.players.some(p=>this.available(p))}
 join(id,conf){
 if(this.clients.has(id)||this.finished)return null;
 let w=this.w,slots=w.players.filter(p=>this.available(p));
 if(!slots.length)return null;
 let balance=slots.reduce((a,p)=>a+(p.team?1:-1),0);
 let p=slots.find(p=>p.team===(balance>0?1:0))||slots[0];w.court.forget(p.id);setup(p,conf);w.spawn(p);this.dirty=true;
 this.clients.set(id,{p,queue:[],ack:-1,last:-1});return p.id
 }
 leave(id){
 let c=this.clients.get(id);if(!c)return;
 if(this.w.verdict?.winner===c.p.id)this.w.verdict.departed=true;
 this.w.court.forget(c.p.id);this.w.court.ballots.delete(c.p.id);
 if(this.w.control===c.p.id)this.w.exit();
 this.w.bombs=this.w.bombs.filter(b=>b.owner!==c.p.id);
 this.w.disarm(c.p.id);c.p.spearCount=0;c.p.nextRole=-1;c.p.bot=true;c.p.name=game.actor(c.p.id).name;this.clients.delete(id);this.dirty=true
 }
 input(id,arr){
 let c=this.clients.get(id);if(!c||this.finished)return;
 if(!Array.isArray(arr)){
 if(arr&&arr.type==='class')this.w.switchClass(c.p,arr.role);
 return
 }
 for(let u of arr.slice(0,6)){
 let v=sanitize(u);if(!v||v.seq<=c.last)continue;
 c.last=v.seq;c.queue.push(v);
 if(c.queue.length>10)c.queue.shift()
 }}
 step(send){
 if(this.finished)return;
 let w=this.w,inputs={};
 for(let [id,c] of this.clients){
 let u=c.queue.shift();
 if(u){c.ack=u.seq;c.held={prime:u.prime,launcher:u.launcher,spiral:u.spiral,wind:u.wind,unseal:u.unseal,x:u.x,z:u.z,yaw:u.yaw,pitch:u.pitch,run:u.run,crouch:u.crouch,ads:u.ads,fire:u.fire,heavy:u.heavy,blade:u.blade,draw:u.draw,block:u.block};c.idle=0}
 else if(c.held&&++c.idle<=6)u={...c.held,repeated:true};
 if(u){if(u.fire)u.rewind=this.history[Math.max(0,this.history.length-5-Math.min(6,c.lag||0))];inputs[c.p.id]=u}
 }
 w.step(inputs);
 this.history.push(w.players.map(p=>({x:p.x,y:p.y,z:p.z,yaw:p.yaw,crouch:p.crouch})));if(this.history.length>13)this.history.shift();
 if(w.tick%3===0||w.over){
 let frame=pack(w,this.dirty||this.lastRev!==w.revision||w.tick%60===0);this.dirty=false;this.lastRev=w.revision;
 // A room has exactly one wire format. Do this work once per snapshot,
 // keeping the per-socket input acknowledgement outside the frame.
 if(this.encodeFrame)frame=this.encodeFrame(frame);
 for(let [id,c] of this.clients)send(id,c.ack,frame);
 w.events.length=0;this.finished=w.over
 }}
}
// Negotiated only for a 100-seat shaft. Each body is its own zlib stream.
// Serialize asynchronous decoding so a later pose can never overtake a
// placement or a verdict. Do not silently drop event-bearing snapshots.
const shaftCodec='shaft-z1';
function shaftReader(receive,fail){
 let waiting=0,stopped=false,tail=Promise.resolve();
 function abort(error){
  if(!stopped){stopped=true;fail(error)}
 }
 async function read(data){
  if(stopped)return;
  const ack=new DataView(data).getInt32(0,true);
  // Feed the socket buffer directly. Async Blob reads can fall behind
  // when the first rendered frame delays the browser's main thread.
  const bytes=new ReadableStream({start(controller){
   controller.enqueue(new Uint8Array(data,4));controller.close()
  }}).pipeThrough(new DecompressionStream('deflate'));
  const reader=bytes.getReader(),parts=[];
  let size=0;
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>2*1024*1024){await reader.cancel();throw Error('Oversized shaft snapshot')}
   parts.push(value)
  }
  const body=new Uint8Array(size);
  let at=0;
  for(const part of parts){body.set(part,at);at+=part.length}
  if(size<4||new DataView(body.buffer).getInt16(0,true)!==100)throw Error('Wrong shaft roster');
  if(!stopped)receive(ack,unpack(body.buffer))
 }
 return data=>{
  if(stopped)return;
  if(waiting>=8)return abort(Error('Shaft decoder fell behind'));
  waiting++;
  tail=tail.then(()=>read(data)).catch(abort).finally(()=>{waiting--});
  return tail
 }
}
return {Host,pack,unpack,setup,safeName,shaftCodec,shaftReader,version:'28/'+game.Room.version}
})();
if(typeof module!=='undefined')module.exports=Net;

