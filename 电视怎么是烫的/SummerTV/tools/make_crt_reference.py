"""Original, metre-scale CRT art study. Generate the portable GLB without a DCC or cloud service."""
from collections import defaultdict
from pathlib import Path
import json
import math
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "three/art_samples/crt98.glb"
sections = defaultdict(dict)
pivots = {"ChannelDial": (.257, .388, .205), "VolumeDial": (.257, .282, .205)}
# Hex values are author-facing sRGB. glTF baseColorFactor is linear.
palette = {
    "Walnut": ("89543a", .58, 0), "Bakelite": ("614030", .53, 0),
    "Champagne": ("c6a982", .40, .28), "Graphite": ("34413f", .62, 0),
    "Shadow": ("202928", .70, 0), "PhosphorGlass": ("476765", .21, .18),
    "Ivory": ("ebd6ad", .49, 0), "Indicator": ("a44735", .46, 0),
}

def bucket(part, mat):
    return sections[part].setdefault(mat, ([], []))

def outline(w, h, r, steps=4):
    r = min(r, w/2, h/2)
    points = []
    for a, (cx, cy) in enumerate(((w/2-r,h/2-r),(-w/2+r,h/2-r),
                                  (-w/2+r,-h/2+r),(w/2-r,-h/2+r))):
        for j in range(steps+1):
            t = (a+j/steps)*math.pi/2
            points.append((cx+r*math.cos(t), cy+r*math.sin(t)))
    return points

def skin(part, mat, rings):
    v, ind = bucket(part, mat)
    n, base = len(rings[0]), len(v)
    for ring in rings: v.extend(ring)
    for i in range(len(rings)-1):
        for j in range(n):
            a = base+i*n+j
            b = base+i*n+(j+1)%n
            ind.extend((a,b,b+n,a,b+n,a+n))
    for front, ring in ((False,rings[0]),(True,rings[-1])):
        start = len(v)
        v.append(tuple(np.mean(ring,axis=0)))
        v.extend(ring)
        for j in range(n):
            a, b = start+1+j, start+1+(j+1)%n
            ind.extend((start,a,b) if front else (start,b,a))

def profile(part, mat, layers, steps=4):
    # Each XY contour faces the player (+Z); layers go from back to front.
    skin(part, mat, [[(x+u,y+v,z) for u,v in outline(w,h,r,steps)]
                     for x,y,z,w,h,r in layers])

def slab(part, mat, x,y,z,w,h,d,r=.002, angle=0, steps=2):
    co, si = math.cos(angle), math.sin(angle)
    pts = [(x+u*co-v*si,y+u*si+v*co) for u,v in outline(w,h,r,steps)]
    skin(part,mat,[[(a,b,z+s*d/2) for a,b in pts] for s in (-1,1)])

def round_part(part,mat,x,y,layers,n=24,fluted=False):
    rings = []
    for z,r in layers:
        ring = []
        for j in range(n):
            a = j*2*math.pi/n
            k = .93 if fluted and j%2 else 1
            ring.append((x+r*k*math.cos(a), y+r*k*math.sin(a), z))
        rings.append(ring)
    skin(part,mat,rings)

# Curved shoulder and tapered picture-tube housing: deliberately readable from behind.
profile("RearCover","Graphite",[(0,.272,-.220,.486,.354,.037),
    (0,.272,-.203,.517,.384,.041),(0,.278,-.142,.548,.411,.043),
    (0,.278,.029,.674,.504,.046),(0,.278,.046,.688,.522,.041)])
profile("Cabinet","Bakelite",[(0,.279,.040,.684,.516,.040),
    (0,.280,.056,.711,.549,.038),(0,.280,.064,.720,.560,.041)])
profile("Cabinet","Walnut",[(0,.280,.064,.720,.560,.041),
    (0,.280,.173,.720,.560,.041),(0,.280,.189,.711,.551,.043),
    (0,.280,.200,.694,.532,.042)])
profile("Face","Champagne",[(0,.284,.198,.686,.506,.036),(0,.284,.204,.680,.500,.036)])
profile("Face","Graphite",[(0,.284,.203,.671,.491,.034),(0,.284,.208,.666,.486,.034)])

sx, sy, sw, sh = -.072,.291,.461,.364
profile("Bezel","Bakelite",[(sx,sy,.207,.510,.420,.062),(sx,sy,.213,.502,.413,.065)])
profile("Bezel","Shadow",[(sx,sy,.212,.494,.404,.067),(sx,sy,.215,.482,.389,.066)])
profile("ScreenGlass","PhosphorGlass",[(sx,sy,.214,sw,sh,.060),
    (sx,sy,.217,sw*.94,sh*.94,.058),(sx,sy,.219,sw*.73,sh*.73,.044),
    (sx,sy,.220,sw*.40,sh*.40,.027)],steps=7)

# Tuning dial is larger than volume. The marker belongs to the rotating part.
slab("Face","Champagne",.183,.285,.209,.003,.444,.003)
for part,y,r,angle in (("ChannelDial",.388,.042,-.63),("VolumeDial",.282,.028,.42)):
    round_part("Face","Shadow",.257,y,[(.207,r*1.17),(.213,r*1.17)])
    round_part(part,"Champagne",.257,y,[(.211,r*.89),(.216,r),(.229,r),(.232,r*.89)],40,True)
    round_part(part,"Graphite",.257,y,[(.232,r*.81),(.234,r*.74)])
    slab(part,"Ivory",.257-math.sin(angle)*r*.40,y+math.cos(angle)*r*.40,
         .235,.003,r*.68,.002,.001,angle)
    for j in range(9):
        a=math.radians(-128+j*32)
        slab("Face","Ivory",.257-math.sin(a)*r*1.34,y+math.cos(a)*r*1.34,
             .210,.0018,.004 if j%2 else .007,.002,.0006,a,1)
for j in range(7):
    slab("Face","Shadow",.256,.128+j*.010,.210,.106,.0045,.0035)
slab("PowerKey","Ivory",.236,.081,.213,.044,.015,.012,.003)
round_part("Face","Indicator",.290,.081,[(.208,.005),(.213,.005)],12)

# Shallow impressions read as vents without forty holes through the collision shell.
for col in (-1,1):
    for j in range(10):
        slab("RearCover","Shadow",col*.116,.236+j*.009,-.2204,.105,.0048,.0012)
slab("RearCover","Shadow",0,.391,-.2205,.133,.020,.0015,.007)
slab("RearCover","Bakelite",0,.385,-.2220,.121,.004,.0015)
slab("RearCover","Shadow",0,.150,-.2204,.150,.048,.0012,.005)
for x in (-.204,.204):
    for y in (.131,.406):
        round_part("RearCover","Champagne",x,y,[(-.2215,.0045),(-.220,.0045)],12)
        slab("RearCover","Shadow",x,y,-.2218,.006,.0013,.0007,.0005,.6,1)

def linear(v):
    c=int(v,16)/255
    return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4

def save():
    blob=bytearray()
    g={"asset":{"version":"2.0","generator":"SummerTV original CRT reference"},
       "scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"name":"CRT98","children":[]}],
       "meshes":[],"materials":[],"bufferViews":[],"accessors":[]}
    for name,(hexcolor,rough,metal) in palette.items():
        rgb=[linear(hexcolor[i:i+2]) for i in (0,2,4)]
        g["materials"].append({"name":name,"pbrMetallicRoughness":{
            "baseColorFactor":rgb+[1],"metallicFactor":metal,"roughnessFactor":rough}})
    def acc(a,kind,component,target,bounds=False):
        blob.extend(b'\0'*(-len(blob)%4)); off=len(blob); blob.extend(a.tobytes())
        v=len(g["bufferViews"]);g["bufferViews"].append({"buffer":0,"byteOffset":off,
            "byteLength":a.nbytes,"target":target})
        obj={"bufferView":v,"componentType":component,"count":len(a),"type":kind}
        if bounds: obj.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        g["accessors"].append(obj);return len(g["accessors"])-1
    for part,materials in sections.items():
        geom=[]
        pivot=pivots.get(part,(0,0,0))
        for mat,(pts,inds) in materials.items():
            pos=np.array(pts,np.float32);faces=np.array(inds,np.uint16).reshape(-1,3)
            a,b,c=faces.T;norm=np.zeros_like(pos);fn=np.cross(pos[b]-pos[a],pos[c]-pos[a])
            for idx in (a,b,c): np.add.at(norm,idx,fn)
            norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-12)
            attr={"POSITION":acc(pos-np.array(pivot,np.float32),"VEC3",5126,34962,True),
                  "NORMAL":acc(norm,"VEC3",5126,34962)}
            if part=="ScreenGlass":
                uv=np.column_stack(((pos[:,0]-sx)/sw+.5,.5-(pos[:,1]-sy)/sh))
                attr["TEXCOORD_0"]=acc(uv.astype("<f4"),"VEC2",5126,34962)
            geom.append({"attributes":attr,"indices":acc(faces.flatten(),"SCALAR",5123,34963),
                         "material":list(palette).index(mat)})
        g["nodes"][0]["children"].append(len(g["nodes"]))
        g["nodes"].append({"name":part,"translation":pivot,"mesh":len(g["meshes"])})
        g["meshes"].append({"name":part,"primitives":geom})
    g["nodes"][0]["children"].append(len(g["nodes"]))
    g["nodes"].append({"name":"HeatTouch","translation":[.116,.28,-.222]})
    g["buffers"]=[{"byteLength":len(blob)}]
    header=json.dumps(g,separators=(",",":")).encode(); header+=b" "*(-len(header)%4)
    blob.extend(b'\0'*(-len(blob)%4))
    OUT.parent.mkdir(exist_ok=True,parents=True)
    OUT.write_bytes(struct.pack("<4sII",b"glTF",2,28+len(header)+len(blob))
                    +struct.pack("<I4s",len(header),b"JSON")+header
                    +struct.pack("<I4s",len(blob),b"BIN\0")+blob)
    print(OUT.name, sum(len(i)//3 for m in sections.values() for _,i in m.values()),
          "triangles;",len(g["meshes"]),"mesh nodes;",OUT.stat().st_size,"bytes")

if __name__=="__main__": save()
