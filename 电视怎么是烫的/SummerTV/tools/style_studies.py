"""Build removable look-development sets; the shipped apartment is never rewritten."""
from io import BytesIO
from pathlib import Path
from math import sin,cos,pi
import random,os
import numpy as np
from PIL import Image,ImageDraw as Draw,ImageFont,ImageFilter
from art_geometry import Model,rot
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'.testlogs'/'living-studies'

rng=random.Random(2000)
def font(n,kai=False):return ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/('simkai.ttf' if kai else 'msyh.ttc')),n)
def png(im):
    b=BytesIO();im.save(b,'PNG');return b.getvalue()
def grain(im,amplitude=3,weave=0):
    a=np.asarray(im.convert('RGB')).astype(float);y,x=np.mgrid[:a.shape[0],:a.shape[1]]
    a+=(np.random.default_rng(34).normal(0,amplitude,y.shape)+weave*((x%4<2)*.9+(y%3==0)-.6))[:,:,None]
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))
def flower(d,x,y,r,petals,leaves,angle=0):
    def ellipse(dx,dy,rx,ry,fill):d.ellipse((x+dx-rx,y+dy-ry,x+dx+rx,y+dy+ry),fill=fill)
    for side in [-1,1]:
        dx=side*r*.85;dy=r*.8;d.polygon([(x,y),(x+dx*.8,y+dy*.26),(x+dx*1.44,y+dy),(x+dx*.52,y+dy*.76)],fill=leaves)
    for k in range(7):
        a=2*pi*k/7+angle;ellipse(r*.5*cos(a),r*.43*sin(a),r*.48,r*.39,petals[k%len(petals)])
    for k in range(5):
        a=2*pi*k/5;ellipse(r*.26*cos(a),r*.25*sin(a),r*.24,r*.25,petals[(k+1)%len(petals)])
    ellipse(0,0,r*.12,r*.12,'#d6b376')
def tx(name,style):
    im=Image.new('RGB',(512,512));d=Draw.Draw(im)
    if name=='fabric':
        bg=['#364f67','#852e35','#516446'][style];d.rectangle((0,0,512,512),fill=bg)
        if style==0:
            for i in range(-128,640,48):
                d.line((i,0,i+256,512),fill='#536c7a',width=2);d.line((i,512,i+256,0),fill='#536c7a',width=2)
            for row in range(5):
                for col in range(-1,5):
                    x=col*128+64*(row%2)+19;y=row*128+30
                    flower(d,x,y,18,['#c2c8af','#e6dfc3','#9aaeb2'],'#94a491',.4)
                    flower(d,x+26,y+20,8,['#c6a999','#cea68a'],'#9aa790')
        elif style==1:
            for row in range(-1,4):
                for col in range(-1,4):
                    x=col*256+128*(row%2)+65;y=row*208+68
                    d.arc((x-68,y-110,x+115,y+106),70,225,fill='#bc9672',width=5)
                    flower(d,x,y,55,['#af625d','#cb8a73','#ce9c81','#c38273'],'#90906c')
                    flower(d,x+82,y+72,25,['#b5917a','#d4af88'],'#9a9a73')
        else:
            for k in range(0,513,16):
                d.rectangle((k,0,k+4,512),fill='#a69560');d.rectangle((0,k,512,k+4),fill='#96a375')
            for k in range(0,513,64):
                d.line((k+5,0,k+5,512),fill='#d7bd7d',width=2);d.line((0,k+5,512,k+5),fill='#c9bd85',width=2)
    elif name=='curtain':
        bg=['#a5aca2','#864b50','#627c8d'][style];d.rectangle((0,0,511,511),fill=bg)
        for row in range(-1,6):
            for col in range(-1,6):
                x=col*96+48*(row%2);y=row*96
                if style==0:
                    for j in range(4):
                        xx=x+j*4;yy=y+j*7
                        d.line((xx,yy,xx+7,yy-3),fill='#738976',width=3);d.line((xx,yy,xx-6,yy-1),fill='#78897b',width=2)
                    flower(d,x+13,y+24,7,['#d9d6c2','#c1b9a5'],'#899c89')
                elif style==1:
                    d.arc((x-19,y-33,x+24,y+30),36,253,fill='#ab7e73',width=3);d.arc((x-24,y-27,x+18,y+35),210,402,fill='#b68775',width=3)
                    d.polygon([(x,y-14),(x+7,y),(x,y+10),(x-7,y)],fill='#b58972')
                else:
                    d.line((x-12,y+10,x+13,y-10),fill='#acb8b0',width=2)
    elif name=='paper':
        bg=['#e4d9bf','#e0ca9b','#ded6b8'][style];d.rectangle((0,0,512,512),fill=bg)
        if style==1:
            for j in range(0,520,64):
                for i in range(0,520,64):
                    cx=i+32*(j//64%2);cy=j
                    for sign in [-1,1]:
                        d.arc((cx-24+8*sign,cy-26,cx+24+8*sign,cy+26),20 if sign<0 else 160,250 if sign<0 else 360,fill='#d1b98c',width=2)
                    d.polygon([(cx,cy-8),(cx+4,cy),(cx,cy+7),(cx-4,cy)],fill='#bea573')
        elif style==2:
            for i in range(0,512,8):d.line((i,0,i,512),fill='#d4ccb2',width=2)
    elif name=='floor':
        if style==0:
            d.rectangle((0,0,512,512),fill='#9c9a88')
            for _ in range(12000):
                x=rng.randrange(512);y=rng.randrange(512);r=rng.choice([1.,2.,2.5,3.6])
                d.polygon([(x+r*cos(v),y+r*sin(v)) for v in [0,1.7,3.2,4.7]],fill=rng.choice(['#6e7368','#c6bda1','#d8d1bc','#977a63','#8d9586']))
            d.line((0,0,511,0),fill='#8e815c',width=3);d.line((0,0,0,511),fill='#8e815c',width=3)
        elif style==1:
            d.rectangle((0,0,512,512),fill='#cbb188')
            for n in range(31):
                xx=rng.randrange(0,512);yy=rng.randrange(0,512)
                d.line([(xx+i*7,yy+6*sin(i*.28+n)+i*1.8) for i in range(28)],fill='#c5ab82',width=1)
            for k in (0,256):
                d.line((0,k,512,k),fill='#a99579',width=2);d.line((k,0,k,512),fill='#a99579',width=2)
        else:
            for j in range(8):
                for i in range(-1,3):
                    x=(i*256+(j%2)*128);y=j*64;c=rng.choice(['#96683f','#93643e','#98704b','#a0774b'])
                    d.rectangle((x,y,x+255,y+63),fill=c,outline='#715136',width=2)
                    for q in range(11):
                        yy=y+rng.randrange(4,59);d.line([(x+k*7,yy+2.5*sin(.3*k+q)) for k in range(37)],fill='#895d3a',width=1)
    elif name=='rug':
        d.rectangle((0,0,511,511),fill=['#697e76','#923d3e','#b29d63'][style])
        if style==1:
            for j,cc in [(3,'#553f3b'),(8,'#d4ad75'),(13,'#78544b'),(21,'#c5a579'),(44,'#604f43'),(47,'#ccab7c')]:d.rectangle((j,j,511-j,511-j),outline=cc,width=3)
            for j in range(24,490,22):
                for x,y in [(j,31),(j,480),(31,j),(480,j)]:d.polygon([(x-7,y),(x,y-6),(x+7,y),(x,y+6)],fill='#d6b283')
            def lozenge(x,y,rx,ry,c):d.polygon([(x-rx,y),(x-rx*.68,y-ry*.32),(x-rx*.53,y-ry*.31),(x-rx*.39,y-ry*.63),(x,y-ry),(x+rx*.39,y-ry*.63),(x+rx*.53,y-ry*.31),(x+rx*.68,y-ry*.32),(x+rx,y),(x,y+ry)],fill=c)
            for r,c in [(120,'#bd996a'),(107,'#634846'),(80,'#bb8463'),(59,'#ceb48a')]:lozenge(256,256,r,r*1.38,c)
            for dx,dy in [(80,80),(432,80),(80,432),(432,432)]:flower(d,dx,dy,20,['#b68559','#d1ac79'],'#8c8a66')
        else:
            for i in range(0,512,7):
                d.line((0,i,512,i),fill='#977d51',width=1);d.line((i,0,i,512),fill='#c6b37c',width=2)
            d.rectangle((4,4,507,507),outline='#837249',width=6)
    return grain(im,2.9,4 if name in ['fabric','rug'] else 0)
def prints():
    im=Image.new('RGB',(270,394),'#eee5c7');d=Draw.Draw(im)
    d.rectangle((3,2,266,79),fill='#ab3f30');d.text((135,39),'庚辰龙年',anchor='mm',font=font(43,True),fill='#ffe9ad')
    d.text((135,97),'2000 年  七月',anchor='mm',font=font(22),fill='#323d39')
    d.text((135,212),'16',anchor='mm',font=font(143),fill='#a6382c')
    d.text((135,306),'星期日  ·  农历六月十五',anchor='mm',font=font(19),fill='#414640')
    d.line((14,335,256,335),fill='#a48d6e',width=2);d.text((135,359),'市百货大楼　敬赠',anchor='mm',font=font(21,True),fill='#875445')
    news=Image.new('RGB',(400,280),'#d7cdb1');n=Draw.Draw(news);n.text((13,2),'晚　报',font=font(54,True),fill='#814940');n.line((12,76,385,76),fill='#675e50',width=3)
    for c in range(4):
        for j in range(21):
            ln=61 if j%5 else 44;n.line((13+c*98,90+j*8,13+c*98+ln+(j%4)*6,90+j*8),fill='#756f60',width=2)
    clock=Image.new('RGB',(240,240),'#d7c9a3');p=Draw.Draw(clock);p.ellipse((5,5,235,235),fill='#e8e0c7',outline='#947a4e',width=6)
    for j in range(1,13):
        a=j*pi/6;p.text((120+88*sin(a),120-88*cos(a)),str(j),font=font(22),anchor='mm',fill='#3e3a34')
    p.line((120,120,159,98),fill='#453e32',width=7);p.line((120,120,101,56),fill='#4a4337',width=4);p.ellipse((115,115,125,125),fill='#9a5945')
    return {'calendar':png(grain(im)),'news':png(grain(news)),'dial':png(grain(clock))}
def scene(k,installed=False):
    if not installed:OUT.mkdir(exist_ok=True,parents=True)
    rng.seed(2000+k)
    textures={n:tx(n,k) for n in ['fabric','paper','rug','floor','curtain']}
    if not installed:
        for n,im in textures.items():im.save(OUT/f'{k}-{n}.png')
    imgs={n:png(im) for n,im in textures.items()};imgs.update(prints())
    m=Model()
    def box(p,size,c,mat='timber',r=.003):m.box(p,size,c,mat,r)
    def rod(a,b,r,c,mat='iron'):m.rod(a,b,r,c,mat,n=12)
    def face(p,w,h,key):m.decal(p,(0,0,w),(0,h,0),key) # printed surface faces west
    def wheel(p,r,th,c):m.lathe(p,[(-th*.5,r,r),(th*.5,r,r)],c,'iron',36,rot(z=pi/2))
    def soft(p,sz,c,mat='cloth'):m.ball(p,sz,c,mat,n=15)
    def cloth(v,tr,uv,tex='fabric'):
        m.mesh(v,tr,'ffffff','img:'+tex,uv=uv);m.mesh(v,[t[::-1] for t in tr],'ffffff','img:'+tex,uv=uv)
    # Actual folds and tied waist; light catches individual ridges.
    def curtain(side):
        v=[];uv=[];tr=[]
        for j in range(21):
            f=j/20
            for i in range(51):
                u=i/50;width=(.58 if k==0 else .78)*(1-.54*np.exp(-((f-.64)/.17)**2))
                x=5.94+side*(1.48-width*u)+(.28 if installed and side==-1 else 0);z=(11.61 if installed else 11.77)+(.042+.035*f)*cos(u*8*pi);y=2.47-1.95*f-.035*sin(u*5*pi)**2*f**8
                v.append((x,y,z));uv.append((u*1.7,f*4.7))
                if i and j:
                    a=len(v)-1;tr.extend([(a-52,a-51,a),(a-52,a,a-1)])
        cloth(v,tr,uv,'curtain')
        m.line([(5.94+side*(1.51-.36*f)+(.28 if installed and side==-1 else 0),1.22+.04*cos(pi*f),11.53 if installed else 11.70) for f in np.linspace(0,1,12)],.009,'b8864b','enamel')
    m.node='WindowDressing'
    if k!=2:
        for side in [-1,1]:curtain(side)
        v=[];uv=[];tr=[]
        for j in range(2):
            for i in range(121):
                f=i/120;x=4.43+f*3.02;y=2.49-j*(.13+(.115 if k else .048)*abs(sin(pi*3*f))**.75)
                v.append((x,y,11.71+.025*cos(f*22*pi)));uv.append((f*6,j*.72))
                if j and i:
                    a=len(v)-1;tr.extend([(a-122,a-121,a),(a-122,a,a-1)])
        cloth(v,tr,uv,'curtain')
        box((5.94,2.515,11.76),(3.09,.070,.105),'935d3a','beech')
    else:
        if installed:
            # Real hanging rail, with wall return brackets at the ends.
            box((6.04,2.485,11.744),(2.64,.047,.058),'9d8256','timber')
            for xx in [4.81,7.24]:
                box((xx,2.50,11.846),(.032,.03,.208),'9b917e','iron')
        for j in range(29):
            y=2.45-j*.022;box((6.03 if installed else 5.94,y,11.74),(2.59 if installed else 2.77,.017,.023),['a48655','bb9d6b','a98e60'][j%3],'timber',.002)
        for x in [4.78,5.11,5.52,5.95,6.38,6.80,7.19]:
            rod((x,1.824,11.728),(x,2.478,11.728),.0038,'67563f','cloth')
        for i in range(1 if installed else 3):rod((4.737 if installed else 4.53,1.807+i*.009,11.74),(7.35,1.807+i*.009,11.74),.011,'967648')
        rod((7.27,1.10,11.704),(7.27,2.48,11.704),.004,'c6ba92','cloth')
    # Real waist rail and joinery run into the room corners, never across the balcony door.
    m.node='WallJoinery'
    for x in [3.319,8.362]:
        sign=1 if x<4 else -1
        if k==0:box((x,1.13,8.75),(.015,.025,6.38),'546f5e','enamel')
        if k==1:
            for yy,hh,cc in [(.104,.064,'713d28'),(.871,.036,'9a5935'),(.916,.055,'ab6d44'),(.95,.020,'754428')]:
                box((x+sign*.012,yy,8.75),(.030,hh,6.38),cc,'beech')
            for i in range(12):
                z=5.84+i*.52
                for dz in [-.218,.218]:box((x+sign*.010,.485,z+dz),(.019,.643,.021),'a66643','beech')
                for yy in [.176,.797]:box((x+sign*.010,yy,z),(.019,.021,.415),'a66643','beech')
    if k and not installed:
        m.node='FloorTextile';cx,cz=5.21,7.57;w,h=(1.91,2.86) if k==1 else (1.58,2.51)
        m.decal((cx,.008,cz),(w,0,0),(0,0,-h),'rug')
        if k==1:
            for s in [-1,1]:
                for i in range(95):
                    x=cx-w/2+i*w/94;rod((x,.010,cz+s*h/2),(x+.005,.010,cz+s*(h/2+.044)),.003,'d7c7a0','cloth')
    if k==2:
        m.node='SideCurtain'
        if installed:
            rod((4.71,2.476,11.61),(5.565,2.476,11.61),.011,'9b8a68')
            for xx in [4.755,5.50]:
                m.line([(xx,2.476,11.61),(xx,2.539,11.61),(xx,2.539,11.95)],.007,'917c60')
        curtain(-1)
    m.node='PeriodKeepsakes'
    if k==0:
        # An oak pendulum clock and loose-leaf department-store calendar.
        box((8.291,1.76,6.01),(.155,.71,.32),'69452e','beech',.012)
        box((8.205,1.615,6.01),(.012,.275,.254),'30362e','glass')
        rod((8.193,1.525,6.01),(8.193,1.74,6.01),.006,'b99b52')
        wheel((8.19,1.55,6.01),.050,.009,'c4a45e')
        face((8.21,1.92,6.01),.256,.256,'dial')
        box((8.354,1.50,9.15),(.025,.49,.33),'b38b62');face((8.338,1.50,9.15),.317,.47,'calendar')
        # A small two-tier rack, a bamboo-sheathed flask and two chipped blue-rim mugs.
        x,z=7.05,6.27
        for dx in [-.19,.19]:
            for dz in [-.26,.26]:box((x+dx,.26,z+dz),(.043,.52,.044),'846145')
        for y in [.14,.525]:box((x,y,z),(.45,.033,.58),'997553')
        m.decal((x,.159,z),(.30,0,.02),(.015,0,-.32),'news')
        xx,zz=x+.03,z-.09
        m.lathe((xx,.542,zz),[(0,.085,.085),(.025,.099,.099),(.25,.102,.102),(.28,.091,.091),(.31,.052,.052)],'bb9458','timber')
        for i in range(20):
            a=i*pi/10;rod((xx+.100*cos(a),.57,zz+.100*sin(a)),(xx+.100*cos(a+.18),.79,zz+.100*sin(a+.18)),.0036,'826540','cloth')
        for y in [.585,.74,.785]:m.lathe((xx,y,zz),[(0,.105,.105),(.008,.105,.105)],'755b37','timber')
        m.lathe((xx,.85,zz),[(0,.052,.052),(.038,.058,.058),(.044,.050,.050)],'877f68')
        for j in range(2):
            xx,zz=x-.095+j*.19,z+.154;m.lathe((xx,.542,zz),[(0,.044,.044),(.082,.052,.052),(.084,.046,.046),(.020,.040,.040)],'e2debb')
            m.lathe((xx,.622,zz),[(0,.052,.052),(.006,.054,.054)],'355f83')
        # A schoolchild's folding table in the window light: leaves the door clear.
        x,z=5.93,11.64
        box((x,.708,z),(1.19,.040,.43),'a1774e','beech')
        for dx in [-.45,.45]:
            for side in [-1,1]:rod((x+dx,.04,z+side*.17),(x+dx,.69,z-side*.15),.013,'637461')
        box((x+.18,.740,z+.032),(.32,.018,.20),'7e8b78','paper')
        m.decal((x+.18,.751,z+.032),(.303,0,0),(0,0,-.184),'news')
        box((x-.30,.748,z-.032),(.31,.036,.144),'9a5944','enamel')
        box((x-.30,.769,z-.032),(.28,.008,.118),'b68f60','enamel')
        for j in range(3):rod((x-.19+j*.016,.736,z-.158),(x+.020+j*.016,.736,z-.142),.004,'ad8151')
        # One leafy geranium with old red flowers in a terracotta pot.
        xx,zz=x+.45,z+.006
        m.lathe((xx,.73,zz),[(0,.060,.060),(.096,.087,.087),(.119,.087,.087)],'a45f46','enamel')
        for j in range(10):
            a=j*2.4;px=xx+.074*cos(a);pz=zz+.074*sin(a);yy=.91+.027*(j%4)
            rod((xx,.845,zz),(px,yy,pz),.0035,'62734b','enamel')
            soft((px,yy,pz),(.103,.022,.087),'637b4c' if j%2 else '708554')
            if j%3==0:
                for q in range(6):soft((px+.017*cos(q),yy+.055+.005*(q%2),pz+.017*sin(q)),(.031,.032,.031),'b95852','enamel')
        # A family-photo montage under one piece of glass, bought at a local framing shop.
        from period_prints import portrait
        from art_prints import prints as earlier_prints
        album=Image.new('RGB',(600,330),'#b79978');ad=Draw.Draw(album)
        snaps=earlier_prints()
        for j,(xx,yy,ww,hh,name) in enumerate([(21,36,135,180,'photo2'),(172,21,222,148,'family'),(420,32,150,197,'photo1'),(23,230,127,75,'photo0'),(183,185,222,119,'family')]):
            pic=portrait(False) if name=='family' else Image.open(BytesIO(snaps[name])).convert('RGB')
            pic=pic.resize((ww,hh),Image.Resampling.LANCZOS)
            if j in [0,3,4]:
                from PIL import ImageOps
                pic=ImageOps.colorize(pic.convert('L'),'#453f37','#e5d6b7')
            ad.rectangle((xx-4,yy-4,xx+ww+4,yy+hh+4),fill='#eee5d2');album.paste(pic,(xx,yy))
        ad.text((418,257),'我们一家',font=font(31,True),fill='#594938')
        imgs['memories']=png(grain(album,1.6))
        m.node='PhotoArchive';box((3.329,1.72,7.32),(.036,.665,1.19),'6a4835','beech')
        box((3.35,1.72,7.32),(.006,.626,1.15),'b49368','iron')
        m.decal((3.355,1.72,7.32),(0,0,-1.11),(0,.603,0),'memories')
        # Cloth pocket beside sofa, pamphlets peeking out.
        box((3.348,1.29,8.72),(.045,.43,.29),'607572','cloth')
        m.decal((3.373,1.32,8.72),(0,0,-.247),(0,.30,0),'news')
    elif k==1:
        # Open upper display bays, carved base and brass fittings; no blank box front.
        x,z=7.04,6.04
        for y,h,w in [(.14,.24,.93),(.40,.30,.95),(1.86,.077,.99)]:
            box((x,y,z),(.50,h,w),'955135','beech')
        box((x+.215,1.18,z),(.032,1.23,.91),'b27c53','beech')
        for s in [-1,1]:box((x,1.20,z+s*.453),(.46,1.23,.042),'995939','beech')
        for y in [.575,.98,1.406,1.81]:box((x,y,z),(.47,.028,.91),'b57a4d','beech')
        for s in [-1,1]:
            box((x-.262,.315,z+.23*s),(.020,.37,.413),'ae6c46','beech')
            soft((x-.277,.34,z+.069*s),(.022,.027,.021),'cda767','iron')
        for j in range(12):
            zz=z-.366+j*.057
            box((x,.757,zz),(.23,.33+(j%2)*.018,.050),['554b42','695247','6d5444'][j%3],'paper')
            for y in [.658,.828,.845]:box((x-.117,y,zz),(.003,.006,.044),'c3a164','paper')
        for j in range(3):
            zz=z+(j-1)*.24;y=1.;m.lathe((x,y,zz),[(0,.053,.053),(.05,.069,.069),(.102,.069,.069),(.12,.061,.061)],'ebe2cb')
            for h in [.041,.094]:m.lathe((x,y+h,zz),[(0,.070,.070),(.008,.070,.070)],'5d7190')
        for j in range(2):
            zz=z+(j-.5)*.37
            m.lathe((x,1.42,zz),[(0,.063,.063),(.072,.089,.089),(.148,.07,.07),(.202,.037,.037),(.226,.047,.047)],'dfd9bc')
            for n in range(7):
                a=n*2*pi/7;soft((x+.081*cos(a),1.51,zz+.081*sin(a)),(.021,.034,.021),'57708a','enamel')
        # A large wedding portrait in the side of the room used for formal visitors.
        from period_prints import portrait
        imgs['wedding']=png(portrait(True))
        m.node='WeddingEnlargement'
        box((3.327,1.74,7.39),(.034,.96,.86),'693f2b','beech');box((3.348,1.74,7.39),(.008,.91,.81),'c7a269','iron')
        box((3.354,1.74,7.39),(.004,.88,.78),'d6bfa2','paper')
        m.decal((3.358,1.74,7.39),(0,0,-.705),(0,.798,0),'wedding')
        # Silk poppies on the display case. Model the necks and petal clusters.
        x,z=7.085,6.04;m.node='CabinetBouquet'
        m.lathe((x,1.90,z),[(0,.065,.065),(.036,.09,.09),(.137,.084,.084),(.201,.041,.041),(.208,.047,.047)],'52766a','enamel')
        for j in range(9):
            a=j*2.399;px=x+.15*cos(a);pz=z+.16*sin(a);yy=2.18+.045*(j%3)
            rod((x,2.09,z),(px,yy,pz),.0035,'68734b','enamel')
            for q in range(5):soft((px+.027*cos(q*1.257),yy+.012*(q%2),pz+.027*sin(q*1.257)),(.054,.047,.044),['ab525c','cb827c','dba69b'][j%3],'cloth')
        m.node='ThreeShadeLight'
        # Three tulip shades & sweeping brass arms.
        for i in range(3):
            a=i*2*pi/3;cx,cz=5.42,8.16;xx=cx+.31*cos(a);zz=cz+.31*sin(a)
            m.line([(cx,2.40,cz),(cx+.15*cos(a),2.32,cz+.15*sin(a)),(xx,2.33,zz),(xx,2.40,zz)],.012,'aa824d')
            m.lathe((xx,2.38,zz),[(0,.034,.034),(.038,.072,.072),(.094,.098,.098),(.14,.087,.087)],'eed7a4','enamel')
        rod((5.42,2.398,8.16),(5.42,2.795,8.16),.014,'aa824d')
        m.lathe((5.42,2.745,8.16),[(0,.05,.05),(.054,.095,.095)],'a7804e','iron')
    else:
        # Floor lamp with pleated peach shade and pull-chain.
        m.node="ReadingLamp"
        x,z=(6.78,11.18) if installed else (3.77,9.73)
        m.lathe((x,0,z),[(0,.185,.185),(.038,.20,.20),(.065,.135,.135),(.088,.065,.065)],'71513f','beech')
        rod((x,.08,z),(x,1.30,z),.022,'9c7951')
        rings=[]
        for y,r in [(1.22,.26),(1.25,.265),(1.54,.15),(1.56,.148)]:
            rings.append([(x+(r+.009*(i%2))*cos(-2*pi*i/72),y,z+(r+.009*(i%2))*sin(-2*pi*i/72)) for i in range(72)])
        m.node='LitShade';m.loft(rings,'ebc494','cloth',cap=not installed)
        for y,r in [(1.23,.265),(1.55,.151)]:
            pts=[(x+r*cos(i*pi/24),y,z+r*sin(i*pi/24)) for i in range(49)];m.line(pts,.005,'b98d60')
        m.node='ReadingLamp';rod((x+.09,1.25,z),(x+.09,1.09,z),.002,'bd9b69')
        # Blue rim enamel dish & triangular slices with skin, pulp and watermelon seeds.
        m.node="MelonPlate"
        x,z=(5.54,7.925) if installed else (5.30,7.943);y=.4065
        m.lathe((x,y,z),[(0,.082,.082),(.013,.118,.118),(.024,.131,.131),(.029,.127,.127),(.018,.097,.097)],'e0d6b1')
        m.lathe((x,y+.024,z),[(0,.130,.130),(.005,.132,.132)],'54728b')
        for j in [-1,0,1]:
            zz=z+j*.055
            for off,ww,h,cc in [(0,.194,.024,'446449'),(.020,.182,.010,'c0ba77'),(.029,.174,.078,'c45e59')]:
                r=ww/2;yy=y+.03+off
                if off<.029:box((x,yy+h*.5,zz),(ww,h,.037),cc,'enamel',.004)
                else:
                    v=[(x-r,yy,zz-.018),(x+r,yy,zz-.018),(x-.008,yy+h,zz-.018),(x-r,yy,zz+.018),(x+r,yy,zz+.018),(x-.008,yy+h,zz+.018)]
                    m.mesh(v,[(0,2,1),(3,4,5),(0,1,4),(0,4,3),(1,2,5),(1,5,4),(2,0,3),(2,3,5)],cc,'enamel')
                    for n in range(3):soft((x-.045+n*.034,yy+.012+.008*(n%2),zz-.019),(.006,.010,.002),'674535')
        # Cassette pigeonholes and a portable radio. The cassettes are individual objects.
        x,z=7.02,6.29;m.node='TapeShelf'
        if installed:
            for s in [-1,1]:
                for t in [-1,1]:box((x+s*.140,.041,z+t*.31),(.042,.082,.044),'786046')
        for y in [.095,.345,.605]:box((x,y,z),(.36,.028,.681 if installed else .74),'896949')
        for s in [-1,1]:box((x,.347,z+s*.355),(.36,.54,.027),'a17c54')
        for j in range(19):
            zz=z-.297+j*.030;box((x-.029,.425,zz),(.174,.131,.020),['443e3d','6a6756','435d69'][j%3],'enamel')
            box((x-.118,.433,zz),(.003,.09,.015),['d8c5a0','c4c8b2','af8a78'][j%3],'paper')
            box((x-.120,.459,zz),(.001,.020,.014),'876147','ink')
        m.node="CassettePlayer"
        if installed:
            for dx in [-.027,.05]:
                for dz in [-.17,.17]:box((x+dx,.62075,z+.04+dz),(.019,.0035,.027),'464741','enamel',.0005)
        box((x+.015,.749,z+.04),(.113,.253,.468),'4b504e','enamel',.016)
        box((x-.046,.728,z+.05),(.007,.118,.174),'7c8278','glass')
        for t in [-1,1]:
            zz=z+.04+.174*t
            for j in range(12):box((x-.045,.686+j*.009,zz),(.005,.003,.081),'262f30','enamel')
        box((x-.045,.834,z+.04),(.008,.023,.384),'b6b1a0','iron')
        m.line([(x+.02,.865,z-.132),(x+.02,.925,z-.132),(x+.02,.925,z+.197),(x+.02,.865,z+.197)],.009,'484741')
        rod((x+.06,.864,z+.22),(x+.067,1.18,z+.44),.003,'bcbcb1')
        # A scalloped paper hand-fan on the lower glass-table shelf.
        m.node="PalmFan"
        m.lathe((5.19,.1575,7.44),[(0,.104,.093),(.004,.105,.095)],'c1a673','timber')
        rod((5.19,.164,7.44),(5.24,.164,7.64),.007,'937247','timber')
    if installed:return m,imgs
    # Contact darkening only under furnishings, not a grade on the finished pictures.
    ao=Image.new('RGBA',(128,128));p=ao.load()
    for j in range(128):
        for i in range(128):
            amt=max(0,1-((i-63.5)/64)**2-((j-63.5)/64)**2)**1.85
            p[i,j]=(45,38,30,round(78*amt))
    imgs['contact']=png(ao);m.node='ContactShadows'
    for x,z,wx,wz in [(3.86,7.35,1.19,2.35),(7.02,7.39,1.10,1.70),(7.02,8.4,.92,.90),(7.02,6.21,.89,1.07),(5.20,7.57,.89,1.32),(5.20,5.97,.8,.74),(5.20,9.17,.8,.74)]:
        m.decal((x,.0105,z),(wx,0,0),(0,0,-wz),'contact')
    # Printed gobo: daylight through the balcony sash, softened by foliage.
    if k!=2:
        im=Image.new('RGB',(320,320),'#101010');gd=Draw.Draw(im)
        for row in range(2):
            for col in range(3):
                xx=25+col*92;yy=42+row*105
                gd.rectangle((xx,yy,xx+82,yy+97),fill='#f2f0e6')
        for n in range(100):
            xx=rng.randrange(320);yy=rng.randrange(230)
            if xx+yy*.54>196:gd.ellipse((xx,yy,xx+15,yy+8),fill='#6f7569')
        im.filter(ImageFilter.GaussianBlur(3)).save(OUT/f'{k}-gobo.png')
    m.save(OUT/f'{k}.glb',imgs)
if __name__=='__main__':
    for k in range(3):scene(k)
    print('Three study sets and fifteen original surface samples ready:',OUT)

