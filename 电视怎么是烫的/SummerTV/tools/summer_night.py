"""Production installation of the approved summer-evening study (C). All finishes are baked."""
from io import BytesIO
import numpy as np
from PIL import Image
from art_geometry import rot
from style_studies import scene,png
from home_plan import FLOORS

def finish_assets():
    model,images=scene(2,installed=True)
    # A continuous wall-covering atlas: the upper/lower paint break stays at exactly 0.77 m.
    sample=np.asarray(Image.open(BytesIO(images['paper'])).convert('RGB'))
    h=1536;w=512
    y,x=np.mgrid[0:h,0:w];alt=2.8*(1-y/(h-1))
    wall=sample[(y*2.8*1.05*512/h).astype(int)%512,x].copy()
    lower=alt<.77
    noise=np.random.default_rng(730).normal(0,1.4,(h,w)) - (1-np.minimum(1.,alt/.55))*5
    wall[lower]=np.clip(np.array([151,142,113])+noise[lower,None],0,255).astype('uint8')
    images.update(nightWall=png(Image.fromarray(wall)),nightFabric=images['fabric'],nightFloor=images['floor'],nightMat=images['rug'])
    # Bake the study's local contact shadows into the two floor finishes instead of
    # floating transparency quads through chair legs, mat and lamp foot.
    _,x0,z0,x1,z1,_=next(row for row in FLOORS if row[0]=='Lounge')
    def floor_print(key,w,h,area,wood):
        x0,z0,x1,z1=area
        zz,xx=np.mgrid[:h,:w]
        x=x0+(xx+.5)*(x1-x0)/w;z=z0+(zz+.5)*(z1-z0)/h if wood else z1-(zz+.5)*(z1-z0)/h
        tex=np.asarray(Image.open(BytesIO(images[key])).convert('RGB'));hh,ww=tex.shape[:2]
        ix=(x*.75*ww if wood else (xx+.5)*ww/w).astype(int)%ww
        iy=(z*.75*hh if wood else (zz+.5)*hh/h).astype(int)%hh
        dark=np.ones_like(x)
        for cx,cz,rx,rz in [(3.86,7.35,.60,1.18),(7.02,7.39,.55,.85),(7.02,8.40,.46,.45),(7.02,6.29,.45,.535),(5.46,7.57,.37,.66),(5.46,5.59,.4,.37),(5.46,9.93,.4,.37),(6.78,11.18,.32,.32)]:
            dark-=.26*np.maximum(0.,1.-((x-cx)/rx)**2-((z-cz)/rz)**2)**1.85
        return png(Image.fromarray((tex[iy,ix]*dark[:,:,None]).astype('uint8')))
    images['nightFloor']=floor_print('floor',1024,1344,(x0,z0,x1,z1),True)
    images['nightMat']=floor_print('rug',512,512,(5.21-.79,7.57-1.255,5.21+.79,7.57+1.255),False)
    mats=model.groups['LitShade'];mats['lampsilk','ebc494'].extend(mats.pop(('cloth','ebc494')))
    return model,images

def print_surface(materials,key,verts_transform,wall=False):
    # Project each triangle on its dominant plane, preserving normals and UV continuity across parts.
    batches=list(materials.values());materials.clear()
    for parts in batches:
        for v,n,uv,tri in parts:
            q=verts_transform(v)[tri];edge=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);axis=np.argmax(np.abs(edge),axis=1)
            st=np.empty((len(q),3,2));st[:,:,0]=np.where(axis[:,None]==0,q[:,:,2],q[:,:,0])
            st[:,:,1]=np.where(axis[:,None]==1,q[:,:,2],-q[:,:,1])
            if wall:
                st[:,:,0]*=1.05
                st[:,:,1]=np.where(axis[:,None]==1,.01, np.clip(1.-q[:,:,1]/2.8,.001,.999))
            else:st*=1.68
            vv=v[tri].reshape(-1,3);nn=n[tri].reshape(-1,3)
            materials['img:'+key,'ffffff'].append((vv,nn,st.reshape(-1,2),np.arange(len(vv)).reshape(-1,3)))

def room_floor(m,x0,z0,x1,z1):
    # Nine adjoining rectangles; the woven mat replaces the wood surface underneath it.
    xx=[x0,5.21-.79,5.21+.79,x1];zz=[z0,7.57-1.255,7.57+1.255,z1]
    for i in range(3):
        for j in range(3):
            a,b=xx[i:i+2];c,d=zz[j:j+2];p=[(a,0,d),(b,0,d),(b,0,c),(a,0,c)]
            middle=i==j==1
            m.mesh(p,[(0,1,2),(0,2,3)],'ffffff','img:'+('nightMat' if middle else 'nightFloor'),
                   uv=[(0,1),(1,1),(1,0),(0,0)] if middle else [((x-x0)/(x1-x0),(z-z0)/(z1-z0)) for x,_,z in p])

def sofa_cover(m,p,angle):
    R=rot(y=angle)
    for name,materials in m.groups.items():
        if name.startswith(('Fit_Sofa','Fit_Cushion')):print_surface(materials,'nightFabric',lambda v:v@R.T+p)
        if name=='Fit_ThrowPillow':
            for kind,col in list(materials):
                if kind=='cloth':materials['cloth','546e74'].extend(materials.pop((kind,col)))

def install_collisions(solid):
    solid('TapeShelf',(7.02,.310,6.29),(.36,.62,.74))
    solid('Radio',(7.035,.762,6.33),(.119,.286,.468))
    solid('LampFoot',(6.78,.045,11.18),(.36,.09,.36))
    solid('LampStem',(6.78,.67,11.18),(.044,1.27,.044))
    solid('LampShade',(6.78,1.39,11.18),(.51,.34,.51))
    # Fabric hangs above the floor, and clear of the 1.24 m balcony door.
    solid('SideDrape',(5.12,1.49,11.61),(.77,1.97,.13))
    solid('BambooBlind',(6.03,2.15,11.74),(2.59,.68,.024))
