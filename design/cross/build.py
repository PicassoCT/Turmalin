"""Rebuild the six-way cube from a captured pair of world-space Max meshes.
Run from TurmalinDev with Blender 4.5 in background mode. No source scene is written.
"""
import bpy,bmesh,json,itertools,subprocess,math
from pathlib import Path
from mathutils import Vector
D=Path(__file__).resolve().parent
layout=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./design/cross/layout.js'))"],cwd=D.parents[1]))
A,B,R,M,T=[layout[x] for x in ('A','B','R','M','T')]
source=json.loads((D/'source.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
sc.unit_settings.system='METRIC'
def add(name,v,f):
 d=bpy.data.meshes.new(name);d.from_pydata(v,[],f);d.update()
 o=bpy.data.objects.new(name,d);sc.collection.objects.link(o)
 return o
def inspect(o):
 b=bmesh.new();b.from_mesh(o.data)
 assert all(e.is_contiguous for e in b.edges),o.name
 assert b.calc_volume(signed=True)>0
 volume=b.calc_volume();b.free();return volume
# Quantize the original cutter to the subdivision lines of the outer Editable Poly.
stock,tool=source
for i in range(3):
 cuts=sorted(set(round(abs(p[i]-(4 if i==2 else 0)),4) for p in stock['vertices']))
 assert len(cuts)==3 and max(abs(a-b) for a,b in zip(cuts,[A,B,R]))<.001
 vals=[p[i]-(4 if i==2 else 0) for p in tool['vertices']]
 assert all(min(abs(v-d) for v in vals)<.08 for d in (-B,-A,A,B))
 assert min(vals)<-R and max(vals)>R
# Exact rectilinear difference of stock, central cavity and six cross cuts.
# A second pass machines twin pockets behind each corner plate for the two tracks.
grid=sorted(s*d for d in (A,B,B+.055,R-.055,R) for s in (-1,1))
cells=set()
for k in itertools.product(range(len(grid)-1),repeat=3):
 x,y,z=sorted(abs((grid[i]+grid[i+1])/2) for i in k)
 if z<B or (y<B and x<A):continue
 if y<B and B+.055<z<R-.055:continue
 cells.add(k)
index={};polys=[]
for k in sorted(cells):
 for n,s in itertools.product(range(3),(-1,1)):
  adj=list(k);adj[n]+=s
  if tuple(adj) in cells:continue
  face=[]
  for u,v in [(0,0),(1,0),(1,1),(0,1)]:
   p=list(k);p[n]+=int(s>0);p[(n+1)%3]+=u;p[(n+2)%3]+=v
   face.append(index.setdefault(tuple(p),len(index)))
  polys.append(face if s>0 else face[::-1])
verts=[(grid[i],grid[j],4+grid[k]) for i,j,k in index]
shell=add('TM_Shell',verts,polys);print('Watertight shell',len(polys),'quads',inspect(shell),'m3')
# Dissolve coplanar grid seams but keep boundaries in place.
bm=bmesh.new();bm.from_mesh(shell.data)
bmesh.ops.dissolve_limit(bm,angle_limit=.0001,verts=list(bm.verts),edges=list(bm.edges),use_dissolve_boundaries=False)
bm.to_mesh(shell.data);bm.free();inspect(shell)
def material(name,color,metallic,glow=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=m.diffuse_color
 bs.inputs['Metallic'].default_value=metallic;bs.inputs['Roughness'].default_value=.35
 if glow:bs.inputs['Emission Color'].default_value=m.diffuse_color;bs.inputs['Emission Strength'].default_value=glow
 return m
mats=[material('Obsidian',(.065,.092,.13),.56),material('Titanium',(.245,.32,.38),.6),material('Gold',(.65,.315,.087),.66),material('Jade',(.056,.87,.82),.12,2.4),material('Enamel',(.018,.035,.06),.4)]
shell.data.materials.append(mats[0])
def bevel(o,size):
 b=o.modifiers.new('Machined edges','BEVEL');b.width=size;b.segments=2;b.limit_method='ANGLE';b.harden_normals=True
bevel(shell,.012)
def world(p):return (p[0],-p[2],p[1]+4)
def delta(p):return (p[0],-p[2],p[1])
def build(name,parts,travel):
 v=[];f=[];ids=[]
 for c,d,mi in parts:
  k=len(v)
  v.extend(world([a+b*s/2 for a,b,s in zip(c,d,q)]) for q in itertools.product((-1,1),repeat=3))
  for face in [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]:
   f.append([k+i for i in face]);ids.append(mi)
 o=add(name,v,f)
 for m in mats:o.data.materials.append(m)
 for p,i in zip(o.data.polygons,ids):p.material_index=i
 inspect(o);bevel(o,.005)
 o.parent=shell
 if travel:
  center=Vector(world(parts[0][0]))
  for vertex in o.data.vertices:vertex.co-=center
  o.location=center;o['open_offset']=delta(travel);o['hatch']=name.split('_')[2]
  o['face']=name.split('_')[1]
 return o
ornament=[]
for face in layout['faces']:
 n,u,v,s=[face[i] for i in ('n','u','v','s')]
 def part(arr,x,y,depth,w,h,d,idx):
  c=[0]*3;size=c.copy();c[n]=depth*s;c[u]=x;c[v]=y;size[n]=d;size[u]=w;size[v]=h
  arr.append((c,size,idx))
 for p,q in itertools.product((-1,1),repeat=2):
  for depth in [B-.009]:
   part(ornament,p*M,q*M,depth,2.12,2.12,.018,1)
   part(ornament,p*M,q*M,depth-.016,1.93,1.93,.014,4)
   for i in [-1,1]:
    part(ornament,p*M+i*.86,q*M,depth-.032,.034,1.76,.016,2)
    part(ornament,p*M,q*M+i*.86,depth-.032,1.68,.034,.016,2)
    for k in range(4):
     a=.68-.135*k
     part(ornament,p*M+i*a,q*M+i*.08,depth-.032,.032,2*a-.18,.016,3 if k==0 else 1)
     part(ornament,p*M-i*.08,q*M+i*a,depth-.032,2*a-.18,.032,.016,3 if k==0 else 1)
   part(ornament,p*M,q*M,depth-.031,.34,.34,.014,2)
 for hatch in face['arms']:
  a=hatch['slide'];r=v if a==u else u
  for sign in (-1,1):
   parts=[]
   def piece(x,y,depth,w,h,d,idx):
    c=hatch['c'][:];dims=[0]*3
    c[a]=sign*x;c[r]+=y;c[n]=s*depth
    dims[a]=w;dims[r]=h;dims[n]=d
    parts.append((c,dims,idx))
   z=3.756 if a==u else 3.869
   piece(A/2,0,z,A,B-A,.068,1)
   for side in (-1,1):
    piece(A/2,0,z+side*.038,A-.105,B-A-.115,.008,4)
    piece(A/2,0,z+side*.045,A-.22,B-A-.24,.006,0)
    piece(.128,0,z+side*.051,.048,1.82,.006,3)
    for j in [-1,1]:
     piece(.73,j*.89,z+side*.051,.95,.045,.006,2)
     for b in range(3):piece(.68+.085*b,j*(.68-b*.122),z+side*.051,.64-b*.115,.045,.006,1)
    piece(.705,0,z+side*.051,.132,.16,.006,2)
   travel=[0]*3;travel[a]=sign*A
   build('TM_'+hatch['name']+('_A' if sign<0 else '_B'),parts,travel)
# Decorative inside surfaces must stop above the playable floor.
build('TM_Inlays',ornament,None)
exec((D/'extension.py').read_text())
sc.world=bpy.data.worlds.new('Studio');sc.world.color=(.24,.27,.31)
bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=shell
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Turmalin.blend'))
bpy.ops.export_scene.gltf(filepath=str(D/'Turmalin.glb'),export_extras=True,export_apply=True,export_animations=False,export_yup=True)
exec((D/'max_export.py').read_text())
