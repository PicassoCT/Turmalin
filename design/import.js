'use strict';
// GLB 2.0 importer for one original, static Turmalin room. No runtime network fetch.
const fs=require('fs'),path=require('path'),T=require('../Turmalin/dist/three.min.js'),assert=require('assert');
const target=path.resolve(__dirname,'../Turmalin/dist/room.js');
function pack(data){
 assert(data.toString('utf8',0,4)==='glTF'&&data.readUInt32LE(4)===2,'Export as binary glTF 2.0');
 const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
 assert(!(doc.extensionsUsed||[]).some(e=>/draco|meshopt|basisu|instancing/i.test(e)),'Use uncompressed meshes and PNG/JPEG textures');
 for(let resource of [...doc.buffers,...doc.images||[]])assert(!resource.uri||resource.uri.startsWith('data:'),'Embed all dependencies in the GLB');
 const boxes=[];let art=0;
 function visit(index,parent,level){
 assert(level<100,'Invalid scene hierarchy');
 const n=doc.nodes[index],transform=new T.Matrix4();
 if(n.matrix)transform.fromArray(n.matrix);
 else transform.compose(new T.Vector3(...n.translation||[0,0,0]),new T.Quaternion(...n.rotation||[0,0,0,1]),new T.Vector3(...n.scale||[1,1,1]));
 transform.premultiply(parent);
 if(n.mesh!==undefined){
 const name=n.name||'';
 const bounds=new T.Box3();
 for(let p of doc.meshes[n.mesh].primitives){
 let a=doc.accessors[p.attributes.POSITION];
 assert(a.min&&a.max,'Export position bounds');
 bounds.union(new T.Box3(new T.Vector3(...a.min),new T.Vector3(...a.max)).applyMatrix4(transform))
 }
 const min=bounds.min,max=bounds.max;
 assert(min.x>=-4.01&&min.z>=-4.01&&min.y>=-.02&&max.x<=4.01&&max.z<=4.01&&max.y<=7.63,'Outside 8 × 7.62 × 8 interior: '+name);
 if(name.startsWith('COL_')){
 assert(!n.children||!n.children.length,'Collision nodes must be leaves');
 assert((min.x>=1.2||max.x<=-1.2)&&(min.z>=1.2||max.z<=-1.2),'Keep both central 2.4 m lanes open: '+name);
 let c=bounds.getCenter(new T.Vector3()),s=bounds.getSize(new T.Vector3());assert(Math.min(s.x,s.y,s.z)>.001);
 boxes.push(['wall',...[c.x,max.y,c.z,s.x,s.y,s.z].map(v=>Math.round(v*10000)/10000)])
 }else art++
 }
 for(let child of n.children||[])visit(child,transform,level+1)
 }
 for(let i of doc.scenes[doc.scene||0].nodes)visit(i,new T.Matrix4(),0);
 assert(art&&boxes.length,'Include visible meshes plus separate hidden collision proxies named COL_*');
 return {version:'room-'+Date.now().toString(36),boxes,glb:data.toString('base64')}
}
if(require.main===module){
 let file=process.argv[2];assert(file,'Usage: node design/import.js path/to/room.glb or --reset');
 if(file==='--reset')fs.copyFileSync(path.join(__dirname,'cross/default.js'),target);
 else{
 let spec=pack(fs.readFileSync(file));
 fs.writeFileSync(target,"const RoomAsset="+JSON.stringify(spec)+";\nif(typeof module!=='undefined')module.exports=RoomAsset;\n");
 console.log('Room installed with '+spec.boxes.length+' collision boxes. Restart the server and reload all clients.')
 }
}
module.exports=pack;
