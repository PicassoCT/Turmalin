# Called from build.py in Blender. Native Max vertices preserve Z-up metre coordinates.
def line(values):
 return ' '.join(str(v) if type(v) is int else ('%.7f'%v) for v in values)+'\n'
with (D/'Additions.dat').open('w') as stream:
 stream.write('TURMALIN_2\n')
 nodes=[o for o in sc.objects if 'orbit' in o or o.get('normally_open',False)]
 stream.write(str(len(nodes))+'\n')
 for o in nodes:
  d=o.data;d.calc_loop_triangles()
  stream.write(o.name+'\n')
  pos=o.location.copy()
  center=(0,0,4)
  pos.z-=4
  stream.write(line(pos));stream.write(line(o.get('open_offset',[0]*3)))
  stream.write(line([len(d.vertices),len(d.loop_triangles)]))
  for vert in d.vertices:
   p=vert.co.copy()

   stream.write(line(p))
  for tri in d.loop_triangles:
   indices=list(tri.vertices);poly=d.polygons[tri.polygon_index]
   edges=set(poly.edge_keys)
   stream.write(line([i+1 for i in indices]+[tri.material_index+1]+[int(tuple(sorted((i,j))) in edges) for i,j in zip(indices,indices[1:]+indices[:1])]))
