'use strict';
// Local axes are X, Y (up), Z. The design grid is centered on the cube.
const Cross=(()=>{
 const R=4,A=R/3,B=3.625,T=R-B,M=(B+A)/2,span=B-A;
 const names=['West','East','Base','Crown','North','South'];
 const axes=['x','y','z'];
 const vector=(a,n)=>[0,1,2].map(i=>i===a?n:0);
 const faces=[],shell=[],panels=[];
 for(let i=0;i<6;i++){
 const n=i>>1,s=i%2?1:-1,u=n===0?2:0,v=n===1?2:1;
 const face={i,name:names[i],n,s,u,v,dir:vector(n,s),arms:[]};
 faces.push(face);
 function rect(x,y,w,h,depth=(R+B)/2,thickness=T){
 let c=[],d=[];c[n]=depth*s;c[u]=x;c[v]=y;d[n]=thickness;d[u]=w;d[v]=h;
 return {face:i,c,d,kind:n===1?s<0?'floor':'roof':'wall'}
 }
 // Edge beams are shared by perpendicular faces. Corners stop at the reveal.
 for(let sign of [-1,1]){
 if(n===1){shell.push(rect(0,sign*(R+B)/2,8,T),rect(sign*(R+B)/2,0,T,2*B))}
 if(n===0)shell.push(rect(sign*(R+B)/2,0,T,2*B));
 for(let k of [-1,1])shell.push(rect(sign*M,k*M,span,span))
 }
 for(let arm=0;arm<4;arm++){
 const side=arm<2,sign=arm%2?1:-1;
 let p=side?rect(sign*M,0,span,2*A):rect(0,sign*M,2*A,span);
 Object.assign(p,{arm,name:face.name+'_'+['Left','Right','Lower','Upper'][arm],slide:side?v:u});
 panels.push(p);face.arms.push(p)
 }
 }
 function leaf(p,sign,open){
 let c=p.c.slice(),d=p.d.slice(),a=p.slide;
 d[a]=A;c[a]=sign*A*(.5+open);
 return {c,d}
 }
 return {R,A,B,T,M,span,faces,shell,panels,axes,leaf}
})();
if(typeof module!=='undefined')module.exports=Cross;
