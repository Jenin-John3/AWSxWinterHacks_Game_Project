"""Build Whiteout's original segmented expedition suit in Blender.
blender --background --factory-startup --python art/operator.py
"""
import bpy as B
import math
from mathutils import Vector, Quaternion
from pathlib import Path
from collections import defaultdict

B.ops.wm.read_factory_settings(use_empty=True)
parts=defaultdict(list)
pivot={'chest':(0,0,.92),'thighL':(-.124,0,.88),'thighR':(.124,0,.88),
       'calfL':(-.124,.07,.5),'calfR':(.124,.07,.5),'mask':(0,.05,1.57)}
layer='chest'
palette={'coal':'151e26','ink':'0a1118','webbing':'39434c','pouch':'454d50','steel':'71808a',
         'snow':'d9e0e1','ice':'a2b4bf','boot':'25292e','radio':'202930','strap':'9aabaf',
         'orange':'ff591a','red':'c54822','amber':'ffb642','glass':'ad390e','light':'ffdf8b','white':'f9faf9'}
def color(hex):
    return tuple((int(hex[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)

def finish(c,xyz,sz,rot=None,bev=0):
    obj=B.context.object
    obj.location=xyz
    obj.dimensions=sz
    B.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if rot:
        obj.rotation_mode='QUATERNION'
        obj.rotation_quaternion=rot if isinstance(rot,Quaternion) else Quaternion((1,0,0),rot[0])@Quaternion((0,1,0),rot[1])@Quaternion((0,0,1),rot[2])
    if bev:
        mod=obj.modifiers.new('chamfer','BEVEL')
        mod.width=bev;mod.segments=2
        B.ops.object.modifier_apply(modifier=mod.name)
    attr=obj.data.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
    col=color(palette[c])
    for loop in obj.data.loops:
        attr.data[loop.index].color=col
    parts[layer].append(obj)

def box(c,xyz,sz,bev=.007,rot=None):
    B.ops.mesh.primitive_cube_add()
    finish(c,xyz,sz,rot,bev)
def pod(c,xyz,sz,rot=None):
    B.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8)
    finish(c,xyz,sz,rot)
def link(c,p1,p2,r1,r2=None,n=10):
    a,b=Vector(p1),Vector(p2)
    r2=r1 if r2 is None else r2
    B.ops.mesh.primitive_cone_add(vertices=n,radius1=r1,radius2=r2,depth=(b-a).length)
    obj=B.context.object
    finish(c,(a+b)/2,obj.dimensions,(b-a).to_track_quat('Z','Y'))

# Padded jacket, plate carrier, climbing harness and compressed avalanche pack.
pod('ice',(0,.018,1.193),(.522,.347,.70),(-.1,0,0))
box('coal',(0,.061,1.29),(.458,.345,.422),.061,(-.09,0,0))
box('webbing',(0,.239,1.327),(.358,.045,.272),.026)
box('pouch',(0,-.181,1.28),(.41,.19,.51),.053)
box('webbing',(0,-.278,1.26),(.33,.068,.31),.024)
box('orange',(0,-.32,1.36),(.253,.016,.052),.004)
for s in [-1,1]:
    box('strap',(.121*s,-.316,1.23),(.031,.027,.227),.005)
    box('coal',(s*.17,.058,1.463),(.109,.34,.102),.035)
    box('orange',(s*.163,.227,1.424),(.064,.02,.071),.004)
    box('webbing',(s*.218,-.025,1.012),(.139,.251,.192),.027)
    box('ink',(s*.218,-.019,1.047),(.151,.243,.025))
for x in [-.13,0,.13]:
    box('pouch',(x,.232,1.163),(.12,.125,.205),.013)
    box('coal',(x,.299,1.208),(.119,.029,.061))
    box('steel',(x,.314,1.18),(.031,.012,.052),.003)
for i in range(3):
    box('ink',(0,.265,1.32+i*.036),(.27,.011,.012),.002)
box('boot',(0,.033,.967),(.51,.353,.102),.031)
box('steel',(0,.212,.969),(.108,.031,.072))
box('ink',(0,.234,.969),(.084,.016,.043))
link('radio',(-.197,-.21,1.41),(-.237,-.235,1.813),.006)
box('radio',(-.223,-.164,1.41),(.07,.089,.199))
pod('red',(0,.047,1.526),(.444,.394,.172))
pod('orange',(0,.067,1.561),(.417,.391,.132))
box('orange',(.207,-.143,1.398),(.084,.044,.288),.012,(-.4,-.26,.13))
# Arms follow the grip and the support point.
for s in [-1,1]:
    shoulder=(.261*s,.063,1.405)
    elbow=(s*.317,.267 if s>0 else .128,1.151)
    wrist=(-.043,.527,1.312) if s>0 else (-.054,.294,1.294)
    pod('snow',shoulder,(.223,.227,.24))
    link('snow',shoulder,elbow,.122,.102)
    mid=Vector(shoulder).lerp(Vector(elbow),.48)
    link('orange',mid,mid.lerp(Vector(elbow),.31),.12,.115)
    pod('webbing',elbow,(.202,.202,.214))
    link('ice',elbow,wrist,.104,.069)
    link('coal',Vector(elbow).lerp(Vector(wrist),.78),wrist,.09,.086)
    pod('boot',wrist,(.151,.143,.159))
# Compact rifle, vented shroud, sight, bolt and stock.
box('ink',(-.045,.31,1.399),(.095,.618,.115))
box('coal',(-.045,.49,1.402),(.111,.272,.132),.01)
box('steel',(-.045,.39,1.47),(.066,.391,.015))
box('ink',(-.045,.368,1.514),(.074,.124,.084))
box('glass',(-.045,.434,1.52),(.048,.009,.045))
box('coal',(-.045,.409,1.277),(.069,.088,.172),.008,(.26,0,0))
link('steel',(-.045,.59,1.404),(-.045,.789,1.404),.025)
link('ink',(-.045,.74,1.404),(-.045,.897,1.404),.037)
for i in range(7):
    box('ink',(-.045,.438+i*.026,1.413),(.115,.014,.039),.002)
# Hood, balaclava, amber visor with separate gasket and highlight.
layer='mask'
pod('ice',(0,.015,1.70),(.405,.388,.401))
pod('snow',(0,.027,1.773),(.404,.388,.298))
pod('ink',(0,.129,1.691),(.316,.297,.316))
pod('coal',(0,.119,1.63),(.289,.342,.176))
box('ink',(0,.24,1.736),(.317,.137,.138),.043)
box('glass',(0,.273,1.736),(.293,.086,.112),.031)
box('orange',(0,.30,1.75),(.25,.049,.065),.018)
box('amber',(-.012,.326,1.769),(.218,.009,.014),.003)
box('light',(-.056,.331,1.766),(.071,.005,.008),.001)
for s in [-1,1]:
    box('coal',(s*.177,.056,1.744),(.055,.256,.077),.019)
    box('orange',(s*.193,.058,1.744),(.039,.069,.052))
    box('webbing',(s*.16,.089,1.67),(.06,.115,.138),.026)
for z in [1.606,1.634,1.662]:
    box('webbing',(0,.289,z),(.134,.014,.01),.002)
for s,key in [(-1,'L'),(1,'R')]:
    layer='thigh'+key
    x=s*.124
    hip=(x,0,.901);knee=(x,.07,.5);foot=(x,0,.114)
    link('webbing',hip,knee,.145,.106)
    pod('webbing',hip,(.276,.289,.264))
    link('coal',(x,.026,.75),(x,.036,.69),.146)
    box('pouch',(s*.241,.031,.708),(.079,.194,.21),.018)
    box('strap',(s*.271,.043,.74),(.034,.182,.032))
    layer='calf'+key
    pod('coal',knee,(.23,.248,.197))
    box('steel',(x,.187,.512),(.146,.048,.161),.022)
    link('ice',knee,foot,.108,.083)
    link('coal',(x,.025,.24),foot,.111,.094)
    box('boot',(x,.071,.113),(.198,.331,.183),.044)
    box('ink',(x,.063,.043),(.212,.351,.068),.018)
    for i in range(3):
        box('webbing',(x,.155,.154+i*.018),(.115,.023,.014),.004)
# One mesh per limb with a pivot at each joint.
for key,objects in parts.items():
    B.ops.object.select_all(action='DESELECT')
    for obj in objects:obj.select_set(True)
    B.context.view_layer.objects.active=objects[0]
    B.ops.object.join()
    obj=B.context.object
    B.ops.object.transform_apply(location=False,rotation=True,scale=True)
    obj.name=key
    B.context.scene.cursor.location=pivot[key]
    B.ops.object.origin_set(type='ORIGIN_CURSOR')
    obj.data.color_attributes.render_color_index=0
B.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public/operator.glb'),
  export_format='GLB',export_yup=True,export_materials='NONE',export_vertex_color='ACTIVE',export_attributes=True)

