# The centre shutter runs behind the trim on its own track, clear of the two arm tracks.
for face in layout['faces']:
 n,u,v,s=[face[i] for i in ('n','u','v','s')]
 for sign in (-1,1):
  parts=[]
  def plate(x,y,w,h,depth,t,mat):
   c=[0]*3;d=c.copy()
   c[u]=x*sign;c[v]=y;c[n]=depth*s
   d[u]=w;d[v]=h;d[n]=t
   parts.append((c,d,mat))
  plate(A/2,0,A,2*A,3.664,.032,0)
  for direction in [-1,1]:
   z=3.664+direction*.019
   plate(A/2,0,A-.095,2*A-.096,z,.006,2)
   plate(A/2,0,A-.157,2*A-.154,z+direction*.005,.004,4)
   for k in range(5):
    plate(.14+k*.205,0,.048,2.24-.24*k,z+direction*.01,.006,3 if k==0 else 1)
    for j in [-1,1]:plate(.26+k*.205,j*(1.106-.115*k),.16,.037,z+direction*.01,.006,2)
   plate(.306,0,.56,.52,z+direction*.015,.004,2)
   plate(.303,0,.445,.40,z+direction*.019,.004,0)
   plate(.304,0,.105,.27,z+direction*.023,.004,3)
  shift=[0]*3;shift[u]=sign*A
  obj=build('TM_'+face['name']+'_Center_'+('A' if sign<0 else 'B'),parts,shift)
  obj.location+=Vector(obj['open_offset']);obj['normally_open']=True
# Nested floating armature. Separate pivots let the renderer counter-rotate the bands.
from mathutils import Matrix
from math import sin,cos,pi
for layer in range(4):
 vs=[];fs=[];mi=[]
 def solid(points,loops,m):
  off=len(vs);vs.extend(points)
  for p in loops:fs.append([off+i for i in p]);mi.append(m)
 def arc(a,b,r,w,t,z,mat,steps=4):
  pts=[];faces=[(0,1,2,3)]
  for i in range(steps+1):
   q=a+(b-a)*i/steps
   for dr,dz in [(-1,-1),(1,-1),(1,1),(-1,1)]:
    rr=r+w*dr/2
    pts.append((rr*cos(q),rr*sin(q),z+dz*t/2))
   if i:
    for j in range(4):
     k=(i-1)*4+j;h=(i-1)*4+(j+1)%4;faces.append((k,k+4,h+4,h))
  faces.append(tuple(4*steps+j for j in (3,2,1,0)))
  solid(pts,faces,mat)
 def crystal(a,r,z,tip,w,mi):
  def pt(x,y,h):return ((r+x)*cos(a)-y*sin(a),(r+x)*sin(a)+y*cos(a),z+h)
  solid([pt(0,0,tip),pt(0,0,-tip)]+[pt(w*cos(k*pi/3),w*sin(k*pi/3),0) for k in range(6)],
        [(0,k+2,(k+1)%6+2) for k in range(6)]+[(1,(k+1)%6+2,k+2) for k in range(6)],mi)
 if layer==0:
  crystal(0,0,0,.72,.24,3)
  for k in range(7):
   a=2*pi*k/7
   crystal(a,.315,0,.49,.089,2)
   for side in (-1,1):crystal(a,.14,side*.69,.21,.045,1)
  for side in (-1,1):crystal(0,0,side*1.065,.149,.063,3)
 else:
  r=[0,.525,.80,1.10][layer];num=[0,7,9,13][layer]
  for k in range(num):
   a=2*pi*k/num;d=2*pi/num
   arc(a+.013,a+d-.013,r,.099,.085,0,0)
   for side in (-1,1):
    arc(a+.032,a+d-.032,r,.051,.018,side*.053,2)
    arc(a+.04,a+d*.54,r+.052,.015,.013,side*.041,3,2)
   arc(a+.05,a+d*.26,r+.08,.06,.129,0,1,2)
   if layer==3:
    crystal(a,r+.213,0,.245 if k%2 else .143,.068,2)
    crystal(a,r+.322,0,.09,.033,3)
   elif layer==2:crystal(a,r,0,.18,.058,3)
 rot=Matrix.Rotation([0,.27,-.82,1.13][layer],3,'X') @ Matrix.Rotation([0,.83,.5,-.35][layer],3,'Y')
 o=add('TM_Relic_'+str(layer),[rot@Vector(pt) for pt in vs],fs)
 o.location.z=4;o.parent=shell;o['orbit']=layer
 for m in mats:o.data.materials.append(m)
 for p,i in zip(o.data.polygons,mi):p.material_index=i
 inspect(o)
