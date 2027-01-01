'use strict';
// The title fight takes place along the two walls of the gorge. Build in
// metres, so the fighters, their contact shadows and the deck tops agree.
function TitleGantry(T,scene,ledges){
 const atlas=new T.TextureLoader().load(ArenaPierTexture);
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
 const slab=new T.BoxGeometry(),uv=slab.attributes.uv,n=slab.attributes.normal;
 // The upper-right tile in the game's pier atlas is the inlaid paving.
 // Wrap just the first course around the edge of every platform.
 for(let i=0;i<uv.count;i++){
  const side=Math.abs(n.getY(i))<.5;
  uv.setXY(i,.335+.663*uv.getX(i),.336+(side?.106:.662)*uv.getY(i))
 }
 // A fluted column with a prominent central keel, cut from the tall
 // carving on the left of the atlas. Its top is buried in the capital.
 const pier=new T.BufferGeometry(),pos=[],tex=[];
 const path=[[-.41,-.5],[-.5,-.39],[-.5,.32],[-.45,.48],[-.38,.48],[-.33,.38],[-.22,.44],[-.14,.38],[0,.5]];
 for(let i=path.length-2;i>=0;i--)path.push([-path[i][0],path[i][1]]);
 path.push(path[0]);
 for(let i=1;i<path.length;i++){
  for(let [j,h] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   const [x,z]=path[i-1+j];
   pos.push(x,h-.5,z);tex.push(.002+.33*(x+.5),.002+.996*h)
  }
 }
 pier.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 pier.setAttribute('uv',new T.Float32BufferAttribute(tex,2));pier.computeVertexNormals();
 const masonry=new T.MeshPhongMaterial({map:atlas,shininess:17,specular:0x2f2824});
 masonry.extensions={derivatives:true};
 // Inlay on the tread only. Keep its proportions and antialias the
 // gold wire even on the distant slabs viewed almost edge-on.
 masonry.onBeforeCompile=shader=>{
  shader.vertexShader='varying float tread;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n tread=step(.99,normal.y);');
  shader.fragmentShader='varying float tread;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(tread>.5){
    vec2 p=abs((vMapUv-vec2(.335,.336))/vec2(.663,.662)-.5)*2.;
    float crest=p.x*1.8+p.y;
    float outer=max(p.x,p.y);
    float wire=min(abs(crest-.65),abs(crest-.39));
    wire=min(wire,abs(max(outer,(p.x+p.y)*.57)-.86));
    float chevron=abs(p.x-p.y*.28-.44);
    wire=min(wire,max(chevron,p.y-.44));
    float a=max(.006,fwidth(wire)*.53);
    float line=1.-smoothstep(.015-a,.022+a,wire);
    float cut=1.-smoothstep(.043,.056,wire);
    float glint=clamp(diffuseColor.g*5.+.13,.27,1.);
    outgoingLight*=1.-.69*cut;
    outgoingLight+=vec3(.67,.34,.125)*glint*line;
   }
   #include <opaque_fragment>`);
 };
 const metal=new T.MeshPhongMaterial({shininess:28,specular:0x45362c});
 const batches=new Map(),pose=new T.Object3D(),axis=new T.Vector3(0,1,0);
 function batch(geometry,material){
  const parts=[];batches.set(parts,{geometry,material});return parts
 }
 const iron=batch(new T.BoxGeometry(),metal),stones=batch(slab,masonry),columns=batch(pier,masonry);
 const lights=batch(new T.BoxGeometry(),new T.MeshBasicMaterial());
 function block(x,y,z,w,h,d,color,b=iron,angle=0){
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,0,angle);
  pose.updateMatrix();b.push([pose.matrix.clone(),color])
 }
 function strut(a,b,width,depth,color,batch=iron){
  const dir=new T.Vector3().subVectors(b,a);
  pose.position.lerpVectors(a,b,.5);pose.scale.set(width,dir.length(),depth);
  pose.quaternion.setFromUnitVectors(axis,dir.normalize());
  pose.updateMatrix();batch.push([pose.matrix.clone(),color])
 }
 function girder(a,b){
  strut(a,b,.46,.42,black);
  const offset=new T.Vector3(0,0,.22);
  strut(a.clone().add(offset),b.clone().add(offset),.15,.035,bronze);
  // Reflection of the hot river on the downward-facing bevel.
  const edge=new T.Vector3(b.y-a.y,a.x-b.x,0).normalize();
  edge.multiplyScalar(edge.y>0?-.218:.218);edge.z=.209;
  strut(a.clone().add(edge),b.clone().add(edge),.044,.039,0xe6531a,lights);
  for(let k=1;k<6;k++){
   const p=a.clone().lerp(b,k/6);
   block(p.x,p.y,p.z+.252,.18,.18,.071,copper,iron,.78);
   block(p.x,p.y,p.z+.296,.09,.09,.033,gilt)
  }
 }
 const black=0x151418,steel=0x373339,bronze=0x855136,gilt=0xca9055,copper=0x603426;
 const phase={value:0};
 const banners=batch(new T.PlaneGeometry(1,1,28,30),new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{phase},extensions:{derivatives:true},
  vertexShader:`
   uniform float phase;
   varying vec2 st;
   varying float shade;
   void main(){
    float h=1.-uv.y,u=uv.x-.5,s=instanceMatrix[3].x*.83;
    float gust=sin(phase*5.+s+6.*h)+.53*sin(phase*9.+s*.3+9.*h);
    float flute=u*24.+sin(phase*4.+h*7.+s)*h*1.7;
    float fold=sin(flute)+.33*sin(flute*2.3+s);
    vec3 p=position;
    p.x+=h*(.15*gust+.06*sin(phase*8.+s+u*3.));
    p.y-=.048*(1.-4.*u*u)*(1.-h);
    p.y+=h*h*(.071*gust+.025*fold);
    p.z=.105+.095*fold+.25*h*h*(1.+gust*.56);
    shade=.8+.2*cos(flute)+.09*fold+.08*gust;
    st=vec2(u,h);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float shade;
   float grain(vec2 p){return fract(sin(dot(p,vec2(17.13,41.59)))*8341.56);}
   float line(vec2 p,vec2 a,vec2 b){
    vec2 v=b-a;
    return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
   }
   void main(){
    float u=abs(st.x),h=st.y;
    float fibre=grain(floor(st*vec2(163.,427.)));
    float split=grain(vec2(floor(st.x*29.),.5));
    float tip=1.-.29*u-.15*split-.08*sin(st.x*28.)-.056*fibre;
    if(h>tip||u>.497-.046*h*h*fibre||h>.58&&split>.88+.1*fibre)discard;
    // Forked, long-tailed diamond, repeated on the carved plates and
    // the torn standards in the painting behind the playing field.
    vec2 p=vec2(u,h);
    float d=min(line(p,vec2(.0,.11),vec2(.0,.245)),line(p,vec2(0.,.23),vec2(.266,.356)));
    d=min(d,line(p,vec2(.24,.346),vec2(.092,.445)));
    d=min(d,line(p,vec2(.092,.445),vec2(.016,.61)));
    d=min(d,line(p,vec2(.0,.298),vec2(.112,.35)));
    d=min(d,line(p,vec2(.112,.35),vec2(.028,.422)));
    d=min(d,line(p,vec2(.028,.422),vec2(.0,.523)));
    float aa=max(.002,fwidth(d)*.53);
    float paint=1.-smoothstep(.014-aa,.02+aa,d);
    float rim=smoothstep(.405,.46,u);
    vec3 red=mix(vec3(.31,.057,.048),vec3(.047,.02,.029),rim);
    red+=vec3(.25,.069,.012)*smoothstep(.46,.92,h);
    vec3 cloth=mix(red,vec3(.85,.7,.51),paint*(.83+.17*fibre));
    gl_FragColor=vec4(cloth*shade*(.83+.21*fibre),1.);
   }`
 }));
 const halos=batch(new T.PlaneGeometry(),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{phase},
  vertexShader:`
   varying vec2 point;
   void main(){point=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec2 point;
   uniform float phase;
   void main(){
    float r=length(point);
    float ember=.84+.09*sin(phase*21.)+.07*sin(phase*47.);
    gl_FragColor=vec4(1.,.32,.047,exp(-4.8*r)*(1.-smoothstep(.7,1.,r))*ember);
   }`
 }));
 function lamp(x,y,z){
  block(x,y,z,.48,.44,.34,black);
  for(let h of [-.19,.19])block(x,y+h,z,.53,.08,.39,bronze);
  block(x,y,z+.176,.33,.22,.04,0xffce8f,lights);
  block(x,y,z+.21,.042,.28,.06,copper);
  block(x,y,z+.26,2.6,2.3,1,0xffffff,halos)
 }
 function standard(x,y,z,w,h){
  block(x,y-h*.5,z,w,h,w,0xffffff,banners);
  block(x,y,z+.11*w,w+.48,.086,.095,gilt);
  for(const a of [-1,1]){
   block(x+a*w*.48,y+.045,z+.04*w,.088,.21,.23*w,black);
   block(x+a*(w*.5+.21),y,z+.11*w,.16,.16,.16,gilt,iron,.78)
  }
 }
 ledges.forEach(({x,y,z,w,d},i)=>{
  const left=i===0||i===2,side=left?-1:1,high=i===2||i===3;
  const f=z+d/2,r=z-d/2,hub=x+side*(w/2-1.42),tip=x-side*(w/2-.33);
  // Leave the entire top accessible. The iron teeth and stringers
  // belong under the deck and only the short rear gantry rises above.
  block(x,y-.18,z,w,.36,d,0xc0b6a9,stones);
  block(x,y-.41,z,w+.055,.11,d+.056,black);
  block(x,y-.493,z,w-.08,.069,d-.064,bronze);
  block(x,y-.62,z,w-.34,.22,d-.22,steel);
  for(const a of [-1,1]){
   block(x,y-.29,z+a*d*.5,w+.02,.052,.058,gilt);
   block(x+a*w*.5,y-.29,z,.054,.052,d,gilt);
   block(x+a*(w*.5-.29),y-.024,z,.061,.054,d-.4,bronze);
   block(x+a*(w*.5-.24),y-.39,f+.035,.26,.62,.16,steel);
   block(x+a*(w*.5-.24),y-.38,f+.119,.11,.11,.032,gilt,iron,.79);
   block(x+a*(w*.5-.82),y-.43,f+.038,.52,.052,.03,0xff8f3e,lights)
  }
  for(let k=1;k<Math.round(w);k++){
   const a=x-w*.5+k;
   block(a,y-.6,f-.064,.12,.42,.22,black);
   block(a,y-.58,f+.042,.07,.07,.05,bronze)
  }
  if(i===4){
   // The little central drop deck is cantilevered out over the spill.
   // Its far ends disappear behind the foreground rifle.
   const right=ledges[1],anchor=right.x+right.w/2-1.42;
   for(const a of [r+.26,f-.3]){
    const heel=new T.Vector3(anchor,y-4.85,a),nose=new T.Vector3(x-1.7,y-.63,a);
    girder(heel,nose);
    strut(new T.Vector3(x+.56,y-.67,a),nose.clone().lerp(heel,.39),.26,.23,steel)
   }
   block(x,y-.9,z,1.2,.42,d-.26,bronze);block(x,y-.9,f-.11,.91,.21,.2,black);
   block(x,y-.9,f+.008,.47,.105,.04,0xffaa59,lights);
   return
  }
  const foot=high?-5:-16,front=f-.48;
  if(i!==0)block(hub,(y-.7+foot)*.5,z,2.49,y-.7-foot,d-.73,0x998c84,columns);
  block(hub,y-.84,z,2.92,.45,d-.43,black);
  block(hub,y-1.078,z,2.77,.117,d-.57,bronze);
  if(i!==0)for(let a of [-1,1]){
   block(hub+a*1.02,(y-1+foot)*.5,front,.076,y-1-foot,.15,copper);
   block(hub+a*1.02,y-1.5,front+.09,.066,.71,.064,0xff8335,lights)
  }
  // Paired trusses in the sidewalls. The pierced web lets the light
  // from the pit show through between the braces.
  for(const a of [r+.59,front]){
   // The near left deck is socketed into the rock. Sink the heels
   // behind the cliff instead of running a pier over the foreground.
   const root=new T.Vector3(i===0?x-7.8:hub-side*.52,y-4.5,a),end=new T.Vector3(tip,y-.61,a);
   girder(root,end);
   for(let k=1;k<=3;k++){
    const at=root.clone().lerp(end,(k+2)/6);
    strut(at,new T.Vector3(at.x+side*.58,y-.6,a),.19,.23,steel)
   }
  }
  const length=w*.43,cx=x+side*(w-length-.45)*.5;
  for(let j=0;j<=3;j++)block(cx+(j/3-.5)*length,y+.37,r+.1,.078,.82,.094,steel);
  for(const h of [.29,.74])block(cx,y+h,r+.1,length+.08,.064,.089,bronze);
  lamp(cx-side*length*.5,y+.81,r+.12);
  lamp(tip,y-.63,f+.09);
  if(i===0)standard(x+.42,y-.49,f+.22,2.16,5.45);
  if(i===1)standard(x-1.08,y-.49,f+.19,1.83,4.15);
  if(i===2)standard(x-2.06,y-.45,f+.15,4.24,10.9);
  if(i===3)standard(x-.84,y-.46,f+.18,2.32,6.16)
 });
 for(const [pieces,{geometry,material}] of batches){
  const mesh=new T.InstancedMesh(geometry,material,pieces.length);
  pieces.forEach(([matrix,color],i)=>{
   mesh.setMatrixAt(i,matrix);
   if(!material.isShaderMaterial)mesh.setColorAt(i,new T.Color(color))
  });
  mesh.frustumCulled=false;
  scene.add(mesh)
 }
 return t=>{phase.value=(t%24)*Math.PI/12}
}
if(typeof module!=='undefined')module.exports=TitleGantry;
