'use strict';
// Preview the exact GLB and apply world-up logic to the two independent leaves per arm.
function CubePreview(renderer,bytes){
 const T=THREE;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.04,98),root=new T.Group();
 scene.background=new T.Color(0x0b121d);scene.add(root);
 const key=new T.DirectionalLight(0xffe6ca,3.8);key.position.set(6,10,5);scene.add(key);
 const rim=new T.DirectionalLight(0x4caafa,4.2);rim.position.set(-5,5,-4);scene.add(rim);
 scene.add(new T.HemisphereLight(0xc9e7ff,0xd5b792,1.52));
 const core=new T.PointLight(0x53ffed,27,16);scene.add(core);
 const front=new T.PointLight(0xff9a55,78,22);front.position.set(-3,-3,8);scene.add(front);
 let sealed=false,seventh=true,time=0;
 const motors=[],leaves=[],neighbor=new T.Group(),other=[];
 scene.add(neighbor);
 let interior=false,docking=false,offset=15,connected=false;
 const socket=(z,landing)=>({x:0,y:0,z,angle,landing});
 let angle=0,goal=0,turnAge=2.4,mode='walk',yaw=.47,tilt=.245,radius=21;
 function draw(dt=0,instant=false){
 let t=instant?1:1-Math.exp(-dt*9);
 time+=dt;core.visible=seventh;
 for(let {o,i} of motors){
 o.visible=seventh;o.position.y=4+Math.sin(time*1.6)*.18;
 o.rotation.set(Math.sin(time*.38+i)*.15,time*[.46,-.57,.35,-.24][i],Math.sin(time*.5+i)*.24)
 }
 turnAge=instant?2.4:Math.min(2.4,turnAge+dt);
 let progress=turnAge/2.4;
 angle=goal-(1-progress*progress*(3-2*progress))*Math.PI/2;
 root.rotation.z=angle;
 let end=mode==='closed'?15:8;
 offset+=(end-offset)*(instant?1:1-Math.exp(-dt*5));
 if(Math.abs(end-offset)<.045)offset=end;
 neighbor.position.z=offset;neighbor.rotation.z=angle;neighbor.visible=docking;
 let state=contactPose(socket(0,mode!=='guard'),socket(offset,true));
 connected=state!=='closed';
 for(let l of leaves.concat(other)){
 const step=l.facing&&!sealed&&!l.center&&raised(l,goal,state);
 const floor=(l.home.y-4)*Math.cos(goal)+l.home.x*Math.sin(goal);
 const removed=l.first&&mode==='guard'&&floor<-3.6&&l.home.z>1.8;
 const travel=l.center?(l.facing&&sealed?-1:0):+(step||removed);
 l.x+=(travel-l.x)*t;if(l.center)l.o.visible=l.x<-.001;l.o.position.copy(l.home).addScaledVector(l.travel,l.x)
 }
 if(interior){
 camera.position.set(3.21,-1.64,3.15);camera.fov=78;
 camera.rotation.set(-tilt,yaw,0,'YXZ')
 }else if(docking){
 camera.position.set(0,-1.65,7.36);camera.fov=83;camera.lookAt(0,-1,0)
 }else{
 camera.fov=radius<4?58:36;
 camera.position.set(radius*Math.sin(yaw)*Math.cos(tilt),radius*Math.sin(tilt),radius*Math.cos(yaw)*Math.cos(tilt));
 camera.lookAt(0,0,0)}camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
 return new Promise((ok,fail)=>new T.GLTFLoader().parse(bytes,'',data=>{
 let model=data.scene;model.position.y=-4;root.add(model);
 model.traverse(o=>{
 if(o.material?.map)o.material.map.anisotropy=4
 });
 model.traverse(o=>{
 let d=o.userData;
 if(Number.isInteger(d.orbit))motors.push({o,i:d.orbit});
 if(d.hatch&&d.open_offset){
 let [x,y,z]=d.open_offset;leaves.push({o,center:d.hatch==='Center',home:o.position.clone(),travel:new T.Vector3(x,z,-y),face:d.face,x:0,first:true,facing:d.face==='South'})
 }});
 if(leaves.length!==60){fail(Error('Expected 60 leaves, got '+leaves.length));return}
 let twin=model.clone();neighbor.add(twin);
 twin.traverse(o=>{
 if(Number.isInteger(o.userData.orbit))o.visible=false;
 let d=o.userData;
 if(d.hatch&&d.open_offset){
 let [x,y,z]=d.open_offset;other.push({o,center:d.hatch==='Center',home:o.position.clone(),travel:new T.Vector3(x,z,-y),facing:d.face==='North',x:0})
 }});
 ok({draw,leaves,motors,seal(v){sealed=v},machine(v){seventh=v},scene,camera,get connected(){return connected},dock(v,inside){docking=v;interior=inside},pose(m,yaw0,tilt0,r=21){
 mode=m;yaw=yaw0;tilt=tilt0;radius=r
 },set(m){mode=m},roll(){if(turnAge>=2.4){goal+=Math.PI/2;turnAge=0}},orbit(dx,dy){yaw-=dx*.009;tilt=Math.min(1.48,Math.max(-1.48,tilt+dy*.009))},zoom(delta){radius=Math.max(1.5,Math.min(32,radius+delta*.011))}})
 },fail))
}
