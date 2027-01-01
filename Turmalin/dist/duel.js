'use strict';
// A 24-second choreography. Only the actors, room placements and cues
// are scripted. All geometry, lighting, poses and impacts belong to Arena.
function TitleDuel(w,arena){
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>x*x*(3-2*x);
 const fade=(a,b,t)=>ease(clamp((t-a)/(b-a)));
 const ledges=[[-4,16,4],[12,16,4],[-4,16,-12],[12,16,-12],[4,8,-4]]
 .map(([x,y,z])=>({x,y,z}));
 for(const [x,z,height,shape] of [
  [-20,-12,3,2],[28,-20,3,1],[20,-28,2,5],[-12,-20,2,4],
  [20,-12,1,6],[-12,4,1,0],[20,4,1,3],[4,-4,1,4],
  [-4,4,2,0],[12,4,2,6],[-4,-12,2,2],[12,-12,2,1]
 ]){
  for(let l=0;l<height;l++)w.room(x/8,z/8,l,+(x>4),0,shape)
 }
 w.updateLifts(w.baseTarget);
 // [time, deck, offset across, offset in depth, height of incoming arc]
 const routes=[
  [[0,0,2.9,.4],[1.7,0,2.9,.4],[2.5,0,.3,1.1],[3.28,0,.3,1.1],[4.05,0,3.75,-.7],
   [5.23,4,-.55,.3,2.94],[6.05,4,-.55,.3],[6.72,4,.85,.2],[7.65,4,.85,.2],[8.36,4,-1.06,-.94],
   [10.12,2,2.95,1,4.1],[11.55,2,2.95,1],[12.37,2,.48,.44],[14.6,2,.48,.44],[15.5,2,3.18,.75],
   [17.16,2,3.18,.75],[18.83,0,1.04,-.83,2.85],[19.71,0,1.04,-.83],[20.46,0,3.7,.9],[22.5,0,3.7,.9],[23.3,0,2.9,.4],[24,0,2.9,.4]],
  [[0,1,-2.23,.1],[.72,1,-2.23,.1],[1.55,1,.59,1.4],[2.96,1,.59,1.4],[3.94,1,-2.61,.2],
   [5.58,1,-2.61,.2],[6.48,1,.13,.8],[8.39,1,.13,.8],[9.3,1,-2.56,-.23],[10.85,1,-2.56,-.23],
   [11.61,1,-.55,-1.1],[13.19,3,-2.67,.51,3.45],[15.2,3,-2.67,.51],[15.95,3,-1.16,.83],
   [18.3,3,-1.16,.83],[19.17,3,-2.68,1.22],[21.45,3,-2.68,1.22],[22.9,1,-2.23,.1,2.44],[24,1,-2.23,.1]],
  [[0,2,-2.6,-.8],[3,2,-2.6,-.8],[4.2,2,-.1,-.7],[7.5,2,-.1,-.7],[8.65,2,-2.6,-.8],[24,2,-2.6,-.8]],
  [[0,3,.45,-.7],[6,3,.45,-.7],[7,3,-1.6,-.7],[10.6,3,-1.6,-.7],[11.7,3,.45,-.7],[24,3,.45,-.7]]
 ].map(route=>route.map(([time,i,x,z,arc])=>{
  const d=ledges[i];return {time,x:d.x+x,z:d.z+z,y:d.y,arc}
 }));
 const ducks=[
  [[1.18,2.04],[5.16,5.67],[10.07,10.57],[13.25,14.43],[18.8,19.55],[21.88,22.74]],
  [[.3,1.04],[2.42,3.22],[5.56,6.39],[10.05,10.88],[13.14,13.64],[18.05,18.84],[22.88,23.38]],
  [[1.59,3.84],[6.4,9.3],[11.03,15],[17,20.49],[22.47,23.84]],
  [[.86,2.4],[4.83,7.72],[9.09,11.6],[13.85,18.62],[20.3,22.39]]
 ];
 function motion(id,t){
  const path=routes[id];
  let i=1;while(i<path.length-1&&t>path[i].time)i++;
  const a=path[i-1],b=path[i],span=b.time-a.time,u=clamp((t-a.time)/span);
  const dx=b.x-a.x,dz=b.z-a.z,k=b.arc?u:ease(u);
  const air=b.arc?Math.sin(Math.PI*u):0;
  let duck=0;
  for(const [s,e] of ducks[id])duck+=fade(s,s+.19,t)*(1-fade(e-.21,e,t));
  const y=a.y+(b.y-a.y)*k+4*(b.arc||0)*u*(1-u);
  return {x:a.x+dx*k,y,z:a.z+dz*k,air,duck,v:b.arc?0:6*u*(1-u)*Math.hypot(dx,dz)/span,step:k*Math.hypot(dx,dz)*2.4}
 }
 // Alternate short Vesper bursts, long range crossfire and two grenades.
 const shots=[];
 function burst(id,at,n=3,mode='rifle'){
  for(let i=0;i<n;i++)shots.push({id,at:at+i*(id<2?.138:.25),mode,miss:i%3})
 }
 for(const t of [.1,2.52,5.66,7.37,10.66,12.35,14.4,16.42,19.68,21.1,23.19])burst(0,t);
 for(const t of [1.15,3.17,4.59,8.88,10.94,13.65,15.46,18.31,20.48,21.71])burst(1,t);
 for(const t of [.65,4.55,8.94,10.07,15.63,21.44])burst(2,t,2);
 for(const t of [2.18,6.24,8.14,12.4,19.35,22.76])burst(3,t,2);
 burst(1,6.89,1,'grenade');burst(1,16.16,1,'grenade');

 function draw(t,dt,previous,shift){
  w.t=t;w.rounds.length=0;
  for(const p of w.players){
   const a=motion(p.id,t),b=motion(p.id^1,t),dx=b.x-a.x,dz=b.z-a.z;
   const yaw=Math.atan2(dx,-dz),pitch=Math.atan2(b.y-a.y+.61*(a.duck-b.duck),Math.hypot(dx,dz));
   Object.assign(p,{x:a.x,y:a.y,z:a.z,step:a.step,yaw,pitch,vx:a.v,vz:0,crouch:a.duck>.45,
    shield:0,ground:a.air<.01,lift:-1,dash:a.air>.12?1:0,spiral:true,spin:70})
  }
  for(const {at,id,mode,miss} of shots){
   const age=t-at;
   if(age<0||age>1.05)continue;
   if(mode==='grenade'){
    const a=motion(id,at),b=motion(id^1,at+1),u=Math.min(1,age);
    if(age<1)w.rounds.push({type:6,team:id%2,uid:at,x:a.x+(b.x-a.x)*u,y:a.y+1.4+(b.y-a.y-1.1)*u+15*u*(1-u),
     z:a.z+(b.z-a.z)*u,vx:b.x-a.x,vy:b.y-a.y-1.1+15-30*u,vz:b.z-a.z,life:5,owner:id});
    else if(previous<at+1)arena.event(['bang',b.x,b.y+.3,b.z,'mine'],-2);
   }else if(previous<at){
    const p=w.players[id],q=w.players[id^1];
    arena.event(['shot',id,q.x,miss?q.y+.08:q.y+1,q.z+miss*.46,false,0,3,80,p.x,p.y+1.55,p.z,true],-2)
   }
  }
  const theta=t*Math.PI/12,x=4+3.1*Math.sin(theta);
  arena.title({x,y:23+1.2*Math.sin(theta),z:21+1.5*Math.cos(theta),yaw:Math.atan2(4-x,20),
   pitch:-.44-.06*Math.sin(theta),fov:48,shift},dt)
 }
 function reset(count,skill){
  w.players.length=0;w.t=0;w.rounds.length=0;w.rebuild([]);
  w.revision=w.serial=0;
  w.updateLifts(0,[Sim.rimY,Sim.rimY],[0,0]);
  for(const b of w.lifts)b.dy=b.dx=b.dz=0;
  w.roster(count,skill);
  arena.finishTitle()
 }
 return {draw,reset}
}
if(typeof module!=='undefined')module.exports=TitleDuel;
