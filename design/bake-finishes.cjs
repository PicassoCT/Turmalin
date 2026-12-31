'use strict';
// Offline bake for the four material studies in finishes/metals.png.
// Coordinates follow the loft: u around a section, v along the spine.
// Each tile has an 8 pixel guard band for filtering at a distance.
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('fs'),path=require('path');
const size=512,edge=8,W=size*4;
const clamp=t=>Math.max(0,Math.min(1,t));
const line=(x,w)=>clamp(1.5-Math.abs(x)/w);
const mix=(a,b,t)=>a+(b-a)*t,TAU=2*Math.PI;
async function bake(){
 const source=await loadImage(path.join(__dirname,'finishes/metals.png'));
 const swatches=[],c=createCanvas(size,size),ctx=c.getContext('2d');
 for(let i=0;i<4;i++){
 let h=source.width/2;
 ctx.drawImage(source,h*(i%2)+5,h*(i>>1)+5,h-10,h-10,0,0,size,size);
 swatches.push(ctx.getImageData(0,0,size,size).data)
 }
 const canvases=Array.from({length:3},()=>createCanvas(W,W));
 const [albedo,normals,property]=canvases.map(c=>c.getContext('2d'));
 for(let tile=0;tile<16;tile++){
 let family=tile%4,style=tile>>2;
 let base=albedo.createImageData(size,size),nm=normals.createImageData(size,size),rm=property.createImageData(size,size);
 let heights=new Float32Array(size*size);
 const S=swatches[family],B=swatches[1],M=swatches[0];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 let i=y*size+x,k=i*4,u=clamp((x-edge)/(size-edge*2)),v=clamp(1-(y-edge)/(size-edge*2));
 // Reflect around the inner seam where the spline closes.
 let ix=Math.round((.5-.485*Math.cos(u*TAU))*495),iy=Math.round((1-v)*493)+8;
 let p=(iy*size+ix)*4;
 const q=(((iy+167)%size)*size+ix)*4;
 let gr=(M[p+1]-68)/54,gl=(B[p+1]-92)/95;
 let grain=Math.sin(x*63.1+y*24.4)*Math.sin(y*122.9-x*.72);
 let copper=0,cut=0,wear=0,rim=0,cavity=0,relief=0;
 let metallic=[.62,.73,.11,.21][family],rough=[.43,.37,.49,.25][family];
 let e=Math.min(v,1-v),a=Math.abs(u-.5)*2,b=Math.abs(a-.5);
 if(style===1){
 // Fitted stepped pauldrons. Lower corners turn up into a brass lip.
 const hem=.211+.099*Math.pow(Math.sin(Math.PI*a),2)+.012*Math.cos(a*TAU*4);
 const seam=v-hem,axis=Math.min(a,1-a),spine=axis+.115*Math.abs(v-.54);
 const arch=v-.75+.16*Math.sin(a*Math.PI)**2;
 const groove=b-.32+.118*Math.cos(v*Math.PI*2);
 rim=Math.max(line(seam,.013),line(arch,.008),line(spine-.068,.008)*line(v-.53,.123));
 cut=Math.max(line(seam-.034,.009),line(seam+.025,.011),line(arch+.022,.011),line(groove,.008)*line(v-.49,.12));
 copper=Math.max(rim,.81*line(seam-.059,.004),line(arch+.049,.004));
 // Round rivets with countersunk collars and incised centre medallion.
 const pin=Math.hypot((axis-.148)*1.6,v-hem-.11);
 copper=Math.max(copper,line(pin,.019),line(pin-.036,.003));
 cut=Math.max(cut,line(pin-.025,.008));
 cavity=.59*clamp(1-(v-.11)*8)+.45*clamp((v-.78)*5);
 if(family===3){copper*=.55;cut*=.42;cavity*=.6}
 }else if(style===2){
 // Gilt rails, raised ribs and recessed channels along the barrel.
 const stripe=Math.abs(((u*4+.5)%1)-.5);
 const scute=stripe-.218+.112*Math.sin(Math.PI*v)**2+.048*Math.cos(TAU*2*v);
 const lineEnd=e-.149+.063*Math.cos(u*TAU*4);
 const w=clamp((e-.047)*14);
 copper=Math.max(line(scute,.022)*w,line(e-.038,.013),line(lineEnd,.006)*.86);
 cut=Math.max(line(scute-.052,.029)*w,line(stripe-.454,.026)*w,line(e-.062,.01),line(lineEnd-.016,.008));
 wear=line(stripe,.033)*w;
 cavity=.37*clamp(1-e*16);
 relief=.47*Math.cos(stripe*TAU)*w;
 }else if(style===3){
 if(family===0){
 // Woven undersuit and wrapped grips.
 let braid=Math.sin((v*34+u*52)*TAU)*Math.sin((v*34-u*52)*TAU);
 relief=.24*braid;cut=.22*(1-braid)+.61*line(Math.sin(v*11*Math.PI),.085);
 rough=.75;metallic=.08
 }else if(family===1){
 copper=Math.max(line(e-.098,.019),line(e-.167,.005));
 cut=line(e-.126,.014);
 cavity=.32
 }else if(family===2){
 // Fang. The long bevel and fuller converge on a single point.
 const fillet=Math.abs(u-.62)+Math.pow(v,7)*.07;
 rim=line(fillet-.074,.013);
 copper=Math.max(rim,line(fillet-.102,.004),line(Math.abs(u-.62)+.47*Math.abs(v-.182)-.054,.008));
 cut=Math.max(line(fillet-.044,.009),line(e-.061,.006));
 wear=.75*clamp((.36-u)*5)+.73*clamp((u-.92)*12);
 cavity=.24*line(fillet,.067);metallic=.76;rough=.29
 }else{
 // Dark shoulder cloth with a narrow embroidered hem.
 copper=Math.max(line(e-.06,.011),line(e-.095,.005));
 cut=.18+.19*Math.sin(u*TAU*88)*Math.sin(v*TAU*104);
 cavity=.54;metallic=.06;rough=.82
 }
 }
 if(style===0){cavity=.16*clamp(1-e*18);wear=.36*line(e-.027,.013)}
 // Bronze showing through tiny worn patches and dark oxide in recessed lines.
 let bright=clamp((gr-.65)*1.16+grain*.14),patina=clamp(gl*.71+.5);
 const chip=clamp((bright-.57)*1.82);
 copper=clamp(copper+chip*(family===0?.37:.12));cut=clamp(cut*(1-chip));
 let polish=clamp(.65*wear+bright*.52+.21*rim+.37*copper);
 for(let j=0;j<3;j++){
 let t=S[p+j],m=[1.29,1.22,1.04,.93][family];
 let paint=(t-([69,100,216,120][family]))*[1.47,1.15,1.54,1.1][family]+[87,139,220,117][family];
 if(tile===14)paint=138+gr*43+(t-213)*.51;
 if(tile===15)paint=M[p+j]*.77;
 if(tile===12)paint*=.64;
 let gleam=[218,157,83][j]+gl*55;
 paint=mix(paint,gleam,copper);
 paint=mix(paint,[244,225,199][j],.43*polish);
 paint*=1-.76*cut;
 base.data[k+j]=paint*(1-cavity)+grain*3
 }
 heights[i]=.32*gr+.13*grain+.52*copper+.36*rim-.83*cut+relief+.31*wear+([.15,.85,.58,.51][family])*(S[p+1]-[69,91,210,120][family])/72;
 rm.data[k]=255;rm.data[k+1]=255*clamp(rough+.17*cut+.1*cavity-.11*gr-.14*polish);
 rm.data[k+2]=255*clamp(mix(metallic,.78,copper)-cut*.26+polish*.13);
 base.data[k+3]=nm.data[k+3]=rm.data[k+3]=255
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const i=y*size+x,k=i*4;
 const h=(dx,dy)=>heights[Math.max(0,Math.min(size-1,y+dy))*size+Math.max(0,Math.min(size-1,x+dx))];
 let dx=.66*(h(-1,0)-h(1,0))+.26*(h(-2,0)-h(2,0)),dy=.66*(h(0,1)-h(0,-1))+.26*(h(0,2)-h(0,-2)),d=127/Math.hypot(dx,dy,1);
 nm.data[k]=128+dx*d;nm.data[k+1]=128+dy*d;nm.data[k+2]=128+d
 }
 [albedo,normals,property].forEach((a,i)=>a.putImageData([base,nm,rm][i],family*size,style*size))
 }
 canvases.forEach((c,i)=>fs.writeFileSync(path.join(__dirname,'../Turmalin/dist/relic'+['','-normal','-mr'][i]+'.jpg'),c.toBuffer('image/jpeg',[93,94,90][i])))
}
bake().catch(e=>{console.error(e);process.exit(1)});
