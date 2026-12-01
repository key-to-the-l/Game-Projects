"""Small offline mesh workshop. Right handed coordinates, +Y up, metres, outward glTF winding."""
from pathlib import Path
from collections import defaultdict
from functools import lru_cache
from math import sin,cos,pi
import numpy as np
import json,struct
from io import BytesIO
from PIL import Image

def unit(v):
    v=np.array(v,dtype=float)
    return v/max(np.linalg.norm(v),1e-12)
@lru_cache(None)
def rgb(color):
    x=np.array([int(color[j:j+2],16)/255 for j in (0,2,4)])
    return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def rot(x=0,y=0,z=0):
    a=np.array([[1,0,0],[0,cos(x),-sin(x)],[0,sin(x),cos(x)]])
    b=np.array([[cos(y),0,sin(y)],[0,1,0],[-sin(y),0,cos(y)]])
    c=np.array([[cos(z),-sin(z),0],[sin(z),cos(z),0],[0,0,1]])
    return b@a@c

# Author solid tints as PBR base colours so the engine treats them as albedo on every surface.
@lru_cache(None)
def wood_map():
    y,x=np.mgrid[0:256,0:256]*2*pi/256
    phase=y*14+1.7*np.sin(x)+.47*np.sin(2*x+y)
    knot=np.sin(phase+.34*np.sin(phase*2))
    a=(239+6*knot+2.5*np.sin(phase*3)+1.6*np.sin(y*59+np.sin(x))).astype('uint8')
    b=BytesIO();Image.fromarray(a).convert('RGB').save(b,format='PNG');return b.getvalue()

SURF={'lampsilk':(.95,0),'img:nightFloor':(.47,0),'img:nightMat':(.90,0),'img:nightFabric':(.92,0),'img:nightWall':(.88,0),'enamel':(.42,.07),'timber':(.57,0),'cloth':(.97,0),'iron':(.44,.42),
      'beech':(.245,.015),'plate_glass':(.10,.04),'jug_blue':(.19,.03),'img:cream_tile':(.20,0),'img:terrazzo00':(.38,0),'img:etched00':(.31,.02),'img:crochet00':(.91,0),'glass':(.22,.20),'skin':(.68,0),'hair':(.50,.02),'ink':(.84,0),'paper':(.90,0)}
class Model:
    def __init__(self):
        self.groups=defaultdict(lambda:defaultdict(list));self.node='Body'
    def mesh(self,p,indices,col,mat='enamel',norm=None,uv=None):
        p=np.asarray(p,float); t=np.asarray(indices,np.int32).reshape(-1,3)
        if norm is None:
            a,b,c=t.T
            face=np.cross(p[b]-p[a],p[c]-p[a])
            norm=np.zeros_like(p)
            for v in (a,b,c):np.add.at(norm,v,face)
            norm/=np.maximum(1e-12,np.linalg.norm(norm,axis=1,keepdims=True))
        if mat in ('timber','beech') and uv is None:
            # Follow the long axis of the board. Use the other two axes on its edges.
            axes=np.argsort(np.ptp(p,axis=0))[::-1]
            uv=np.column_stack([p[:,axes[0]]*.72, (p[:,axes[1]]+p[:,axes[2]])*1.7])
        self.groups[self.node][(mat,col)].append((p,norm,uv,t))
    def box(self,p,d,c,m='timber',r=None,R=None):
        p=np.array(p); d=np.array(d); h=d*.5; rad=min(h.min()*.995,r if r is not None else min(.025,d.min()*.22))
        if min(d)<=0:return
        # Sample around the six bevelled faces. Analytic normals keep broad panels planar.
        allp=[]; alln=[]; ids=[]
        for axis in range(3):
            u=(axis+1)%3; v=(axis+2)%3
            for sign in (-1,1):
                grids=[[-h[k],-h[k]+rad,h[k]-rad,h[k]] for k in (u,v)]
                start=len(allp)
                for a in grids[0]:
                    for b in grids[1]:
                        xyz=np.zeros(3);xyz[axis]=h[axis]*sign;xyz[u]=a;xyz[v]=b
                        inner=np.clip(xyz,-h+rad,h-rad)
                        no=unit(xyz-inner); allp.append(inner+rad*no);alln.append(no)
                for i in range(3):
                    for j in range(3):
                        n=start+i*4+j
                        ids.extend(((n,n+4,n+5),(n,n+5,n+1)) if sign>0 else ((n,n+5,n+4),(n,n+1,n+5)))
        verts=np.array(allp); normals=np.array(alln)
        if R is not None:verts=verts@R.T;normals=normals@R.T
        self.mesh(verts+p,ids,c,m,normals)
    def loft(self,rings,c,m='enamel',cap=True,reverse=False):
        # Each ring CCW in xz from +x towards -z when viewed from above, bottom to top.
        n=len(rings[0]); verts=[p for row in rings for p in row];ids=[]
        for k in range(len(rings)-1):
            for j in range(n):
                a=k*n+j;b=k*n+(j+1)%n
                ids.extend(((a,b,b+n),(a,b+n,a+n)))
        if cap:
            for top,row in ((False,rings[0]),(True,rings[-1])):
                o=len(verts);verts.extend([np.mean(row,axis=0),*row])
                for i in range(n):
                    a=o+1+i;b=o+1+(i+1)%n
                    ids.append((o,a,b) if top else (o,b,a))
        self.mesh(verts,np.asarray(ids)[:,::-1] if reverse else ids,c,m)
    def lathe(self,p,layers,c,m='enamel',n=24,R=None):
        rings=[]
        for layer in layers:
            y,rx,rz,*offset=layer;ox,oz=offset or (0,0)
            row=np.array([(ox+rx*cos(i*2*pi/n),y,oz-rz*sin(i*2*pi/n)) for i in range(n)])
            rings.append((row if R is None else row@R.T)+p)
        self.loft(rings,c,m)
    def ball(self,p,d,c,m='enamel',R=None,n=20):
        x,y,z=np.array(d)*.5
        self.lathe(p,[(y*sin(a),x*max(.003,cos(a)),z*max(.003,cos(a))) for a in np.linspace(-pi/2,pi/2,11)],c,m,n,R)
    def rod(self,a,b,r,c,m='iron',r2=None,n=12):
        a,b=np.array(a),np.array(b);up=unit(b-a);z=unit(np.cross((1,0,0) if abs(up[0])<.9 else (0,0,1),up))
        length=np.linalg.norm(b-a);r2=r if r2 is None else r2
        self.lathe((a+b)/2,[(-length/2,r,r),(length/2,r2,r2)],c,m,n,np.column_stack((np.cross(up,z),up,z)))
    def line(self,points,r,c,m='iron'):
        for a,b in zip(points,points[1:]):self.rod(a,b,r,c,m,n=8)
    def decal(self,p,across,up,key):
        p,x,y=np.array(p),np.array(across)/2,np.array(up)/2
        self.mesh([p-x-y,p+x-y,p+x+y,p-x+y],[(0,1,2),(0,2,3)],'ffffff','img:'+key,uv=[(0,1),(1,1),(1,0),(0,0)])
    def save(self,path,images=None,pack_tints=False):
        path=Path(path);path.parent.mkdir(exist_ok=True,parents=True);buf=bytearray(); images=images or {}
        g={'asset':{'version':'2.0','generator':'SummerTV art workshop'},'scene':0,'scenes':[{'nodes':[0]}],
           'nodes':[{'name':'Workshop','children':[]}],'meshes':[],'materials':[],'accessors':[],'bufferViews':[]}
        def block(data,target=None):
            buf.extend(b'\0'*(-len(buf)%4));g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
            if target:g['bufferViews'][-1]['target']=target
            buf.extend(data);return len(g['bufferViews'])-1
        def acc(data,kind,component,target,bounds=False):
            data=np.ascontiguousarray(data,{'5126':'<f4','5125':'<u4','5123':'<u2','5121':'u1'}[str(component)])
            obj=dict(bufferView=block(data.tobytes(),target),componentType=component,count=len(data),type=kind)
            if component==5121:obj['normalized']=True
            if bounds:obj.update(min=data.min(0).tolist(),max=data.max(0).tolist())
            g['accessors'].append(obj);return len(g['accessors'])-1
        mats={};textures={};total=0
        # Shared sRGB swatches preserve the authored albedo even on renderers that
        # ignore glTF vertex colours. Each triangle samples the centre of one patch.
        swatches=sorted({c for group in self.groups.values() for (_,c) in group}) if pack_tints else []
        palette={}
        if swatches:
            edge=int(np.ceil(np.sqrt(len(swatches))));pixels=Image.new('RGB',(edge*4,edge*4),'white')
            for i,c in enumerate(swatches):
                x=(i%edge)*4;y=(i//edge)*4;pixels.paste('#'+c,(x,y,x+4,y+4))
                palette[c]=((x+2)/(edge*4),(y+2)/(edge*4))
            blob=BytesIO();pixels.save(blob,format='PNG')
            g['images']=[{'name':path.stem+'_swatches','bufferView':block(blob.getvalue()),'mimeType':'image/png'}]
            g['textures']=[{'source':0}]

        for name,group in self.groups.items():
            primitives=[]
            # Opaque pieces of one mesh with identical PBR/texture state can share a
            # draw. The shared palette texture carries the original surface colour.
            # Keep transparent surfaces, animated targets and mesh pivots independent.
            buckets={};tints={}
            multi={mat for mat,_ in group if sum(k[0]==mat for k in group)>1} if pack_tints else set()
            for (mat,col),parts in group.items():
                packed=mat in multi and not mat.startswith('img:') and mat not in ('plate_glass','jug_blue','timber','beech')
                key=(mat,'ffffff' if packed else col,packed)
                buckets.setdefault(key,[]).extend(parts)
                if packed:tints.setdefault(key,[]).extend((len(p[0]),col) for p in parts)
            for key,parts in buckets.items():
                mat,col,packed=key
                if key not in mats:
                    mats[key]=len(mats);rough,metal=SURF.get(mat,(.84,0))
                    pbr=dict(metallicFactor=metal,roughnessFactor=rough,baseColorFactor=[*rgb(col).tolist(),1.0])
                    if mat.startswith('img:') or mat in ('timber','beech'):
                        if mat not in textures:
                            idx=len(g.setdefault('textures',[]));textures[mat]=idx;g['textures'].append({'source':idx})
                            data=wood_map() if mat in ('timber','beech') else images[mat[4:]]
                            g.setdefault('images',[]).append({'name':path.stem+'_'+mat.replace(':','_'),'bufferView':block(data),'mimeType':'image/png'})
                        pbr['baseColorTexture']={'index':textures[mat]}
                    if packed:pbr['baseColorTexture']={'index':0}
                    g['materials'].append(dict(name=mat.replace(':','_')+'_'+col,pbrMetallicRoughness=pbr))
                    if mat in ('plate_glass','jug_blue','img:etched00'):
                        g['materials'][-1].update(alphaMode='BLEND',doubleSided=mat=='img:etched00')
                        pbr['baseColorFactor'][3]={'plate_glass':.17,'jug_blue':.46,'img:etched00':1.}[mat]
                    if mat=='img:crochet00':g['materials'][-1].update(alphaMode='MASK',alphaCutoff=.36,doubleSided=True)
                    if mat=='lampsilk':g['materials'][-1]['emissiveFactor']=(rgb('f5bd80')*.62).tolist()
                    if mat=='img:contact':g['materials'][-1]['alphaMode']='BLEND'
                v,n,uv,t=zip(*parts);offsets=np.cumsum([0]+[len(q) for q in v[:-1]])
                a=np.concatenate(v);norm=np.concatenate(n);indices=np.concatenate([q+o for q,o in zip(t,offsets)]).ravel()
                attrs={'POSITION':acc(a,'VEC3',5126,34962,True),'NORMAL':acc(norm,'VEC3',5126,34962)}
                if packed:
                    coords=np.concatenate([np.broadcast_to(palette[c],(n,2)) for n,c in tints[key]])
                    attrs['TEXCOORD_0']=acc(coords,'VEC2',5126,34962)
                elif uv[0] is not None:attrs['TEXCOORD_0']=acc(np.concatenate(uv),'VEC2',5126,34962)
                primitives.append(dict(attributes=attrs,indices=acc(indices,'SCALAR',5125 if len(a)>65535 else 5123,34963),material=mats[key]));total+=len(indices)//3
            g['nodes'][0]['children'].append(len(g['nodes']));g['nodes'].append(dict(name=name,mesh=len(g['meshes'])))
            g['meshes'].append(dict(name=name,primitives=primitives))
        g['buffers']=[dict(byteLength=len(buf))];buf.extend(b'\0'*(-len(buf)%4))
        js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
        path.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(buf),len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf)
        return total

