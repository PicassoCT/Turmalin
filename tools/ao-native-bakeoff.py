#!/usr/bin/env python3
"""Native shader bake-off (Mesa EGL, no browser). Not a full-game FPS benchmark.

Run from repository root after checking out feat/ssao-baked-cubes:
  git show feat/ssao:Turmalin/dist/ao.js > /tmp/ao-reference.js
  python tools/ao-native-bakeoff.py --reference /tmp/ao-reference.js --out /tmp/ao-bakeoff

Requires Python numpy, Pillow, Node, Mesa libEGL and libGLESv2. Uses the actual
branch AO shader source, actual TM_Shell positions and generated AO map/UVs.
The receiver uses the branch's exact contact filter with a simple ambient and
direct light term. No game-specific PBR, actors, FX, AI, far LOD or networking.
"""
import argparse, ctypes as C, csv, json, math, os, re, statistics, subprocess, time
from pathlib import Path
import numpy as np
from PIL import Image
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'Turmalin/dist'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--reference',type=Path,required=True)
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--repeats',type=int,default=5)
parser.add_argument('--resolutions',default='1280x720,1920x1080')
args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
assert args.repeats>0
E=C.CDLL('libEGL.so.1'); G=C.CDLL('libGLESv2.so.2')
I=C.c_int;P=C.c_void_p;U=C.c_uint;F=C.c_float;B=C.c_ubyte
def api(lib,name,restype,*types):
    fn=getattr(lib,name);fn.restype=restype;fn.argtypes=types;return fn
get=api(E,'eglGetDisplay',P,P);init=api(E,'eglInitialize',U,P,C.POINTER(I),C.POINTER(I))
bind=api(E,'eglBindAPI',U,U);choose=api(E,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))
create=api(E,'eglCreateContext',P,P,P,P,C.POINTER(I));surface=api(E,'eglCreatePbufferSurface',P,P,P,C.POINTER(I));current=api(E,'eglMakeCurrent',U,P,P,P,P)
D=get(None);a=I();b=I();assert init(D,C.byref(a),C.byref(b)) and bind(0x30A0)
config=P();n=I();attrs=(I*13)(0x3033,1,0x3040,0x0040,0x3024,8,0x3023,8,0x3022,8,0x3025,24,0x3038)
assert choose(D,attrs,C.byref(config),1,C.byref(n)) and n.value
ctx=create(D,config,None,(I*3)(0x3098,3,0x3038));s=surface(D,config,(I*5)(0x3057,1,0x3056,1,0x3038))
assert ctx and s and current(D,s,s,ctx)
def gl(name,restype,*types):return api(G,'gl'+name,restype,*types)
string=gl('GetString',C.c_char_p,U)
driver={name:string(k).decode() for name,k in [('vendor',0x1f00),('renderer',0x1f01),('version',0x1f02),('glsl',0x8b8c)]}
print(json.dumps(driver),flush=True)
cs=gl('CreateShader',U,U);ss=gl('ShaderSource',None,U,I,C.POINTER(C.c_char_p),C.POINTER(I));compileShader=gl('CompileShader',None,U)
shaderiv=gl('GetShaderiv',None,U,U,C.POINTER(I));shaderlog=gl('GetShaderInfoLog',None,U,I,C.POINTER(I),P)
cp=gl('CreateProgram',U);attach=gl('AttachShader',None,U,U);link=gl('LinkProgram',None,U)
progiv=gl('GetProgramiv',None,U,U,C.POINTER(I));proglog=gl('GetProgramInfoLog',None,U,I,C.POINTER(I),P)
use=gl('UseProgram',None,U);loc=gl('GetUniformLocation',I,U,C.c_char_p)
uni1i=gl('Uniform1i',None,I,I);uni1f=gl('Uniform1f',None,I,F);uni2f=gl('Uniform2f',None,I,F,F)
unim4=gl('UniformMatrix4fv',None,I,I,B,P)
viewport=gl('Viewport',None,I,I,I,I);clear=gl('Clear',None,U);clearColor=gl('ClearColor',None,F,F,F,F)
enable=gl('Enable',None,U);disable=gl('Disable',None,U);depthMask=gl('DepthMask',None,B)
finish=gl('Finish',None);error=gl('GetError',U)
genB=gl('GenBuffers',None,I,C.POINTER(U));bindB=gl('BindBuffer',None,U,U);buffer=gl('BufferData',None,U,C.c_ssize_t,P,U)
genV=gl('GenVertexArrays',None,I,C.POINTER(U));bindV=gl('BindVertexArray',None,U)
attr=gl('VertexAttribPointer',None,U,I,U,B,I,P);attrEnable=gl('EnableVertexAttribArray',None,U);divisor=gl('VertexAttribDivisor',None,U,U)
genT=gl('GenTextures',None,I,C.POINTER(U));bindT=gl('BindTexture',None,U,U);texP=gl('TexParameteri',None,U,U,I)
texImage=gl('TexImage2D',None,U,I,I,I,I,I,U,U,P);active=gl('ActiveTexture',None,U);mipmap=gl('GenerateMipmap',None,U)
genF=gl('GenFramebuffers',None,I,C.POINTER(U));bindF=gl('BindFramebuffer',None,U,U);attachT=gl('FramebufferTexture2D',None,U,U,U,U,I)
status=gl('CheckFramebufferStatus',U,U);draw=gl('DrawArrays',None,U,I,I);drawInst=gl('DrawArraysInstanced',None,U,I,I,I)
read=gl('ReadPixels',None,I,I,I,I,U,U,P);pixelStore=gl('PixelStorei',None,U,I)
def obj(fn):o=U();fn(1,C.byref(o));return o.value
def shader(kind,source):
    sh=cs(kind);raw=source.encode();p=C.c_char_p(raw);length=I(len(raw));ss(sh,1,C.byref(p),C.byref(length));compileShader(sh)
    ok=I();shaderiv(sh,0x8b81,C.byref(ok))
    if not ok.value:
        text=C.create_string_buffer(8192);shaderlog(sh,8192,None,text);raise RuntimeError(text.value.decode()+'\n'+source)
    return sh
def program(v,f):
    p=cp();attach(p,shader(0x8b31,v));attach(p,shader(0x8b30,f));link(p);ok=I();progiv(p,0x8b82,C.byref(ok))
    if not ok.value:
        text=C.create_string_buffer(8192);proglog(p,8192,None,text);raise RuntimeError(text.value.decode())
    return p
def setu(p,key,value):
    l=loc(p,key.encode())
    if l<0:return
    if isinstance(value,(int,np.integer)):uni1i(l,int(value))
    elif isinstance(value,(float,np.floating)):uni1f(l,float(value))
    elif np.shape(value)==(2,):uni2f(l,*map(float,value))
    else:
        mat=np.ascontiguousarray(np.array(value,dtype=np.float32).T);unim4(l,1,0,mat.ctypes.data)
def tex(w,h,fmt,form,kind,data=None,linear=False,mips=False):
    o=obj(genT);bindT(0x0de1,o);pixelStore(0x0cf5,1)
    texP(0x0de1,0x2801,0x2703 if mips else (0x2601 if linear else 0x2600));texP(0x0de1,0x2800,0x2601 if linear else 0x2600)
    texP(0x0de1,0x2802,0x812f);texP(0x0de1,0x2803,0x812f)
    texImage(0x0de1,0,fmt,w,h,0,form,kind,None if data is None else data.ctypes.data)
    if mips:mipmap(0x0de1)
    return o
def fbo(w,h,depth=True,linear=False):
    f=obj(genF);bindF(0x8d40,f);color=tex(w,h,0x8058,0x1908,0x1401,linear=linear);attachT(0x8d40,0x8ce0,0x0de1,color,0)
    d=None
    if depth:
        d=tex(w,h,0x81a6,0x1902,0x1405);attachT(0x8d40,0x8d00,0x0de1,d,0)
    assert status(0x8d40)==0x8cd5
    return (f,color,d,w,h)
def target(t):
    bindF(0x8d40,t[0]);viewport(0,0,t[3],t[4])
def texture(unit,id):
    active(0x84c0+unit);bindT(0x0de1,id)
def vertexbuf(data):
    data=np.ascontiguousarray(data,dtype=np.float32);b=obj(genB);bindB(0x8892,b);buffer(0x8892,data.nbytes,data.ctypes.data,0x88e4);return b
def mesh(vertices,instances):
    vao=obj(genV);bindV(vao);vertexbuf(vertices)
    for index,count,offset in [(0,3,0),(1,3,12),(2,2,24)]:
        attrEnable(index);attr(index,count,0x1406,0,32,P(offset))
    vertexbuf(instances);attrEnable(3);attr(3,4,0x1406,0,16,None);divisor(3,1)
    return (vao,len(vertices),len(instances))
# Read the exact chamber geometry and UVs through the existing atlas JS runtime.
export="""
const fs=require('fs'),T=require('./Turmalin/dist/three.min.js'),src=require('./Turmalin/dist/room.js').parts.TM_Shell,{CubeShellAO}=require('./Turmalin/dist/cubeao.js');
const bake=CubeShellAO(T,src),[verts,sets]=src,p=[];
for(const [,ids] of sets)for(const i of ids)p.push(verts[i*3]/10000,verts[i*3+1]/10000+4,verts[i*3+2]/10000);
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();if(!bake.assign(g,4))throw Error('UV chart mismatch');
const a=g.attributes,n=a.normal.array,uv=a.uv1.array,out=new Float32Array(p.length/3*8);
for(let i=0;i<p.length/3;i++)out.set([p[3*i],p[3*i+1],p[3*i+2],n[3*i],n[3*i+1],n[3*i+2],uv[2*i],uv[2*i+1]],8*i);
fs.writeFileSync(process.argv[1],Buffer.from(out.buffer));fs.writeFileSync(process.argv[2],Buffer.from(bake.map.image.data));console.log(bake.map.image.width);
"""
npfile=args.out/'shell.f32';aofile=args.out/'atlas.r8'
atlas_size=int(subprocess.check_output(['node','-e',export,str(npfile),str(aofile)],cwd=ROOT,text=True).strip().splitlines()[-1])
vertices=np.fromfile(npfile,np.float32).reshape(-1,8);atlas=np.fromfile(aofile,np.uint8).reshape(atlas_size,atlas_size)
atlastex=tex(atlas_size,atlas_size,0x8229,0x1903,0x1401,atlas,linear=True,mips=True)
# 300 nearby exact shells (10x10x3), with a deterministic mix of rotations.
rooms=np.array([(8*x,8*y,8*z,(x+z+y)%4*math.pi/2) for y in range(-1,2) for z in range(-4,6) for x in range(-4,6)],np.float32)
shell=mesh(vertices,rooms)
# 50 opaque box proxies; these are not the game's character rigs.
def box(w,h,d):
    v=[]
    for axis in range(3):
        u=(axis+1)%3;t=(axis+2)%3
        for sign in (-1,1):
            points=[]
            for su,st in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                p=np.zeros(3);p[axis]=sign*np.array([w,h,d])[axis]/2;p[u]=su*np.array([w,h,d])[u]/2;p[t]=st*np.array([w,h,d])[t]/2;p[1]+=h/2
                points.append(p)
            indices=(0,1,2,0,2,3) if sign>0 else (0,2,1,0,3,2)
            norm=np.zeros(3);norm[axis]=sign
            for i in indices:v.append([*points[i],*norm,0,0])
    return np.array(v,np.float32)
rng=np.random.default_rng(42)
actors=[(2.4,.385,-2.25,0),(-1.6,.385,-2.55,.55),(2.8,.385,1.65,1.0)]
for i in range(47):
    x,z=rng.integers(-4,6,2);y=rng.integers(-1,2);actors.append((x*8+rng.uniform(-2.8,2.8),y*8+.385,z*8+rng.uniform(-2.8,2.8),rng.uniform(0,math.tau)))
players=mesh(box(.5,1.72,.38),np.array(actors,np.float32))
GLSL='#version 300 es\nprecision highp float;precision highp int;\n'
scene_vertex=GLSL+"""
layout(location=0) in vec3 position;layout(location=1) in vec3 normal;layout(location=2) in vec2 uv1;layout(location=3) in vec4 placement;
uniform mat4 vp;uniform float isShell;out vec3 worldN;out vec2 chart;
void main(){float c=cos(placement.w),s=sin(placement.w);mat3 r=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
 vec3 p=position;
 if(isShell>.5)p=(position-vec3(0.,4.,0.))*.999+vec3(0.,4.,0.); // live game uses .999 scale
 // translate after rotating around the cube's local vertical axis
 p=r*p+placement.xyz;
 worldN=r*normal;chart=uv1;gl_Position=vp*vec4(p,1.);}
"""
depth_program=program(scene_vertex,GLSL+'out vec4 color;void main(){color=vec4(0.);}')
quad_vertex=GLSL+"""
out vec2 coord;
void main(){vec2 xy=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));coord=xy;gl_Position=vec4(xy*2.-1.,0.,1.);}
"""
def get_sources(path):
    s=path.read_text()
    raw=re.search(r'fragmentShader:`(.*?)`',s,re.S).group(1)
    raw=raw.replace('varying vec2 coord;','in vec2 coord;').replace('gl_FragColor','color').replace('texture2D','texture')
    contact=re.search(r"replace\('#include <common>',`#include <common>(.*?)`\)",s,re.S).group(1).replace('texture2D','texture')
    return raw,contact
def final_shader(contact,variant):
    # Reproduce the exact dynamic contact function; represent Three's ambient
    # diffuse and baked aoMap separately from a simple fixed direct light.
    if variant=='off': term='float ao=1.;'
    elif variant=='baked-only': term='float ao=isShell>.5?mix(1.,texture(cubeAtlas,chart).r,.85):1.;'
    elif variant=='reference': term='float ao=arenaContact();'
    else: term='float ao=isShell>.5?min(mix(1.,texture(cubeAtlas,chart).r,.85),arenaBakedContact()):arenaContact();' if 'arenaBakedContact' in contact else 'float ao=isShell>.5?min(mix(1.,texture(cubeAtlas,chart).r,.85),arenaContact()):arenaContact();'
    return GLSL+contact+"""
    uniform sampler2D cubeAtlas;uniform float isShell;in vec3 worldN;in vec2 chart;out vec4 color;
    void main(){"""+term+"""
     vec3 n=normalize(worldN);float direct=.32*max(0.,dot(n,normalize(vec3(.4,.8,-.25))));
     float indirect=.62*ao;vec3 base=mix(vec3(.6,.65,.68),vec3(.59,.53,.44),isShell);
     vec3 rgb=base*(direct+indirect);color=vec4(pow(rgb,vec3(1./2.2)),1.);
    }"""
variants={}
for name,path,scale,radius,strength in [('reference',args.reference,.5,1.15,.85),('hybrid',DIST/'ao.js',.25,.85,.8)]:
    raw,contact=get_sources(path)
    variants[name]={'quad':program(quad_vertex,GLSL+'out vec4 color;\n'+raw),'final':program(scene_vertex,final_shader(contact,name)), 'scale':scale,'radius':radius,'strength':strength}
variants['off']={'final':program(scene_vertex,final_shader(get_sources(args.reference)[1],'off'))}
variants['baked-only']={'final':program(scene_vertex,final_shader(get_sources(args.reference)[1],'baked-only'))}
modes=('off','reference','hybrid','baked-only')
print('Actual AO mask and receiver functions compiled successfully for both branches',flush=True)
quad=obj(genV)
def perspective(fov,a,near=.099,far=390.):
    f=1/math.tan(math.radians(fov)/2)
    return np.array([[f/a,0,0,0],[0,f,0,0],[0,0,(far+near)/(near-far),2*far*near/(near-far)],[0,0,-1,0]],np.float32)
def view(eye,look):
    eye=np.array(eye);f=np.array(look)-eye;f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,f)
    m=np.eye(4);m[:3,:3]=np.array([r,u,-f]);m[:3,3]=-m[:3,:3]@eye
    return m
def drawScene(prog,mvp):
    use(prog);setu(prog,'vp',mvp)
    for m,flag in [(shell,1.),(players,0.)]:
        setu(prog,'isShell',flag);bindV(m[0]);drawInst(4,0,m[1],m[2])
def timed(fn):
    finish();t=time.perf_counter();fn();finish();return (time.perf_counter()-t)*1000
rows=[]
views={'interior':((.0,2.1,.6),(3.4,.62,-3.3)), 'gallery':((6.2,2.9,5.7),(-1.3,1.4,-2.9)), 'threshold':((.3,1.8,-3.05),(1.6,.68,-7.2))}
for res in args.resolutions.split(','):
    w,h=map(int,res.split('x'));proj=perspective(78,w/h);inverse=np.linalg.inv(proj)
    final=fbo(w,h);targets={}
    for name in ('reference','hybrid'):
        scale=variants[name]['scale'];sw,sh=math.ceil(w*scale),math.ceil(h*scale)
        targets[name]=(fbo(sw,sh),fbo(sw,sh,False,linear=(name=='hybrid')))
    def frame(name,mvp):
        v=variants[name];dms=ams=0.
        if name in targets:
            depth,mask=targets[name];sw,sh=depth[3:]
            def depth_pass():
                target(depth);enable(0x0b71);depthMask(1);clearColor(0,0,0,1);clear(0x4100);drawScene(depth_program,mvp)
            dms=timed(depth_pass)
            def mask_pass():
                target(mask);disable(0x0b71);depthMask(0);p=v['quad'];use(p);texture(0,depth[2]);setu(p,'depthTex',0);setu(p,'size',(sw,sh));setu(p,'invProjection',inverse);setu(p,'projectionScale',float(proj[1,1]*sh*.5));setu(p,'radius',v['radius']);bindV(quad);draw(4,0,3)
            ams=timed(mask_pass)
        def final_pass():
            target(final);enable(0x0b71);depthMask(1);clearColor(.04,.055,.07,1);clear(0x4100);p=v['final'];use(p)
            if name in targets:
                texture(0,mask[1]);texture(1,depth[2]);texture(2,atlastex);setu(p,'arenaAO',0);setu(p,'arenaDepth',1);setu(p,'cubeAtlas',2);setu(p,'arenaSize',(sw,sh));setu(p,'arenaFull',(w,h));setu(p,'arenaNearFar',(.099,390.));setu(p,'arenaStrength',v['strength'])
            if name=='baked-only':texture(2,atlastex);setu(p,'cubeAtlas',2)
            drawScene(p,mvp)
        fms=timed(final_pass)
        assert not error(),'GL error'
        return dms,ams,fms
    for label,(eye,look) in views.items():
        mvp=proj@view(eye,look)
        # Interleave to reduce order/thermal bias; warm each mode first.
        for mode in modes:frame(mode,mvp)
        for rep in range(args.repeats):
            order=list(modes)
            order=order[rep%len(modes):]+order[:rep%len(modes)]
            for mode in order:
                d,a,f=frame(mode,mvp)
                rows.append(dict(resolution=res,view=label,mode=mode,repeat=rep,depth_ms=d,mask_ms=a,receiver_ms=f,total_ms=d+a+f))
        for mode in modes:
            frame(mode,mvp)
            pixels=np.empty((h,w,4),np.uint8);read(0,0,w,h,0x1908,0x1401,pixels.ctypes.data)
            # Save the actual framebuffer, not an edited or generated illustration.
            Image.fromarray(pixels[::-1,:,:3]).save(args.out/f'{res}-{label}-{mode}.png')
        print(res,label,{mode:round(statistics.median(r['total_ms'] for r in rows if r['resolution']==res and r['view']==label and r['mode']==mode),2) for mode in modes},flush=True)
with (args.out/'raw.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=rows[0].keys());writer.writeheader();writer.writerows(rows)
summary=[]
for res in args.resolutions.split(','):
    for mode in modes:
        group=[r for r in rows if r['resolution']==res and r['mode']==mode]
        summary.append(dict(resolution=res,mode=mode,n=len(group),**{k:round(statistics.median(r[k] for r in group),3) for k in ('depth_ms','mask_ms','receiver_ms','total_ms')}))
result={'driver':driver,'rooms':len(rooms),'proxy_actors':len(actors),'shell_triangles':len(vertices)//3,'results':summary}
(args.out/'summary.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2),flush=True)
