'use strict';
// Inner silhouette in the 1672 by 941 title painting. Use the same crop as
// the full canvas, including the off-centre crop on portrait displays.
function theatreMatte(w,h){
 const wide=w>=2.3*h,k=wide?h*1.3/941:Math.max(w/1672,h/941);
 const x=(w-1672*k)*(wide?1:w<=1.5*h?.66:.62),y=(h-941*k)*.4;
 const outline=`M 204 0 L 611 0 705 72 696 54 640 0 657 0 Q 709 77 779 123 Q 754 58 745 0 L 1273 0 L 1253 105 1289 0 L 1344 0 Q 1326 39 1271 98 L 1377 0 L 1437 0
 L 1401 103 1463 0 1522 0 Q 1433 125 1318 166 Q 1400 148 1521 18 L 1540 0
 L 1454 181 1423 246 Q 1414 261 1416 278 L 1414 281
 Q 1395 279 1397 295 L 1392 304 1395 324 1400 331 1423 370 1394 367
 1386 370 Q 1365 374 1356 399 L 1315 481 Q 1300 503 1290 553 L 1251 689
 1232 745 Q 1209 737 1187 734 Q 1254 775 1284 856 L 1346 941 L 1245 941
 Q 1202 869 1133 808 Q 1173 880 1183 941 L 1143 941 1095 870 1117 941
 1079 941 1070 892 1063 941 930 941 945 836 895 941 809 941 870 786
 Q 796 829 730 941 L 560 941 Q 681 868 731 795 Q 652 823 593 811
 L 476 715 Q 635 825 691 728 Q 598 832 380 560 L 328 496 449 544
 Q 345 480 219 387 L 315 327 484 358 Q 257 213 204 0 Z`;
 let axis=0;
 const hole=outline.replace(/\s+/g,' ').replace(/\d+/g,n=>((axis++%2?y:x)+Number(n)*k).toFixed(2));
 return {clip:'path(evenodd, "M0 0 H'+w+' V'+h+' H0 Z '+hole+'")',shift:Math.min(.18,Math.max(0,(x+996*k)/w-.5))}
}

function Theatre(view,home,matte,settings){
 let stage=null,failed=false,shift=0;
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 function resize(){
  const fit=theatreMatte(innerWidth,innerHeight);
  matte.style.clipPath=fit.clip;shift=fit.shift;stage?.arena?.resize()
 }
 function prepare(now){
  const world=new Sim.World(4,settings.skill),loading=new THREE.LoadingManager();
  const s={world,loading,started:now,build:buildArena(view,world,settings,loading,settings.count),time:0,last:0};
  loading.onLoad=()=>s.ready=true;
  loading.itemStart('stage');
  return s
 }
 function finish(s,arena){
  s.arena=arena;s.build=null;s.loading.itemEnd('stage');s.arena.resize()
 }
 function take(count,skill){
  home.classList.remove('live');
  const s=stage;stage=null;
  if(!s)return null;
  if(!s.arena)finish(s,finishArena(s.build));
  if(s.duel)s.duel.reset(count,skill);
  else s.world.roster(count,skill);
  return {world:s.world,arena:s.arena}
 }
 function discard(){
  if(stage)take(0,settings.skill).arena.dispose()
 }
 function draw(now){
  if(failed||document.hidden||home.hidden)return;
  try{
   if(!stage){stage=prepare(now);return}
   const s=stage;
   if(!s.arena){
    const it=s.build.next();
    if(it.done)finish(s,it.value);
    return
   }
   if(!s.ready||now<s.started+3000||still.matches||!settings.motion){home.classList.remove('live');s.last=0;return}
   if(now-s.last<1000/30-1)return;
   if(!s.duel)s.duel=TitleDuel(s.world,s.arena);
   const dt=s.last?Math.min(.1,(now-s.last)/1000):0,previous=s.time;
   s.last=now;s.time=(s.time+dt)%24;
   s.duel.draw(s.time,dt,previous>s.time?-1:previous,shift);
   home.classList.add('live')
  }catch(err){
   console.warn('Title performance unavailable',err);failed=true;
   home.classList.remove('live');stage?.arena?.dispose();stage=null
  }
 }
 return {draw,resize,take,discard}
}
if(typeof module!=='undefined')module.exports=theatreMatte;
