"""blender --background --factory-startup --python-exit-code 1 --python Tools/Art/build.py"""
from pathlib import Path
import sys,bpy,os
sys.path.insert(0,str(Path(__file__).resolve().parent))
from champions import fighter
from sculpt import ROOT

bpy.ops.wm.read_factory_settings(use_empty=True)
for i in range(2):
    m=fighter(bool(i))
    m.export(.105,14,.16)
    m.blender((-1.1+i*2.2,0,0))

if (Path(__file__).parent/'stands.py').exists():
    from stands import crowd
    for i,m in enumerate(crowd()):
        m.export(.068,7)
        m.blender((-1.5+i*.96,0,1.48))
if (Path(__file__).parent/'dais.py').exists():
    from dais import pieces
    for i,m in enumerate(pieces()):
        m.export(.17,5)
        m.blender((0,-.35,-5.4-i*5))
from gear import weapons
for i,m in enumerate(weapons()):
    m.export(.064,5,.11)
    m.blender((-1.63+i*1.58,.61,3.18))
scene=bpy.context.scene
scene.view_settings.view_transform='Standard'
studio=ROOT/'Builds/Studio'
studio.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'Brrcade.blend'),compress=True)
