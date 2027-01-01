'use strict';
// From repo root: node --expose-gc tests/shaft-bench.cjs
// Measure full host steps, including the actual ACK wrapper and packet
// copies to 100 no-I/O sinks. Networked loopback lives in shaft-test.cjs.
const assert=require('node:assert/strict');
const os=require('node:os'),{performance}=require('node:perf_hooks');
const {createHash}=require('node:crypto'),{inflateSync}=require('node:zlib');
const Net=require('../Turmalin/dist/net.js'),{send,encodeShaft}=require('../Turmalin/server.js');
const {seed,join,build,stage,command}=require('./shaft-fixture.cjs');
const quantile=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*q)-1];
const round=x=>+x.toFixed(3);
function timings(a){
 return {p50:round(quantile(a,.5)),p95:round(quantile(a,.95)),p99:round(quantile(a,.99)),
  max:round(Math.max(...a)),misses:a.filter(n=>n>1000/60).length}
}
function bench(codec,ticks=1800,bots=false){
 global.gc?.();seed();
 const steps=[],sizes=[],times=[],hash=createHash('sha256');
 let bytes=0,frames=0,frame,encodes=0,packets=0;
 const host=new Net.Host(100,1,codec?raw=>{
  const t=performance.now(),data=encodeShaft(raw);
  times.push(performance.now()-t);encodes++;return data
 }:null);
 const n=bots?1:100;
 join(host,n);const w=host.w;
 if(!bots)build(w);
 const sink={readyState:1,bufferedAmount:0,send(packet){bytes+=packet.length;packets++}};
 function emit(id,ack,data){
  if(id===0)frame=data;
  send(sink,ack,data)
 }
 for(let t=0;t<ticks;t++){
  if(!bots)stage(w,t);
  const start=performance.now();
  for(let i=0;i<n;i++)host.input(i,[command(i,t)]);
  host.step(emit);
  steps.push(performance.now()-start);
  if(frame){
   frames++;sizes.push(frame.length+4);
   // Hash decoded bytes outside the timed interval, before the next tick.
   hash.update(codec?inflateSync(frame):frame);frame=null
  }
 }
 assert.equal(frames,ticks/3);assert.equal(packets,frames*n);assert.equal(encodes,codec?frames:0);
 const total=k=>w.players.reduce((sum,p)=>sum+p.stats[k],0);
 if(!bots){assert(w.players.every(p=>p.stats.shots>0));assert(total('hits')>0)}
 return {mode:codec?'shaft-z1':'raw',sockets:n,ticks,frames,packets,shots:total('shots'),hits:total('hits'),
  kills:w.players.reduce((sum,p)=>sum+p.kills,0),payloadBytes:bytes,bytesPerClientSec:Math.round(bytes/n*60/ticks),
  hostMbps:round(bytes*8*60/ticks/1e6),peakPacket:Math.max(...sizes),p95Packet:quantile(sizes,.95),
  stepMs:timings(steps),deflateMs:codec?timings(times):undefined,digest:hash.digest('hex')}
}
function dense(){
 global.gc?.();seed();
 const h=new Net.Host(100);join(h);
 // Match the built-in benchmark's topology. Time the entire repeated
 // checkpoint, including JSON, quantization and DEFLATE, without fan-out.
 const w=h.w;
 for(let l=0;l<32;l++)for(let n=0;n<100;n++){
  let i=n%10,j=Math.floor(n/10);
  if(n===44||l===31&&i>=2&&i<=6&&j>=2&&j<=6)continue;
  w.room(i-4.5,j-4.5,l,(n+l)%2,0,(l+3*i+j)%7)
 }
 assert.equal(w.cells.length,3144);
 let raw,data;const times=[];
 for(let i=0;i<35;i++){
  const t=performance.now();raw=Net.pack(w,true);data=encodeShaft(raw);
  if(i>=5)times.push(performance.now()-t)
 }
 assert.deepEqual(inflateSync(data),Buffer.from(raw));
 return {cells:w.cells.length,raw:raw.length+4,compressed:data.length+4,packAndDeflateMs:timings(times)}
}
console.log(JSON.stringify({node:process.version,zlib:process.versions.zlib,cpu:os.cpus()[0].model,logical:os.availableParallelism()}));
bench(false,180);bench(true,180);
for(let trial=1;trial<=3;trial++){
 const a=bench(trial%2===0),b=bench(trial%2!==0);
 assert.equal(a.digest,b.digest,'uncompressed snapshots differ');
 for(const run of [a,b])console.log(JSON.stringify({trial,...run}))
}
console.log(JSON.stringify({fillWith99Bots:bench(true,600,true)}));
console.log(JSON.stringify({checkpoint:dense()}));
