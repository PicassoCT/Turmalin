'use strict';
// Generate fixed, inert coordinate data for the Max 2018 Surface workflow.
const fs=require('fs'),path=require('path'),vm=require('vm');
const T=require('../Turmalin/dist/three.min.js'),Sim=require('../Turmalin/dist/sim.js'),CombatRig=require('../Turmalin/dist/rig.js'),V=T.Vector3;
const dir=path.join(__dirname,'lineup/max');fs.mkdirSync(dir,{recursive:true});
const context=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(v,k)=>v[k]||(()=>{})});
let parts=[],enabled=false;
function record(a){if(enabled)parts.push(...a)}
const env={THREE:{...T,WebGLRenderer:class{setSize(){}},TextureLoader:class{load(){return new T.Texture()}}},Sim,CombatRig,record,innerWidth:1000,innerHeight:1000,devicePixelRatio:1,document:{createElement:()=>({getContext:()=>context})}};
const read=name=>fs.readFileSync(path.join(__dirname,'../Turmalin/dist/'+name+'.js'),'utf8');
let src=read('render').replace('return {adapt,fatal:', 'return {armory,fighter,gun,weapon,fang,feast,take:()=>{let a=stash;stash=[];return a},flat,cuirass,crown,bladeGeo,spine,adapt,fatal:')
.replace('feast((k+2+(s<0?1:0))%3);bake(bay);','')
.replace('if(socket&&Sim.dist(camera.position,p)<(qualityFactor<.8?7:12)){','if(socket){stash.push({socket});return} if(false){')
.replace(/ rod\(\[-\.47[^]+?(?= rod\(\[\.04,-\.23)/,'')

.replace(' bake(muzzle);',' stash=[];')
.replace(' // Articulated lumbar chain',' stash=[];\n // Articulated lumbar chain')
.replace(' // Low offering table',' return;\n // Low offering table')
.replace('for(let i=1;i<=count;i++)rod(path[i-1].toArray(),path[i].toArray(),diam*(1-taper*(i-1)/count),c)','stash.push({curve:path,diam,taper,color:c})');
vm.runInNewContext(read('circuit')+'\n'+src,env);
const w=new Sim.World(2),ar=env.Arena({},w,{quality:1,normals:false}),p=w.players[0];
function cage(a){
 const line=[],rings=[];
 function revolve(rows,count=8){
 for(let [y,rx,rz=rx,keel=0] of rows){
 let row=[];
 for(let i=0;i<count;i++){
 let t=i/count*2*Math.PI,z=-Math.cos(t),f=Math.max(0,-z)**6;
 row.push(new V(rx*Math.sin(t),y-keel*f,rz*z*(keel?1+.16*f:1)))
 }
 rings.push(row)
 }
 }
 let g=a.geo&&a.geo.userData.source||a.geo;
 if(a.rings)rings.push(...a.rings);
 else if(a.curve){
 let frames=new T.CatmullRomCurve3(a.curve).computeFrenetFrames(a.curve.length-1,false);
 a.curve.forEach((v,i)=>{
 let r=.5*a.diam*(1-a.taper*i/a.curve.length);
 rings.push(Array.from({length:6},(_,k)=>v.clone().addScaledVector(frames.normals[i],r*Math.cos(k*Math.PI/3)).addScaledVector(frames.binormals[i],r*Math.sin(k*Math.PI/3))))
 })
 }else if(g.userData.bell){
 for(let j=1;j<=10;j++){
 const row=[];
 for(let i=0;i<60;i+=2)row.push(new V().fromBufferAttribute(g.attributes.position,Math.floor(i/20)*231+j*21+i%20));
 rings.push(row)
 }
 }else if(g===ar.cuirass||g===ar.crown){
 revolve(g===ar.cuirass?[[-.37,.42,.45,.18],[-.29,.49,.5,.16],[.27,.5,.49,.01],[.46,.39,.39,0]]:[[-.38,.49,.49,.048],[-.25,.5,.5,.038],[.14,.425,.421,.01],[.38,.265,.27,0]])
 }else if(g===ar.bladeGeo){
 for(let [t,l,r] of ar.spine){
 const width=Math.max(.001,r-l),mid=r-width*.5,edge=l===r?.001:.023;
 rings.push([new V(r-width,t,0),new V(mid,t,edge),new V(r,t,0),new V(mid,t,-edge)])
 }
 }else if(g.type==='BoxGeometry'){
 for(let y of [-.5,.5])rings.push([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,z])=>new V(x,y,z)))
 }else if(g.type==='SphereGeometry')revolve([[-.462,.191],[-.353,.353],[0,.5],[.353,.353],[.462,.191]]);
 else if(g.type==='ConeGeometry')revolve([[-.5,.5],[.46,.02]],6);
 else if(g.type==='CylinderGeometry')revolve([[-.5,.5],[.5,.5]],8);
 else if(g.type==='LatheGeometry')revolve(g.parameters.points.map(v=>[v.y,Math.max(.009,v.x)]));
 else if(g.type==='TorusGeometry'){
 for(let i=0;i<12;i++){
 let pts=[];for(let j=0;j<4;j++){let v=Math.PI*j/2,u=Math.PI*i/6,r=.5+.041*Math.cos(v);pts.push(new V(r*Math.cos(u),r*Math.sin(u),.041*Math.sin(v)))}
 rings.push(pts)
 }
 }else throw Error(g.type);
 let torus=a.loop||g&&g.type==='TorusGeometry';
 for(let row of rings)line.push([1,row]);
 const mid=arr=>arr.reduce((v,p)=>v.add(p),new V()).multiplyScalar(1/arr.length);
 for(let i=0;i<rings[0].length;i++){
 let rail=rings.map(row=>row[i]);
 if(!torus){rail.unshift(mid(rings[0]));rail.push(mid(rings[rings.length-1]))}
 line.push([torus?1:0,rail])
 }
 return line
}
function write(name,items,transform){
 let groups=new Map(),index=0;
 for(let a of items){
 let ink=new T.Color(a.color).getHexString(),zone=a.name||(a.joint===undefined?'Detail':'Bone'+a.joint);
 let base=zone+'_'+ink+(a.lit||a.material===ar.flat||a.material&&a.material.userData.core?'_Lit':'');
 let m=a.m?transform.clone().multiply(a.m):transform;
 const curves=cage(a);
 let data=groups.get(base);
 if(!data||data.lines.length>115){
 data={name:'TM52_'+name+'_'+zone+'_'+(++index),ink,lit:a.lit||a.material===ar.flat||a.material&&a.material.userData.core,lines:[]};
 groups.set(base,data);groups.set('#'+index,data)
 }
 for(let [closed,pts] of curves){
 let nums=pts.map(v=>{
 let q=v.clone().applyMatrix4(m);return [q.x,-q.z,q.y].map(n=>Number(n.toFixed(7))).join(' ')
 });
 if(nums.join(' ').match(/NaN|Infinity/))throw Error(data.name);
 if(new Set(nums).size!==pts.length)throw Error('Degenerate cage '+data.name);
 data.lines.push([closed,pts.length,...nums].join(' '))
 }
 }
 let nodes=[...new Set(groups.values())],lines=['TM_CAGE_1',nodes.length];
 for(let obj of nodes){
 lines.push(obj.name,obj.ink.match(/../g).map(d=>parseInt(d,16)).join(' ')+' '+(obj.lit?70:0),obj.lines.length,...obj.lines)
 }
 fs.writeFileSync(path.join(dir,name+'.dat'),lines.join('\n')+'\n');console.log(name,nodes.length,items.length)
}
Object.assign(p,{x:0,y:0,z:0,pitch:0,yaw:Math.PI,shield:0});
function layers(i,m){
 return ar.armory(i).layers.map(a=>({...a,m}))
}
for(let [i,type] of [3,4,2,0,1,5,6,7,8].entries()){
 p.form=[0,1,2,0,1,2,0,1,0][i];p.role=type===8?1:type===4?3:type<3?type:0;p.team=i%2;p.spiral=type===3;p.launcher=type===5||type===6?type:0;p.blade=type>=7;
 p.yaw=Math.PI-.38;p.ground=true;
 ar.fighter(p);
 let pieces=ar.take();
 if(!p.blade){
 let anchor=pieces.pop();
 if(!anchor.socket)throw Error('Missing socket');
 pieces.push(...layers(type,anchor.socket))
 }
 if(type===7){
 write('Bracers',pieces.filter(a=>a.bracer),new T.Matrix4().makeTranslation(3.76,0,3.3));
 pieces=pieces.filter(a=>!a.bracer)
 }
 write(['Human','Android','Galerta','Rifleman','Sentry','Gunner','Bomber','Duelist','Lancer'][i],pieces,new T.Matrix4().makeTranslation(i===8?3.7:i<3?(i-1)*1.75:(i-5)*1.88,0,i<3||i===8?0:3.3))
}
ar.feast(0);write('Patron',ar.take(),new T.Matrix4().makeTranslation(0,-1.8,-6));
let names=['Vesper','Thorn','Bloom','Spiral','Railgun','Rocket','Grenade','Fang','Lance'];
for(let i=0;i<9;i++){
 parts=[];enabled=true;let m=new T.Matrix4().makeRotationY(-Math.PI/2);
 if(i>=7){
 Object.assign(p,{yaw:0,form:0,role:i===8?1:0});
 const b=Sim.bladePose(p),v=new V().subVectors(b.b,b.a).normalize();
 let y=new V(1,0,0).cross(v).normalize().cross(v).normalize(),z=v.clone().cross(y);
 m.makeBasis(v,y,z).transpose().multiply(new T.Matrix4().makeTranslation(-b.a.x,-b.a.y,-b.a.z));
 ar.fang(p,false);parts=ar.take();if(i===7)for(let a of parts)if(a.color===0x51e9ff)a.color=0xff9f50
 }else parts=layers(i);
 let shift=new T.Matrix4().makeTranslation(i===8?-.37:i%2?.56:-2.42,i===8?3.1:2.52-.676*Math.floor(i/2),-2.21);
 write(names[i],parts,shift.multiply(m))
}

for(let [i,name] of ['Seed','Aegis','Haste','Skyspear'].entries()){
 let basis=new T.Matrix4().makeRotationX(Math.PI/2);
 basis.setPosition(i===3?-3.74:-1.6+i*1.6,i===3?0:3.98,-2.21);
 write(name,layers(10+i),basis)
}

Object.assign(p,{yaw:Math.PI-.38,role:1,form:1,launcher:7,blade:false,spiral:false});
ar.fighter(p);
let archer=ar.take(),mount=archer.pop().socket;
write('Fisher',archer.concat(layers(7,mount)),new T.Matrix4().makeTranslation(-3.85,0,0));
write('Harpoon',layers(7),new T.Matrix4().makeTranslation(1.33,3.1,-2.21).multiply(new T.Matrix4().makeRotationY(-Math.PI/2)));
write('SentryGun',layers(16),new T.Matrix4().makeRotationX(Math.PI/2).setPosition(3.21,0,-2.21));
