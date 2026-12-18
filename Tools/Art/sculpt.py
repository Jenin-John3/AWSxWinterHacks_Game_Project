"""Small surface modeller for the Brrcade vinyl figures.
Run through Blender's Python. Coordinates are metres in ring space, Y up.
Each section is bound to a named pivot and shares one vertex-colour material.
"""
import bpy, math, struct, os
from pathlib import Path
from math import sin, cos, pi, sqrt, radians
from mathutils import Vector as V, Euler
from mathutils.bvhtree import BVHTree
from collections import namedtuple
ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'Game/Assets/Resources/Art'
ART.mkdir(parents=True,exist_ok=True)
TAU=pi*2
def colour(c):
    if not isinstance(c,str):return c
    c=c.lstrip('#')
    return tuple(bytes.fromhex(c))+((50,) if len(c)==6 else ())
def gloss(c,s=185):
    return colour(c)[:3]+(s,)
def rot(angle):return Euler(tuple(radians(a) for a in angle),'XYZ').to_matrix()
def haze(c,factor):
    return tuple(max(0,min(255,round(t*factor))) for t in colour(c)[:3])+(colour(c)[3],)
def power(x,w):return math.copysign(abs(x)**w,x)
def xyz(v):return (v[0],-v[2],v[1])
def smooth(points,n=3):
    p=[V(x) for x in points];o=[]
    for i in range(0,len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for j in range(n):
            t=j/n
            o.append((2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3)*.5)
    return o+[p[-1]]
class Model:
    def __init__(self,name):
        self.name=name
        self.verts=[];self.tris=[];self.normals=[];self.col=[];self.joints=[];self.bones={}
        self.bone('Root',None,(0,0,0))
    def bone(self,name,parent=None,pivot=(0,0,0)):
        if name not in self.bones:
            self.bones[name]=(len(self.bones),self.bones[parent][0] if parent else -1,V(pivot))
        self.joint=self.bones[name][0]
    def v(self,p,c):
        index=len(self.verts)
        self.verts.append(V(p));self.normals.append(V());self.col.append(colour(c))
        self.joints.append(self.joint)
        return index
    def tri(self,i,j,k,normal):
        p,q,r=self.verts[i],self.verts[j],self.verts[k]
        a=(q-p).cross(r-p)
        if a.length_squared<1e-20:return
        if a.dot(normal)<0:j,k=k,j;a=-a
        self.tris.append((i,j,k))
        a.normalize()
        self.normals[i]+=a;self.normals[j]+=a;self.normals[k]+=a
    def face(self,pts,c,normal=(0,0,1)):
        ids=[self.v(p,c) for p in pts]
        for a,b in zip(ids[1:],ids[2:]):self.tri(ids[0],a,b,V(normal))
    def rings(self,centres,loops,colors,cap=True,close=False):
        ids=[[self.v(p,colors[j]) for p in loop] for j,loop in enumerate(loops)]
        n=len(ids[0])
        for j in range(len(loops)-1+int(close)):
            k=(j+1)%len(ids)
            for i in range(n):
                h=(i+1)%n
                normal=loops[j][i]+loops[j][h]+loops[k][i]+loops[k][h]-2*(centres[j]+centres[k])
                self.tri(ids[j][i],ids[j][h],ids[k][h],normal)
                self.tri(ids[k][h],ids[k][i],ids[j][i],normal)
        if cap and not close:
            for j,k in [(0,1),(-1,-2)]:
                if (loops[j][0]-centres[j]).length>.0001:self.face(loops[j],colors[j],centres[j]-centres[k])
    def loft(self,levels,c,n=16,powerx=1,angle=(0,0,0),origin=(0,0,0)):
        # Sections are (height, width radius, depth radius, x, z[,colour]).
        r=rot(angle);loc=V(origin);loops=[];centres=[];colors=[]
        for level in levels:
            y,xr,zr,x,z=level[:5];m=loc+r@V((x,y,z));centres.append(m)
            colors.append(c if len(level)==5 else level[5])
            loops.append([m+r@V((power(cos(i*TAU/n),powerx)*xr,0,power(sin(i*TAU/n),powerx)*zr)) for i in range(n)])
        self.rings(centres,loops,colors)
    def oval(self,center,radii,c,angle=(0,0,0),n=14,m=9,shape=1):
        x,y,z=radii
        self.loft([(power(sin(t),shape)*y,power(cos(t),shape)*x,power(cos(t),shape)*z,0,0)
            for t in [-pi/2+pi*i/m for i in range(m+1)]],c,n,shape,angle,center)
    def tube(self,points,radii,c,n=9,rounding=1,closed=False):
        if isinstance(radii,(int,float)):radii=[radii]*len(points)
        if rounding>1:
            path=smooth(points,rounding);radii=[max(0,p.x) for p in smooth([(r,0,0) for r in radii],rounding)]
        else:path=[V(p) for p in points]
        loops=[];colors=[]
        first=None
        for i,p in enumerate(path):
            tangent=(path[(i+1)%len(path) if closed else min(i+1,len(path)-1)]-path[i-1 if i>0 or closed else 0]).normalized()
            prev=first
            if prev is None or abs(prev.dot(tangent))>.999:prev=V((0,0,1)) if abs(tangent.z)<.96 else V((1,0,0))
            first=(prev-tangent*prev.dot(tangent)).normalized()
            other=tangent.cross(first)
            loops.append([p+(first*cos(TAU*j/n)+other*sin(TAU*j/n))*radii[i] for j in range(n)])
            colors.append(c(i,len(path)) if callable(c) else c)
        self.rings(path,loops,colors,True,closed)
    def hoop(self,center,radius,wire,c,angle=(0,0,0),n=24,sides=7,stretch=1):
        mat=rot(angle);p=V(center)
        self.tube([p+mat@V((cos(TAU*i/n)*radius,0,sin(TAU*i/n)*radius*stretch)) for i in range(n)],wire,c,sides,closed=True)
    def band(self,x,y,z,rx,rz,h,c,n=16,bevel=.01):
        d=min(bevel,h*.4,rx*.3,rz*.3)
        self.loft([(y-h/2,rx-d,rz-d,x,z),(y-h/2+d,rx,rz,x,z),
                   (y+h/2-d,rx,rz,x,z),(y+h/2,rx-d,rz-d,x,z)],c,n)
    def star(self,p,size,c,points=4,thickness=.012,angle=0,top=False):
        p=V(p);normal=V((0,1,0) if top else (0,0,1));rim=[]
        for i in range(2*points):
            a=angle+TAU*i/(points*2);r=size*(.44 if i%2 else 1)
            rim.append(p+V((r*cos(a),0,r*sin(a)) if top else (r*cos(a),r*sin(a),0)))
        for i,b in enumerate(rim):self.face([p+normal*thickness,rim[i-1],b],haze(c,1 if i%2 else .84),normal)
    def bake(self,ao=0.0,passes=9,strength=.53):
        for i,n in enumerate(self.normals):
            if n.length_squared<.00001:n=V((0,1,0))
            n.normalize();self.normals[i]=n
        if ao<=0:return
        tree=BVHTree.FromPolygons(self.verts,self.tris,all_triangles=True)
        for i,(p,n) in enumerate(zip(self.verts,self.normals)):
            u=n.orthogonal().normalized();v=n.cross(u)
            shade=0
            for k in range(passes):
                theta=k*2.3999632;d=sqrt((k+.5)/passes)
                ray=n*sqrt(1-d*d)+(u*cos(theta)+v*sin(theta))*d
                hit=tree.ray_cast(p+n*.0015,ray,ao)[3]
                if hit is not None:shade+=(1-hit/ao)
            self.col[i]=haze(self.col[i],max(.57,1-strength*shade/passes))
    def export(self,ao=.18,passes=9,strength=.53):
        self.bake(ao,passes,strength)
        with (ART/(self.name+'.bytes')).open('wb') as out:
            out.write(b'BRR3')
            out.write(struct.pack('<HII',len(self.bones),len(self.verts),len(self.tris)))
            for name,(_,parent,p) in self.bones.items():
                out.write(struct.pack('<B',len(name)));out.write(name.encode('ascii'))
                out.write(struct.pack('<h3f',parent,*p))
            for p,n,c,b in zip(self.verts,self.normals,self.col,self.joints):
                out.write(struct.pack('<3f3h5B',*p,*(round(v*32767) for v in n),*c,b))
            for tri in self.tris:out.write(struct.pack('<3H',*tri))
        print(self.name,'vertices',len(self.verts),'triangles',len(self.tris),'joints',len(self.bones),flush=True)
    def blender(self,offset):
        # Save an editable copy with the same hierarchy used for the runtime rig.
        collection=bpy.data.collections.new(self.name)
        bpy.context.scene.collection.children.link(collection)
        material=bpy.data.materials.new(self.name+' enamel')
        material.use_nodes=True;tree=material.node_tree
        node=tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Enamel'
        tree.links.new(node.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
        pivots=[];parts=[]
        for name,(j,parent,p) in self.bones.items():
            idx=[i for i,b in enumerate(self.joints) if b==j]
            mapping={x:i for i,x in enumerate(idx)}
            if idx:
                mesh=bpy.data.meshes.new(self.name+' '+name)
                faces=[tuple(mapping[t] for t in f) for f in self.tris if f[0] in mapping]
                mesh.from_pydata([xyz(self.verts[i]-p) for i in idx],[],faces)
                mesh.update()
                attr=mesh.color_attributes.new(name='Enamel',type='BYTE_COLOR',domain='POINT')
                for k,i in enumerate(idx):attr.data[k].color_srgb=tuple(t/255 for t in self.col[i][:3])+(1,)
                for poly in mesh.polygons:poly.use_smooth=True
                mesh.materials.append(material)
            else:mesh=None
            ob=bpy.data.objects.new(self.name+'.'+name,mesh);collection.objects.link(ob)
            if parent>=0:
                ob.parent=parts[parent];ob.location=xyz(p-pivots[parent])
            else:ob.location=xyz(p+V(offset))
            ob.empty_display_size=.06;parts.append(ob);pivots.append(p)
