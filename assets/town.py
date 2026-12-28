"""Run from project root with blender -b -t 4 -P assets/town.py"""
import bpy,os,json,random,math
from math import pi,sin,cos,sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(41)
R=random.random; pick=random.choice
places=json.load(open("assets/places.json"))
# Materials have real-world texture scale, tint and ambient occlusion per vertex.
maps={'asphalt_02':6,'grey_roof_tiles':3,'clay_roof_tiles_02':3.3,'red_brick_03':4,'brown_brick_02':3.6,'dark_brick_wall':3,
 'white_stucco_02':4,'concrete_pavement':3.6,'grass_ground':4,'grey_plaster_02':5,'brick_pavement_02':3,'cobblestone_floor_08':3.6}
geom={}
def frame(x=0,z=0,a=0):
 global X,Z,C,S
 X,Z,C,S=x,z,cos(a),sin(a)
def at(x,y,z):return (X+x*C+z*S,-Z+x*S-z*C,y)
frame()
def face(pts,color,mat='trim',uv=None):
 verts,faces,cols,uvs=geom.setdefault(mat,([],[],[],[]))
 faces.append(tuple(range(len(verts),len(verts)+len(pts))))
 verts.extend(pts)
 if type(color)==str:color=tuple((int(color[i:i+2],16)/255)**2.2 for i in [0,2,4])
 cols.append(color)
 sz=maps.get(mat,1)
 if not uv:
  w=(Vector(pts[1])-Vector(pts[0])).length/sz; h=(Vector(pts[-1])-Vector(pts[0])).length/sz
  uv=[(0,0),(w,0),(w,h),(0,h)]
 uvs.extend(uv[:len(pts)])
def box(x,y,z,w,h,d,col,m='trim',tilt=0):
 p=[]
 for a,b,c in [(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1),(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1)]:
  p.append(at(x+a*w*.5,y+b*h*.5*cos(tilt)-c*d*.5*sin(tilt),z+c*d*.5*cos(tilt)+b*h*.5*sin(tilt)))
 for f in [(0,1,2,3),(5,4,7,6),(1,5,6,2),(4,0,3,7),(3,2,6,7),(4,5,1,0)]:
  face([p[i] for i in f],col,m)
def lathe(x,z,rings,col,n=12,m='trim'):
 for i in range(n):
  a=2*pi*i/n;b=2*pi*(i+1)/n
  for (y,r),(y2,r2) in zip(rings,rings[1:]):
   def pt(t,h,l):return at(x+sin(t)*l,h,z+cos(t)*l)
   pts=[pt(a,y,r),pt(b,y,r),pt(b,y2,r2),pt(a,y2,r2)]
   if r2==0:pts.pop()
   if r==0:pts=pts[1:]
   face(pts,col,m)
stone='e2dacc';cream='f9eed8';slate='44474a';iron='262a2b';brass='b78a43'
def rail(x,y,z,w):
 box(x,y+.82,z,w,.065,.065,iron)
 box(x,y+.08,z,w,.06,.05,iron)
 for i in range(11):box(x-w/2+i*w/10,y+.43,z,.027,.8,.035,iron)
def window(x,y,z,w,h,frames,balcony=False):
 box(x,y,z+.055,w+.26,h+.24,.15,frames)
 box(x,y,z+.147,w,h,.05,pick(['465860','556469','314047','698188','38454d','445356']),'glass')
 box(x,y,z+.19,.058,h,.07,frames);box(x,y+.28,z+.19,w,.06,.06,frames)
 box(x,y-h/2-.12,z+.12,w+.46,.14,.43,stone)
 if balcony:
  box(x,y-h/2-.21,z+.51,w+.6,.17,1.09,stone);rail(x,y-h/2-.12,z+1,w+.55)
  for i in [-1,1]:
   box(x+i*(w/2+.27),y-h/2+.7,z+.55,.052,.062,.96,iron)
def building(k,x,z,angle,width,floors,wall,tint,trim,roof,sign):
 frame(x,z,angle)
 h=3.95+(floors-1)*3.22
 depth=10
 box(0,h/2,-5,width,h,depth,tint,wall)
 for y,a,b in [(.28,.56,.12),(3.91,.28,.19),(h-.34,.13,.16),(h,.26,.39),(h+.24,.22,.49)]:
  box(0,y,-5,width+b,b if a==0 else a,depth+b,trim)
 for side in [-1,1]:
  for y in range(7):
   box(side*(width/2-.27),.35+y*.54,.06,.55,.475,.19,trim)
  box(side*(width/2-.2),h/2+1.82,.035,.32,h-3.91,.18,trim)
  box(side*(width/2-.2),3.7,.09,.62,.22,.29,cream)
 for i in range(floors-1):
  y=5.61+3.22*i
  for j in range(4):
   xx=(j-1.5)*width/4.4
   window(xx,y,0,1.52,1.97,trim,(i==0 and k not in ('hospital','bank','tech') and j in [1,2]))
   if i==0:box(xx,y+1.16,.17,1.97,.12,.39,trim)
 for side in [-1,1]:
  frame(x+side*width/2*cos(angle)-5*sin(angle),z-side*width/2*sin(angle)-5*cos(angle),angle+side*pi/2)
  for i in range(floors):
   for a in [-3.25,0,3.25]:
    window(a,2.08 if i==0 else 5.61+(i-1)*3.22,0,1.48,1.95,trim)
 frame(x,z,angle)
 if not k.startswith('h') or k=='hospital':
  box(0,1.86,.1,width-1,3.5,.24,sign)
  for j in [-2,-1,0,1,2]:
   a=(width-1.1)/5
   box(j*a,1.65,.24,a-.145,2.51,.08,pick(['303e44','283a43','405359']),'glass')
   box(j*a,2.46,.31,a-.135,.066,.05,sign)
   box(j*a,1.64,.31,.074,2.51,.06,sign)
  box(0,.115,.5,2.9,.23,1.09,'b1aaa2')
  box(0,3.4,.27,width-.84,.72,.22,sign)
  if k in ('market','cafe'):
   for side in [-1,1]:
    for a in range(15):
     xx=side*(1.1+(a+.5)*(width/2-1.6)/15);w=(width/2-1.6)/15
     c=sign if a%2==0 else 'fff2d5'
     box(xx,2.935,1.04,w+.002,.055,1.56,c,tilt=.32)
     box(xx,2.55,1.77,w+.002,.28,.058,c)
  if k=='bank':
   for col in [-4.66,-1.39,1.39,4.66]:
    lathe(col,.58,[(0,.42),(.41,.42),(.48,.3),(.58,.28),(3.4,.23),(3.56,.36),(3.83,.36)],cream)
  if k=='hospital':
   box(0,7.96,.25,1.86,1.86,.25,'f2efe8')
   box(0,7.96,.4,1.49,.49,.1,'d63030');box(0,7.96,.41,.49,1.49,.11,'d63030')
 else:
  for side in [-1,1]:
   for j in [2.46,4.41]:window(j*side,1.95,0,1.29,2.13,trim)
  box(0,1.58,.1,2.04,3.18,.29,trim)
  box(0,1.49,.3,1.66,2.86,.21,sign)
  for a in [-1,1]:
   for b in [.93,2.14]:box(.37*a,b,.421,.55,.95,.08,'363c3b' if b>1 else sign)
  box(0,.12,.62,2.38,.24,1.33,stone);box(0,.27,.5,2.09,.23,.85,stone)
  box(0,3.24,.33,2.58,.19,.97,trim)
 if roof=='flat':
  box(0,h+.39,-5,width,.12,10,'938e84','grey_plaster_02')
  for a in [-1,1]:
   box(0,h+.59,-5+a*5,width,.5,.23,trim)
   box(a*(width/2-.1),h+.59,-5,.23,.5,10,trim)
  for j in range(3):
   u,v=R()*6-3,-2-R()*6
   box(u,h+.84,v,1.67,.79,1.24,'b9bdb7')
   lathe(u,v,[(h+1.24,.46),(h+1.29,.46),(h+1.29,0)],'4d5455')
 else:
  ridge=h+3.8
  for d in [-1,1]:
   a,b,c,e=at(-width/2-.34,h+.33,-5+d*5.4),at(width/2+.34,h+.33,-5+d*5.4),at(width/2-1.95,ridge,-5),at(-width/2+1.95,ridge,-5)
   pts=[a,b,c,e] if d==1 else [b,a,e,c]
   u=(width+.68)/3.3
   face(pts,'faf6ed',roof,[(0,0),(u,0),(u-.67,1.9),(.67,1.9)])
   pts=[at(d*(width/2+.34),h+.33,-5+t*d*5.4) for t in [1,-1]]+[at(d*(width/2-1.95),ridge,-5)]
   face(pts,'e5e3e3',roof,[(0,0),(3.27,0),(1.63,1.32)])
   box(d*(width/2-2.1),h+2.2,-4.56,.93,4.1,.82,'dbb49b','red_brick_03')
   box(d*(width/2-2.1),h+4.32,-4.56,1.09,.21,1,stone)
   for t in [-.19,.19]:lathe(d*(width/2-2.1)+t,-4.56,[(h+4.41,.16),(h+4.86,.16),(h+4.88,0)],'874835',8)
  box(0,ridge,-5,width-3.84,.13,.19,slate)
  for dx in ([-3,0,3] if width>11 else [-2,2]):
   box(dx,h+1.43,-1.97,1.58,1.44,2.04,slate)
   window(dx,h+1.5,-.96,1.09,1.12,cream)
   box(dx,h+2.23,-1.98,1.86,.16,2.55,slate)
def street():
 frame()
 box(0,-.31,0,230,.23,230,'c3c2bd','asphalt_02')
 for a in [-1,1]:
  box(0,-.096,44*a,170,.19,52,'fffaf3','concrete_pavement')
  box(52*a,-.096,0,64,.19,36,'fffaf3','concrete_pavement')
  for j in range(-39,40):
   if abs(j) not in [0,1,5,6,7,10,11]:
    box(j*2,-.183,a*15,1,.014,.086,'e4dbb5')
    box(a*17,-.183,j*2,.086,.014,1,'e4dbb5')
  for t in [0,12,-12]:
   for j in range(-3,4):box(t,-.187,a*15+j*.87,2.28,.013,.43,'e0dfd4')
  for t in [0,10,-10]:
   for j in range(-3,4):box(a*17+j*.87,-.187,t,.43,.013,2.28,'e0dfd4')
  for i in [1,-1]:
   box(a*17+i*2.7,-.185,0,.085,.011,22,'dfdcd1')
   box(0,-.185,a*15+i*2.7,25,.011,.085,'dfdcd1')
  for x in range(-14,14):box(x+.5,.034,a*11.94,.987,.12,.21,stone)
  for z in range(-12,12):box(a*13.94,.034,z+.5,.21,.12,.985,stone)
 box(0,-.098,0,28,.196,24,'fff8f2','cobblestone_floor_08')
 for a in [-1,1]:
  for b in [-1,1]:
   x,z=a*7.32,b*5.59
   box(x,.045,z,9.3,.09,6.19,'dad3bc')
   box(x,.095,z,9,.052,5.91,'acc96b','grass_ground')
   box(a*3.37,.082,b*3.28,3.9,.17,3.9,'fff9e8','cobblestone_floor_08')
 # Carved limestone fountain
 lathe(0,0,[(0,2.68),(.16,2.68),(.22,2.53),(.27,2.4),(.56,2.4),(.65,2.5),(.76,2.5),(.81,2.43),(.81,2.12),(.7,2.07),(.3,2.06)],'cfbfaa',48)
 lathe(0,0,[(.64,2.16),(.64,0)],'47b6bd',48,'water')
 lathe(0,0,[(.3,.78),(.9,.78),(1.03,.55),(1.34,.32),(1.55,.33),(1.77,.84),(1.9,1.09),(2.07,1.12),(2.08,.93),(2.01,.32),(2.28,.21),(2.75,.128),(2.78,.25),(2.98,.24),(3.05,.08)],'d5c9aa',32)
 for a in [-1,1]:
  for b in [-1,1]:
   for x in [a*6,a*10.4]:
    frame(x,b*2.36,pi if b==1 else 0)
    for i in range(4):
     box(0,.54,-.2+i*.15,1.99,.092,.127,'975534');box(0,.74+i*.139,-.24,1.99,.093,.071,'a26137')
    for dx in [-.75,.75]:
     box(dx,.55,-.23,.09,1.03,.09,iron);box(dx,.26,.18,.09,.51,.09,iron)
 for x,z in lamps:
  frame(x,z)
  lathe(0,0,[(0,.21),(.29,.21),(.44,.119),(.91,.117),(1.02,.076),(3.39,.055),(3.52,.184),(3.61,.196)],iron,8)
  lathe(0,0,[(3.58,.15),(4.11,.231)],'ffe1a0',6,'lamp')
  lathe(0,0,[(4.11,.3),(4.19,.3),(4.4,.044),(4.48,0)],iron,8)
  for i in range(4):box(.143*sin(pi/4+i*pi/2),3.85,.143*cos(pi/4+i*pi/2),.026,.59,.026,iron)
 # cafe terrace
 for dx in [-4.6,-2.52,2.52,4.6]:
  frame(-12+dx,-20.05)
  lathe(0,0,[(0,.32),(.06,.33),(.1,.069),(.75,.069),(.77,.53),(.84,.53),(.84,0)],'91653f',14)
  for z in [-.76,.76]:
   box(0,.51,z,.5,.09,.47,'714731')
   for i in [-1,1]:box(i*.21,.41,z*1.21,.065,.91,.065,iron)
   box(0,.89,z*1.24,.52,.16,.082,'7a5233')
 for x in [-15.55,-8.5]:
  frame(x,-19.82)
  lathe(0,0,[(0,.048),(2.92,.048)],iron)
  lathe(0,0,[(2.21,1.44),(2.38,1.44),(2.93,.08),(3.08,0)],'dec49c',10)
lamps=[(x,z) for x in [-12.96,12.96] for z in [-8.5,-1.66,1.66,8.5]]+[(x,z) for z in [-10.95,10.95] for x in [-5.8,5.8]]+[(x,z) for z in [-18.35,18.35] for x in [-17,-5.7,5.7,17]]
street()
roofs=['grey_roof_tiles','clay_roof_tiles_02','flat']
walls=['red_brick_03','white_stucco_02','brown_brick_02','grey_plaster_02','dark_brick_wall']
for i,(k,v) in enumerate(places.items()):
 if len(v)<5:continue
 _,_,x,z,d=v
 wall,roof,count,tint,sign={
 'cafe':(0,0,3,'fff4e9','923523'),'bank':(1,0,3,'e9e0c9','2d3536'),
 'hospital':(1,2,3,'eef0ee','2c5360'),'tech':(4,2,4,'f5f8ff','233342'),
 'market':(1,1,2,'edc48f','29614c'),'wood':(2,0,3,'ffefe1','35372b'),
 'brick':(0,2,4,'fbece6','373d40')
 }.get(k,(pick([0,1,1,2]),i%2,2 if i>=11 else 3,pick(['ffeed4','e4ccb0','f3f0ee']),'304445'))
 building(k,x,z,d*pi/2,11.94 if d%2==0 else 12.94,count,walls[wall],tint,cream,roofs[roof],sign)
# Secondary streets beyond the district, lower detail
for s in [-1,1]:
 for j in range(-6,7):
  for axis in [0,1]:
   for dist in [45,61,77]:
    if axis and abs(j)>3:continue
    x,z=(j*12,dist*s) if not axis else (s*dist,j*12)
    frame(x,z,(pi if s==1 else 0) if not axis else -s*pi/2)
    h=pick([7,10,13,16,20])
    box(0,h*.5,0,11.73,h,10,pick(['cfbba4','978780','b3a592','b0927b','c8c9bc']),pick(walls[:3]))
    box(0,h+.1,0,12,.33,10.6,'615c55')
    if dist==45:
     for y in range(2,h,3):
      for dx in [-4.5,-1.5,1.5,4.5]:box(dx,y,5.05,1.53,1.9,.19,'34424a')
# Local occlusion, baked into the vertex colors without fixing the time of day.
verts=[];polys=[]
for vs,fs,_,_ in geom.values():
 polys.extend([tuple(n+len(verts) for n in f) for f in fs]);verts.extend(vs)
tree=BVHTree.FromPolygons(verts,polys)
for name,(vs,fs,cols,uvs) in geom.items():
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(vs,[],fs);mesh.update()
 uv=mesh.uv_layers.new()
 uv.data.foreach_set("uv",[e for pair in uvs for e in pair])
 vc=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
 rgb=[]
 for poly,c in zip(mesh.polygons,cols):
  n=poly.normal;center=poly.center
  rays=[(n+Vector(t)*.92).normalized() for t in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]]
  for i in poly.vertices:
   a=Vector(vs[i]);p=a.lerp(center,.05)+n*.013
   o=1
   for v in rays:
    d=tree.ray_cast(p,v,2)[3]
    if d is not None:o-=.103*(1-d/2)
   rgb.extend([f*o for f in c]+[1])
 vc.data.foreach_set('color',rgb)
 ob=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(ob)
 mat=bpy.data.materials.new(name);mat.use_nodes=True
 mesh.materials.append(mat)
 print(name,len(fs),'faces',flush=True)
json.dump(lamps,open('src/lamps.json','w'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/town.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)
# Pack a native source project for inspecting and editing the base architecture.
for ob in bpy.context.scene.objects:
 if ob.type!='MESH':continue
 material=ob.data.materials[0]
 nt=material.node_tree
 shader=nt.nodes.get('Principled BSDF')
 shader.inputs['Roughness'].default_value=.68
 colors=nt.nodes.new('ShaderNodeVertexColor')
 colors.layer_name='Color'; colors.location=(-580,220)
 output=colors.outputs['Color']
 if ob.name in maps:
  tex=nt.nodes.new('ShaderNodeTexImage')
  tex.location=(-610,-50)
  tex.image=bpy.data.images.load(os.path.abspath('public/surfaces/'+ob.name+'.jpg'))
  blend=nt.nodes.new('ShaderNodeMixRGB')
  blend.blend_type='MULTIPLY';blend.inputs[0].default_value=1;blend.location=(-240,180)
  nt.links.new(output,blend.inputs[1]);nt.links.new(tex.outputs[0],blend.inputs[2]);output=blend.outputs[0]
 nt.links.new(output,shader.inputs['Base Color'])
scene=bpy.context.scene
world=bpy.data.worlds.new('Morning skylight')
scene.world=world;world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.55,.7,1,1)
bpy.ops.object.light_add(type='SUN',location=(0,0,50))
sun=bpy.context.object;sun.data.energy=3.6
sun.rotation_euler=Vector((45,31,-48)).to_track_quat('-Z','Y').to_euler()
sun.data.angle=.08;sun.data.color=(1,.865,.68)
bpy.ops.object.camera_add(location=(26,-33,43))
cam=bpy.context.object
cam.rotation_euler=(Vector((3,4,1))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=36
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.render.resolution_x=1600
scene.render.resolution_y=1000
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('../Willowbrook.blend'),compress=True)
