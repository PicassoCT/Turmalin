'use strict';
// Capture / the last fifteen seconds on Earth. Timing is in seconds from
// the first breath. Camera, action and sound use the same timeline.
const CaptureCues=[
 [3.73,3.862,3.994,5.51,5.642,5.774,5.906,7.44,7.572,7.704,7.836],
 [3.08,3.23,3.38,4.64,4.79,4.94,6.52,6.67,6.82,8.17,8.32],
 [4.23,4.38,5.12,5.27,6.14,6.29,7.11,7.26,8.01],
 [2.91,3.49,4.22,4.51,5.29,6.35,6.94,7.23,8.22]
];
function CaptureSound(ac,mix,bank){
 let bus=null,voices=[];
 function play(offset){
  bus=ac.createGain();bus.connect(mix);
  const start=ac.currentTime;
  function cue(name,at,gain,rate,pan){
   if(!bank[name]||at<offset&&name!=='memory')return;
   const source=ac.createBufferSource(),st=ac.createStereoPanner(),level=ac.createGain();
   source.buffer=bank[name];source.playbackRate.value=rate;
   st.pan.value=pan;level.gain.value=gain;
   source.connect(level);level.connect(st);st.connect(bus);
   source.start(start+Math.max(at-offset,0),Math.max(offset-at,0));voices.push(source)
  }
  cue('memory',0,1.04,1,0);
  CaptureCues.forEach((times,i)=>times.forEach((t,n)=>{
   const pan=[.12,-.66,.57,n%2?.87:-.84][i];
   if(i===3){cue('snap',t,.37,1,pan);cue('fly',t+.03,.29,1.2,-pan);return}
   cue('shot',t,i?.24:.68,(i?.85:1.04)+.022*(n%3),pan);
   if(!i)cue('bolt',t+.03,.29,1.12,.33);
   if(n%3===0)cue('return',t+.097,.147,.74,-pan)
  }))
 }
 function stop(){
  if(!bus)return;
  bus.gain.setTargetAtTime(0,ac.currentTime,.009);
  for(const s of voices)s.stop(ac.currentTime+.05);
  voices=[];bus=null
 }
 return {play,stop}
}

function CaptureMemory(T,renderer,motion,relicColor,relicNormal){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.022,122),V=T.Vector3;
 scene.add(eye);
 scene.background=new T.Color(0x688f99);
 scene.fog=new T.FogExp2(0x568599,.046);
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,low=motion?1:.13;
 const fade=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)};
 let seed=7251;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const resources=new Set();
 function own(item){resources.add(item);return item}
 function put(parent,obj,x,y,z){
  parent.add(obj);obj.position.set(x,y,z);return obj
 }
 const group=(parent,x=0,y=0,z=0)=>put(parent,new T.Group(),x,y,z);
 const lit=(color,roughness=.54,metalness=.1,more={})=>own(new T.MeshStandardMaterial({color,roughness,metalness,...more}));
 const flat=(color,more={})=>own(new T.MeshBasicMaterial({color,...more}));
 const mesh=(p,geo,mat,x=0,y=0,z=0)=>put(p,new T.Mesh(own(geo),mat),x,y,z);
 const cube=own(new T.BoxGeometry()),sphere=own(new T.SphereGeometry(1,16,10)),tube=own(new T.CylinderGeometry(1,1,1,16));
 function size(m,x,y,z){m.scale.set(x,y,z);return m}
 const box=(p,m,x,y,z,a,b,c)=>size(mesh(p,cube,m,x,y,z),a,b,c);
 const egg=(p,m,x,y,z,a,b,c)=>size(mesh(p,sphere,m,x,y,z),a,b,c);
 const north=new V(0,1,0);
 function between(obj,a,b,width,depth=width){
  const dir=b.clone().sub(a);
  obj.position.copy(a).lerp(b,.5);
  obj.scale.set(width,dir.length(),depth);
  obj.quaternion.setFromUnitVectors(north,dir.normalize());return obj
 }
 const rod=(p,m,a,b,r)=>between(mesh(p,tube,m),new V(...a),new V(...b),r);
 function pipe(p,m,points,r,n=13){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new V(...v))),n,r,7,false),m)
 }
 function canvasTexture(length,draw){
  const c=document.createElement('canvas');c.width=c.height=length;draw(c.getContext('2d'),length);
  const map=own(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;return map
 }
 const fabric=canvasTexture(256,g=>{
  g.fillStyle='#414940';g.fillRect(0,0,256,256);
  for(let i=0;i<145;i++){
   let x=rand()*256,y=rand()*256;
   g.fillStyle=['#151e23','#777356','#4a523a','#272f28'][i%4];
   for(let j=0;j<20;j++){g.fillRect(x,y,5+rand()*12,4+rand()*5);x+=rand()*14-7;y+=rand()*12-6}
  }
  for(let i=0;i<256;i+=2){g.fillStyle='#16181342';g.fillRect(i,0,1,256);g.fillRect(0,i,256,1)}
 });
 const steelTexture=canvasTexture(512,g=>{
  g.scale(2,2);
  g.fillStyle='#858b8e';g.fillRect(0,0,256,256);
  for(let i=0;i<6500;i++){
   g.fillStyle=i%2?'#19151b32':'#f1e4dc39';g.fillRect(rand()*256,rand()*256,rand()*3,rand()*2)
  }
  g.strokeStyle='#e3dac8aa';g.strokeRect(1,1,254,254);
  for(let i=0;i<2300;i++){
   g.fillStyle=i%2?'#14101570':'#fff9e877';g.fillRect(rand()*256,rand()*256,.64,.76)
  }
  for(let i=0;i<70;i++)g.fillRect(rand()*256,rand()*256,rand()*14,.6)
 });
 const camo=lit(0xe4ddbb,.83,0,{map:fabric,bumpMap:fabric,bumpScale:.001});
 const black=lit(0x12161a,.51,.21),leather=lit(0x39362d,.66,.05,{bumpMap:fabric,bumpScale:.0015});
 const webbing=lit(0x696244,.69,0),steel=lit(0x98a0a9,.41,.29,{map:steelTexture,bumpMap:steelTexture,bumpScale:.0008});
 const edge=lit(0x879193,.28,.68),tan=lit(0xcbb986,.54,.17,{map:steelTexture}),gold=lit(0xc28232,.32,.52);
 const hot=flat(0xff6d1b),white=flat(0xffedb5),ice=flat(0xbcffff),skin=lit(0x93583c,.62,0);
 const sun=put(scene,new T.DirectionalLight(0xbdeaff,2.4),-4,9,-7);
 scene.add(new T.HemisphereLight(0xa6cfe2,0x806956,1.15));
 put(scene,new T.DirectionalLight(0xff803e,.82),-5,1,1);
 put(scene,new T.DirectionalLight(0xabc9ed,.86),1,2,2);
 const uplink=put(scene,new T.PointLight(0x91faff,0,25),0,6,-.4);
 const glow=canvasTexture(128,g=>{
  const a=g.createRadialGradient(64,64,0,64,64,64);
  for(const [x,c] of [[0,'#ffffffff'],[.065,'#ffffffe3'],[.17,'#ffffff70'],[.43,'#ffffff1d'],[1,'#ffffff00']])a.addColorStop(x,c);
  g.fillStyle=a;g.fillRect(0,0,128,128)
 });
 function flare(p,x,y,z,tint,w,h=w){
  const material=own(new T.SpriteMaterial({map:glow,color:tint,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));
  return size(put(p,new T.Sprite(material),x,y,z),w,h,1)
 }
 // The distant clearing stays fixed in the world. The foreground frames it
 // with real depth. Fade only its top border into mist above the canopy.
 const jungle=own(new T.TextureLoader().load('jungle.jpg'));
 jungle.colorSpace=T.SRGBColorSpace;
 const clearing=flat(0xffffff,{map:jungle,fog:false,transparent:true,depthWrite:false});
 clearing.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\n diffuseColor.a*=1.-smoothstep(.88,1.,vMapUv.y);')
 };
 const vista=mesh(scene,new T.PlaneGeometry(96,40),clearing,0,1.75,-32);
 vista.renderOrder=-10;
 const burning=flare(scene,-6.7,.1,-31,0xff560c,9,6);
 const bark=lit(0x151f1b,.89,0,{map:fabric,bumpMap:fabric,bumpScale:.046});
 const vine=lit(0x293025,.79,0);
 const pos=[],rgb=[],uv=[];
 function tri(a,b,c,tone,coords){
  pos.push(...a,...b,...c);
  uv.push(...coords);
  for(const k of [.78,1,1.14])rgb.push(.19*tone*k,.47*tone*k,.31*tone*k)
 }
 function leaf(x,y,z,a,L,w,bend){
  const shade=.3+.85*rand(),arch=L*(.5+rand()*.45);
  let prev;
  for(let i=0;i<=12;i++){
   const k=i/12,r=w*Math.pow(sin(pi*k),.72),d=k*L;
   const row=[-1,0,1].map(s=>[x+cos(a)*d+s*sin(a)*r,y+arch*k-bend*k*k-Math.abs(s)*r*.4,z+sin(a)*d-s*cos(a)*r]);
   if(i)for(let f=0;f<2;f++){
    const l=f*.5,r=l+.5,h=(i-1)/12;
    tri(prev[f],prev[f+1],row[f],shade*(.5+.43*f),[l,h,r,h,l,k]);
    tri(row[f],prev[f+1],row[f+1],shade*(.6+.5*f),[l,k,r,h,r,k])
   }
   prev=row
  }
 }
 for(const sign of [-1,1]){
  for(let n=0;n<4;n++){
   const x=sign*(3.25+3.3*n),z=-2.55-3.57*n;
   pipe(scene,bark,[[x,-3,z],[x,2,z],[x+sign,7,z],[x*.62,17,z]],.53+n*.26);
   for(let j=0;j<6;j++){
    const u=x-sign*(rand()*1.42+.5);
    pipe(scene,vine,[[x+sign,10+j,z],[u,8,z+1],[u+.18,4,z],[u-.12,2+rand()*1.63,z-.25]],.004+.008*rand());
    for(let b=0;b<8;b++)leaf(u,5+rand()*2,z,rand()*6.28,1+rand()*1.33,.115,1.94+rand())
   }
  }
  // A bank of wet ferns conceals the soldiers' feet.
  for(let i=0;i<42;i++){
   const x=sign*(1.24+rand()*2.2),z=(sign===1?-4.46:-3.24)+rand()*1.08;
   for(let j=0;j<6;j++)leaf(x,rand()*.21,z,rand()*6.28,.6+rand()*.62,.021+rand()*.048,rand()*.49)
  }
  for(let n=0;n<19;n++){
   const z=-.96-rand()*6.5,x=sign*(.61-.76*z+rand()*.62);
   for(let j=0;j<11;j++)leaf(x,rand()*.77-.14,z,rand()*6.28,.6+rand()*.94,.042+rand()*.114,rand()*.87)
  }
 }
 const leaves=new T.BufferGeometry();
 leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 leaves.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 leaves.setAttribute('color',new T.Float32BufferAttribute(rgb,3));leaves.computeVertexNormals();
 const blade=canvasTexture(128,g=>{
  g.fillStyle='#567662';g.fillRect(0,0,128,128);
  for(const s of [-1,1])for(let n=0;n<65;n++){
   const h=rand()*154-10;
   g.beginPath();g.moveTo(64,h);g.quadraticCurveTo(64+s*42,h-5,64+s*64,h-18);
   g.lineWidth=1+rand()*2;g.strokeStyle=n%2?'#b4d79a5c':'#38553299';g.stroke()
  }
  g.fillStyle='#a5af72';g.fillRect(63,0,2,128);
  for(let n=0;n<13;n++){
   g.beginPath();g.moveTo(n%2?0:128,n*10);g.lineTo(64+(n%2?-1:1)*rand()*50,n*10+12);
   g.lineTo(n%2?0:128,n*10+rand()*3);g.closePath();g.globalCompositeOperation='destination-out';g.fill()
  }
 });
 mesh(scene,leaves,lit(0xffffff,.56,0,{vertexColors:true,side:T.DoubleSide,map:blade,bumpMap:blade,bumpScale:.0018,alphaTest:.47}));

 // Service carbine. The bore is the local -Z axis, stock against the
 // right shoulder. Keep the handguard and optic on one recoil carriage.
 function carbine(root,close){
  const gun=group(root);
  box(gun,steel,0,0,-.26,.072,.089,.29);
  box(gun,black,0,-.045,-.218,.066,.047,.18);
  box(gun,black,0,-.039,-.093,.082,.097,.18);
  const magazine=box(gun,steel,0,-.133,-.344,.058,.201,.078);
  magazine.rotation.x=.22;
  rod(gun,steel,[0,0,-.37],[0,0,-.74],.039);
  rod(gun,edge,[0,0,-.71],[0,0,-.92],.014);
  rod(gun,black,[0,0,-.88],[0,0,-.966],.024);
  box(gun,tan,0,.001,-.55,.069,.076,.31);
  box(gun,black,0,.043,-.408,.043,.012,.59);
  box(gun,steel,0,.06,-.73,.014,.081,.017);
  box(gun,black,0,.024,-.73,.043,.028,.04);
  if(close){
   for(let i=0;i<32;i++)box(gun,steel,0,.055,-.122-.018*i,.048,.014,.011);
   for(const s of [-1,1]){
    for(let i=0;i<8;i++){
     box(gun,black,.035*s,.012,-.437-i*.034,.005,.015,.024);
     box(gun,steel,.037*s,-.01,-.437-i*.034,.006,.007,.023)
    }
    for(let i=0;i<3;i++){
     rod(gun,edge,[s*.033,.008,-.18-i*.093],[s*.04,.008,-.18-i*.093],.006);
    }
    rod(gun,black,[.014*s,.027,-.73],[.024*s,.102,-.73],.0042);
    rod(gun,steel,[0,.062,-.73],[.019*s,.074,-.73],.004);
    box(gun,tan,s*.038,-.007,-.222,.009,.023,.1)
   }
   for(let i=0;i<5;i++)rod(gun,steel,[0,0,-.886-.016*i],[0,0,-.893-.016*i],.026);
   // Hooded reflex sight. Recessed lens, adjustment turrets, witness marks.
   box(gun,steel,0,.069,-.29,.108,.038,.129);
   box(gun,black,0,.087,-.29,.094,.025,.089);
   const lens=canvasTexture(256,g=>{
    const tint=g.createRadialGradient(113,102,24,106,108,153);
    tint.addColorStop(0,'#5484790e');tint.addColorStop(.58,'#87d6d643');tint.addColorStop(1,'#ffb57395');
    g.fillStyle=tint;g.fillRect(0,0,256,256);
    for(let i=0;i<108;i++){
     g.beginPath();g.arc(rand()*256,rand()*256,.6+rand()*1.5,0,pi*2);g.strokeStyle='#e4ffff43';g.lineWidth=.73;g.stroke()
    }
   });
   const glass=flat(0xffffff,{map:lens,transparent:true,depthWrite:false,side:T.DoubleSide});
   mesh(gun,new T.PlaneGeometry(.097,.075),glass,0,.134,-.305);
   for(const s of [-1,1]){
    box(gun,steel,.052*s,.128,-.288,.012,.098,.053);
    box(gun,black,.045*s,.129,-.285,.006,.084,.05);
    box(gun,steel,.043*s,.175,-.288,.028,.012,.055).rotation.z=-s*.56;
    rod(gun,black,[.044*s,.079,-.29],[.067*s,.079,-.29],.018);
    rod(gun,edge,[.068*s,.079,-.29],[.07*s,.079,-.29],.012);
    for(let i=0;i<4;i++)box(gun,edge,.035*s,.079,-.225,.009,.0023,.001).position.y+=i*.004-.012
   }
   box(gun,steel,0,.181,-.288,.075,.011,.055);
   box(gun,black,0,.172,-.288,.076,.006,.049);
   box(gun,black,0,.072,-.217,.05,.024,.02);
   box(gun,hot,0,.072,-.206,.006,.002,.001);
   for(let s of [-1,1]){
    for(let i=0;i<4;i++)box(gun,edge,.052*s,.114+i*.009,-.260,.01,.001,.001);
    for(let i=0;i<2;i++){
     const x=.051*s,y=.096+.068*i;
     rod(gun,black,[x,y,-.267],[x,y,-.259],.005);
     rod(gun,edge,[x,y,-.259],[x,y,-.258],.0032);
     box(gun,black,x,y,-.257,.005,.001,.001).rotation.z=.76
    }
   }
   for(let i=0;i<11;i++)box(gun,edge,(i-5)*.004,.182,-.26,.0014,i===5?.008:.003,.001);
   rod(gun,black,[-.058,.09,-.279],[-.058,.15,-.279],.004);
   egg(gun,hot,0,.134,-.30,.0016,.0016,.001);
   flare(gun,0,.134,-.296,0xff3007,.019);
   mesh(gun,new T.TorusGeometry(.012,.00062,4,36),hot,0,.134,-.301)
  }
  const muzzle=group(gun,0,0,-.97);
  const flame=flare(muzzle,0,0,-.054,0xff8a21,1.91);
  flare(muzzle,0,0,-.08,0xffac41,1.2,.106);
  egg(muzzle,white,0,0,-.08,.044,.039,.135);
  for(let n=0;n<6;n++){
   const jet=flare(muzzle,.046*sin(n*1.047),.046*cos(n*1.047),-.052,0xffb03e,.037,.195);
   jet.material.rotation=-n*1.047
  }
  const lamp=put(muzzle,new T.PointLight(0xff9a39,0,5),0,.19,-.12);
  return {gun,flash(age){
   const heat=1-fade(0,.09,age);
   muzzle.visible=heat>0;flame.material.opacity=heat;
   lamp.intensity=(close?2.16:8.8)*heat;muzzle.scale.setScalar(.3+.81*heat)
  }}
 }
 const soldier=[];
 for(const sign of [-1,1]){
  const body=group(scene),torso=group(body,0,.91,0),head=group(torso,.045,.645,-.108);
  soldier.push({body,torso,head,sign});
  for(const s of [-1,1]){
   const x=.117*s,z=.12*s;
   rod(body,camo,[x,0,z],[x,.49,-z],.093);
   egg(body,black,x,.09,z-.04,.103,.096,.18);
   rod(body,camo,[x,.42,-z],[x,.94,0],.115);
   egg(body,camo,x,.43,-z,.108,.153,.127);
   box(body,black,x,.255,0,.16,.03,.18);
   egg(torso,camo,.211*s,.439,-.03,.10,.118,.128);
   const elbow=[s*.318,.203,s*.09-.129],hand=[s<0?.117:.177,.429,s<0?-.63:-.31];
   rod(torso,camo,[s*.22,.46,0],elbow,.084);
   egg(torso,camo,...elbow,.089,.096,.093);
   rod(torso,camo,elbow,hand,.067);egg(torso,leather,...hand,.065,.09,.07);
   box(torso,webbing,.145*s,.365,.127,.067,.335,.064);
   egg(head,black,.105*s,0,.014,.047,.081,.064)
  }
  egg(torso,camo,0,.244,0,.254,.344,.184);
  egg(head,skin,0,-.01,0,.122,.166,.134);
  egg(head,black,0,.016,-.026,.144,.082,.166);
  egg(head,camo,0,.089,0,.158,.131,.185);
  egg(head,webbing,0,.047,-.015,.163,.034,.201);
  box(head,black,0,.072,.163,.117,.054,.03);
  box(head,webbing,0,.072,.18,.081,.022,.005);
  egg(torso,leather,0,.242,.174,.198,.249,.15);
  for(let s of [-1,1]){
   egg(torso,camo,s*.157,.233,.21,.066,.148,.083);
   egg(torso,webbing,s*.157,.273,.241,.069,.056,.06);
   pipe(torso,black,[[s*.21,.184,.198],[s*.23,.306,.16],[s*.164,.531,.04],[s*.224,.472,-.111]],.016)
  }
  box(torso,camo,0,.26,.246,.289,.312,.129);
  rod(torso,camo,[-.141,.387,.255],[.141,.387,.255],.068);
  rod(torso,leather,[-.132,.119,.256],[.132,.119,.256],.06);
  for(let n=0;n<4;n++)box(torso,leather,0,.141+n*.057,.312,.286,.025,.008);
  for(let i of [-1,1]){
   box(torso,webbing,.093*i,.286,.323,.044,.159,.008);
   box(torso,black,.093*i,.266,.331,.059,.046,.017);
   box(torso,leather,.093*i,.266,.341,.036,.034,.014)
  }
  box(torso,black,-.155,.38,.16,.07,.111,.094);
  rod(torso,black,[-.16,.41,.16],[-.204,.84,.19],.006);
  const weapon=carbine(torso,false);
  weapon.gun.position.set(.163,.472,-.052);
  soldier.at(-1).weapon=weapon
 }
 const arms=group(eye),rifle=carbine(arms,true);
 const palm=group(arms);
 // Left arm transitions from the handguard to shielding the eyes.
 const folds=new T.CylinderGeometry(.76,1,1,24,48);
 const cloth=folds.getAttribute('position');
 for(let i=0;i<cloth.count;i++){
  const y=cloth.getY(i),x=cloth.getX(i),z=cloth.getZ(i);
  const r=1+.07*sin(y*45+2*x+z)+.035*sin(y*123+3*z+2*x)+.025*sin(y*87-3*z);
  cloth.setXYZ(i,x*r,y,z*r)
 }
 folds.computeVertexNormals();
 const sleeve=mesh(arms,folds,camo),cuff=mesh(arms,tube,leather);
 const seams=[0,1,2].map(()=>mesh(arms,tube,black));
 const wrist=mesh(arms,tube,black);
 const brace=mesh(arms,tube,webbing);
 egg(palm,leather,0,0,0,.064,.035,.066);
 egg(palm,black,.023,-.01,-.004,.047,.029,.064);
 egg(palm,black,-.015,.019,.016,.042,.035,.057);
 const fingers=[];
 for(let n=0;n<4;n++){
  const joint=group(palm,.041,-.005,-.049+n*.029);
  joint.scale.x=[.71,.89,1,.92][n];
  egg(joint,black,.012,-.014,0,.023,.013,.014);
  rod(joint,black,[0,0,0],[.052,0,0],.015);
  egg(joint,leather,.04,-.006,0,.024,.016,.016);
  const tip=group(joint,.05,0,0);
  rod(tip,leather,[0,0,0],[.044,0,0],.013);
  egg(tip,black,.043,0,0,.015,.014,.013);
  fingers.push({joint,tip})
 }
 const thumb=group(palm,-.029,0,.037);
 egg(thumb,leather,0,0,.026,.027,.023,.037);
 pipe(thumb,black,[[0,0,.026],[.014,.003,.056],[.03,.012,.08]],.016);
 egg(thumb,leather,.031,.011,.078,.023,.016,.018);
 const ejected=group(arms);
 rod(ejected,gold,[0,0,0],[.052,0,0],.0062);
 rod(ejected,black,[.052,0,0],[.053,0,0],.0042);
 const traces=CaptureCues.map(()=>mesh(scene,tube,white));
 const streaks=CaptureCues.map(()=>mesh(scene,tube,flat(0xff851f,{transparent:true,opacity:.31,blending:T.AdditiveBlending,depthWrite:false})));
 const flashes=[0,1,2].map(()=>flare(scene,0,0,0,0xffab45,3.8));
 const spray=[];
 for(let n=0;n<1180;n++){
  const x=rand()*24-12,y=rand()*21-5,z=rand()*-19;
  spray.push(x,y,z,x+.018,y+.08+rand()*.21,z)
 }
 const rainGeo=own(new T.BufferGeometry());
 rainGeo.setAttribute('position',new T.Float32BufferAttribute(spray,3));
 const rain=put(scene,new T.LineSegments(rainGeo,own(new T.LineBasicMaterial({color:0xbcecff,transparent:true,opacity:.17,depthWrite:false}))),0,0,0);
 // A bronze iris above the jungle. Curved ribs reach down through the
 // transmission column. Lit fog and dust accumulate toward the throat.
 const iris=group(scene,0,26,-2.1);
 const bronze=lit(0xa0824e,.39,.39,{map:relicColor,normalMap:relicNormal});
 const obsidian=lit(0x36424a,.45,.27,{map:relicColor,normalMap:relicNormal});
 const pulse=flat(0x75edff,{fog:false});
 const halo=flare(iris,0,-1.2,0,0x55ecff,28);
 const crown=group(iris);
 const disk=mesh(iris,new T.CircleGeometry(17,72),obsidian);
 const face=disk.geometry.getAttribute('uv');
 for(let i=0;i<face.count;i++)face.setXY(i,face.getX(i)*8,face.getY(i)*8);
 disk.rotation.x=pi/2;
 function ring(p,r,t,y,m){
  mesh(p,new T.TorusGeometry(r,t,8,96),m,0,y,0).rotation.x=pi/2
 }
 for(const r of [2.4,4.7,7.8,11.4,15.9]){
  ring(iris,r,.23,-.27,bronze);ring(iris,r-.33,.044,-.32,pulse);
  ring(iris,r+.34,.12,-.16,black)
 }
 for(let n=0;n<24;n++){
  const axis=group(crown);axis.rotation.y=pi*n/12;
  pipe(axis,bronze,[[1.6,-.41,0],[4.2,-2.08,.76],[8.6,-1.18,.54],[16.8,-.4,0]],.174);
  pipe(axis,obsidian,[[3.6,-.42,0],[5.3,-1.6,-1],[7.2,-3.3,-.88],[6.25,-5.24,.15]],.25);
  pipe(axis,pulse,[[3.58,-.59,0],[5.08,-1.79,-1],[6.94,-3.3,-.88],[6.08,-5.24,.15]],.037);
  egg(axis,pulse,6.25,-5.24,.15,.13,.23,.13);
  for(let j=0;j<3;j++)box(axis,n%3===0?pulse:bronze,8.52+j*.58,-.47,-.6,.18,.08,.51+j*.24).rotation.y=.52
 }
 const core=egg(iris,ice,0,-.74,0,2.1,1.32,2.1);
 const scatter=flare(iris,0,-4,0,0xeaffff,13);
 const shaft=own(new T.ShaderMaterial({
  uniforms:{phase:{value:0},power:{value:0}},side:T.DoubleSide,
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 v;
   void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform float phase,power;
   void main(){
    float a=v.x*6.2831853;
    float f=.5+.5*sin(a*47.+1.8*sin(a*12.+phase));
    float streak=pow(f,7.)*(.54+.45*sin(a*32.-phase))+.17*pow(.5+.5*sin(a*123.),22.);
    float d=.057+.21*streak+.18*pow(v.y,5.);
    gl_FragColor=vec4(.31,.91,1.,power*d);
   }`
 }));
 const column=mesh(scene,new T.CylinderGeometry(2.04,3.6,29,60,1,true),shaft,0,11.5,-1.5);
 const dust=own(new T.InstancedMesh(sphere,ice,128)),drop=new T.Object3D();
 scene.add(dust);dust.frustumCulled=false;
 const particles=Array.from({length:128},()=>[rand()*pi*2,rand()*3,rand()*27,rand()*1.7+.3]);

 const ages=t=>CaptureCues.map(times=>t-(times.filter(at=>at<=t).at(-1)??-10));
 function frame(t){
  const age=ages(t),kick=Math.exp(-22*age[0]),breath=sin(t*4.74)+.28*sin(t*9.48);
  const alert=fade(2.4,3.54,t),shock=fade(8.54,8.94,t),beam=fade(8.58,10,t),rise=fade(9.3,14.95,t);
  const release=fade(9.64,10.96,t),reach=fade(9.63,11.86,t),up=fade(9.45,12.58,t);
  const advance=fade(2.4,8.52,t),tremor=low*(1-up);
  const horizontal=(.092*cos(t*1.98)+.04*sin(t*3.2))*tremor;
  eye.aspect=innerWidth/innerHeight;
  eye.fov=Math.min(62,2*Math.atan(.51*Math.min(1,2.38/eye.aspect))*180/pi)+low*(4*shock-6*alert+8*rise);
  eye.updateProjectionMatrix();
  eye.position.set(-.12+.17*advance+.044*sin(t*3.6)*tremor,
   1.24+.32*alert+.03*breath*tremor+18.74*rise*rise,-.84*advance-.5*up);
  eye.rotation.set(-.12+.096*alert+.012*breath*tremor+.023*kick*low-.056*shock+1.606*up,
   horizontal,(.017*sin(t*2.7)+.018*kick-.14*beam+.45*rise)*low,'YXZ');
  rifle.gun.position.set(.2-.089*alert+.007*breath*low+.24*release,
   -.329+.108*alert+.007*breath*low+.018*kick-.89*release,
   -.169+.028*kick-.61*release);
  rifle.gun.rotation.set(.072+.064*alert+.046*kick-.3*beam-1.6*release,.154+horizontal*.53+1.8*release,
   -.32+.246*alert+.056*kick-.36*beam-.73*release,'YXZ');
  rifle.flash(age[0]);rifle.gun.visible=release<1;
  ejected.visible=age[0]<.35;
  ejected.position.set(.125+age[0]*2,-.196+age[0]*(2.14-5*age[0]),-.31-.46*age[0]);
  ejected.rotation.set(age[0]*24,age[0]*41,0);
  rifle.gun.updateMatrix();
  palm.position.set(-.053,-.03,-.568).applyMatrix4(rifle.gun.matrix);
  palm.position.lerp(new V(-.16-.035*sin(3*t),.021+.042*sin(4*t),-.508),fade(9.29,10.32,t));
  palm.rotation.set(-.14+.26*reach,.12+1.47*reach,.48+reach*1.03,'YXZ');
  thumb.rotation.x=2.24*(reach-1);thumb.rotation.y=-.12*reach;
  for(const [i,{joint,tip}] of fingers.entries()){
   const curl=(3-i)*.084+.11*sin(t*4+i);
   joint.rotation.z=.38-(.39+curl)*reach;tip.rotation.z=1.19-(1.26+curl)*reach;
   joint.rotation.y=(1.5-i)*.212*reach
  }
  const elbow=new V(-.285,-.39+reach*.071,-.215);
  const armAt=f=>palm.position.clone().lerp(elbow,f);
  between(sleeve,elbow,armAt(.29),.076,.079);
  between(cuff,armAt(.2),armAt(.303),.066);
  between(wrist,palm.position,armAt(.25),.042);
  between(brace,armAt(.222),armAt(.255),.067);
  seams.forEach((s,i)=>between(s,armAt(.21+i*.04),armAt(.217+i*.04),.068));
  for(const [i,{body,torso,head,sign,weapon}] of soldier.entries()){
   const jog=fade(2.59+i,6.2+i,t);
   body.position.set(sign*(1.9+1.23*i),-.06,-3.96-i*1.39);
   torso.position.y=.9+.016*sin(t*4+i)-.046*jog+.04*shock;
   torso.rotation.z=sign*(.09+.114*sin(t*2.7));
   body.rotation.y=sign*.39+.063*sin(t*3);
   torso.rotation.x=-.14+.047*Math.exp(-21*age[i+1])+.29*beam;
   head.rotation.x=.14+.93*beam;
   head.rotation.y=sign*.74*shock;
   weapon.flash(age[i+1])
  }
  eye.updateMatrixWorld();scene.updateMatrixWorld();
  for(let n=0;n<4;n++){
   const k=age[n],alpha=1-fade(.032,.137,k);
   traces[n].visible=streaks[n].visible=!!alpha;
   if(n<3)flashes[n].material.opacity=0;
   if(!alpha)continue;
   const source=n===0?rifle: n===3?null:soldier[n-1].weapon;
   const a=source?source.gun.localToWorld(new V(0,0,-1)):new V(14*sin(16*(t-k)),1.9,-28);
   const b=source?new V(-4.3+8*sin((t-k)*3.2),.53,-26):new V(.97*cos(t*8),1.72,.35);
   const tail=a.clone().lerp(b,fade(.02,.122,k)),tip=a.clone().lerp(b,fade(-.024,.08,k));
   between(traces[n],tail,tip,.008*alpha);between(streaks[n],tail,tip,.036*alpha);
   if(n<3){
    flashes[n].position.copy(b);flashes[n].material.opacity=fade(0,.085,k)*alpha
   }
  }
  burning.material.opacity=.83+.11*sin(t*31)+.06*sin(t*17);
  rain.position.y=-(t*8%4);
  rain.material.opacity=.13+.33*beam;
  iris.visible=column.visible=dust.visible=t>=8.54;
  crown.rotation.y=.35*t;iris.rotation.y=-.09*t;
  core.scale.setScalar(1.3+rise);
  halo.material.opacity=.49+.46*rise;scatter.material.opacity=.8+.2*sin(t*13);
  column.position.z=-1.42+.1*cos(t);
  column.position.x=(1-beam)*7;
  shaft.uniforms.phase.value=t*3.5;shaft.uniforms.power.value=shock;
  uplink.position.set(column.position.x,eye.position.y+2.2,-1.7);
  uplink.intensity=shock*(39+sin(11*t)*4+75*rise);
  sun.intensity=2.4+shock*2.1;
  if(dust.visible)particles.forEach(([a,r,y,v],i)=>{
   const angle=a+.48*t;
   drop.position.set(sin(angle)*r,(y+v*(t-8.54)**2)%27-.5,cos(angle)*r-1.9);
   const width=.004*fade(.48,1.75,drop.position.distanceTo(eye.position));
   drop.scale.set(width,width*(2+5*v*rise),width);drop.updateMatrix();dust.setMatrixAt(i,drop.matrix)
  });
  dust.instanceMatrix.needsUpdate=true;
  renderer.clear();renderer.render(scene,eye)
 }
 function dispose(){
  for(const resource of resources)resource.dispose();
  resources.clear();scene.clear()
 }
 return {frame,dispose}
}
if(typeof module!=='undefined')module.exports={CaptureCues,CaptureSound};
