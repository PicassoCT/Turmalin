'use strict';
const assert=require('node:assert/strict');
const T=require('../Turmalin/dist/three.min.js');
const {fit,lens,crane,ledges,player}=require('../Turmalin/dist/theatre.js');
const duel=require('../Turmalin/dist/duel.js');
global.Sim=require('../Turmalin/dist/sim.js');
global.CombatRig=require('../Turmalin/dist/rig.js');

const camera=new T.PerspectiveCamera(54,1,.5,120);
lens(camera);
function pixel(p){
 const v=new T.Vector3(p.x,p.y,p.z).project(camera);
 return [410+435*(1+v.x),470.5*(1-v.y)]
}
function close(a,b){assert(Math.abs(a-b)<1e-6,a+' vs '+b)}
// Nominal shot before the crane move. The line of sight crosses the rear
// arch, not the midpoint of the screen or the midpoint of the 3D window.
camera.position.set(0,10,35);camera.updateMatrixWorld();
for(const p of ledges){
 const [x,y]=pixel(p);
 close(x,994+740*p.x/(35-p.z));close(y,290+880*(10-p.y)/(35-p.z))
}
for(const [w,h] of [[1672,941],[1024,768],[390,844],[2560,1080]]){
 const window=fit(w,h),scale=Math.max(w/1672,h/941);
 close(window.w/870,scale);close(window.h/941,scale);
 close(window.x+window.w*(994-410)/870,(w-1672*scale)*(w<=h?.66:.55)+994*scale);
 close(window.y+window.h/2,h/2)
}
const scene=new T.Scene(),update=duel(T,scene,ledges);
function snapshot(t){
 crane(camera,t);camera.updateMatrixWorld();update(t);
 return [camera.matrixWorld.toArray(),...scene.children.map(m=>Array.from(m.instanceMatrix.array.subarray(0,m.count*16)))]
}
const start=snapshot(0),finish=snapshot(24);
for(let k=0;k<start.length;k++){
 assert.equal(start[k].length,finish[k].length);
 start[k].forEach((value,i)=>close(value,finish[k][i]))
}
assert.notDeepEqual(start,snapshot(4.5));
// Use a stand-in for the browser's image loader. The geometry, shader
// uniforms, instancing and palette are the same ones used on screen.
const gantry=require('../Turmalin/dist/gantry.js'),stage=new T.Scene();
global.ArenaPierTexture='pier.jpg';
class Loader {
 load(name){assert.equal(name,'pier.jpg');return new T.Texture()}
}
const dress=gantry({...T,TextureLoader:Loader},stage,ledges);
assert(stage.children.length>0);
const cloth=stage.children.find(m=>m.material.uniforms?.phase);
dress(6);close(cloth.material.uniforms.phase.value,Math.PI/2);
dress(24);close(cloth.material.uniforms.phase.value,0);
for(const mesh of stage.children){
 assert(mesh.instanceMatrix.array.every(Number.isFinite));
 assert(mesh.count<=mesh.instanceMatrix.count)
}
const counts=new Set();
for(let frame=0;frame<24*30;frame++){
 const t=frame/30;
 crane(camera,t);camera.updateMatrixWorld();update(t);
 for(const d of ledges){
  const [x,y]=pixel(d);
  assert(x>565&&x<1220&&y>250&&y<690,'deck inside the opening')
 }
 for(const m of scene.children){
  assert(m.count<=m.instanceMatrix.count,'no dropped geometry');
  for(const a of [m.instanceMatrix,m.instanceColor]){
   assert(a.array.subarray(0,m.count*a.itemSize).every(Number.isFinite))
  }
 }
 counts.add(scene.children.reduce((sum,m)=>sum+m.count,0))
}
assert(counts.size>15,'moving weapons and effects');
// No graphics allocations behind dialogs, in reduced motion, or after
// the browser has already refused to create the title context.
const motion={matches:true};global.matchMedia=()=>motion;
let canvases=0;
global.document={createElement(){canvases++;return {
 setAttribute(){},getContext(){return null},remove(){},removeEventListener(){}
}}};
const title=player({}),opts={motion:true,quality:1};
title.show(0,opts,false);motion.matches=false;
title.show(100,opts,true);title.show(200,{...opts,motion:false},false);
assert.equal(canvases,0);
for(let i=0;i<30;i++)title.show(300+i*100,opts,false);
assert.equal(canvases,1);
console.log('Pass: off-axis title projection, 24-second duel, reduced motion and unavailable WebGL');
