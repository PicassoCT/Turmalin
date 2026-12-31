'use strict';
// Transform two neighboring wall sockets into the same world coordinates.
// Local arm names stay with the asset. Gravity chooses the active pair.
function contactPose(a,b){
 let near=Math.abs(b.z-a.z-8)<.001&&Math.abs(a.x-b.x)<.001&&Math.abs(a.y-b.y)<.001;
 if(!near||[a,b].some(r=>Math.abs(Math.sin(r.angle*2))>.0001))return 'closed';
 return a.landing&&b.landing?'walk':'guard'
}
function raised(arm,angle,mode){
 const y=(arm.home.y-4)*Math.cos(angle)+arm.home.x*Math.sin(angle);
 return Math.abs(y)>1.5&&(mode==='walk'||mode==='guard'&&y>0)
}
if(typeof module!=='undefined')module.exports={contactPose,raised};
