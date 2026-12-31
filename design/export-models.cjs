'use strict';
// Run with node design/export-models.cjs. Export the same assembly and
// joint positions as the game. No renderer, network, or external module.
const fs=require('fs'),path=require('path'),vm=require('vm');
const T=require('../Turmalin/dist/three.min.js'),Sim=require('../Turmalin/dist/sim.js'),CombatRig=require('../Turmalin/dist/rig.js');
const dir=path.join(__dirname,'lineup/models');fs.mkdirSync(dir,{recursive:true});
const context=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(v,k)=>v[k]||(()=>{})});
const env={THREE:{...T,WebGLRenderer:class{setSize(){}},TextureLoader:class{load(){return new T.Texture()}}},
 Sim,CombatRig,innerWidth:1000,innerHeight:1000,devicePixelRatio:1,document:{createElement:()=>({getContext:()=>context})}};
const read=name=>fs.readFileSync(path.join(__dirname,'../Turmalin/dist/'+name+'.js'),'utf8');
vm.runInNewContext(read('circuit')+'\n'+read('render').replace('return {adapt,fatal:', 'return {fighter,adapt,fatal:'),env);
const w=new Sim.World(2),ar=env.Arena({},w,{quality:1,normals:false}),p=w.players[0];
function exportBody(name,j,draw,flat){
 const names=['Hips','Spine','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot'];
 const parents=[-1,0,1,1,1,3,4,5,6,0,0,9,10,11,12];
 for(let i=15;i<j.length;i++){names.push('Tendril_'+Math.floor((i-15)/4)+'_'+(i-15)%4);parents.push((i-15)%4?i-1:1)}
 const keys=j.map((_,i)=>i).filter(i=>!p.form||p.form!==2||i<9||i>=15);
 const nodes=keys.map(i=>{
 let b=parents[i],v=j[i].clone();if(b>=0)v.sub(j[b]);
 let out={name:names[i],translation:v.toArray()},kids=keys.filter(k=>parents[k]===i).map(k=>keys.indexOf(k));
 if(kids.length)out.children=kids;return out
 });
 const gl={asset:{version:'2.0',generator:'Turmalin 0.5.8'},scene:0,scenes:[{name,nodes:[0,nodes.length]}],nodes,accessors:[],meshes:[],materials:[],skins:[],animations:[],bufferViews:[],buffers:[]};
 const chunks=[];let offset=0;
 function add(arr,n=3,componentType=5126,bounds=false){
 let data=new ({5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[componentType])(arr);
 const raw=Buffer.from(data.buffer);
 let view=gl.bufferViews.push({buffer:0,byteOffset:offset,byteLength:raw.length})-1;chunks.push(raw);offset+=raw.length;
 let pad=(4-offset%4)%4;chunks.push(Buffer.alloc(pad));offset+=pad;
 let a={bufferView:view,count:arr.length/n,type:({1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'})[n],componentType};
 if(bounds){
 a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);
 for(let i=0;i<data.length;i++){let k=i%n;a.min[k]=Math.min(a.min[k],data[i]);a.max[k]=Math.max(a.max[k],data[i])}
 }
 return gl.accessors.push(a)-1
 }
 let inverse=[];
 for(let i of keys)inverse.push(...new T.Matrix4().makeTranslation(-j[i].x,-j[i].y,-j[i].z).elements);
 gl.skins.push({name:name+' rig',skeleton:0,joints:keys.map((_,i)=>i),inverseBindMatrices:add(inverse,16)});
 nodes.push({name,mesh:0,skin:0});
 // Embedded texture views make every rig portable. The gameplay and GLB
 // meshes share the UV layout and the same three maps.
 gl.images=[];gl.textures=[];
 for(const suffix of ['','-normal','-mr']){
 const bytes=fs.readFileSync(path.join(__dirname,'../Turmalin/dist/relic'+suffix+'.jpg'));
 const bufferView=gl.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;
 const pad=(4-bytes.length%4)%4;
 chunks.push(bytes,Buffer.alloc(pad));offset+=bytes.length+pad;
 const source=gl.images.push({bufferView,mimeType:'image/jpeg'})-1;
 gl.textures.push({source})
 }
 let primitives=[];
 for(let lit of [false,true]){
 let pos=[],norm=[],ids=[],bones=[],weights=[],color=[],uv=[];
 for(let a of draw){
 if((a.material===flat||!!a.material.userData.core)!==lit)continue;
 let g=a.geo.clone().applyMatrix4(a.m),base=pos.length/3,attr=g.attributes.position;
 let index=a.joint;
 if(index===undefined){
 let center=new T.Vector3().setFromMatrixPosition(a.m);
 index=keys.reduce((i,k)=>center.distanceToSquared(j[k])<center.distanceToSquared(j[i])?k:i,0)
 }
 let c=new T.Color(a.color);
 for(let k=0;k<attr.count;k++){
 let v=new T.Vector3().fromBufferAttribute(attr,k),normal=new T.Vector3().fromBufferAttribute(g.attributes.normal,k);
 if(normal.length()<.001)normal.set(0,1,0);
 if(!lit)uv.push(g.attributes.uv.getX(k),1-g.attributes.uv.getY(k));
 pos.push(v.x,v.y,v.z);norm.push(...normal.normalize().toArray());
 bones.push(keys.indexOf(index),0,0,0);weights.push(1,0,0,0);color.push(...c.toArray())
 }
 if(g.index)for(let k of g.index.array)ids.push(k+base);else for(let k=0;k<attr.count;k++)ids.push(base+k)
 g.dispose()
 }
 let material=gl.materials.push(lit?
 {name:'Team light',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.28},extensions:{KHR_materials_unlit:{}}}:
 {name:'Inlaid armor',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.79}})-1;
 gl.extensionsUsed=['KHR_materials_unlit'];
 primitives.push({material,indices:add(ids,1,pos.length/3>65535?5125:5123),attributes:{
 ...(lit?{}:{TEXCOORD_0:add(uv,2)}),POSITION:add(pos,3,5126,true),NORMAL:add(norm),COLOR_0:add(color),JOINTS_0:add(bones,4,5123),WEIGHTS_0:add(weights,4)}})
 }
 gl.meshes.push({name,primitives});
 for(let walk of [false,true]){
 let duration=walk?1.12:3.2,anim={name:walk?(p.form===2?'Drift':'Stride'):'Idle',channels:[],samplers:[]};
 let t=Array.from({length:25},(_,i)=>i*duration/24),input=add(t,1,5126,true);
 for(let i of keys){
 let axis=i===0?'translation':'rotation',values=[];
 for(let time of t){
 let a=time/duration*Math.PI*2,wave=Math.sin(a),s=i%2?1:-1;
 if(!i){values.push(j[0].x,j[0].y+wave*(p.form===2?.046:.009),j[0].z);continue}
 let angle=0,roll=0;
 if(i===1)angle=.019*wave;
 if(i===2)roll=.034*wave;
 if(i>=3&&i<=4)angle=wave*s*(walk?.31:.047);
 if(i>=9&&i<=10&&walk)angle=-.48*wave*s;
 if(i>=11&&i<=12&&walk)angle=-.53*Math.max(0,Math.cos(a)*s);
 if(i>=15)roll=(walk?.24:.12)*Math.sin(a+i*.59);
 values.push(...new T.Quaternion().setFromEuler(new T.Euler(angle,0,roll)).toArray())
 }
 let sampler=anim.samplers.push({input,output:add(values,i?4:3),interpolation:'LINEAR'})-1;
 anim.channels.push({sampler,target:{node:keys.indexOf(i),path:axis}})
 }
 gl.animations.push(anim)
 }
 gl.buffers.push({byteLength:offset});
 let json=Buffer.from(JSON.stringify(gl)),body=Buffer.concat(chunks);
 json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
 function header(...a){return Buffer.from(new Uint32Array(a).buffer)}
 let glb=Buffer.concat([header(0x46546c67,2,28+json.length+body.length,json.length,0x4e4f534a),json,header(offset,0x004e4942),body]);
 fs.writeFileSync(path.join(dir,name+'.glb'),glb);
 console.log(name,keys.length,'bones',glb.length,'bytes')
}
for(let form=0;form<3;form++){
 const name=['Human','Android','Galerta'][form];
 Object.assign(p,{form,team:form?0:1,role:form?1:0,x:0,y:0,z:0,pitch:0,yaw:Math.PI,shield:0});
 ar.fighter(p,null,true,(j,draw,flat)=>exportBody(name,j,draw,flat))
}
