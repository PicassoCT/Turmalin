'use strict';
// The same section curves feed Max's live Surface cages and the browser.
// Metres, Y up. The deck origin travels with its lift. +Z faces the nursery.
const Cradle=(()=>{
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const finishes={
  carapace:[8,0x927c78],tendon:[12,0xa45b45],gilt:[13,0xffddb5],ivory:[2,0xf2e5bc],
  suit:[4,0x727078],visor:[3,0xcf7733],opal:[11,0x9fbffe],nerve:[-1,0x62eeff],
  gold:[-1,0xffb757],aqua:[-1,0x78edeb],fluid:[-2,0x243b4c],lens:[-3,0x9acaee],dawn:[-6,0xff841e],honey:[-7,0xffba57],ruby:[-1,0xff391e],
  temple:[-4,0xceab8c],rock:[-5,0xa69990]
 };
 function design(){
  const groups={},pods=[];
  let current;
  function set(key){groups[key]=current=[]}
  function tube(name,mat,path,sides=8,loop=false){
   current.push({name,mat,path,sides,loop})
  }
  // [elevation, width radius, depth radius, lateral offset, longitudinal offset].
  function profile(name,mat,rows,sides=12,half=0){
   current.push({name,mat,rows,sides,half})
  }
  function pearl(name,mat,x,y,z,w,h,d){
   profile(name,mat,[-1.53,-.85,0,.85,1.53].map(a=>[y+sin(a)*h,cos(a)*w,cos(a)*d,x,z]),10)
  }
  function loop(name,mat,fn,count=16,sides=6){
   tube(name,mat,range(count,i=>fn(i*2*pi/count)),sides,true)
  }

  // The lens is a separate front patch over a concave light well. A tucked
  // lower pole and wider crown give each socket its hanging pear silhouette.
  set('Chalice');
  const contours=range(13,i=>{
   const a=(i/12-.5)*3.11,y=sin(a),r=cos(a)*(.92+.19*y);
   return [1.18*y,r,.82*r,0,-.045*y];
  });
  profile('Vitellus','fluid',contours,14,-1);
  profile('Amnion','lens',contours,14,1);
  function lip(t,w,z,r){
   const y=sin(t),x=cos(t)*(.92+.19*y);
   return [x*w,1.18*y*w,z-.045*y,r*(1+.19*sin(3*t)+.18*y)]
  }
  loop('Socket','carapace',a=>lip(a,1.062,-.075,.149),22,10);
  loop('Collar','gilt',a=>lip(a,1.013,.079,.063),22,8);
  loop('Filament','gilt',a=>lip(a,.979,.102,.016),22,5);
  for(const s of [-1,1]){
   tube('Mandible','tendon',[[0,-1.23,.055,.012],[s*.52,-.96,.14,.046],[s*.94,-.32,.081,.088],[s*1.03,.39,.066,.094],[s*.81,.96,.095,.105],[s*.41,1.21,.17,.13],[s*.29,1.56,0,.045]]);
   tube('Hood','gilt',[[s*1.04,.26,.1,.01],[s*.87,.75,.2,.043],[s*.61,1.04,.24,.086],[s*.27,1.15,.22,.091],[0,1.18,.19,.037]]);
   tube('Gullet','carapace',[[s*.61,.99,.1,.034],[s*.39,1.27,.1,.136],[s*.28,1.62,-.09,.107],[s*.37,1.84,-.24,.05]]);
   pearl('Pore','suit',s*.34,1.24,.21,.115,.118,.074);
   pearl('Pit','nerve',s*.34,1.24,.275,.04,.057,.024);
  }
  tube('Cord','carapace',[[0,1.09,.1,.145],[0,1.4,.15,.195],[.15,1.78,-.18,.122],[-.07,2.13,-.41,.148],[.04,2.74,-.35,.105]]);
  profile('Throat','gilt',[[-1.28,.197],[-1.25,.33],[-1.19,.33],[-1.16,.378],[-1.02,.52],[-.99,.558],[-.919,.56],[-.891,.513]],16);
  profile('Phial','opal',[[-1.812,.015],[-1.759,.089],[-1.655,.117],[-1.282,.141],[-1.221,.133]],10);
  pearl('Droplet','gold',0,-1.715,.045,.052,.082,.054);
  for(const s of [-1,1])for(let i=0;i<3;i++){
   const x=s*(.21+.227*i),y=1.48-.134*i,r=[.116,.078,.09][i];
   loop('Trabecula','ivory',a=>[x+cos(a)*r,y+sin(a)*r*1.41,.148+.049*sin(a),.035],8,5);
  }
  // Curled in profile. The bent spine, shin and forearm stay distinct
  // through the membrane. Faces point obliquely toward the newborn.
  for(const machine of [false,true]){
   set(machine?'Android':'Human');
   const plate=machine?'ivory':'suit',skin=machine?'carapace':'suit';
   const head=machine?'ivory':'carapace';
   tube('Spine',skin,[[-.02,-.48,0,.15],[-.22,-.36,0,.222],[-.38,-.1,-.03,.173],[-.38,.22,-.03,.211],[-.31,.45,.01,.153],[-.25,.62,.045,.089]],10);
   pearl('Chest',plate,-.263,.205,.018,.236,.253,.254);
   pearl('Skull',head,-.2,.655,.038,.224,.232,.206);
   if(machine){
    tube('Mask','ivory',[[-.18,.79,.055,.117],[-.07,.711,.086,.164],[.015,.573,.125,.095],[.003,.51,.123,.032]]);
    for(let i=0;i<4;i++)tube('Costal','gilt',[[-.474,.234-.087*i,.02,.026],[-.305,.146-.075*i,.23-.014*i,.023],[-.075,.194-.09*i,.097,.019]],6);
    tube('Optic','aqua',[[-.12,.7,.228,.012],[.035,.689,.19,.022],[.093,.666,.103,.01]],6)
   }else{
    pearl('Faceplate','visor',-.077,.661,.121,.163,.125,.149);
    tube('Brow','gilt',[[-.284,.717,.237,.015],[-.107,.776,.24,.032],[.052,.75,.181,.019],[.06,.711,.077,.009]]);
    tube('Breather','carapace',[[-.197,.534,.183,.072],[-.067,.532,.194,.086],[.048,.572,.085,.064]])
   }
   pearl('Temple','gilt',-.29,.642,.235,.075,.09,.04);
   pearl('Sensor','aqua',-.29,.642,.272,.035,.038,.012);
   for(const s of [-1,1]){
    const z=s*.158,k=.017+s*.075;
    const knee=[.32-k,.108-k,z],ankle=[.103-k,-.566,z*.87];
    const wrist=[.29-k,-.07-k,s*.266],elbow=[-.177,-.096,s*.287];
    const shoulder=[-.32,.297,s*.244];
    const limb=(name,a,b,r)=>tube(name,plate,[a.concat(r*.46),a.map((v,i)=>.78*v+.22*b[i]).concat(r),a.map((v,i)=>.25*v+.75*b[i]).concat(r*.83),b.concat(r*.43)],8);
    limb('Thigh',[-.148,-.383,z*.8],knee,machine?.117:.158);
    limb('Tibia',knee,ankle,machine?.076:.11);
    limb('Foot',ankle,[.38-k,-.621,z],.086);
    limb('Arm',shoulder,elbow,machine?.066:.091);
    limb('Cuff',elbow,wrist,machine?.054:.075);
    limb('Fingers',wrist,[.395-k,.03-k,s*.205],.052);
    for(const [p,r] of [[knee,.111],[ankle,.068],[elbow,.07],[shoulder,.118]]){
     pearl('Joint',machine?'gilt':'carapace',...p,r,r,r);
     if(machine)pearl('Pivot','suit',p[0],p[1],p[2]+s*r*.77,r*.52,r*.52,r*.29)
    }
   }
  }
  set('Galerta');
  profile('Bell','opal',[[.126,.04,.058],[.095,.34,.264],[.018,.566,.401],[.17,.516,.395],[.36,.41,.327],[.543,.244,.193],[.59,.025,.02]],16);
  pearl('Nucleus','aqua',0,.025,.048,.207,.19,.188);
  for(let i=0;i<9;i++){
   const a=2*pi*i/9;
   tube('Ray',i%3?'ivory':'aqua',[[0,.589,.016,.009],[.224*cos(a),.557,.18*sin(a),.017],[.384*cos(a),.421,.315*sin(a),.013],[.543*cos(a),.18,.415*sin(a),.02],[.562*cos(a),.014,.41*sin(a),.009]],5);
   tube('Tendril',i%3?'opal':'aqua',range(8,j=>{
    const f=j/7,u=a+f*1.59;
    return [(.35-.17*f)*cos(u)+.117*sin(f*6+a*.4),.072-f*(.813+.14*sin(3*a)),(.239-.06*f)*sin(u),.043-.04*f]
   }),6)
  }
  for(let i=-1;i<=1;i++)pearl('Eye','ruby',.147*i,.145+.028*(1-i*i),.403-.02*i*i,.056,.069,.061);
  loop('Frill','aqua',a=>[.56*cos(a),.052+.051*sin(a*7),.412*sin(a),.017],28,5);
  // Nested courses recede from the three hero sockets. Arc them toward
  // the centreline and pack smaller cells in the seams between courses.
  for(let row=0;row<4;row++){
   const n=[9,10,9,10][row];
   for(let j=0;j<n;j++){
    const u=j-(n-1)/2,x=u*1.79+(row===0?Math.sign(u)*.46:0);
    const scale=row===0&&Math.abs(u)<2?1:.72+.072*cos(7*row+j*2.7);
    const y=[5.99,7.88,6.09,7.89][row]+.2*sin(4*u+row)+.043*x*x;
    const z=[-2.52,-2.16,.74,2.38][row]+.013*x*x;
    const facing=row<2?0:pi;
    pods.push({x,y,z,scale,turn:facing-.068*x*(row<2?1:-1),pitch:.31+.05*cos(j),roll:.092*sin(4*u-row),
     kind:['Human','Android','Galerta'][(j+row*2)%3]})
   }
  }
  set('Vault');
  for(const s of [-1,1]){
   // Continuous weight-bearing vault behind the collar forest.
   for(let i=0;i<4;i++){
    const z=-2.56+i*2;
    const arc=[[s*9.17,.01,z,.3],[s*8.95,1.14,z,.49],[s*8.95,4.52,z,.39],[s*8.55,7.08,z,.4],
     [s*7.53,9.255,z,.48],[s*4.4,10.22,z,.44],[0,10.42,z,.235]];
    tube('Arch','temple',arc,10);
    tube('Edge','gilt',arc.map(([x,y,d,r])=>[x,y,d+r*.94,.084]));
    tube('Capillary','nerve',arc.map(([x,y,d,r])=>[x-s*r*.53,y-r*.41,d+r*.78,.023]),5);
    tube('Ligament','tendon',[[s*8.05,0,z-.47,.036],[s*8.96,.79,z-.29,.24],[s*8.72,3.54,z-.46,.14],[s*8.92,5.75,z+.19,.245],[s*7.64,8.52,z+.53,.12],[s*4,9.79,z+.38,.08]]);
   }
   for(let i=0;i<3;i++){
    const x=1.13+i*2.58;
    tube('Keel','carapace',[[s*x,9.39,-3.94,.035],[s*x,10.15,-2.47,.215],[s*x,10.11,.26,.23],[s*x,10.22,3.49,.18],[s*x,9.11,4.77,.062]])
   }
   // The doorway remains 5.44 x 4.52 m clear. The paired cusps grow
   // outward into the old stone jambs on both faces of the moving wall.
   for(let i=0;i<5;i++){
    const x=3.09+1.314*i,z=-3.74+.84*i;
    const shape=[[s*(x+.47),-.04,z+.62,.27],[s*(x+.048),.33,z+.34,.285],
     [s*x,.99,z,.277],[s*(x+.215),2.73,z-.013,.313],[s*(x+.157),3.91,z,.29],
     [s*(x-.43),4.74+i*.15,z-.049,.255],[s*(x-1.42),5.18+i*.22,z-.148,.153],[s*(x-2.55),5.27+i*.32,z-.317,.015]];
    if(i>0)for(const p of shape){p[2]=-3.72+(.93*i)*Math.pow(Math.abs(p[0])/9.53,1.5)}
    tube('Rib','temple',shape,12);
    tube('Costa','gilt',shape.map(([x,y,z,r])=>[x-.55*r*s,y-.38*r,z+.761*r,r*.245]));
    tube('Nerve','nerve',shape.map(([x,y,z,r])=>[x-.54*r*s,y-.38*r,z+.985*r,r*.063]),5);
    tube('Root','tendon',[[s*(x-1.68),.018,z+1.39,.009],[s*(x-.56),.045,z+.97,.052],[s*(x+.16),.213,z+.55,.16],[s*(x+.36),1.27,z+.11,.108],[s*(x+.32),2.54,z+.05,.028]]);
    if(i===0)tube('OuterRib','gilt',shape.map(([x,y,,r])=>[x,y,-4.88,r*.62]));
   }
   for(let i=0;i<3;i++){
    const f=i*.212;
    const vein=[[s*(6.71+f),.018,4.8,.051],[s*(5.78+f),.027,3.16,.048],[s*(3.28+f),.025,1.14,.044],[s*(2.03+f),.019,.22,.036],[s*(1.4+f),.02,-1.88,.036],[s*(.68+f),.017,-4.93,.014]];
    tube('Guide',i===1?'nerve':'gilt',vein)
   }
  }
  // Individually retracting leaves. Local origins coincide with the two
  // server-side leaf pivots, so the ribs follow even a partially open gate.
  for(const s of [-1,1]){
   set(s<0?'West':'East');
   for(const f of [-1,1]){
    for(let i=0;i<=6;i++){
     const y=.18+.49*i;
     const arc=[[-s*1.211,y,.24*f,.034],[-s*.894,y+.097,.277*f,.111],[-s*.11,y+.521,.277*f,.128],[s*.764,y+.793,.278*f,.096],[s*1.318,y+.967,.263*f,.011]];
     tube('Fold',i%2?'tendon':'carapace',arc,9);
     tube('Braid','gilt',arc.map(([x,y,z,r])=>[x,y-.35*r,z+f*r*.94,r*.21]),6)
    }
    const cusp=[[-1.262,.04,.26,.043],[-1.22,.96,.272,.109],[-1.128,2.26,.278,.154],[-1.22,3.58,.272,.109],[-1.262,4.46,.26,.046]];
    tube('Lip','gilt',cusp.map(([x,y,z,r])=>[s*x,y,f*z,r]),10);
    tube('Seam','nerve',cusp.map(([x,y,z,r])=>[s*x,y,f*(z+r),r*.233]),6);
   }
  }
  // The only warm, awake capsule. At the back of the chamber it floats
  // clear of players and the central path to the exit.
  set('Awakening');
  const cy=3.27,cz=2.51;
  const walls=[[-2.08,.38],[-1.92,.557],[-1.63,.656],[-1,.684],[0,.69],[1,.684],[1.63,.656],[1.92,.557],[2.08,.38]];
  const horizontal=(name,mat,rows,half=0)=>{
   current.push({name,mat,rows:rows.map(([x,r])=>[x,r,r,cy,cz]),sides:20,half,horizontal:true})
  };
  horizontal('Sunrise','dawn',walls,1);
  horizontal('Glass','honey',walls,-1);
  for(const s of [-1,1]){
   horizontal('Socket','carapace',[[1.81,.59],[1.97,.627],[2.09,.576],[2.36,.511],[2.56,.374],[2.69,.211],[2.7,.015]].map(([x,r])=>[x*s,r]).sort((a,b)=>a[0]-b[0]));
   for(const [x,r,w] of [[1.82,.637,.053],[1.97,.625,.034],[2.41,.48,.068],[2.63,.312,.046]]){
    loop('Ferrule','gilt',a=>[s*x,cy+r*cos(a),cz+r*sin(a),w],20)
   }
   for(let i=0;i<8;i++){
    const a=pi*i/4;
    tube('Flute','gilt',[[1.92,.617,.022],[2.12,.577,.05],[2.43,.463,.045],[2.645,.283,.025]].map(([x,r,w])=>[x*s,cy+cos(a)*r,cz+sin(a)*r,w]),6)
   }
   pearl('Pilot','gold',s*2.68,cy,cz,.212,.167,.167);
   for(let j of [-1,1]){
    const cable=[[2.256,cy+.48,cz+j*.14,.072],[2.633,cy+.727,cz+j*.153,.102],[2.989,4.81,cz+j*.136,.118],[3.22,6.04,cz+j*.179,.117],[3.7,7.44,cz+j*.34,.18],[4.4,10.26,cz+j*.58,.078]];
    tube('Cord','carapace',cable.map(([x,y,z,r])=>[s*x,y,z,r]));
    for(const [x,y,z,r] of cable.slice(1,-1))profile('Cinch','gilt',[[-.053,1.17],[0,1.28],[.053,1.17]].map(([dy,k])=>[y+dy,r*k,r*k,x*s,z]))
   }
  }
  // Inclined spine, an upturned mask and one hand reaching for the lens.
  const limb=(name,mat,path)=>tube(name,mat,path.map(([x,y,z,r])=>[x,cy+y,cz+z,r]),9);
  limb('Cuirass','suit',[[-.95,-.01,0,.082],[-.738,-.082,.031,.198],[-.572,-.112,0,.204],[-.375,-.214,0,.139],[-.083,-.253,0,.175],[.094,-.232,0,.073]]);
  pearl('Helm','carapace',-1.044,cy+.034,cz,.178,.184,.174);
  pearl('Mask','visor',-1.002,cy+.138,cz-.068,.138,.096,.134);
  for(const s of [-1,1]){
   const y=s*.114;
   limb('Knee','suit',[[-.162,-.265,s*.116,.11],[.128,-.148,s*.122,.128],[.435+y,.093+y,s*.156,.096],[.621+y,.053+y,s*.148,.077],[.847,-.193+y,s*.146,.072],[1.097,-.297+y,s*.125,.048]]);
   limb('Boot','carapace',[[.87,-.209+y,s*.125,.082],[1.141,-.28+y,s*.127,.085],[1.24,-.151+y,s*.132,.058],[1.251,-.095+y,s*.128,.017]]);
   const h=s>0?.31:-.29;
   limb('Reach','suit',[[-.77,-.069,s*.144,.099],[-.624,-.09,s*.224,.079],[-.471,-.176,s*.251,.069],[-.243,h*.51,s*.213,.067],[-.136,h,s*.172,.045],[-.054,h+.04,s*.172,.035]]);
   for(let i=0;i<4;i++)limb('Finger','ivory',[[-.082,h+.021,s*.164+i*.012,.013],[-.022+.018*i,h+.081-i*.014,s*.17,.01],[.011+.012*i,h+.109-i*.017,s*.158,.005]])
  }
  set('Seal');
  for(const r of [.22,.42,1.027,1.34,1.864,1.981,2.21]){
   loop('Orbit',r===1.981||r===.42?'gold':'gilt',a=>[cos(a)*r,.014,cz+sin(a)*r,.016],32)
  }
  for(let k=0;k<9;k++){
   const a=2*pi*k/9;
   tube('Inlay','gilt',[a,a+.888*pi].map(b=>[cos(b)*1.864,.01,cz+sin(b)*1.864,.011]),5)
  }
  return {groups,pods}
 }
 function matrix(T,p){
  return new T.Matrix4().compose(new T.Vector3(p.x,p.y,p.z),
   new T.Quaternion().setFromEuler(new T.Euler(p.pitch,p.turn,p.roll,'YXZ')),
   new T.Vector3(p.scale,p.scale,p.scale))
 }
 function sections(T,item,native=false){
  const V=T.Vector3,steps=native?Math.min(item.sides,8):item.sides;
  const count=steps+(item.half?1:0);
  if(item.rows){
   return item.rows.map(([y,w,d=w,x=0,z=0])=>range(count,i=>{
    const a=pi*(item.half?(item.half<0?1:0)+i/steps:2*i/steps);
    return item.horizontal?new V(y,x+w*cos(a),z+d*sin(a)):new V(x+w*cos(a),y,z+d*sin(a))
   }))
  }
  const {path,loop}=item,n=path.length,m=loop?n:n-1;
  const curve=new T.CatmullRomCurve3(path.map(q=>new V(...q)),loop,'catmullrom',.42);
  const k=m*(native?1:n>12?1:2),frames=curve.computeFrenetFrames(k,!!loop);
  return range(k+(loop?0:1),j=>{
   const t=m*j/k,l=Math.min(m-1,Math.floor(t));
   const r=path[l][3]*(1-t+l)+path[(l+1)%n][3]*(t-l),p=curve.getPoint(j/k);
   return range(steps,i=>{
    const a=2*pi*i/steps;
    return p.clone().addScaledVector(frames.normals[j],r*cos(a)).addScaledVector(frames.binormals[j],-r*sin(a))
   })
  })
 }
 // Use a single indexed mesh per finish family and assembly. All the
 // pods on both sides instance one socket and just three captive poses.
 function geometry(T,items,tileUV,coarse=false){
  const buckets=new Map();
  for(const item of items){
   const [tile,rgb]=finishes[item.mat],key=tile>=0?'relic':item.mat==='nerve'?'team':tile===-1?'light':item.mat;
   if(!buckets.has(key))buckets.set(key,{pos:[],uv:[],rgb:[],idx:[],weld:[]});
   const b=buckets.get(key),first=b.pos.length/3,ink=new T.Color(rgb);
   const shape=coarse?{...item,sides:item.half?8:item.loop?4:5}:item;
   const rows=sections(T,shape,coarse),R=rows.length,K=rows[0].length;
   const h=R-1+(item.loop?1:0),w=K-(item.half?1:0);
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const p=rows[j%R][i%K],a=first+(w+1)*j+i;
    b.pos.push(p.x,p.y,p.z);
    const u=i/w,v=j/h;
    if(tile>=0)b.uv.push(...tileUV(tile,u,v));else b.uv.push(u,v);
    b.rgb.push(ink.r,ink.g,ink.b);
    if(i===K)b.weld.push([a,a-K]);
    if(j===R)b.weld.push([a,a-R*(w+1)]);
    if(j<h&&i<w){
     const n=a+w+1;
     if(item.horizontal)b.idx.push(a,n+1,n,a,a+1,n+1);
     else b.idx.push(a,n,n+1,a,n+1,a+1)
    }
   }
  }
  const out=[];
  for(const [key,b] of buckets){
   const g=new T.BufferGeometry();
   for(const [name,arr,k] of [['position',b.pos,3],['uv',b.uv,2],['color',b.rgb,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(arr,k));
   g.setIndex(b.idx);g.computeVertexNormals();
   const n=g.attributes.normal,tmp=new T.Vector3(),v=new T.Vector3();
   for(const [a,d] of b.weld){
    v.fromBufferAttribute(n,a).add(tmp.fromBufferAttribute(n,d)).normalize();
    n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(d,v.x,v.y,v.z)
   }
   out.push({key,g})
  }
  return out
 }
 // Heartbeat and the small secondary valve closure in the sample.
 function pulse(t){
  const wave=(x,w)=>Math.exp(-((x-Math.floor(x+.5))**2)/w);
  return (.77+.19*Math.cos(pi*t))*(wave(t-.044,.008)+.64*wave(t-.281,.011))
 }
 function mount(T,{lifts,leaves,team,relicSurface,relicUV,shrine,paving,warmStone}){
  const {groups,pods}=design(),clock={value:0},beat={value:0};
  const livePod={value:new T.Vector3(0,-100,0)},wake={value:0};
  const data={};
  for(const [key,items] of Object.entries(groups))data[key]=geometry(T,items,relicUV);
  const eggTypes=['Chalice','Human','Android','Galerta'];
  for(const name of eggTypes){
   const parts=groups[name].filter(a=>!['Pit','Hood','Trabecula','Pivot','Costal','Ray','Finger'].includes(a.name));
   data[name+'Far']=geometry(T,parts,relicUV,true)
  }
  const materials={
   relic:relicSurface({vertexColors:true,side:T.DoubleSide,emissive:0x100b09}),
   temple:warmStone(shrine.clone()),rock:warmStone(paving.clone()),
   light:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  };
  materials.temple.vertexColors=true;materials.temple.side=T.DoubleSide;
  // There are two surfaces per window. The back is opaque so no sort
  // between eggs is needed. The front adds thin-film glints over the body.
  for(const name of ['lens','fluid','honey','dawn']){
   const glass=name==='lens'||name==='honey',awake=name==='honey'||name==='dawn';
   materials[name]=new T.ShaderMaterial({
    uniforms:{clock,beat,livePod,wake,awake:{value:+awake},glass:{value:+glass}},
    transparent:glass,depthWrite:!glass,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec3 N,E;varying vec2 v;
     uniform vec3 livePod;uniform float wake;varying float response;
     void main(){
      vec4 p=vec4(position,1.);vec3 n=normal;v=uv;response=0.;
      #ifdef USE_INSTANCING
       p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
       response=wake*(1.-step(.04,distance(instanceMatrix[3].xyz,livePod)));
      #endif
      vec4 q=modelViewMatrix*p;
      E=-q.xyz;N=normalMatrix*n;gl_Position=projectionMatrix*q;
     }`,
    fragmentShader:`varying vec3 N,E;varying vec2 v;
     uniform float clock,beat,awake,glass;varying float response;
     void main(){
      vec3 e=normalize(E),n=normalize(N),r=reflect(-e,n);
      float rim=pow(1.-clamp(abs(dot(n,e)),0.,1.),2.4);
      float edge=pow(abs(2.*v.x-1.),3.);
      float stripe=sin(43.*v.x+9.*sin(v.y*7.+clock*.13));
      float vig=sin(v.x*3.14159)*sin(v.y*3.14159);
      float heat=max(awake,response);
      float pulse=beat*(.06+.22*heat);
      vec3 hue=mix(vec3(.18,.50,.65),vec3(1.,.345,.046),heat);
      vec3 col=hue*(.14+.48*vig+pulse+.054*stripe+.12*edge);
      float alpha=1.;
      if(glass>.5){
       float top=pow(max(0.,dot(r,normalize(vec3(-.29,.83,.47)))),36.);
       float arc=pow(max(0.,1.-abs(r.y+.04*r.x-.47)),39.);
       float band=pow(max(0.,1.-abs(r.x+.29*r.y-.75)),51.);
       float glint=top+arc*.55+band*.34;
       vec2 grid=vec2(61.,47.)*v+vec2(.09,.76)*clock;
       float seed=fract(sin(dot(floor(grid),vec2(7.13,55.25)))*331.79);
       float dust=step(.93,seed)*(1.-smoothstep(.01,.115,length(fract(grid)-.5)));
       float ring=heat*pow(max(0.,1.-abs(fract(v.y+clock*.065)-.5)),195.);
       col=hue*(.37+rim*.98+edge*.35+pulse)+vec3(.69,.85,.98)*glint+vec3(1.,.71,.29)*(ring+dust);
       alpha=clamp(.06+rim*.56+glint*.56+edge*.21+ring*.45+dust*.48,.06,.94);
      }
      gl_FragColor=vec4(col,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`
   })
  }
  const stages=[];
  for(let id=0;id<2;id++){
   const lift=lifts[id],root=new T.Group(),interior=new T.Group();
   root.name='Cradle';root.rotation.y=id?pi:0;lift.add(root);root.add(interior);
   const cellSets=[],waking=new T.Group();
   interior.add(waking);
   const piping=new T.MeshBasicMaterial({color:team(id),side:T.DoubleSide});
   function attach(parent,key,instances=null){
    for(const {g,key:finish} of data[key]){
     const m=finish==='team'?piping:materials[finish];
     const mesh=instances?new T.InstancedMesh(g,m,instances.length):new T.Mesh(g,m);
     if(instances)instances.forEach((p,i)=>mesh.setMatrixAt(i,matrix(T,p)));
     mesh.name=key+' '+finish;parent.add(mesh)
    }
   }
   attach(root,'Vault');attach(interior,'Seal');attach(waking,'Awakening');
   // Share the sockets across both teams. A second, coarse set preserves
   // every occupant in the distance without drawing the fine jewellery.
   for(const type of eggTypes){
    const cells=pods.filter(p=>type==='Chalice'||p.kind===type).map(p=>({...p,transform:matrix(T,p)}));
    for(const far of [false,true]){
     const batch=new T.Group();
     attach(batch,type+(far?'Far':''),cells);interior.add(batch);
     for(const m of batch.children)m.computeBoundingSphere();
     cellSets.push({batch,cells,far,mask:0})
    }
   }
   for(const {leaf,b} of leaves)if(leaf.parent===lift){
    const hinge=new T.Group();hinge.rotation.y=root.rotation.y;leaf.add(hinge);
    attach(hinge,b.x*(id?-1:1)<0?'West':'East')
   }
   // Recessed gold light pool, projected onto the deck. No shadow or
   // post-processing pass. The two wave fronts run out from the seal.
   const pool=new T.Mesh(new T.PlaneGeometry(5.1,4.78),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{clock,beat},
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock,beat;
     void main(){
      float r=length(v);
      float t=fract(clock-r*.56);
      float wave=exp(-19.*t)+.67*exp(-21.*fract(t+.75));
      float bloom=exp(-3.9*r)*(1.2+.65*beat);
      gl_FragColor=vec4(1.,.42,.09,(bloom+.22*wave)*(1.-smoothstep(.58,1.,r)));
     }`
   }));
   pool.rotation.x=-pi*.5;pool.position.set(0,.007,2.51);interior.add(pool);
   stages.push({root,interior,waking,cellSets,piping,id})
  }
  const update=(p,w,god,q)=>{
   const t=clock.value=audioTime===null?w.t:audioTime;
   beat.value=pulse(t);
   // A pressure lock sounds at a specific sleeper, and its lens warms
   // briefly. The voice carries a Web Audio timestamp including pre-roll.
   wake.value=0;
   if(speaker&&speaker.team===(p.z<0?1:0)){
    const age=speakerTime-speaker.at;
    if(age>=0&&age<speaker.length){
     const x=speaker.x*(speaker.team?-1:1);
     let best=Infinity;
     for(const c of pods)if(c.kind===['Human','Android','Galerta'][speaker.form]){
      const cost=Math.abs(c.x-x)+Math.abs(c.y-6)+Math.abs(c.z+2.52);
      if(cost<best){best=cost;livePod.value.set(c.x,c.y,c.z)}
     }
     wake.value=Math.min(1,age*4,(speaker.length-age)*2)
    }
   }
   materials.light.color.setScalar(.76+.24*beat.value);
   for(const {root,interior,waking,cellSets,piping,id} of stages){
    const x=p.x*(id?-1:1),y=p.y-w.baseY,z=p.z*(id?-1:1)-50;
    // Keep the board unobstructed in god view and make room for a
    // vertical huntjump through scenery above the moving refuge.
    root.visible=!god&&x*x+y*y+z*z<44*44;
    interior.visible=root.visible&&z> -8&&z<6&&Math.abs(x)<13&&y> -3&&y<12;
    piping.color.setHex(team(id)).multiplyScalar(.69+.23*beat.value);
    if(!interior.visible)continue;
    const eye=y+(p.crouch?.94:1.58);
    waking.visible=Math.abs(x)>3.06||Math.abs(eye-3.27)>1.12||Math.abs(z-2.51)>1.19;
    const limit=q<.78?31:65;
    for(const set of cellSets){
     // A 38-bit mask fits exactly in a JS number. Only update instance
     // buffers when changing distance bands or passing through a pod.
     let mask=0;
     for(let i=0;i<set.cells.length;i++){
      const c=set.cells[i],d=(x-c.x)**2+(eye-c.y)**2+(z-c.z)**2;
      if(d>(1.88*c.scale)**2&&set.far===(d>limit))mask+=2**i
     }
     set.batch.visible=!!mask;
     if(!mask||mask===set.mask)continue;
     set.mask=mask;
     for(const m of set.batch.children){
      m.count=0;
      for(let i=0;i<set.cells.length;i++)if(Math.floor(mask/2**i)%2)m.setMatrixAt(m.count++,set.cells[i].transform);
      m.instanceMatrix.needsUpdate=true
     }
    }
   }
  }
  // A second view of the actual prisoners slips through the imposed
  // image. Only the lesson renderer allocates this small colour target.
  let dream;
  function prison(){
   const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1.43,-1.43,.01,12);
   eye.position.z=5;
   scene.background=new T.Color(0x040608);
   const bodies=[];
   const metal=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:21,specular:0x96a6a2});
   const captive=metal.clone();
   captive.emissive.setHex(0x84b7d3);
   const key=new T.DirectionalLight(0xffcf96,4.6),rim=new T.DirectionalLight(0x9fe5ff,6);
   key.position.set(-3,4,2);rim.position.set(4,1,-1);
   scene.add(new T.HemisphereLight(0xc0eaff,0x714431,1.4),key,rim);
   for(const [side,kind] of [[-1,'Human'],[1,'Android'],[0,'Galerta']]){
    const cell=new T.Group(),body=new T.Group();
    scene.add(cell);cell.add(body);
    cell.position.z=side?0:-2;
    cell.rotation.y=-side*.24;
    cell.scale.setScalar(side?1.09:.67);
    cell.position.y=side?-.085:.58;
    for(const name of ['Chalice',kind])for(const {g,key} of data[name+'Far']){
     const mat=key==='relic'?(name===kind?captive:metal):materials[key]||materials.light;
     (name===kind?body:cell).add(new T.Mesh(g,mat))
    }
    bodies.push({body,cell,side})
   }
   const target=new T.WebGLRenderTarget(640,360);
   const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
   const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
    map:target.texture,transparent:true,opacity:.05,depthWrite:false,depthTest:false
   }));
   veil.position.z=-1;screen.add(veil);
   return {
    draw(renderer,t,age,ratio){
     const half=1.43*ratio;
     eye.left=-half;eye.right=half;eye.updateProjectionMatrix();
     for(const {body,cell,side} of bodies){
      cell.position.x=side*half*.68;
      const a=t+side*2.7;
      const tremor=(.6+.4*Math.sin(a*3.1))*(Math.sin(a*59)+.55*Math.cos(a*42));
      body.rotation.z=.038*tremor;
      body.position.x=.027*tremor;
      body.position.y=.044*Math.sin(a*3.4)+.012*tremor
     }
     veil.material.opacity=.05+.11*Math.exp(-Math.max(age,0)*2.2);
     const old=renderer.getRenderTarget();
     renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,eye);
     renderer.setRenderTarget(old);renderer.render(screen,ortho)
    },
    dispose(){target.dispose();metal.dispose();captive.dispose();veil.geometry.dispose();veil.material.dispose()}
   }
  }
  update.prison=(...args)=>(dream??=prison()).draw(...args);
  update.dispose=()=>dream?.dispose();
  return update
 }
 let audioTime=null,speaker=null,speakerTime=0;
 return {design,sections,finishes,matrix,geometry,mount,pulse,speaking:(who,time)=>{speaker=who;speakerTime=time},sync:t=>{audioTime=t}}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Cradle;
