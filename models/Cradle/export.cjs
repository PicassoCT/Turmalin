'use strict';
// Export the same untessellated sections as the WebGL renderer. Cages
// live in local space so repeated cells share their editable base object.
const fs=require('node:fs'),path=require('node:path');
const T=require('../../Turmalin/dist/three.min.js'),C=require('../../Turmalin/dist/cradle.js');
const {pods,groups}=C.design();
const lines=['TM_CRADLE_1'],names=[],masters=new Map();
const axes=new T.Matrix4().makeRotationX(Math.PI/2);
const num=v=>{if(!Number.isFinite(v)||Math.abs(v)>24)throw Error('Range');return +v.toFixed(6)};
function matrix(m){
 const a=axes.clone().multiply(m).multiply(axes.clone().invert()).elements;
 return [0,1,2,4,5,6,8,9,10,12,13,14].map(i=>num(a[i])).join(' ')
}
const xyz=v=>[v.x,-v.z,v.y].map(num).join(' ');
function slab(group,name,mat,x,y,z,w,h,d){
 const rings=[y,y+h].map(v=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>new T.Vector3(x+i*w*.5,v,z+j*d*.5)));
 (groups[group]||=[]).push({name,mat,rings})
}
slab('Deck','Basalt','rock',0,-.7,0,19,.7,10);
for(const s of [-1,1]){
 slab('Deck','Jamb','temple',s*6.11,0,-4.35,6.78,6.6,.94);
 slab(s<0?'West':'East','Slate','rock',0,0,0,2.704,4.514,.38);
}
slab('Deck','Lintel','temple',0,4.52,-4.35,5.44,2.08,.94);
for(const [group,items] of Object.entries(groups)){
 const sets=[];
 for(const a of items){
  const rings=a.rings||C.sections(T,a,true),k=rings[0].length;
  const curves=[];
  function spline(pts,closed){
   const data=pts.map(xyz);
   if(new Set(data).size!==pts.length)throw Error('Singular section '+a.name);
   curves.push([+closed,pts.length,...data].join(' '))
  }
  for(const row of rings)spline(row,!a.half);
  const mid=row=>row.reduce((p,v)=>p.add(v),new T.Vector3()).multiplyScalar(1/k);
  for(let i=0;i<k;i++){
   const rail=rings.map(r=>r[i]);
   if(!a.loop&&!a.half)rail.unshift(mid(rings[0])),rail.push(mid(rings.at(-1)));
   spline(rail,!!a.loop);
  }
  const linear=!!a.rings;
  let bucket=sets.find(b=>b.mat===a.mat&&b.linear===linear&&b.curves.length+curves.length<200);
  if(!bucket){bucket={id:group+'_'+a.name+'_'+sets.length,mat:a.mat,linear,curves:[]};sets.push(bucket)}
  bucket.curves.push(...curves)
 }
 masters.set(group,sets);
}
const all=[...masters.values()].flat();
lines.push(all.length);
for(const {id,mat,curves,linear} of all){
 const [tile,c]=C.finishes[mat];
 const opacity=mat==='lens'?18:mat==='honey'?23:100,glow=tile===-1?96:tile===-6?68:tile===-2?19:5;
 const map=tile===-4?'idol':tile===-5?'basalt':tile>=0?'relic':'clear';
 lines.push(id,[mat,c>>16,(c>>8)&255,c&255,glow,opacity,map,tile,+linear].join(' '),curves.length,...curves)
}
const copies=[];
function place(group,label,transform){
 for(const {id,mat} of masters.get(group)){
  const name='TM_Cradle_'+label+'_'+id;
  copies.push([all.findIndex(b=>b.id===id)+1,name,label,matrix(transform)].join(' '));
  names.push(name+' '+mat)
 }
}
for(const label of ['Deck','Vault','Awakening','Seal','West','East']){
 const hand=label==='West'?-1:label==='East'?1:0;
 place(label,label,new T.Matrix4().makeTranslation(hand*1.36,0,hand?-4.35:0))
}
pods.forEach((p,i)=>{
 const label='Egg'+String(i+1).padStart(2,'0')+'_'+p.kind;
 for(const set of ['Chalice',p.kind])place(set,label,C.matrix(T,p))
});
lines.push(copies.length,...copies);
fs.writeFileSync(path.join(__dirname,'Cradle.dat'),lines.join('\n')+'\n');
fs.writeFileSync(path.join(__dirname,'Cradle.nodes'),names.join('\n')+'\n');
console.log(all.length,'live surfaces,',copies.length,'placements,',pods.length,'sleepers')
