// Run with Node and ImageMagick when the source tiles change.
// Encode OpenGL tangent-space normals from three scales of height variation.
'use strict';
const dist=require('path').join(__dirname,'../Turmalin/dist/');
const {execFileSync}=require('child_process');
const convert=(args,input)=>execFileSync('convert',args,{input,maxBuffer:16000000});
function bake(name,strength){
 const size=1024, n=size*size, h=convert([dist+name+'.jpg','-colorspace','Gray','-depth','8','gray:-']);
 if(h.length!==n)throw Error('Expected 1024-square albedo');
 const normals=Buffer.alloc(n*3);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const z=(i,j)=>h[Math.min(1023,Math.max(0,i))+size*Math.min(1023,Math.max(0,j))];
  let u=0,v=0;
  for(let d of [1,3,8]){
   let a=z(x-d,y-d),b=z(x+d,y-d),c=z(x-d,y+d),e=z(x+d,y+d);
   let k=strength/(1020*Math.sqrt(d));
   u+=k*(a+c-b-e+2*(z(x-d,y)-z(x+d,y)));
   v+=k*(c+e-a-b+2*(z(x,y+d)-z(x,y-d)));
  }
  let s=127.5/Math.hypot(u,v,1),p=3*(y*size+x);
  normals[p]=Math.round(127.5+s*u);normals[p+1]=Math.round(127.5+s*v);normals[p+2]=Math.round(127.5+s)
 }
 convert(['-size','1024x1024','-depth','8','rgb:-','-quality','92','-sampling-factor','4:4:4',dist+name+'-normal.jpg'],normals)
}
bake('basalt',1.65);bake('idol',1.8);
