'use strict';
// The shaft is ten by ten 8 m columns. Keep a mote's whole meander
// inside its column so one floor and one roof bound its entire path.
function ArenaEmbers(T,scene,w){
 const {S,H,lavaY}=typeof module==='undefined'?Sim:require('./sim.js');
 const columns=100,perColumn=30,perShower=13,ceiling=34*H;
 const time={value:0},screen={value:0},uniforms={time,screen,lava:{value:lavaY}};
 // Do not advance the game's random stream, even on a renderer rebuild.
 let seed=0x5eed;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function origin(i){
  return [S*(i%10-4.5)+6*(random()-.5),S*(Math.floor(i/10)%10-4.5)+6*(random()-.5)]
 }
 const sparks=new T.BufferGeometry(),positions=[],drifts=[];
 for(let i=0;i<columns*perColumn;i++){
  const [x,z]=origin(i);
  positions.push(x,lavaY,z);
  drifts.push(random()*6.28,random(),.58+.73*random(),17+random()*17)
 }
 sparks.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 sparks.setAttribute('drift',new T.Float32BufferAttribute(drifts,4));
 const petals=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,6,5));
 const flights=[],turns=[];
 let last=0;
 for(let i=0;i<columns*perShower;i++){
  // Pre-roll the shower down the tall shaft. The last petals leave
  // the ceiling in the first few seconds, even in a late-joined match.
  const [x,z]=origin(i),angle=random()*6.28,size=.32+random()*.29,speed=3.7+random()*2;
  const end=random()*((ceiling-lavaY)/speed+5);
  last=Math.max(last,end);
  // Solve the time at which a rising ember crosses this petal's
  // flight. Check their actual lateral separation at that instant.
  // This avoids a per-frame proximity scan and missed hits at low FPS.
  let touch=Infinity;
  for(let j=i%columns;j<positions.length/3;j+=columns){
   const phase=drifts[4*j],offset=drifts[4*j+1],rise=drifts[4*j+2],life=drifts[4*j+3];
   const age=(end+offset*life)%life;
   const hit=end-age*rise/(rise+speed);
   const h=(end-hit)*speed;
   if(hit>=touch||h<1.6||h>rise*life*.84)continue;
   const dx=x+.94*Math.sin(angle+hit*1.5)-positions[3*j]-.63*Math.sin(phase+hit*.72);
   const dz=z+.84*Math.cos(angle+hit*1.1)-positions[3*j+2]-.63*Math.cos(phase+hit*.57);
   if(dx*dx+dz*dz<(.48*size+.16)**2)touch=hit
  }
  flights.push(x,z,speed,end);
  turns.push(angle,size,Number.isFinite(touch)?touch:1e4)
 }
 petals.setAttribute('flight',new T.InstancedBufferAttribute(new Float32Array(flights),4));
 petals.setAttribute('turn',new T.InstancedBufferAttribute(new Float32Array(turns),3));
 const roof=new T.InstancedBufferAttribute(new Float32Array(columns*perShower),1);
 const cap=new T.BufferAttribute(new Float32Array(columns*perColumn),1);
 petals.setAttribute('roof',roof);sparks.setAttribute('cap',cap);

 const fire=new T.Points(sparks,new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms,
  vertexShader:`
   uniform float time,screen;
   attribute vec4 drift;
   attribute float cap;
   varying vec3 light;
   void main(){
    float phase=drift.x,age=fract(drift.y+time/drift.w);
    vec3 p=position;
    p.y+=age*drift.z*drift.w;
    p.xz+=.63*vec2(sin(phase+time*.72),cos(phase+time*.57));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float d=-eye.z;
    if(p.y>=cap||d<.3||d>104.){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    gl_Position=projectionMatrix*eye;
    float size=screen*projectionMatrix[1].y*.5*(.31+.33*drift.y)/d;
    gl_PointSize=clamp(size,3.,56.);
    float blink=.75+.25*sin(time*(4.+4.*drift.y)+phase*21.);
    float fade=smoothstep(.0,.04,age)*(1.-smoothstep(.67,1.,age))*smoothstep(.0,.85,cap-p.y);
    fade*=smoothstep(.3,1.8,d)*(1.-smoothstep(48.,104.,d))*min(1.,size*.47);
    light=mix(vec3(1.9,.95,.27),vec3(1.15,.19,.018),age)*blink*fade;
   }`,
  fragmentShader:`
   varying vec3 light;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float core=exp(-19.*dot(p*p,vec2(2.6,1.)));
    gl_FragColor=vec4(light*(core+.54*exp(-5.*length(p))),1.);
   }`
 }));
 const roses=new T.Mesh(petals,new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,uniforms,
  vertexShader:`
   uniform float time,lava;
   attribute vec4 flight;
   attribute vec3 turn;
   attribute float roof;
   varying vec2 st;
   varying float burn,fade,sheen;
   mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
   void main(){
    vec3 p=vec3(flight.x,lava+(flight.w-time)*flight.z,flight.y);
    p.xz+=vec2(.94*sin(turn.x+time*1.5),.84*cos(turn.x+time*1.1));
    float d=-(modelViewMatrix*vec4(p,1.)).z;
    if(p.y<=roof||p.y>${ceiling.toFixed(1)}||d<.5||d>105.){
     gl_Position=vec4(2.,2.,2.,1.);return;
    }
    burn=time-turn.z;
    st=uv;
    float s=uv.x*2.-1.,v=uv.y,tip=v*v*v*v;
    // Pinched stalk, broad scalloped lip, curled velvet edges.
    vec3 q=vec3(s*(.055+.42*sin(v*2.18)),
      v-.5-tip*(.18*s*s+.07*exp(-36.*s*s)),
      .24*s*s*v+.08*sin(v*5.+s)+.11*s*tip);
    float phase=turn.x+time*(1.9+turn.y);
    q.z+=.08*sin(phase*3.+s)*v+.32*tip*max(s,0.)*smoothstep(.0,.85,burn);
    q.xy=spin(.57*sin(phase))*q.xy;
    q.yz=spin(1.1+.8*sin(phase*1.8))*q.yz;
    q.xz=spin(phase*.61)*q.xz;
    sheen=.5+.5*cos(phase*2.);
    fade=smoothstep(.5,2.4,d)*(1.-smoothstep(45.,105.,d))*smoothstep(.0,.42,p.y-roof);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p+q*turn.y,1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float burn,fade,sheen;
   void main(){
    float s=2.*st.x-1.,v=st.y;
    float rim=smoothstep(.76,1.,abs(s))+.6*smoothstep(.88,1.,v);
    vec3 c=vec3(.023,.011,.029)+vec3(.12,.027,.049)*(.18+sheen)*rim;
    c+=vec3(.046,.032,.054)*sheen*exp(-14.*(s+.33)*(s+.33));
    if(burn>=0.){
     // The ember eats a ragged crescent out of one edge. The rest
     // survives, folding around the seam as it cools back to black.
     float noise=.044*sin(32.*s+13.*v)+.03*sin(76.*v-16.*s);
     float edge=1.-st.x+.54*(1.-v)+noise-.58*smoothstep(.0,1.2,burn);
     if(edge<-.09)discard;
     float heat=(1.-smoothstep(.6,2.35,burn))*(.86+.14*sin(23.*burn+v*6.));
     c+=heat*(vec3(1.,.28,.012)*exp(-4.*abs(edge))+vec3(1.,.79,.24)*exp(-25.*abs(edge)));
    }
    gl_FragColor=vec4(c,fade);
   }`
 }));
 roses.material.forceSinglePass=true;
 roses.frustumCulled=fire.frustumCulled=false;
 scene.add(roses,fire);

 let layout=-1,count=-1;
 const top=new Float32Array(columns),bottom=new Float32Array(columns);
 function update(t,height,quality,visible){
  time.value=t;screen.value=height;
  fire.visible=visible;roses.visible=visible&&t<last;
  // Only rebuild the two column bounds after a placement, snapshot
  // replacement or layer clear, including clears with equal cell counts.
  if(layout!==w.layout||count!==w.cells.length){
   const first=layout<0;
   layout=w.layout;count=w.cells.length;
   bottom.fill(ceiling);top.fill(lavaY);
   for(const [x,z,l] of w.cells){
    const c=x+4.5+10*(z+4.5);
    bottom[c]=Math.min(bottom[c],l*H-.45);
    top[c]=Math.max(top[c],(l+1)*H)
   }
   for(let i=0;i<cap.count;i++)cap.array[i]=bottom[i%columns];
   for(let i=0;i<roof.count;i++){
    const c=i%columns,hit=turns[3*i+2];
    // A petal already on a roof cannot fall out again after a clear.
    if(first||top[c]>=roof.array[i]||lavaY+(flights[4*i+3]-t)*flights[4*i+2]>roof.array[i])roof.array[i]=top[c];
    // A block anywhere in the column separates the two streams. Only
    // change future contacts, so an already scorched edge stays burnt.
    if(first||hit>=t)petals.attributes.turn.setZ(i,top[c]>0?1e4:hit)
   }
   cap.needsUpdate=roof.needsUpdate=petals.attributes.turn.needsUpdate=true
  }
  petals.instanceCount=quality<.75?columns*6:roof.count
 }
 return {update}
}
if(typeof module!=='undefined')module.exports={ArenaEmbers};
