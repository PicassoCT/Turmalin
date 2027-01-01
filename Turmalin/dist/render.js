'use strict';
// The menu advances one construction phase per frame. An early Play click
// finishes the same iterator synchronously, including any pending compilation.
function finishArena(build){
 let it;do it=build.next();while(!it.done);
 return it.value
}
function Arena(...args){return finishArena(buildArena(...args))}
function* buildArena(canvas,world,settings,loading,seats=world.players.length){
const T=THREE,V=T.Vector3,scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1,.099,390);
const topView=new T.PerspectiveCamera(27,1,.25,1100);
let bearing=.38,elevation=1.18,focusHeight=0,wasKeeper=false,zoomGoal=1,zoomNow=1;
function zoomBoard(amount){zoomGoal=Sim.clamp(zoomGoal*Math.exp(-amount*.0013),.82,2.4)}
const cutaway=[new T.Plane(),new T.Plane(),new T.Plane()];
function overview(w,dt,u){
 bearing+=(u.orbit||0)*dt*1.35;
 elevation=Sim.clamp(elevation+(u.tiltView||0)*dt,.43,1.38);
 const steering=w.tower&&w.tower.time<w.tower.limit;
 let top=Math.max(42,...(steering?w.tower:w.cursor).poses.map(b=>b.y+8));
 if(w.tower&&!steering)for(const b of w.tower.poses)top=Math.max(top,b.y+8);
 for(const stone of w.drops)for(const b of stone.poses)top=Math.max(top,b.y+8);
 for(let h of w.levels.values())top=Math.max(top,h*8);
 focusHeight=wasKeeper&&top<focusHeight+48?focusHeight+(top-focusHeight)*(1-Math.exp(-dt*5)):top;
 let center=new V(0,focusHeight*.5,0);
 let back=new V(Math.sin(bearing)*Math.cos(elevation),Math.sin(elevation),Math.cos(bearing)*Math.cos(elevation));
 let right=new V(Math.cos(bearing),0,-Math.sin(bearing)),up=new V().crossVectors(back,right);
 let slope=Math.tan(topView.fov*Math.PI/360),distance=0;
 // Fit every corner of the current build volume inside the HUD margins.
 for(let x of [-40,40])for(let y of [0,focusHeight])for(let z of [-40,40]){
 let v=new V(x,y,z).sub(center),rx=Math.abs(v.dot(right)),ry=v.dot(up);
 distance=Math.max(distance,v.dot(back)+Math.max(rx/(topView.aspect*.89),Math.abs(ry)/(ry>0?.83:.74))/slope)
 }
 zoomNow+=(zoomGoal-zoomNow)*(1-Math.exp(-dt*12));
 topView.zoom=zoomNow;topView.updateProjectionMatrix();
 let follow=Sim.clamp((zoomNow-1)*.86,0,1);
 const focus=steering&&w.tower.poses[0];
 center.x=(focus?focus.x:w.cursor.xw)*follow;center.z=(focus?focus.z:w.cursor.zw)*follow;
 if(focus)center.y+=(focus.y-center.y)*follow;
 else
 center.y+=(w.cursor.base*.5+w.landing().y*4+4-center.y)*follow;
 topView.position.copy(center).addScaledVector(back,distance);topView.lookAt(center);topView.updateMatrixWorld();
 // Slice away the two near walls and the overhead architecture.
 cutaway[0].setComponents(-Math.sign(back.x||1),0,0,40.02);
 cutaway[1].setComponents(0,0,-Math.sign(back.z||1),40.02);
 cutaway[2].setComponents(0,-1,0,Math.max(top,focusHeight)+2)
}
const renderer=new T.WebGLRenderer({canvas,antialias:!(settings.adaptive&&seats>30),powerPreference:'high-performance'});
renderer.autoClear=false;
const sky=0x233440;
scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,.0108);
let qualityFactor=settings.adaptive&&seats>30?(world.cells.length>1800?.64:.8):1,period=0,framesMeasured=0,slowFrames=0,headroom=0;
function adapt(ms){
 if(!settings.adaptive||ms<1||ms>600)return;
 period+=ms;framesMeasured++;if(ms>32)slowFrames++;
 if(period<700)return;
 let old=qualityFactor;
 if(period/framesMeasured>27||slowFrames>framesMeasured*.14)qualityFactor=Math.max(.46,qualityFactor-.15);
 if(period/framesMeasured<21&&slowFrames<=framesMeasured*.04)headroom++;else headroom=0;
 if(headroom>=4){qualityFactor=Math.min(1,qualityFactor+.08);headroom=0}
 if(old!==qualityFactor)resize();
 period=framesMeasured=slowFrames=0
}
function resize(){
 // Under load trim scenery and high-DPI supersampling first. Never compound
 // the user's scale with a sub-native adaptive pass on a 1x display.
 const dpi=Math.min(devicePixelRatio,1.5);
 const r=settings.quality*Math.max(Math.min(1,dpi),dpi*qualityFactor);
 const width=Math.round(innerWidth*r),height=Math.round(innerHeight*r);
 if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 topView.aspect=camera.aspect;topView.updateProjectionMatrix()
}
resize();
const blue=0x51e9ff,red=0xff4d28,hot=0xff8a30,ivory=0xffdfa0,bone=0xbb9975,iron=0x31383e,black=0x12171e,metal=0x596068,team=i=>i<0?hot:i?red:blue;
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,12,8),cyl=new T.CylinderGeometry(.5,.5,1,10),spike=new T.ConeGeometry(.5,1,8);
function physical(options){
 if(settings.normals===false)options.normalMap=null;
 if(settings.pbr!==false)return new T.MeshStandardMaterial(options);
 const {roughness=.6,metalness=.2,...simple}=options;
 return new T.MeshPhongMaterial({...simple,shininess:8+65*(1-roughness),specular:0x1d1b19})
}
const flat=new T.MeshBasicMaterial({fog:true}),mat=physical({roughness:.65,metalness:.25});
const scratch=document.createElement('canvas');scratch.width=scratch.height=256;
const g=scratch.getContext('2d');g.fillStyle='#b9b8b5';g.fillRect(0,0,256,256);
for(let i=0;i<33000;i++){g.fillStyle=Math.random()>.5?'#150d081e':'#fdfaf51e';g.fillRect(Math.random()*256,Math.random()*256,Math.random()*2,Math.random()*3)}
for(let a of [0,1,2,3]){
 g.save();g.translate(128,128);g.rotate(a*Math.PI/2);g.translate(-128,-128);
 g.fillStyle='#24242660';g.fillRect(44,11,166,2);g.fillRect(42,19,170,1);
 for(let i=0;i<11;i++){g.fillRect(111+i*3,11,2,5)}
 g.fillStyle='#f9ede464';g.fillRect(60,22,136,1);
 g.restore()
}
g.strokeStyle='#101115aa';g.lineWidth=3;g.strokeRect(0,0,256,256);g.strokeRect(6,6,244,244);
for(let i of [14,242])for(let j of [14,242]){g.fillStyle='#323236';g.fillRect(i-2,j-2,5,5)}
const tex=new T.CanvasTexture(scratch);tex.anisotropy=4;
// Canvas tiles use their actual recessed lines, including hatch edges.
// The normal field stays in linear data space and is mipmapped by WebGL.
function engrave(tile,depth){
 if(settings.normals===false)return null;
 const w=tile.width,h=tile.height,src=tile.getContext('2d').getImageData(0,0,w,h);
 if(!src)return null;
 const layer=document.createElement('canvas');layer.width=w;layer.height=h;
 const ctx=layer.getContext('2d'),out=ctx.createImageData(w,h);
 const val=(x,y)=>src.data[4*((x+w)%w+(y+h)%h*w)+1];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let dx=(val(x-1,y)-val(x+1,y))*depth/255,dy=(val(x,y+1)-val(x,y-1))*depth/255;
 let i=4*(x+y*w),f=127.5/Math.hypot(dx,dy,1);
 out.data[i]=127.5+f*dx;out.data[i+1]=127.5+f*dy;out.data[i+2]=127.5+f;out.data[i+3]=255
 }
 ctx.putImageData(out,0,0);
 const map=new T.CanvasTexture(layer);map.anisotropy=4;return map
}
const engraving=engrave(scratch,1.5);
const panel=physical({map:tex,normalMap:engraving,roughness:.65,metalness:.29});
const group=parent=>{let object=new T.Group();parent.add(object);return object};
let stash=[],pose=new T.Object3D();
function part(x,y,z,w,h,d,color,material=mat,geo=cube,rx=0,ry=0,rz=0){
 pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();stash.push({geo,material,color,m:pose.matrix.clone()})
}
function glow(x,y,z,w,h,d,color){part(x,y,z,w,h,d,color,flat)}
function orb(x,y,z,w,h,d,color,m=mat){part(x,y,z,w,h,d,color,m,sphere)}
function rod(a,b,d,color,m=mat,geo=cyl){
 let p=new V(...a),v=new V(...b).sub(p);
 pose.position.copy(p).addScaledVector(v,.5);pose.scale.set(d,v.length(),d);pose.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());pose.updateMatrix();stash.push({geo,material:m,color,m:pose.matrix.clone()})
}
// Fixed temple pieces are binned spatially once. Rebuild only the batches
// that actually cross a detail boundary. Leave the simulation on full geometry.
const detailRange={value:1},scenery=[],coarse=new Map([
 [cyl,new T.CylinderGeometry(.5,.5,1,5,1,true)],
 [sphere,new T.OctahedronGeometry(.5)],
 [spike,new T.ConeGeometry(.5,1,4)]
]);
let lastScenery='';
function registerScenery(parent,mesh,list){
 const geo=mesh.geometry,lite=coarse.get(geo);
 if(!lite||list.length<25)return;
 const far=new T.InstancedMesh(lite,mesh.material,list.length);
 far.setColorAt(0,new T.Color());far.count=0;parent.add(far);
 for(const o of [mesh,far]){
 o.frustumCulled=false;
 o.instanceMatrix.setUsage(T.DynamicDrawUsage);
 o.instanceColor.setUsage(T.DynamicDrawUsage)
 }
 const areas=new Map();
 for(let i=0;i<list.length;i++){
 const e=list[i].m.elements,x=Math.floor(e[12]/10),y=Math.floor(e[13]/12),z=Math.floor(e[14]/10);
 const key=x*65536+y*256+z;
 if(!areas.has(key))areas.set(key,{x:10*x+5,y:12*y+6,z:10*z+5,reach:0,indices:[],lod:-1});
 const a=areas.get(key);
 a.reach=Math.max(a.reach,.5*Math.hypot(e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10]));
 a.indices.push(i)
 }
 scenery.push({parent,mesh,far,bins:[...areas.values()],matrices:mesh.instanceMatrix.array.slice(),colors:mesh.instanceColor.array.slice()});
 lastScenery=''
}
function sceneryLOD(cam,god){
 const p=cam.position;
 const scale=god?1:Math.max(.69,Math.sqrt(qualityFactor))*Math.min(2.4,.81/Math.tan(cam.fov*Math.PI/360));
 detailRange.value=scale;
 const key=[Math.round(p.x/3),Math.round(p.y/3),Math.round(p.z/3),Math.round(scale*5),god].join('/');
 if(key===lastScenery)return;
 lastScenery=key;
 for(const {mesh,far,bins,matrices,colors} of scenery){
 let dirty=false;
 for(const a of bins){
 const d=Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)-a.reach;
 // Far outside the player fog only the board overview can still see the spires.
 const lod=god?1:d>178&&mesh.geometry!==pier?2:d<36*scale+(a.lod===0?7:2)?0:1;
 if(a.lod!==lod){a.lod=lod;dirty=true}
 }
 if(!dirty)continue;
 mesh.count=far.count=0;
 for(const a of bins){
 if(a.lod===2)continue;
 const target=a.lod===0?mesh:far,M=target.instanceMatrix.array,C=target.instanceColor.array;
 for(const i of a.indices){
 const n=target.count++;
 for(let j=0;j<16;j++)M[n*16+j]=matrices[i*16+j];
 for(let j=0;j<3;j++)C[n*3+j]=colors[i*3+j]
 }}
 finishBatch(mesh);finishBatch(far)
 }
}
function bake(parent,staticDetail=false){
 let sets={};
 for(let a of stash)(sets[a.geo.id+'_'+a.material.id]||(sets[a.geo.id+'_'+a.material.id]=[])).push(a);
 for(let list of Object.values(sets)){
 let mesh=new T.InstancedMesh(list[0].geo,list[0].material,list.length);
 list.forEach((a,i)=>{mesh.setMatrixAt(i,a.m);mesh.setColorAt(i,new T.Color(a.color))});parent.add(mesh);
 if(staticDetail)registerScenery(parent,mesh,list)
 }stash=[]
}
function light(root,color,intensity,x,y,z,reach){let l=reach?new T.PointLight(color,intensity,reach,1.6):new T.DirectionalLight(color,intensity);l.position.set(x,y,z);root.add(l);return l}
scene.add(new T.HemisphereLight(0xb6d5f3,0x966350,1.19));light(scene,0xffeddb,1.45,14,32,-21);light(scene,0xff632b,.6,-8,-18,5);
const pools=[];for(let s of [-1,1])for(let a of [-1,1])pools.push(light(scene,0xff500b,224,s*22,-1.7,a*22,44));
light(scene,0xff6a24,51,0,4,0,14);
// One periodic, mipmapped field packs two independent flows and fracture
// distances. The long wavelengths carry rafts, the short ones shear the melt.
const loader=new T.TextureLoader(loading),field=loader.load('caldera.jpg');
field.wrapS=field.wrapT=T.RepeatWrapping;field.anisotropy=4;
const lavaClose=new T.PlaneGeometry(170,170,112,112),lavaMid=new T.PlaneGeometry(170,170,30,30),lavaFlat=new T.PlaneGeometry(170,170);
const lava=new T.Mesh(lavaClose,new T.ShaderMaterial({
uniforms:{time:{value:0},overview:{value:0},flow:{value:field},detailRange},
vertexShader:`varying vec2 v;uniform float time;
void main(){
 v=position.xy;vec3 p=position;
 p.z=.055*sin(v.x*1.1+time*.65)*sin(v.y*.63+time*.36)+.039*sin(v.x*.47+v.y*.3-time*.5);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`,
fragmentShader:`varying vec2 v; uniform float time,overview,detailRange; uniform sampler2D flow;
void main(){
 float edge=40.-max(abs(v.x),abs(v.y));
 if(overview>.5&&edge<0.)discard;
 if(v.x>55.9&&v.y>-52.&&v.y<52.)discard;
 float t=time;
 vec2 p=v+vec2(.17,.072)*t;
 vec2 eddy=texture2D(flow,v*.011+vec2(-.005,.002)*t).rg-.5;
 vec2 drift=p+7.5*eddy;
 vec3 warp=texture2D(flow,drift*.032+vec2(.002,-.006)*t).rgb;
 float dist=length(cameraPosition-vec3(v.x,-2.8,-v.y));
 float depth=dist/detailRange;
 float fade=smoothstep(56.,93.,depth);
 vec3 streak=vec3(.5);
 if(depth<88.)streak=mix(texture2D(flow,drift*vec2(.073,.124)-vec2(.006,0.)*t).rgb,streak,smoothstep(52.,88.,depth));
 vec2 q=drift+2.6*(warp.rg-.5)+.46*(streak.rg-.5);
 vec3 plates=texture2D(flow,q*vec2(.0071,.0113)).rgb;
 // Four samples for the broad channels instead of the full surface model.
 float tide=.63*plates.r+.37*warp.g;
 float shore=1.-smoothstep(-.32,1.35+3.1*warp.g,max(0.,edge));
 float width=.078+.35*smoothstep(.30,.75,tide);
 float broad=plates.b-width-.78*shore;
 vec3 cooled=mix(vec3(.24,.133,.146),vec3(1.,.419,.086),1.-smoothstep(-.15,.22,broad));
 cooled+=vec3(.22,.085,.014)*(1.-smoothstep(.0,.42,broad));
 cooled+=vec3(.41,.44,.144)*smoothstep(.42,.85,warp.r)*(1.-smoothstep(-.04,.26,broad));
 if(depth>=93.||overview>.5){
 gl_FragColor=vec4(mix(cooled,vec3(.66,.32,.264),smoothstep(16.,105.,dist)*.65)*(1.-overview*.46),1.);
 return;
 }
 vec3 clots=texture2D(flow,q*.064+plates.rg*.035).rgb;

 vec3 run=texture2D(flow,vec2(q.x*.019,q.y*.062)+.074*warp.gr-vec2(.016,.006)*t).rgb;
 vec3 chips=vec3(.48),grit=vec3(.49);
 if(depth<63.){
 grit=mix(texture2D(flow,p*.31+clots.gr*.026).rgb,grit,smoothstep(42.,63.,depth));
 if(depth<46.)chips=mix(texture2D(flow,p*.68+warp.rg*.07).rgb,chips,smoothstep(24.,46.,depth));
 }
 float wrinkle=.58*clots.r+.23*grit.g+.19*run.g;
 float ridge=plates.b+.23*(run.g-.5)+.22*(wrinkle-.5)+.095*(grit.b-.42)+.08*(chips.g-.52);
 float cut=ridge-width-.78*shore;
 float melt=1.-smoothstep(-.089,.076,cut);
 float halo=1.-smoothstep(-.04,.39,cut);
 float thread=abs((run.g-.52)*.69+(streak.g-.5)*.49+(clots.r-.5)*.24);
 float vein=1.-smoothstep(.0,.065,thread);
 float seam=1.-smoothstep(.0,.097,clots.b+.25*(grit.g-.45)+.06*(chips.r-.5));
 float fissure=seam*(.10+.90*smoothstep(.27,.67,warp.g));
 float flecks=1.-smoothstep(.015,.094,grit.b+.08*(chips.r-.5));
 float magma=clamp(.19+1.3*(wrinkle-.28)+.27*vein+.28*flecks+.20*fissure+.37*(chips.r-.5),0.,1.);
 float hot=clamp(melt*magma+.69*fissure*(.53+halo)+.14*shore+.09*flecks,0.,1.);
 float gritLight=.53*grit.b+.6*chips.g+.72*clots.g+.41*chips.b;
 // Dark scarp on one edge and a narrow, incandescent lip on the other.
 float scarp=exp(-19.*abs(cut-.08));
 float lip=exp(-45.*abs(cut+.031))*(.2+.8*grit.g);
 
 float relief=clamp(gritLight-.78,.0,1.);
 vec3 rock=mix(vec3(.092,.044,.055),vec3(.32,.23,.234),relief);
 rock*=.58+.45*smoothstep(.01,.32,clots.b)+.13*grit.b;
 rock*=1.-.44*scarp;
 vec3 c=rock+halo*vec3(.38,.083,.012)+melt*vec3(.24,.062,.015);
 c=mix(c,vec3(.94,.254,.026),smoothstep(.025,.55,hot));
 c+=vec3(.28,.329,.046)*smoothstep(.38,.81,hot)+vec3(.20,.42,.49)*smoothstep(.80,1.,hot);
 c+=vec3(.11,.057,.034)*halo+vec3(.12,.068,.017)*shore;
 c+=vec3(.93,.39,.118)*pow(vein,3.)*max(0.,halo-melt*.37)*(.31+grit.r);
 c+=vec3(.53,.174,.057)*fissure+vec3(.60,.34,.11)*lip;
 c=mix(c,cooled,fade);
 c=mix(c,vec3(.66,.32,.264),smoothstep(16.,105.,dist)*.65);
 gl_FragColor=vec4(c*(1.-overview*.46),1.);
}`
}));lava.rotation.x=-Math.PI/2;lava.position.y=Sim.lavaY;scene.add(lava);
// The hot volume extends above the moving crust. Refraction uses the current
// scene colour and its depth buffer, before the first-person weapon and HUD.
const heatScene=new T.Scene(),lowerCorner=new T.Vector2(),clockHeat=lava.material.uniforms.time;
// The hot shore is seen edge-on from the galleries. Thin, depth-tested
// sheets keep its glow behind players and platforms without a bloom pass.
const shore=new T.Group();scene.add(shore);
const vapor=new T.ShaderMaterial({
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
 uniforms:{flow:{value:field},time:clockHeat},
 vertexShader:`varying vec3 wp;varying vec2 st;
 void main(){st=uv;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`varying vec3 wp;varying vec2 st;uniform sampler2D flow;uniform float time;
 void main(){
 float h=st.y;vec2 p=vec2((wp.x+wp.z)*.035,h*.45-time*.049);
 vec2 d=texture2D(flow,p*.68+vec2(time*.013,0.)).rg;
 float w=texture2D(flow,p*vec2(1.7,.78)+.145*d).g;
 float f=texture2D(flow,p*vec2(4.,1.3)+d*.14).r;
 float density=clamp(.49*w+.29*f+.22*d.y,0.,1.);
 float fire=exp(-h*12.)*smoothstep(.24,.57,density);
 float plume=smoothstep(.15,.80,density);
 float mist=(.16+1.6*plume)*pow(1.-h,2.52);
 vec3 c=vec3(1.,.28,.045)*fire+vec3(.57,.249,.132)*mist;
 c+=vec3(1.,.76,.26)*exp(-h*69.)*(.46+.6*f);
 float fade=smoothstep(1.,10.,distance(cameraPosition,wp))*smoothstep(0.,.04,min(st.x,1.-st.x));
 gl_FragColor=vec4(c,.83*fade);
 }`
});
const veilGeo=new T.PlaneGeometry(80,13);
for(let s of [-1,1])for(let x of [false,true]){
 let strip=new T.Mesh(veilGeo,vapor);strip.position.set(x?s*39.73:0,Sim.lavaY+6.4,x?0:s*39.73);
 if(x)strip.rotation.y=Math.PI/2;shore.add(strip)
}
// Recessed flame slits in the existing backstops, all in one instanced pass.
// The hot center flickers separately from the spill on the carved surround.
function votives(){
 const lights=world.boxes.filter(b=>b.k==='bastion'&&b.h>2);
 const bronzeFire=new T.ShaderMaterial({
 uniforms:{flow:{value:field},time:clockHeat},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec2 st;varying float phase,dist;
 void main(){
 vec4 world=instanceMatrix*vec4(position,1.);
 phase=dot(instanceMatrix[3].xyz,vec3(3.43,5.51,7.13));
 st=uv*2.-1.;vec4 p=viewMatrix*world;
 dist=-p.z;
 gl_Position=dist>144.?vec4(2.,2.,2.,1.):projectionMatrix*p;
 }`,
 fragmentShader:`varying vec2 st;varying float phase,dist;
 uniform sampler2D flow;uniform float time;
 void main(){
 vec2 uv=st*.13+vec2(fract(phase),-.34*time);
 vec2 curls=texture2D(flow,uv).rg-.5;
 float l=.82+.1*sin(time*7.+phase)+curls.y*.25;
 float h=st.y+.16;
 float x=abs(st.x+.095*curls.x*max(0.,h));
 float filament=0.;
 if(dist<40.){
  float eddy=texture2D(flow,uv*vec2(4.,1.93)+curls*.078).r-.5;
  filament=eddy*.082*(1.-smoothstep(20.,40.,dist));
  x=abs(st.x+(.15*curls.x+filament)*max(0.,h));
 }
 float f=1.-smoothstep(.0,.105+min(.06,dist*.0005),x+.085*h+filament);
 float flame=f*smoothstep(-.2,-.12,h)*(1.-smoothstep(.02,.58,h+.46*curls.y+filament*3.));
 float spill=exp(-6.*length(vec2(x,h*.73)));
 gl_FragColor=vec4((vec3(2.2,1.08,.32)*flame+vec3(1.,.366,.059)*spill)*l,1.-smoothstep(68.,143.,dist));
 }`
 });
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(3.75,3.8),bronzeFire,lights.length);
 const q=new T.Object3D();
 lights.forEach((b,i)=>{
 let across=Math.abs(b.x)>Math.abs(b.z);
 q.rotation.y=across?-Math.sign(b.x)*Math.PI*.5:b.z>0?Math.PI:0;
 q.position.set(b.x-(across?Math.sign(b.x)*.89:0),b.y-.95,b.z-(across?0:Math.sign(b.z)*.89));
 q.updateMatrix();mesh.setMatrixAt(i,q.matrix)
 });
 scene.add(mesh);return mesh
}
const sconceLights=votives();
let copy=null;
const heatSheet=new T.Mesh(new T.PlaneGeometry(80,80,40,40),new T.ShaderMaterial({
 depthWrite:false,side:T.DoubleSide,
 uniforms:{time:clockHeat,screen:{value:null},resolution:{value:new T.Vector2()},strength:{value:1}},
 vertexShader:`varying vec3 worldPos;
 void main(){
 vec3 p=(modelMatrix*vec4(position,1.)).xyz;
 float reach=smoothstep(.0,14.,length(cameraPosition.xz-p.xz));
 p.y=-2.77+reach*clamp(cameraPosition.y+2.55,.08,4.35);
 worldPos=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`varying vec3 worldPos;
 uniform float time,strength;
 uniform sampler2D screen;
 uniform vec2 resolution;
 float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
 return mix(mix(h(i),h(i+vec2(1,0)),a.x),mix(h(i+vec2(0,1)),h(i+1.),a.x),a.y);}
 void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 vec2 p=worldPos.xz; float d=distance(worldPos,cameraPosition);
 float fade=(1.-smoothstep(20.,82.,d))*smoothstep(.0,4.,d);
 vec2 drift=p*.68+vec2(.33,-.74)*time;
 float plume=n(drift*.47);
 vec2 wave=vec2(n(drift*2.7+plume*2.),n(p*3.1-drift*2.2+plume*3.))-.5;
 vec2 delta=wave*vec2(.0031,.0062)*fade*(.35+plume)*strength;
 vec3 c=texture2D(screen,clamp(uv+delta,.001,.999)).rgb;
 float light=fade*(.045+.108*plume);
 gl_FragColor=vec4(c+(1.-c)*vec3(1.,.23,.024)*light,1.);
 }`
}));
heatSheet.rotation.x=-Math.PI/2;heatScene.add(heatSheet);
function refract(){
 if(qualityFactor<.7||!renderer.copyFramebufferToTexture||camera.position.y>64||camera.rotation.x>.86)return;
 let u=heatSheet.material.uniforms,x=canvas.width,y=canvas.height;
 if(!copy||copy.image.width!==x||copy.image.height!==y){
 if(copy)copy.dispose();
 copy=new T.FramebufferTexture(x,y);copy.minFilter=copy.magFilter=T.LinearFilter;
 u.screen.value=copy;u.resolution.value.set(x,y)
 }
 u.strength.value=(settings.motion===false?0:1)*(1-Sim.clamp((camera.position.y-36)/28,0,1));
 renderer.copyFramebufferToTexture(lowerCorner,copy);
 renderer.render(heatScene,camera)
}
// Distributed warm bounce on the rim, underside of rooms, and gallery stone.
// Position is reconstructed in world space so instancing and rising platforms agree.
function warmStone(m){
 m.onBeforeCompile=s=>{
 s.uniforms.emberTime=clockHeat;s.uniforms.detailRange=detailRange;
 s.fragmentShader='uniform float detailRange;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
 float lodDepth=length(vViewPosition)/detailRange;
 if(lodDepth<56.){
 vec3 broadNormal=normal;
 #include <normal_fragment_maps>
 normal=normalize(mix(normal,broadNormal,smoothstep(32.,56.,lodDepth)));
 }`);
 s.fragmentShader='uniform float emberTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
 float radius=max(abs(wp.x),abs(wp.z));
 float contact=1.-smoothstep(40.,48.,radius);
 float height=max(0.,wp.y+2.8);
 float heat=exp(-height*.113)*contact*(1.-smoothstep(90.,111.,lodDepth));
 if(heat>.006&&lodDepth<111.){
 vec3 wn=normal*mat3(viewMatrix);
 float cycle=.86+.11*sin(wp.x*.76+wp.z*.43-emberTime*2.2)+.08*cos(wp.x*.61-wp.z*.79+emberTime*3.5);
 float face=clamp(.82-.75*wn.y,.056,1.2);
 float rim=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float glint=pow(max(.0,dot(wn,normalize(vec3(cameraPosition.x-wp.x,8.,cameraPosition.z-wp.z)))),9.);
 if(wn.y>.6)glint*=.15;
 outgoingLight+=vec3(1.77,.274,.038)*cycle*heat*(face*(.07+diffuseColor.rgb*2.7)+rim*.12+.24*glint);
 }
 // Softer cool light between the high, shadowed galleries.
 float depth=length(vViewPosition);
 float mist=smoothstep(10.,95.,depth)*smoothstep(-4.,31.,wp.y);
 outgoingLight=mix(outgoingLight,vec3(.12,.194,.295),mist*.58);
 #include <opaque_fragment>`)
 };
 return m
}
// The cavern is one continuous fractured basalt surface.
let verts=[],colors=[],seed=3941;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let side=0;side<4;side++){
 let last;
 for(let j=0;j<=32;j++){
 let row=[];
 for(let i=0;i<=52;i++){
 let x=i*3.2-83.2,y=j*12-19+rand()*1.7,z=-(side%2?69:70)-rand()*6-Math.sin(i*.62)*2;
 row.push([x,y,z]);for(let a=0;a<side;a++)row[i]=[row[i][2],y,-row[i][0]];
 // Recess the east rock shell behind the drowned cavern.
 if(side===3&&typeof Ruins!=='undefined')row[i][0]+=142*Math.min(1,Math.max(0,(128-y)/31));
 if(i&&j)for(let v of [last[i-1],last[i],row[i],row[i],row[i-1],last[i-1]]){
 verts.push(...v);let f=.17+rand()*.1,r=Math.max(0,1-(y+10)/30);colors.push(f*.62+r*.4,f*.72,f*.83)}
 }last=row
 }}
let cliff=new T.BufferGeometry();cliff.setAttribute('position',new T.Float32BufferAttribute(verts,3));cliff.setAttribute('color',new T.Float32BufferAttribute(colors,3));cliff.computeVertexNormals();
// Planar UVs per triangle on the Max solid and cavern. Use local axes
// so the engraved grain follows every rotation and every instanced room.
function planarUV(geo,span){
 const p=geo.attributes.position.array,n=geo.attributes.normal.array,uv=[];
 for(let i=0;i<p.length;i+=9){
 let a=Math.abs(n[i]),b=Math.abs(n[i+1]),c=Math.abs(n[i+2]);
 let axis=a>b&&a>c?0:b>c?1:2;
 for(let j=i;j<i+9;j+=3)uv.push(p[j+(axis+1)%3]/span,p[j+(axis+2)%3]/span)
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
}

function relief(name,normals,scale){
 let map=loader.load(name);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 let normalMap=null;
 if(settings.normals!==false){normalMap=loader.load(normals);normalMap.anisotropy=4;
 normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping}
 return physical({map,normalMap,normalScale:new T.Vector2(scale,scale),roughness:.68,metalness:.18,emissiveMap:map,emissive:0x71706e})
}
const shrine=relief('idol.jpg','idol-normal.jpg',1.18),paving=relief('basalt.jpg','basalt-normal.jpg',1.04);
// The ruins shader writes display colour directly, including the two mattes.
const cities=typeof Ruins==='undefined'?[]:[false,true].map(roof=>{
 const vista=loader.load(roof?'oculus.jpg':'drowned.jpg');
 if(!roof)vista.wrapS=T.MirroredRepeatWrapping;
 vista.anisotropy=2;
 return Ruins.district(T,roof,field,paving.map,clockHeat,vista)
});
// Only the gap in the east wall reveals the flooded district.
// Draw after opaque scenery so the gallery masks hidden pixels early.
const breach=new T.Box3(new V(54,-10,-9),new V(58,40,25));
const cityFrustum=new T.Frustum(),cityProjection=new T.Matrix4();
for(const city of cities){city.renderOrder=2;scene.add(city)}
// Reflect the district alone, clipped at the sea. Reuse its geometry and
// material and cap the target size independently of display resolution.
const harbor=new T.Box3(new V(56,-2.37,-124),new V(128,-2.35,132));
let seaTarget,reflectedCity;
function reflectSea(city){
 if(!city.visible||camera.position.y<=-2.36||!cityFrustum.intersectsBox(harbor))return;
 if(!seaTarget){
 const width=Math.min(canvas.width,qualityFactor<.8?480:832);
 seaTarget=new T.WebGLRenderTarget(width,Math.max(1,Math.round(width/camera.aspect)));
 reflectedCity=new T.Mesh(city.geometry,city.material);
 reflectedCity.rotation.copy(city.rotation);reflectedCity.position.copy(city.position);
 reflectedCity.position.y=-4.72;reflectedCity.scale.y=-1;
 reflectedCity.onBeforeRender=city.onBeforeRender
 }
 const u=city.material.uniforms;
 u.reflecting.value=1;u.mirror.value=null;
 renderer.setRenderTarget(seaTarget);renderer.clear();renderer.render(reflectedCity,camera);
 renderer.setRenderTarget(null);
 u.reflecting.value=0;u.mirror.value=seaTarget.texture;
 u.screenSize.value.set(canvas.width,canvas.height)
}
planarUV(cliff,12);
scene.add(new T.Mesh(cliff,physical({vertexColors:true,side:T.DoubleSide,normalMap:paving.normalMap,roughness:.87})));
for(let m of [shrine,paving,panel,mat])warmStone(m);
// One rock atlas. Remap the original box UVs before instancing so the
// bronze joints on the walkway remain parallel to the drop on all four sides.
const masonry=relief('pier.jpg','pier-normal.jpg',1.33);
masonry.roughness=.60;masonry.metalness=.16;
masonry.emissive.set(0x575361);warmStone(masonry);
const stoneShading=masonry.onBeforeCompile;
masonry.onBeforeCompile=s=>{
 stoneShading(s);
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 faceUV=vMapUv;
 float bronze=max(0.,diffuseColor.r-diffuseColor.b*1.29);
 if(faceUV.x<.334){
 vec2 arch=vec2(abs(faceUV.x*3.-.5),faceUV.y);
 float eye=(1.-smoothstep(.0,.022,arch.x))*smoothstep(.46,.51,arch.y)*(1.-smoothstep(.71,.75,arch.y));
 float vein=(1.-smoothstep(.0,.012,abs(arch.x-.36)))*smoothstep(.17,.28,arch.y)*(1.-smoothstep(.66,.84,arch.y));
 float beacon=eye+.29*vein;
 outgoingLight*=.69;
 outgoingLight+=vec3(1.,.34,.075)*(bronze*(1.9+heat*8.)+beacon*(.26+heat*1.3));
 }else if(faceUV.y>.334){
 // Glancing light across worn basalt and the brass expansion joint.
 float lip=min(faceUV.y-.334,1.-faceUV.y)*1.5;
 float spec=pow(max(dot(normal,normalize(vViewPosition)),0.),9.);
 float fleck=smoothstep(.01,.18,diffuseColor.g);
 outgoingLight*=.43+.20*fleck;
 outgoingLight+=vec3(1.,.33,.092)*(bronze*1.3+heat*(.026+.13*fleck)*(1.-smoothstep(.0,.23,lip)));
 outgoingLight+=vec3(.035,.035,.056)*spec*fleck;
 }else{
 float bay=abs(fract((faceUV.x-.334)*3.)-.5);
 float torch=exp(-19.*bay-31.*abs(faceUV.y-.09));
 outgoingLight+=vec3(1.7,.48,.053)*torch;
 }
 #include <opaque_fragment>`)
};
function insetBox(x,y,w,h,turn=false){
 let geo=cube.clone(),uv=geo.attributes.uv,n=geo.attributes.normal;
 for(let i=0;i<uv.count;i++){
 let u=uv.getX(i),v=uv.getY(i);
 if(turn&&Math.abs(n.getY(i))>.5)[u,v]=[v,1-u];
 if(y>.2&&Math.abs(n.getY(i))<.5)v*=.149;
 uv.setXY(i,x+u*w,y+v*h)
 }
 return geo
}
const slabs=[false,true].map(turn=>insetBox(.335,.335,.663,.663,turn));
const arcade=insetBox(.335,.002,.663,.329);
// A fluted, chamfered section with a raised keel and paired ribs. Each course
// continues through two gallery levels. Front is local +Z, back is the bypass.
function pierCourse(distant=false){
 let pos=[],uv=[];
 let outline=[[-.46,-.5],[-.5,-.39],[-.5,.345],[-.449,.464],[-.421,.464],[-.401,.375],[-.37,.375],[-.341,.46],[-.26,.485],[-.201,.38],[-.13,.44],[0,.5]];
 if(distant)outline=[outline[0],outline[1],outline[2],outline[3],outline[11]];
 for(let i=outline.length-2;i>=0;i--)outline.push([-outline[i][0],outline[i][1]]);
 outline.push(outline[0]);
 for(let i=0;i<outline.length-1;i++){
 let a=outline[i],b=outline[i+1];
 for(let [edge,top] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
 let [x,z]=edge?b:a;
 pos.push(x,top-.5,z);
 let u=a[0]===b[0]?.02+.11*(z+.39):x+.5;
 uv.push(.001+.331*u,.001+.998*top)
 }}
 let geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();return geo
}
const pier=pierCourse();coarse.set(pier,pierCourse(true));
function monuments(){
 for(let {x,z,w,d,k} of world.boxes){
 if(k!=='buttress')continue;
 // Set the stone relief back behind the long standards.
 if(w===3.8){z+=Math.sign(z)*.07;d-=.14}
 let along=d>w,angle=along?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0;
 let width=Math.max(w,d),depth=Math.min(w,d);
 // Footing extends below the lava. The profile stays inside the collider.
 for(let j=-1;j<17;j++)part(x,8+16*j,z,width,16,depth,0xe4d9d4,masonry,pier,0,angle);
 part(x,271.94,z,width-.08,.12,depth-.08,0x715242,masonry,slabs[0],0,angle);
 }
}
monuments();
// Orthographic projection of a 6-cube. Each face spans two of six rotating basis vectors.
yield;
const mosaicSurface=document.createElement('canvas');mosaicSurface.width=mosaicSurface.height=512;
const mosaicPen=mosaicSurface.getContext('2d'),mosaicMap=new T.CanvasTexture(mosaicSurface);
mosaicMap.colorSpace=T.SRGBColorSpace;mosaicMap.anisotropy=4;
const mosaicMat=new T.MeshBasicMaterial({map:mosaicMap,transparent:true,opacity:.81,depthWrite:false,side:T.DoubleSide});
const plane=new T.PlaneGeometry(1,1);
const facets=[];
for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)for(let k=0;k<64;k++){
 let a=1<<i,b=1<<j;if(k&(a|b))continue;
 facets.push({idx:[k,k|a,k|a|b,k|b],tint:(i*5+j*3+k)%7})
}
const tesserae=['#c29b62','#6fc6bf','#954c34','#2e716f','#d3c4a4','#763b4d','#eb8a39'];
let mosaicFrame=-1;
function shiftMosaic(t){
 if(Math.floor(t*16)===mosaicFrame)return;mosaicFrame=Math.floor(t*16);
 let pen=mosaicPen;pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,512,512);pen.translate(256,256);
 let pts=[];
 for(let mask=0;mask<64;mask++){
 let v=Array.from({length:6},(_,i)=>(mask>>i)&1?1:-1);
 for(let [a,b,theta] of [[0,3,t*.067+.4],[1,4,t*.052+.67],[2,5,-t*.07],[3,5,t*.035],[2,4,t*.044],[0,1,t*.052]]){
 let cs=Math.cos(theta),sn=Math.sin(theta);
 [v[a],v[b]]=[cs*v[a]-sn*v[b],sn*v[a]+cs*v[b]]
 }
 let x=0,y=0,z=0;
 for(let i=0;i<6;i++){x+=v[i]*Math.cos(i*Math.PI/6);y+=v[i]*Math.sin(i*Math.PI/6);z+=v[i]*Math.cos(i*5*Math.PI/6)}
 pts.push([x*51,y*51,z])
 }
 function ring(r,color,width){pen.beginPath();pen.arc(0,0,r,0,Math.PI*2);pen.lineWidth=width;pen.strokeStyle=color;pen.stroke()}
 ring(245,'#d7ad71',3);ring(236,'#5e4336',8);ring(228,'#c7a86f',2);
 for(let i=0;i<72;i++){
 pen.rotate(Math.PI/36);pen.fillStyle=i%3?'#ac8555':'#ffd797';pen.fillRect(-1,221,2,i%3?7:19)
 }
 for(let f of facets){
 let p=f.idx.map(k=>pts[k]);f.p=p;
 let area=(p[1][0]-p[0][0])*(p[3][1]-p[0][1])-(p[3][0]-p[0][0])*(p[1][1]-p[0][1]);
 f.size=Math.min(1,Math.abs(area)/1750);f.depth=(p[0][2]+p[2][2])*.5
 }
 // Accumulating translucent enamel keeps overlaps continuous as edges cross.
 pen.lineJoin='round';pen.lineWidth=1.6;
 for(let f of facets){
 if(f.size<.02)continue;
 pen.beginPath();for(let point of f.p)pen.lineTo(point[0],point[1]);pen.closePath();
 pen.globalAlpha=f.size*(.1+.07*Math.sin(f.depth+t*.14));pen.fillStyle=tesserae[f.tint];pen.fill();
 pen.globalAlpha=f.size*.5;pen.strokeStyle='#e7be7e';pen.stroke()
 }
 pen.globalAlpha=1;mosaicMap.needsUpdate=true
}
shiftMosaic(0);
function seal(x,y,z,size,rx=0,ry=0){
 part(x,y,z,size,size,1,0xffffff,mosaicMat,plane,rx,ry)
}
// The moving mosaic surrounds the iris, leaving the pupil clear.
part(0,333,0,32,32,1,0xffffff,mosaicMat,new T.RingGeometry(.36,.5,64),Math.PI/2);
for(let s of [-1,1]){
 for(let y of [0,8,16]){
 seal(0,y+6.384,s*43.55,.97,0,s===1?0:Math.PI);
 seal(0,y+.021,s*42.35,4.4,-Math.PI/2)
 }
 for(let a of [-1,1])for(let y=1;y<261;y+=16)for(let x of [19.6,33.2]){
 seal(a*x,y+.5,s*45.09,4.9,0,s===1?Math.PI:0)
 }
 for(let z of [-32,0,32])for(let h=2.4;h<265;h+=16)
 seal(s*45.22,h,z,4.49,0,Math.PI*.5)
}

const roofMat=paving;
const brassDark=0x5c493a,pewter=0x978779,obsidian=0x2b2729;
function conduit(points,d,color){
 let spline=new T.CatmullRomCurve3(points.map(p=>new V(...p))),last=points[0];
 for(let i=1;i<=12;i++){
 let end=spline.getPoint(i/12).toArray();rod(last,end,d,color);
 if(i%3===0)orb(...end,d*1.25,d*1.25,d*1.25,brassDark);
 last=end
 }}
// The standards occupy shallow slots in the front edge of the gallery.
// Their folds stay outside the playable cube grid, including during lift travel.
const cloth=new T.PlaneGeometry(1,1,24,16);
const brocade=new T.MeshBasicMaterial();
brocade.onBeforeCompile=s=>{
 s.uniforms.clothTime=clockHeat;
 s.vertexShader='uniform float clothTime; attribute vec3 gust; varying vec4 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float hang=1.-uv.y, signedX=2.*uv.x-1.;
 float tall=step(10.,instanceMatrix[1].y);
 float phase=instanceMatrix[3].x*.51;
 float pole=step(instanceMatrix[1].y,2.4);
 float freeEdge=mix(hang,uv.x,pole);
 float billow=gust.x*freeEdge*(1.-tall*.82*smoothstep(.15,.64,abs(hang-gust.z)));
 float travelling=freeEdge*9.+uv.x*2.7+hang*2.-clothTime*13.+phase;
 float wave=sin(travelling)+.32*sin(travelling*1.72+phase);
 float flute=uv.x*27.+sin(hang*6.+phase-clothTime*1.6)*hang*1.22;
 float folds=.69*sin(flute)+.23*sin(2.2*flute)+.08*cos(4.5*flute);
 transformed.z+=(.034*folds+.01*sin(4.*uv.x+clothTime+phase))*freeEdge;
 transformed.z+=(.52*wave+.42*(1.-pole))*billow;
 transformed.x+=billow*(.19*gust.y-.046*cos(travelling)-.13*pole);
 transformed.y+=billow*(.047*wave-.16*pole);
 float hem=.154*abs(signedX)+.036*abs(sin(uv.x*22.));
 transformed.y+=hem*hang*mix(1.,uv.x,pole);
 weave=vec4(signedX,hang,folds+.72*billow*cos(travelling),tall);`);
 s.fragmentShader='varying vec4 weave;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float x=abs(weave.x), h=weave.y, t=weave.w;
 float tide=step(diffuseColor.r,diffuseColor.b);
 float a=max(fwidth(x)*.63,.003), b=max(fwidth(h)*.7,.002);
 float crest=x+abs(h-.408)*2.65;
 float ring=1.-smoothstep(.043-a,.043+a,abs(crest-.53));
 float dart=1.-smoothstep(.127-a,.127+a,x+abs(h-.408)*.94);
 float fork=abs(h-(.408+mix(-1.,1.,tide)*(.318-.32*x)));
 float arc=(1.-smoothstep(.016-b,.016+b,fork))*(1.-smoothstep(.51-a,.51+a,x));
 float rim=1.-smoothstep(.03-a,.03+a,abs(x-.933));
 float gilt=1.-smoothstep(.011-a,.011+a,abs(x-.798));
 gilt=max(gilt,1.-smoothstep(.007-b,.007+b,abs(h-.062)));
 gilt=max(gilt,(1.-smoothstep(.014-a,.014+a,abs(crest-.665)))*step(.15,h));
 float tooth=abs(fract(h*mix(14.,42.,t))-.5);
 gilt=max(gilt,(1.-smoothstep(.018-a,.018+a,abs(x-.856)+tooth*.074))*(1.-smoothstep(.01,.038,b)));
 vec3 dye=diffuseColor.rgb;
 float silk=.75+.27*weave.z+.1*sin(50.*x+3.*weave.z);
 vec3 base=mix(dye*.14,dye*.66,1.-smoothstep(.0,.9,x))*mix(1.,.51,t);
 base=mix(base,vec3(.009,.005,.009),.58*smoothstep(.71,.81,x));
 base=mix(base,vec3(.93,.51,.155),.92*gilt);
 base=mix(base,dye*1.52+.09,rim);
 base=mix(base,mix(vec3(2.,1.76,1.08),vec3(1.,.69,.36),t),max(arc,max(dart,ring)));
 diffuseColor.rgb=silk*base;`);
};
// The central pair rides with the doors. The longer, fixed hangings mark
// the two walls even when a tower hides the lift itself.
function standard(x,top,side,deckZ=0){
 const moving=deckZ!==0,width=moving?3.02:3.34,height=moving?5.06:20.9;
 const z=side*(Sim.R+.072)-deckZ,c=team(side<0?1:0);
 part(x,top-height/2,z,width,height,1,c,brocade,cloth,0,side>0?Math.PI:0);
 rod([x-width*.54,top,z],[x+width*.54,top,z],.105,0xc58b49);
 for(let d of [-1,1]){
 let u=x+d*width*.526;
 orb(u,top,z,.148,.22,.123,ivory,flat);
 part(u,top+.11,z,.091,.47,.091,brassDark,mat,cyl);
 if(moving)rod([u,top,z],[u,top,side*41.7-deckZ],.09,brassDark)
 }
}
function portal(x,y,z,side){
 // Nested spine arches spring from stone pylons outside the main firing lane.
 for(let h of [-1,1]){
 let sx=x+4.8*h;
 part(sx,y+2.1,z,3.54,4.2,1.58,0xdfd5c9,shrine);
 part(sx,y+.18,z,3.63,.37,1.76,brassDark,paving);
 part(sx,y+4.16,z,3.63,.41,1.76,iron,paving);
 for(let a of [-1,1]){
 let col=sx+a*1.68;
 part(col,y+2.15,z+.83*side,.22,4.24,.22,obsidian,mat,cyl);
 for(let j=0;j<10;j++)part(col,y+.36*j+.44,z+.83*side,.29,.098,.29,j%3===1?pewter:brassDark,mat,cyl);
 }
 for(let a of [-1,1])orb(sx+a*.245,y+2.84,z+side*.808,.055,.036,.051,0xff842c,flat);
 for(let j=0;j<5;j++){
 let col=x+h*(3.1+j*.13),depth=z+side*(.83+j*.065);
 conduit([[col,y+.29,depth],[col,y+1.6,depth],[x+h*(2.85+j*.18),y+2.85,depth],[x+h*1.86,y+3.46+.16*j,depth],[x,y+4.03+.09*j,depth]],.13,j%2?obsidian:pewter)
 }
 for(let k=0;k<8;k++){
 let t=k/8,offset=x+h*(.37+2.46*t),v=y+4.16-.99*t*t;
 rod([offset,v+.16,z+side],[offset+.05*h,v-.46-.14*t,z+side],.21,bone,mat,spike)
 }
 }
 orb(x,y+4,z+side,.82,.92,.6,obsidian);
 orb(x,y+3.92,z+1.28*side,.18,.46,.085,hot,flat)
}
for(let s of [-1,1]){
 for(let y of [0,8,16]){
 let n=stash.length;portal(0,0,s*42.2,s);
 let stretch=new T.Matrix4().makeScale(1,1.6,1);stretch.setPosition(0,y,0);
 for(let p of stash.slice(n))p.m.premultiply(stretch)
 }
 for(let a of [-1,1]){
 let x=a*9.36;
 for(let y=-10;y<268;y+=5)part(x,y+2.28,s*50,.35,4.5,9.9,0xcac5be,shrine);
 for(let k=0;k<7;k++){
 let v=a*(12.8+k*6.8);
 for(let j=-1;j<34;j++){
 let h=j*8+1.5;
 part(v,h,s*45.64,6.65,7.89,1.01,0xbfb8c8,masonry,arcade);
 part(v+a*3.35,h,s*45.09,.27,8,.27,pewter,mat,cyl)
 }
 }
 }
 for(let i=-3;i<=3;i++){
 let z=i*16;
 for(let h=-1;h<=270;h+=16){
 if(cities.length&&s===1&&(i===0||i===1)&&h<=31)continue;
 part(s*56.7,h,z,1.6,15.95,15.98,0xe4ddce,(i+3)%2?shrine:paving);
 for(let f of [-1,1])part(s*55.32,h,z+f*7.37,.81,16,.81,brassDark,mat,cyl)
 }
 for(let j=0;j<3;j++){
 let d=s*(45.32-.12*j);
 for(let a of [-1,1])conduit([[d,-10,z+a*7.8],[d,0,z+a*7.82],[d,9,z+a*(7.62-j*.16)],[d,14,z+a*(7.26-j*.35)],[d,20,z+a*7.82]],.17,j%2?obsidian:pewter)
 }
 }
 for(let h=-10;h<=267;h+=8)part(0,h+4,s*55.03,16,7.99,.29,0xf6e9db,shrine);
}

// One transparent pass for the entire gallery. Trace the edges of the buried
// sheets inside the slab instead of sorting overlapping transparent meshes.
const glass=new T.MeshBasicMaterial({transparent:true,opacity:.075,depthWrite:false});
// Record the actual surfaces, including the changing depth of the wall panels.
// The rail's gameplay range extends a little beyond the gallery glass.
const railWalls=[];
function outerPanel(x,y,z,w,h,d,color,material=mat){
 railWalls.push(Sim.box(x,y+h/2,z,w,h,d,'outer'));
 part(x,y,z,w,h,d,color,material)
}
glass.onBeforeCompile=s=>{
 s.uniforms.minerals={value:field};
 s.vertexShader='varying vec3 paneWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`
 paneWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #include <project_vertex>`);
 s.fragmentShader=`
 varying vec3 paneWorld;
 uniform sampler2D minerals;
 // Signed distance inward from the rounded seal on each 8 m bay.
 float insetGlass(vec2 p){
 vec2 d=abs(p)-vec2(3.25,3.365);
 return .39-length(max(d,0.))-min(max(d.x,d.y),0.);
 }
 `+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 eye=cameraPosition-paneWorld;
 float range=length(eye);
 float closeGlass=1.-smoothstep(14.,42.,range);
 vec3 viewRay=eye/max(.001,range);
 float grazing=pow(max(0.,1.-abs(viewRay.x)),3.);
 vec2 planeUV=paneWorld.zy;
 vec2 bay=mod(planeUV,8.)-4.;
 float aa=clamp(max(fwidth(planeUV.x),fwidth(planeUV.y)),.001,.07);
 outgoingLight=diffuseColor.rgb*vec3(.17,.22,.255);
 diffuseColor.a+=.135*grazing;
 if(closeGlass>0.){
 // Refraction through glass (n = 1.5) limits the parallax even at grazing angles.
 vec2 stepUV=-.135*viewRay.zy*inversesqrt(1.25+viewRay.x*viewRay.x);
 vec3 edges=vec3(insetGlass(bay),insetGlass(bay+stepUV),insetGlass(bay+2.*stepUV));
 vec3 glints=1.-smoothstep(vec3(.004),vec3(.012+aa),abs(edges-vec3(.035,.093,.151)));
 float rim=dot(glints,vec3(.87,.64,.46))*.016/(.016+aa);
 float depth=min(edges.x,min(edges.y,edges.z));
 float seal=1.-smoothstep(-.02,.16,depth);
 // Mineral blooms, fine pits and runoff collect at the frame and lower sill.
 vec2 cloud=texture2D(minerals,planeUV*.23).rg;
 float runs=texture2D(minerals,planeUV*vec2(3.7,.095)+cloud*.017).r;
 vec2 grain=texture2D(minerals,planeUV*5.7).rg;
 float damp=1.-smoothstep(.0,.82+max(0.,-bay.y)*.105,edges.x);
 float salt=smoothstep(.53,.82,.39*cloud.g+.36*runs+.25*grain.r);
 float patina=(.13+.87*damp)*salt+.24*smoothstep(.85,.96,grain.g);
 // A soft reflection with a fainter return from the second surface.
 vec2 lightUV=planeUV-3.8*viewRay.zy;
 float band=mod(lightUV.x+.24*lightUV.y+.06*cloud.r,8.)-4.;
 float gleam=(1.-smoothstep(.0,.55,abs(band)))+.45*(1.-smoothstep(.0,.14,abs(band+.68)));
 outgoingLight+=closeGlass*(vec3(.085,.18,.19)*gleam+vec3(.28,.37,.31)*patina);
 outgoingLight=mix(outgoingLight,vec3(.006,.072,.076)+.055*cloud.r,seal*closeGlass*.9);
 outgoingLight+=closeGlass*(vec3(.33,.74,.72)*rim+vec3(.38,.17,.045)*glints.x);
 diffuseColor.a+=closeGlass*(.072*gleam+.24*patina+.41*seal+.38*rim);
 diffuseColor.a=min(.88,diffuseColor.a);
 }
 #include <opaque_fragment>`);
};
for(let s of [1,-1]){
 for(let a of [1,-1]){
 for(let k=0;k<12;k++){
 let x=(11+k*4.4)*a;
 outerPanel(x,129,s*49.5,4.2,280,4+rand()*2,iron,panel);
 for(let y=-9;y<264;y+=8)glow(x,y,s*45.4,2.1,.11,.14,y%3?hot:ivory)
 }
 outerPanel(a*9.9,129,s*50,.9,280,11,black,panel);
 for(let i=0;i<4;i++)part(a*(8.4+i*.29),129,s*53,.13,280,.13,metal,mat,cyl);
 for(let x of [40.2,43.25])for(let z of [11,17,28,32])part(s*x,129,a*z,.24,280,.24,black);
 for(let i=0;i<5;i++){
 let x=a*(12+i*5.7),v=34+rand()*8;
 rod([x,v+286,s*45],[x*.5,315,s*9],.13,black);rod([x*.5,315,s*9],[x,v+286,-s*45],.13,black)
 }}
 for(let x of [-7,7]){
 let tip=x*.66;
 rod([x,15,s*40.84],[x,27,s*40.84],.69,black);
 rod([x,27,s*40.84],[tip,34,s*40.84],1.28,bone,mat,spike);
 for(let i=0;i<9;i++){
 let height=15.23+i*1.35;
 part(x,height,s*40.84,1,.39,1,0x90714f,mat,cyl);
 glow(x,height+.25,s*40.84,.7,.095,.7,hot)
 }}
 outerPanel(0,129,s*57,22,280,2,iron,panel);
 for(let x of [-8,-4,4,8])glow(x,129,s*54.9,.13,280,.1,team(s<0?1:0));
 for(let k=-7;k<=7;k++){
 outerPanel(45.55*s,129,k*8,.6,280,.72,black,panel);
 glow(45.2*s,129,k*8,.1,280,.09,0xff9d46);
 outerPanel(45.55*s,129,k*8+4,.32,280,7.7,0x68cbe0,glass);
 }
 for(let y=-8;y<284;y+=8){
 outerPanel(s*45.5,y,0,.7,.49,114,iron);
 if(y>264){
 // Meet the end beams at the inner edge. Overlapping the corners
 // put two different sets of panel UVs on the same horizontal face.
 part(0,y,s*43,90,.6,4,black,panel);part(s*43,y,0,4,.6,82,black,panel);
 for(let k=-33;k<36;k+=7){glow(k,y,s*40.93,2.2,.15,.25,ivory);glow(s*40.93,y,k,.25,.15,2.2,hot)}
 }}
 for(let x of [-32,-16,16,32])standard(x,26.64,s)
}
// The last symposium. Each glass bay contains a reclining patron on a
// bronze kline. Build in local coordinates and instance by geometry/material.
bake(scene,true);
yield;
let racks=[];
const gold=0xcb9650,oldGold=0x886036,marrow=0xd2ba92,shadowBone=0x806752;
const fossilMap=fossilTile(T);
const fossil=options=>fossilFinish(physical({roughness:.82,metalness:.025,...options}),fossilMap,settings.normals!==false);
const marrowSkin=fossil(),joint=0xa08263;
const velvet=physical({roughness:.93,metalness:0});
const relicMetal=physical({roughness:.41,metalness:.61});
const brocadeSeat=physical({roughness:.91,metalness:.015});
for(const surface of [brocadeSeat,relicMetal]){
 const cloth=surface===brocadeSeat;
 surface.customProgramCacheKey=()=>cloth?'banquet-cloth':'banquet-bronze';
 surface.onBeforeCompile=shader=>{
 shader.uniforms.decayMap={value:paving.map};
 shader.vertexShader='varying vec2 oldUv;\n'+shader.vertexShader.replace('#include <project_vertex>','oldUv=uv;\n#include <project_vertex>');
 shader.fragmentShader='varying vec2 oldUv; uniform sampler2D decayMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float aging=texture2D(decayMap,fract(oldUv*vec2(4.,2.))).g;
 ${cloth?`
 vec2 quilting=oldUv*vec2(21.,8.);
 vec2 seam=abs(fract(vec2(quilting.x+quilting.y,quilting.x-quilting.y))-.5);
 float edgeThread=min(seam.x,seam.y);
 float tuft=smoothstep(.0,.32,edgeThread);
 diffuseColor.rgb*=vec3(.39+.38*tuft+1.6*aging);
 diffuseColor.rgb+=vec3(.082,.042,.012)*(1.-smoothstep(.0,.034,edgeThread));
 `:`
 diffuseColor.rgb*=.49+2.6*aging;
 float flute=sin(100.53*oldUv.x);
 diffuseColor.rgb*=.77+.23*flute*flute;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.126,.112),smoothstep(.105,.18,aging)*.71);
 `}`)
 }
}
const vessel=new T.LatheGeometry([[0,0],[.32,.01],[.32,.06],[.12,.11],[.065,.19],[.075,.57],[.31,.67],[.42,.84],[.45,1.08],[.48,1.11],[.43,1.14],[.37,.9],[.29,.79],[0,.72]].map(a=>new T.Vector2(...a)),24);
const trim=new T.TorusGeometry(.5,.041,6,24);
const cushion=new T.SphereGeometry(.5,24,16);
{
 let attr=cushion.attributes.position;
 for(let i=0;i<attr.count;i++){
 let curve=x=>.5*Math.sign(x)*Math.pow(Math.abs(2*x),.46);
 attr.setXYZ(i,curve(attr.getX(i)),curve(attr.getY(i)),curve(attr.getZ(i)))
 }
 cushion.computeVertexNormals()
}
const collection=globalThis.TurmalinArt;
function restored(data,stride=3){
 function raw(s,kind){let bytes=atob(s),a=new Uint8Array(bytes.length);for(let i=0;i<bytes.length;i++)a[i]=bytes.charCodeAt(i);return new kind(a.buffer)}
 let g=new T.BufferGeometry(),v=raw(data.v,Float32Array);
 if(stride===3)g.setAttribute('position',new T.BufferAttribute(v,3));
 else{
 let b=new T.InterleavedBuffer(v,8);
 for(let [key,k,n] of [['position',0,3],['normal',3,3],['uv',6,2]])g.setAttribute(key,new T.InterleavedBufferAttribute(b,n,k))
 }
 g.setIndex(new T.BufferAttribute(raw(data.i,Uint16Array),1));
 if(stride===3)g.computeVertexNormals();
 if(data.tint)g.setAttribute('color',new T.BufferAttribute(raw(data.tint,Uint8Array),3,true));
 return g
}
let effigy=null,effigyLevels=[],lance=null;

// Cthulhu's Final Party. All guests travel with the viewing gallery.
const husk=new T.SphereGeometry(.5,18,14);
{
 const p=husk.attributes.position;
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x);
 const r=1-.18*Math.pow(Math.sin(5*a+2*y),4)-.12*Math.pow(Math.sin(9*a-2*y),6)-.12*Math.sin(16*y+a*3);
 p.setXYZ(i,x*r,.87*y-.12*Math.pow(2*y,6),z*r)
 }
 husk.computeVertexNormals()
}
function feast(variant,guest,bay){

 const wine=[0x69182b,0x302444,0x144041][variant],fabric=[0x97263e,0x533150,0x206364][variant];
 const gilt=(x,y,z,w,h,d)=>part(x,y,z,w,h,d,gold,relicMetal);
 const pad=(x,y,z,w,h,d,c,angle=0)=>part(x,y,z,w,h,d,c,brocadeSeat,cushion,0,0,angle);
 const band=(x,y,z,d,c=gold)=>part(x,y,z,d,d,d,c,relicMetal,trim,Math.PI/2);
 const boneLine=(a,b,d,c=marrow)=>{
 rod(a,b,d,c,marrowSkin);
 for(let pt of [a,b])orb(...pt,d*1.52,d*1.32,d*1.56,c===marrow?joint:c,marrowSkin)
 };
 function strand(points,diam,c,taper=0,count=9,surface=marrowSkin){
 const path=new T.CatmullRomCurve3(points.map(a=>new V(...a))).getPoints(count);
 for(let i=1;i<=count;i++)rod(path[i-1].toArray(),path[i].toArray(),diam*(1-taper*(i-1)/count),c,surface)
 }
 // A deep padded daybed with a rolled headrest and gilded inlay.
 part(0,.71,0,12.5,.46,3.8,0x311a1c,panel);gilt(0,.88,0,12.6,.072,3.86);
 for(let x of [-5.7,5.7])for(let z of [-1.6,1.6]){
 part(x,.45,z,.45,.84,.45,oldGold,mat,cyl);band(x,.26,z,.62)
 }
 pad(0,1.28,0,12.6,.92,3.92,wine);
 pad(0,1.57,0,12.2,.51,3.76,fabric);
 pad(-4.75,2.78,-.56,1.57,4.27,3.16,wine,.45);
 pad(-3.64,2.89,-.64,1.17,3.16,2.82,fabric,.53);
 pad(1.05,2.1,-1.34,8.29,1.22,1.22,wine);
 for(let x=-5.7;x<=5.7;x+=.48){
 orb(x,1.19,1.91,.083,.086,.093,gold);
 rod([x,.66,1.93],[x+.23,.87,1.93],.033,gold)
 }
 for(let z of [-1.65,1.65]){
 strand([[-3.4,.91,z],[-4.72,1.89,z],[-5.72,4.6,z],[-6.36,4.88,z],[-6.47,4.36,z],[-6.18,4.38,z]],.174,gold,.4,20,relicMetal);
 orb(-6.19,4.36,z,.29,.29,.29,gold)
 }
 function cup(x,y,z,scale=1){
 const s=scale;
 part(x,y-.36*s,z,s,s,s,gold,relicMetal,vessel);
 band(x,y+.75*s,z,.94*s);
 band(x,y+.37*s,z,.7*s,oldGold);
 orb(x,y+.7*s,z,.84*s,.045*s,.84*s,0x310c1b)
 }
 let toast=[-2.65,5.63,2.11];
 if(guest==='spider'){
 // Atlach rests against the bolster. The same transform places the stem
 // between the sculpted fingers on all three levels of detail.
 pad(2.27,2.24,-.56,4.7,1.47,2.73,wine,-.21);
 pad(-2.01,2.33,-.57,3.54,1.18,2.77,fabric,.24);
 // Deep creases and contact shadows where the body sinks into the pads.
 part(1.42,2.76,-.55,3.28,.34,2.45,0x101018,velvet,cushion,0,0,-.17);
 part(-1.35,2.68,-.65,2.35,.27,2.09,0x151823,velvet,cushion,0,0,.22);
 if(collection&&collection.idol){
 // Bend the near pair of legs down at the joints to clear the toast.
 effigyLevels=collection.idol.map(data=>{
 const geo=restored(data),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
 const weight=T.MathUtils.smoothstep(x,1.12,2.38)*T.MathUtils.smoothstep(z,.08,1.93)*(1-T.MathUtils.smoothstep(y,1.48,2.06));
 p.setY(i,y-1.11*weight)
 }
 geo.computeVertexNormals();
 return geo
 });
 effigy=new T.Mesh(effigyLevels[1],fossil({color:0xfff1de,vertexColors:!!collection.idol[0].tint}));
 effigy.position.set(-.37,3.72,-.12);
 effigy.rotation.set(.13,-1.09,.24,'ZXY');
 effigy.scale.setScalar(1.25);
 bay.add(effigy);
 effigy.updateMatrix();
 const socket=(x,y,z)=>new V(x,y,z).applyMatrix4(effigy.matrix).toArray();
 const hand=socket(.605,1.4,2.405);cup(...hand,1.12);toast=[hand[0],hand[1]+.84,hand[2]];
 }else{
 // Original arachnid skeleton for installations without the sculpture.
 for(let j=0;j<11;j++){
 let t=j/10,r=.76+1.92*Math.sin(t*3.14);
 part(.26+3.48*t,3.06-.22*t,-.5,r,r,r,marrow,marrowSkin,trim,0,1.57,.14)
 }
 orb(-.56,3.39,0,2.17,1.62,2.11,marrow,marrowSkin);
 for(let i=0;i<6;i++)orb(-1.32+i*.29,3.65+.14*Math.sin(i*.62),.88,.27,.39,.31,0x170d0a);
 for(let s of [-1,1])for(let i=0;i<4;i++){
 let q=[-.6+i*.36,3.12,.15],k=[s*(1.9+i*.95),6.87-i*.73,-1+i*.78],a=[s*(.65+i*.83),7-i*.73,1+i*.53];
 boneLine(q,k,.21);boneLine(k,a,.145);rod(a,[a[0]-s*.46,a[1]-.66,a[2]+.16],.21,marrow,marrowSkin,spike)
 }
 boneLine([-.84,3.01,.36],[-1.69,3.68,1.78],.15);
 boneLine([-1.69,3.68,1.78],[-2.65,4.75,2.11],.12);cup(-2.65,4.75,2.11,1.2)
 }
 }else{
 // Articulated lumbar chain, barrel ribs wrapping from spine to sternum.
 const lift=variant===1?.46:variant===2?-.18:0;
 const spine=t=>[.42-3.85*t,2.11+(2.18+lift)*t-.32*Math.sin(t*Math.PI),-.37-.35*t];
 for(let i=0;i<=19;i++){
 let p=spine(i/19);
 orb(...p,.31,.32,.38,i%2?marrow:0xba9970,marrowSkin);
 rod(p,[p[0]-.23,p[1]+.14,p[2]-.29],.17,shadowBone,marrowSkin,spike)
 }
 for(let i=0;i<10;i++){
 let t=.32+i*.06,[x,y,z]=spine(t),r=.56+.47*Math.sin((i+1)*Math.PI/11);
 for(let s of [-1,1]){
 let a=s*r,b=[x+.23,y+.18,z+1.54*r];
 strand([[x,y,z],[x+.57*a,y+.89*a,z+.18],[x+.61*a+.28,y+.91*a-.14,z+.98*r],[x+.32*a+.46,y+.58*a,z+1.47*r],b],.115,i%3?marrow:0xb89c75,.45)
 }
 }
 boneLine([-2.47,4.07+lift,.61],[-.65,2.74,.69],.19);
 if(guest==='conch'||guest==='deep'){
 // A tail that trails over the far arm of the couch.
 let last=[.36,2.38,0];
 for(let i=1;i<=29;i++){
 let t=i/29,p=[.36+6.6*t-.7*t*t,2.38+.96*Math.sin(t*5.8)-1.12*t*t+1.23*t,2.52*t*t],r=.62*(1-.83*t);
 rod(last,p,r*1.21,shadowBone,marrowSkin);orb(...p,r,r*1.36,r*1.3,marrow,marrowSkin);
 rod(p,[p[0]-.12,p[1]+r*2,p[2]],r*.5,marrow,marrowSkin,spike);
 if(i%5===1)part(...p,r*1.53,r*1.53,r*1.53,gold,relicMetal,trim,0,Math.PI/2);
 last=p
 }
 }else for(let s of [-1,1]){
 orb(.37,2.32,s*.42,.97,1.04,.46,0xaa906c,marrowSkin);
 let knee=[2.6,2.2+(s>0?.11:.97+variant*.2),s*.64],ankle=[4.97,2.1,s*.84];
 boneLine([.55,2.26,s*.47],knee,.27);boneLine(knee,ankle,.205);
 boneLine([2.62,knee[1]-.12,knee[2]+.16],[4.88,2,ankle[2]+.13],.091);
 for(let j=0;j<4;j++)boneLine(ankle,[5.52+.16*Math.sin(j),2.02+.18*j,ankle[2]+.12*j],.09)
 }
 // Long skull tipped toward the cup, paired orbits, fluted crest and mandible.
 const h=4.98+lift,head=[-3.48,h,.06];
 if(guest==='host'||guest==='deep'){
 // A bleached mantle, six empty sockets and a beard of jointed feelers.
 const king=guest==='host',cx=-2.95,cy=h+.12;
 boneLine(spine(1),[cx,cy,.25],.4);
 part(cx-.28,cy+.52,-.1,2.52,king?2.89:2.08,2.25,marrow,marrowSkin,sphere,-.28,0,.39);
 orb(cx,cy,.64,2.15,1.56,1.46,0xb79877,marrowSkin);
 for(let s of [-1,1]){
 for(let i=0;i<3;i++){
 let x=cx+s*(.41+.28*i),y=cy+.12+i*.25,z=1.29-i*.16,d=.55-i*.085;
 part(x,y,z,d,d*.73,d*.42,0x211218,velvet,sphere,0,s*.32,s*.45);
 boneLine([x-s*.25,y+.11,z],[x+s*.21,y+.34,z-.18],.107)
 }
 const elbow=[cx+s*2.08,cy+1.53,-1.62];
 boneLine([-2.77,3.8,-1],elbow,.24);
 for(let j=0;j<5;j++){
 const x=cx+s*(2.18+.48*j),y=cy+.48+.58*j;
 strand([elbow,[x,y,-1.76],[x+.48*s,y-.8,-1.94],[x+.8*s,3.1+.36*j,-2.16]],.155,king?marrow:shadowBone,.91,12)
 }
 }
 for(let i=-4;i<=4;i++){
 let x=cx+.19*i,d=1.83+.73*Math.cos(i*1.6),a=.39*i;
 const knots=[[x,cy-.19,1.19],[x+.48*a,cy-.87,1.64],[x+.57*a+.19*Math.sin(i),cy-d,1.94],[x+.29*a+.45,cy-d-.19,2.14],[x+.63,cy-d+.17,2.2]];
 strand(knots,.265,0xb3946e,.88,18);
 const curl=new T.CatmullRomCurve3(knots.map(p=>new V(...p))).getPoints(15);
 for(let k=1;k<14;k++){
 const r=.155*(1-k/21),pt=curl[k];
 orb(pt.x,pt.y,pt.z+r*.65,r,r*.79,r*.55,k%5?ivory:gold,k%5?marrowSkin:relicMetal)
 }
 }
 if(king){
 for(let j=-6;j<=6;j++){
 const x=cx-.5+.18*j,y=cy+1.25,z=.73-.016*j*j;
 rod([x,y,z],[x+.105*j,cy+2.92-.15*Math.abs(j),z-.7],.31,j%2?oldGold:gold,relicMetal,spike);
 orb(x,y,z,.218,.221,.213,j?gold:0x249d88)
 }
 }
 }else if(guest==='ibis'){
 // An arched cervical column and a long broken bill.
 const neck=new T.CatmullRomCurve3([spine(1),[-3.72,h+.16,0],[-3.22,h+1.36,-.18],[-2,h+1.23,.14]].map(p=>new V(...p))).getPoints(16);
 for(let i=0;i<neck.length;i++){
 let p=neck[i];
 orb(p.x,p.y,p.z,.33,.36,.41,i%4?marrow:gold,i%4?marrowSkin:relicMetal);
 rod(p.toArray(),[p.x-.42,p.y+.13,p.z-.14],.17,shadowBone,marrowSkin,spike)
 }
 part(-1.97,h+1.24,.15,1.96,1.18,1.41,marrow,marrowSkin,sphere,.13,-.25,-.28);
 orb(-1.77,h+1.25,.78,.85,.69,.32,0x1d1012);
 part(-1.77,h+1.26,.9,.81,.76,.8,oldGold,relicMetal,trim);
 for(let s of [-1,1])strand([[-1.46,h+1.09,.29],[-.55,h+.78+s*.16,.82],[.29,h+.09+s*.18,1.54],[.73,h-.59+s*.19,1.75]],s>0?.36:.2,s>0?marrow:shadowBone,.93,16);
 for(let i=0;i<9;i++){
 let t=i/8;
 rod([-2.27,h+1.58,.08],[-4.8+2.17*t,h+1.51+1.29*t,-1],.21,i%2?gold:marrow,i%2?relicMetal:marrowSkin,spike)
 }
 }else if(guest==='conch'){
 // A spiral shell, ring of teeth and two additional pairs of drinking arms.
 boneLine(spine(1),head,.25);
 let prev;
 for(let j=0;j<72;j++){
 let a=j*.207,r=.13+.101*a,x=-3.37+r*Math.cos(a),y=h+.43+r*Math.sin(a);
 let p=[x,y,.54-.05*a];
 if(prev)rod(prev,p,.31+.026*a,marrow,marrowSkin);
 rod(p,[x+.45*Math.cos(a),y+.45*Math.sin(a),.84],.16,j%5?shadowBone:gold,j%5?marrowSkin:relicMetal,spike);
 prev=p
 }
 orb(-3.02,h,.91,1.52,1.51,.44,0x1e1218);
 for(let j=0;j<22;j++){
 let a=j*Math.PI/11;
 rod([-3.02+.72*Math.cos(a),h+.72*Math.sin(a),1.01],[-3.02+.42*Math.cos(a),h+.42*Math.sin(a),1.26],.15,marrow,marrowSkin,spike)
 }
 for(let i=0;i<4;i++){
 const x=-1.52+1.53*i,y=h+.64+.51*Math.sin(1.7*i),z=.3+.3*i;
 const elbow=[x-.53,3.75+i*.15,z-.76];
 boneLine(spine(.95-.16*i),elbow,.14);boneLine(elbow,[x,y,z],.119);cup(x,y,z,.7+i*.08);
 for(let j=-1;j<2;j++)strand([[x,y,z],[x-.2,y+.09*j,z+.12],[x+.12,y+.09*j,z+.1]],.078,marrow,.53,5)
 }
 }else{
 boneLine(spine(1),head,.28);
 part(-3.65,h+.24,-.33,1.88,1.61,2.22,marrow,marrowSkin,sphere,-.28,0,.27);
 orb(-3.24,h,.53,1.43,1.16,1.05,0xb19772,marrowSkin);
 orb(-3.05,h-.45,.79,1.12,.57,.79,marrow,marrowSkin);
 orb(-2.95,h-.84,.79,.92,.35,.55,0x231613);
 for(let s of [-1,1]){
 let x=-3.27+s*.385;
 part(x,h+.027-s*.115,.984,.655,.55,.3,0x170f14,mat,sphere,0,0,-.25+s*.38);
 boneLine([x-.29,h+.24-s*.09,.98],[x+.2,h+.31-s*.13,.95],.105);
 strand([[x-.21,h-.14,.94],[x,h-.31,.99],[x+.29,h-.15,1]],.083,marrow,.2,5);
 strand([[-3.36+s*.68,h-.14,.51],[-3.02+s*.59,h-.88,.65],[-2.81+s*.36,h-1.09,1.06],[-2.84,h-1.06,1.16]],.138,marrow);
 strand([[-3.7+s*.72,h+.33,.09],[-4.1+s*1.24,h+.92,-.1],[-4.7+s*1.66,h+1.04,-.43],[-4.93+s*1.74,h+1.64,-.91]],.32,0xc0a37a,1,16);
 for(let k=0;k<6;k++){
 let x=-3.05+s*k*.085,z=1.19-k*.037;
 rod([x,h-.56,z],[x+.08,h-.84-(k===4?.23:0),z+.04],.1,ivory,marrowSkin,spike);
 rod([x+.15,h-1,z],[x+.17,h-.84,z],.085,marrow,marrowSkin,spike)
 }
 }
 orb(-3.09,h-.29,1.145,.27,.32,.18,0x271917);
 for(let k=-4;k<=4;k++){
 let x=-3.55+k*.16;
 rod([x,h+.77,.32],[x-.38,h+1.76-.19*Math.abs(k),-.26],.21,k%2?gold:oldGold,relicMetal,spike)
 }
 for(let k=-6;k<=6;k++)orb(-3.55+k*.131,h+.63-k*.045,.72-k*k*.006,.17,.17,.17,k?gold:0x36d5b9);
 }
 // Outstretched arm, fingers still curled around a raised wine cup.
 const palm=[.87,3.54+lift,.83],elbow=[-.5,3.04,.3];
 boneLine([-2.54,4.13+lift,-.21],elbow,.206);
 boneLine(elbow,palm,.138);boneLine([-.56,3.19,.47],[.85,palm[1]+.12,.93],.104);
 for(let j=0;j<4;j++){
 let a=[1.06,palm[1]+.12*j,.96],b=[1.36,a[1]+.075,1.16];
 boneLine(palm,a,.075);boneLine(a,b,.069);boneLine(b,[1.51,b[1]-.04,.94],.059)
 }
 part(1.34,palm[1]-.1,.88,1.12,1.16,1.12,gold,relicMetal,vessel);
 band(1.34,palm[1]+1.18,.88,.99);orb(1.34,palm[1]+1.13,.88,.93,.055,.93,0x53091e);
 boneLine([-2.65,3.95+lift,.69],[-3.31,2.59,1.65],.21);
 boneLine([-3.31,2.59,1.65],[-2.44,1.47,2.28],.146);
 boneLine([-3.19,2.63,1.73],[-2.3,1.54,2.27],.11);
 for(let j=0;j<5;j++){
 let x=-2.7+j*.159;
 boneLine([-2.39,1.57,2.27],[x,1.21,2.4],.095);
 boneLine([x,1.21,2.4],[x+.05,.78+Math.abs(2-j)*.104,2.43],.077)
 }
 }
 if(typeof Ruins!=='undefined')Ruins.threads(T,bay,guest,variant,effigy,toast);
 // Low offering table, repoussé dishes, pomegranates, grapes and amphora.
 part(2,.65,2.96,6.35,.2,1.91,0x3e2420);gilt(2,.75,2.96,6.45,.09,1.95);
 for(let x of [-.85,4.81])part(x,.35,2.96,.21,.65,.82,oldGold);
 for(let x of [.03,2.04]){
 orb(x,.89,2.94,1.86,.24,1.56,gold,relicMetal);band(x,1.01,2.94,1.59);
 // Dried clusters, naked stems and two leathery pomegranates.
 const skin=[0x311922,0x463029,0x4e2a20,0x27171a,0x38201c];
 if(x<1){
 for(let j=0;j<4;j++){
 let z=2.49+.26*j;
 strand([[x-.72,1.06,z],[x-.14,1.36,z-.05],[x+.56,1.14,z+.08],[x+.83,1.51,z+.06]],.042,0x84613e,.7,7,mat);
 for(let i=0;i<6;i++){
 let t=i*.21,point=[x-.59+t,1.11+.17*Math.sin(3*t)+.06*(i%2),z+.04*Math.cos(4*i+j)];
 rod(point,[point[0]-.095,point[1]+.14,point[2]+.08],.021,0x735334);
 if((j+2*i)%5)part(...point,.226,.312,.24,skin[(i*3+j)%5],velvet,husk,i,0,.4*j)
 }}
 }else for(let j=0;j<3;j++){
 let a=x-.49+.45*j,b=j===1?1.39:1.28,c=3.12-j%2*.47,r=j===1?.92:.72;
 part(a,b,c,r,r,r,j===1?0x642e1c:0x492824,velvet,husk,.22,j,-.21);
 for(let k=0;k<5;k++){
 let t=k*1.257;
 rod([a,b+.22,c],[a+.15*Math.sin(t),b+.38,c+.15*Math.cos(t)],.093,0x73402b,mat,spike)
 }
 for(let k=-2;k<=2;k++){
 let px=a+.046*k,py=b+.066*k,pz=c+r*(.405-.022*k*k);
 orb(px,py,pz,.106,.133,.085,0x1d1011);orb(px+.016,py,pz+.035,.053,.08,.046,k%2?0x923626:0x65221e)
 }
 }
 }
 orb(4,1.48,2.97,1.05,1.52,1.06,0x763529);
 part(4,2.23,2.97,.45,.87,.45,oldGold,relicMetal,cyl);
 for(let y of [2.28,2.56,2.69])band(4,y,2.97,.59);
 for(let s of [-1,1])strand([[4+s*.15,2.39,2.97],[4+s*.71,2.21,2.97],[4+s*.42,1.61,2.97]],.091,gold,0,9,relicMetal);
 part(-.99,.84,3.41,.63,.66,.63,gold,relicMetal,vessel);
}
// Bake a distant view of each feast once. Keep the actual pose, colours and
// lifted cup, but leave the upholstery stitching, fruit skins and webs up close.
// Use the same lighting path on both sides of the detail boundary. Store
// world-independent normals, so the moving lamps and lava still light the
// single merged mesh. Never bake a second, unlit exposure into the colours.
const guestPaint=physical({vertexColors:true,roughness:.82,metalness:.025});
const guestBall=new T.SphereGeometry(.5,6,4),guestRing=new T.TorusGeometry(.5,.047,3,10);
const guestShapes=new Map([...coarse,[cushion,cube],[husk,guestBall],[trim,guestRing]]);
function distantFeast(detail){
 const pieces=[],scale=new V(),v=new V(),normal=new T.Matrix3(),ink=new T.Color();
 let points=0,indices=0;
 function add(geo,m,color){
 pieces.push({geo,m,color});
 points+=geo.attributes.position.count;
 indices+=geo.index?geo.index.count:geo.attributes.position.count
 }
 for(const a of stash){
 scale.setFromMatrixScale(a.m);
 const size=Math.max(scale.x,scale.y,scale.z);
 if(size<.14||a.geo===cyl&&scale.x<.065)continue;
 const geo=a.geo===sphere&&size>.58?guestBall:guestShapes.get(a.geo)||a.geo;
 add(geo,a.m,a.color)
 }
 if(effigy&&effigy.parent===detail)add(effigyLevels[2],effigy.matrix,0xfff1de);
 const xyz=new Float32Array(points*3),rgb=new Uint8Array(points*3),norms=new Int8Array(points*3);
 const ids=points>65535?new Uint32Array(indices):new Uint16Array(indices);
 let base=0,cursor=0;
 for(const {geo,m,color} of pieces){
 const {position,normal:n,color:tint}=geo.attributes;
 normal.getNormalMatrix(m);ink.set(color);
 for(let i=0;i<position.count;i++){
 const offset=(base+i)*3;
 v.fromBufferAttribute(position,i).applyMatrix4(m).toArray(xyz,offset);
 v.fromBufferAttribute(n,i).applyNormalMatrix(normal);
 v.multiplyScalar(127).round().toArray(norms,offset);
 rgb[offset]=Math.round(255*ink.r*(tint?tint.getX(i):1));
 rgb[offset+1]=Math.round(255*ink.g*(tint?tint.getY(i):1));
 rgb[offset+2]=Math.round(255*ink.b*(tint?tint.getZ(i):1))
 }
 const index=geo.index;
 for(let j=0,count=index?index.count:position.count;j<count;j++)ids[cursor++]=base+(index?index.getX(j):j);
 base+=position.count
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.BufferAttribute(rgb,3,true));
 geo.setAttribute('normal',new T.BufferAttribute(norms,3,true));
 geo.setIndex(new T.BufferAttribute(ids,1));geo.computeBoundingSphere();
 return new T.Mesh(geo,guestPaint)
}
// Five episodes on the unbroken wall opposite the city fissure.
const chronicle=loader.load('chronicle.jpg');
chronicle.colorSpace=T.SRGBColorSpace;chronicle.anisotropy=4;
function historyWall(rack){
 const skin=physical({map:chronicle,emissiveMap:chronicle,emissive:0xffe6c6,
  emissiveIntensity:.42,metalness:.34,roughness:.71,displacementMap:chronicle,
  displacementScale:.17,bumpMap:settings.normals===false?null:chronicle,bumpScale:.044});
 const mural=new T.Mesh(new T.PlaneGeometry(39.8,12,168,56),skin);
 mural.position.set(4,9.3,-3.67);rack.add(mural);
 part(4,9.3,-3.98,40.5,12.58,.56,iron,panel);
 for(const side of [-1,1]){
  part(4,9.3+6.08*side,-3.47,40.4,.18,.38,oldGold);
  part(4+20.02*side,9.3,-3.48,.24,12.3,.34,oldGold)
 }
}
yield;
let sampleFeast;
for(let s of [-1,1]){
 let rack=group(scene);rack.position.x=51*s;rack.rotation.y=-s*Math.PI/2;racks.push(rack);
 if(s<0)historyWall(rack);
 part(0,-.13,0,111,.32,10,iron,panel);glow(0,.05,4.92,111,.1,.1,hot);bake(rack);
 for(let k=-2;k<=2;k++){
 let bay=group(rack);bay.position.x=k*16+4;
 const guest=(s>0?['deep','ibis','spider','conch','king']:['ibis','king','host','deep','conch'])[k+2];
 const detail=group(bay);
 feast((k+2+(s<0?1:0))%3,guest,detail);
 const distant=distantFeast(detail);
 bake(detail);bay.add(distant);
 detail.visible=false;bay.userData={detail,distant};
 if(guest==='spider')sampleFeast=detail;
 if(k%2)bay.scale.x=-1
 }
 light(rack,0xffbb79,67,0,6,4,27)
}
// The private build may supply a purchased sculpture and a textured lance.
// The ordinary source build contains only procedural authoring geometry.
if(collection&&collection.lance){
 let d=collection.lance,tex=loader.load(d.Albedo),fire=loader.load(d.Emission);
 tex.colorSpace=fire.colorSpace=T.SRGBColorSpace;
 lance={geo:restored(d,8),material:physical({map:tex,normalMap:settings.normals===false?null:loader.load(d.Normal),roughness:.44,metalness:.35,emissive:0xef9047,emissiveMap:fire,emissiveIntensity:1.75})}
}
// The artist slot renders the same local mesh in flight and on the ground.
// Atlas quadrants: fretted light, arched relief, bronze deck, ribbed side light.
const glyphMap=loader.load('vault.jpg');glyphMap.colorSpace=T.SRGBColorSpace;glyphMap.anisotropy=4;
const etched=settings.normals===false?null:loader.load('vault-normal.jpg');
if(etched)etched.anisotropy=4;
function vaultShader(s){
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','')
 .replace('#include <color_fragment>',`#include <color_fragment>
 vec3 hue=diffuseColor.rgb;
 vec3 alloy=texture2D(map,vMapUv).rgb;
 float lamp=smoothstep(.35,.8,alloy.g);
 vec3 lightInk=mix(hue,vec3(1.),.15);
 diffuseColor.rgb=alloy*mix(vec3(.74),hue,.35)*(1.-lamp);`)
 .replace('#include <emissivemap_fragment>',`
 float rim=1.-abs(dot(normal,normalize(vViewPosition)));
 vec3 sheen=alloy*(vec3(.10)+hue*(.43+.75*rim*rim));
 // A broad, broken reflection of the opposing light strips on worn metal.
 vec3 bounce=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
 float belt=abs(bounce.y);
 float streak=abs(abs(bounce.x)-abs(bounce.z));
 float glint=1.-smoothstep(.0,.24,abs(streak-.35));
 float grazing=smoothstep(.03,.38,belt)*(1.-smoothstep(.45,.87,belt));
 sheen+=alloy*lightInk*(1.65*glint*glint*grazing+.12*rim);
 totalEmissiveRadiance+=mix(sheen,lightInk*(.97+.23*alloy.g),lamp);`)
}
function leafShader(s){
 vaultShader(s);
 // The signs select the half of the design. Project in local space so both
 // sides match even during tumbling. Sample only the rim on the cut edges.
 s.vertexShader='attribute vec4 leafAxes;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
 int j=int(leafAxes.x), k=int(leafAxes.y);
 vec2 plateUv=vec2(position[j],position[k]);
 
 plateUv.x=plateUv.x*.5+.25*sign(leafAxes.z);
 if(abs(leafAxes.z)>1.5)plateUv=plateUv.yx;
 vMapUv=(plateUv*.994+vec2(.5)+vec2(mod(leafAxes.w,2.),1.-floor(leafAxes.w*.5)))*.5;
 if(abs(normal[3-j-k])<.9){
 float u=abs(normal[j])>.9?position[k]:position[j];
 vMapUv=vec2(.25+.487*u,.975+position[3-j-k]*.045);
 }
 #ifdef USE_NORMALMAP
 vNormalMapUv=vMapUv;
 #endif`)
}
function plateMaterial(fn){
 let m=physical({map:glyphMap,normalMap:etched,normalScale:new T.Vector2(.51,.51),roughness:.48,metalness:.43});
 m.onBeforeCompile=fn;return m
}
const glyph=plateMaterial(vaultShader);
const brass=0x9c7951;
// The Max shell and four orbital assemblies share their geometry across the arena.
const C=Sim.Room.cross;
function imported(name,centerY=0){
 const [verts,sets]=Sim.Room.parts[name],pos=[],colors=[],emit=[];
 for(let [m,ids] of sets){
 const c=new T.Color(name==='TM_Shell'?0x242131:[0x313344,0xb6aca2,0xe29b42,0x88fff1,0x262b3a][m]);
 for(let i of ids){
 pos.push(verts[i*3]/10000,verts[i*3+1]/10000+centerY,verts[i*3+2]/10000);
 colors.push(c.r,c.g,c.b);emit.push(m===3?1:0)
 }}
 let g=new T.BufferGeometry();
 for(let [key,data,size] of [['position',pos,3],['color',colors,3],['lumen',emit,1]])g.setAttribute(key,new T.Float32BufferAttribute(data,size));
 g.computeVertexNormals();
 let m=physical({vertexColors:true,metalness:.39,roughness:.48,side:T.DoubleSide});
 if(name==='TM_Shell'){
 planarUV(g,4);m.normalMap=paving.normalMap;m.normalScale.set(.49,.49);warmStone(m)
 }
 else m.onBeforeCompile=s=>{
 s.vertexShader='attribute float lumen;varying float pulse;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npulse=lumen;');
 s.fragmentShader='varying float pulse;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += pulse*vec3(.21,1.8,1.48);')
 };
 return new T.Mesh(g,m)
}
function cornerArt(){
 const plate=cube.clone(),uv=plate.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,.0015+.497*uv.getX(i),.5015+.497*uv.getY(i));
 // Each inset has a solid backing. Keep just its visible face and the
 // original UVs, winding and normals on both sides of the chamber.
 const faces=cube.groups.map(({start,count})=>{
 const g=plate.clone();
 g.clearGroups();g.setIndex(Array.from(plate.index.array.slice(start,start+count)));
 return g
 });
 for(let f of C.faces)for(let a of [-1,1])for(let b of [-1,1])for(let side of [-1,1]){
 let pt=[0,4,0],dim=[];
 pt[f.n]+=f.s*(side<0?C.B-.011:4.005);pt[f.u]+=a*C.M;pt[f.v]+=b*C.M;
 dim[f.n]=.018;dim[f.u]=dim[f.v]=2.284;
 part(...pt,...dim,0xffffff,glyph,faces[2*f.n+(f.s*side<0?1:0)])
 }
}
function leafBatch(size,material){
 let geo=cube.clone();
 geo.setAttribute('leafAxes',new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage));
 return batch(geo,material,size)
}
function batch(geo,m,capacity){
 let o=new T.InstancedMesh(geo,m,capacity);
 o.count=0;o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(o);return o
}
let shutters=C?leafBatch(4096,plateMaterial(leafShader)):null;
const engines=C?[0,1,2,3].map(i=>{let m=imported('TM_Relic_'+i);return batch(m.geometry,m.material,460)}):[];
// Beyond the next few rooms the individual gems are subpixel. Preserve
// the orbit, scale and colour of the three rings around the original spindle.
const thinRing=C?batch(new T.TorusGeometry(1,.066,4,16),flat,3*460):null;
const ringInks=[new T.Color(0x9de5db),new T.Color(0xbb8b59),new T.Color(0x8eaeae)];
const hatchMotion=new Map(),hatchPose=new T.Object3D();
let closeTint=new T.Color(0xff6642),chamberTints=Sim.palette.map(h=>new T.Color(h).lerp(new T.Color(1,1,1),.03));
function slot(o,pose,color){
 if(o.count>=o.instanceMatrix.count)return;
 pose.updateMatrix();o.setMatrixAt(o.count,pose.matrix);if(color)o.setColorAt(o.count,color);o.count++
}
function finishBatch(o,start=0){
 for(let attr of [o.instanceMatrix,o.instanceColor]){
 if(!attr||o.count<=start)continue;
 if(attr.clearUpdateRanges){attr.clearUpdateRanges();attr.addUpdateRange(start*attr.itemSize,(o.count-start)*attr.itemSize)}
 attr.needsUpdate=true
 }}
// Far chambers are six textured faces. Instanced mask values preserve
// each walk-through, sill and sealed center without rendering 48 leaves.
const farGeo=cube.clone(),masks=new T.InstancedBufferAttribute(new Float32Array(3200*3),3);
const plusMasks=new T.InstancedBufferAttribute(new Float32Array(3200*3),3);
farGeo.setAttribute('minusMask',masks);farGeo.setAttribute('plusMask',plusMasks);
const distantSkin=new T.MeshBasicMaterial({map:glyphMap,side:T.DoubleSide});
distantSkin.onBeforeCompile=s=>{
 s.vertexShader='attribute vec3 minusMask,plusMask; varying float opening,deck,facet;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 deck=abs(normal.y);
 facet=.60+dot(normalize(mat3(instanceMatrix)*normal),vec3(.135,.23,-.09));
 opening=dot(max(normal,vec3(0.)),plusMask)+dot(max(-normal,vec3(0.)),minusMask);`);
 s.fragmentShader='varying float opening,deck,facet;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 vec2 d=abs(vMapUv-.5);
 if(opening>.5 && d.x<.16667 && (d.y<.16667||opening>2.5||(opening>1.5&&vMapUv.y>.5)))discard;
 float plain=smoothstep(.72,1.22,vFogDepth*fogDensity);
 vec3 face=vec3(facet);
 if(plain<1.){
 vec2 quadrant=d.x>.16667?(d.y>.16667?vec2(0.,1.):vec2(1.,0.)):vec2(1.,1.);
 if(deck>.5&&min(d.x,d.y)<.16667)quadrant=vec2(0.);
 vec3 b=texture2D(map,(quadrant+fract(vMapUv*3.))*.5).rgb;
 face=mix(b*.84+vec3(.028),face,plain);
 }
 diffuseColor.rgb*=max(d.x,d.y)>.47?vec3(.023):face;`).replace('#include <fog_fragment>',`
 // Keep the skyline legible all the way from the lava to the spawn plane.
 float haze=vFogDepth*fogDensity;
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,min(.62,1.-exp(-haze*haze)));`)
};
const farRooms=batch(farGeo,distantSkin,3200),nearRooms=[],cellGates=new WeakMap();
// Falling rooms have open centre hatches and their own interpolated transforms.
const flightGeo=cube.clone(),flightCount=4*Sim.maxDrops+6;
for(const name of ['minusMask','plusMask'])flightGeo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(flightCount*3).fill(1),3));
const farFlight=batch(flightGeo,distantSkin,flightCount);
let roomFocus=null,settledLeaves=-1;
const shapeInks=Sim.palette.map(h=>new T.Color(h));
function roomBands(p,god){
 const w=world,r=qualityFactor<.72?13:qualityFactor<.94?17:22;
 // Use feet, not the bobbing camera. A roof is the top of the layer below.
 const layer=Math.floor(p.y/Sim.H);
 // Cull whole rooms behind the camera. Include the room radius, positional
 // rounding, coarse angle buckets, and camera motion in the margin.
 const cull=!god&&!p.dead&&w.cells.length>140,ay=cull?Math.round(p.yaw*7):0,ap=cull?Math.round(p.pitch*7):0;
 const view=Sim.aim(ay/7,ap/7);
 const cosLimit=Math.cos(Math.atan(Math.tan(((settings.fov||78)+5)*Math.PI/360)*Math.hypot(camera.aspect,1))+.189);
 let key=[w.revision,w.layout,layer,Math.round(p.x/3),Math.round(p.y/3),Math.round(p.z/3),god,r,cull,ay,ap,cosLimit].join('/');
 if(roomFocus===key)return;
 roomFocus=key;settledLeaves=-1;nearRooms.length=0;farRooms.count=0;
 for(let o of placed.children){
 o.count=0;
 if(!o.userData.tints)o.userData.tints=Sim.palette.map((_,shape)=>roomTint(o.material,shape))
 }
 let matrix=new T.Matrix4(),local=new T.Matrix4();
 for(let cell of w.cells){
 let [i,j,l,,turn,shape]=cell,x=i*8,z=j*8,y=l*8;
 let dist=(p.x-x)**2+(p.y+1.5-y-4)**2+(p.z-z)**2;
 if(cull&&dist>r*r&&(x-p.x)*view.x+(y+2.5-p.y)*view.y+(z-p.z)*view.z<Math.sqrt(dist)*cosLimit-15)continue;
 let gates=cellGates.get(cell);
 if(!gates){
 gates=C.faces.map(face=>w.gates.get([x+face.dir[0]*4,y+4+face.dir[1]*4,z+face.dir[2]*4].join(',')));
 cellGates.set(cell,gates)
 }
 if(!god&&(l===layer||l===layer-1||dist<r*r)){
 nearRooms.push(cell);
 matrix.makeRotationY(-turn*Math.PI/2).scale(origin.set(.999,.999,.999)).setPosition(x,y+.004,z);
 for(let o of placed.children){
 o.setColorAt(o.count,o.userData.tints[shape]||roomTint(o.material,shape));o.setMatrixAt(o.count++,local.multiplyMatrices(matrix,o.userData.origin))
 }
 }else{
 let n=farRooms.count++;
 matrix.makeScale(7.98,7.98,7.98).setPosition(x,y+4,z);
 farRooms.setMatrixAt(n,matrix);farRooms.setColorAt(n,shapeInks[shape]||tmp.set(0x99aabb));
 for(let k=0;k<6;k++){
 let g=gates[k];(k%2?plusMasks:masks).array[3*n+(k>>1)]=g.cap?0:1+g.goal+g.lower
 }
 }
 }
 for(let o of placed.children){o.frustumCulled=false;finishBatch(o)}
 masks.needsUpdate=plusMasks.needsUpdate=true;finishBatch(farRooms)
}
function showChambers(dt,p){
 let w=world,q=hatchPose;
 let capacity=Math.min(60*(nearRooms.length+flightCount),60*(3200+flightCount));
 if(capacity>shutters.instanceMatrix.count){
 let size=Math.max(2*shutters.instanceMatrix.count,capacity);
 scene.remove(shutters);shutters.dispose();shutters.geometry.dispose();
 shutters=leafBatch(size,shutters.material)
 }
 // Keep unmoving leaves at the front of the instance buffers. Only a new
 // view, a build or a gate change invalidates them once the hatches settle.
 const start=Math.max(0,settledLeaves);
 shutters.count=start;thinRing.count=0;for(let m of engines)m.count=0;
 const mix=1-Math.exp(-dt*15);
 function leaves(x,y,z,shape,theta,tip,roll,gates){
 let tint=chamberTints[shape]||tmp.set(0xa6cdec);
 q.rotation.set(-roll,-theta,tip,"YXZ");
 for(let face of C.faces){
 let d=face.dir,gate=gates&&gates[face.i];
 let shift=gate?gate.visual:0,cap=gate?gate.plug:0;
 function pair(a,c,dim,travel,shut,tile=2){
 if(travel>=.9999)return;
 let off=(.5+travel)*C.A;
 q.scale.set(...dim);q.scale[C.axes[a]]=C.A-.001;q.scale[C.axes[face.n]]=C.T-.012-.06*travel;
 for(let sign of [-1,1]){
 let X=a===0?sign*off:c[0],Y=a===1?sign*off:c[1],Z=a===2?sign*off:c[2];
 q.position.set(X,Y,Z).applyQuaternion(q.quaternion);q.position.x+=x;q.position.y+=y+4;q.position.z+=z;
 // An upright split maps to X, a horizontal split to Y.
 shutters.geometry.attributes.leafAxes.setXYZW(shutters.count,a,3-face.n-a,a===face.u?sign:sign*2,tile);
 slot(shutters,q,shut?closeTint:tint)
 }}
 for(let a of face.arms)pair(a.slide,a.c,a.d,face.n!==1&&a.arm>=2?(a.arm===2&&gate?gate.low:shift):0,false,face.n===1?2:a.arm>=2?1:3);
 if(cap>.0001)pair(face.u,d.map(v=>v*3.8125),d.map(v=>v?C.T:2*C.A),1-cap,true)
 }
 }
 function machinery(x,y,z,id){
 if(id%7!==0)return;
 let t=w.t+.53*id;
 q.scale.setScalar(1);
 q.position.set(x,y+4+Math.sin(t*1.6)*.18,z);
 const simple=(p.x-x)**2+(p.y-y-2.5)**2+(p.z-z)**2>32*32;
 for(let k=0;k<4;k++){
 q.rotation.set(Math.sin(t*.38+k)*.15,t*[.46,-.57,.35,-.24][k],Math.sin(t*.5+k)*.24);
 if(!simple||!k)slot(engines[k],q);
 else{
 q.rotateX(k===1?1.02:k===2?-.68:.45);
 q.scale.setScalar(k===1?.54:k===2?.79:1.28);
 slot(thinRing,q,ringInks[k-1])
 }
 }
 orb(x,q.position.y,z,.78,.9,.78,0x46ffdb,aura)
 }
 if(settledLeaves<0){
 let moving=false;
 for(let cell of nearRooms)for(let g of cellGates.get(cell)){
 if(g.visualFrame===w.t&&g.visual!==undefined){
 if(g.visual!==g.goal||g.low!==g.lower||g.plug!==g.cap)moving=true;
 continue
 }
 g.visualFrame=w.t;
 let state=hatchMotion.get(g.key);
 if(!state){state={a:0,b:g.cap,l:0};hatchMotion.set(g.key,state)}
 state.a+=(g.goal-state.a)*mix;state.b+=(g.cap-state.b)*mix;
 state.l+=(g.lower-state.l)*mix;
 if(Math.max(Math.abs(g.goal-state.a),Math.abs(g.cap-state.b),Math.abs(g.lower-state.l))<.0001){
 state.a=g.goal;state.b=g.cap;state.l=g.lower
 }else moving=true;
 g.visual=state.a;g.plug=state.b;g.low=state.l
 }
 if(hatchMotion.size>w.gates.size)for(let k of hatchMotion.keys())if(!w.gates.has(k))hatchMotion.delete(k);
 for(let cell of nearRooms)leaves(cell[0]*8,cell[2]*8,cell[1]*8,cell[5],0,0,0,cellGates.get(cell));
 if(!moving)settledLeaves=shutters.count
 }
 for(let cell of nearRooms)machinery(cell[0]*8,cell[2]*8,cell[1]*8,cell[6]);
 for(const b of shown){
 if(b.distant)continue;
 leaves(b.x,b.y,b.z,b.shape,b.a,b.tip,b.roll);
 machinery(b.x,b.y,b.z,b.serial)
 }
 if(shutters.count>start){
 const uv=shutters.geometry.attributes.leafAxes;
 if(uv.clearUpdateRanges){uv.clearUpdateRanges();uv.addUpdateRange(start*4,(shutters.count-start)*4)}
 uv.needsUpdate=true;
 finishBatch(shutters,start)
 }
 finishBatch(thinRing);
 for(let m of engines)finishBatch(m)
}

function prototypeInterior(){
 if(C){prototype.add(imported("TM_Shell",4));cornerArt();return}
 for(let [k,x,y,z,w,h,d] of Sim.Room.boxes){
 part(x,y-h/2,z,w,h,d,iron,panel);
 if(k==='post'){
 for(let i of [-1,1])part(x+i*.255,y/2,z,.06,y,.66,metal);
 continue
 }
 if(k==='cover'){
 part(x,y-.07,z,w+.02,.11,d+.025,brass);
 glow(x,y-.23,z,w+.01,.055,d+.01,0xeaf7ff);continue
 }
 let side=Math.abs(z)>Math.abs(x);
 for(let s of [-1,1]){
 let a=side?x:x+s*(w/2+.011),b=side?z+s*(d/2+.011):z;
 for(let j=0;j<3;j++)part(a,1.3+2.49*j,b,side?w-.22:.018,2.26,side?.018:d-.22,0xe5edff,glyph);
 for(let j of [.12,2.60,5.09,7.53]){
 part(a,j,b,side?w:.048,.17,side?.048:d,metal);
 glow(a,j,b,side?w*.47:.056,.057,side?.056:d*.47,0xf5fbff)
 }}
 }
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
 let x=a*2.6,z=b*2.6;
 part(x,.008,z,2.58,.016,2.58,iron,panel);
 if(a||b)part(x,.019,z,2.25,.01,2.25,0x8999af,glyph);
 else for(let j of [-1,1]){
 part(j*.86,.024,0,.066,.016,1.78,brass);part(0,.024,j*.86,1.78,.016,.066,brass);
 glow(j*1.14,.024,0,.061,.014,.96,0xe2edff);glow(0,.024,j*1.14,.96,.014,.061,0xe2edff)
 }}
}
let prototype=group(scene),custom=null,placed=group(scene),flying=[],built=0;
prototype.visible=false;
prototypeInterior();
// Merge the prototype once, then instance that single room across the playfield.
for(let material of new Set(stash.map(p=>p.material))){
 let attrs={position:[],normal:[],uv:[],color:[]};
 for(let a of stash.filter(p=>p.material===material)){
 let geo=a.geo.toNonIndexed().applyMatrix4(a.m),col=new T.Color(a.color);
 for(let k of ['position','normal','uv'])attrs[k].push(...geo.attributes[k].array);
 for(let i=0;i<geo.attributes.position.count;i++)attrs.color.push(col.r,col.g,col.b);
 geo.dispose()
 }
 let geo=new T.BufferGeometry();
 for(let [k,d] of Object.entries(attrs))geo.setAttribute(k,new T.Float32BufferAttribute(d,k==='uv'?2:3));
 let m=material.clone();m.onBeforeCompile=material.onBeforeCompile;m.vertexColors=true;prototype.add(new T.Mesh(geo,m))
}
stash=[];
function makeInstances(source){
 let result=group(scene);source.updateMatrixWorld(true);
 source.traverse(m=>{
 if(!m.isMesh)return;
 let ins=new T.InstancedMesh(m.geometry,m.material,3200);
 ins.count=0;ins.userData.origin=m.matrixWorld.clone();result.add(ins)
 });return result
}
function resetRooms(source){
 scene.remove(placed);placed.traverse(m=>{if(m.isInstancedMesh)m.dispose()});
 for(let o of flying)scene.remove(o);
 built=0;placed=makeInstances(source);flying=[];
 for(let i=0;i<flightCount;i++){
 let o=group(scene),inner=source.clone();inner.visible=true;if(C)inner.position.y-=4;o.add(inner);
 for(let b of Sim.movingBoxes)if(!C&&(b.k==='roof'||b.k==='floor')){
 part(b.x,b.y-b.h/2,b.z,b.w,b.h,b.d,0xffffff,roofMat);
 part(b.x,b.y-.14,b.z,b.w+.015,.06,b.d+.015,0xffffff,flat)
 }
 bake(o);o.visible=false;flying.push(o)
 }
}
yield;
resetRooms(prototype);
if(Sim.Room.glb){
 let buf=Uint8Array.from(atob(Sim.Room.glb),c=>c.charCodeAt(0));
 new T.GLTFLoader().parse(buf.buffer,'',data=>{
 custom=data.scene;let remove=[];
 custom.traverse(o=>{if(o.name.startsWith('COL_')||o.isCamera||o.isLight)remove.push(o)});
 for(let m of remove)m.removeFromParent();
 resetRooms(custom)
 },err=>console.error('Room asset failed',err))
}
function roomTint(material,shape){
 let c=new T.Color(Sim.palette[shape]||'#ffffff');
 if(material.map!==glyphMap&&material.map!==paving.map)c.lerp(new T.Color(1,1,1),material.isMeshBasicMaterial?.06:.38);
 return c
}
let shown=[];
function showRooms(dt,p,god){
 if(C&&!custom)roomBands(p,god);
 else if(built<world.cells.length){
 for(;built<world.cells.length;built++){
 let [x,z,l,team,r,shape]=world.cells[built];
 let place=new T.Matrix4().makeRotationY(-r*Math.PI/2);place.scale(new V(.999,.999,.999));place.setPosition(x*8,l*8+.004,z*8);
 for(let m of placed.children){
 m.setColorAt(built,roomTint(m.material,shape));m.instanceColor.needsUpdate=true;
 m.setMatrixAt(built,place.clone().multiply(m.userData.origin));m.count=built+1;m.instanceMatrix.needsUpdate=true;m.boundingSphere=null
 }
 }}
 // Keep interpolation attached to the stone when an earlier flight
 // lands and its render slots are reused by the next formation.
 const previous=shown,blend=world.remote?1-Math.exp(-dt*38):1;
 shown=[];farFlight.count=0;
 for(const c of world.airborne)for(let n=0;n<c.poses.length;n++){
 const pose=c.poses[n],o=flying[shown.length];
 const s=previous.find(v=>v.uid===c.uid&&v.n===n)||{...pose,uid:c.uid,n,shape:pose.shape??c.shape,serial:pose.serial??c.first+n};
 shown.push(s);
 const speed=Math.hypot(s.x-pose.x,s.y-pose.y,s.z-pose.z)*blend/Math.max(.001,dt);
 s.wind=Math.min(1,Math.max(speed,c.fallSpeed||0)/38);
 for(let k of ['x','y','z','a','tip','roll'])s[k]+=(pose[k]-s[k])*blend;
 o.position.set(s.x,s.y+(C?4:0),s.z);o.rotation.set(-s.roll,-s.a,s.tip,"YXZ");
 s.distant=C&&!custom&&!god&&(p.x-s.x)**2+(p.y-s.y-2.5)**2+(p.z-s.z)**2>(s.distant?41:46)**2;
 o.visible=!s.distant;
 if(s.distant){
 o.scale.setScalar(7.98);slot(farFlight,o,shapeInks[s.shape]);continue
 }
 if(o.userData.shape!==s.shape){
 o.userData.shape=s.shape;
 o.traverse(m=>{if(!m.isMesh)return;
 if(!m.userData.baseTint){let source=m.material;m.material=source.clone();m.material.onBeforeCompile=source.onBeforeCompile;m.userData.baseTint=m.material.color.clone()}
 m.material.color.copy(m.userData.baseTint).multiply(roomTint(m.material,s.shape))
 })
 }
 o.scale.setScalar(.999)
 }
 finishBatch(farFlight);
 for(let i=shown.length;i<flying.length;i++)flying[i].visible=false;
 if(C)showChambers(dt,p)
}

let count=0,layout=world.layout,terrainRoot=group(scene);
const sills=world.boxes.filter(b=>b.k==='crown');
const apron=[0,3,6.7,10,14,18,22,26,30,34,38,42,45];
function terrain(){
 if(layout!==world.layout){
 // Cross rooms use instances only. A collapse or a new tutorial step
 // cannot change the masonry, balconies or other fixed architecture.
 if(C)count=Math.min(count,world.fixedCount);
 else{
 for(let m of terrainRoot.children)m.dispose();
 terrainRoot.clear();count=0
 }
 built=0;layout=world.layout;
 for(let m of placed.children)m.count=0
 }
 for(;count<world.boxes.length;count++){
 let b=world.boxes[count],{x,y,z,w,h,d,k}=b,c=Sim.palette[b.shape]||team(b.team);if(k==='altar'||k==='buttress')continue;
 if(b.interior)continue;
 if(k==='crown'){
 // The illuminated underside can be read from the top gallery. Above
 // the landing there are no parapets or other pieces of cover.
 part(x,y-h/2,z,w,h,d,0x645e55,paving);
 part(x,y-h+.11,z,w+.046,.086,d+.046,0xb99864,flat);
 const side=!!x;
 for(let a of [-1,1]){
 const u=side?x:x+a*2.52,v=side?z+a*2.52:z;
 rod([u,y-h-.012,v],[u,y-h-.56,v],.27,brassDark,mat,spike);
 orb(u,y-.49,v,.14,.13,.14,0xb4e4cd,flat)
 }
 for(let n=0;n<3;n++)for(const a of [-1,1]){
 const t=(n-1)*.52;
 const pt=(i,j)=>side?[x+i*Math.sign(x),y-h-.016,z+j]:[x+j,y-h-.016,z+i*Math.sign(z)];
 rod(pt(t-.18,0),pt(t+.18,.51*a),.066,0x80b699,flat)
 }
 }else if(k==='refuge'){
 part(x,y-h/2,z,w,h,d,0xd3c5a6,paving);
 for(let a of [-1,1]){
 glow(a*3.23,y+.02,z,.12,.028,5.3,c);
 glow(0,y+.02,z+a*2.65,6.6,.03,.13,c);
 for(let j of [4,5,6,7,8])for(let f of [-1,1])rod([a*j,y+.023,z+f*.9],[a*(j-.59),y+.023,z],.085,c,flat)
 }
 }else if(k==='bastion'){
 // Only the stone reaches the top of the collider. The bronze collar
 // sits 35 mm below it, and the plinth owns the underside.
 const tall=h>2,stoneHeight=h-.18;
 part(x,y-stoneHeight/2,z,w,stoneHeight,d,tall?0xd4c0aa:0xc2bdb2,tall?shrine:paving);
 part(x,y-.0925,z,w+.055,.115,d+.055,brassDark);
 glow(x,y-.19,z,w+.037,.047,d+.037,tall?ivory:hot);
 part(x,y-h+.11,z,w+.05,.22,d+.05,obsidian);
 }else if(k==='cover'){
 part(x,y-h/2,z,w,h,d,0xe4d8c7,paving);
 for(let a of [-1,1])part(x+a*w*.38,y-h/2,z,.135,h+.035,d+.05,black);
 part(x,y-.08,z,w+.06,.125,d+.06,0x897250);glow(x,y-.23,z,w+.02,.05,d+.02,c);
 for(let side of [-1,1]){
 let a=z+side*(d/2+.011);
 part(x,y-h*.56,a,w*.63,h*.71,.06,0xede0d2,shrine);
 for(let i of [-1,1])part(x+w*.16*i,y-h*.56,a+side*.04,.047,h*.32,.035,0x948464,mat,cube,0,0,i*.53);
 for(let j=0;j<3;j++)part(x+.12*j-.12,y-.31,a+.049*side,.066,.028,.03,ivory,flat)
 }
 part(x,y+.01,z,w*.4,.043,d*.7,iron,panel)
 }else if(k==='post'){
 part(x,y-h/2,z,w,h,d,iron,panel);for(let n of [.2,h-.25])part(x,y-n,z,.7,.32,.7,metal);
 glow(x,y-.52,z,.66,.095,.66,c);
 for(let side of [-1,1]){
 part(x+.31*side,y-2.6,z,.055,2.95,.32,black,panel);
 part(x,y-2.6,z+.31*side,.32,2.95,.055,black,panel);
 for(let d of [-1,1]){
 rod([x,y-1.42,z+.35*side],[x+.106*d,y-1.98,z+.35*side],.025,c,flat);
 rod([x+.106*d,y-1.98,z+.35*side],[x,y-2.54,z+.35*side],.025,c,flat)
 }
 }
 let sx=Math.sign(x-Math.round(x/8)*8),sz=Math.sign(z-Math.round(z/8)*8);
 rod([x,y-1.2,z],[x-1.24*sx,y-.08,z],.22,0x73563c);
 rod([x,y-1.2,z],[x,y-.08,z-1.24*sz],.22,0x73563c)
 }else{
 const ring=k==='ring',face=ring&&w===90;
 let n=face?2*(apron.length-1):Math.ceil(w/4),m=Math.ceil(d/4);
 if(k==='roof')part(x,y+.005,z,w-.08,.012,d-.08,c,roofMat);
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
 let off=x-w/2+(i+.5)*w/n,tile=w/n,depth=d/m,mid=z-d/2+(j+.5)*depth;
 if(face){
 // Move the fascia back 16 cm at the hangings. Collision stays continuous.
 const side=i%2?1:-1,k=i>>1;
 off=side*(apron[k]+apron[k+1])*.5;tile=apron[k+1]-apron[k];
 if((k===1||k===4||k===8)&&j===(z>0?0:m-1)){
 depth-=.16;mid+=Math.sign(z)*.08
 }
 }
 part(off,y-h/2,mid,tile-.007,h,depth-.007,(i+j)%2?0xc7c8ce:0xafb3b8,ring?masonry:paving,ring?slabs[+(Math.abs(x)>39&&Math.abs(z)<40)]:cube)
 }
 if(k==='deck'){
 for(let j of [-1,1]){
 glow(x+j*3.25,y+.011,z,.032,.011,4.7,0xf5a445);
 for(let a of [-1,1])for(let f of [-1,1]){
 let px=x+3.26*j,py=y+.018,pz=z+2.71*a;
 rod([px,py,pz+.42*f],[px+.19,py,pz],.037,0xeadabb);
 rod([px,py,pz+.42*f],[px-.19,py,pz],.037,0xeadabb)
 }
 }
 }
 if(k==='roof')for(let a of [-1,1]){
 glow(x+a*1.9,y-.42,z,.1,.09,3.4,c);
 glow(x+a*3.67,y+.024,z,.18,.018,7.51,c);
 glow(x,y+.024,z+a*3.67,7.51,.018,.18,c);
 for(let b of [-1,1]){glow(x+3.68*a,y-4.1,z+3.68*b,.645,7.25,.645,c)}
 }
 }}
 bake(terrainRoot)
}
terrain();


// The aperture dimensions match the server collision boxes. Leaves retract
// into the deep stone posts, while the translucent ward stays in the opening.
const leaves=[];
function basePortal(root,teamId,c){
 const dir=teamId?1:-1,z=dir*4.35;
 // The existing damage ward and door tracks retain their server sizes.
 // Keep a stone core under the spline ribs, with the old banners outside.
 for(let s of [-1,1]){
  part(6.11*s,3.3,z,6.78,6.6,.94,0x927c71,shrine);
  part(6.11*s,3.24,z+dir*.481,6.45,6.31,.04,0xd3c4b8,shrine);
  for(let i=0;i<3;i++){
   let x=s*(8.23+i*.44);
   rod([x,.11,z+dir*.54],[x,6.37,z+dir*.54],.215,i===1?brassDark:iron);
   glow(x,3.16,z+dir*.654,.035,5.67,.022,c)
  }
 }
 part(0,5.56,z,5.44,2.08,.94,0xb99771,shrine);
 bake(root);
 for(let b of world.doors[teamId].walls.filter(b=>b.k==='leaf')){
 const leaf=group(root);
 part(0,2.26,0,2.713,4.514,.38,0x75635c,paving);
 bake(leaf);leaf.position.set(b.x,0,z);leaves.push({leaf,b})
 }
 const veil=new T.Mesh(new T.PlaneGeometry(5.42,4.5),new T.ShaderMaterial({
 uniforms:{tint:{value:new T.Color(c)}},transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;uniform vec3 tint;void main(){
 vec2 d=min(v,1.-v);
 float rim=exp(-19.*min(d.x,d.y));
 vec2 q=vec2(v.x*18.,v.y*15.);
 float line=abs(fract(q.x+q.y)-.5);
 float lace=1.-smoothstep(.007,.036,min(line,abs(fract(q.x-q.y)-.5)));
 gl_FragColor=vec4(tint,.026+rim*.27+lace*.097);}`}));
 veil.position.set(0,2.26,z);root.add(veil)
}
let lifts=world.lifts.map((b,i)=>{
 let obj=group(scene),c=b.k==="express"?blue:team(b.team);
 obj.position.set(b.x,b.y,b.z);if(b.k==="flag")return obj;
 if(i>=2)seal(0,.034,0,3.16,-Math.PI/2);
 if(b.k==='return'){
 for(let j of [-1,0,1])for(let a of [-1,1]){
 rod([0,.058,j*.83-.43],[a*1.48,.058,j*.83+.2],.135,c,flat);
 glow(2.7*a,.03,j*1.51,.19,.05,1.15,c)
 }
 }else if(i>=2){
 let side=Math.sign(b.x);
 for(let j=0;j<(b.k==='express'?2:1);j++)for(let a of [-1,1]){
 rod([0,.058,.48+j*.55],[a*.94,.058,-.12+j*.55],.104,c,flat);
 rod([1.54*side,.59+j*.55,0],[1.54*side,.12+j*.55,a*.8],.105,c,flat)
 }
 }
 let n=i<2?4:b.k==='return'?2:1;
 for(let a=0;a<n;a++)for(let f of [-1,1])part((a-(n-1)/2)*b.w/n,-.35,b.d*f/4,b.w/n-.008,.7,b.d/2-.008,0xe5e4d8,paving);
 for(let a of [-1,1]){
 if(i<2)standard(a*4.85,7.02,Math.sign(b.z),b.z);
 else{
 glow(0,-.12,b.d*a*.5,b.w,.15,.1,c);
 glow((b.w-.5)*a/2,.016,0,.14,.03,b.d,c)
 }}
 bake(obj);if(i<2)basePortal(obj,i,c);return obj
});
// Curving the objective pennants gives them a silhouette along either axis.
// The pedestal and capture point stay fixed to the simulation coordinates.
const pennant=cloth.clone(),clothPos=pennant.attributes.position;
for(let i=0;i<clothPos.count;i++){
 const u=clothPos.getX(i)+.5;
 clothPos.setZ(i,.44*Math.sin(u*Math.PI)-.34*u)
}
const stitched=new T.MeshBasicMaterial({side:T.DoubleSide});
stitched.onBeforeCompile=brocade.onBeforeCompile;
let flags=[group(scene),group(scene)];
for(let i=0;i<2;i++){
 let x=0,c=i?blue:0xff9d30;
 if(!i)part(x,.06,0,3.55,.12,3.55,c,flat,cyl);
 if(!i)part(x,.09,0,3.25,.12,3.25,black,mat,cyl);
 part(x-.98,2,0,.095,4,.095,ivory,mat,cyl);
 part(x+.19,2.8,0,2.34,2.29,1,new T.Color(c).multiplyScalar(1.7),stitched,pennant);
 part(x-.98,3.04,0,.112,2.09,.112,c,flat,cyl);
 part(x-.98,4.2,0,.3,.6,.3,c,flat,spike);
 if(!i){part(x,-.11,0,3.2,.26,3.2,iron,panel);part(x,-.27,0,2.1,.14,2.1,hot,flat,cyl)}
 else{part(x-.98,1.3,0,.042,6,.042,c,flat,cyl);orb(x-.98,0,0,.35,.64,.35,c,flat)}
 bake(flags[i])
}
// Each existing cloth batch has its own gusts. Sample the nearest moving
// room at each cloth, including the lifts' translations and the long drops.
const standards=[];
for(const parent of [scene,lifts[0],lifts[1],...flags])for(const mesh of parent.children){
 if(mesh.material!==brocade&&mesh.material!==stitched)continue;
 const gust=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3);
 mesh.geometry=mesh.geometry.clone().setAttribute('gust',gust);
 // WebGL can defer setup until the first draw even after compile().
 // Submit the two small objective cloths from frame one. The GPU clips
 // an offscreen flag normally, without a draw spike when it comes into view.
 if(mesh.material===stitched)mesh.frustumCulled=false;
 standards.push({parent,mesh,gust})
}
function stirStandards(dt){
 for(const {parent,mesh,gust} of standards){
 const m=mesh.instanceMatrix.array,at=parent.position;
 let changed=false;
 for(let i=0;i<mesh.count;i++){
 const k=i*16,x=at.x+m[k+12],y=at.y+m[k+13],z=at.z+m[k+14],height=m[k+5];
 let power=0,side=0,level=0;
 for(const s of shown){
 const dy=s.y+4-y;
 if(!s.wind||Math.abs(dy)>height*.5+14)continue;
 const dx=x-s.x,dz=z-s.z;
 const gap=Math.hypot(Math.max(0,Math.abs(dx)-4),Math.max(0,Math.abs(dz)-4),Math.max(0,Math.abs(dy)-height*.5-4));
 const air=Math.max(0,1-gap/10)*Math.sqrt(s.wind);
 if(air>power){
 power=air;side=Sim.clamp(dx/5,-1,1)*Math.sign(m[k]);
 level=Sim.clamp(.5-dy/height,0,1)
 }
 }
 const last=gust.getX(i);
 if(!power&&!last)continue;
 // Quick pressure front, then a soft wake even after a room locks.
 const weight=1-Math.exp(-dt*(power>last?21:3.3));
 const next=last+(power-last)*weight;
 const follow=last&&power?weight:power?1:0;
 gust.setXYZ(i,next<.001?0:next,gust.getY(i)+(side-gust.getY(i))*follow,gust.getZ(i)+(level-gust.getZ(i))*follow);
 changed=true
 }
 if(changed)gust.needsUpdate=true
 }
}
yield;
bake(scene,true);
const batches={};
function flush(){
 for(let mesh of Object.values(batches))mesh.count=0;
 for(let p of stash){
 let k=p.geo.id+'_'+p.material.id,m=batches[k];
 if(!m){m=batches[k]=new T.InstancedMesh(p.geo,p.material,p.material.userData.capacity||p.geo.userData.capacity||(p.material.vertexColors?64:4096));m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);m.count=0}
 if(m.count<m.instanceMatrix.count){m.setMatrixAt(m.count,p.m);m.setColorAt(m.count++,tmp.set(p.color))}
 }
 for(let m of Object.values(batches)){if(!m.count)continue;for(let attr of [m.instanceMatrix,m.instanceColor]){if(attr.clearUpdateRanges){attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*attr.itemSize)}attr.needsUpdate=true}}
 stash=[]
}
const tmp=new T.Color(),origin=new V();
// Tapered cross sections form two bevels and a long asymmetric cutting edge.
// Shared 4 by 4 fitted material atlas. The eight pixel margin protects
// adjacent finishes from bleeding together through the mip chain.
const relicColor=loader.load('relic.jpg'),relicNormal=settings.normals===false?null:loader.load('relic-normal.jpg');
const relicMR=settings.pbr===false?null:loader.load('relic-mr.jpg');
relicColor.colorSpace=T.SRGBColorSpace;
for(let map of [relicColor,relicNormal,relicMR])if(map)map.anisotropy=4;
const relicUV=(i,u,v)=>[(i%4+.015625+.96875*u)/4,1-(Math.floor(i/4)+.015625+.96875*(1-v))/4];
function relicSurface(options={}){
 const m=physical({map:relicColor,normalMap:relicNormal,normalScale:new T.Vector2(.79,.79),
 roughness:.49,metalness:.4,...options});
 if(m.isMeshStandardMaterial){
 m.roughnessMap=m.metalnessMap=relicMR;m.roughness=m.metalness=1;
 // Analytic reflections from the overhead shaft, amber lava and the two
 // gallery light banks. No additional scene lights or environment pass.
 m.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 eyeRay=normalize(vViewPosition);
 vec3 refl=reflect(-eyeRay,normal);
 float grazing=pow(1.-clamp(dot(eyeRay,normal),0.,1.),3.);
 float finish=1.-roughnessFactor;
 float warm=pow(max(0.,dot(refl,normalize(vec3(-.69,.55,.44)))),7.);
 float ridge=pow(max(0.,dot(refl,normalize(vec3(.74,.59,-.34)))),10.);
 float ribbon=pow(max(0.,1.-abs(refl.y-.52)),16.);
 vec3 skyMetal=mix(vec3(.23,.096,.043),vec3(.39,.46,.59),refl.y*.5+.5);
 skyMetal+=vec3(1.,.72,.47)*(warm*1.42+ribbon*.76)+vec3(.47,.74,1.)*ridge*1.2;
 vec3 tint=mix(vec3(.035),diffuseColor.rgb,metalnessFactor);
 outgoingLight+=skyMetal*(tint*(.31+1.12*finish)+grazing*(.06+.31*finish));
 #include <opaque_fragment>`);
 }
 }
 m.userData.finish=true;
 return m
}
// Rounded emissive cores retain their team hue at the edges.
function luminous(vertexColors=false){
 const m=new T.MeshBasicMaterial({vertexColors});
 m.userData.core=true;
 m.onBeforeCompile=shader=>{
 shader.vertexShader='varying float gleam;\n'+shader.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 vec3 n=normal;
 #ifdef USE_INSTANCING
 mat3 axes=mat3(instanceMatrix);
 n=axes*(n/max(vec3(1e-8),vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]))));
 #endif
 gleam=clamp(dot(normalize(normalMatrix*n),normalize(-mvPosition.xyz)),0.,1.);`);
 shader.fragmentShader='varying float gleam;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 outgoingLight=outgoingLight*(.42+.69*gleam)+vec3(.39)*pow(gleam,7.);
 #include <opaque_fragment>`)
 };
 return m
}
const biolight=luminous();
const relicShell=relicSurface(),garments=new Map();
function clad(geo,tile){
 const key=geo.id*16+tile;
 if(garments.has(key))return garments.get(key);
 const g=geo.clone(),uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,...relicUV(tile,uv.getX(i),uv.getY(i)));
 g.userData.source=geo;garments.set(key,g);
 return g
}
// Resolve a part only once per geometry and finish. Keep the team signal
// and medical lights on their own unlit materials.
function dress(start){
 for(let i=start;i<stash.length;i++){
 const a=stash[i],m=a.material;
 if(m===flat){a.material=biolight;continue}
 if(m!==armor&&m!==ceramic&&m!==mat&&m!==panel)continue;
 const primary=a.geo===crown||a.geo===cuirass;
 let tile=primary?4:0,tone=0xf5f2fa;
 switch(a.color){
 case 0x527993:case 0x699bad:case 0x0d4047:case 0x497986:case 0x527c84:case 0xa5aaa0:
 tile=primary?7:3;tone=a.color===0x0d4047?0x8db1af:0xfffaff;break;
 case 0xd5c8ae:case 0xeeddb9:case 0xbb9975:case 0xa9bbc0:
 tile=primary?6:2;tone=a.color===0xeeddb9?0xfff9f0:0xf0f0f3;break;
 case 0xc18a50:case 0x7f5730:case 0xb45838:
 tile=1;tone=a.color===0x7f5730?0xc99c7e:0xfff6df;break;
 case 0x24212a:tile=15;tone=0xe6e1ed;break;
 case 0x12171e:case 0x171a20:case 0x343338:case 0x302728:
 tile=12;tone=a.color===0x302728?0xffbd98:0xc2bfc7;break;
 case 0x41404a:tile=primary?4:0;tone=0xcad3ec;break;
 case 0x31383e:tone=0x9ea5b2;break;
 case 0x9ca6a8:tile=14;break;
 default:if(a.color===brassDark){tile=13;tone=0xc49976}
 }
 a.material=relicShell;a.geo=clad(a.geo,tile);a.color=tone
 }
}
const bladeGeo=new T.BufferGeometry(),bladeMat=relicSurface({side:T.DoubleSide});
const spine=[[.1,-.068,.068],[.24,-.084,.078],[.52,-.088,.057],[.85,-.112,.06],[1.08,-.099,.075],[1.21,-.062,.081],[1.34,.075,.075]].map(([t,l,r])=>[.1+(t-.1)*1.57/1.24,l*1.08,r*1.08]);
{
 const verts=[],coords=[];
 const section=([t,a,b])=>[[a,t,0],[b*.43,t,.023],[b,t,0],[b*.43,t,-.023]];
 for(let i=1;i<spine.length;i++){
 let lo=section(spine[i-1]),hi=section(spine[i]);
 for(let j=0;j<4;j++){
 let k=(j+1)%4;verts.push(...lo[j],...lo[k],...hi[k],...lo[j],...hi[k],...hi[j]);
 const map=(n,r)=>relicUV(14,[0,.64,1,.64][n],(spine[r][0]-.1)/1.57);
 coords.push(...map(j,i-1),...map(k,i-1),...map(k,i),...map(j,i-1),...map(k,i),...map(j,i))
 }}
 bladeGeo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));bladeGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));bladeGeo.computeVertexNormals()
}
// Sweep the same pose curve the server uses for steel contact. The light
// lingers for a fraction of a second after the damaging part of a swing.
function bladeLight(p,pt,active){
 if(!p.strike)return;
 if(p.cut!==2){
 if(active){
 for(let side of [-1,1])rod(pt(1.71),pt(.89,.07*side),.034,0xffdc89,plume,spike);
 orb(...pt(1.65),.115,.115,.115,0xfff9ea,plume)
 }
 return
 }
 const spin=Sim.fullSweep(p),start=Math.max(p.strike-10,spin?Sim.sweepStart:15),last=Math.min(p.strike,spin?Sim.sweepEnd:34);
 const edge=(t,f)=>{
 let {a,b}=Sim.bladePose(p,t);
 return [a.x+f*(b.x-a.x),a.y+f*(b.y-a.y),a.z+f*(b.z-a.z)]
 };
 for(let i=start;i<last;i++){
 const next=Math.min(i+1,last);
 let k=1-(p.strike-next)/10,a=edge(i,1),b=edge(next,1);
 rod(a,b,.024*k,k>.8?0xffebad:k>.45?0xffaf3e:0xff6317,flat);
 rod(a,b,.085*k,hot,plume);glint(b,hot,.31*k);
 rod(edge(i,.965),edge(next,.965),.052*k,0xff9f38,plume);
 if(k>.43)rod(edge(i,.877),edge(next,.877),.014*k,0xffdd8f,plume)
 }
}
// A hollow spline cage leaves all eight charge sockets visible from the back.
function reflux(p,local){
 const open=Sim.clamp(Math.abs(p.brace||0)/6,0,1),h=p.held;
 const aim=Sim.aim(p.yaw,p.pitch),f=new V(aim.x,aim.y,aim.z);
 const x=new V(Math.cos(p.yaw),0,Math.sin(p.yaw)),y=x.clone().cross(f);
 const palm=new V(p.x,p.y+(p.crouch?.94:1.58),p.z).addScaledVector(f,.53+.07*open)
 .addScaledVector(x,.234-.074*open).addScaledVector(y,-.206+.066*open);
 const base=new T.Matrix4().makeBasis(x,y,f.clone().negate()).setPosition(palm);
 const point=(u,v,t)=>new V(u,v,-t).applyMatrix4(base).toArray();
 const twist=world.t*.44+open*.62;
 const fingers=base.clone().multiply(new T.Matrix4().makeRotationZ(twist)).scale(new V(.86+open*.19,.86+open*.19,1));
 if(local||Sim.dist(camera.position,p)<12){
 for(const a of armory('reflux').meshes){
 stash.push({geo:a.geo,material:a.material,color:0xffffff,m:a.moving?fingers:base})
 }
 for(let i=0;i<8;i++){
 const a=i*Math.PI/4,u=.096*Math.sin(a),v=.096*Math.cos(a);
 const lit=h||i<p.pellets;
 orb(...point(u,v,-.009),.021,.021,.022,lit?h?0xff4626:0xffbc47:0x245161,lit?biolight:mat);
 if(lit)orb(...point(u,v,-.013),.032,.032,.024,h?red:hot,plume)
 }
 }else rod(point(0,0,0),point(0,0,.24),.186,metal);
 if(h){
 orb(...point(0,0,.073),.091,.091,.11,hot,biolight);
 orb(...point(0,0,.073),.126,.126,.136,red,plume)
 }else if(open)orb(...point(0,0,.1),.115,.115,.15,0x33b8ff,plume)
}
function fang(p,local,ceremony,lodged=false){
 if(!lodged&&!ceremony&&world.fangs.some(f=>f.owner===p.id))return;
 if(p.role===2)return reflux(p,local);
 const firstPart=stash.length;
 const heading=lodged?Math.atan2(ceremony.b.x-ceremony.a.x,ceremony.a.z-ceremony.b.z):Sim.fangYaw(p);
 let {a,b,active}=ceremony||Sim.bladePose(p),h=new V(a.x,a.y,a.z),tip=new V(b.x,b.y,b.z);
 let v=tip.clone().sub(h).normalize(),right=new V(Math.cos(heading),0,Math.sin(heading)),edge=new V().crossVectors(v,right).normalize();
 edge.cross(v).normalize();
 let normal=new V().crossVectors(v,edge).normalize();
 let pt=(t,w=0,z=0)=>h.clone().addScaledVector(v,t).addScaledVector(edge,w).addScaledVector(normal,z).toArray();
 if(!lodged)bladeLight(p,pt,active);
 let steel=0x9ca6a8,c=p.brace>0?0xb7ecff:local?0xff9f50:team(p.team);
 let start=[p.x+right.x*.32,p.y+(p.crouch?.43:1.04),p.z+right.z*.32];
 if(local){rod(start,pt(0),.162,iron);orb(...pt(-.035),.163,.165,.19,p.form===2?0xa9bbc0:black)}
 // A narrow fork and a weighted tail mark the Trapper's polearm. Its
 // striking portion has exactly the same endpoints as the two-handed Fang.
 if(p.role===1){
 let m=new T.Matrix4().makeBasis(edge,v,normal.clone().negate()).setPosition(h);
 if(lance&&(local||Sim.dist(camera.position,p)<7))stash.push({...lance,color:0xffffff,m});
 else{
 rod(pt(-.54),pt(1.34),.048,iron);
 for(let i=0;i<8;i++)rod(pt(.15+i*.088),pt(.167+i*.088),.071,i%2?brassEdge:steel);
 rod(pt(1.04),pt(1.67),.099,steel,mat,spike);
 for(let i of [-1,1]){
 rod(pt(1.1),pt(1.28,.116*i),.058,brassEdge);
 rod(pt(1.26,.116*i),pt(1.6,.02*i),.054,steel,mat,spike);
 rod(pt(1.23,.061*i),pt(1.59,.01*i),.01,c,flat)
 }
 rod(pt(-.395),pt(-.58),.124,brassEdge,mat,spike)
 }
 if(local)rod([p.x-right.x*.31,p.y+(p.crouch?.34:.94),p.z-right.z*.31],pt(-.264),.141,iron)
 orb(...pt(-.264),.16,.154,.157,black);
 dress(firstPart);return
 }
 rod(pt(-.4),pt(.14),.079,black);rod(pt(.1,-.235),pt(.12,.235),.056,bone);
 for(let i of [-1,1])rod(pt(.11,i*.213),pt(.21,i*.266),.061,brassDark,mat,spike);
 orb(...pt(-.391),.107,.11,.11,bone);
 let elbow=[p.x-right.x*.31,p.y+(p.crouch?.34:.94),p.z-right.z*.31];
 if(local){rod(elbow,pt(-.264),.141,iron);orb(...pt(-.264),.16,.154,.157,black)}
 for(let j=0;j<3;j++)rod(pt(-.25+j*.035,-.04),pt(-.25+j*.035,.04),.073,metal);
 for(let j=0;j<4;j++)rod(pt(.022*j-.096),pt(.022*j-.079),.106,metal);
 let m=new T.Matrix4().makeBasis(edge,v,normal.clone().negate());m.setPosition(h);
 stash.push({geo:bladeGeo,material:bladeMat,color:0x9caec9,m});
 if(p.brace>0){
 rod(pt(.14,-.2),pt(.14,.2),.034,c,plume);
 rod(pt(.23,.05),pt(1.55,.05),.022,c,plume)
 }
 for(let i=1;i<spine.length;i++){
 let [t,l,r]=spine[i],[t0,l0,r0]=spine[i-1];
 rod(pt(t0,l0),pt(t,l),.014,active?ivory:c,flat);
 rod(pt(t0,r0),pt(t,r),.019,brassDark)
 }
 for(let i=0;i<8;i++)for(let side of [-1,1]){
 let t=.18+i*.068;rod(pt(t,.031,.023*side),pt(t+.025,-.013,.018*side),.008,brassDark)
 }

 dress(firstPart)
}

// Sweep closed beveled cross-sections around a raised keel. All armor
// plates and crests share two small instanced meshes.
function plateMesh(rows){
 let pos=[],uv=[],n=16;
 function put(i,k){
 const [y,w,d,bend]=rows[i],a=(k/n-.5)*2*Math.PI;
 let z=-Math.cos(a),point=Math.pow(Math.max(0,-z),6);
 pos.push(w*Math.sin(a),y-bend*point,z*d*(1+.16*point));
 uv.push(k/n,i/(rows.length-1))
 }
 for(let i=1;i<rows.length;i++)for(let k=0;k<n;k++){
 put(i-1,k);put(i,k);put(i,k+1);put(i-1,k);put(i,k+1);put(i-1,k+1)
 }
 let g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();
 // Blend only adjacent side facets, retaining the hard horizontal bevels.
 let attr=g.attributes.normal,normals=new V(),other=new V();
 for(let row=0;row<rows.length-1;row++)for(let k=0;k<n;k++){
 const next=(row*n+k)*6,last=(row*n+(k+n-1)%n)*6;
 for(const ids of [[next,next+3,last+5],[next+1,last+2,last+4]]){
 normals.set(0,0,0);
 for(let i of ids)normals.add(other.fromBufferAttribute(attr,i));
 normals.normalize();
 for(let i of ids){
 other.fromBufferAttribute(attr,i).lerp(normals,.72).normalize();attr.setXYZ(i,other.x,other.y,other.z)
 }
 }
 }
 return g
}
const cuirass=plateMesh([[-.39,0,0,0],[-.37,.42,.45,.18],[-.29,.49,.5,.16],[.27,.5,.49,.01],[.46,.39,.39,0],[.5,0,0,0]]);
const crown=plateMesh([[-.41,0,0,0],[-.38,.49,.49,.048],[-.25,.5,.5,.038],[.14,.425,.421,.01],[.38,.265,.27,0],[.5,0,0,0]]);
const armor=physical({roughness:.48,metalness:.4,normalMap:paving.normalMap,normalScale:new T.Vector2(.29,.29)});
const ceramic=physical({roughness:.32,metalness:.26,normalMap:engraving,normalScale:new T.Vector2(.4,.4)});
// The fluted canopy follows the same profile as the protective brass arches.
// UVs repeat in three sectors to preserve the scale of the capillaries.
function hoodPoint(a,t,offset=0){
 const lobe=.5-.5*Math.cos(a*12),r=(.455+.018*lobe)*Math.sin(t*1.58)+offset;
 return [Math.sin(a)*r,.407-.517*(1-Math.cos(t*1.571))+.066*lobe*t*t*t,Math.cos(a)*r]
}
function canopy(){
 const vertices=[],uv=[],tri=[],normals=[];
 for(let s=0;s<3;s++)for(let j=0;j<=10;j++)for(let k=0;k<=20;k++){
 const a=(s*20+k)*Math.PI/30,t=j/10;
 let id=vertices.length/3,pt=hoodPoint(a,t);
 vertices.push(...pt);uv.push(k/20,1-t);
 const dir=new V(...hoodPoint(a+.001,Math.max(.001,t))).sub(new V(...hoodPoint(a-.001,Math.max(.001,t))));
 const tan=new V(...hoodPoint(a,t+.001)).sub(new V(...hoodPoint(a,t-.001)));
 normals.push(...tan.cross(dir).normalize().toArray());
 if(j<10&&k<20)tri.push(id,id+21,id+1,id+1,id+21,id+22)
 }
 const g=new T.BufferGeometry();
 for(let [key,data,size] of [['position',vertices,3],['uv',uv,2],['normal',normals,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,size));
 g.setIndex(tri);g.userData.bell=true;return g
}
const dome=canopy();
const rig=CombatRig(T,Sim),fallen=[];
const tribunal=Tribunal(T,scene,biolight);
let submission=null,viewSide=null,viewVote=0;
function addBody(body){
 if(fallen.length>=16)fallen.shift();
 fallen.push(body)
}
function actorAt(v,loser,x,y,z,yaw){
 const player=world.players[loser?v.loser:v.winner];
 return {...player,x,y,z,yaw,pitch:0,vx:0,vz:0,wall:0,dash:0,step:0,ground:true,
  form:loser?v.form:v.victorForm,role:loser?v.role:v.victorRole,
  crouch:false,blade:false,strike:0,shield:0,guard:0,brace:0}
}
function fallenPose(v,p,time){
 const sec=time-v.until;
 if(!v.result)return rig.kowtow(p,{facing:p.yaw,kneelAt:v.until-ArenaVerdict.windowSeconds},time);
 const mercy=v.result>0;
 // The condemned is recalled to an upright kneel. A spared fighter
 // simply loses balance from the existing low bow.
 const body=rig.kowtow(p,{facing:p.yaw,kneelAt:0},mercy?5:.96);
 return rig.topple(body,sec-(mercy?0:ArenaVerdict.windup),mercy)
}
function sentenceBlade(a,pose,t,projected){
 const p={...a,role:0},first=stash.length;
 fang(p,false,pose);
 if(projected)return;
 // Two spectral arms let the original player keep their weapon, aim
 // and both hands free. Trace the same swing as the enlarged figures.
 for(let i=0;i<2;i++){
  const j=pose.j,h=j[7+i].toArray();
  rod(j[3+i].toArray(),j[5+i].toArray(),.095,hot,plume);
  rod(j[5+i].toArray(),h,.124,ivory,plume);orb(...h,.091,.11,.09,brassEdge)
 }
 tribunal.project(stash,first,0xffb457,true);
 let prev=pose.b;
 if(t>-.19&&t<.29)for(let i=1;i<=9;i++){
  const tip=rig.sentence(p,t-i*.012,true);
  rod(prev.toArray(),tip.toArray(),.042-i*.004,ivory,plume);prev=tip
 }
 rod(pose.a.clone().lerp(pose.b,.23).toArray(),pose.b.toArray(),.045,hot,plume)
}
function projectVerdict(w,eye,time){
 if(!tribunal.show(eye,w,time))return;
 const v=w.verdict;
 const a=actorAt(v,false,-.815,0,0,Math.PI/2),b=actorAt(v,true,.815,0,0,-Math.PI/2);
 const t=v.result<0?time-v.rite.start-ArenaVerdict.windup:-.55;
 const stroke=rig.sentence(a,t);
 let first=stash.length;
 fighter(a,stroke);
 tribunal.project(stash,first,0xffb358);
 first=stash.length;
 sentenceBlade(a,stroke,t,true);
 tribunal.project(stash,first,v.result<0?0xff5426:0xffe6ac);
 first=stash.length;
 fighter(b,fallenPose(v,b,time));
 tribunal.project(stash,first,v.result<0?0xff4029:v.result>0?0x53ffac:0x5de9ed)
}
function deliverVerdict(w,p,time){
 const v=w.verdict,r=v.rite,age=time-r.start,own=p.id===v.loser;
 if(submission?.drowned){
  const old=fallen.indexOf(submission.body);
  if(old>=0&&v.result<0)fallen.splice(old,1)
 }
 submission=null;
 if(age>ArenaVerdict.showSeconds||v.drowned&&v.result>0)return;
 const b=actorAt(v,true,r.x,r.y,r.z,r.yaw);
 if(v.result>0){
  if(age<.93)fighter(b,fallenPose(v,b,time));
  return
 }
 const t=age-ArenaVerdict.windup;
 const body=rig.kowtow(b,{facing:r.yaw,kneelAt:0},.96);
 if(t<.34){
  const yaw=r.yaw-Math.PI,reach=r.reach??1.63;
  const a=actorAt(v,false,r.x-Math.sin(yaw)*reach,r.y,r.z+Math.cos(yaw)*reach,yaw);
  const stroke=rig.sentence(a,t);
  sentenceBlade(a,stroke,t,false);
  if(t<0)for(let i=0;i<12;i++){
   const rad=.46+.11*Math.cos(12*t),u=i*Math.PI/6+t*3;
   const x=r.x+Math.cos(u)*rad,z=r.z+Math.sin(u)*rad;
   rod([x,r.y+.03,z],[x,r.y-5*t+.21,z],.021,hot,plume,spike)
  }
 }
 if(t<0)fighter(b,body);
 else if(releasedVote!==v.id){
  releasedVote=v.id;addBody(rig.release(body,time))
 }
 if(own)return body
}
// The verdict, not receipt of a one-shot kill packet, drives this pose.
// A spectator joining midway sees the same kneel as the victor.
let releasedVote=0,ceremonyClock=0;
function judgedBody(w,p,dt){
 const v=w.verdict;
 if(!v){submission=null;return}
 ceremonyClock=w.remote?Sim.clamp(ceremonyClock+dt,w.t,w.t+.045):w.t;
 if(v.result)return deliverVerdict(w,p,ceremonyClock);
 const actor=w.players[v.loser],own=p.id===v.loser;
 // If the fight ended over open lava, keep the normal floating body
 // and follow the surface instead of kneeling or leaving the camera below it.
 if(v.drowned){
  if(submission?.id!==v.id||!submission.drowned){
   const body=rig.release(rig.kowtow(actor,v,w.t),w.t);
   submission={id:v.id,body,drowned:true};addBody(body)
  }
  return own?submission.body:null
 }
 // The victim sees the final moments of their own view first, then the
 // whole movement. Other fighters witness it immediately in real time.
 const stamp=w.t-(own?Sim.replaySeconds:0);
 const last=submission?.id===v.id?submission.time:stamp;
 const time=w.remote?Sim.clamp(last+dt,stamp-.035,stamp+.04):stamp;
 const body=rig.kowtow(actor,v,time);
 submission={id:v.id,body,time};
 if(own||body.j[1].distanceToSquared(camera.position)<100*100)fighter(body.p,body);
 if(own)return body
}
function judgementView(body,v){
 const q=body.p,yaw=v.rite?.yaw??v.facing;
 const lean=body.hands||0;
 const focus=new V(q.x,q.y+.12+Math.max(.32,.54*(body.j[1].y-q.y)),q.z);
 const ahead=new V(Math.sin(yaw),0,-Math.cos(yaw));
 const side=new V(Math.cos(yaw),0,Math.sin(yaw));
 focus.addScaledVector(ahead,.19*lean);
 if(v.drowned&&!v.result)focus.copy(body.j[1]).setY(Sim.lavaY+.29);
 if(v.result<0)focus.addScaledVector(ahead,.47);
 // Pick a clear three-quarter view once. Recheck distance on a moving lift.
 const shot=v.result<0?-v.id:v.id;
 if(viewVote!==shot){
  viewVote=shot;let best=-1;
  for(const s of [.88,-.88,.47,-.47,1.35,-1.35]){
   const ray=side.clone().multiplyScalar(s).addScaledVector(ahead,Math.abs(s)>1?-.35:.62);
   ray.y=.39;ray.normalize();
   const reach=world.blockRay(focus,ray,2.95);
   if(reach>best){best=reach;viewSide=ray}
  }
 }
 const range=v.result<0?3.14:2.86-.48*lean;
 const length=Math.max(.4,world.blockRay(focus,viewSide,range)-.12);
 camera.position.copy(focus).addScaledVector(viewSide,length);
 camera.lookAt(focus);camera.fov=52+Math.max(0,range-length)*12
}
const brassEdge=0xc18a50,night=0x171a20;
// Team markings are opaque and depth tested, even at long range. Keep the
// live skeleton and weapon direction when fine engravings are subpixel.
const signal=new T.MeshBasicMaterial({fog:false});
function distantFighter(p){
 const j=rig.pose(p,world.t),c=team(p.team),sea=p.form===2,android=p.form===1;
 const metal=p.role===2?0xeeddb9:android?0xd5c8ae:0x555462;
 function link(a,b,d,color,m=mat){rod(j[a].toArray(),j[b].toArray(),d,color,m)}
 if(sea){
 const h=j[1];
 orb(h.x,h.y+.096,h.z,.904,.58,.833,0x699bad);
 orb(h.x,h.y-.015,h.z,.881,.151,.848,c,signal);
 orb(h.x,h.y-.226,h.z,.352,.387,.325,0x1f595d);
 for(let i=15;i<j.length;i+=4){
 link(i,i+2,.083,0x578594);link(i+2,i+3,.048,0x80b1b5)
 }
 }else{
 const h=j[2],chest=j[1].clone().lerp(j[0],.38);
 orb(chest.x,chest.y,chest.z,.493,.666,.378,metal);
 orb(...j[0].toArray(),.393,.224,.299,iron);
 orb(...h.toArray(),android?.265:.305,.333,.319,metal);
 orb(h.x,h.y,h.z,.318,.074,.334,c,signal);
 for(let k=0;k<2;k++){
 link(9+k,11+k,android?.137:.185,iron);
 link(11+k,13+k,android?.149:.173,metal);
 orb(...j[13+k].toArray(),.171,.156,.284,night);
 const a=j[3+k];
 orb(a.x,a.y,a.z,.294,.307,.372,metal);
 orb(a.x,a.y+.032,a.z,.311,.152,.39,c,signal)
 }
 }
 for(let k=0;k<2;k++){
 link(3+k,5+k,.134,metal);link(5+k,7+k,.143,iron)
 }
 if(p.blade){
 if(p.role===2)return reflux(p,false);
 const {a,b}=Sim.bladePose(p);
 rod([a.x,a.y,a.z],[b.x,b.y,b.z],.086,bone);return
 }
 const f=Sim.aim(p.yaw,p.pitch),hand=j[8],type=Sim.gunType(p);
 const tip=hand.clone().addScaledVector(new V(f.x,f.y,f.z),type===4?1.57:type===6?.635:.91);
 rod(hand.toArray(),tip.toArray(),type>=5?.224:.149,night);
 orb(...tip.toArray(),.088,.088,.088,glowColors[type],flat)
}
function fighter(p,doll=null,unarmed=false,exportRig=null){
 const j=doll?doll.j:rig.pose(p.blade&&world.fangs.some(f=>f.owner===p.id)?{...p,blade:false}:p,world.t),dead=!!doll,android=p.form===1,sea=p.form===2;
 const bow=doll?.bow,role=p.role,c=dead&&!bow?0x423629:team(p.team),shell=role===2?0xeeddb9:android?0xd5c8ae:0x41404a;
 const detail=Sim.dist(camera.position,p)<32||unarmed,accent=android?0x7f5730:brassEdge;
 const split=doll&&doll.split,cuts=split&&split.cuts,waist=cuts&&cuts[1];
 const side=new V().subVectors(j[4],j[3]).normalize(),up=new V().subVectors(j[1],j[waist?waist.right:0]).normalize();
 const aft=new V().crossVectors(side,up).normalize();side.crossVectors(up,aft).normalize();
 const frame=new T.Matrix4().makeBasis(side,up,aft).setPosition(j[1]);
 // Once the torso folds over, knees and soles still face along the floor.
 let hips=bow?new T.Matrix4().makeRotationY(-p.yaw):frame,cutHeight=-Infinity;
 if(waist){
 const lift=j[waist.left].clone().sub(j[0]).normalize();
 const back=j[10].clone().sub(j[9]).cross(lift).normalize();
 const across=new V().crossVectors(lift,back);
 hips=new T.Matrix4().makeBasis(across,lift,back).setPosition(j[0].clone().addScaledVector(lift,.549));
 cutHeight=-.549*(1-waist.f)
 }
 const start=stash.length;
 // Socket the palms first, then bend each forearm toward its contact.
 const kitType=Sim.gunType(p);
 let socket;
 if(!unarmed&&!dead&&!p.blade){
 const dir=Sim.aim(p.yaw,p.pitch),bore=new V(dir.x,dir.y,dir.z);
 const across=new V(Math.cos(p.yaw),0,Math.sin(p.yaw));
 const pitchUp=across.clone().cross(bore).normalize();
 socket=new T.Matrix4().makeBasis(across,pitchUp,bore.clone().negate()).scale(new V(.76,.76,.76));
 socket.setPosition(j[8].clone().sub(new V(.009,-.114,-.069).transformDirection(socket).multiplyScalar(.102)));
 j[7].set(-.045,kitType===6?-.235:kitType===3||kitType===5?-.167:-.105,-.475).applyMatrix4(socket);
 for(let k=0;k<2;k++){
 j[5+k].copy(j[3+k]).lerp(j[7+k],.5).addScaledVector(across,k?.112:-.127).addScaledVector(up,-.18);
 }
 }
 function plate(x,y,z,w,h,d,col,shape=cuirass,tilt=0,roll=0){
 part(x,y,z,w,h,d,col,armor,shape,tilt,0,roll)
 }
 function trim(x,y,z,w,h,d,col,shape=cuirass,tilt=0,roll=0){
 plate(x,y,z,w,h,d,col,shape,tilt,roll);
 if(detail)plate(x,y-h*.049,z,w*.976,h*.96,d*.973,accent,shape,tilt,roll)
 }
 function band(x,y,z,w,h,d,col){part(x,y,z,w,h,d,col,flat)}
 if(!sea){
 if(waist&&cutHeight>-.59&&cutHeight<-.095){
 plate(0,(cutHeight-.593)/2,0,.323,cutHeight+.593,.272,night);
 plate(0,(cutHeight-.093)/2,0,.323,-.093-cutHeight,.272,night)
 }else plate(0,-.343,0,.323,.5,.272,night);
 plate(0,-.541,0,.393,.205,.26,black);
 plate(0,.039,0,.186,.23,.166,black);
 if(!android)trim(0,-.117,0,.484,.322,.32,shell);
 for(let i=0;i<4;i++){
 let y=-.119-.079*i,w=.473-i*.048;
 if(android){
 plate(0,y,0,.128,.071,.165,accent);
 for(let s of [-1,1])rod([s*.039,y-.048,-.109],[s*w*.49,y+.046,-.019],.057,shell,armor)
 }else trim(0,y,-.022,w,.122,.304-i*.014,shell)
 }
 for(let s of [-1,1]){
 rod([0,-.13,-.214],[s*.196,-.03,-.122],.023,accent);
 rod([s*.015,-.094,-.196],[s*.188,-.008,-.132],.019,c,flat);
 const layers=role===0?3:1;
 for(let i=0;i<layers;i++)trim(s*(.261+i*.007),-.011-i*.066,0,(role===0?.285:.218)-i*.018,.245,.324-i*.01,shell,crown,0,s*.27);
 if(!dead&&!unarmed)part(s*.27,-.054,0,role===0?.296:.233,.076,.342,c,signal,crown,0,0,s*.27);
 if(android)rod([s*.27,.035,.01],[s*.454,.11,.08],.107,shell,armor,spike);
 if(detail){
 for(let f of [-1,1])for(let a of [-1,1])
 rod([s*.278,-.052+.046*f,-.159],[s*.278+.029*a,-.052,-.162],.01,c,flat);
 part(.162*s,-.468,-.096,.102,.127,.135,0x302728,panel);
 part(.162*s,-.433,-.165,.1,.041,.016,iron);
 part(.162*s,-.463,-.175,.028,.033,.014,accent);
 }
 }
 // Rebreather and split backpack.
 part(0,-.138,.19,.333,.496,.185,night,panel);
 for(let i=0;i<5;i++)part(0,-.295+i*.075,.288,.27,.055,.039,i===3?c:iron,i===3?flat:armor);
 for(let s of [-1,1]){
 rod([s*.145,-.31,.27],[s*.145,.072,.237],.053,accent);
 rod([s*.132,-.316,.234],[s*.132,-.397,.253],.081,c,flat)
 }
 if(role===1)for(let k=-1;k<=1;k++){
 let x=k*.105;
 rod([x,-.471,-.134],[x,-.471,-.207],.105,brassEdge);
 rod([x,-.471,-.205],[x,-.471,-.219],.078,black);
 orb(x,-.471,-.22,.056,.056,.029,0xf43329,flat)
 }
 if(role===2){
 band(0,-.159,-.224,.139,.043,.018,0x35ffee);
 band(0,-.159,-.224,.044,.14,.018,0x35ffee)
 }
 if(role===3){
 for(let i=0;i<6;i++)plate(.008+i*.041,-.29-i*.024,.32,.083,.9+i*.044,.068,0x24212a,cuirass,-.19,-.048*i);
 part(.253,.122,.256,.018,.578,.018,black);
 band(.253,.408,.256,.018,.034,.018,c)
 }
 }else{
 // Scalloped opaline canopy and suspended luminous nucleus.
 if(detail)part(0,0,0,1,1,1,0x527993,ceramic,dome);
 else plate(0,.096,0,.904,.58,.833,0x527993,crown);
 if(!dead&&!unarmed)orb(0,-.025,0,.911,.097,.859,c,signal);
 orb(0,-.237,0,.352,.387,.325,0x0d4047,ceramic);
 orb(0,-.226,-.093,.218,.268,.181,c,flat);
 for(let i=0;i<(detail?12:6);i++){
 let a=i*Math.PI/(detail?6:3),x=Math.sin(a),z=Math.cos(a);
 const edge=hoodPoint(a,1,.005),crest=hoodPoint(a,.536,.01);
 const arch=hoodPoint(a,.314,.008),tip=hoodPoint(a,.771,.009);
 rod([0,.409,0],arch,.021,brassEdge);rod(arch,crest,.022,brassEdge);
 rod(crest,tip,.019,brassEdge);rod(tip,edge,.024,brassEdge);
 rod(edge,[x*.407,-.159,z*.393],.026,c,flat);
 rod([x*.235,-.104,z*.215],[x*.088,-.451,z*.147],.034,accent,armor,spike);
 if(detail){
 let next=a+Math.PI/6,mid=a+Math.PI/12;
 let apex=hoodPoint(mid,1,.005);
 rod(edge,apex,.024,accent);rod(apex,hoodPoint(next,1,.005),.024,accent);
 for(let side of [-1,1]){
 const arch=hoodPoint(a+side*.126,.55,.013);
 rod(hoodPoint(a+side*.25,.45,.012),arch,.012,accent);
 rod(arch,hoodPoint(a,.67,.011),.015,brassEdge)
 }
 orb(...crest,.039,.051,.041,accent)
 }
 }
 }
 if(role===0||role===2)for(let s of [-1,1]){
 let x=s*(sea?.248:.207),y=sea?-.214:.124;
 if(role===0){
 rod([x,y,.296],[x,y,.081],.165,iron,armor);
 rod([x,y,.096],[x,y,.067],.174,brassEdge);
 rod([x,y,.066],[x,y,.054],.154,black);
 for(let k=0;k<6;k++)orb(x+.05*Math.sin(k*1.047),y+.05*Math.cos(k*1.047),.048,.035,.035,.021,0xb45838)
 }else{
 part(x,y-.07,.182,.123,.451,.121,iron,mat,cyl);
 part(x,y-.072,.182,.131,.299,.132,0x1ac7be,flat,cyl);
 for(let v of [-1,1])part(x,y-.07+v*.148,.182,.139,.035,.142,accent,mat,cyl)
 }
 }
 if(sea&&role===1)for(let i=-1;i<=1;i++)orb(i*.107,-.038,-.452,.081,.081,.046,red,flat);
 if(sea&&role===3)rod([0,.29,0],[0,.58,.17],.104,brassEdge,mat,spike);
 for(let i=start;i<stash.length;i++){
 const lower=waist&&!sea&&stash[i].m.elements[13]<cutHeight;
 stash[i].m.premultiply(lower?hips:frame);stash[i].joint=lower?0:1
 }
 if(!sea){
 let first=stash.length;
 // Individual helmet, visor and occipital crest, pitched about the neck.
 plate(0,.02,0,android?.243:.277,.29,.298,shell,crown);
 plate(0,-.052,-.014,.226,.198,.238,night);
 if(android){
 trim(0,.009,-.092,.194,.295,.168,shell,cuirass,.37);
 rod([0,.104,-.185],[0,-.111,-.238],.023,c,flat);
 for(let s of [-1,1])rod([s*.081,.029,.045],[s*.115,.159,.268],.098,shell,armor,spike)
 }else{
 for(let s of [-1,1]){
 rod([s*.104,.027,-.105],[0,-.021,-.177],.027,c,flat);
 rod([s*.118,.05,-.106],[0,.007,-.178],.028,brassEdge);
 rod([s*.104,-.011,-.107],[s*.039,-.14,-.121],.049,shell,armor);
 rod([s*.106,.013,0],[s*.147,.013,0],.109,iron,armor);
 rod([s*.147,.013,0],[s*.153,.013,0],.074,accent);
 if(detail)for(let l=0;l<6;l++){
 let a=l/6,b=(l+1)/6;
 const tube=v=>[s*(.093+Math.sin(v*2.7)*.078),-.073-.065*Math.sin(v*Math.PI),-.064+v*.276];
 rod(tube(a),tube(b),.043,l%2?iron:night)
 }
 }
 trim(0,-.079,-.112,.1,.154,.08,shell);
 rod([0,.047,-.044],[0,role===3?.343:.2,role===3?.153:.044],.095,shell,armor,spike)
 }
 if(role===3){
 rod([-.135,.014,-.023],[-.135,.014,-.198],.087,accent);
 orb(-.135,.014,-.2,.059,.059,.018,c,flat)
 }
 let skull=frame.clone().setPosition(j[2]);
 if(cuts&&cuts[2])skull.multiply(new T.Matrix4().makeRotationZ(doll.age*5.2));
 if(bow)skull.multiply(new T.Matrix4().makeRotationX(-doll.tuck));
 else if(!dead)skull.multiply(new T.Matrix4().makeRotationX(p.pitch*.66));
 for(let i=first;i<stash.length;i++){stash[i].m.premultiply(skull);stash[i].joint=2}
 }
 function link(a,b,d,col,geo=cyl,matl=armor){rod(j[a].toArray(),j[b].toArray(),d,col,matl,geo)}
 function armorLimb(a,b,d,slim=false){
 const cut=cuts&&cuts[b];
 if(cut&&a<split.count){
 armorLimb(a,cut.left,d,slim);armorLimb(cut.right,b,d,slim);
 return
 }
 const h=j[a].distanceTo(j[b]),axis=new V().subVectors(j[a],j[b]).normalize();
 const back=new V().crossVectors(side,axis).normalize(),right=new V().crossVectors(axis,back);
 const base=new T.Matrix4().makeBasis(right,axis,back).setPosition(j[a].clone().lerp(j[b],.5));
 let l=stash.length;
 part(0,0,0,d*.64,h,d*.64,night,mat,cyl);
 trim(0,.023,-d*.07,d,h*.82,d*1.07,shell,slim?crown:cuirass);
 if(detail)part(0,-h*.23,-d*.51,d*.13,h*.36,.018,accent,mat,cube,-.23);
 for(let i=l;i<stash.length;i++){stash[i].m.premultiply(base);stash[i].joint=a}
 }
 for(let k=0;k<2;k++){
 if(!sea){
 armorLimb(9+k,11+k,android?.123:.183);
 armorLimb(11+k,13+k,android?.139:.162,true);
 let padStart=stash.length;let knee=j[11+k].clone().addScaledVector(bow?doll.ahead:aft,bow?.057:-.057);
 orb(...knee.toArray(),.146,.146,.119,night,armor);
 let pad=stash.length;trim(0,0,-.05,.148,.166,.096,shell);
 let kneeBase=hips.clone().setPosition(knee);
 for(let i=pad;i<stash.length;i++)stash[i].m.premultiply(kneeBase);
 orb(...j[9+k].toArray(),.164,.144,.158,black);
 for(let i=padStart;i<stash.length;i++)stash[i].joint=11+k;stash[stash.length-1].joint=9+k;
 let foot=j[13+k].clone().addScaledVector(bow?doll.ahead:aft,bow?.054-.102*doll.sink:-.054);
 let l=stash.length;plate(0,-.023,0,.167,.155,.296,shell);
 part(0,-.069,0,.166,.046,.273,night,armor);
 let base=hips.clone().setPosition(foot);
 if(bow)base.multiply(new T.Matrix4().makeRotationX(-Math.PI*doll.sink));
 for(let i=l;i<stash.length;i++){stash[i].m.premultiply(base);stash[i].joint=13+k}
 }
 if(unarmed){j[k+5].copy(j[k+3]).addScaledVector(up,-.313).addScaledVector(side,k?.084:-.084);j[k+7].copy(j[k+5]).addScaledVector(up,-.31).addScaledVector(aft,-.082)}
 if(dead||!p.blade||unarmed){
 armorLimb(3+k,5+k,sea?.094:android?.086:.133);
 armorLimb(5+k,7+k,sea?.081:.123,true);
 orb(...j[k+5].toArray(),.102,.108,.11,accent);
 orb(...j[k+7].toArray(),.107,bow?.127-.056*doll.hands:.127,.136,night,armor);
 if(bow){
  for(let f=0;f<4;f++){
   const a=j[k+7].clone().addScaledVector(doll.right,(f-1.5)*.027);
   const b=a.clone().addScaledVector(doll.ahead,.122+.018*Math.sin(f));
   b.y-=.036;rod(a.toArray(),b.toArray(),.025,android?shell:iron)
  }
 }else if(detail&&socket){
 for(let f=0;f<4;f++){
 let digit=j[k+7].clone().addScaledVector(k?up:aft,(f-1.5)*.027);
 let inner=digit.clone().addScaledVector(side,k?-.042:.052).addScaledVector(up,k?0:.025);
 let end=inner.clone().addScaledVector(k?aft:up,k?-.052:.047).addScaledVector(side,k?-.016:.014);
 rod(digit.toArray(),inner.toArray(),.031,android?accent:iron);
 rod(inner.toArray(),end.toArray(),.024,android?shell:night)
 }
 }else if(detail)for(let f=-1;f<=1;f++){
 let a=j[k+7].clone().addScaledVector(aft,f*.036);
 rod(a.toArray(),a.addScaledVector(up,-.098).toArray(),.031,android?accent:iron)
 }
 }else{
 link(3+k,5+k,.14,iron);
 let l=stash.length;
 armorLimb(5+k,7+k,android?.119:.137,true);
 orb(...j[5+k].toArray(),.124,.126,.115,accent);
 orb(...j[7+k].toArray(),.157,.146,.15,night,armor);
 for(let e=0;e<4;e++){
 let digit=j[k+7].clone().addScaledVector(up,(e-1.5)*.032).addScaledVector(side,k?-.055:.055);
 rod(digit.toArray(),digit.clone().addScaledVector(aft,-.057).toArray(),.03,accent)
 }
 for(let e=l;e<stash.length;e++)stash[e].bracer=true
 }
 }
 if(sea)for(let i=15;i<(split?split.count:j.length);i+=4)for(let h=0;h<3;h++){
 let first=stash.length,a=j[i+h],b=j[i+h+1];
 const cut=cuts&&cuts[i+h+1];
 if(cut){
 rod(a.toArray(),j[cut.left].toArray(),.072-h*.015,0x497986,ceramic);
 rod(j[cut.right].toArray(),b.toArray(),.07-h*.015,0x527c84,ceramic);
 continue
 }
 let mid=a.clone().lerp(b,.49);
 mid.x+=.052*Math.cos(i+h);mid.z+=.05*Math.sin(i+h);
 rod(a.toArray(),mid.toArray(),.072-h*.015,0x497986,ceramic);
 rod(mid.toArray(),b.toArray(),.07-h*.015,0x527c84,ceramic,h===2?spike:cyl);
 rod(mid.toArray(),mid.clone().lerp(b,.123).toArray(),.078-h*.014,accent,armor);
 orb(...j[i+h].toArray(),.083,.087,.085,accent,ceramic);for(let n=first;n<stash.length;n++)stash[n].joint=i+h
 }
 if(split)for(const [partId,cut] of Object.entries(cuts)){
 const r=partId==1?.255:partId==2?.115:partId>=15?.064:.098;
 for(const end of [cut.left,cut.right]){
 orb(...j[end].toArray(),r,r*.49,r,sea?0x2da4a0:android?0x9b5932:0x591e23,armor);
 if(doll.age<.14)orb(...j[end].toArray(),r*.75,r*.46,r*.75,sea?blue:hot,plume)
 }
 }
 if(dead&&doll.burn){
 const age=doll.burn;
 const tint=Sim.clamp(age*.82,0,1),heat=Sim.clamp((7.4-age)*.46,0,1);
 for(let i=start;i<stash.length;i++){
 const a=stash[i];a.material=cinders;a.color=new T.Color(tint,heat,(i-start)*.213)
 }
 }else dress(start);
 if(exportRig)exportRig(j,stash.slice(start),flat);
 if(dead||unarmed)return;
 if(p.guard||p.shield)part(p.x,p.y+.07,p.z,1.14,.055,1.14,c,flat,cyl);
 if(p.blade){fang(p,false);return}
 if(socket&&Sim.dist(camera.position,p)<(qualityFactor<.8?7:12)){
 if(kitType===5)assembly(p,Math.max(0,p.heavy),(name,part,heat)=>{
 const m=socket.clone().multiply(part);
 for(const a of armory(name).meshes)stash.push({geo:a.geo,material:a.material,color:a.material===weaponLight?new T.Color().setScalar(heat):0xffffff,m})
 });
 for(let a of armory(kitType).meshes){
 let m=socket;
 if(a.moving)m=m.clone().multiply(new T.Matrix4().makeRotationZ(world.t*(p.spin?24:.62)));
 stash.push({geo:a.geo,material:a.material,color:0xffffff,m})
 }
 return
 }
 const type=Sim.gunType(p),a=j[8],v=Sim.aim(p.yaw,p.pitch),forward=new V(v.x,v.y,v.z);
 const reach=type===4?1.57:type===6?.635:.91,tint=glowColors[type];
 const barrel=(dx,h,t)=>a.clone().addScaledVector(side,dx).addScaledVector(up,h).addScaledVector(forward,t).toArray();
 rod(barrel(0,.048,-.18),barrel(0,.048,reach),type>=5?.224:.132,iron,armor);
 for(let s of [-1,1]){
 let dx=s*(type===4?.082:.057);
 rod(barrel(dx,.081,0),barrel(dx,.092,reach),.029,tint,flat);
 if(type===4)rod(barrel(dx,.04,.32),barrel(dx,.04,reach+.12),.071,bone,armor)
 }
 for(let i=0;i<5;i++){
 let h=reach-.052*i;
 rod(barrel(0,.048,h),barrel(0,.048,h-.021),type>=5?.266:.152,i===1?tint:accent,i===1?flat:armor)
 }
 orb(...barrel(0,.048,reach),.087,.086,.092,tint,flat)
}
const hands=new T.Scene(),eye=new T.PerspectiveCamera(67,camera.aspect,.01,4),gun=group(hands);
hands.add(new T.HemisphereLight(0xadd7ff,0x915741,1.23));light(hands,0xffdbac,2.1,-3,6,1);
light(hands,0xa7c5ff,1.23,1,.22,-1.7);
let flash=light(hands,0xff6824,0,0,.2,-.8,1.45);
const glowColors=[hot,0xff355d,0x4affe0,0xc979ff,0xa7ff35,0xff842d,0x68ffba,0xff5372];
const impactLight=light(scene,ivory,0,0,0,0,5);
let rotor,muzzle,flare,flashAge=0,twist=0;
// The same closed cross sections drive the native spline cages and the
// indexed WebGL surfaces. Each material costs one draw per moving assembly.
const arsenal=new Map();
const weaponMetal=relicSurface({vertexColors:true}),weaponLight=luminous(true);
// The offline armory exporters load only the fighter and weapon sources.
yield;
const updateCradle=typeof Cradle==='undefined'?null:Cradle.mount(T,{lifts,leaves,team,relicSurface,relicUV,shrine,paving,warmStone});
function armory(type){
 if(arsenal.has(type))return arsenal.get(type);
 const layers=[],buckets=new Map(),c=glowColors[type]||glowColors[5],tau=2*Math.PI;
 const casing=[0x67493c,0x572a36,0x8caa9b,0x453e64,0x695a39,0x775142,0x436361,0x652638][type]||0x775142;
 const rim=0xc28b50,porcelain=0xd6c4a4,steel=0x424450,core=0x12141e;
 let moving=false;
 function loft(name,color,rows,lit=false,loop=false){
 const key=2*(+moving)+(+lit);
 if(!buckets.has(key))buckets.set(key,{pos:[],uv:[],rgb:[],idx:[],joins:[],moving,lit});
 const {pos,uv,rgb,idx}=buckets.get(key),first=pos.length/3,N=rows.length,K=rows[0].length;
 // Assign finish by part function. Vertex tint retains each gun's enamel
 // over the same weathered steel. Light strips stay in their own batch.
 let tile=0,ink=0xe1e4ed;
 if(color===core){tile=name==='Grip'?12:0;ink=0x7d7e90}
 if(color===rim){tile=loop?13:1;ink=0xffefda}
 if(color===porcelain||color===0xae8b74){tile=2;ink=color===porcelain?0xfffaee:0xd39084}
 if(color===casing){
 tile=type===2?10:8;
 ink=[0xffd599,0xff6073,0xdafff1,0xb575ff,0xe6cca0,0xffaa73,0x68ffcf,0xff6473][type]||0xffaa73
 }
 if(name==='Flute'&&color===steel){tile=8;ink=0x9775d8}
 if(name==='Mantle'||name==='Shank'&&type===3)ink=0xc972ff;
 if(name==='Chamber'||name==='Receiver'||name==='Turbine'||name==='Shroud'&&color===steel){tile=8;ink=0x9e9eaf}
 if(name==='Tusk'){tile=9;ink=0xf6e4cc}
 if(name==='Carapace'||name==='Petal'&&color===porcelain)tile=10;
 if(name==='Fang'){tile=8;ink=0xa09395}
 if(name==='Barb'&&type>=13){tile=14;ink=0xfff9e9}
 if(name==='Sickle'){tile=8;ink=0xda5365}
 if(name==='Eye'){tile=8;ink=0x94aabd}
 const tint=new T.Color(lit?color:ink);
 function add(v,u,t,shade=1){
 pos.push(v.x,v.y,v.z);uv.push(...relicUV(tile,u,t));
 rgb.push(tint.r*shade,tint.g*shade,tint.b*shade)
 }
 // Duplicate both periodic seams. A triangle must never interpolate
 // from the last texel of a ring back across the entire painted surface.
 const stride=K+1;
 for(let i=0;i<N+(loop?1:0);i++)for(let j=0;j<=K;j++){
 const t=i/(loop?N:N-1);
 const shade=loop||lit?1:.64+.36*Math.min(1,Math.sin(t*Math.PI)*3.2);
 add(rows[i%N][j%K],j/K,t,shade);
 let a=first+i*stride+j;
 if(j<K&&i<(loop?N:N-1))idx.push(a,a+1,a+stride,a+1,a+stride+1,a+stride)
 }
 for(let i=0;i<N;i++)buckets.get(key).joins.push([first+i*stride,first+i*stride+K]);
 if(loop)for(let j=0;j<=K;j++)buckets.get(key).joins.push([first+j,first+N*stride+j]);
 if(!loop)for(let end of [0,N-1]){
 let mid=rows[end].reduce((v,p)=>v.add(p),new V()).multiplyScalar(1/K),k=pos.length/3;
 add(mid,.5,.5,lit?1:.45);
 for(let j=0;j<K;j++)add(rows[end][j],.5+.47*Math.cos(tau*j/K),.5+.47*Math.sin(tau*j/K));
 for(let j=0;j<K;j++){
 let a=k+1+j,b=k+1+(j+1)%K;
 if(end)idx.push(k,a,b);else idx.push(k,b,a)
 }}
 layers.push({rings:rows,color,loop,lit,name,moving})
 }
 // Sweep a closed, slightly faceted oval through a spatial spline. A
 // transported frame keeps the highlights continuous across inflections.
 function tube(name,ink,points,lit=false,steps=0,K=8){
 const path=new T.CatmullRomCurve3(points.map(([t,x,y])=>new V(x,y,-t))),n=steps||Math.max(3,points.length+1);
 const fr=path.computeFrenetFrames(n,false);
 let rows=[];
 for(let i=0;i<=n;i++){
 const h=i/n*(points.length-1),k=Math.min(points.length-2,Math.floor(h)),s=h-k;
 let a=points[k],b=points[k+1],rx=a[3]*(1-s)+b[3]*s,ry=(a[4]||a[3])*(1-s)+(b[4]||b[3])*s;
 const p=path.getPoint(i/n);
 rows.push(Array.from({length:K},(_,j)=>{
 let u=tau*j/K;return p.clone().addScaledVector(fr.normals[i],rx*Math.cos(u)).addScaledVector(fr.binormals[i],ry*Math.sin(u))
 }))
 }
 loft(name,ink,rows,lit)
 }
 function ring(name,t,r,w,ink,light=false,x=0,y=0,depth=w){
 const rows=[];
 for(let i=0;i<20;i++){
 let a=tau*i/20;
 rows.push(Array.from({length:6},(_,j)=>{
 let b=-tau*j/6,d=r+w*Math.cos(b);return new V(x+d*Math.cos(a),y+d*Math.sin(a),-t+depth*Math.sin(b))
 }))
 }
 loft(name,ink,rows,light,true)
 }
 const axis=(name,ink,list,x=0,y=0,lit=false)=>tube(name,ink,list.map(([t,r])=>[t,x,y,r]),lit,0,12);
 const hotWire=(name,pts,r=.005,col=c)=>tube(name,col,pts.map(a=>[...a.slice(0,3),r]),true,0,6);
 if(typeof type==='string'){
 // All rounds use the same spline sections in the open breech and in flight.
 // Local -Z points out of the tube. Each component starts at its forward joint.
 const turn=(ink,profile,lit=false,K=16)=>loft('Spindle',ink,profile.map(([t,r])=>
 Array.from({length:K},(_,j)=>new V(r*Math.sin(tau*j/K),r*Math.cos(tau*j/K),-t))),lit);
 const spline=(name,col,a,points,lit=false,steps=6)=>tube(name,col,points.map(
 ([t,r,w,phi=0])=>[t,Math.sin(a+phi)*r,Math.cos(a+phi)*r,w]),lit,steps,7);
 const fin=(a,col,stations)=>{
 // Swept blade lofted through narrow diamond cross sections.
 const x=Math.sin(a),y=Math.cos(a);
 loft('Vane',col,stations.map(([t,base,tip,w])=>{
 const h=base+(tip-base)*.4;
 return [[0,tip],[w,h],[w*.3,base],[-w*.3,base],[-w,h]].map(
 ([u,v])=>new V(v*x+u*y,v*y-u*x,-t))
 }))
 };
 const contacts=t=>{
 ring('Socket',t,.102,.008,rim);
 ring('Cell',t,.064,.007,0xff6821,true);
 for(let j=0;j<3;j++){
 const a=tau*j/3;
 axis('Pin',rim,[[t-.005,.014],[t+.014,.013]],.085*Math.cos(a),.085*Math.sin(a))
 }
 };
 if(type==='reflux'){
 const glow=0x40dbff;
 tube('Grip',core,[[-.18,.16,-.29,.061],[-.07,.05,-.178,.054],[.055,0,-.116,.056],[.16,0,-.071,.041]]);
 tube('Brace',porcelain,[[-.116,.146,-.19,.007],[-.052,.089,-.127,.025],[.026,.041,-.111,.022],[.103,.008,-.099,.003]]);
 ring('Cradle',.04,.104,.026,steel,false,0,0,.048);
 ring('Lip',.012,.094,.016,rim);
 ring('Iris',.004,.074,.006,glow,true);
 ring('Spine',.081,.109,.011,rim);
 ring('Edge',.203,.082,.007,glow,true);
 for(let j=0;j<8;j++){
 const a=tau*j/8,x=Math.sin(a),y=Math.cos(a);
 ring('Port',-.007,.013,.004,core,false,.096*x,.096*y);
 spline('Socket',porcelain,a-.39,[[.073,.115,.006,-.28],[.04,.131,.017],[-.002,.114,.012,.14],[-.011,.089,.003,.25]]);
 spline('Stamen',rim,a,[[.015,.082,.005],[.095,.071,.011],[.208,.085,.007],[.232,.068,.001]]);
 }
 moving=true;
 for(let j=0;j<6;j++){
 const a=tau*j/6;
 spline('Tusk',porcelain,a,[[.063,.118,.004,-.56],[.116,.151,.02,-.25],[.184,.143,.016],[.275,.095,.006,.28],[.312,.092,.001,.36]],false,11);
 spline('Vein',glow,a,[[.091,.154,.002,-.37],[.139,.169,.004,-.14],[.194,.153,.003,.056],[.242,.119,.001,.211]],true,9)
 }
 }else if(type==='mantle'){
 // A slotted pair of these retracts around the sides of the bore.
 for(let side of [-1,1]){
 const phi=side*.144;
 spline('Shroud',steel,phi,[[.345,.147,.009],[.488,.187,.035],[.86,.19,.021],[1.14,.167,.019],[1.307,.164,.005]],false,13);
 spline('Vein',rim,phi,[[.4,.175,.006],[.521,.218,.009],[.896,.208,.007],[1.234,.177,.003]],false,12)
 }
 spline('Shroud',casing,0,[[.324,.135,.006],[.529,.177,.042],[.716,.186,.033],[.93,.178,.018],[1.24,.152,.003]],false,14);
 spline('Vent',c,0,[[.441,.199,.002],[.517,.219,.004],[.769,.212,.004],[.942,.195,.002]],true,10)
 }else if(type==='driver'){
 ring('Collet',0,.104,.0075,rim,false,0,0,.011);
 ring('Inductor',.011,.104,.004,0xffd079,true);
 for(let j=0;j<6;j++){
 const a=tau*j/6;
 spline('Claw',steel,a,[[-.042,.101,.002,-.23],[-.008,.105,.015],[.008,.109,.014],[.031,.109,.002,.21]]);
 spline('Claw',0xff8a32,a,[[-.023,.113,.002,-.084],[0,.121,.005],[.016,.117,.002,.055]],true)
 }
 }else if(type==='dart'){
 // The primary round is also the entire leading section of the heavy missile.
 contacts(-1.002);
 turn(core,[[-1,.112],[-.96,.144],[-.69,.13],[-.43,.134],[-.105,.046],[-.006,.003]]);
 turn(porcelain,[[-.51,.145],[-.475,.148],[-.36,.134],[-.21,.094],[-.031,.012],[0,.001]],false,20);
 turn(steel,[[-.913,.14],[-.864,.158],[-.746,.158],[-.699,.141],[-.559,.148],[-.53,.135]]);
 for(let t of [-.968,-.912,-.73,-.528])ring('Ferrule',t,.147,.012,rim);
 for(let t of [-.942,-.693,-.56])ring('Fuse',t,.147,.009,0xff9229,true);
 for(let i=0;i<4;i++){
 let a=i*tau/4;
 spline('Spine',rim,a,[[-.77,.159,.007],[-.512,.148,.014],[-.295,.114,.008],[-.09,.036,.003]]);
 spline('Fuse',0xff6822,a,[[-.71,.166,.007],[-.499,.163,.008],[-.318,.13,.004]],true);
 fin(a+.785,rim,[[-.955,.118,.165,.018],[-.88,.124,.238,.023],[-.82,.14,.223,.026],[-.61,.14,.151,.008]])
 }
 }else if(type==='vanes'){
 for(let j=0;j<4;j++){
 const a=tau*j/4;
 fin(a,steel,[[-.714,.123,.155,.018],[-.66,.139,.55,.033],[-.53,.155,.517,.047],[-.117,.144,.186,.02],[-.053,.14,.148,.003]]);
 spline('Edge',rim,a,[[-.663,.55,.011],[-.527,.519,.019],[-.34,.372,.014],[-.106,.179,.005]]);
 spline('Edge',0xff7130,a,[[-.663,.568,.006],[-.529,.536,.009],[-.301,.349,.007],[-.136,.209,.002]],true)
 }
 }else if(type==='sleeve'||type==='motor'){
 const motor=type==='motor';
 if(!motor)contacts(-.722);
 turn(core,[[-.72,.123],[-.693,.157],[-.544,.155],[-.427,.126],[-.166,.133],[-.1,.147],[-.043,.152],[0,.135]]);
 turn(motor?casing:porcelain,[[-.534,.149],[-.487,.161],[-.43,.164],[-.272,.164],[-.23,.155],[-.202,.146]]);
 for(let t of [-.663,-.561,-.171,-.051])ring('Ferrule',t,.158,.014,rim,false,0,0,.019);
 for(let t of [-.614,-.116])turn(0xff982d,[[t-.026,.145],[t-.019,.16],[t+.019,.16],[t+.026,.145]],true);
 for(let j=0;j<6;j++){
 const a=tau*j/6;
 spline('Shroud',steel,a,[[-.56,.158,.007],[-.491,.168,.026],[-.322,.162,.024,.24],[-.195,.159,.006,.28]]);
 spline('Circuit',0xff9535,a,[[-.565,.172,.003],[-.49,.195,.009],[-.33,.188,.009,.235],[-.171,.17,.004,.28]],true)
 }
 if(motor){
 turn(steel,[[-.728,.182],[-.697,.18],[-.651,.144]]);
 ring('Exhaust',-.727,.127,.023,0xffb43d,true)
 }
 }
 }else if(type>=10){
 // Offerings use local -Z for height. They share animated assemblies with
 // the shaft weapons. Only the outer shell turns relative to the heart.
 const radial=(label,col,a,points,lit=false,steps=6)=>{
 tube(label,col,points.map(([t,r,w,swirl=0])=>[t,Math.sin(a+swirl)*r,Math.cos(a+swirl)*r,w]),lit,steps,6)
 };
 const jade=0x5df59b,ice=0x66ccff,amber=0xffdb43;
 if(type===10){
 // Healing seed with six swept sepals and a split ivory crown.
 axis('Heart',jade,[[-.19,.022],[-.086,.12],[.054,.155],[.14,.11],[.255,.008]],0,0,true);
 ring('Cradle',-.116,.163,.022,rim);
 for(let j=0;j<6;j++){
 const a=tau*j/6;
 radial('Calyx',steel,a,[[-.289,.014,.017],[-.19,.098,.053],[-.042,.206,.042],[.021,.239,.01]]);
 radial('Root',jade,a,[[-.288,.026,.008],[-.185,.144,.011],[-.023,.247,.006]],true);
 }
 moving=true;
 for(let j=0;j<6;j++){
 const a=tau*j/6;
 radial('Petal',porcelain,a,[[-.11,.156,.036],[.024,.207,.04,.16],[.159,.253,.03,.24],[.258,.209,.006,.56]]);
 radial('PetalVein',jade,a,[[-.085,.197,.007],[.013,.248,.01,.16],[.159,.283,.01,.24],[.236,.237,.003,.48]],true)
 }
 }else if(type===11){
 // A floating orb inside three shields with open chevrons.
 axis('Aegis',ice,[[-.18,.016],[-.107,.12],[0,.17],[.107,.12],[.18,.016]],0,0,true);
 for(let y of [-.137,.137])ring('Polar',y,.139,.017,porcelain);
 moving=true;
 for(let j=0;j<3;j++){
 let a=tau*j/3;
 for(let side of [-1,1]){
 radial('Bastion',rim,a,[[-.319,.15,.008],[-.134,.25,.033,.39*side],[.12,.302,.043,.66*side],[.221,.289,.016,.78*side]]);
 radial('Ward',ice,a,[[-.246,.192,.012],[-.109,.276,.017,.32*side],[.079,.311,.014,.49*side],[.185,.315,.009,.61*side]],true);
 radial('Crest',steel,a,[[.228,.296,.026,.76*side],[.167,.287,.045,.36*side],[.19,.292,.034]])
 }
 radial('Keel',steel,a,[[-.294,.134,.013],[-.132,.222,.055],[.093,.261,.078],[.247,.271,.006]]);
 radial('Rune',ice,a,[[-.197,.246,.007],[.01,.336,.018],[.159,.34,.007]],true)
 }
 }else if(type===12){
 // Haste. A long diamond with three backswept pairs of vanes.
 axis('Quill',amber,[[-.326,.004],[-.014,.1],[.043,.097],[.33,.004]],0,0,true);
 for(let s of [-1,1])ring('Orbit',.087*s,.128,.012,rim);
 moving=true;
 for(let j=0;j<3;j++)for(let side of [-1,1]){
 let a=tau*j/3+.13*side;
 radial('Flight',rim,a,[[-.247,.03,.006],[-.068,.122,.043,.119*side],[.166,.275,.032,.32*side],[.35,.372,.004,.63*side]]);
 radial('Flash',amber,a,[[-.183,.079,.011],[-.042,.185,.021,.131*side],[.118,.283,.018,.313*side],[.277,.37,.003,.56*side]],true)
 }
 }else if(type===16){
 // A three-legged sentinel with a suspended optical core.
 axis('Mast',steel,[[.114,.105],[.287,.139],[.512,.062],[.76,.116]]);
 for(let j=0;j<3;j++){
 let a=tau*j/3;
 radial('Femur',rim,a,[[.286,.066,.059],[.421,.163,.077],[.408,.304,.046]]);
 radial('Claw',porcelain,a,[[.431,.28,.036],[.348,.368,.055],[.133,.409,.032],[.008,.492,.006]]);
 radial('Tendon',core,a,[[.108,.394,.021],[.244,.24,.033],[.164,.076,.036]])
 }
 for(let y of [.51,.585,.663])ring('Neck',y,.088,.023,rim);
 moving=true;
 axis('Eye',core,[[.682,.024],[.819,.191],[.959,.219],[1.114,.131],[1.19,.019]]);
 for(let s of [-1,1]){
 tube('Carapace',porcelain,[[.711,s*.066,.078,.033],[.831,s*.126,.048,.09],[1.055,s*.129,.009,.085],[1.156,s*.103,-.113,.036],[1.28,s*.132,-.196,.006]],false,8);
 tube('Emitter',steel,[[.885,s*.149,.128,.053],[.93,s*.166,-.036,.084],[.949,s*.174,-.235,.064],[.94,s*.175,-.44,.039]]);
 tube('Muzzle',rim,[[.94,.175*s,-.388,.062],[.94,.175*s,-.449,.061]])
 }
 }else{
 // A single ocellus under a split, dark lancet. The jaw edges meet
 // at the collision tip and the paired tail sheaths taper into the spine.
 axis('Fang',core,[[0,.002],[.5,.047],[1.26,.114],[1.43,.134],[1.68,.069],[2.5,.072],[4.9,.046],[5.98,.003]]);
 for(const side of [-1,1]){
  tube('Mandible',steel,[[.005,0,0,.002],[.55,.078*side,-.012,.024],[1.03,.147*side,-.004,.037],[1.35,.138*side,.019,.058],[1.59,.07*side,.011,.036],[1.98,.066*side,0,.005]],false,14);
  tube('Sheath',core,[[2.32,.081*side,0,.032],[3.57,.097*side,.018,.041],[4.68,.118*side,.012,.029],[5.67,.04*side,0,.014],[6.06,0,0,.002]],false,10)
 }
 for(let n=0;n<3;n++){
  const y=1.53+n*.26;
  axis('Thorax',core,[[y,.071],[y+.088,.141],[y+.177,.129],[y+.262,.067]])
 }
 for(let n=0;n<5;n++){
  const y=2.31+n*.159,r=.067+.04*Math.sin((n+.7)*.64);
  axis('Gaster',core,[[y,.057],[y+.062,r],[y+.123,r*.9],[y+.16,.057]])
 }
 tube('Ocellus',0xff6c28,[[1.25,0,.11,.008],[1.328,0,.13,.048],[1.39,0,.118,.008]],true,6)
 }
 }else{
 // Recessed trigger, tapered palm swell and open knuckle bow.
 tube('Grip',core,[[.13,0,.03,.044],[.108,0,-.055,.052],[.066,0,-.127,.039],[.028,0,-.21,.046],[.036,0,-.244,.031]]);
 tube('Guard',rim,[[.024,0,-.21,.015],[.163,0,-.181,.012],[.237,0,-.08,.016],[.259,0,0,.023]]);
 tube('Trigger',steel,[[.143,0,-.038,.015],[.138,0,-.112,.01],[.167,0,-.136,.006]]);
 if(type===5)axis('Receiver',core,[[-.064,.05],[-.021,.096],[.154,.121],[.34,.105],[.38,.096]]);
 else axis('Receiver',core,[[-.064,.05],[-.021,.096],[.154,.121],[.34,.105],[.53,.087],[.66,.08]]);
 for(let s of [-1,1]){
 tube('Shank',casing,[[-.081,s*.061,-.078,.009],[.034,s*.064,.005,.046],[.176,s*.082,.031,.067],[.318,s*.084,.024,.052],[.531,s*.053,-.022,.021]]);
 tube('Jaw',rim,[[.084,s*.075,-.042,.009],[.173,s*.1,-.078,.017],[.33,s*.097,-.085,.014],[.55,s*.07,-.064,.008]]);
 hotWire('Charge',[[-.04,s*.077,-.037],[.115,s*.12,.058],[.256,s*.124,.047],[.412,s*.103,-.026]]);
 for(let i=0;i<5;i++){
 let t=.07+i*.045;
 tube('Gills',i%3?steel:rim,[[t+.064,s*.11,.068,.011],[t+.026,s*.142,.014,.017],[t-.064,s*.114,-.065,.003]],false,4,6)
 }
 tube('Sight',steel,[[.22,.065*s,.072,.019],[.255,.039*s,.142,.014],[.271,.047*s,.196,.009]]);
 hotWire('Sight',[[.265,.046*s,.174],[.271,.047*s,.196]],.006)
 }
 ring('Diopter',.302,.055,.006,core,false,0,.213);
 axis('Breech',rim,[[.297,.113],[.301,.121],[.324,.121],[.33,.11]]);
 if(type===7){
 // Harpoon bow. The paired recurves terminate in a taut cable. The
 // exposed take-up drum turns independently of the bronze housing.
 axis('Guide',steel,[[.319,.093],[.52,.087],[.62,.043],[.988,.046]]);
 for(let s of [-1,1]){
 tube('Bow',porcelain,[[.73,.039*s,.012,.06],[.802,.126*s,.043,.042],[.697,.272*s,.061,.027],[.514,.362*s,.024,.016],[.466,.396*s,.048,.004]],false,11);
 hotWire('Tension',[[.756,.073*s,.059],[.813,.189*s,.074],[.665,.308*s,.076],[.504,.379*s,.043]],.006);
 tube('Cable',rim,[[.51,.361*s,.025,.005],[.371,.034*s,.068,.005]]);
 tube('Fluke',rim,[[1.17,.003*s,0,.006],[1.046,.072*s,.007,.023],[.953,.119*s,.018,.002]]);
 tube('Track',casing,[[.319,.064*s,.021,.032],[.481,.071*s,.033,.031],[.823,.063*s,.022,.021],[.973,.038*s,.009,.011]])
 }
 axis('Bolt',porcelain,[[.341,.021],[.857,.022],[1.045,.04],[1.225,.002]],0,.01);
 for(let i=0;i<5;i++)ring('Spool',.396+i*.037,.083,.012,i%2?c:steel,i%2===1,0,-.116);
 moving=true;
 for(let j=0;j<4;j++){
 let a=tau*j/4;
 tube('Winch',rim,[[.372,.11*Math.cos(a),.11*Math.sin(a)-.116,.008],[.584,.11*Math.cos(a),.11*Math.sin(a)-.116,.008]])
 }
 moving=false
 }else if(type===3){
 // The Spiral. A stationary split nautilus shell surrounds a dark spindle.
 // Six independently shaped vanes share the rotor bearing and open bore.
 axis('Turbine',steel,[[.303,.092],[.354,.134],[.456,.15],[.565,.131],[.642,.096]]);
 for(let j=0;j<3;j++)ring('Bearing',.411+.074*j,.143-j*.005,.008,j===1?c:rim,j===1,0,0,.021);
 for(let s of [-1,1]){
 tube('Mantle',casing,[[.078,s*.084,-.022,.013],[.189,s*.114,.033,.033],[.357,s*.147,.062,.058],[.519,s*.165,.048,.048],[.677,s*.183,-.021,.032],[.782,s*.167,-.087,.004]],false,12);
 tube('Spur',porcelain,[[.157,s*.129,.043,.005],[.354,s*.162,.109,.024],[.523,s*.188,.078,.018],[.661,s*.204,.007,.002]]);
 hotWire('Mantle',[[.194,s*.151,.044],[.338,s*.201,.083],[.484,s*.211,.063],[.58,s*.211,.021],[.717,s*.19,-.045]],.007);
 for(let i=0;i<7;i++){
 let u=i/6,t=.238+.36*u;
 tube('Ribs',i%3?rim:porcelain,[[t,s*(.155+.035*u),.064,.009],[t-.024,s*(.177+.036*u),.006,.017],[t-.031,s*.159,-.095,.015],[t+.026,s*.087,-.162,.003]],false,6)
 }}
 axis('Spindle',core,[[.59,.094],[.68,.083],[.79,.042],[1.27,.048],[1.332,.042]]);
 for(let j=0;j<7;j++)ring('Inductor',.73+.082*j,.062,.009,j%2?rim:c,!(j%2));
 moving=true;
 ring('Rotor',.662,.123,.021,steel,false,0,0,.038);
 ring('Rotor',.689,.135,.006,c,true);
 for(let j=0;j<6;j++){
 const line=(r,w)=>Array.from({length:13},(_,i)=>{
 const t=i/12,a=tau*j/6+t*2.08-.14*Math.sin(t*Math.PI),d=.112+.053*Math.sin(t*Math.PI)+r;
 return [.612+.748*t,d*Math.sin(a),d*Math.cos(a),w*(1+.28*Math.sin(2*t*Math.PI))]});
 tube('Flute',j%2?steel:casing,line(0,.034),false,18);
 tube('Inlay',rim,line(.024,.014),false,18,6);
 tube('Helix',c,line(.036,.007),true,18,6);
 const [,x,y]=line(0,1)[12];
 axis('Port',core,[[1.31,.033],[1.34,.039],[1.369,.037]],x,y);
 ring('Lip',1.371,.027,.005,c,true,x,y)
 }
 moving=false
 }else if(type<3){
 axis('Bore',core,[[.426,.073],[.614,.082],[.91,.039],[1.024,.049]]);
 for(let s of [-1,1]){
 if(type===0){
 tube('Carbine',casing,[[.29,.062*s,.01,.024],[.436,.081*s,.028,.064],[.62,.077*s,.041,.045],[.834,.045*s,.044,.031],[1.045,.061*s,.022,.003]]);
 hotWire('Seam',[[.316,s*.115,.045],[.495,s*.138,.067],[.73,s*.094,.051],[.976,s*.068,.048]]);
 if(s===1)for(let i=0;i<6;i++)ring('Seal',.693+i*.052,.063,.01,i%2?steel:rim)
 }else if(type===1){
 tube('Sickle',0xae8b74,[[.243,.072*s,-.041,.014],[.505,.136*s,-.008,.052],[.839,.132*s,.07,.037],[1.172,.081*s,.079,.014],[1.344,.026*s,.05,.002]],false,12);
 hotWire('Vein',[[.309,.119*s,0],[.562,.19*s,.019],[.83,.17*s,.089],[1.169,.096*s,.083],[1.305,.043*s,.061]]);
 for(let i=0;i<4;i++){let t=.549+i*.093;tube('Barb',casing,[[t,.129*s,.057,.024],[t-.044,.149*s,.105,.018],[t-.14,.139*s,.167,.002]])}
 }}
 if(type===2)for(let j=0;j<8;j++){
 let a=j*tau/8,x=Math.cos(a),y=Math.sin(a);
 tube('Petal',j%2?casing:porcelain,[[.322,.064*x,.064*y,.021],[.51,.128*x,.128*y,.054],[.68,.134*x,.134*y,.045],[.868,.082*x,.082*y,.024],[.967,.102*x,.102*y,.003]],false,10);
 hotWire('Stamen',[[.338,.093*x,.093*y],[.552,.187*x,.187*y],[.743,.158*x,.158*y],[.869,.118*x,.118*y]])
 }
 ring('Brake',.978,.053,.015,rim);ring('Brake',1.017,.047,.005,c,true)
 }else if(type===4){
 for(let s of [-1,1]){
 tube('Tusk',casing,[[.278,.068*s,-.012,.045],[.58,.116*s,.014,.079],[1.13,.098*s,.037,.054],[1.741,.091*s,.045,.045],[1.994,.029*s,.076,.003]],false,15);
 hotWire('Guide',[[.35,.055*s,.041],[.61,.043*s,.063],[1.24,.043*s,.061],[1.789,.049*s,.065],[1.951,.037*s,.071]],.009);
 for(let j=0;j<10;j++){
 let t=.574+j*.126,d=.062-.003*j;
 tube('Ceramic',porcelain,[[t+.064,s*.107,.04,d*.44],[t,s*(.104+d),.061,d*.54],[t-.126,s*(.112+1.67*d),.129,.003]],false,6);
 hotWire('Insulator',[[t,s*.071,.058],[t,s*.078,-.031],[t+.03,s*.089,-.052]],.006)
 }}
 ring('Lens',.39,.077,.016,steel,false,0,.203);ring('Glass',.4,.066,.005,c,true,0,.203)
 }else if(type===5){
 // A hollow cage with two long cutouts along the upper inboard face.
 // Leave the near quadrant open for the sliding shrouds and feed mechanism.
 const rail=(a,name,ink,profile,lit=false)=>tube(name,ink,profile.map(([t,r,w])=>
 [t,r*Math.sin(a),r*Math.cos(a),w]),lit,12,8);
 for(let j=0;j<11;j++){
 let a=-.84+1.12+j*(tau-2.24)/10;
 rail(a,'Shroud',j%3?steel:casing,[[.304,.13,.018],[.484,.167,.042],[.91,.158,.042],[1.237,.153,.032],[1.361,.137,.019]]);
 if(j%2===0)rail(a,'Vent',c,[[.415,.194,.002],[.571,.21,.005],[.985,.199,.005],[1.248,.184,.002]],true)
 }
 for(let s of [-1,1]){
 let a=-.84+s*1.08;
 rail(a,'Spine',rim,[[.307,.129,.006],[.47,.19,.013],[.835,.197,.012],[1.16,.192,.009],[1.323,.154,.006]]);
 rail(a,'Shroud',core,[[.326,.114,.01],[.454,.128,.02],[1.167,.137,.019],[1.275,.142,.011]]);
 rail(a,'Live',c,[[.398,.137,.002],[.53,.146,.004],[1.115,.151,.004],[1.273,.15,.002]],true);
 for(let j=0;j<8;j++){
 const t=.467+.096*j;
 rail(a,'Rib',rim,[[t-.026,.203,.002],[t,.217,.008],[t+.024,.204,.002]])
 }
 }
 for(let j=0;j<4;j++){
 const t=1.43-.054*j;
 ring('Reinforcement',t,.162,.02,j%2?rim:casing,false,0,0,.022);
 ring('Band',t-.025,.162,.005,c,true)
 }
 ring('Breech',.353,.138,.027,rim);
 ring('Seal',.384,.131,.006,c,true);
 ring('Crown',1.246,.143,.01,rim)
 }else{
 axis('Chamber',core,[[.272,.1],[.366,.155],[.844,.149],[.963,.168],[1.04,.148]]);
 for(let j=0;j<7;j++){
 let a=tau*j/7,x=Math.sin(a),y=Math.cos(a);
 axis('Drum',casing,[[.301,.029],[.339,.081],[.553,.081],[.669,.05]],.186*x,.186*y);
 ring('Primer',.332,.052,.008,c,true,.186*x,.186*y)
 }
 for(let j=0;j<4;j++){ring('Reinforcement',1.04-.061*j,.168,.021,j%2?rim:casing,false,0,0,.022);ring('Band',1.04-.061*j-.026,.165,.005,c,true)}
 }
 }
 let meshes=[];
 for(let b of buckets.values()){
 let geo=new T.BufferGeometry();
 for(let [key,data,size] of [['position',b.pos,3],['uv',b.uv,2],['color',b.rgb,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
 geo.setIndex(b.idx);geo.computeVertexNormals();
 const normal=geo.attributes.normal,n0=new V(),n1=new V();
 for(let [i,j] of b.joins){
 n0.fromBufferAttribute(normal,i).add(n1.fromBufferAttribute(normal,j)).normalize();
 normal.setXYZ(i,n0.x,n0.y,n0.z);normal.setXYZ(j,n0.x,n0.y,n0.z)
 }
 // In a 50-player volley up to three copies of a sleeve share this batch.
 if(typeof type==='string')geo.userData.capacity=type==='dart'||type==='vanes'?320:160;
 let material=b.lit?weaponLight:weaponMetal;
 meshes.push({geo,material,moving:b.moving})
 }
 const out={layers,meshes};arsenal.set(type,out);return out
}
// Bake the shared kits before a crowded round. Avoid allocating loft
// buffers on the first frame a nearby opponent enters view.
if(seats>30)for(let type of [0,1,2,3,4,5,6,7,10,11,12,13,14,15,16])armory(type);
function offering(kind,x,y,z,turn,spin,tilt=0){
 const m=new T.Matrix4().makeRotationY(turn).multiply(new T.Matrix4().makeRotationX(Math.PI*.5+tilt)).setPosition(x,y,z);
 for(let a of armory(kind).meshes){
 stash.push({geo:a.geo,material:a.material,color:0xffffff,m:a.moving?m.clone().multiply(new T.Matrix4().makeRotationZ(spin)):m})
 }
 return m
}
// The glassy bevels pick up nearby light only on the dive. Sample the
// existing face index instead of scanning the tower or adding point lights.
function skyGlint(s,y,turn,m){
 const eye=camera.position;
 const bearing=Math.atan2(eye.z-s.z,eye.x-s.x);
 const shine=Math.pow(Math.abs(Math.cos(2*turn+bearing+.19*y)),8);
 if(shine<.08)return;
 let best=20*20,ink=null;
 const inspect=(x,h,z,shape)=>{
  const d=(s.x-x)**2+(y+2-h)**2+(s.z-z)**2;
  if(d<best&&shapeInks[shape]){best=d;ink=shapeInks[shape]}
 };
 const i=Math.floor(s.x/8),j=Math.floor(s.z/8),h=Math.floor((y+2)/8);
 for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++)for(let l=h-2;l<=h+2;l++){
  const c=world.gates.get([8*a+4,8*l,8*b+4].join(','))?.links[0].cell;
  if(c)inspect(c[0]*8,c[2]*8+4,c[1]*8,c[5])
 }
 for(const v of shown)inspect(v.x,v.y+4,v.z,v.shape);
 const lava=1/(1+Math.max(0,y-Sim.lavaY)*.042);
 const tint=new T.Color(0xff782e).multiplyScalar(lava);
 if(ink)tint.add(ink.clone().multiplyScalar(1-Math.sqrt(best)/20));
 const energy=Math.min(1,tint.r+tint.g+tint.b);
 if(energy<.11)return;
 const at=new V(.14,0,-1.23-.43*Math.sin(turn)).applyMatrix4(m);
 glint(at.toArray(),tint.lerp(new T.Color(1,1,1),.18).getHex(),(.27+shine*1.14)*energy)
}
// Six hooked legs tuck against the spine on the dive and again at
// rest. All articulation is tip-relative, including on a moving corpse.
function skyspear(s,y,tilt){
 const natural=s.owner===undefined;
 let pos=new V(s.x,y,s.z),age=0;
 if(s.victim!=null){
  const death=lastDeath?.live?.impaled===s.serial&&!lastDeath.lava?lastDeath:null;
  const body=death?death.body:fallen.find(d=>d.impaled===s.serial);
  if(body){
   pos.copy(body.j[0]).lerp(body.j[1],.68);
   pos.y-=.14;
   age=death?Math.max(0,Sim.reverseSeconds-world.players[s.victim].dead):body.age
  }else age=-s.wait
 }
 const turn=s.parried?Math.atan2(s.parried.x,s.parried.z):(s.x+s.z)*.32+y*.13;
 if(s.parried)tilt=s.wait*5;
 const m=offering(natural?13:14+s.team,pos.x,pos.y,pos.z,turn,0,tilt);
 if(!s.parried&&(natural?s.wait>0:!s.stuck)&&camera.position.distanceToSquared(pos)<90*90)skyGlint(s,y,turn,m);
 if(camera.position.distanceToSquared(pos)>42*42)return;
 const flex=skyspearMotion(age),first=stash.length;
 const socket=(x,z,h)=>new V(x,z,-h).applyMatrix4(m).toArray();
 for(let i=0;i<3;i++)for(let side of [-1,1]){
  const phase=s.serial*1.72+i*2.35+side*1.11;
  const beat=age*22+phase+Math.sin(age*5.2+phase);
  // Fan each pair into its own plane. Fixed segment lengths keep the
  // shin rigid as the foot rakes down and the hook curls back in.
  const u=i-1,fan=u*.91+.19*flex*Math.cos(beat*.66);
  const dx=side*Math.cos(fan),dz=Math.sin(fan);
  let r=.113,h=1.615+i*.255;
  const root=socket(dx*r,dz*r,h);
  const segment=(length,angle)=>{
   r+=Math.sin(angle)*length;h+=Math.cos(angle)*length;
   return socket(dx*r,dz*r,h)
  };
  const knee=segment(.61,.052+flex*(1.36+.44*Math.sin(beat)));
  const ankle=segment(.68,-.076+flex*(2.43+.64*Math.cos(beat-.55)));
  const toe=segment(.21,-.062+flex*(3.28+.57*Math.sin(beat+.35)));
  const hook=segment(.116,-.10+flex*4.55);
  orb(...root,.081,.087,.085,night);
  rod(root,knee,.057,night);rod(root,knee,.075,0x645044,mat,spike);
  orb(...knee,.071,.068,.068,iron);
  rod(knee,ankle,.042,night);rod(knee,ankle,.058,iron,mat,spike);
  rod(ankle,toe,.033,night);rod(toe,hook,.041,iron,mat,spike)
 }
 dress(first)
}
// Silhouettes remain distinct even without color. These parts are baked once
// when the weapon is equipped, in viewmodel space like the barrel.
// One premultiplied-looking corona per gun, generated once in weapon space.
// Keep the bright centre small, especially through the sights.
function flashTexture(type,c){
 const sheet=document.createElement('canvas');sheet.width=sheet.height=256;
 const g=sheet.getContext('2d'),tint='#'+c.toString(16).padStart(6,'0');
 g.translate(128,128);
 const halo=g.createRadialGradient(0,0,0,0,0,128);
 for(const [t,col] of [[0,'#ffffff'],[.076,'#fff9eaff'],[.19,tint+'e8'],[.39,tint+'66'],[.69,tint+'17'],[1,tint+'00']])halo.addColorStop(t,col);
 g.fillStyle=halo;g.fillRect(-128,-128,256,256);
 g.globalCompositeOperation='lighter';
 const count=[8,6,7,6,10,7,7,4][type];
 for(let i=0;i<count;i++){
 g.save();g.rotate(i*2*Math.PI/count+.17);
 let l=type===2?76:i%2?54:113,w=type===2?22:type===1?4:9;
 g.beginPath();g.moveTo(0,0);
 if(type===2){g.bezierCurveTo(20,-w,55,-w,l,0);g.bezierCurveTo(55,w,20,w,0,0)}
 else{g.lineTo(22,-w);g.lineTo(l,0);g.lineTo(22,w)}
 g.closePath();g.fillStyle=type===2?tint+'69':tint;g.shadowColor=tint;g.shadowBlur=type===2?5:10;g.fill();
 if(type===2){g.strokeStyle='#bbfff3';g.lineWidth=1.6;g.stroke()}
 g.lineWidth=type===2?2:1.6;g.strokeStyle='#fffee6';g.beginPath();g.moveTo(0,0);g.lineTo(l*.83,0);g.stroke();
 g.restore()
 }
 const texture=new T.CanvasTexture(sheet);texture.colorSpace=T.SRGBColorSpace;
 return texture
}
function muzzleProfile(type,c){
 const ray=(a,r,len,d,color,m=plume)=>{
 const u=Math.cos(a)*r,v=Math.sin(a)*r;
 rod([0,0,-.08],[u,v,-len],d,color,m,spike)
 };
 const core=0xfff9e1;
 orb(0,0,-.135,.119,.119,.32,core,flat);
 if(type===0){
 // Vesper: lance of white fire with four swept compression spikes.
 for(let k=0;k<8;k++){
 const a=k*Math.PI/4+.14;
 ray(a,k%2?.103:.221,k%2?.31:.48,k%2?.06:.087,c);
 if(!(k%2))ray(a,.142,.34,.033,core,flat)
 }
 ray(0,0,.91,.142,c);ray(0,0,.84,.075,core,flat)
 }else if(type===1){
 // Thorn: narrow scarlet needles, with a bright triangular collar.
 for(let k=0;k<3;k++){
 const a=k*2.094;
 ray(a,.29,.45,.048,c);ray(a+.12,.155,.56,.035,0xffd0bc);
 ray(a-.17,.225,.32,.052,c,plume)
 }
 ray(0,0,1.05,.092,c);ray(0,0,.73,.058,core,flat)
 }else if(type===2){
 // Bloom: tapered, overlapping leaves around a pale nucleus.
 for(let k=0;k<7;k++){
 let a=k*2*Math.PI/7,x=Math.cos(a),y=Math.sin(a);
 let root=[x*.034,y*.034,-.075],tip=[x*.21,y*.21,-.37];
 rod(root,tip,.097,c,plume);
 rod(root,[x*.183,y*.183,-.31],.058,c,flat,spike);
 rod(root,[x*.153,y*.153,-.26],.028,0xdffff8,flat,spike)
 }
 orb(0,0,-.07,.26,.26,.34,c,plume)
 }else if(type===3){
 for(let k=0;k<6;k++)ray(k*Math.PI/3,.09,.26+k*.029,.032,c);
 ray(0,0,.55,.09,c)
 }else if(type===4){
 for(let k=0;k<6;k++)ray(k*Math.PI/3,.27,.68,.069,c,plume);
 ray(0,0,1.13,.185,core)
 }else if(type===7){
 ray(0,0,.39,.064,c)
 }else{
 for(let k=0;k<9;k++)ray(k*.698,.228,.38+k*.028,.128,c,plume);
 ray(0,0,.58,.164,c)
 }
}
// Feed four sections out of the receiver. The same clock drives nearby
// world models, first-person parts and the four clicks in the sound mix.
const stack=['dart','sleeve','sleeve','sleeve','motor'];
const ease=x=>{x=Sim.clamp(x,0,1);return x*x*(3-2*x)};
const spinPart=(a,x,y,z,t)=>new T.Matrix4().makeRotationZ(a).scale(new V(x,y,z)).setPosition(0,0,-t);
function assembly(p,ticks,put){
 const {head,section,locks}=Sim.missile;
 const open=Math.max(ease(ticks/32),ease((p.cd-2.06)/.28)),energy=Sim.rocketPower(ticks);
 const feed=.412,scale=.248,stroke=scale*section;
 for(const s of [-1,1]){
 const phi=-.84+s*(.364+.997*open);
 put('mantle',spinPart(-phi,1,1,1,0),.82+.23*open)
 }
 const ready=p.mag>=6&&p.cd<1.46;
 if(!ticks&&!ready)return;
 let index=0;
 while(index<locks.length&&ticks>=locks[index])index++;
 const active=index===locks.length;
 const step=active?0:locks[index]-ticks;
 const grip=active?0:ease((47-step)/15),slide=active?0:ease((39-step)/28);
 const turn=active?0:ease((21-step)/21);
 const lastLock=locks[locks.length-1],charge=ease((ticks-lastLock)/315);
 const cycle=(ticks-lastLock)*(.005+.0045*charge);
 const wave=cycle-Math.floor(cycle);
 const angle=.29+1.57*(index+turn)+.37*open+charge*cycle*1.57;
 const rack=ready&&!ticks?ease((1.46-p.cd)/.21):1;
 const tip=feed+head*scale*rack+stroke*locks.length*ease((ticks-4)/39);
 let driver=feed+.045;
 // A sleeve rises with the feed. Its rim spins into the previous lock.
 for(let i=0;i<=Math.min(locks.length,index+1);i++){
 const incoming=i>index,f=incoming?grip:rack;
 if(f<.001)continue;
 const joint=i?tip-(head+(i-1)*section)*scale:tip;
 const pos=incoming?feed+stroke*f+(joint-feed-stroke)*slide:joint;
 if(incoming)driver+=(pos-.045-driver)*grip*ease(step/10);
 const pulse=Math.exp(-100*(wave-(.88-i*.185))**2)*charge;
 const elapsed=i?(ticks-locks[i-1])/8:Infinity;
 const lockFlash=Math.exp(-elapsed*elapsed);
 const heat=(incoming?.12:.29)+energy*1.48+lockFlash*2.7+pulse*3.1;
 put(stack[i],spinPart(angle+i*.39+(incoming?2.45*(1-turn):0),.431,.431,scale*f,pos),heat)
 }
 // After the last lock, a travelling induction collar sweeps the entire core.
 const scan=.5-.5*Math.cos(cycle*6.283);
 const collar=active?driver+.79*scan:driver;
 put('driver',spinPart(-ticks*.059-energy*energy*31,1,1,1,collar),.29+1.18*open+energy);
 return collar
}
// Transparent hot filaments on a cylinder in the gap between the
// ammunition and the shrouds. Solid ribs and the collet occlude them.
const fluxShell=new T.CylinderGeometry(.098,.098,.94,32,1,true);
const induction=new T.ShaderMaterial({
 uniforms:{phase:{value:0},energy:{value:0},driver:{value:0}},
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 vertexShader:`varying vec2 arc;
 void main(){
  arc=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying vec2 arc;
 uniform float phase,energy,driver;
 void main(){
  float x=arc.y,t=phase;
  float edge=smoothstep(0.,.09,x)*(1.-smoothstep(.88,1.,x));
  float pulse=fract(.73*t-x);
  float surge=exp(-19.*abs(pulse-.5));
  float contact=exp(-42.*abs(x-driver));
  float a=arc.x*18.84956+x*14.-t*4.;
  float twist=sin(a+.23*sin(37.*x-t*12.)+.066*sin(x*151.+t*24.));
  float fine=exp(-19.*abs(twist)),halo=exp(-3.2*abs(twist));
  vec3 heat=vec3(1.,.165,.019)*(.22*halo+.64*contact+.17*surge);
  heat+=vec3(1.,.62,.24)*fine*(.23+contact+surge*2.);
  gl_FragColor=vec4(heat*edge*energy,1.);
 }`
});
let breech=null,feedTicks=0;
function mountBreech(){
 const parts=new Map();
 for(let name of new Set(['mantle','driver',...stack])){
 const pieces=armory(name).meshes.map(a=>{
 const m=new T.InstancedMesh(a.geo,a.material,3);
 m.frustumCulled=false;m.count=0;m.setColorAt(0,tmp.set(0xffffff));
 m.instanceMatrix.setUsage(T.DynamicDrawUsage);gun.add(m);
 return m
 });
 parts.set(name,pieces)
 }
 const lamp=light(gun,0xff6821,0,0,0,-.55,.47);
 const arcs=new T.Mesh(fluxShell,induction);
 arcs.rotation.x=-Math.PI/2;arcs.position.z=-.883;gun.add(arcs);
 return (p,ticks)=>{
 for(let pieces of parts.values())for(let m of pieces)m.count=0;
 const t=assembly(p,ticks,(name,matrix,heat)=>{
 for(let m of parts.get(name)){
 m.setMatrixAt(m.count,matrix);
 m.setColorAt(m.count++,tmp.setScalar(m.material===weaponLight?heat:1))
 }});
 for(let pieces of parts.values())for(let m of pieces)if(m.count){
 m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
 }
 arcs.visible=ticks>0;
 induction.uniforms.phase.value=ticks*Sim.dt;
 induction.uniforms.driver.value=((t||.4)-.413)/.94;
 induction.uniforms.energy.value=ease((ticks-37)/79)*(.22+1.63*Sim.rocketPower(ticks));
 lamp.position.set(-.073,.099,-(t||.4));
 lamp.intensity=ticks?.025+.086*Sim.rocketPower(ticks):0
 }
}
function weapon(form,role){
 gun.traverse(m=>{if(m.isInstancedMesh)m.dispose()});
 gun.clear();let c=glowColors[role];
 rotor=group(gun);feedTicks=0;breech=role===5?mountBreech():null;
 for(let a of armory(role).meshes)(a.moving?rotor:gun).add(new T.Mesh(a.geo,a.material));
 let handsAt=stash.length,skin=[0x343338,0xd5c8ae,0xa5aaa0][form];
 rod([-.47,-.39,.09],[-.145,-.097,-.52],.15,skin);
 orb(-.107,-.07,-.52,.17,.13,.17,black);
 for(let i=0;i<4;i++){
 const z=-.45-i*.04;
 if(role===5){
 const x=-.203-.007*Math.sin(i*.97);
 rod([-.138,-.095,z],[x,-.06,z],.043,skin);
 orb(x,-.06,z,.044,.049,.043,skin);
 rod([x,-.06,z],[x-.006,-.007,z],.042,skin);
 orb(x-.006,-.007,z,.043,.045,.042,skin);
 rod([x-.006,-.007,z],[x+.017,.023,z],.038,skin)
 }else rod([-.14,-.095,z],[-.147,.025,z],.036,skin)
 }
 rod([.04,-.23,-.025],[.04,-.03,-.085],.126,skin);
 dress(handsAt);bake(gun);
 muzzle=group(gun);muzzle.position.set(0,.01,role===7?-1.23:role===5?-1.43:role===4?-1.94:role===3?-1.36:role===1?-1.34:-1.02);
 muzzleProfile(role,c);
 bake(muzzle);
 if(!flare)flare=new T.Sprite(new T.SpriteMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}));
 if(flare.material.map)flare.material.map.dispose();
 flare.material.map=flashTexture(role,c);flare.material.needsUpdate=true;
 flare.position.z=.035;flare.scale.setScalar([.76,.81,.82,.55,1.06,.94,.76,.49][role]);flare.renderOrder=5;
 muzzle.add(flare);
 flash.color.setHex(c);muzzle.visible=false
}
// Small additive haloes soften the light strips in the smoke.
const haze=document.createElement('canvas');haze.width=haze.height=96;
let ctx=haze.getContext('2d'),gradient=ctx.createRadialGradient(48,48,0,48,48,48);
gradient.addColorStop(0,'#fff');gradient.addColorStop(.12,'#ffc67f99');gradient.addColorStop(.45,'#ff76041a');gradient.addColorStop(1,'#ff500000');
ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
let halo=new T.BufferGeometry(),dots=[];
for(let i of [-1,1])for(let j of [-1,1])for(let a of [-30,-14,0,14,30]){
 dots.push(i*42,4.7,a,i*42,-.3,a,a,5,j*42,a,0,j*42)
}
halo.setAttribute('position',new T.Float32BufferAttribute(dots,3));
let glowTex=new T.CanvasTexture(haze);
scene.add(new T.Points(halo,new T.PointsMaterial({map:glowTex,size:6,transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false})));
// A tiled lattice stores adjacent Z slices in R and G. Trilinear noise
// needs one filtered sample, with no external textures or 3D sampler.
function flameLattice(){
 const n=128,pixels=new Uint8Array(n*n*4);
 let hash=327;
 for(let i=0;i<pixels.length;i+=4){
 hash=(Math.imul(1664525,hash)+1013904223)>>>0;
 pixels[i]=hash>>>24
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)
 pixels[(y*n+x)*4+1]=pixels[(((y+17)%n)*n+(x+37)%n)*4];
 const map=new T.DataTexture(pixels,n,n);
 map.magFilter=map.minFilter=T.LinearFilter;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;
 return map
}
const furnace=flameLattice();
const fireCode=`
 uniform sampler2D lattice;
 float soot(vec3 p){
  vec3 i=floor(p),u=fract(p);u*=u*(3.-2.*u);
  vec2 texel=i.xy+u.xy+vec2(37.,17.)*i.z;
  vec2 pair=texture2D(lattice,(texel+.5)/128.).rg;
  return mix(pair.x,pair.y,u.z);
 }`;
// The box bounds the ray integral. Only its interior emits light.
const flameVolume=new T.ShaderMaterial({
 uniforms:{lattice:{value:furnace},time:clockHeat,detail:detailRange},
 transparent:true,premultipliedAlpha:true,depthWrite:false,
 vertexShader:`
 varying vec3 entry,eye;
 varying float salt;
 void main(){
  vec3 center=(modelMatrix*instanceMatrix[3]).xyz;
  entry=position*vec3(1.7,2.1,1.7);
  mat3 basis=mat3(instanceMatrix);
  vec3 size2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  eye=((cameraPosition-center)*basis)/max(size2,vec3(.00001));
  salt=dot(center.xz,vec2(3.21,6.37));
  gl_Position=projectionMatrix*viewMatrix*vec4(center+basis*entry,1.);
 }`,
 fragmentShader:fireCode+`
 uniform float time,detail;
 varying vec3 entry,eye;
 varying float salt;
 void main(){
  vec3 ray=normalize(entry-eye);
  vec3 bounds=(mix(vec3(-.85,-1.05,-.85),vec3(.85,1.05,.85),step(vec3(0.),ray))-entry)/(ray+1.e-6);
  float path=clamp(min(bounds.x,min(bounds.y,bounds.z)),0.,3.2);
  float d=length(eye)/detail;
  if(d>110.)discard;
  float count=d<13.?14.:d<32.?9.:5.;
  float stride=path/count;
  vec3 p=entry+vec3(0.,1.02,0.)+ray*stride*.5;
  float t=time+salt;
  float heat=0.,light=0.;
  for(int j=0;j<14;j++){
   if(float(j)>=count)break;
   float h=max(0.,p.y);
   vec3 drift=vec3(p.x*3.1+salt,h*1.95-t*2.9,p.z*3.1);
   float roll=soot(drift);
   vec2 gust=vec2(roll,soot(drift.zxy+13.6))-.5;
   vec2 offset=p.xz+.085*h*vec2(sin(t*3.-h*4.),cos(t*3.7-h*2.))+gust*(.14+.44*h);
   float r=length(offset);
   float curl=soot(drift*2.4+vec3(gust.x*2.,t*1.7,gust.y*2.));
   float grain=d<19.?soot(drift*6.2+curl*3.4):.5;
   float plume=.396-r-h*.297+(.19*roll+.32*curl+.16*grain-.35)*(.61+.87*h);
   float body=smoothstep(-.036,.084,plume)*smoothstep(-.025,.046,p.y)*(1.-smoothstep(1.46,2.,h));
   heat+=body*(.48+max(0.,plume)*3.1)*stride;
   light+=exp(-r*4.4-h*1.8)*stride;
   p+=ray*stride;
  }
  float opacity=1.-exp(-heat*3.4);
  vec3 fire=vec3(1.-exp(-heat*9.),.72*smoothstep(.03,.93,heat)+.31*opacity,smoothstep(.17,1.31,heat)*.93);
  fire+=vec3(.85,.265,.042)*light;
  gl_FragColor=vec4(fire,opacity)*(1.-smoothstep(50.,110.,d))*smoothstep(.55,1.15,length(eye));
 }`
});
const fireRoot=group(scene),hearths=[];
const censer=new T.LatheGeometry([[.095,-.42],[.25,-.32],[.34,-.31],[.356,-.27],[.31,-.267],[.48,-.14],[.53,-.115],[.53,-.092],[.485,-.069],[.548,-.035],[.548,.012],[.451,.012],[.37,-.12]].map(p=>new T.Vector2(...p)),32);
function brazier(parent,x,y,z,size){
 hearths.push({x,y,z,size,raised:parent===fireRoot});
 part(x,y,z,size,size,size,0xaa7957,paving,censer);
 part(x,y-.086*size,z,1.034*size,.024*size,1.034*size,0xc67332,flat,cyl);
 part(x,y-.017*size,z,.86*size,.048*size,.86*size,hot,flat,cyl);
 for(let i=0;i<8;i++){
 const a=Math.PI*i/4,dx=size*Math.cos(a),dz=size*Math.sin(a);
 const knot=[x+.52*dx,y-.066*size,z+.52*dz];
 rod([x+.11*dx,y-.386*size,z+.11*dz],knot,.064*size,oldGold);
 orb(...knot,.093*size,.15*size,.093*size,gold);
 rod(knot,[x+.57*dx,y+.19*size,z+.57*dz],.092*size,gold,mat,spike)
 }
 part(x,y+1.02*size,z,size,size,size,0xffffff,flameVolume);
}
for(let s of [-1,1])for(let x of [-4.85,4.85]){
 part(x,.38,s*43.17,.49,.76,.49,0x776b59,paving,cyl);
 brazier(scene,x,1,s*43.17,1)
}
bake(scene,true);
// Bracket-mounted bowls face into each spawn room, above the ammunition
// and off the approach to the central sliding door.
for(let s of [-1,1])for(let x of [-4.85,4.85]){
 rod([x,1.22,s*46.1],[x,1.87,s*46.64],.19,brassDark);
 brazier(fireRoot,x,1.96,s*46.64,.78)
}
bake(fireRoot);
let lamps=[-4.85,4.85].map(x=>light(scene,0xff7929,10,x,1.45,43.8,7));
// Keep the short, hot eddies tied to their bowls, including the moving bases.
const pixelHeight={value:canvas.height},deckHeight={value:world.baseY};
const cinderPos=[],cinderAttr=[];
function cinder(x,y,z,scale,raised){
 cinderPos.push(x,y,z);cinderAttr.push(rand(),rand(),scale,raised?1:0)
}
for(const b of hearths)for(let j=0;j<36;j++)cinder(b.x,b.y,b.z,b.size,b.raised);
const embers=new T.BufferGeometry();
embers.setAttribute('position',new T.Float32BufferAttribute(cinderPos,3));
embers.setAttribute('drift',new T.Float32BufferAttribute(cinderAttr,4));
const ash=new T.Points(embers,new T.ShaderMaterial({
 uniforms:{time:clockHeat,base:deckHeight,screenH:pixelHeight},
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 vertexShader:`
 uniform float time,base,screenH;
 attribute vec4 drift;
 varying vec3 energy;
 varying vec2 slope;
 void main(){
  float a=drift.x,b=drift.y,s=drift.z;
  vec3 p=position;
  float cycle=fract(a+time*(.38+.64*b)),size=(.07+.083*b)*s;
  p.y+=drift.w*base+(.32+cycle*(1.15+1.95*b))*s;
  p.xz+=s*(.12+cycle*.51)*vec2(sin(41.*a+cycle*5.),cos(94.*b+cycle*7.));
  float spin=sin(21.*a+time*2.7)*.49;
  slope=vec2(cos(spin),sin(spin));
  vec4 v=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*v;
  float d=max(.05,-v.z);
  float diam=screenH*projectionMatrix[1].y*.5*size/d;
  gl_PointSize=clamp(diam,2.4,48.);
  float fade=smoothstep(.0,.13,cycle)*(1.-smoothstep(.41,1.,cycle));
  fade*=smoothstep(.3,1.9,d)*(1.-smoothstep(38.,95.,d))*min(1.,diam*.42);
  float twinkle=.74+.26*sin(a*61.+time*(6.+5.*b));
  energy=mix(vec3(1.84,.85,.18),vec3(.94,.11,.015),cycle)*fade*twinkle*1.45;
 }`,
 fragmentShader:`
 varying vec3 energy;
 varying vec2 slope;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  vec2 q=mat2(slope.x,-slope.y,slope.y,slope.x)*p;
  float d=length(q*vec2(2.2,1.));
  float hot=exp(-19.*d*d);
  float halo=exp(-4.6*length(p))*(1.-smoothstep(.62,1.,length(p)));
  gl_FragColor=vec4(energy*(hot+halo*.73),1.);
 }`
}));
ash.frustumCulled=false;scene.add(ash);
const ceremony=ArenaEmbers(T,scene,world);
const crushDrips=[];
let effects=[],kick=0,hit=0,hitRoll=0,hitPitch=0,ads=0,zoom=0,fall=0,lastVy=0,model='',sway=0,bank=0;
const aura=new T.MeshBasicMaterial({transparent:true,opacity:.26,blending:T.AdditiveBlending,depthWrite:false,fog:false});
const railLamp=light(scene,glowColors[4],0,0,0,0,11);
const spall=railDebris(T,Sim,world,scene,railWalls,rand);
let beams=[];
// Fixed endpoints in world space. A short hot core leaves four strands of
// ionised gas. Taper near the muzzle so the shooter can see through the wake.
const ionTime=3.15;
const ionSheet=new T.PlaneGeometry(1,1,192,1);
const ions=new T.ShaderMaterial({
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
 vertexShader:`
 varying vec4 flow;
 void main(){
  float age=instanceColor.r, strand=instanceColor.g;
  vec3 start=instanceMatrix[3].xyz, line=instanceMatrix[2].xyz;
  vec3 axis=normalize(line),east=instanceMatrix[0].xyz,north=instanceMatrix[1].xyz;
  float t=uv.x, side=uv.y*2.-1.,dist=t*length(line);
  float q=t*min(96.,length(line)*1.54);
  float spread=smoothstep(0.,.39,age),twist=q+strand*1.570796+age*4.5;
  float wake=sin(q*.54+age*7.+strand)+.43*sin(q*1.38+strand*5.-age*2.);
  float weight=smoothstep(0.,2.8,dist);
  float r=(.034+.079*strand+.55*age)*(.78+.18*wake)*weight;
  twist+=wake*spread*1.19;
  vec3 p=start+t*line;
  p+=r*(east*cos(twist)+north*sin(twist));
  p.y+=age*age*(.93+.26*wake)*weight;
  vec3 toward=cameraPosition-p;
  vec3 across=cross(axis,toward);
  if(dot(across,across)<.00001)across=east;
  float w=(.077+.22*age+.04*strand)*(.87+.16*wake);
  p+=normalize(across)*side*w;
  float thinning=.72+.27*sin(q*.89+strand+6.*age);
  flow=vec4(side,age,thinning*(.45+.55*weight)*smoothstep(.75,3.8,length(toward)),strand);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 varying vec4 flow;
 void main(){
  float x=abs(flow.x),age=flow.y;
  float haze=exp(-4.4*x*x),core=exp(-x*(23.-14.*age));
  float life=(1.-smoothstep(.12,1.,age))*(1.-age*.44);
  vec3 hue=mix(vec3(.64,1.,.18),vec3(.11,.87,.70),min(1.,age+.097*flow.w));
  vec3 ink=hue*(haze*.24+core*.97);
  gl_FragColor=vec4(ink,flow.z*life*(.9-.077*flow.w));
 }`
});
ions.forceSinglePass=true;
function ionWake(a,b){
 const direction=new V(...b).sub(new V(...a));
 if(direction.lengthSq()<.001)return;
 const v=direction.clone().normalize(),right=new V(v.z,0,-v.x);
 if(right.lengthSq()<.001)right.set(1,0,0);
 right.normalize();
 const basis=new T.Matrix4().makeBasis(right,new V().crossVectors(right,v),direction).setPosition(...a);
 beams.push({a,b,age:0,basis});
 if(beams.length>50)beams.shift()
}

function collector(q,mine=false){
 let v=Sim.aim(q.yaw,q.pitch),side=mine?.095*(1-ads):.2,drop=mine?.28:.21;
 return [q.x+v.x*2.08+side*Math.cos(q.yaw)+drop*Math.sin(q.pitch)*Math.sin(q.yaw),
 q.y+(q.crouch?.94:1.58)+v.y*2.08-drop*Math.cos(q.pitch),
 q.z+v.z*2.08+side*Math.sin(q.yaw)-drop*Math.sin(q.pitch)*Math.cos(q.yaw)]
}
function drawRails(p,dt){
 let closest=Infinity,budget=2100;railLamp.intensity=0;railLamp.color.setHex(glowColors[4]);
 for(const q of world.players)if(q.heavy>0&&!q.dead&&q.id!==world.control){
 const f=q.heavy/Sim.warhead.ticks,mine=q.id===p.id,b=collector(q,mine),d=dist3(p,q);
 if(d>85)continue;
 const heat=.78+.22*Math.sin(q.heavy*(.09+.017*f));
 const size=(mine?.11:.32)*(1+1.6*f);
 glint(b,0xff4616,size*(4+heat));
 if(d<closest){
 railLamp.position.set(...b);railLamp.color.setHex(0xff5115);
 railLamp.intensity=heat*(3+28*f);closest=d
 }
 // Embers wind in around the barrel. Keep the centre clear for aiming.
 const v=Sim.aim(q.yaw,q.pitch),count=mine?34:d<29?25:10;
 for(let j=0;j<count;j++){
 let t=(q.heavy*.008+j*.618)%1;
 const spin=u=>{
 const a=6.28*(j*.137+u*(.65+f)+q.heavy*.002);
 const r=(.04+.56*(1-u))*(mine?.74:1.55);
 const x=Math.cos(a)*r,y=Math.sin(a)*r,z=(1-u)*.74;
 return [b[0]+x*Math.cos(q.yaw)+v.x*z,b[1]+y+v.y*z,b[2]+x*Math.sin(q.yaw)+v.z*z]
 };
 fleck(spin(t),spin(t+.029),.009+.01*f,j%3?hot:ivory,.74*f+.18)
 }
 }
 for(let q of world.players)if(q.rail&&!q.dead&&q.id!==world.control){
 let f=q.rail/Sim.railTicks,mine=q.id===p.id,b=collector(q,mine),d=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);
 let r=(mine?.09:.18)+f*(mine?.13:.49),col=glowColors[4];
 orb(...b,r,r,r,0xfaffdf,flat);
 glint(b,col,r*7.4);
 if(d<closest){railLamp.position.set(...b);railLamp.intensity=4+f*f*44;closest=d}
 // Paths start on a sphere two cells away. Each speck accelerates into the bore.
 let count=mine?218:Math.min(budget,d>60?16:d>25?44:105);
 if(!mine)budget-=count;
 for(let j=0;j<count*(.32+.68*f);j++){
 let a=j*2.39996+q.id,phase=(j*.414214+q.rail/154+f*f*1.6)%1;
 let y=((j*37)%101)/50-1,h=Math.sqrt(1-y*y);
 function path(u){
 let dist=Sim.railRadius*(1-u*u),theta=a+u*.93;
 return [b[0]+dist*h*Math.cos(theta),b[1]+dist*y,b[2]+dist*h*Math.sin(theta)]
 }
 let tail=path(phase),head=path(Math.min(1,phase+.009+.016*f)),sz=.015+.013*f;
 fleck(tail,head,sz,j%4?col:0xffffff,.64+f*.42);
 }
 }
 for(const beam of beams){
 const {a,b,basis,age}=beam,hot=Math.max(0,1-age/.65);
 if(hot>0){
 rod(a,b,.07*hot,0xffffff,flat);
 rod(a,b,.18*hot,glowColors[4],aura);
 rod(a,b,.37*hot*hot,0x82ff18,plume);
 if(hot>.6){railLamp.color.setHex(glowColors[4]);railLamp.position.set(...a);railLamp.intensity=112*hot}
 }
 for(let i=0;i<4;i++)stash.push({geo:ionSheet,material:ions,color:new T.Color(age/ionTime,i,0),m:basis});
 beam.age+=dt
 }
 if(beams.length)beams=beams.filter(b=>b.age<ionTime)
}
// Paired exhaust ribbons, kept in world space so the wake bends with steering.
// Shots remain hitscan. These traces animate only the light left behind.
// At 240 rpm a trace fades before the next shot. At 900 rpm they overlap.
let stream=[],sparks=[];
function drawStream(dt){
 for(let f of stream){
 let t=f.age/f.duration,u=Math.min(1,t*1.18+.107);
 const point=a=>f.from.map((x,i)=>x+a*(f.to[i]-x));
 // A flash from one actual round, with a visible gap to the next. A
 // perspective correction separates the dashes as they converge near the reticle.
 const trail=f.mine?.192:Math.min(.235,4.6/f.length);
 const distance=t=>f.mine?t/(1+Math.min(11,f.length/1.42)*(1-t)):t;
 const end=distance(u),tip=point(end),tail=point(distance(Math.max(0,u-trail)));
 const width=(f.mine?.009:.022)+Math.min(.04,f.length*end*.0032);
 if(u<1||(!f.flashed&&f.solid)){
 rod(tail,tip,width*3.1,0x9d3eff,plume);
 rod(tail,tip,width*1.74,0xb269ff,flat);
 rod(tail,tip,width*.82,0xfff3ff,aura);
 orb(...tip,width*1.5,width*1.5,width*1.5,0xfff3ff,flat)
 }
 if(!f.flashed&&u>=1&&f.solid){
 f.flashed=true;
 const o=point(1-Math.min(.12,.18/f.length));
 pulseAt(o,0xffba57,.45,.106);
 impactLight.position.set(...o);impactLight.color.setHex(0xff9f40);impactLight.intensity=8;
 const count=9+Math.round(13*f.power);
 for(let j=0;j<count;j++){
 let a=rand()*6.283,b=rand()*2-1,k=Math.sqrt(1-b*b),v=7+rand()*16;
 let dir=[k*Math.cos(a),b+.37,k*Math.sin(a)].map((x,i)=>x+(f.from[i]-f.to[i])*.75/f.length);
 sparks.push({o:o.slice(),v:dir.map(x=>v*x),age:0,ttl:.16+rand()*.36})
 }
 }
 f.age+=dt
 }
 stream=stream.filter(f=>f.age<f.duration).slice(-48);
 if(sparks.length>210)sparks.splice(0,sparks.length-210);
 for(let s of sparks){
 let t=s.age/s.ttl;
 s.v[1]-=23*dt;
 let speed=Math.hypot(...s.v)||1;
 let dir={x:s.v[0]/speed,y:s.v[1]/speed,z:s.v[2]/speed};
 let d=world.blockRay({x:s.o[0],y:s.o[1],z:s.o[2]},dir,speed*dt);
 let end=s.o.map((v,i)=>v+d*s.v[i]/speed);
 if(d<speed*dt){
 s.v=s.v.map((v,k)=>k===1?Math.abs(v)*.52:-v*.48);
 s.age+=.065
 }
 fleck(end.map((v,i)=>v-s.v[i]*.043),end,.036*(1-t*.63),t<.17?ivory:t<.47?0xffb948:0xff6111,1.12*(1-t*t));
 s.o=end;s.age+=dt
 }
 sparks=sparks.filter(s=>s.age<s.ttl)
}
const clouds=[],billboard=new T.PlaneGeometry(1,1);
// Camera-facing impact light, occluded by the scene. The hot centre is
// white and the falloff follows the weapon colour. One batch for all hits.
const gleam=new T.ShaderMaterial({
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 vertexShader:`varying vec2 v;varying vec3 tint;
 void main(){
  vec4 view=modelViewMatrix*instanceMatrix[3];
  view.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
  gl_Position=projectionMatrix*view;
  v=uv*2.-1.;tint=instanceColor;
 }`,
 fragmentShader:`varying vec2 v;varying vec3 tint;
 void main(){
  vec2 p=abs(v);float r=length(v);
  float core=exp(-19.*r);
  float halo=exp(-5.3*r)*(1.-smoothstep(.59,1.,r));
  float rays=exp(-4.3*r)*(exp(-90.*p.y)+.65*exp(-115.*p.x));
  gl_FragColor=vec4((2.3*core+.93*halo+1.24*rays)*mix(vec3(1.),tint,.96),1.);
 }`
});
// Store a hot endpoint, a short swept segment and a physical width per
// instance. Orient the tapered core and its halo in view space in one pass.
const flecks=new T.ShaderMaterial({
 uniforms:{screenH:pixelHeight},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
 vertexShader:`
 uniform float screenH;
 varying vec3 tint;
 varying vec2 st;varying float extent;
 void main(){
  vec3 tip=(viewMatrix*instanceMatrix[3]).xyz;
  vec3 tail=tip-mat3(viewMatrix)*instanceMatrix[0].xyz;
  float thin=instanceMatrix[1].x;
  float d=max(.05,-tip.z);
  float units=d*2./(screenH*projectionMatrix[1].y);
  float w=max(thin,units*1.22);
  vec2 start=tail.xy*d/max(.05,-tail.z);
  vec2 span=tip.xy-start;
  float len=length(span);
  vec2 along=len>.0001?span/len:vec2(0.,1.);
  float h=(uv.x-.5)*(len/w+5.)-.5*len/w;
  vec2 xy=tip.xy+w*(along*h+vec2(-along.y,along.x)*(uv.y-.5)*5.);
  float u=clamp(-h/max(.0001,len/w),0.,1.);
  float depth=mix(d,max(.05,-tail.z),u);
  st=vec2(h,(uv.y-.5)*5.);
  tint=instanceColor*(.5+.5*min(1.,thin/w))*smoothstep(.12,.75,d);
  gl_Position=projectionMatrix*vec4(xy*depth/d,-depth,1.);
  if(tip.z>-.32||tail.z>-.32)gl_Position=vec4(2.,2.,2.,1.);
  extent=len/w;
 }`,
 fragmentShader:`
 varying vec3 tint;
 varying vec2 st;varying float extent;
 void main(){
  float age=clamp(-st.x/max(.01,extent),0.,1.);
  float rim=max(max(st.x,-extent-st.x),0.);
  float r=length(vec2(rim,st.y));
  float envelope=1.-age*.93;
  float line=exp(-6.*r*r/(.18+.82*envelope))*envelope;
  float head=exp(-3.1*dot(st,st));
  float glow=exp(-1.85*r)*envelope*(1.-smoothstep(1.6,2.5,r));
  vec3 c=mix(tint,tint*vec3(.89,.38,.14),age*.71);
  gl_FragColor=vec4(c*(1.34*line+.54*glow)+head*(.74*tint+.48*max(tint.r,max(tint.g,tint.b))),1.);
 }`
});
function fleck(a,b,width,color,power=1){
 const m=new T.Matrix4().set(b[0]-a[0],width,0,b[0],b[1]-a[1],0,0,b[1],b[2]-a[2],0,0,b[2],0,0,0,1);
 stash.push({geo:billboard,material:flecks,color:new T.Color(color).multiplyScalar(power),m})
}
function glint(at,c,d){part(...at,d,d,1,c,gleam,billboard)}
const spray=bladeSpray(T,scene,rand,flecks.vertexShader,pixelHeight,fleck);
// Lava deaths reuse the articulated armour. Sample noise in each piece's
// unrotated coordinates so that the coal seams move with the pieces.
const cinders=new T.ShaderMaterial({
 uniforms:{lattice:{value:furnace},time:clockHeat,level:{value:Sim.lavaY}},
 vertexShader:`
 varying vec3 localPos,worldPos,n,tint;
 void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 size=vec3(length(m[0]),length(m[1]),length(m[2]));
  localPos=position*size+instanceColor.z*vec3(3.,7.,1.);
  n=normalize(m*(normal/max(size*size,vec3(.000001))));
  vec4 v=instanceMatrix*vec4(position,1.);
  tint=instanceColor;worldPos=v.xyz;
  gl_Position=projectionMatrix*viewMatrix*v;
 }`,
 fragmentShader:fireCode+`
 uniform float time,level;
 varying vec3 localPos,worldPos,n,tint;
 void main(){
  vec3 N=normalize(n),eye=normalize(cameraPosition-worldPos);
  float edge=pow(1.-abs(dot(N,eye)),3.);
  vec3 p=localPos*18.;
  float vein=soot(p),grain=soot(p*4.8);
  float crack=1.-smoothstep(.007,.063,abs(vein+.26*(grain-.5)-.49));
  float heat=tint.y*(.69+.22*sin(vein*13.+time*4.)+.18*grain);
  float burn=smoothstep(.04,.84,tint.x+.38*(grain-.5));
  float waterline=1.-smoothstep(.03,.25,worldPos.y-level);
  float glow=crack*heat*burn+.45*waterline+.14*max(0.,-N.y);
  vec3 metal=mix(vec3(.41,.36,.33),vec3(.095,.076,.068),burn);
  vec3 color=metal*(.38+.45*grain+.39*max(N.y,0.)+.65*edge);
  color+=vec3(1.,.24,.026)*(glow+.21*edge)+vec3(.64,.42,.09)*glow*glow;
  gl_FragColor=vec4(color,1.);
 }`
});
const smoke=new T.ShaderMaterial({
 uniforms:{lattice:{value:furnace},time:clockHeat},
 transparent:true,depthWrite:false,
 vertexShader:`
 varying vec2 v;varying vec3 tint;
 void main(){
  vec4 center=modelViewMatrix*instanceMatrix[3];
  center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
  gl_Position=projectionMatrix*center;
  v=uv*2.-1.;tint=instanceColor;
 }`,
 fragmentShader:fireCode+`
 uniform float time;
 varying vec2 v;varying vec3 tint;
 void main(){
  vec3 q=vec3(v*2.,tint.b+time*.62);q.y-=time*1.6;
  float noise=soot(q+.72*soot(q*2.7))+.22*soot(q*4.7);
  float density=smoothstep(.32,.92,noise)*(1.-smoothstep(.1,1.,length(v)));
  gl_FragColor=vec4(mix(vec3(.073,.054,.049),vec3(.37,.21,.115),.5-.5*v.y),density*tint.r);
 }`
});
function burningBody(d,range){
 const age=d.burn,j=d.j,s=d.phase;
 const rise=Sim.clamp(age*4,0,1),fade=Sim.clamp((7.36-age)*.81,0,1);
 const fuel=fade*rise*(1-.64*Sim.clamp((age-1.6)*.23,0,1));
 if(age<.39&&!d.splashed){
 d.splashed=true;
 const pt=[j[0].x,Sim.lavaY+.08,j[0].z];
 burst(pt,hot,21);burst(pt,0xffcb53,11);pulseAt(pt,hot,1.3,.28)
 }
 if(!fade||range>43)return;
 const count=range<17?5:2;
 for(let i=0;i<count;i++){
 const a=j[[1,0,11,6,12][i]];
 const size=(i===0?.55:i===1?.44:.29)*fuel*(.94+.14*Math.sin(s+i*11+age*7));
 if(a.y<Sim.lavaY-.16||a.y>Sim.lavaY+.46+age*.18)continue;
 if(size>.07)part(a.x,a.y+size*1.05,a.z,size,size,size,0xffffff,flameVolume);
 if(i<2&&rise>.25){
 const h=age*.82+i*.37+s,cycle=h-Math.floor(h);
 const opacity=fade*Math.sin(Math.PI*cycle)*.86;
 const width=.52+cycle*.86;
 part(a.x+.26*cycle,a.y+.28+cycle*1.28,a.z,width,width*1.36,1,new T.Color(opacity,0,s+i),smoke,billboard)
 }
 }
 if(range>23)return;
 for(let i=0;i<16;i++){
 const a=j[[0,1,11,12][i%4]],h=age*(.57+i%5*.18)+i*.381;
 const u=h-Math.floor(h),theta=s+3.7*i+u*1.45,r=.08+u*.36;
 const x=a.x+r*Math.sin(theta),z=a.z+r*Math.cos(theta),y=Sim.lavaY+.18+u*(.65+i%6*.19);
 fleck([x-.009,y-.028,z],[x,y,z],.013,0xff9a28,2.1*fuel*(1-u))
 }
}
// The pressure front is a world-space shell at the actual blast radius.
// A brighter, smaller core boils up behind it and cools to smoke.
const pressure=new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec3 tint; varying vec3 n; varying vec3 eye;
 void main(){
 vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
 n=normalMatrix*mat3(instanceMatrix)*normal;eye=-p.xyz;tint=instanceColor;
 gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`varying vec3 tint; varying vec3 n; varying vec3 eye;
 void main(){
 float a=abs(dot(normalize(n),normalize(eye)));
 float shell=exp(-a*a*56.)+.25*exp(-a*3.5);
 gl_FragColor=vec4(tint*shell,1.);
 }`
});
function fireball(at,size,power=0){
 let mesh=clouds.find(o=>!o.visible);
 if(!mesh){
 if(clouds.length>=8)mesh=clouds.shift();
 else{
 mesh=new T.Mesh(billboard,new T.ShaderMaterial({
 depthWrite:false,transparent:true,side:T.DoubleSide,uniforms:{age:{value:0},salt:{value:0},power:{value:0}},
 vertexShader:`varying vec2 v;
 void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec2 v;uniform float age,salt,power;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 q=floor(p),u=fract(p);u*=u*(3.-2.*u);return mix(mix(hash(q),hash(q+vec2(1,0)),u.x),mix(hash(q+vec2(0,1)),hash(q+1.),u.x),u.y);}
 float f(vec2 p){return n(p)*.49+n(p*2.15)*.27+n(p*4.74)*.15+n(p*10.4)*.09;}
 void main(){
 vec2 uv=v-vec2(0.,(.28+.14*power)*age);float d=length(uv);
 if(d>1.08)discard;
 vec2 p=uv*(6.-3.*age)+vec2(salt,-age*2.);
 if(power>0.){
 // Curl the hot gas into rolling lobes around a rising column.
 float turn=power*(f(uv*4.+salt+age*1.7)-.5)*1.58;
 p=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*uv*(4.9-2.6*age)+vec2(salt,-age*3.7);
 }
 float m=f(p+f(p*2.)*1.35);
 float turbulence=(m-.5)*.49+(f(p*3.1)-.5)*.23;
 float radius=.12+.48*(1.-exp(-age*10.));
 float edge=radius-d+turbulence;
 float fire=clamp(2.6*edge+1.4*turbulence+.44-age*1.44,0.,1.);
 vec3 c=mix(vec3(.095,.064,.065),vec3(.98,.244,.034),smoothstep(.0,.37,fire));
 c=mix(c,vec3(1.,.945,.61),smoothstep(.3,1.,fire));
 if(power>0.){
 float soot=f(p*2.85+m*3.+vec2(0.,age*2.1));
 float heat=fire+(soot-.58)*1.27+.24*(1.-age)-.16*age;
 vec3 coal=mix(vec3(.048,.038,.045),vec3(.29,.215,.18),soot);
 vec3 ember=mix(coal,vec3(.81,.057,.006),smoothstep(.015,.38,heat));
 ember=mix(ember,vec3(1.,.51,.032),smoothstep(.31,.77,heat));
 ember=mix(ember,vec3(1.,.965,.74),smoothstep(.72,1.12,heat));
 c=mix(c,ember,power);
 }
 float opacity=smoothstep(-.075,.07,edge)*(1.-smoothstep(.4,1.,age));
 opacity*=1.-smoothstep(.88,1.,length(v));
 float shock=(1.-smoothstep(.0,.019,abs(length(v)-age*2.48+.04*turbulence)))*.32;
 float glow=.32*exp(-d*3.7)*(1.-age);
 gl_FragColor=vec4(c+shock+glow*vec3(1.,.53,.1),max(opacity,glow+shock));
 }`
 }));mesh.frustumCulled=false;scene.add(mesh)
 }
 clouds.push(mesh)
 }
 mesh.visible=true;mesh.position.set(...at);mesh.scale.setScalar(size*2.18);
 mesh.material.uniforms.age.value=0;mesh.material.uniforms.salt.value=rand()*50;
 mesh.material.uniforms.power.value=power;mesh.userData.rate=1/(.595+power*.92)
}
let wakes=new Map(),flashes=[];
const plume=new T.MeshBasicMaterial({transparent:true,opacity:.23,blending:T.AdditiveBlending,depthWrite:false});
// Retain samples of each live projectile, including the actual bounce points.
// This also works for interpolated rounds and replay, where object identity changes.
const roundPaths=new Map();
function projectiles(dt,viewer){
 const live=new Set();
 for(const r of world.rounds){
 const at=[r.x,r.y,r.z],c=r.sticky?team(r.team):glowColors[r.type],rocket=r.type===5&&!r.sticky;
 live.add(r.uid);
 let path=roundPaths.get(r.uid);
 if(!path)roundPaths.set(r.uid,path=[]);
 for(let a of path)a.age+=dt;
 while(path.length&&(path[0].age>.34||path.length>=22))path.shift();
 const prev=path[path.length-1];
 if(prev&&dist3(prev,r)>3)path.length=0;
 if(!path.length||dist3(prev,r)>.16)path.push({x:r.x,y:r.y,z:r.z,at,age:0});
 if(rocket){
 const dir=new V(r.vx,r.vy,r.vz).normalize();
 const side=new V(dir.z,0,-dir.x);
 if(side.lengthSq()<.001)side.set(1,0,0);
 side.normalize();
 const up=new V().crossVectors(dir,side);
 const point=(d,s=0,h=0)=>at.map((v,i)=>v+dir.getComponent(i)*d+side.getComponent(i)*s+up.getComponent(i)*h);
 const age=(r.heavy?Sim.warhead.life:7)-r.life,d=dist3(viewer,r);
 const own=viewer.id===r.owner,lead=r.heavy?Sim.warhead.body:.39;
 const fired=Sim.missileLength(r);
 const length=own&&r.heavy?Math.min(fired,Math.max(1,age*Sim.warhead.speed+lead-1.6)):fired;
 const tail=lead-length,pulse=.5+.5*Math.sin(age*15.3);
 // Keep the first-person view clear while the tail leaves the muzzle.
 if(own&&age<(r.heavy?.144:.098))continue;
 // Trail samples must start behind the nozzle, not midway up the shaft.
 if(path.length)path[path.length-1].at=point(tail);
 const bore=new T.Matrix4().makeBasis(side.clone().negate(),up,dir.clone().negate());
 const spin=age*2.45+.53;
 const draw=(name,t,radius=1,span=1,a=spin)=>{
 const m=bore.clone().multiply(spinPart(a,radius,radius,span,0));
 m.setPosition(...point(t));
 for(const part of armory(name).meshes)stash.push({geo:part.geo,material:part.material,color:0xffffff,m})
 };
 // Use the very same head, ceramic sleeves and thruster as the in-bore stack.
 if(d<(r.heavy?61:31)*detailRange.value){
 let gap=0;
 for(let i=0;i<(r.heavy?stack.length:1);i++){
 const span=i?Sim.missile.section:Sim.missile.head;
 if(length<=gap)break;
 draw(stack[i],lead-gap,1,Math.min(1,(length-gap)/span),spin+i*.39);
 gap+=span
 }
 const fins=r.heavy?ease((age-(own?.275:.226))/.128):.6;
 if(fins>.02)draw('vanes',tail+.72,fins,1,spin+.78)
 }else{
 rod(point(tail),point(lead-.45),.334,metal);
 rod(point(lead-.46),point(lead),.323,ivory,mat,spike);
 if(r.heavy){
 for(let j=1;j<=Sim.missile.locks.length&&j*Sim.missile.section<=length-Sim.missile.head+.001;j++){
 const t=tail+j*Sim.missile.section;
 rod(point(t-.06),point(t+.02),.36,hot,flat)
 }
 draw('vanes',tail+.72,1,1,spin+.78)
 }
 }
 if(r.heavy){
 const nose=point(lead);
 orb(...nose,.215,.215,.215,0xff1205,flat);
 glint(nose,0xff0301,Math.max(3.9,d*.11)*(1+.25*pulse));
 glint(point(lead+.062),0xff0803,1.67+.55*pulse);
 orb(...point(lead+.103),.088,.088,.088,0xffdfae,flat);
 if(age<.245)continue;
 const end=tail-1.42-.26*pulse;
 // The flame volume spans 2.1 local Y units. Anchor its hot end at the bell.
 rod(point(tail-.52),point(tail-1.55),.46,0xffffff,flameVolume,cube);
 glint(point(tail-.164),0xff7224,1.9);
 fleck(point(end-.31),point(tail),.135,ivory,1.07);
 for(let j=0;j<12;j++){
 const u=(j*.618+age*2.5)%1,dx=Math.sin(j*8)*u*.42,dy=Math.cos(j*11)*u*.42;
 fleck(point(tail-.37-u*2.9,dx,dy),point(tail-.09-u*2.9,dx,dy),.023,hot,1-u)
 }
 }else{
 glint(point(-.71),c,1.64);glint(point(-1.04),0xffb251,1.17);
 // Orient the same volume along the exhaust axis. A hotter filament
 // remains visible when looking straight down the rocket's path.
 const reach=.84+.072*Math.sin(r.life*69.);
 rod(point(tail-.29),point(tail-.29-.7*reach),.364,0xffffff,flameVolume,cube);
 fleck(point(-.57-reach),point(-.57),.107,0xffd385,1.13);
 for(let j=0;j<7;j++){
 let t=(j*.143-r.life*4.8)%1;
 if(t<0)t+=1;
 let x=Math.sin(j*39)*t*.25,y=Math.cos(j*11)*t*.21;
 fleck(point(-.62-t*1.5,x,y),point(-.82-t*1.71,x,y),.021*(1-t),hot,1.-t)
 }
 }
 }else{
 orb(...at,.44,.44,.44,brassDark);
 orb(...at,.448,.25,.448,c,flat);
 for(let j=0;j<3;j++)part(...at,.47,.47,.48,brassEdge,mat,trim,Math.PI*.5*j,1.08*j+r.life*5);
 orb(...at,.58,.58,.58,c,plume)
 }
 for(let i=1;i<path.length;i++){
 const a=path[i-1].at,b=path[i].at,k=1-path[i-1].age/.34;
 if(rocket){
 if(path[i].age<.073)continue;
 fleck(a,b,(r.heavy?.44:.238)*k,0xcd8664,.17*k);
 }else{
 rod(a,b,.152*k,c,plume);
 rod(a,b,.046*k,0x9bffdc,flat)
 }
 }
 }
 for(const id of roundPaths.keys())if(!live.has(id))roundPaths.delete(id)
}
// Directional contacts share an instance batch. Only a detonating mine
// sends out a ground ring. The spear spreads filings across the deck.
function drawContact(f,age){
 const [x,y,z]=f.at,mine=f.kind==='mine',floor=mine||f.kind==='spear',clash=f.kind==='clang';
 const fade=1-age,c=clash?0xe7f7ff:0xffad43,d=floor?.51:.32;
 if(age<.64){
 const core=d*(1-age*1.45);
 glint([x,y+.042,z],c,core*6.6);
 glint([x,y+.042,z],clash?0xd4eaff:0xff9a27,core*2.9)
 }
 if(mine){
 const r=.49+1.81*(1-fade*fade);
 for(let k=0;k<44;k++){
 const ring=a=>[x+Math.cos(a)*r,y+.048,z+Math.sin(a)*r];
 const a=ring(k*Math.PI/22),b=ring((k+1)*Math.PI/22);
 rod(a,b,.036*fade,0xffac43,flat);
 rod(a,b,.117*fade,hot,plume);
 if(k%2===0)glint(a,0xff7c18,.5*fade)
 }
 rod([x,y,z],[x,y+2.35*fade,z],.41*fade,0xffde90,plume,spike)
 }
 for(let j=0;j<(floor?55:clash?29:19);j++){
 let a=j*2.39996,s=.56+.44*Math.sin(j*43.2+.67);
 let radius=(mine?1.66:floor?2.45:clash?1.31:.87)*(.22+.78*s);
 let rise=mine?.64+2.85*(1-s):floor?.13+.61*(1-s):Math.sin(j*13.47)*radius;
 const pt=t=>[x+radius*Math.cos(a)*t,y+rise*t-(floor?.36:.15)*age*age,z+radius*Math.sin(a)*t];
 const k=.061+age*(1.9-age*.9);
 const a0=pt(k*(floor?.69:.45)),b=pt(k);
 fleck(a0,b,(floor?.022:.018)*fade,j%4?c:0xfff9dd,1.-age*age);
 if(j%4===0)glint(a0,c,.36*fade)
 }
}
function contact(at,kind){
 const duration=kind==='mine'?.44:kind==='spear'?.35:kind==='clang'?.24:.185;
 flashes.push({at,kind,life:duration,duration});
 if(kind==='mine'||impactLight.intensity<12){
 impactLight.position.set(at[0],at[1]+.27,at[2]);
 impactLight.color.setHex(kind==='clang'?0xe2f3ff:0xff982f);
 impactLight.intensity=kind==='mine'?36:14
 }
}
function wake(p,dt){
 for(let q of world.players){
 let path=wakes.get(q.id);
 if(!path)wakes.set(q.id,path=[]);
 for(let node of path)node.life-=dt;
 while(path.length&&path[0].life<=0)path.shift();
 if((q.dash>0||q.wall)&&!q.dead&&q.id!==world.control&&q.id!==p.id){
 const prev=path[path.length-1];
 if(!prev||Math.hypot(q.x-prev.x,q.y-prev.y,q.z-prev.z)>.12){
 const tip=side=>[q.x+.19*side*Math.cos(q.yaw)-.22*Math.sin(q.yaw),q.y+1.23+side*.074,q.z+.19*side*Math.sin(q.yaw)+.22*Math.cos(q.yaw)];
 path.push({x:q.x,y:q.y,z:q.z,life:.59,ends:[tip(-1),tip(1)]})
 }
 }
 let c=team(q.team);
 for(let j=1;j<path.length;j++){
 let a=path[j-1],b=path[j],u=b.life/.59;
 if(dist3(a,b)>2.7)continue;
 for(let i=0;i<2;i++){
 let x=a.ends[i],y=b.ends[i];rod(x,y,.126*u,c,flat);
 rod(x,y,.27*u,c,plume);rod(x,y,.44*u,c,plume);
 if(j%3===0)orb(x[0],x[1]-.36*(1-u),x[2],.058*u,.058*u,.058*u,ivory,flat)
 }
 }
 }
 projectiles(dt,p);
 for(let f of flashes){
 let age=1-f.life/f.duration;
 if(f.kind){drawContact(f,age);f.life-=dt;continue}
 let r=f.size*(.26+Math.min(1,age*3)*.74);
 const at=f.at;
 if(f.wave){
 const u=Math.min(1,age*1.72),diameter=2*f.wave*(1-(1-u)*(1-u));
 if(u<1&&diameter>.001){
 const tint=new T.Color(0xff9534).multiplyScalar((1-u)*.81*f.power);
 orb(...at,diameter,diameter,diameter,tint,pressure)
 }
 if(age<.28)glint(at,ivory,12*(1-age/.28)*f.power);
 const energy=(1-age)*(1-age)*f.power;
 if(energy*214>impactLight.intensity){
 impactLight.position.set(...at);impactLight.color.setHex(0xff6821);impactLight.intensity=energy*214
 }
 }
 if(f.size>1){
 for(let k=0;k<27;k++){
 let a=k*2.4,r=f.size*(.26+age*1.43)*(.7+.4*Math.sin(k*57));
 let pt=t=>[at[0]+Math.cos(a)*r*t,at[1]+Math.sin(a)*r*t-age*age*.91,at[2]+Math.cos(a*11)*r*.51*t];
 fleck(pt(.75),pt(1),.024*(1-age),k%3?hot:ivory,1.-age*age)
 }
 }else{
 glint(at,f.c,r*(1-age)*5.7);
 if(age<.6)glint(at,0xfff9ee,r*(1-age)*1.8)
 }
 f.life-=dt
 }
 flashes=flashes.filter(f=>f.life>0).slice(-32)
}
function dist3(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)}
function pulseAt(at,c,size,duration){flashes.push({at,c,size,life:duration,duration})}
const muzzleLamp=light(scene,hot,0,0,0,0,8);
function discharge(){kick=1;flashAge=.081;flash.intensity=3.45;twist=rand()-.5}
const vibratingSpears=new Map();
const ripples=[],eruptions=[];
function fieldSheet(fragment,additive=false){
 return new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
 blending:additive?T.AdditiveBlending:T.NormalBlending,uniforms:{time:clockHeat,flow:{value:field}},
 vertexShader:`varying vec2 v;varying vec3 data;
 void main(){v=uv;data=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:'varying vec2 v;varying vec3 data;uniform float time;uniform sampler2D flow;\n'+fragment})
}
const wardSurface=fieldSheet(`
void main(){
 vec2 p=(v-.5)*vec2(4.8,2.55),a=abs(p);
 float edge=min(2.4-a.x,1.275-a.y);
 float red=data.x;
 vec2 uv=p*.32+vec2(.01,-.021)*time;
 vec2 f=texture2D(flow,uv).gb;
 vec2 tile=p*vec2(3.2,3.7);
 tile.x+=.5*floor(tile.y);
 vec2 q=fract(tile);
 float facet=step(q.x+q.y,1.);
 float crystal=fract(sin(dot(floor(tile)+facet,vec2(12.1,83.5)))*414.4);
 float vein=1.-smoothstep(.0,.034,min(abs(q.x+q.y-1.),min(q.x,q.y)));
 float current=sin(p.y*18.+f.x*18.+1.45*time)*.5+.5;
 float pattern=mix(.06*vein+.095*crystal,.19*current*f.y,red);
 float rim=exp(-edge*13.)+.54*exp(-abs(edge-.083)*128.);
 float sigil=abs(a.x+.87*a.y-2.31);
 rim+=.61*exp(-sigil*108.)*smoothstep(.65,1.08,a.y);
 vec3 dye=mix(vec3(.12,.69,1.),vec3(.8,.014,.047),red);
 vec3 col=dye*(.62+pattern*2.7+.51*rim)+max(0.,rim-.77)*.51;
 float glow=.076+pattern+rim*.88+.14*red;
 gl_FragColor=vec4(col,min(.95,glow)*(.65+.35*data.y));
}`);
const rippleSurface=fieldSheet(`
void main(){
 vec2 p=(v-data.xy)*vec2(4.8,2.55);
 float h=length(p)-data.z*4.6;
 float wave=sin(34.*h+2.2*sin(8.*length(p)))*exp(-abs(h)*6.);
 float edge=exp(-abs(h)*35.);
 float fade=1.-smoothstep(.05,.87,data.z);
 gl_FragColor=vec4(vec3(.97,.065,.09)*(abs(wave)+.74*edge)+vec3(.91,.63,.54)*max(wave,0.),fade);
}`,true);
const jetSurface=fieldSheet(`
void main(){
 float t=data.x,k=data.y;
 vec2 uv=vec2(v.x*.88,v.y*k*.71-t*2.46);
 float curl=texture2D(flow,uv*.51).g;
 float flame=texture2D(flow,uv+curl*.38).g*.61+texture2D(flow,2.2*uv-curl*.24).b*.39;
 float edge=abs(v.x*2.-1.);
 float head=1.-smoothstep(t*6.,t*6.+.26,v.y+.33*curl);
 float fuel=1.-smoothstep(.31,1.,t);
 float fire=clamp(1.02+flame-.63*edge-.5*curl-.43*t,0.,1.);
 vec3 col=mix(vec3(.83,.054,.009),vec3(1.25,.36,.027),smoothstep(.28,.91,fire));
 col+=vec3(.48,.53,.27)*smoothstep(.89,1.,fire);
 gl_FragColor=vec4(col,fire*head*fuel*(1.-smoothstep(.65,1.,edge))*(.19+.145*data.z));
}`,true);
function drawFields(dt){
 const {width,height}=Sim.aegis;
 for(const m of world.wards){
 const pose=m.carried?{...m}:m;
 if(m.carried)Sim.carryWard(pose,world.players[m.owner]);
 const {x,y,z,yaw}=pose,{right,up,normal}=Sim.wardBasis(pose);
 const center=new V(x,y+height/2,z),back=new V().copy(normal).negate();
 const frame=new T.Matrix4().makeBasis(right,up,back).scale(new V(width,height,1)).setPosition(center);
 const tint=m.mirror?0xe50a24:0x54cdff;
 stash.push({geo:plane,material:wardSurface,color:new T.Color(+m.mirror,m.hp/Sim.aegis.hp,0),m:frame});
 const edge=(u,v)=>center.clone().addScaledVector(right,u).addScaledVector(up,v).toArray();
 for(const d of [-1,1]){
 const u=d*width*.5;
 rod(edge(u,-height*.5),edge(u,height*.5),.035,tint,flat);
 for(const sign of [-1,1]){
 const v=sign*height*.5;
 rod(edge(u,v),edge(u-d*.37,v),.078,brassEdge);
 rod(edge(u,v),edge(u,v-sign*.24),.084,iron)
 }
 }
 if(!m.carried){
 part(x,y+.046,z,.93,.1,.43,iron,mat,cube,0,-yaw);
 part(x,y+.1,z,.69,.028,.24,tint,flat,cube,0,-yaw)
 }
 }
 for(let i=ripples.length-1;i>=0;i--){
 const r=ripples[i],{x,y,z,yaw}=r;
 if((r.age+=dt)>.87){ripples.splice(i,1);continue}
 part(x,y+height/2,z,width,height,1,new T.Color(r.u,r.v,r.age),rippleSurface,plane,0,-yaw)
 }
 for(const b of world.bombs){
 const beat=.5+.5*Math.cos((b.end-world.t)*Math.PI*2*(b.end-world.t<1?4:b.end-world.t<2?2:1));
 orb(b.x,b.y,b.z,1.2+beat,1.2+beat,1.2+beat,b.open?hot:red,plume);
 for(const f of C.faces){
 const pt=d=>[b.x+d*f.dir[0],b.y+d*f.dir[1],b.z+d*f.dir[2]];
 const live=b.jets[f.i];
 rod(pt(1.15),pt(1.54+beat*.22),.24,brassEdge);
 orb(...pt(1.55+beat*.22),.236,.236,.236,live?0xffc558:0xed2021,flat)
 }
 }
 // Two intersecting flame sheets per lane, one transparent batch. Their
 // endpoints exactly match the chamber boundaries used on the host.
 for(let i=eruptions.length-1;i>=0;i--){
 const e=eruptions[i],b=e.b;
 if((e.age+=dt)>.93){eruptions.splice(i,1);continue}
 for(const f of C.faces){
 const count=b.jets[f.i];
 if(!count)continue;
 const p=[b.x,b.y,b.z],len=8*count;
 p[f.n]+=f.s*(len/2+4);
 const color=new T.Color(e.age/.93,count,b.power);
 for(const axis of [f.u,f.v]){
 const right=new V().setComponent(axis,1),up=new V(...f.dir);
 const m=new T.Matrix4().makeBasis(right,up,new V().crossVectors(right,up)).scale(new V(8,len,1)).setPosition(...p);
 stash.push({geo:plane,material:jetSurface,color,m})
 }
 }
 }
}
function event(e,me){
 if(e[0]==='summon'||e[0]==='sentence'){
  const at=e.slice(1,4);
  pulseAt(at,hot,1.12,.25);burst(at,ivory,13)
 }
 if(e[0]==='ripple'){
 const m=world.wards.find(m=>m.mirror&&m.owner===e[1]);
 if(m){
 const {x,y,z,yaw}=m,[a,b,c]=e[2];
 ripples.push({x,y,z,yaw,age:0,u:.5+((a-x)*Math.cos(yaw)+(c-z)*Math.sin(yaw))/Sim.aegis.width,v:(b-y)/Sim.aegis.height});
 if(ripples.length>64)ripples.shift()
 }
 }
 if(['shatter','soak','catch'].includes(e[0])){
 const c=e[0]==='shatter'?0xff1736:blue;
 burst(e[2],c,e[0]==='shatter'?38:6);pulseAt(e[2],c,.44,.17)
 }
 if(e[0]==='returnRay')effects.push({from:e[2],to:e[3],life:.065,c:e[4]?0xff3956:ivory});
 if(e[0]==='crucible'){
 const b=e[1],at=[b.x,b.y,b.z];
 if(b.open)eruptions.push({b,age:0});
 fireball(at,b.open?12:7,b.power);burst(at,hot,48);pulseAt(at,hot,3,.44)
 }
 if(e[0]==='bang'&&e[4]==='spear'&&e[6])vibratingSpears.set(e[5],0);
 if(e[0]==='impale'){
  const body=fallen.findLast(d=>d.p.id===e[1]);
  if(body)body.impaled=e[3]
 }
 if(e[0]==='kill'&&e[4]){
 if(world.verdict?.loser===e[2]&&!world.verdict.result){
  if(e[2]===me)lastDeath=null;
  return
 }
 let body=rig.death(world.players[e[2]],e,world.t);
 // Maintain a real-time body for the world. The fatal shot has a
 // separate slow-motion pose. For a lava death the camera follows the drift.
 addBody(body);
 if(e[2]===me){
 const info=e[6];
 lastDeath={body:rig.death(world.players[me],e,world.t),live:body,info,head:e[3],lava:e[4][1]<=Sim.lavaY+.06&&!info};
 // Preserve the firing pose even if the killer moves, dies or changes class.
 // Sentries and cables have their own impact records without a firing pose.
 if(info&&info[0]>=0&&info[3]){
 const [yaw,pitch,crouch,role,form]=info[3],[x,y,z]=info[1];
 lastDeath.shooter={...world.players[e[1]],x,y:y-(crouch?.94:1.58),z,yaw,pitch,crouch,role,form,
 vx:0,vy:0,vz:0,step:0,dash:0,wall:0,dead:0,blade:false,strike:0,shield:0,spiral:info[0]===3,launcher:0}
 }
 }
 }
 if(e[0]==='sever'){
 contact(e[4],'clang');burst(e[4],e[3]==='rail'?glowColors[4]:ivory,9)
 }
 if(e[0]==='sentryShot'){
 const from=e[2],to=e[3],c=team(world.players[e[1]].team);
 effects.push({from,to,life:.065,c});burst(to,c,9);pulseAt(from,c,.36,.093);pulseAt(to,c,.24,.14)
 }
 if(e[0]==='tube'&&e[1]===me){
 discharge();if(e[4]){flashAge=.127;flash.intensity=7;kick=1.62}
 }
 if(e[0]==='blast'){
 const pt=e.slice(1,4);
 const power=e[6]||0,size=e[4]===5?2.45+power*7:1.9;
 fireball(pt,size,power);
 if(power){
 flashes.push({at:pt,life:.84,duration:.84,size:size*.7,wave:7.2+(Sim.warhead.radius-7.2)*power,power});
 for(let j=0;j<88*power;j++){
 const a=j*2.4,b=rand()*2-1,k=Math.sqrt(1-b*b),v=9+rand()*19;
 sparks.push({o:pt.slice(),v:[v*k*Math.cos(a),v*b+5,v*k*Math.sin(a)],age:0,ttl:.31+rand()*.65})
 }
 }else pulseAt(pt,hot,size,.38);
 burst(pt,hot,49);burst(pt,ivory,26);
 impactLight.position.set(...pt);impactLight.color.setHex(hot);impactLight.intensity=76
 }
 if(e[0]==='dissolve')for(let [x,z,h] of e[2]){
 for(let a of [-1,1])for(let b of [-1,1])burst([x*8+a*3.4,h*8+5,z*8+b*3.4],team(e[1]),7)
 }
 if(e[0]==='deflect'){
 const at=e[2];
 contact(at,'clang');burst(at,0xd4faff,6);
 effects.push({from:at,to:e[3],life:.065,c:0xabedff});
 if(e[1]===me)kick=Math.max(kick,.63)
 }
 if(e[0]==='slash'||e[0]==='hook'&&e[3]){
 const hook=e[0]==='hook',at=hook?e[3]:e.slice(1,4),form=e[4]||0;
 // A barb kicks debris back up the cable. A blade carries it along the cut.
 let travel=e[5];
 if(hook){
 const owner=world.players[e[1]];
 travel=new V(owner.x-at[0],owner.y+1.25-at[1],owner.z-at[2]).normalize().toArray()
 }
 const distance=camera.position.distanceTo(new V(...at));
 if(distance<38){
 spray.strike(at,travel||[0,0,1],form,hook||e[7]===1,distance);
 pulseAt(at,form===1?0x8febff:0xffb768,hook?.23:.39,.105)
 }
 }
 if(e[0]==='fangLodge')pulseAt(e[2],ivory,.27,.12)
 if(e[0]==='crushDrip'){
 const [,cell,x,z,form]=e;
 if(crushDrips.length>=24)crushDrips.shift();
 crushDrips.push({cell,x,z,form,age:0,next:0})
 }
 if(e[0]==='clang'||e[0]==='chip'){
 const at=e.slice(1,4);
 contact(at,e[0]);burst(at,ivory,e[0]==='clang'?7:5)
 }
 if(e[0]==='rail'||e[0]==='railEcho'){
 let [_,id,o,end,marks,hits]=e,q=world.players[id],mine=id===me;
 let a=collector({...q,x:o[0],y:o[1]-(q.crouch?.94:1.58),z:o[2],yaw:Math.atan2(end[0]-o[0],o[2]-end[2]),pitch:Math.atan2(end[1]-o[1],Math.hypot(end[0]-o[0],end[2]-o[2]))},mine);
 if(e[0]==='railEcho')a=o;
 else if(mine){discharge();flashAge=.125;flash.intensity=8}
 ionWake(a,end);
 spall.strike(o,end,camera.position);
 for(let point of [a,...marks,end]){burst(point,glowColors[4],24);burst(point,0xffffff,12)}
 for(let point of hits){
 pulseAt(point,glowColors[4],.64,.17);burst(point,0xd5ff7c,12);burst(point,red,6)
 }
 impactLight.position.set(...(marks[0]||end));impactLight.color.setHex(glowColors[4]);impactLight.intensity=120
 }
 if(e[0]==='shot'){
 let p=world.players[e[1]];
 if(p.id===me&&!e.predicted)discharge()
 let from=e.slice(9,12),to=e.slice(2,5),tint=glowColors[e[7]],mine=me===p.id;
 // Use the authoritative eye ray for the hit and converge the visible trail from the barrel.
 let delta=to.map((v,i)=>v-from[i]),len=Math.hypot(...delta);
 if(len>.65){
 let side=mine?.135*(1-ads):.2;
 from=from.map((v,i)=>v+delta[i]*Math.min(.5,1.35/len));
 from[0]+=side*Math.cos(p.yaw);from[1]-=mine?.17:.22;from[2]+=side*Math.sin(p.yaw);
 // Reconcile the independent viewmodel FOV with the weapon's world-space
 // tracer. Only move the light's origin. The server already resolved the hit.
 if(mine&&muzzle&&len>2&&model===p.form+':'+e[7]){
 const uv=muzzle.getWorldPosition(new V()).project(eye);
 const dir=new V(uv.x,uv.y,.5).unproject(camera).sub(camera.position).normalize();
 from=camera.position.clone().addScaledVector(dir,1.35).toArray()
 }
 if(e[7]===3){
 const power=Sim.clamp(e[8]/90,0,1);
 stream.push({from,to,mine:mine&&!ads,length:Math.max(.5,Math.hypot(...from.map((x,i)=>x-to[i]))),power,age:0,duration:.107+.134*power,solid:e[12]&&!e[5]})
 }else effects.push({from,to,life:.065,c:tint});
 if(!mine){burst(from,tint,3);pulseAt(from,tint,.35,.095)}
 if(mine||muzzleLamp.intensity<1.6){
 muzzleLamp.color.setHex(tint);muzzleLamp.position.set(...from);
 muzzleLamp.intensity=e[7]===3?5:12
 }
 }
 if((e[12]||e[5])&&(e[7]!==3||e[5])){
 let point=to.map((v,i)=>v-delta[i]*.05/(len||1));
 pulseAt(point,e[5]?red:tint,.33,.13);
 burst(point,e[5]?0xff3834:ivory,e[5]?12:7);burst(point,e[5]?0x9d072e:tint,5);
 if(mine||impactLight.intensity<2){
 impactLight.position.set(...to.map((v,i)=>v-delta[i]*.46/(len||1)));
 impactLight.color.setHex(e[5]?red:tint);impactLight.intensity=21
 }
 }
 }else if(e[0]==='bang'){
 const at=e.slice(1,4);
 if(e[4]==='mine'||e[4]==='spear'&&e[6])contact(at,e[4]);
 burst(at,hot,e[4]==='spear'||e[4]==='mine'?9:36)
 }
 else if(e[0]==='hit'&&e[2]===me){
 let p=world.players[me],[x,y,z]=e[5]||[2,0,0],c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 hitRoll=Sim.clamp(.012*(x*c+z*s),-.075,.075);
 hitPitch=Sim.clamp(.006*(z*c-x*s+y),-.055,.055);
 hit=1
 }
}
function burst(pt,c,n){for(let i=0;i<n;i++)effects.push({pt:pt.slice(),vel:[rand()*9-4.5,rand()*8,rand()*9-4.5],c,life:.13+rand()*.32})}

// Ride the recorded ray backwards, then hold the shooter in frame. A
// penetrating shot can cross cover. Keep the final camera on the gun side.
function reverseShot(d,progress){
 const {at,from,shooter}=d;
 const travel=T.MathUtils.smoothstep(progress,0,.83);
 if(!d.stop){
 const ray=at.clone().sub(from),distance=ray.length();
 if(distance<.01)ray.set(0,0,1);
 ray.normalize();
 const side=new V(ray.z,0,-ray.x);
 if(side.lengthSq()<.001)side.set(1,0,0);
 side.normalize();
 // The outer wall is a movement limit, not a collider in blockRay.
 // Start with the inward shoulder, and keep both camera ends off the trim.
 if(side.dot(from)>0)side.negate();
 const reach=Sim.clamp(distance*.78,1.35,3.15);
 const clearance=(origin,dir,limit)=>{
 const base=Math.abs(origin.z)>45&&Math.abs(origin.x)<9.5;
 const bound=(a,v,max)=>Math.abs(v)<.00001?Infinity:(Math.sign(v)*max-a)/v;
 return Math.min(world.blockRay(origin,dir,limit+.14)-.14,
 bound(origin.x,dir.x,base?9.12:44.45),bound(origin.z,dir.z,base?54.45:44.45))
 };
 let best=-1,shoulder=1;
 for(const angle of [.36,-.36,0,.89,-.89]){
 const dir=ray.clone().addScaledVector(side,angle).normalize();
 const clear=Math.max(.35,clearance(from,dir,reach));
 if(clear>best+.01){
 best=clear;shoulder=Math.sign(angle)||1;d.stop=from.clone().addScaledVector(dir,clear)
 }
 }
 // Stay alongside the projectile through narrow lanes. Swing out to
 // frame the shooter only once the camera has reached the last metres.
 d.approach=from.clone().addScaledVector(ray,best);
 const offset=side.clone().multiplyScalar(shoulder*.18).addScaledVector(ray,-Math.min(distance*.15,.35));
 const length=offset.length();offset.normalize();
 d.start=at.clone().addScaledVector(offset,Math.max(0,clearance(at,offset,length)));
 d.start.y+=.16;
 d.focus=from.clone();d.focus.y-=(shooter.crouch?.18:.32)*Math.min(1,best/2);
 d.fov=Sim.clamp(2*Math.atan(.94/best)*180/Math.PI,34,83)
 }
 camera.position.lerpVectors(d.start,d.approach,travel);
 camera.position.lerp(d.stop,T.MathUtils.smoothstep(travel,.86,1));
 camera.lookAt(from.clone().lerp(d.focus,travel));
 camera.fov=77+(d.fov-77)*travel;
 fighter(shooter);
 if(progress<.83){
 const front=at.clone().lerp(from,travel);
 const tracer=front.clone().lerp(from,.87);
 rod(front.toArray(),tracer.toArray(),.025,d.tint,plume);
 rod(front.toArray(),tracer.toArray(),.009,ivory,flat)
 }
}
function fatalView(dead){
 let d=lastDeath,progress=Sim.clamp(1-dead/Sim.reverseSeconds,0,1);
 let {body,info}=d;
 if(d.lava){
 const a=d.live.j[0],b=d.live.j[1],focus=a.clone().lerp(b,.45);
 const yaw=body.p.yaw+.72+progress*.21;
 const dir=new V(Math.cos(yaw),.86,Math.sin(yaw)).normalize();
 camera.position.copy(focus).addScaledVector(dir,Math.max(.75,world.blockRay(focus,dir,3.35)-.16));
 camera.lookAt(focus);camera.fov=55-12*progress;return
 }
 if(!d.at){
 d.at=info?new V(...info[2]):body.j[1].clone();
 d.from=info?new V(...info[1]):null;
 d.tint=info&&info[0]>=0?glowColors[info[0]]:hot;
 if(!d.shooter){
 let back=d.from?d.from.clone().sub(d.at):new V(0,.35,1);
 if(back.lengthSq()<.001)back.set(.1,.35,1);
 back.normalize();
 let across=new V(back.z,0,-back.x);
 if(across.length()<.05)across.set(1,0,0);
 across.normalize();
 // Keep the victim and ray together, even beside a shutter.
 let best=-1;
 for(let a of [1,-1,.42,-.42,0])for(let h of [.21,.78,-.31]){
 let v=back.clone().multiplyScalar(.36).addScaledVector(across,a);v.y+=h;v.normalize();
 let length=Math.max(.35,world.blockRay(d.at,v,3.54)-.13);
 let score=length+.4*Math.abs(a);
 if(score>best){best=score;d.offset=v.multiplyScalar(length)}
 }
 d.prev=0
 }
 }
 if(d.shooter)return reverseShot(d,progress);
 const zoom=progress*progress*(3-2*progress);
 const focus=d.at.clone();
 if(progress>.6){
 let ds=(progress-Math.max(.6,d.prev))*.52;
 rig.advance(body,world,ds,shown.map(Sim.frameOf));
 focus.lerp(body.j[d.head?2:1],(progress-.6)*1.95)
 }
 d.prev=progress;
 fighter(body.p,body);
 camera.position.copy(d.at).addScaledVector(d.offset,1-.23*zoom);
 camera.lookAt(focus);camera.fov=65-38*zoom;
 if(info&&info[0]===-3&&progress<.9){
 // Bring the edge through the transmitted contact plane at the instant
 // the two ragdoll halves start to move. Respect the recorded wall clip.
 const axis=new V(...info[3]).sub(d.from),span=axis.length();
 const travel=new V(...info[4]),side=travel.clone().cross(axis).normalize();
 if(span>.01&&side.lengthSq()>.5){
 axis.normalize();
 const width=axis.clone().cross(side);
 const here=d.from.clone().addScaledVector(travel,(progress-.6)*2.65);
 const m=new T.Matrix4().makeBasis(width,axis,side).scale(new V(1,span/1.67,1)).setPosition(here);
 stash.push({geo:bladeGeo,material:bladeMat,color:0x9caec9,m});
 rod(here.toArray(),here.clone().addScaledVector(axis,span).toArray(),.025,ivory,plume)
 }
 }
 if(info&&info[0]>=0){
 const dir=d.from.clone().sub(d.at),span=Math.min(6,dir.length());
 dir.normalize();
 const remaining=span*Math.pow(Math.max(0,1-progress/.61),1.6);
 const front=d.at.clone().addScaledVector(dir,remaining);
 const tail=front.clone().addScaledVector(dir,Math.min(span-remaining+.05,info[0]===4?6:1.75));
 if(progress<.7){
 rod(tail.toArray(),front.toArray(),info[0]===4?.055:.023,d.tint,flat);
 rod(tail.toArray(),front.toArray(),.012,ivory,flat);
 orb(...front.toArray(),.061,.061,.061,ivory,flat)
 }
 }
 if(progress>=.6&&progress<.94){
 if(!d.hit){d.hit=true;burst(d.at.toArray(),ivory,15);burst(d.at.toArray(),d.tint,21);pulseAt(d.at.toArray(),d.tint,.52,.24)}
 impactLight.position.copy(d.at);impactLight.color.setHex(d.tint);impactLight.intensity=8*Math.exp(-15*(progress-.6))
 }
}
let previousFloor=null,stepOffset=0,lastDeath=null;
let finaleTime=0;
function finale(won,progress,dt){
 finaleTime+=dt;
 const shot=ArenaSpiral(world,won,progress,settings.motion);
 camera.position.set(shot.x,shot.y,shot.z);
 camera.rotation.set(shot.pitch,-shot.yaw,0,'YXZ');
 camera.fov=shot.fov;camera.near=shot.near;
 // Reuse the world pass from this viewpoint. Never move a player or tick
 // the finished match to animate the lava, fire and suspended petals.
 frame({...shot,id:-2},dt,null,true)
}
function frame(p,dt,u,cinematic=false){
 let w=world,t=w.t+(cinematic?finaleTime:0),god=p.id===w.control;shiftMosaic(t);
 const profile=u?.profile,begin=profile?performance.now():0;
 if(count!==w.boxes.length||layout!==w.layout)terrain();showRooms(dt,p,god);
 if(profile)profile.rooms=performance.now()-begin;
 if(C){
 flags[0].scale.set(w.highest?.58:1,1,w.highest?.58:1);
 flags[1].scale.set(w.lowest?.64:1,1,w.lowest?.64:1)
 }
 [w.entry,w.outlet].forEach((b,i)=>flags[i].position.set(b.x,b.y,b.z));
 if(updateCradle)updateCradle(p,w,god,qualityFactor);
 for(let {leaf,b} of leaves)leaf.position.x=b.x;
 for(let i=0;i<lifts.length;i++){
 let b=w.lifts[i];lifts[i].position.y=b.y+(b.k==='return'?.017:0);if(b.k==='return')lifts[i].visible=b.y!==w.baseY;
 if(i>=2&&i<w.flagLift){
 let c=b.k==='express'?blue:hot,h=Math.max(0,Math.round(p.y/(b.k==='express'?32:8)))*(b.k==='express'?32:8);
 for(let a of [-1,1])glow(b.x,h+.019,b.z+a*(b.d*.5+.14),b.w,.026,.13,c)
 }
 if(i<2&&w.ammo[i]<=t)for(let x of [-4,4]){
 part(x,b.y+.38,b.z,1.42,.74,.98,iron,panel);
 for(let a of [-.48,0,.48])glow(x+a,b.y+.42,b.z,.13,.64,1.01,0xffbf5c)
 }}
 stirStandards(dt);
 fireRoot.position.y=deckHeight.value=w.baseY;
 fireRoot.visible=!god&&Math.abs(p.y-w.baseY)<60;
 pixelHeight.value=canvas.height;ash.visible=!god;
 for(let lamp of lamps){
 const onDeck=p.y>w.baseY-3;
 lamp.position.set(lamp.position.x,onDeck?w.baseY+2.36:1.45,(p.z<0?-1:1)*(onDeck?46.94:43.8));
 let phi=lamp.position.x*3.1;
 lamp.intensity=8.1+Math.sin(t*12+phi)*1.12+Math.sin(t*20.8-phi)*.57
 }
 // A crouched occupant still lights the lip facing the shaft. If both
 // teams contest it, each gets half of the same inlaid strip.
 if(!god&&p.y>180)for(const b of sills){
 let sides=0;
 for(const q of w.players)if(!q.dead&&q.id!==w.control&&q.ground&&
 Math.abs(q.y-b.y)<.06&&Sim.overlap(q,b))sides|=1<<q.team;
 if(!sides)continue;
 for(let i=0;i<2;i++)if(sides&(1<<i)){
 let span=sides===3?2.36:4.72,offset=sides===3?(i?1:-1)*1.18:0;
 for(const edge of [-1,1]){
 const inset=edge*1.16;
 glow(b.x?b.x+inset:offset,b.y-b.h,b.z?b.z+inset:offset,
 b.x?.23:span,.14,b.z?.23:span,team(i))
 }
 }
 }
 for(let rack of racks){
 rack.position.y=w.baseY-.6+.32*Math.sin(t*.4);
 for(let o of rack.children)if(o.isGroup){
 const r2=(rack.position.x-p.x)**2+(rack.position.y+2-p.y)**2+(p.z-Math.sign(rack.position.x)*o.position.x)**2;
 const {detail,distant}=o.userData;
 // Independent of adaptive resolution. Hysteresis keeps a runner crossing a
 // threshold from repeatedly switching every prop in a bay on and off.
 o.visible=!god&&r2<115*115;
 detail.visible=o.visible&&r2<(detail.visible?18:15)**2;
 distant.visible=!detail.visible
 }
 }
 if(effigy&&effigy.parent.visible){
 const d=Math.hypot(p.x-51,p.y-w.baseY-3.5,p.z-4);
 effigy.geometry=effigyLevels[d<(effigy.geometry===effigyLevels[0]?13:11)?0:1]
 }
 for(let i=0;i<4;i++)pools[i].intensity=260+44*Math.sin(t*2.6+i*2)+21*Math.sin(t*5.7+i);
 lava.material.uniforms.time.value=t;
 const view=Sim.aim(p.yaw,p.pitch),slope=Math.tan(camera.fov*Math.PI/360);
 const cone=Math.cos(Math.atan(slope*Math.hypot(camera.aspect,1))+.16);
 const judged=!cinematic&&judgedBody(w,p,dt);
 const frames=fallen.length?shown.map(Sim.frameOf):[];
 for(let i=fallen.length-1;i>=0;i--){
 let d=fallen[i];
 if(!rig.advance(d,w,dt,frames)){fallen.splice(i,1);continue}
 if(p.dead&&lastDeath&&d===lastDeath.live&&!lastDeath.lava)continue;
 const range=d.j[1].distanceTo(camera.position);
 if(!p.dead&&view.x*(d.j[1].x-p.x)+view.y*(d.j[1].y-p.y)+view.z*(d.j[1].z-p.z)<range*cone-4)continue;
 if(range<(d.burn?48:80)&&!god){
 fighter(d.p,d);
 if(d.burn)burningBody(d,range)
 }
 }
 for(let b of w.lifts)b.lastBodyY=b.y;
 // Select character detail by apparent size. Scoping in restores the full
 // armor at range, independently of the adaptive scenery budget.
 const range=28*Sim.clamp(.81/slope,1,3.8);
 for(let q of w.players)if(!q.dead&&p.id!==q.id&&q.id!==w.control){
 if(p.dead&&p.dead<=Sim.reverseSeconds&&q.id===lastDeath?.shooter?.id)continue;
 let x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,dist2=x*x+y*y+z*z;
 if(!god&&!p.dead&&view.x*x+view.y*y+view.z*z<Math.sqrt(dist2)*cone-3)continue;
 if(god||dist2>range*range)distantFighter(q);
 else fighter(q)
 }
 for(let i of w.items){
 let c=[0x5df59b,0x66ccff,0xffdb43][i.kind],y=i.y+.65+Math.sin(t*3+i.z)*.11;
 if(!god&&Math.hypot(i.x-p.x,i.y-p.y,i.z-p.z)<(qualityFactor<.8?35:63))offering(10+i.kind,i.x,y,i.z,t*.51+i.x,t*(i.down?2.45:.73));
 else orb(i.x,y,i.z,.48,.63,.48,c,flat);
 if(i.down){
 rod([i.x,y+.22,i.z],[i.x,y+2.88,i.z],.053,c,flat,spike);
 for(let k=0;k<4;k++){
 let a=k*1.57+t*2,h=(k*.61+t*4)%1.81;
 orb(i.x+.17*Math.sin(a),y+.32+h,i.z+.17*Math.cos(a),.046,.11,.046,c,flat)
 }
 }
 }
 for(let m of w.mines){
 const {x,y,z}=m;
 if(m.sticky){
 const n=new V(m.n.x,m.n.y,m.n.z).normalize();
 const a=new V().crossVectors(n,Math.abs(n.y)<.9?new V(0,1,0):new V(1,0,0)).normalize();
 const b=new V().crossVectors(n,a),o=new V(x,y,z);
 const pt=(h,r=0,t=0)=>o.clone().addScaledVector(n,h).addScaledVector(a,r*Math.cos(t)).addScaledVector(b,r*Math.sin(t)).toArray();
 const glow=m.arm>0?hot:team(m.team);
 rod(pt(-.108),pt(.065),.57,black);rod(pt(.05),pt(.085),.49,brassEdge);
 rod(pt(.085),pt(.109),.32,glow,flat);
 for(let i=0;i<5;i++){
 const angle=i*1.257;
 rod(pt(.09,.2,angle),pt(.045,.34,angle),.085,brassEdge);
 rod(pt(.045,.34,angle),pt(-.128,.4,angle),.078,iron,mat,spike)
 }
 if(m.arm<=0||Math.sin(32*t)>0)orb(...pt(.12),.2,.2,.2,glow,plume);
 continue
 }
 part(x,y+.08,z,.74,.15,.74,black,mat,cyl);
 part(x,y+.15,z,.57,.07,.57,brassDark,mat,cyl);
 part(x,y+.18,z,.42,.42,.5,brassEdge,mat,trim,Math.PI/2);
 orb(x,y+.18,z,.24,.093,.24,team(m.team),flat);
 for(let i=0;i<8;i++){
 const a=i*Math.PI/4;
 part(x+.298*Math.sin(a),y+.123,z+.298*Math.cos(a),.059,.126,.182,brassEdge,mat,cube,0,a,0)
 }
 }
 for(let h of w.hooks){
 const c=team(w.players[h.owner].team),path=Sim.ropePath(w.players,h),len=path.length;
 const along=u=>{let v=path.point(u);return [v.x,v.y,v.z]};
 for(let k=0;k<8;k++){
 let start=k/8,end=(k+1)/8;
 rod(along(start),along(end),.052,iron);
 rod(along(start),along(end),.036,brassEdge,flat);
 let u=start+(1-t*3%1)*.081;
 rod(along(u),along(u+.031),.067,c,flat);
 rod(along(u),along(u+.031),.145,c,plume);
 orb(...along(u),.077,.077,.077,0xeaffff,flat)
 }
 let tip=along(1),base=along(Math.max(.04,1-.77/Math.max(.01,len)));
 rod(base,tip,.123,ivory,mat,spike);orb(...base,.097,.097,.097,c,flat)
 }
 // The lodged sword is a world-space render, independent of the owner
 // and their view. Reuse the actual Fang mesh and keep distant instances cheap.
 for(const f of w.fangs){
 if(Math.hypot(p.x-f.a.x,p.y-f.a.y,p.z-f.a.z)>75)continue;
 const owner=w.players[f.owner];
 if(owner)fang({...owner,role:0,brace:0,strike:0},false,{a:f.a,b:f.b,active:false},true)
 }
 for(let s of w.sentries){
 const tint=team(s.team),base=new T.Matrix4().makeRotationX(Math.PI/2).setPosition(s.x,s.y,s.z);
 const head=new T.Matrix4().makeTranslation(s.x,s.y+.92,s.z).multiply(new T.Matrix4().makeRotationY(-s.yaw)).multiply(new T.Matrix4().makeRotationX(Math.PI/2+s.pitch)).multiply(new T.Matrix4().makeTranslation(0,0,.92));
 if(!god&&Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z)<40){
 for(let a of armory(16).meshes)stash.push({geo:a.geo,material:a.material,color:0xffffff,m:a.moving?head:base});
 const eye=new V(0,-.204,-.953).applyMatrix4(head);
 orb(eye.x,eye.y,eye.z,.174,.098,.138,tint,flat)
 }else part(s.x,s.y+.61,s.z,.46,1.14,.46,iron,mat,cyl);
 orb(s.x,s.y+.622,s.z,.307,.077,.307,tint,flat)
 }
 // Advance at render speed, including between network snapshots.
 for(let [key,age] of vibratingSpears){
 if(age+dt>=.8)vibratingSpears.delete(key);
 else vibratingSpears.set(key,age+dt)
 }
 for(let s of w.spears){
 let y=s.y+Math.pow(Math.max(0,s.wait),1.3)*100;
 const tilt=.023*Sim.spearFlex(vibratingSpears.get(s.serial)||0);
 skyspear(s,y,tilt);
 }
 for(let m of clouds)if(m.visible&&(m.material.uniforms.age.value+=dt*m.userData.rate)>1)m.visible=false;
 drawStream(dt);wake(p,dt);muzzleLamp.intensity*=Math.exp(-20*dt);drawRails(p,dt);
 spall.advance(dt,god);
 // A short, irregular leak from under the hatch rim. Attach to the cell
 // so a layer collapse never leaves an emitter hanging in empty space.
 for(let i=crushDrips.length-1;i>=0;i--){
 const d=crushDrips[i],cell=w.cellById.get(d.cell);
 d.age+=dt;
 if(!cell||d.age>4.2){crushDrips.splice(i,1);continue}
 const y=(cell[2]+1)*Sim.H-Sim.Room.cross.T-.025;
 if(god||Math.hypot(p.x-d.x,p.y-y,p.z-d.z)>38){d.next=d.age;continue}
 if(d.age>=d.next){
 spray.drip([d.x+(rand()-.5)*.11,y,d.z+(rand()-.5)*.11],d.form,y-Sim.H+.52);
 d.next=d.age+.07+.14*rand()+d.age*.035
 }
 }
 spray.advance(dt,god);
 if(effects.length>480)effects.splice(0,effects.length-480);
 for(let f of effects){
 if(f.from){
 let a=f.life/.065,start=f.from.map((v,i)=>v+(f.to[i]-v)*.11*(1-a));
 rod(start,f.to,.064*a,f.c,plume);
 rod(start,f.to,.019*Math.sqrt(a),f.c,flat);
 rod(start.map((v,i)=>v+.82*(f.to[i]-v)),f.to,.034*a,ivory,flat)
 }else{f.vel[1]-=18*dt;let end=f.pt.map((v,i)=>v+dt*f.vel[i]);fleck(end.map((v,i)=>v-f.vel[i]*.032),end,.021,f.c,Math.min(1,f.life*9));f.pt=end}
 f.life-=dt
 }effects=effects.filter(f=>f.life>0);
 const bob=cinematic?0:p.step*1.45;
 impactLight.intensity*=Math.exp(-24*dt);
 if(!cinematic){
 camera.near=.099;
 let speed=Math.min(1,Math.hypot(p.vx,p.vz)/8.5);
 let motion=settings.motion?1:0;
 // Roll around the viewing axis so the reticle stays on the firing ray.
 bank+=((p.wall&&!god&&!p.dead?Sim.wallSide(p):0)-bank)*(1-Math.exp(-dt*12));
 zoom+=(speed-zoom)*(1-Math.exp(-7*dt));
 ads+=((u.ads?1:0)-ads)*(1-Math.exp(-19*dt));
 kick*=Math.exp(-20*dt);hit*=Math.exp(-9*dt);
 if(lastVy<-6&&p.ground)fall=Math.min(.23,-lastVy*.01);lastVy=p.vy;fall*=Math.exp(-11*dt);
 sway+=((p.crouch?.64:0)-sway)*(1-Math.exp(-20*dt));
 const viewYaw=p.yaw,viewPitch=p.pitch;
 if(!god&&!p.dead&&p.blade)fang(p,true);
 if(god){
 overview(w,dt,u);
 }else{
 // Ease the camera across the short threshold without delaying collision or aim.
 if(C&&previousFloor!==null&&p.ground&&!p.dead&&Math.abs(p.y-previousFloor-C.T)<.015)stepOffset=C.T;
 previousFloor=p.ground&&!p.dead?p.y:null;
 stepOffset*=Math.exp(-dt*20);
 camera.position.set(p.x,p.y+(p.dead?.38:1.58-sway)+motion*(Math.sin(bob*2)*.027*zoom-fall-stepOffset),p.z);
 let effort=p.blade&&p.strike?Math.sin(2*Math.PI*p.strike/Sim.bladeDuration(p.cut,p.role)):0;
 let nod=.019*effort,roll=effort*p.sxCut*.029,rush=0;
 if(p.blade&&p.role!==1&&!p.dead){
 const {wind,cock,drive,pull,sweep,brace}=Sim.fangMotion(p);
 // Let the shoulder settle behind the grip, then follow the blade through.
 roll=-.045*wind+.054*sweep*Math.sin((p.strike-9)*.157)-.017*brace+.019*drive;
 nod=.011*wind+.018*cock-.013*drive-.017*sweep*Math.sin((p.strike-8)*.21);
 rush=4.2*pull+1.3*sweep-1.6*wind;
 camera.position.y-=motion*(.048*wind+.046*drive+.027*sweep)
 }
 camera.rotation.set(viewPitch+motion*(kick*.009+nod+hitPitch*hit),-viewYaw,p.dead?-.39:motion*(bank*.127*(1-.72*ads)+hit*hitRoll-.024*u.x*zoom+.004*Math.sin(bob)*zoom+roll),'YXZ');
 camera.fov=settings.fov-ads*(Sim.gunType(p)===4&&!p.blade?settings.fov*.65:24)+motion*(zoom*4+Math.abs(bank)*2+rush)
 }
 if(judged)judgementView(judged,w.verdict);
 else if(!p.dead)lastDeath=null;
 else if(p.dead<=Sim.reverseSeconds&&lastDeath)fatalView(p.dead);
 projectVerdict(w,god?topView:camera,ceremonyClock);
 }else tribunal.hide();
 drawFields(dt);
 camera.updateProjectionMatrix();flush();renderer.clear();wasKeeper=god;
 if(cities.length){
 camera.updateMatrixWorld();
 cityFrustum.setFromProjectionMatrix(cityProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 cities[0].visible=!god&&cityFrustum.intersectsBox(breach);
 reflectSea(cities[0]);
 cities[1].visible=!god
 }
 lava.material.uniforms.overview.value=god?1:0;shore.visible=!god&&p.y<100;sconceLights.visible=!god;
 if(god){scene.fog.density=.0007;renderer.clippingPlanes=cutaway;scene.background.set(0x101923)}
 sceneryLOD(god?topView:camera,god);
 const elevation=god?topView.position.y:camera.position.y;
 lava.geometry=god||elevation>100*detailRange.value?lavaFlat:elevation>40*detailRange.value?lavaMid:lavaClose;
 ceremony.update(t,canvas.height,settings.quality*qualityFactor,!god,elevation);
 const drawing=profile?performance.now():0;
 renderer.render(scene,god?topView:camera);
 if(profile){
  profile.scene=drawing-begin-profile.rooms;profile.draw=performance.now()-drawing;
  profile.x=camera.position.x;profile.y=camera.position.y;profile.z=camera.position.z;
  profile.fallen=fallen.length;profile.near=nearRooms.length;profile.far=farRooms.count;
  profile.calls=renderer.info.render.calls;profile.triangles=renderer.info.render.triangles;
  profile.programs=renderer.info.programs.length
 }
 if(!god)refract();
 if(god){renderer.clippingPlanes=[];scene.fog.density=.0108;scene.background.set(sky)}
 if(cinematic)return;
 if(!god&&!p.dead&&!p.blade&&!p.observer&&!settings.hideWeapon){
 let type=Sim.gunType(p);
 if(model!==p.form+':'+type){model=p.form+':'+type;weapon(p.form,type)}
 if(type===7&&w.hooks.some(h=>h.owner===p.id&&h.reel))rotor.rotation.z+=dt*8;
 if(type===3)rotor.rotation.z+=dt*(p.spin?Sim.spiralStats(p.spin).rpm*Math.PI/60:.62);
 if(breech){
 // Reverse the loader on an early release. Live charge always follows the
 // predicted player ticks, including corrections and a fresh trigger press.
 feedTicks=p.heavy>0?p.heavy:p.heavy<0||p.cd>0||p.load?0:Math.max(0,Math.min(Sim.missile.locks[Sim.missile.locks.length-1],feedTicks)-dt*755);
 breech(p,feedTicks)
 }
 if(type===5&&p.heavy>0)flash.intensity=.14+1.78*p.heavy/Sim.warhead.ticks;
 if(type===4&&p.rail)flash.intensity=.08+1.6*p.rail/Sim.railTicks;
 muzzle.visible=flashAge>0;
 if(muzzle.visible){
 muzzle.scale.setScalar((.52+flashAge*6.8)*(ads?.54:1)*(type===3?.55+.38*p.spin/90:1));
 muzzle.rotation.z=twist*(type===1?.5:4);flare.material.rotation=twist*.6;flare.material.opacity=Math.min(.84,flashAge*14)*(ads?.33:1)*(type===3?.61:type===2?.52:1)
 }
 let impulse=kick*[1,1.45,.74,.57+p.spin*.005,2.4,1.8,1.52,1.25][type];
 let load=Math.sin(Math.PI*p.load/1.55);
 gun.position.set(.336*(1-ads)+Math.sin(bob)*.017*zoom*(1-ads),-.309+.082*ads+.014*zoom*Math.sin(bob*2)*(1-ads)-.16*load,-.35+.19*ads+.073*impulse);
 gun.rotation.set(impulse*.104*(1-.88*ads)+.024*zoom*(1-ads)-.36*load,.072*(1-ads),-.42*load+.024*Math.sin(bob)*zoom+twist*.09*impulse);
 if(breech){
 const tilt=Math.max(ease(feedTicks/32),ease((p.cd-2.06)/.28));
 gun.position.x+=.104*tilt;gun.position.z+=.048*tilt;gun.rotation.y+=.078*tilt
 }
 eye.aspect=camera.aspect;eye.updateProjectionMatrix();renderer.clearDepth();renderer.render(hands,eye)
 }
 if(w.tutorial)updateCradle?.prison(renderer,w.t,w.t-w.tutorial.time,camera.aspect);
 flashAge-=dt;flash.intensity*=Math.exp(-48*dt)
}

// Pick a point on the visible build volume through the orbit camera. Clip off
// the foreground galleries exactly as overview does, then trace the actual hull.
const pickRay=new T.Raycaster(),pickBounds=new T.Box3(),pickEntry=new V();
function spearPoint(x,y){
 if(!wasKeeper)return null;
 pickRay.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},topView);
 const ray=pickRay.ray,r=Sim.R-.002;
 pickBounds.min.set(-r,Sim.lavaY,-r);pickBounds.max.set(r,world.spearHeight(),r);
 if(!ray.intersectBox(pickBounds,pickEntry))return null;
 const v=ray.direction;
 if(v.y>=-.01)return null;
 let max=(Sim.lavaY-pickEntry.y)/v.y;
 let d=world.blockRay(pickEntry,v,max);
 let X=pickEntry.x+d*v.x,Z=pickEntry.z+d*v.z;
 if(Math.abs(X)>Sim.R||Math.abs(Z)>Sim.R)return null;
 return [X,Z]
}
function project(x,y,z){origin.set(x,y,z).project(wasKeeper?topView:camera);return origin.z>1||origin.z< -1?null:[(origin.x+1)*innerWidth/2,(1-origin.y)*innerHeight/2]}
function dispose(){
 tribunal.dispose();updateCradle?.dispose();
 if(lance){lance.geo.dispose();for(let key of ['map','normalMap','emissiveMap'])if(lance.material[key])lance.material[key].dispose();lance.material.dispose()}
 for(let g of effigyLevels)g.dispose();
 fossilMap.dispose();chronicle.dispose();
 for(const city of cities)city.material.uniforms.vista.value.dispose();
 if(seaTarget)seaTarget.dispose();
 for(let tex of [relicColor,relicNormal,relicMR])if(tex)tex.dispose();
 for(let g of garments.values())g.dispose();
 relicShell.dispose();biolight.dispose();bladeMat.dispose();dome.dispose();
 fluxShell.dispose();induction.dispose();weaponMetal.dispose();weaponLight.dispose();for(let kit of arsenal.values())for(let a of kit.meshes)a.geo.dispose();if(copy)copy.dispose();heatSheet.material.dispose();heatSheet.geometry.dispose();plume.dispose();pressure.dispose();aura.dispose();gleam.dispose();if(flare){flare.material.map.dispose();flare.material.dispose()}scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});hands.traverse(o=>{if(o.isInstancedMesh)o.dispose()});mosaicMap.dispose();tex.dispose();for(let g of [lavaClose,lavaMid,lavaFlat])if(g!==lava.geometry)g.dispose();furnace.dispose();flecks.dispose();field.dispose();for(let m of [shrine,paving,masonry]){m.map.dispose();if(m.normalMap)m.normalMap.dispose()}for(let t of [engraving,etched])if(t)t.dispose();glyphMap.dispose();glowTex.dispose();renderer.dispose()}
// Compile a representative bay against the actual arena lights during load.
// Turning to face the banquet no longer creates its material programs at once.
yield;
renderer.compile?.(sampleFeast,camera,scene);
renderer.compile?.(spall.mesh,camera,scene);
renderer.compile?.(spray.mesh,camera,scene);
// Prepare the variants measured on first sight of a pennant, a Cradle,
// the lava or a new weapon effect. Compile against the main scene's
// lighting with the same instancing and colour attributes used in play.
if(renderer.compile){
 const warm=new T.Group();
 for(const {mesh} of standards){
  if(warm.children.some(m=>m.material===mesh.material))continue;
  const sample=new T.InstancedMesh(mesh.geometry,mesh.material,1);
  sample.setColorAt(0,tmp);warm.add(sample)
 }
 warm.add(new T.Mesh(lava.geometry,lava.material));
 lifts[0].traverse(m=>{
  if(m.isMesh&&m.name.startsWith('Vault '))warm.add(new T.Mesh(m.geometry,m.material))
 });
 for(const [geo,material] of [[plane,wardSurface],[ionSheet,ions],[cyl,armor],
   ...armory(13).meshes.map(m=>[m.geo,m.material])]){
  const sample=new T.InstancedMesh(geo,material,1);
  sample.setColorAt(0,tmp);warm.add(sample)
 }
 renderer.compile(warm,camera,scene);
 for(const sample of warm.children)if(sample.isInstancedMesh)sample.dispose()
}
function title(shot,dt){
 camera.position.set(shot.x,shot.y,shot.z);
 camera.rotation.set(shot.pitch,-shot.yaw,0,'YXZ');
 camera.fov=shot.fov;camera.near=.15;
 camera.setViewOffset(innerWidth,innerHeight,-innerWidth*shot.shift,0,innerWidth,innerHeight);
 frame({...shot,id:-2},dt,null,true)
}
function finishTitle(){
 camera.clearViewOffset();camera.fov=settings.fov;camera.near=.099;
 qualityFactor=settings.adaptive&&world.players.length>30?.8:1;
 roomFocus=null;hatchMotion.clear();settledLeaves=-1;shown=[];
 wakes.clear();roundPaths.clear();ceremony.reset();clearImpacts();resize()
}
function clearImpacts(){
 stream.length=sparks.length=0;muzzleLamp.intensity=0;
 crushDrips.length=ripples.length=eruptions.length=beams.length=effects.length=flashes.length=0;impactLight.intensity=0;spall.clear();spray.clear()
}
return {adapt,finale,title,finishTitle,memory:()=>CaptureMemory(T,renderer,settings.motion,relicColor,relicNormal),fatal:()=>lastDeath?.shooter?'SHOT ORIGIN':lastDeath&&lastDeath.lava?'LAVA':lastDeath&&lastDeath.info&&lastDeath.info[0]>=0?'KILL SHOT':'IMPACT',frame,resize,event,project,spearPoint,dispose,discharge,zoomBoard,clearImpacts}
}


// One seamless, mipmapped material tile shared by the banquet guests.
// RG stores slopes, B stores the ochre-to-ivory weathering field and
// A distinguishes mineral crust, bare bone and remnants of gold leaf.
function fossilTile(T){
 const N=256,size=N*N,mask=N-1;
 const at=(x,y)=>(x&mask)+N*(y&mask);
 const h=new Float32Array(size),wear=new Float32Array(size),vein=new Float32Array(size);
 let seed=0x5bad27;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // Tile the lattice itself. Fine directional grain runs along old growth bands.
 function octave(field,w,d,amplitude){
 const grid=Float32Array.from({length:w*d},()=>2*random()-1);
 for(let y=0;y<N;y++){
 let t=y*d/N,j=Math.floor(t);t-=j;t=t*t*(3-2*t);
 const row=j*w,next=(j+1)%d*w;
 for(let x=0;x<N;x++){
 let u=x*w/N,i=Math.floor(u);u-=i;u=u*u*(3-2*u);
 const k=(i+1)%w;
 field[x+y*N]+=amplitude*((1-t)*((1-u)*grid[row+i]+u*grid[row+k])+t*((1-u)*grid[next+i]+u*grid[next+k]))
 }
 }
 }
 for(const [w,d,value] of [[4,3,.28],[8,7,.21],[19,12,.13],[42,26,.074],[116,28,.062],[128,128,.04]])octave(wear,w,d,value);
 octave(vein,4,6,.45);octave(vein,16,14,.18);octave(vein,64,52,.065);
 for(let i=0;i<size;i++){
 const crust=Math.max(0,vein[i]-.16);
 h[i]=.74*wear[i]+crust*1.1+(random()-.5)*(.092+.78*crust);
 wear[i]+=.77+(random()-.5)*.11;
 vein[i]=.47-.95*crust
 }
 // Cavities have dark floors and a narrow raised rim. Larger pores cluster
 // beside the mineral deposits. Wrap every stamp across both seams.
 function pit(x,y,r,depth,gilt){
 for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
 const q=((x-i)**2+(y-j)**2)/(r*r);
 if(q>=1)continue;
 const b=at(i,j),v=depth*(1-q);
 h[b]-=v*(1-2*q);wear[b]-=v*.84;
 if(gilt&&q>.12&&q<.74&&wear[b]>.33)vein[b]=.99
 }
 }
 for(let i=0;i<3200;i++){
 const x=random()*N,y=random()*N;
 pit(x,y,.76+random()**4*(vein[at(x,y)]<.41?2.36:1.55),.32+random()*.73,false)
 }
 // Branching shrinkage fractures. A few have been patched with beaten gold.
 function crack(x,y,a,n,r,gilt){
 for(let j=0;j<n;j++){
 pit(x,y,r*(1.16-.46*j/n),.53,gilt);
 if(n>24&&random()<.038)crack(x,y,a+(random()<.5?1:-1)*.86,14,.92,false);
 a+=(random()-.5)*.48;x+=Math.cos(a);y+=Math.sin(a)
 }
 }
 for(let i=0;i<13;i++)crack(random()*N,random()*N,random()*Math.PI*2,42+random()*62,1.05+random()*.88,i%4===0);
 const bytes=new Uint8ClampedArray(size*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const i=at(x,y);
 bytes[i*4]=128+106*(h[at(x-1,y)]-h[at(x+1,y)]);
 bytes[i*4+1]=128+106*(h[at(x,y-1)]-h[at(x,y+1)]);
 bytes[i*4+2]=255*wear[i];bytes[i*4+3]=255*vein[i]
 }
 const tile=new T.DataTexture(new Uint8Array(bytes.buffer),N,N);
 tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.generateMipmaps=true;
 tile.minFilter=T.LinearMipmapLinearFilter;tile.magFilter=T.LinearFilter;tile.needsUpdate=true;
 return tile
}
// Project in the moving rack's frame. The pattern continues across rib
// segments without requiring UVs on the three decimated Atlach meshes.
function fossilFinish(material,tile,normals){
 material.customProgramCacheKey=()=>normals?'fossil-relief':'fossil-flat';
 material.onBeforeCompile=shader=>{
 shader.uniforms.fossilTile={value:tile};
 shader.vertexShader='varying vec3 vFossil;\n'+shader.vertexShader.replace('#include <project_vertex>',`
 vec3 fossilPos=transformed;
 #ifdef USE_INSTANCING
 fossilPos=(instanceMatrix*vec4(fossilPos,1.)).xyz;
 #endif
 vFossil=(mat3(modelMatrix)*fossilPos+vec3(modelMatrix[3].x,0.,modelMatrix[3].z))*.48;
 #include <project_vertex>`);
 shader.fragmentShader='varying vec3 vFossil; uniform sampler2D fossilTile;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 // Ease the patina into the same base colour and finish used by distantFeast.
 float relief=1.-smoothstep(7.,13.,length(vViewPosition));
 vec3 boneN=normal*mat3(viewMatrix);
 vec3 bw=boneN*boneN;bw*=bw;bw/=max(.001,bw.x+bw.y+bw.z);
 vec4 fxBone=texture2D(fossilTile,vFossil.yz);
 vec4 fyBone=texture2D(fossilTile,vFossil.zx);
 vec4 fzBone=texture2D(fossilTile,vFossil.xy);
 vec4 boneTex=fxBone*bw.x+fyBone*bw.y+fzBone*bw.z;
 float gild=smoothstep(.555,.89,boneTex.a);
 float salt=1.-smoothstep(.19,.46,boneTex.a);
 float chalk=smoothstep(.05,.97,boneTex.b);
 vec3 boneTone=mix(vec3(.12,.054,.027),vec3(1.33,1.32,1.25),chalk);
 boneTone=mix(boneTone,vec3(.39,.66,.57)*(.58+.48*chalk),salt*.74);
 vec3 baseBone=diffuseColor.rgb;
 diffuseColor.rgb*=mix(boneTone,vec3(1.63,.88,.29),gild);
 diffuseColor.rgb=mix(baseBone,diffuseColor.rgb,relief);
 ${material.isMeshStandardMaterial?`
 roughnessFactor=mix(.94-.28*chalk+.04*salt,.33,gild);
 metalnessFactor=mix(.018,.83,gild);
 roughnessFactor=mix(.82,roughnessFactor,relief);
 metalnessFactor=mix(.025,metalnessFactor,relief);`:''}
 ${normals?`
 vec2 sxBone=fxBone.rg*2.-1.00392,syBone=fyBone.rg*2.-1.00392,szBone=fzBone.rg*2.-1.00392;
 vec3 slope=vec3(0.,sxBone)*bw.x+vec3(syBone.y,0.,syBone.x)*bw.y+vec3(szBone,0.)*bw.z;
 normal=normalize(normal+mat3(viewMatrix)*(slope-boneN*dot(slope,boneN))*.76*relief);`:''}`);
 };
 return material
}
// Intersect the authoritative rail segment, not the offset muzzle trail.
// The fixed prefix contains the galleries, piers, parapets and stone sills.
// Player-built rooms, combatants and moving lifts never enter this query.
function railCuts(Sim,world,walls,start,end){
 const [x,y,z]=start,o={x,y,z},b={x:end[0],y:end[1],z:end[2]};
 const dx=b.x-x,dy=b.y-y,dz=b.z-z,len=Math.hypot(dx,dy,dz);
 if(len<.001)return [];
 const v={x:dx/len,y:dy/len,z:dz/len},back={x:-v.x,y:-v.y,z:-v.z};
 const hit={},spans=[],cuts=[];
 let limit=len+.0001,wall;
 for(const panel of walls){
 const a=Sim.ray(o,v,panel,limit,hit);
 if(a>0&&a<limit){limit=a;wall=hit.normal}
 }
 for(let i=0;i<world.fixedCount;i++){
 const box=world.boxes[i];
 if(Math.max(y,b.y)<box.y-box.h||Math.min(y,b.y)>box.y)continue;
 const a=Sim.ray(o,v,box,limit,hit);
 if(a>=limit)continue;
 const enter=hit.normal,exit=len-Sim.ray(b,back,box,len+.0001,hit);
 if(exit>a+.001)spans.push({a,enter,exit,leave:hit.normal})
 }
 function add(t,n,outer=false){
 if(t>.001)cuts.push({x:x+t*v.x,y:y+t*v.y,z:z+t*v.z,n,outer})
 }
 // Merge touching solids. A joint inside a parapet has no exposed face.
 spans.sort((a,b)=>a.a-b.a);
 for(let i=0;i<spans.length;i++){
 let span=spans[i];
 add(span.a,span.enter);
 while(i+1<spans.length&&spans[i+1].a<=span.exit+.015){
 const next=spans[++i];if(next.exit>span.exit)span=next
 }
 if(span.exit<Math.min(limit,len)-.001)add(span.exit,span.leave)
 }
 if(wall)add(limit,wall,true);
 return cuts
}

// One opaque, instanced batch. A chipped five-sided flake has two uneven
// fracture surfaces. The outer edge catches more light than the inner ridges.
function railDebris(T,Sim,world,scene,walls,random=Math.random){
 const rim=[[-.34,-.46,0],[.09,-.36,0],[.48,-.17,0],[.18,.61,0],[-.40,.07,0]];
 const positions=[],corners=[];
 for(const side of [1,-1])for(let i=0;i<rim.length;i++){
 const a=rim[i],b=rim[(i+1)%rim.length];
 positions.push(...(side>0?a:b),...(side>0?b:a),-.09*side,-.13,.14*side);
 corners.push(1,0,0,0,1,0,0,0,1)
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('corner',new T.Float32BufferAttribute(corners,3));
 geometry.computeVertexNormals();
 const shader=new T.ShaderMaterial({
 vertexShader:`
 attribute vec3 corner;
 varying vec3 edge,N,eye;
 varying float heat;
 void main(){
 mat3 m=mat3(instanceMatrix);
 vec3 scale2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
 N=normalize(m*(normal/max(scale2,vec3(.0000001))));
 vec4 p=instanceMatrix*vec4(position,1.);
 eye=cameraPosition-p.xyz;edge=corner;heat=instanceColor.r;
 gl_Position=projectionMatrix*viewMatrix*p;
 }`,
 fragmentShader:`
 varying vec3 edge,N,eye;
 varying float heat;
 void main(){
 vec3 v=normalize(eye),r=reflect(-v,N);
 float fresnel=pow(1.-clamp(dot(N,v),0.,1.),3.);
 vec3 px=edge/max(fwidth(edge),vec3(.0001));
 float lip=1.-smoothstep(.0,.94,px.z);
 float ridge=1.-smoothstep(.0,.55,min(px.x,px.y));
 float glint=pow(max(0.,dot(r,vec3(-.44,.78,.44))),18.);
 float skylight=smoothstep(.22,.96,r.y);
 float ember=smoothstep(.48,.98,-r.y);
 vec3 black=vec3(.026,.017,.056)+vec3(.06,.095,.135)*skylight;
 vec3 flash=mix(vec3(.54,.77,.96),vec3(1.,.51,.18),ember);
 vec3 col=black+flash*(.24*fresnel+.13*ember+.79*glint);
 col+=mix(flash,vec3(.71,1.,.32),heat)*(.14*ridge+.46*lip+.23*heat);
 gl_FragColor=vec4(mix(col,vec3(.137,.204,.251),smoothstep(25.,102.,length(eye))*.85),1.);
 }`
 });
 const cap=192,mesh=new T.InstancedMesh(geometry,shader,cap);
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3),3);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
 mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh);
 const pieces=[],pose=new T.Object3D();
 function strike(start,end,eye){
 const cuts=railCuts(Sim,world,walls,start,end);
 for(const p of cuts)p.distance=eye.distanceToSquared(p);
 // A vertical rail can traverse 33 gallery floors. Keep the final wall
 // impact and give the nearest exposed breaks the rest of the shot budget.
 cuts.sort((a,b)=>Number(b.outer)-Number(a.outer)||a.distance-b.distance);
 let budget=64;
 for(const p of cuts){
 if(!budget)break;
 const n=p.n,count=Math.min(budget,p.outer?26:14);
 budget-=count;
 for(let i=0;i<count;i++){
 const angle=i*2.4+random()*.5,speed=1+random()*4;
 const u=Math.cos(angle)*speed,v=Math.sin(angle)*speed;
 const out=1.4+random()*4,size=i<4?.27+random()*.23:.075+random()*.17;
 pieces.push({
 x:p.x+.045*n.x,y:p.y+.045*n.y,z:p.z+.045*n.z,
 vx:n.x?n.x*out:u,vy:n.y?n.y*out:v+1.5,vz:n.z?n.z*out:n.x?u:v,
 size,width:.34+random()*.68,spin:5+random()*13,angle,turn:0,age:0,life:1.55+random()*.68,bounced:false
 })
 }
 }
 if(pieces.length>cap)pieces.splice(0,pieces.length-cap)
 }
 function advance(dt,overview){
 if(!pieces.length)return;
 let count=0;
 for(const p of pieces){
 const old=p.y;
 p.age+=dt;p.turn+=dt*p.spin;p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=dt*(p.vy-10*dt);p.vy-=20*dt;
 if(p.age>=p.life||p.y<=Sim.lavaY)continue;
 // Check the local support only on a deck crossing. Shafts and open
 // ledges let flakes keep falling. On stone they skip once, then settle.
 const level=old<0?Sim.rimY:Math.floor(old/Sim.H)*Sim.H;
 if(p.y<=level&&old>level&&world.around(p,level).some(b=>!b.off&&b.y===level&&Sim.overlap(p,b,0))){
 if(p.bounced)continue;
 p.bounced=true;p.y=level+.035;p.vy*=-.29;p.vx*=.64;p.vz*=.64;p.spin*=.48;
 p.life=Math.min(p.life,p.age+.43)
 }
 const size=p.size*Math.min(1,(p.life-p.age)*3.6),a=p.turn;
 pose.position.set(p.x,p.y,p.z);pose.rotation.set(p.angle+a,.71*a,p.angle-.46*a);
 pose.scale.set(size*p.width,size,size);pose.updateMatrix();
 mesh.setMatrixAt(count,pose.matrix);mesh.instanceColor.setX(count,Math.max(0,1-2*p.age));
 pieces[count++]=p
 }
 pieces.length=mesh.count=count;mesh.visible=!overview&&count>0;
 if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 function clear(){pieces.length=mesh.count=0;mesh.visible=false}
 return {strike,advance,mesh,clear}
}
// Impact beads use the same camera-facing segment projection as sparks.
// Normal blending keeps blood dark against the lava. Sparks stay additive.
function bladeSpray(T,scene,rand,vertexShader,screenH,fleck){
 const material=new T.ShaderMaterial({
  uniforms:{screenH},vertexShader,transparent:true,depthWrite:false,side:T.DoubleSide,
  fragmentShader:`
  varying vec2 st;
  varying vec3 tint;
  varying float extent;
  void main(){
   float t=clamp(-st.x/max(.001,extent),0.,1.);
   float radius=mix(.93,.18,sqrt(t));
   vec2 local=vec2(max(max(st.x,-extent-st.x),0.),st.y)/radius;
   float r=length(local);
   float film=(1.-smoothstep(.59,1.,r))*(1.-.65*t);
   float spec=exp(-19.*dot(st-vec2(.17,.27),st-vec2(.17,.27)));
   vec3 ink=tint*(.42+.59*smoothstep(-1.,1.,local.y))+.45*spec;
   gl_FragColor=vec4(ink,film);
   #include <colorspace_fragment>
  }`
 });
 const limit=160,mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,limit);
 const motes=[],matrix=new T.Matrix4(),color=new T.Color();
 mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
 mesh.setColorAt(0,color);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.instanceColor.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 function strike(at,dir,form,thrust,distance){
  const machine=form===1,alien=form===2,far=distance>13;
  const drops=far?4:machine?7:thrust?13:21,hot=far?3:machine?18:7;
  if(motes.length+drops+hot>limit)motes.splice(0,motes.length+drops+hot-limit);
  for(let i=0;i<drops+hot;i++){
   const spark=i>=drops;
   const spread=spark?8:thrust?5.5:3.9,along=(spark?10:5.7)*(.3+.7*rand());
   const speed=thrust&&i%3===0?-along:along;
   motes.push({x:at[0],y:at[1],z:at[2],age:0,spark,
    vx:dir[0]*speed+(rand()-.5)*spread,vy:dir[1]*speed+rand()*spread-.67,vz:dir[2]*speed+(rand()-.5)*spread,
    size:spark?.012+rand()*.015:.014+rand()**2*.045,life:spark?.09+rand()*.18:.21+rand()*.31,
    tint:spark?(machine&&i%2?0x8be9ff:0xffac39):machine?0x172531:alien?(i%2?0x30ebbf:0x0883a9):(i%3?0xcb0c1e:0x740512)})
  }
 }
 function drip(at,form,floor){
 if(motes.length>=limit)motes.shift();
 motes.push({x:at[0],y:at[1],z:at[2],age:0,spark:false,
 vx:(rand()-.5)*.12,vy:-.16-rand()*.4,vz:(rand()-.5)*.12,
 size:.018+rand()*.026,life:1.04,floor,
 tint:form===1?0x172531:form===2?0x088b93:rand()<.5?0x980b17:0x590812})
 }
 function advance(dt,overview){
  if(!motes.length)return;
  let live=0,count=0;
  for(const s of motes){
   s.age+=dt;
   if(s.age>=s.life)continue;
   s.x+=dt*s.vx;s.z+=dt*s.vz;s.y+=dt*(s.vy-12*dt);s.vy-=24*dt;
   if(s.floor!==undefined&&s.y<s.floor)continue;
   motes[live++]=s;
   if(overview)continue;
   const age=s.age/s.life,fade=1-age*age,size=s.size*fade;
   if(s.spark){
    fleck([s.x-.026*s.vx,s.y-.026*s.vy,s.z-.026*s.vz],[s.x,s.y,s.z],size,age<.22?0xfff6dd:s.tint,fade*1.25);
    continue
   }
   const tail=Math.min(s.age,.032*fade+.004);
   matrix.set(s.vx*tail,size,0,s.x,s.vy*tail,0,0,s.y,s.vz*tail,0,0,s.z,0,0,0,1);
   mesh.setMatrixAt(count,matrix);mesh.setColorAt(count++,color.setHex(s.tint))
  }
  motes.length=live;mesh.count=count;mesh.visible=count>0;
  if(count)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 function clear(){motes.length=mesh.count=0;mesh.visible=false}
 return {mesh,strike,drip,advance,clear}
}
function skyspearMotion(t){
 const ease=n=>{const x=Math.min(1,Math.max(0,n));return x*x*(3-2*x)};
 return ease(t/.135)*(1-ease((t-.75)/1.07))*(.86+.14*Math.cos(t*7))
}
if(typeof module!=='undefined')module.exports={fossilFinish,railCuts,railDebris,bladeSpray,skyspearMotion};
