'use strict';
// The flag follows the last highest roof, including after a layer payout.
// On a completely cleared board it is the only platform above the melt.
function ArenaSpiral(world,won,progress,motion=true){
 const {clamp,lavaY,R}=typeof module==='undefined'?Sim:require('./sim.js');
 const smooth=t=>t*t*(3-2*t);
 const ramp=(a,b,t)=>smooth(clamp((t-a)/(b-a),0,1));
 const q=clamp(won?progress:1-progress,0,1);
 const u=.22*q+.78*smooth(q),roof=world.entry;
 // Finish on the inside of the flag, even when it sits in a corner. The
 // camera clears the last roof before approaching the pole for the close-up.
 const turns=motion?(won?1.26:1):.16;
 const angle=Math.atan2(-roof.x,-roof.z)-turns*2*Math.PI*(1-u);
 const crest=ramp(.78,1,u),aim=ramp(.65,1,u);
 const radius=(R-5)*(1-crest)+14*crest;
 const x=roof.x*crest+Math.sin(angle)*radius,z=roof.z*crest+Math.cos(angle)*radius;
 const y=lavaY+1.15+8*u+(roof.y-lavaY-2)*ramp(.06,.8,u);
 const dx=roof.x*aim-x,dz=roof.z*aim-z;
 const yaw=Math.atan2(dx,-dz);
 const pitch=(won?.23:-.16)*Math.sin(Math.PI*u)-.24*(1-ramp(0,.15,u))+
  Math.atan2(roof.y+1.6-y,Math.hypot(dx,dz))*aim;
 // Slice the foreground like the builder view on dense boards. Keep the
 // whole lava surface in front of the near plane at the foot of the spiral.
 const near=.1+Math.min(14,(y-lavaY)*.84)*(1-crest);
 return {x,y,z,yaw,pitch,near,fov:(won?71:64)-18*crest}
}
if(typeof module!=='undefined')module.exports={ArenaSpiral};
