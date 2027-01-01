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
 function district(T,roof,field,basalt,clock,vista){
 const random=randomSource(roof?71830:4166),b=batch(T);
 const slate=0x304349,bronze=0x946549,gilt=0xcc9b5b,light=0xe6a24d,jade=0x51c4af;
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
 const a=.27+.36*random(),c=random()>.42?light:jade;
 // Build the lancets in the plane of the tapered wall. Recessed
 // shadow, raised bronze rim and a narrow light share a pointed arch.
 const panel=(t,off,lift)=>{
 const radius=.82-.13*(t-.17)/.53;
 const left=point(u,t,radius+lift),right=point(u+tau/n,t,radius+lift);
 return mix(left,right,.5+off)
 };
 const lancet=(t,w,height,lift,ink,kind,center=0)=>{
 const p=(x,y)=>panel(t+height*y,center+w*x,lift);
 b.face(p(-1,0),p(1,0),p(1,.72),p(-1,.72),ink,kind);
 b.face(p(-1,.72),p(1,.72),p(0,1),null,ink,kind)
 };
 if(fine){
 lancet(a-.015,.28,.126,.012,gilt,0);
 lancet(a-.011,.243,.113,.021,0x0b191e,0);
 lancet(a,.087,.072,.031,c,1);
 for(const side of [-1,1])lancet(a+.005,.022,.047,.033,c,1,side*.165)
 }else lancet(a,.068,.051,.021,c,1)
 }
 }
 function bridge(x,z,y,span,count,broken=-1){
 for(let i=0;i<count;i++){
 const a=x+i*span,h=span*.42;
 const post=a=>{
 b.tube([[a,-7,z],[a,y-h,z],[a,y,z]],[span*.12,span*.061,span*.073],slate,6);
 if(roof)return;
 // Lanterns atop flared capitals pick out the break across the water.
 const at=t=>[a,y+t,z];
 b.tube([at(-.63),at(-.2),at(.38),at(.54)],[.47,.76,.62,.27],bronze,6);
 b.tube([at(.54),at(.84),at(1.11)],[.14,.12,.02],light,5,1);
 for(const s of [-1,1])b.tube([at(.43),[a+s*.25,y+.87,z],at(1.28)],[.084,.055,.018],gilt,4)
 };
 post(a);if(i===count-1)post(a+span);
 const pt=(t,r)=>[a+span*(.5+.5*r*cos(t)),y-h+h*r*sin(t),z];
 for(let k=0;k<12;k++){
 if(i===broken&&k>2&&k<10)continue;
 const t=k*Math.PI/12,t2=t+Math.PI/12;
 // Offset each moulding toward the viewer. Keep adjacent stone
 // courses edge to edge, with no overlapping coplanar faces.
 const front=(a,r,d)=>{const p=pt(a,r);p[2]+=d;return p};
 b.face(pt(t,1.067),[pt(t,1)[0],y+.2,z],[pt(t2,1)[0],y+.2,z],pt(t2,1.067),0x2d3e42);
 b.face(pt(t,.92),pt(t,1.067),pt(t2,1.067),pt(t2,.92),k%4?slate:bronze);
 if(!roof){
 b.face(front(t,.93,.04),front(t,.964,.04),front(t2,.964,.04),front(t2,.93,.04),gilt);
 b.face(pt(t,.92),front(t,.92,-.38),front(t2,.92,-.38),pt(t2,.92),0x172025);
 if(k%2===0)b.tube([front(t,.954,.03),front(t,.954,.27)],[.097,.026],bronze,4)
 }
 }
 if(i!==broken){
 b.tube([[a,y+.27,z],[a+span,y+.27,z]],.16,bronze,4);
 if(!roof){
 const chain=Array.from({length:9},(_,i)=>[a+span*i/8,y+.87-.58*sin(i*Math.PI/8),z+.11]);
 b.tube(chain,.031,gilt,3)
 }
 }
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
 // The cathedral and distant roofs live on the matte. Frame the view
 // with real towers at different depths and two broken spans over the sea.
 for(const [x,z,h,r,lean] of [[-25,-35,39,4,3],[-13,-28,22,2.4,-3],[27,-26,21,2.6,1],[37,-37,38,4,4],[19,-14,10,1.4,-1],[-6,-12,10,1.8,-1]])spire(x,z,-6,h,r,lean,true);
 bridge(-38,-26,4.6,8,10,5);bridge(-12,-11,1.65,6,8,2);
 // Both surfaces meet at the same shoreline used by the reflection pass.
 b.face([-180,-2.36,0],[180,-2.36,0],[180,-2.36,-72],[-180,-2.36,-72],0x124247,2);
 b.face([-180,-5,-72],[180,-5,-72],[180,158,-72],[-180,158,-72],0x142727,3);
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
 for(let k=0;k<8;k++){
 const path=[],width=[];
 for(let i=0;i<=30;i++){
 const t=i/30,r=19+t*(k%2?22:28),a=tau*k/8+.79*sin(t*4.3+.23*k);
 path.push([r*cos(a),7+17*t+sin(t*7+k)*4,r*sin(a)]);
 width.push((1-t)*1.48+.034)
 }
 b.tube(path,width,0x4a2d32,8);
 b.tube(path.map(([x,y,z],i)=>[x,y+width[i]*.95,z]),width.map(r=>r*.083),bronze,4)
 }
 // Hollow copper ribs hold the concentric avenues apart.
 for(let i=0;i<16;i++){
 const a=i*tau/16;
 const p=(r,h,phi)=>[r*cos(a+phi),h,r*sin(a+phi)];
 const arch=[];
 for(let j=0;j<11;j++){
 const t=j/10;
 arch.push(p(27+t*27,18-10*sin(t*Math.PI),.18*sin(Math.PI*t)))
 }
 b.tube(arch,.68,slate,6);b.tube(arch.map(([x,y,z])=>[x,y+.64,z]),.095,bronze,4)
 }
 // The ceiling painting follows a shallow vault. Its central eye
 // projects down toward the arena, ahead of the surrounding arches.
 const course=(r,h)=>Array.from({length:64},(_,i)=>[r*cos(i*tau/64),h,r*sin(i*tau/64)]);
 let inner=course(4,17);
 for(let i=0;i<64;i++)b.face([0,17.4,0],inner[i],inner[(i+1)%64],null,0,4);
 for(const [r,h] of [[9,15.8],[14,12.5],[21,10],[34,5],[52,2],[77,0],[113,0]]){
 const outer=course(r,h);b.ring(inner,outer,0,4);inner=outer
 }
 // Leave the central line of sight open from the top gallery.
 for(let j=0;j<2;j++){
 const n=[16,26][j],rad=[36,54][j];
 for(let i=0;i<n;i++){
 const a=(i+.45)*tau/n+j*.42,r=rad+random()*5;
 const x=cos(a)*r,z=sin(a)*r,h=14+random()*(j?25:31);
 spire(x,z,0,h,1.6+random()*2.9,-x*.09+(random()-.5)*5,!j||i%4===0)
 }
 halo(0,12+j*4,0,rad+4,true,.45*j,true)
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
 // Gilded flutes follow the taper of the two stone tusks.
 for(let j=0;j<7;j++){
 const u=j*tau/7;
 const rib=path.map(([x,y,z],i)=>{
 const r=[2.69,2.18,1.13,.098][i];
 return orient(x+r*cos(u),y,z+side*r*sin(u))
 });
 b.tube(rib,[.135,.099,.075,.016],j%2?bronze:gilt,4)
 }
 }
 for(let j=-4;j<=4;j++){
 const u=j*.59,tip=69.7-.41*Math.abs(j);
 b.tube([orient(27.55,67.72,u),orient(27.55,68.18,u*.88),orient(27.55,tip,u*.81)],[.44,.32,.018],j%2?slate:bronze,6)
 }
 for(let k=0;k<2;k++){
 const arch=(t,r,d)=>orient(27.5+k*1.6+d,58.4-r*sin(t),1.052*r*cos(t));
 const arc=(r,d)=>Array.from({length:25},(_,j)=>arch(j*Math.PI/24,r,d));
 b.tube(arc(5.8,0),.53,slate,6);
 b.tube(arc(5.27,0),.05,light,4,1);
 b.tube(arc(6.32,0),.07,bronze,4);
 // Stepped voussoirs and pendants on the exposed faces of the gateways.
 const d=k?.55:-.55;
 for(let j=0;j<24;j++){
 const t=(j+.06)*Math.PI/24,u=(j+.94)*Math.PI/24;
 const tip=(j===11||j===12)?6.97:6.48;
 b.face(arch(t,5.39,d),arch(u,5.39,d),arch(u,tip,d),arch(t,tip,d),j%3?bronze:gilt);
 b.face(arch(t,5.39,d),arch(u,5.39,d),arch(u,5.31,0),arch(t,5.31,0),slate);
 if(j%3===1){
 const a=(t+u)*.5;
 b.tube([arch(a,5.59,d),arch(a,5.95,d*1.36),arch(a,6.39,d)],[.024,.128,.018],jade,5,1)
 }
 }
 }
 }
 bridge(-50,-35,20,10,10,4);bridge(-50,35,26,10,10,6)
 }
 const shadows=[new T.Vector4(),new T.Vector4()];
 const material=new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{flow:{value:field},grain:{value:basalt},vista:{value:vista},clock,roof:{value:roof?1:0},shadows:{value:shadows},
 mirror:{value:null},reflecting:{value:0},screenSize:{value:new T.Vector2()}},
 vertexShader:`attribute vec4 pigment;varying vec4 tint;varying vec3 P,N;
 void main(){tint=pigment;P=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec4 tint;varying vec3 P,N;
 uniform sampler2D flow,grain,vista;uniform float clock,roof;
 uniform sampler2D mirror;uniform float reflecting;uniform vec2 screenSize;
 uniform vec4 shadows[2];
 // The far shaft is behind the leaning bell tower. Work in painting
 // pixels so its silhouette also occludes the reflection in the lake.
 float slab(vec2 p,vec2 size){vec2 d=abs(p)-size;return max(d.x,d.y);}
 float stoneShadow(vec2 p,vec4 s,float aa){
 vec2 d=p-s.xy;
 if(max(abs(d.x),abs(d.y))>28.)return 0.;
 float c=cos(s.z),a=sin(s.z);
 vec2 q=mat2(c,-a,a,c)*d/11.;
 float edge;
 if(s.w<.5)edge=min(slab(q+vec2(0.,.5),vec2(1.5,.5)),slab(q-vec2(0.,.5),vec2(.5)));
 else if(s.w<2.5){
 q.x*=s.w<1.5?1.:-1.;
 edge=min(slab(q+vec2(.5,0.),vec2(.5,1.5)),slab(q-vec2(.5,1.),vec2(.5)));
 }else if(s.w<4.5){
 q.x*=s.w<3.5?1.:-1.;
 edge=min(slab(q+.5,vec2(1.,.5)),slab(q-.5,vec2(1.,.5)));
 }else edge=slab(q,s.w<5.5?vec2(2.,.5):vec2(1.));
 return 1.-smoothstep(-aa,aa,edge);
 }
 vec3 farShaft(vec2 p,vec3 city){
 float aa=clamp(.055*max(fwidth(p.x),fwidth(p.y)),.044,.48);
 if(abs(p.x-1160.)>44.||p.y<65.||p.y>403.)return city;
 float ink=max(stoneShadow(p,shadows[0],aa),stoneShadow(p,shadows[1],aa));
 // Use the painted spires as a cutout, then close the gaps behind
 // the sloping roof. The only light on the silhouettes is green haze.
 float slit=p.y+1.94*(p.x-1160.);
 float sky=mix(1.,smoothstep(.54,.69,city.g),smoothstep(292.,310.,p.y));
 sky*=1.-smoothstep(361.,368.,slit);
 sky*=smoothstep(65.,134.,p.y)*(1.-smoothstep(383.,403.,p.y));
 return mix(city,vec3(.041,.125,.129)+.19*city,sky*ink);
 }
 // Local X runs along the east gallery. The shoreline in the painting
 // is 19% from the bottom. Keep the facade upright when the viewer walks.
 vec3 drowned(vec2 p){
 vec2 uv=vec2(.385,.19)+(p-vec2(4.,-2.36))/vec2(144.,72.);
 vec3 city=texture2D(vista,uv).rgb;
 city=farShaft(vec2(uv.x,1.-uv.y)*vec2(1774.,887.),city);
 float rim=1.-smoothstep(.41,.69,abs(uv.x-.5));
 rim*=1.-smoothstep(.93,1.07,uv.y);
 return mix(vec3(.016,.052,.059),city,rim);
 }
 void main(){
 if(reflecting>.5&&(P.y<=-2.36||(tint.a>1.5&&tint.a<2.5)))discard;
 if(tint.a>3.5){
 vec2 uv=vec2(P.x,-P.z)/145.;
 float r=length(uv);
 vec3 image=texture2D(vista,uv+.5).rgb;
 vec3 col=mix(vec3(.017,.039,.047),image,1.-smoothstep(.43,.535,r));
 float iris=1.-smoothstep(.053,.081,r);
 col*=.85+iris*(.29+.065*sin(clock*.81));
 gl_FragColor=vec4(mix(col,vec3(.136,.205,.251),smoothstep(80.,360.,gl_FragCoord.z/gl_FragCoord.w)*.68),1.);
 return;
 }
 if(tint.a>2.5){
 gl_FragColor=vec4(drowned(P.xy),1.);return;
 }
 if(tint.a>1.5){
 // Two currents break the reflected lanterns into long, fine streaks.
 // Anchor both wave scales to the water plane, never the painted falls.
 vec3 eye=vec3(cameraPosition.z,cameraPosition.y,56.-cameraPosition.x);
 float fresnel=pow(1.-abs(normalize(eye-P).y),3.);
 vec2 p=P.xz,t=clock*vec2(.013,.031);
 vec2 swell=texture2D(flow,p*vec2(.012,.053)+t).gb-.5;
 vec2 ripple=texture2D(flow,p*vec2(.023,.126)-t.yx+swell*.052).gb-.5;
 float wave=sin(p.y*3.1+p.x*.21+clock*2.35+6.*swell.g);
 float chop=.63*swell.x+.78*ripple.y+.088*wave;
 vec2 uv=gl_FragCoord.xy/screenSize;
 vec2 offset=vec2(.008*(swell.y+ripple.x),.054*chop)*smoothstep(0.,9.,72.+P.z);
 vec3 light=texture2D(mirror,uv+offset).rgb;
 vec3 sea=mix(vec3(.009,.058,.068),light,.59+.29*fresnel);
 float glint=smoothstep(.22,.38,chop)*smoothstep(.15,.55,light.g);
 sea+=vec3(.11,.23,.22)*glint+.29*light*light;
 gl_FragColor=vec4(sea,1.);return;
 }
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 vec3 absN=abs(n);
 vec2 uv=absN.y>.72?P.xz:(absN.x>.68?P.zy:P.xy);
 float stratum=texture2D(grain,fract(uv*.12)).g;
 float tide=texture2D(flow,P.xz*.011+P.y*.017+clock*vec2(.0009,-.0017)).g;
 vec3 mist=mix(vec3(.115,.23,.26),vec3(.27,.59,.56),tide);
 float dist=max(0.,-P.z);
 float haze=roof>.5?.065+.2*(1.-P.y/65.):smoothstep(6.,90.,dist)*.43;
 float light=.41+.68*max(0.,dot(n,normalize(vec3(.26,.64,-.51))));
 float trimGlow=pow(1.-abs(n.z),4.);
 vec3 col=tint.rgb*(light+stratum*2.28+.18*tide);
 col+=vec3(.039,.112,.098)*trimGlow*(.36+tide);
 // Warm glints and verdigris break up the close bronze work.
 if(tint.a<.5&&tint.r>tint.b+.1){
 float wear=texture2D(grain,fract(uv*.46)).r;
 col=mix(col,vec3(.076,.224,.19),smoothstep(.049,.13,wear)*.6);
 col+=vec3(.23,.18,.083)*pow(max(0.,dot(n,normalize(vec3(.58,.8,.24)))),6.)*(.52+tide);
 }
 if(tint.a>.5)col=tint.rgb*(1.25+.22*tide);
 if(roof>.5){mist*=.64;col*=.78;}
 else haze+=.12*exp(-abs(P.y+1.)*.27)*smoothstep(6.,41.,dist);
 col=mix(col,mist,min(.96,haze));
 if(roof>.5)col=mix(col,vec3(.136,.205,.251),smoothstep(24.,380.,gl_FragCoord.z/gl_FragCoord.w)*.60);
 gl_FragColor=vec4(col,1.);
 }`
 });
 const model=b.mesh(material);
 if(roof){model.rotation.x=Math.PI;model.position.y=351}
 else{
 model.rotation.y=-Math.PI/2;model.position.x=56;
 // A failing feed sometimes jams, then releases two stones in quick
 // succession. Never advance the scenery clock independently of play.
 model.onBeforeRender=()=>{
 const t=clock.value+.48;
 for(let i=0;i<2;i++){
 const n=Math.floor(t/4.7)-i,phase=n*2.39;
 const u=(t-4.7*n-1.42*Math.sin(phase))/6.45;
 if(u<=0||u>=1){shadows[i].set(0,0,0,0);continue}
 const ease=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
 const jam=n%3===1?.147*(ease((u-.29)/.27)-ease((u-.57)/.24)):0;
 const x=1160+Math.sin(phase+u*4)*6+4*Math.cos(phase);
 const y=30+414*(.62*u+.38*u*u-jam);
 const turn=(n%4+(n%2?-1:1)*ease((u-.34)/.43))*Math.PI/2;
 shadows[i].set(x,y,turn+.11*Math.sin(phase+u*5),((n*3)%7+7)%7)
 }
 }
 }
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
