"""Camera-ready art for the household: family likenesses from the actual character meshes."""
from pathlib import Path
from io import BytesIO
import json,struct,math,random,os
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from math import sin,cos,pi
ROOT=Path(__file__).resolve().parents[1]
def png(im):
    f=BytesIO();im.save(f,'PNG',optimize=True);return f.getvalue()
def face(d,i,x,y,s,angle):
    blob=(ROOT/'three/art/family.glb').read_bytes();off=struct.unpack_from('<I',blob,12)[0]+20
    g=json.loads(blob[20:off]);buf=memoryview(blob)[off+8:]
    def arr(idx):
        a=g['accessors'][idx];b=g['bufferViews'][a['bufferView']];cols={'SCALAR':1,'VEC3':3}[a['type']]
        return np.frombuffer(buf,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*cols,offset=b.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,cols)
    mesh=next(m for m in g['meshes'] if m['name']==f'K{i}Head')
    tris=[];light=np.array([-.47,.60,-.64]);R=np.array([[cos(angle),0,sin(angle)],[0,1,0],[-sin(angle),0,cos(angle)]])
    for p in mesh['primitives']:
        idx=arr(p['indices']).reshape(-1,3);v=(arr(p['attributes']['POSITION'])@R.T)[idx]
        n=(arr(p['attributes']['NORMAL'])@R.T)[idx].mean(1)
        material=g['materials'][p['material']]['name'];c=bytes.fromhex(material.rsplit('_',1)[-1]);rgb=np.array(list(c))
        xy=np.stack([x+s*v[:,:,0],y-s*v[:,:,1]],axis=-1).astype(int).reshape(-1,6).tolist()
        tint=np.clip((.85+.19*(n@light))[:,None]*rgb+[4,2,4],0,255).astype(int).tolist()
        tris.extend(zip(v[:,:,2].mean(1),xy,tint))
    for _,pts,c in sorted(tris,key=lambda t:-t[0]):d.polygon(pts,fill=tuple(c))
def typeface(s,serif=False):
    return ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/('simkai.ttf' if serif else 'msyh.ttc')),s)
def portrait(wedding):
    w,h=(500,560) if wedding else (600,410)
    y,x=np.mgrid[:h,:w];glow=np.exp(-((x-w*.49)**2/(w*.52)**2+(y-h*.4)**2/(h*.50)**2))
    base=([155,134,154] if wedding else [100,148,145]);a=np.stack([base[j]+glow*(68 if j==0 else 54) for j in range(3)],axis=-1)
    im=Image.fromarray(a.astype('uint8'));d=ImageDraw.Draw(im);rng=random.Random(1988)
    for _ in range(100):
        xx=rng.choice([rng.randrange(64),w-rng.randrange(64)]);yy=rng.randrange(h);rr=rng.randrange(4,14)
        d.ellipse((xx-rr,yy,xx+rr,yy+rr),fill=rng.choice(['#b9b0a6','#c9b5ad','#b4aaa8']))
    def person(i,cx,cy,s,coat,wid,angle=0,bride=False,groom=False):
        def point(a,b):return(cx+a*wid,cy+b*wid)
        def poly(pts,col):d.polygon([point(*p) for p in pts],fill=col)
        if bride:
            poly([(-.39,-.56),(.30,-.56),(.65,.72),(-.68,.76)],'#e6dfd2')
        poly([(-.21,.24),(-.56,.38),(-.69,1.62),(.66,1.62),(.53,.38),(.20,.24)],coat)
        poly([(-.19,.19),(.19,.19),(.16,.35),(0,.48),(-.16,.34)],'#d0a28a')
        if groom:
            poly([(-.20,.27),(.21,.27),(0,.94)],'#eee9d9')
            poly([(-.08,.37),(.08,.37),(.045,.50),(.068,.69),(0,.82),(-.066,.70),(-.04,.50)],'#713e41')
            for side in [-1,1]:
                poly([(side*.21,.27),(side*.40,.42),(side*.30,.48),(side*.35,.53),(0,.96)],'#50535c')
        elif bride:
            poly([(-.5,.38),(-.22,.30),(0,.44),(.20,.30),(.48,.38),(.34,.71),(-.33,.72)],'#fff9ec')
            for j in range(15):
                dx=sin(j*2.39)*.21;dy=.91+cos(j*2.39)*.12;r=wid*.049
                xx,yy=point(dx,dy);d.ellipse((xx-r,yy-r,xx+r,yy+r),fill=['#af5765','#c98186','#e4b5a4'][j%3])
        else:
            poly([(-.23,.28),(0,.43),(-.12,.58),(-.29,.36)],'#d3c7ab');poly([(.23,.28),(0,.43),(.13,.56),(.30,.36)],'#d3c7ab')
        face(d,i,cx,cy,s,angle)
        if bride:
            for j in range(9):
                xx=cx+(.30*cos(pi*.18+j*.10))*wid;yy=cy-(.42+sin(j*.25)*.12)*wid;r=4+j%4
                d.ellipse((xx-r,yy-r,xx+r,yy+r),fill='#f8f1da')
    if wedding:
        person(4,166,201,410,'#414450',233,-.10,groom=True);person(3,326,239,365,'#f1eada',215,.15,bride=True)
    else:
        person(4,202,119,267,'#4c5d62',174,-.12);person(3,383,123,251,'#9d6865',165,.12)
        for j,(xx,yy,cc) in enumerate([(142,251,'#ae5d55'),(299,235,'#547e98'),(454,255,'#bd965c')]):person(j,xx,yy,208,cc,137,.09*(1-j))
    pixels=np.asarray(im).astype(float);pixels=pixels*.94+np.array([8,6,2])+np.random.default_rng(97).normal(0,2.0,(h,w,1))
    im=Image.fromarray(np.clip(pixels,0,255).astype('uint8'));d=ImageDraw.Draw(im)
    d.rectangle((1,1,w-2,h-2),outline='#f0e5ca',width=9)
    d.text((w-22,h-22),'纪念  ·  1989' if wedding else "'99  10  01",anchor='rs',font=typeface(16),fill='#ffe0a2')
    return im
def landscape():
    w,h=896,350;r=random.Random(1979);im=Image.new('RGB',(w,h),'#e6dfc4');d=ImageDraw.Draw(im)
    d.ellipse((637,55,669,87),fill='#bc7657')
    for j,(mid,amp,col) in enumerate([(124,53,'#c2c6b6'),(146,64,'#a6b3a6'),(180,85,'#879d93'),(254,62,'#677d72')]):
        def height(x):return mid+amp*(.45*sin(x*.016+j*1.6)+.27*sin(x*.043)+.14*cos(x*.078+j)+.08*sin(x*.005-j))
        line=[(x,height(x)+r.uniform(-2.5,2.5)) for x in range(-1,w+5,4)];d.polygon(line+[(w,h),(0,h)],fill=col)
        for _ in range(135):
            xx=r.randrange(w);yy=height(xx);d.line((xx,yy+4,xx-4,yy+13,xx-9,yy+21),fill=('#929c8b' if j<2 else '#708676'),width=1)
        for k in range(9):
            yy=mid+amp*.61+k*1.5;xx=r.randrange(w-220);d.line((xx,yy,xx+r.randrange(55,190),yy-2),fill='#c5cbb9',width=1)
    d.polygon([(0,315),(57,282),(124,288),(202,255),(268,274),(324,298),(413,323),(480,322),(602,350),(0,350)],fill='#726d58')
    def branch(points,th):
        for j,(a,b) in enumerate(zip(points,points[1:])):
            width=max(2,int(th*(1-j/len(points)*.77)));d.line((a,b),fill='#514a3b',width=width)
            d.line([(a[0],a[1]-width*.26),(b[0],b[1]-width*.22)],fill='#887656',width=max(1,width//6))
    branch([(113,309),(156,266),(169,225),(221,197),(235,163),(293,128),(312,86)],27)
    for pts,th in [([(177,219),(140,205),(105,188),(65,184)],13), ([(217,194),(273,184),(334,173),(408,182),(474,163),(532,156)],15), ([(237,162),(194,155),(148,133),(111,141)],12), ([(269,143),(317,129),(363,115),(413,124)],11), ([(287,128),(254,112),(257,94),(227,85)],9), ([(302,107),(344,88),(365,75)],7)]:
        branch(pts,th)
    for x,y,rx in [(72,176,60),(146,191,47),(123,132,60),(191,148,41),(228,78,56),(304,76,76),(367,66,43),(395,114,66),(338,125,51),(330,167,54),(414,169,59),(468,151,65),(539,147,61)]:
        for _ in range(120):
            dx=r.uniform(-1,1);dy=r.uniform(-1,1)
            if dx*dx+dy*dy>1:continue
            xx=x+dx*rx;yy=y+dy*11+2*sin(dx*5)
            for k in range(6):
                a=k*pi/5;ln=r.uniform(3,10)
                d.line((xx,yy,xx+ln*cos(a),yy-ln*sin(a)),fill=r.choice(['#304b42','#385449','#526854','#61735a']),width=1)
    d.text((823,26),'迎\n客\n松',font=typeface(37,True),fill='#393c32',spacing=0)
    d.rectangle((831,157,855,181),fill='#a55343');d.text((834,157),'山',font=typeface(17,True),fill='#ede1bd')
    return im
def finish_textures():
    out={'pine00':png(landscape()),'family99':png(portrait(False)),'wedding89':png(portrait(True))}
    r=random.Random(402)
    y,x=np.mgrid[:384,:384]*2*pi/384
    vein=2.6*np.sin(x+.9*np.sin(y))+.8*np.cos(3*y+np.sin(x))+1.1*np.sin(2*x-y)
    pix=np.clip(np.array([223,202,163])+vein[:,:,None]+.65*np.cos(3*vein)[:,:,None],0,255).astype('uint8')
    im=Image.fromarray(pix);d=ImageDraw.Draw(im)
    for v in [0,192]:
        d.line((v,0,v,383),fill='#bda780',width=1);d.line((0,v,383,v),fill='#bda780',width=1)
    out['cream_tile']=png(im)
    im=Image.new('RGB',(384,384),'#b3aa97');d=ImageDraw.Draw(im)
    for _ in range(8500):
        x=r.randrange(384);y=r.randrange(384);s=r.choice([1.1,1.4,2.4,3.1,4.4])
        d.polygon([(x+s*cos(t+r.random()*.5),y+s*sin(t+r.random()*.5)) for t in [0,1.6,3.,4.6]],fill=r.choice(['#7f8076','#a09b8b','#d6ccaf','#ddd8c9','#a68776','#b9afa1','#eeeadb']))
    d.line((0,0,383,0),fill='#ad9870',width=2);d.line((0,0,0,383),fill='#ad9870',width=2);out['terrazzo00']=png(im)
    im=Image.new('RGBA',(256,256));d=ImageDraw.Draw(im)
    for x in range(-32,257,64):
        for y in range(-32,257,64):
            for xx,yy in [(x+32,y),(x,y+32)]:
                d.line((x,y,xx,yy),fill='#e9e4d5',width=5)
            for rad in [6,10,14,16]:
                d.ellipse((x-rad,y-rad,x+rad,y+rad),outline='#f9f3de',width=3)
            for j in range(8):
                a=j*pi/4
                pts=[(x+(20+9*cos(t))*cos(a)-4*sin(t)*sin(a),y+(20+9*cos(t))*sin(a)+4*sin(t)*cos(a)) for t in np.linspace(0,2*pi,20)]
                d.line(pts,fill='#fffaeb',width=5)
            d.line((x+28,y,x+36,y),fill='#faf4e1',width=4);d.line((x,y+28,x,y+36),fill='#faf4e1',width=4)
    out['crochet00']=png(im)
    im=Image.new('RGBA',(320,360),(208,230,218,48));d=ImageDraw.Draw(im)
    for row in range(3):
        for col in range(3):
            x=36+col*110+(row%2)*28;y=37+row*124
            d.arc((x-18,y-4,x+33,y+75),65,220,fill=(236,241,221,148),width=3)
            for j in range(5):
                a=j*2*pi/5
                xx=x+10*cos(a);yy=y+10*sin(a);d.ellipse((xx-7,yy-7,xx+7,yy+7),fill=(244,245,228,168))
            d.ellipse((x-3,y-3,x+3,y+3),fill=(216,224,195,203))
    out['etched00']=png(im)
    return out
