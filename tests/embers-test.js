'use strict';
const assert=require('node:assert/strict');
const T=require('../Turmalin/dist/three.min.js');
const {World,lavaY,H,S}=require('../Turmalin/dist/sim.js');
const {ArenaEmbers}=require('../Turmalin/dist/embers.js');

const w=new World(2),scene=new T.Scene(),fx=ArenaEmbers(T,scene,w);
const [roses,sparks,cinders]=scene.children;
const {flight,turn,roof}=roses.geometry.attributes;
const {position,drift,cap}=sparks.geometry.attributes;
fx.update(0,720,1,true);
assert(roses.visible&&sparks.visible);
assert(roses.geometry.isInstancedBufferGeometry&&sparks.isPoints);
const initial=roses.geometry.instanceCount;
assert(cinders.visible&&cinders.isPoints&&cinders.geometry.isInstancedBufferGeometry);
assert.equal(cinders.geometry.instanceCount,initial);
assert.equal(cinders.geometry.attributes.position.count,2);
const points=()=>sparks.geometry.drawRange.count+cinders.geometry.drawRange.count*cinders.geometry.instanceCount;
assert(points()<=3000,'even unculled, both effects stay inside the original point budget');
for(const key of ['flight','turn','roof'])assert.equal(cinders.geometry.attributes[key],roses.geometry.attributes[key]);
const {kindle,spent,lifetime}=cinders.material.uniforms;
assert(kindle.value>spent.value&&spent.value>0);
const intervals=[];
for(let n=0;n<2;n++){
 const start=spent.value+1.67-1.08*n;
 assert(start>spent.value&&start<kindle.value);
 assert(start-.88**2/(4*(1.5+.43*n))>0,'even the dip before the updraft clears the lava');
 assert(lifetime.value>start/3.7);
 for(let i=0;i<flight.count;i++){
  const t=flight.getW(i)-start/flight.getZ(i);
  intervals.push([t,1],[t+lifetime.value,-1])
 }
}
// Worst case over the whole opening shower with no roofs blocking
// any of the fragments, even those behind us and out of range.
let active=0,peak=0;
for(const [,change] of intervals.sort((a,b)=>a[0]-b[0])){
 active+=change;peak=Math.max(peak,active)
}
assert(peak<75);
console.log('Petal fragment peak over the full shaft before distance culling:',peak);
const column=(x,z)=>Math.floor(x/S)+5+10*(Math.floor(z/S)+5);

// Cross-check the contact solver against the trajectories sent to the
// GPU, independent of how often the match actually renders a frame.
let contacts=0,opening=0,target=-1;
for(let i=0;i<flight.count;i++){
 const hit=turn.getZ(i),phase=turn.getX(i),speed=flight.getZ(i);
 const x=flight.getX(i)+.94*Math.sin(phase+hit*1.5);
 const y=lavaY+(flight.getW(i)-hit)*speed;
 const z=flight.getY(i)+.84*Math.cos(phase+hit*1.1);
 if(flight.getW(i)*speed<12)opening++;
 if(hit>flight.getW(i))continue;
 contacts++;
 assert(y>lavaY&&column(x,z)===i%100);
 if(hit>24&&y>H+1)target=i;
 let found=false;
 for(let j=i%100;j<position.count;j+=100){
  const cycle=drift.getY(j)+hit/drift.getW(j);
  const height=lavaY+(cycle-Math.floor(cycle))*drift.getZ(j)*drift.getW(j);
  if(Math.abs(y-height)>.001)continue;
  const dx=x-position.getX(j)-.63*Math.sin(drift.getX(j)+hit*.72);
  const dz=z-position.getZ(j)-.63*Math.cos(drift.getX(j)+hit*.57);
  if(Math.hypot(dx,dz)<=.48*turn.getY(i)+.161)found=true
 }
 assert(found,'ignition requires a real crossing')
}
assert(opening>0&&contacts>0&&contacts<flight.count);
const revision=cap.version;
fx.update(7,480,.6,true);
assert.equal(cap.version,revision,'no per-frame collision uploads');
assert(roses.geometry.instanceCount<initial);
assert.equal(cinders.geometry.instanceCount,roses.geometry.instanceCount);
assert(points()<=900);
assert.equal(cinders.geometry.drawRange.count,1);
fx.update(7,720,1,true,34);
assert(!cinders.visible&&roses.visible);
fx.update(7,720,1,true,120);
assert(!cinders.visible&&!sparks.visible&&roses.visible);
w.room(-4.5,-4.5,2,1);
w.room(-4.5,-4.5,4,0);
fx.update(8,720,1,true);
for(let i=0;i<cap.count;i++)assert.equal(cap.getX(i)<2*H,i%100===0);
for(let i=0;i<roof.count;i++)assert.equal(roof.getX(i),i%100===0?5*H:Math.fround(lavaY));
w.rebuild([[4.5,4.5,0,1],[4.5,4.5,1,1]]);
fx.update(9,720,1,true);
assert(cap.getX(0)>32*H&&cap.getX(99)<0&&roof.getX(99)===2*H);
fx.update(10,720,1,false);
assert(!roses.visible&&!sparks.visible&&!cinders.visible,'hide the shower on the tactical board');
assert(target>=0);
const empty=new World(2),testScene=new T.Scene(),clipped=ArenaEmbers(T,testScene,empty);
const angle=testScene.children[0].geometry.attributes.turn;
const x=target%10-4.5,z=Math.floor(target/10)%10-4.5;
const hit=angle.getZ(target);
empty.room(x,z,0,1);
clipped.update(hit-2,720,1,true);
assert(angle.getZ(target)>flight.getW(target),'a ground block stops ignition above its roof');
empty.rebuild([]);
clipped.update(hit-1,720,1,true);
assert.equal(angle.getZ(target),hit,'clearing before contact permits an encounter');
empty.room(x,z,0,1);
clipped.update(hit+.2,720,1,true);
assert.equal(angle.getZ(target),hit,'a new block cannot put out a burning petal above it');
fx.update(100,720,1,true);
assert(!roses.visible&&!cinders.visible&&sparks.visible,'late matches retain only embers');
empty.rebuild([]);clipped.reset();clipped.update(0,720,1,true);
assert.ok(testScene.children[2].geometry.attributes.roof.array.every(y=>y===Math.fround(lavaY)));
console.log('Pass: opening petals, airborne cinders, ember contacts, coverage, layer changes and late joins');
