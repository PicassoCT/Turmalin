'use strict';
// Asset checks only. No game, renderer or WebGL context is started.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../Turmalin/dist/three.min.js'),C=require('../Turmalin/dist/cradle.js');
const {pods,groups}=C.design();
assert.equal(pods.length,38);
assert.deepEqual(pods.slice(3,6).map(p=>p.kind),['Human','Android','Galerta']);
for(const {kind} of pods)assert.ok(groups[kind]);
const seen=new Set(),bounds={};
for(const [name,items] of Object.entries(groups)){
 const box=bounds[name]=new T.Box3();
 for(const {g} of C.geometry(T,items,(id,u,v)=>[u,v])){
  const n=g.getAttribute('position').count;
  assert.ok(g.index.count>0&&g.index.count%3===0);
  assert.ok(g.index.array.every(i=>i>=0&&i<n));
  for(const a of Object.values(g.attributes)){
   assert.equal(a.count,n);assert.ok(a.array.every(Number.isFinite));
  }
  g.computeBoundingBox();box.union(g.boundingBox);
 }
}
for(const side of ['West','East']){
 assert.ok(bounds[side].min.x> -1.36&&bounds[side].max.x<1.36);
 assert.ok(bounds[side].max.y<4.52&&bounds[side].min.y>=0);
}
assert.ok(bounds.Awakening.min.y>2.55);
for(const p of pods){
 const b=bounds.Chalice.clone().applyMatrix4(C.matrix(T,p));
 assert.ok(b.min.y>3.7&&b.max.x<9.5&&b.min.x> -9.5);
}
// Assemble the material batches, exercising both door orientations, live
// motion and LOD without any I/O to a game server, GPU or browser.
const lifts=[new T.Group(),new T.Group()],leaves=[];
for(const lift of lifts)for(const x of [-1.36,1.36]){
 const leaf=new T.Group();lift.add(leaf);leaves.push({leaf,b:{x}})
}
const mat=new T.MeshBasicMaterial();
const change=C.mount(T,{lifts,leaves,team:i=>[0x51e9ff,0xff4d28][i],
 relicSurface:()=>mat,relicUV:(n,u,v)=>[u,v],shrine:mat,paving:mat,warmStone:m=>m});
for(const [id,lift] of lifts.entries()){
 const s=id?-1:1;
 const root=lift.getObjectByName('Cradle');
 const update=(x,y,z,q=1,god=false)=>change({x:x*s,y:y+72,z:s*(50+z)},{baseY:72,t:.28},god,q);
 function inventory(){
  const tally={};
  root.traverseVisible(o=>{if(o.isInstancedMesh){
   const key=o.name.replace('Far','');
   tally[key]=(tally[key]||0)+o.count;
   assert.ok(o.count<=o.instanceMatrix.count)
  }});
  return tally
 }
 const glass=root.getObjectByName('Chalice lens').material.uniforms;
 for(let form=0;form<3;form++){
  C.speaking({team:id,form,x:0,at:1,length:9},.95);
  update(0,0,0);assert.equal(glass.wake.value,0);
  C.speaking({team:id,form,x:0,at:1,length:9},1.6);
  update(0,0,0);assert.equal(glass.wake.value,1);
  const position=glass.livePod.value;
  const lit=pods.find(c=>position.x===c.x&&position.y===c.y&&position.z===c.z);
  assert.equal(lit.kind,['Human','Android','Galerta'][form]);
  C.speaking(null,0);update(0,0,0);assert.equal(glass.wake.value,0)
 }
 for(const q of [.55,1]){
  update(0,0,0,q);
  assert.equal(inventory()['Chalice lens'],38);
  assert.equal(inventory()['Android relic']+inventory()['Human relic']+inventory()['Galerta relic'],38);
  update(1.7,0,3.8,q);
  assert.equal(inventory()['Chalice lens'],38);
  update(0,4.41,-2.52,q);
  assert.ok(inventory()['Chalice lens']<38);
  update(0,0,0,q,true);assert.equal(root.visible,false);
  update(0,0,-49,q);assert.equal(root.visible,false)
 }
}
const dir=path.join(__dirname,'../models/Cradle');
for(const row of fs.readFileSync(path.join(dir,'Cradle.nodes'),'utf8').trim().split('\n')){
 const [name,material]=row.split(' ');
 assert.ok(!seen.has(name)&&C.finishes[material]);seen.add(name)
}
assert.equal(seen.size,591);
assert.ok(C.pulse(.044)>C.pulse(.281)&&C.pulse(.281)>C.pulse(.7));
console.log('Cradle geometry, leaf travel, clearance, instances, pulse and Max inventory passed.');
