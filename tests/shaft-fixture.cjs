'use strict';
// Synthetic pressure fixture shared by the wire test and the CPU benchmark.
// Run in a standalone Node process. Never wire this setup into a live room.
function seed(){
 let v=20270101;
 Math.random=()=>((v=(Math.imul(1664525,v)+1013904223)>>>0)/4294967296)
}
function join(host,count=100){
 for(let i=0;i<count;i++)if(host.join(i,{name:'Pilot '+i,role:i%3,form:i%3})!==i)throw Error('Join '+i)
}
function build(w){
 // A shared 48 m roof. Combatants occupy opposite halves at the same height.
 for(let i=-2.5;i<3;i++)for(let j=-2.5;j<3;j++)w.room(i,j,0,0,0,1);
 w.updateLifts();
 w.goal=1e6;
 for(const p of w.players)place(w,p)
}
function place(w,p){
 w.spawn(p);
 const slot=p.id>>1;
 Object.assign(p,{x:((slot%10)-4.5)*3.2,y:8,z:(p.team?-1:1)*(3+Math.floor(slot/10)*3.2),
  shield:0,lock:600,lift:-1,ground:true})
}
function stage(w,t){
 // Re-enter immediately to maintain load, and exercise revision changes
 // away from the firing lane. Keep weapon rules, hit tests and damage live.
 for(const p of w.players)if(p.dead||p.y<7.5||Math.abs(p.x)>21||Math.abs(p.z)>21)place(w,p);
 if(t%120===30)w.room(3.5,3.5,0,1,0,2);
 if(t%120===90)w.collapse(c=>c[0]===3.5&&c[1]===3.5)
}
function command(id,t){
 return {seq:t,yaw:(id%2?Math.PI:0)+.16*Math.sin(.049*t+id),pitch:-.022,
  x:((Math.floor(t/24)+id)%2?1:-1),fire:true,ads:true}
}
module.exports={seed,join,build,stage,command};
