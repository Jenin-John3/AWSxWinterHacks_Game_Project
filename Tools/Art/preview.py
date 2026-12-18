"""Neutral studio renders for character design review. Not game screenshots."""
from pathlib import Path
import bpy,math,sys
from mathutils import Vector
root=Path(__file__).resolve().parents[2]/'Builds/Studio'
bpy.ops.wm.open_mainfile(filepath=str(root/'Brrcade.blend'))
s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.use_denoising=True
s.render.resolution_x=1200;s.render.resolution_y=730;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.world=bpy.data.worlds.new('Studio');s.world.color=(.24,.32,.45)
for c in bpy.data.collections:
    if c.name not in ('Mirchi','Kullu'):c.hide_render=True
for i,c in enumerate(('Mirchi','Kullu')):
    r=bpy.data.objects[c+'.Root'];r.location.x=(i-.5)*1.85
    r.rotation_euler.z=math.radians(14-28*i)
    for j,k in enumerate(('L','R')):
        a=bpy.data.objects[c+'.Arm'+k];a.rotation_euler.y=math.radians(17-34*j)
        b=bpy.data.objects[c+'.Fore'+k];b.rotation_euler.x=math.radians(-47)
        f=bpy.data.objects[c+'.Glove'+k];f.rotation_euler.x=math.radians(42)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.002))
mat=bpy.data.materials.new('backdrop');mat.diffuse_color=(.034,.085,.149,1)
bpy.context.object.data.materials.append(mat)
def point(obj,p):obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
for p,c,w,d in [((-3,-4,6),(1,.86,.74),390,4.2),((4,-3,2),(.7,.88,1),195,4),((0,3,4),(.67,.88,1),545,3)]:
    bpy.ops.object.light_add(type='AREA',location=p)
    l=bpy.context.object;l.data.energy=w;l.data.color=c;l.data.shape='DISK';l.data.size=d;point(l,(0,0,1))
bpy.ops.object.camera_add(location=(0,-10,2.82))
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=4.15;point(cam,(0,0,1.04))
s.camera=cam
s.render.filepath=str(root/'Study.png')
bpy.ops.render.render(write_still=True)
