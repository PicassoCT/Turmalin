'use strict';
// Static geometry in metres. The side city faces out along its local +Z,
// the second city is hung upside down. Each district is a single batch.
const Ruins=(()=>{
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin;
 function randomSource(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 function batch(T){
 const pos=[],inks=[],index=[];
 function vertex(p,ink,kind){
 pos.push(...p);inks.push((ink>>16)/255,(ink>>8&255)/255,(ink&255)/255,kind)
 }
 function face(a,b,c,d,ink,kind=0){
 const n=pos.length/3;
 vertex(a,ink,kind);vertex(b,ink,kind);vertex(c,ink,kind);
 index.push(n,n+1,n+2);
 if(d){vertex(d,ink,kind);index.push(n,n+2,n+3)}
 }
 function ring(a,b,ink,kind=0){
 for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face(a[i],a[j],b[j],b[i],ink,kind)}
 }
 function tube(path,width,ink,count=5,kind=0){
 let last,axis=new T.Vector3(0,0,1);
 for(let i=0;i<path.length;i++){
 const v=new T.Vector3(...path[Math.min(path.length-1,i+1)]).sub(new T.Vector3(...path[Math.max(0,i-1)])).normalize();
 if(Math.abs(axis.dot(v))>.985)axis.set(0,1,0);
 axis.addScaledVector(v,-axis.dot(v)).normalize();
 const across=new T.Vector3().crossVectors(v,axis);
 const r=typeof width==='number'?width:width[i],row=[];
 for(let k=0;k<count;k++){
 const t=k*tau/count;
 row.push(new T.Vector3(...path[i]).addScaledVector(axis,r*cos(t)).addScaledVector(across,r*sin(t)).toArray())
 }
 if(last)ring(last,row,ink,kind);last=row
 }
 }
 function mesh(material){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('pigment',new T.Float32BufferAttribute(inks,4));
 g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
 return new T.Mesh(g,material)
 }
 return {face,ring,tube,mesh}
 }
 function district(T,roof,field,basalt,clock){
 const random=randomSource(roof?71830:4166),b=batch(T);
 const slate=0x304349,bronze=0x946549,light=0xe6a24d,jade=0x51c4af;
 // Leaning mortuary towers. Each shell steps back around a broken crown.
 function spire(x,z,y,h,r,lean,fine){
 const n=fine?8:5,angle=random()*tau,tilt=(random()-.5)*.24;
 const point=(u,t,size)=>[x+lean*t+cos(u)*size*r,y+t*h,z+t*h*tilt+sin(u)*size*r];
 const row=(t,w,rag=0)=>Array.from({length:n},(_,i)=>point(angle+i*tau/n,t-random()*rag,w));
 const stone=[0x304345,0x243b3a,0x425452,0x44464b][Math.floor(random()*4)];
 let prev=row(0,1.14);
 const outline=fine?[[.14,1],[.17,.82],[.70,.69],[.73,.79],[.76,.66],[.82,.64],[.83,.43],[1,.31]]:[[.67,.66],[.74,.8],[.8,.52],[1,.25]];
 for(const [t,w] of outline){
 const next=row(t,w,t===1?.14:0);
 b.ring(prev,next,t===.76||t===.74?bronze:stone);prev=next
 }
 for(let i=0;i<n;i++){
 const u=angle+i*tau/n;
 if(fine){
 const end=.77+.31*random(),prong=[point(u,.02,1.46),point(u,.19,.95),point(u,.68,.746),point(u,end,.61),point(u,end+.06,.35)];
 b.tube(prong,[r*.14,r*.1,r*.084,r*.056,.015],i%3?slate:bronze,4);
 if(random()<.63)b.tube([point(u,.34,.946),point(u,.65,.84)],[.044,.019],light,3,1)
 }
 if(random()>.64)continue;
 const a=.27+.36*random(),w=.085;
 const slit=(t,off)=>point(u+Math.PI/n+off,t,(.87-t*.23)*cos(Math.PI/n));
 b.face(slit(a,-w),slit(a,w),slit(a+.068,w),slit(a+.068,-w),random()>.42?light:jade,1)
 }
 }
 function bridge(x,z,y,span,count,broken=-1){
 for(let i=0;i<count;i++){
 const a=x+i*span,h=span*.42;
 const post=a=>b.tube([[a,-7,z],[a,y-h,z],[a,y,z]],[span*.12,span*.061,span*.073],slate,6);
 post(a);if(i===count-1)post(a+span);
 const pt=(t,r)=>[a+span*(.5+.5*r*cos(t)),y-h+h*r*sin(t),z];
 for(let k=0;k<12;k++){
 if(i===broken&&k>2&&k<10)continue;
 const t=k*Math.PI/12,t2=t+Math.PI/12;
 b.face(pt(t,.92),pt(t,1.067),pt(t2,1.067),pt(t2,.92),k%4?slate:bronze);
 b.face(pt(t,1.06),[pt(t,1)[0],y+.2,z],[pt(t2,1)[0],y+.2,z],pt(t2,1.06),0x2d3e42)
 }
 if(i!==broken)b.tube([[a,y+.27,z],[a+span,y+.27,z]],.16,bronze,4)
 }
 }
 function halo(x,y,z,r,flat,phase,gaps){
 const p=(a,t,d)=>[x+cos(a)*r*t,y+(flat?d:sin(a)*r*t),z+(flat?sin(a)*r*t:d)];
 for(let i=0;i<64;i++){
 if(gaps&&((i>=8&&i<14)||(i>32&&i<36)||i===49))continue;
 const a=i*tau/64+phase,c=a+tau/64-.002;
 b.face(p(a,.90,0),p(c,.90,0),p(c,1,0),p(a,1,0),i%4?slate:bronze);
 b.face(p(a,.9,0),p(c,.9,0),p(c,.9,-.38),p(a,.9,-.38),bronze);
 b.face(p(a,.867,.11),p(c,.867,.11),p(c,.876,.11),p(a,.876,.11),jade,1);
 if(i%4===0)b.face(p(a-.026,.96,.04),p(a+.026,.96,.04),p(a,i%8?1.09:1.21,.04),null,bronze)
 }
 }
 if(!roof){
 // A flooded trench opens out between the broken aqueduct and the far citadel.
 b.face([-180,-45,-136],[180,-45,-136],[180,140,-136],[-180,140,-136],0x142727,3);
 b.face([-170,-2.36,0],[170,-2.36,0],[170,-2.36,-140],[-170,-2.36,-140],0x124247,2);
 for(let row=0;row<4;row++)for(let i=-9;i<=9;i++){
 const x=i*7+(random()-.5)*7,z=-98+row*18-random()*7;
 spire(x,z,-6,9+(4-row)*random()*10,1.65+random()*3,(random()-.5)*9,false)
 }
 halo(7,21,-57,16,false,.25,true);
 for(const [x,z,h,r,lean] of [[-13,-35,31,4,-5],[-5,-31,17,2,2],[5,-34,29,3.54,2],[14,-36,38,3,-4],[23,-27,22,4,4],[33,-40,34,6,6],[1,-19,11,2,-1],[17,-16,16,2.4,-3],[-7,-13,15,2,-3]])spire(x,z,-6,h,r,lean,true);
 bridge(-38,-26,7.4,8,10,5);bridge(-12,-11,2.7,6,8,2);
 for(let i=0;i<32;i++){
 const x=-55+i*3.7,z=-18-random()*75;
 b.tube([[x,94,z],[x,62,z],[x+2,29+random()*36,z+5]],[10,5,.075],0x233434,6)
 }
 // The missing wall panels leave an irregular split with several metres
 // of exposed, folded basalt. Coordinates match the 16 m shrine courses.
 const left=[6,1,-1,-5,-3,-5,-3,1,-2,3,1,6,4,9,7,10,11];
 const right=[6,13,16,20,17,18,21,17,20,15,18,15,17,12,15,13,11];
 for(const side of [-1,1]){
 const edge=side<0?left:right;
 let last;
 for(let j=0;j<edge.length;j++){
 const y=-9+3*j,x=edge[j],r=random();
 const rim=[[side<0?-8:24,y,.1],[x+side*(1.15+r),y,.41+r*.8],[x,y,-.4+r*.36],[x+side*(1.2+r),y,-3],[x+side*2.6,y,-5.7]];
 if(last)for(let k=1;k<rim.length;k++)b.face(last[k-1],last[k],rim[k],rim[k-1],k===3?0x766354:0x514c4d);
 if(j>0&&j<16){
 const a=[x+side*.47,y+.1,.33],tip=[x-side*(.27+r),y-1-r,-.18];
 b.tube([a,tip],[.66,.018],0x4c4946,5);
 if(r>.5)b.tube([[x+side*.4,y,.42],[x+side*.5,y-1.6,.38],[x+side*.4,y-2.7,-.02]],[.05,.045,.009],bronze,4)
 }
 last=rim
 }
 }
 }else{
 // Tendrils from the eye reach between the towers. The furrows use
 // the district material so distance fog doesn't flatten them out.
 for(let k=0;k<11;k++){
 const path=[],width=[];
 for(let i=0;i<=30;i++){
 const t=i/30,r=7+t*(k%2?25:32),a=tau*k/11+.79*sin(t*4.3+.23*k);
 path.push([r*cos(a),15+14*t+sin(t*7+k)*4,r*sin(a)]);
 width.push((1-t)*1.48+.034)
 }
 b.tube(path,width,0x4a2d32,8);
 b.tube(path.map(([x,y,z],i)=>[x,y+width[i]*.95,z]),width.map(r=>r*.083),bronze,4)
 }
 // Hollow copper ribs hold the three concentric avenues apart.
 for(let i=0;i<24;i++){
 const a=i*tau/24;
 const p=(r,h,phi)=>[r*cos(a+phi),h,r*sin(a+phi)];
 const arch=[];
 for(let j=0;j<11;j++){
 const t=j/10;
 arch.push(p(19+t*30,26-13*sin(t*Math.PI),.18*sin(Math.PI*t)))
 }
 b.tube(arch,.68,slate,6);b.tube(arch.map(([x,y,z])=>[x,y+.64,z]),.095,bronze,4)
 }
 // Broken concentric avenues hang from a cavern roof 351 m above the datum.
 b.face([-92,0,-94],[92,0,-94],[92,0,94],[-92,0,94],0x162733,4);
 for(let j=0;j<3;j++){
 const n=[11,21,32][j],rad=[15,32,49][j];
 for(let i=0;i<n;i++){
 const a=(i+.45)*tau/n+j*.42,r=rad+random()*5;
 const x=cos(a)*r,z=sin(a)*r,h=14+random()*(j===1?35:25);
 spire(x,z,0,h,1.6+random()*2.9,-x*.17+(random()-.5)*5,j===1||i%4===0)
 }
 halo(0,5+j*3,0,rad+4,true,.45*j,true)
 }
 for(let i=0;i<4;i++){
 const a=i*tau/4,s=sin(a),c=cos(a);
 const orient=(x,y,z)=>[x*c-z*s,y,z*c+x*s];
 // Four upside-down gatehouses. Their broken teeth end above the play space.
 for(const side of [-1,1]){
 const pos=orient(29,0,side*5.7);
 spire(pos[0],pos[2],0,51.4,3.65,0,true);
 // Exposed suspension cables meet the outside edges of each sill.
 for(let lane of [-1,1]){
 const cable=[[27.55+lane*.84,67.63,side*2.7],[27.58+lane*.87,64,side*2.99],[27.72+lane*.89,59.42,side*4.32],[28+lane*.88,51,side*5.4]];
 b.tube(cable.map(v=>orient(...v)),[.105,.075,.142,.27],bronze,6);
 for(let j=0;j<7;j++){
 const m=mix(cable[0],cable[1],j/7);
 b.tube([orient(...m),orient(m[0],m[1]+.16,m[2])],[.159,.121],j%3?slate:bronze,6)
 }
 }
 const path=[[29,39,side*9],[28,49,side*6.6],[27.5,55,side*4.8],[27.5,61.8,side*3.5]];
 b.tube(path.map(v=>orient(...v)),[2.7,2.2,1.15,.095],0x524338,7);
 b.tube(path.map(([x,y,z])=>orient(x-1,y,z)),[.19,.15,.11,.015],bronze,5)
 }
 for(let j=-4;j<=4;j++){
 const u=j*.59,tip=69.7-.41*Math.abs(j);
 b.tube([orient(27.55,67.72,u),orient(27.55,68.18,u*.88),orient(27.55,tip,u*.81)],[.44,.32,.018],j%2?slate:bronze,6)
 }
 for(let k=0;k<2;k++){
 const arch=[];
 for(let t=0;t<=18;t++)arch.push(orient(27.5+k*1.6,58.4-5.8*sin(t*Math.PI/18),6.1*cos(t*Math.PI/18)));
 b.tube(arch,.53,slate,6);b.tube(arch.map(p=>[p[0],p[1]+.55,p[2]]),.054,light,4,1)
 }
 }
 bridge(-50,-18,20,10,10,4);bridge(-50,18,26,10,10,6);
 halo(0,21,0,11,true,0,false);halo(0,20,0,12.8,true,.05,true)
 }
 const material=new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{flow:{value:field},grain:{value:basalt},clock,roof:{value:roof?1:0}},
 vertexShader:`attribute vec4 pigment;varying vec4 tint;varying vec3 P,N;
 void main(){tint=pigment;P=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec4 tint;varying vec3 P,N;
 uniform sampler2D flow,grain;uniform float clock,roof;
 void main(){
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 vec3 absN=abs(n);
 vec2 uv=absN.y>.72?P.xz:(absN.x>.68?P.zy:P.xy);
 float stratum=texture2D(grain,fract(uv*.12)).g;
 float tide=texture2D(flow,P.xz*.011+P.y*.017+clock*vec2(.0009,-.0017)).g;
 vec3 mist=mix(vec3(.115,.23,.26),vec3(.27,.59,.56),tide);
 float dist=max(0.,-P.z);
 float haze=roof>.5?.14+.26*(1.-P.y/65.):smoothstep(6.,112.,dist)*.92;
 float light=.41+.68*max(0.,dot(n,normalize(vec3(.26,.64,-.51))));
 float trimGlow=pow(1.-abs(n.z),4.);
 vec3 col=tint.rgb*(light+stratum*2.28+.18*tide);
 col+=vec3(.039,.112,.098)*trimGlow*(.36+tide);
 if(tint.a>3.5){
 float r=length(P.xz);
 float glow=exp(-abs(r-10.)*.24)+.35*exp(-abs(r-35.)*.13);
 col=vec3(.015,.028,.041)+mist*(.11+glow*.73);
 }else if(tint.a>2.5){
 col=mist*(.58+.47*tide);
 }else if(tint.a>1.5){
 float water=texture2D(flow,P.xz*vec2(.074,.41)+clock*.021).b;
 col=mix(vec3(.029,.081,.09),mist,water*.69);
 }else{
 if(tint.a>.5)col=tint.rgb*(1.42+.2*tide);
 if(roof>.5){mist*=.64;col*=.78;}
 else haze+=.21*exp(-abs(P.y+1.)*.27)*smoothstep(6.,41.,dist);
 col=mix(col,mist,min(.96,haze));
 }
 if(roof>.5)col=mix(col,vec3(.136,.205,.251),smoothstep(24.,380.,gl_FragCoord.z/gl_FragCoord.w)*.60);
 gl_FragColor=vec4(col,1.);
 }`
 });
 const model=b.mesh(material);
 if(roof){model.rotation.x=Math.PI;model.position.y=351}
 else{model.rotation.y=-Math.PI/2;model.position.x=56}
 return model
 }
 // Aged sinew follows each anatomical attachment. Silk is suspended
 // separately so the thin, broken portions catch light through the glass.
 function threads(T,bay,guest,variant,idol,cup){
 const silk=batch(T),cord=batch(T),rand=randomSource(34219+variant*59+guest.charCodeAt(0));
 const up=variant===1?.46:variant===2?-.18:0;
 const curve=(a,b,t,sag)=>{const p=mix(a,b,t);p[1]-=4*t*(1-t)*sag;return p};
 function thread(a,b,sag,width=.009,count=6){
 let l,r;
 const x=a[1]-b[1],y=b[0]-a[0],len=Math.hypot(x,y)||1;
 const tone=rand()<.22?0xb8a887:0xb6cacf,opacity=.29+.43*rand();
 for(let i=0;i<=count;i++){
 const p=curve(a,b,i/count,sag),w=width*(.72+rand()*.45)/len;
 const m=[p[0]+x*w,p[1]+y*w,p[2]],n=[p[0]-x*w,p[1]-y*w,p[2]];
 if(i)silk.face(l,r,n,m,tone,opacity);
 l=m;r=n
 }
 }
 function web(a,b,c,slack){
 const spokes=[],hub=mix(mix(a,b,.36+.22*rand()),c,.22+.18*rand());
 hub[1]-=slack*.55;
 for(const [x,y] of [[a,b],[b,c],[c,a]]){
 thread(x,y,slack,.016,12);
 const n=4+Math.floor(rand()*3);
 for(let i=0;i<n;i++){
 let foot=curve(x,y,i?(i+rand()*.31)/n:0,slack);
 spokes.push(foot);thread(hub,foot,slack*.25,i?.008:.014)
 }
 }
 for(let i=0;i<spokes.length;i++){
 const a=spokes[i],b=spokes[(i+1)%spokes.length];
 for(let k=1;k<=5;k++){
 if(rand()<.18)continue;
 const t=k*.173;
 thread(curve(hub,a,t,slack*.25),curve(hub,b,t+.046*rand(),slack*.25),.018+slack*.09,.007,3)
 }
 if(i%4===0){
 const p=curve(hub,a,.64,slack*.25);
 thread(p,[p[0]-.06,p[1]-.12-rand()*.52,p[2]+.08],.022,.008)
 }
 }
 }
 function sinew(a,m,b,r,n=5){
 const palette=[0x57251b,0x9a5430,0x76402a,0xd39861,0x572c20];
 for(let i=0;i<n;i++){
 const offset=r*(i/(n-1)-.5);
 const strand=new T.CatmullRomCurve3([a,m,b].map(([x,y,z],k)=>new T.Vector3(x+offset*(k===1?.61:1.75),y+offset*(k===2?-.84:1),z+.025*rand()))).getPoints(6);
 cord.tube(strand.map(v=>v.toArray()),[.42,.27,.15,.115,.14,.29,.35].map(f=>r*f),palette[i%5],4)
 }
 }
 const amphora=[4.08,2.7,2.99],headrest=[-6.1,4.35,1.9];
 web(amphora,[4.74,.81,3.54],[2.5,1.42,3.13],.19);
 if(guest==='spider'){
 // Attach to real vertices of the private LOD, or to the public spider's knees.
 function nearest(x,y,z){
 if(!idol)return [x,y,z];
 const p=idol.geometry.attributes.position,v=new T.Vector3(),out=new T.Vector3(),target=new T.Vector3(x,y,z);
 let min=Infinity;
 for(let i=0;i<p.count;i++){
 v.fromBufferAttribute(p,i).applyMatrix4(idol.matrix);
 const d=target.distanceToSquared(v);if(d<min){min=d;out.copy(v)}
 }
 return out.toArray()
 }
 const leg=nearest(3.35,5.25,.62),claw=nearest(-.56,6.97,1.02),wrist=nearest(-1.6,4.25,1.5);
 const toe=nearest(2.12,3.07,1.5),knee=nearest(2.8,4.42,1.97);
 web(cup,headrest,[-4.87,2.65,1.04],.41);
 web(cup,claw,leg,.63);web(leg,knee,amphora,.26);
 web(toe,amphora,[1.72,1.42,3.09],.33);
 sinew(wrist,mix(wrist,claw,.41),claw,.084);
 sinew(knee,mix(knee,toe,.64),toe,.13);
 const fixed=nearest(.48,4.2,1.4);
 sinew(leg,[1.72,4.52,1.94],fixed,.154);
 sinew(fixed,[.17,4.54,1.94],wrist,.126)
 }else{
 const elbow=[-.5,3.04,.3],wrist=[.87,3.54+up,.83],shoulder=[-2.54,4.13+up,-.21];
 web([1.66,4.72+up,.88],wrist,amphora,.33);
 web(headrest,[-3.31,2.59,1.65],[-4.73,1.79,1.6],.23);
 if(variant!==2)web([-2.58,1.17,2.4],[-1.01,1.53,3.41],[-.91,.73,3.69],.12);
 thread([1.32,4.68+up,.92],[-2.65,4.25+up,.67],.78,.013,16);
 sinew(shoulder,[-1.72,3.38+up*.5,.37],elbow,.14);
 sinew(elbow,[.05,3.39+up*.38,.72],wrist,.102);
 sinew([-2.65,3.95+up,.69],[-2.83,3.05+up*.48,1.34],[-3.31,2.59,1.65],.153);
 sinew([-3.31,2.59,1.65],[-2.76,1.82,2.21],[-2.44,1.47,2.28],.105);
 for(let i=0;i<4;i++){
 const t=.39+.135*i,x=.42-3.85*t,y=2.11+(2.18+up)*t-.32*sin(Math.PI*t);
 sinew([x-.33,y-.41,.27],[x+.03,y-.12,.78],[x+.27,y+.16,.91],.069,4)
 }
 if(guest!=='conch'&&guest!=='deep'){
 const knee=[2.6,2.31,.64],ankle=[4.97,2,.84];
 sinew([.55,2.26,.47],[1.75,2.08,.75],knee,.17);
 sinew(knee,[3.57,2.16,.94],ankle,.13);
 if(variant===1)web(ankle,[5.89,1.47,1.67],amphora,.24)
 }
 }
 const vertexShader=`attribute vec4 pigment;varying vec4 tint;varying vec3 N;varying float depth;
 void main(){vec4 v=modelViewMatrix*vec4(position,1.);depth=-v.z;tint=pigment;N=normalMatrix*normal;gl_Position=projectionMatrix*v;}`;
 const sinews=cord.mesh(new T.ShaderMaterial({side:T.DoubleSide,vertexShader,fragmentShader:`varying vec4 tint;varying vec3 N;varying float depth;
 void main(){
 vec3 n=normalize(N);
 float shine=pow(abs(dot(n,normalize(vec3(.24,.41,.8)))),13.);
 vec3 col=tint.rgb*(.54+.53*abs(n.y))+.18*shine*vec3(1.,.67,.42);
 gl_FragColor=vec4(mix(col,vec3(.14,.20,.25),smoothstep(12.,56.,depth)),1.);
 }`}));
 const webs=silk.mesh(new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,vertexShader,fragmentShader:`
 varying vec4 tint;varying float depth;
 void main(){gl_FragColor=vec4(tint.rgb,tint.a*.71*(1.-smoothstep(10.,28.,depth)));}`}));
 webs.material.forceSinglePass=true;webs.renderOrder=-1;
 bay.add(sinews,webs);bay.userData.silk=webs;bay.userData.sinews=sinews
 }
 return {district,threads}
})();
if(typeof module!=='undefined')module.exports=Ruins;
