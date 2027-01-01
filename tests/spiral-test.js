'use strict';
const assert=require('node:assert/strict');
const {World,H,R,lavaY,aim}=require('../Turmalin/dist/sim.js');
const {ArenaSpiral:shot}=require('../Turmalin/dist/spiral.js');
function check(world,won,motion){
 const top=shot(world,won,won?1:0,motion),bottom=shot(world,won,won?0:1,motion);
 assert(bottom.y>lavaY&&bottom.y<lavaY+2&&bottom.pitch<0,'lava skimming shot');
 assert(top.y>world.entry.y&&top.y<world.entry.y+H,'arrive one camera height above the roof');
 const ray=aim(top.yaw,top.pitch),t=(world.entry.y+1.6-top.y)/ray.y;
 assert(t>top.near);
 assert(Math.hypot(top.x+ray.x*t-world.entry.x,top.z+ray.z*t-world.entry.z)<1e-5,'frame the flag on the actual winning roof');
 let prev=shot(world,won,0,motion),turn=0;
 for(let i=1;i<=240;i++){
  const p=shot(world,won,i/240,motion);
  assert(Object.values(p).every(Number.isFinite));
  assert(Math.max(Math.abs(p.x),Math.abs(p.z))<R&&p.near>0);
  assert(won?p.y>prev.y:p.y<prev.y,'no altitude reversal');
  const diff=p.yaw-prev.yaw,step=Math.atan2(Math.sin(diff),Math.cos(diff));
  assert(Math.abs(step)<.1,'continuous bearing, including the close approach');
  turn+=step;prev=p
 }
 assert((won?-turn:turn)>(motion?5:.5));
 if(!motion)assert(Math.abs(turn)<1.1,'reduced motion arc')
}
const world=new World(2);
for(const steps of [[],[[-.5,1.5,0]],[[4.5,-4.5,31]],[[-4.5,.5,31]],[]]){
 if(!steps.length)world.rebuild([]);
 for(const cell of steps)world.room(...cell,0,0,2);
 const before=JSON.stringify([world.t,world.cells,world.entry,world.score]);
 for(const won of [false,true])for(const motion of [false,true])check(world,won,motion);
 assert.equal(JSON.stringify([world.t,world.cells,world.entry,world.score]),before)
}
console.log('Pass: victory and defeat spirals, empty and full-height shafts, roof framing and reduced motion');
