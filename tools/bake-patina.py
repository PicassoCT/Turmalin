"""Bake ambient occlusion for the three display meshes with Blender BVH."""
from pathlib import Path
import math, json,base64,struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree
path=Path(__file__).resolve().parents[1]/'boughtModels'/'work'/'local-art.js'
prefix='globalThis.TurmalinArt='
data=json.loads(path.read_text().split('=',1)[1].strip().rstrip(';'))
for mesh in data['idol']:
    vertices=[Vector(p) for p in struct.iter_unpack('<fff',base64.b64decode(mesh['v']))]
    tri=list(struct.iter_unpack('<HHH',base64.b64decode(mesh['i'])))
    normals=[Vector() for v in vertices]
    for a,b,c in tri:
        n=(vertices[b]-vertices[a]).cross(vertices[c]-vertices[a])
        for j in (a,b,c):normals[j]+=n
    tree=BVHTree.FromPolygons(vertices,tri,all_triangles=True)
    colors=bytearray()
    for v,n in zip(vertices,normals):
        n.normalize()
        u=n.orthogonal().normalized()
        w=n.cross(u)
        occlusion=0
        for k in range(48):
            r=math.sqrt((k+.5)/48)
            angle=2.39996323*k
            d=n*math.sqrt(1-r*r)+u*(r*math.cos(angle))+w*(r*math.sin(angle))
            h=tree.ray_cast(v+n*.009,d,1.8)[3]
            if h is not None:occlusion+=1-h/2.5
        l=max(.07,1-occlusion/48)**2
        l*=.67+.12*math.sin(9*v.x+3*v.y)*math.sin(8*v.z)+.1*math.sin(24*v.y+4*v.z)
        if v.z<-.4 and v.y<.34:l*=.58
        colors.extend([int(255*l),int(189*l),int(129*l)])
    mesh['tint']=base64.b64encode(colors).decode()
    print(len(vertices),sum(colors)/len(colors))
path.with_name('local-art-next.js').write_text(prefix+json.dumps(data,separators=(',',':'))+';')
