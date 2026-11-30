"""Build five original rig-compatible family appearances and shared hand props."""
from pathlib import Path
from math import sin,cos,pi,sqrt
import numpy as np
from art_geometry import Model,rot,unit
from art_prints import prints
ROOT=Path(__file__).resolve().parents[1]
def make():
 m=Model()
 for i,coat in enumerate(['be6255','547e95','d9a051','58867b','73889a']):
    ns='K'+str(i); skin=['ecc1a0','e8b793','ecc59d','e7bb9c','deb18f'][i]
    hair=['50392d','3f3432','513a2e','44362f','393430'][i]
    highlight=['694b39','51413b','69503c','5d4536','4a4037'][i]
    adult=i>=3
    def part(n):m.node=ns+n
    for sleeping in (False,True):
        part('SleepHead' if sleeping else 'Head')
        # Forehead, cheekbones and tapered chin are separate cross sections.
        m.lathe((0,0,0),[(-.214,.026,.051,0,-.028),(-.197,.103,.105,0,-.031),
          (-.155,.172,.151,0,-.025),(-.092,.221,.182,0,-.014),(-.025,.246,.201,0,-.005),
          (.044,.250,.207),(.112,.240,.198),(.175,.201,.169),(.220,.124,.108),(.24,.026,.026)],skin,'skin',40)
        for side in [-1,1]:
            m.ball((side*.242,-.006,0),(.068,.105,.066),skin,'skin')
            m.ball((side*.255,-.008,-.025),(.033,.063,.010),'d8987e','skin')
            # Convex almond-shaped sclera tangent to each cheek. Upper lid sweeps out to the temple.
            x=side*.093;z=-.190;R=rot(y=-side*.40)
            def face(u,v,depth=0):return np.array((x,.026,z))+R@np.array((u,v,-depth))
            if sleeping:
                m.line([face(-.041,-.002,.009),face(-.02,-.010,.012),face(.003,-.012,.016),face(.026,-.008,.012),face(.043,-.002,.008)],.0033,hair,'hair')
            else:
                m.ball(face(0,0,.004),(.089,.056,.025),'fff1da','skin',R)
                m.ball(face(-side*.004,.001,.015),(.044,.051,.012),'624536','hair',R)
                m.ball(face(-side*.004,.003,.021),(.024,.035,.006),'302b29','hair',R)
                m.ball(face(-.008,.013,.026),(.013,.012,.003),'fffae9','enamel',R)
                m.line([face(-.043,.001,.011),face(-.024,.023,.014),face(.002,.029,.015),face(.025,.021,.014),face(.045,.004,.010)],.0033,hair,'hair')
            m.line([face(-.041,.062,-.001),face(-.012,.073,.005),face(.020,.070,.005),face(.041,.061,-.002)],.0053,hair,'hair')
        m.lathe((0,-.033,-.194),[(-.020,.014,.010),(-.010,.030,.024),(.008,.026,.029),(.031,.014,.016)],skin,'skin')
        # Hair cap with a high hairline at the forehead and a lower one at the nape.
        rings=[]
        for t in np.linspace(0,1,12):
            row=[]
            for j in range(48):
                a=j*2*pi/48; front=max(0,sin(a));back=max(0,-sin(a))
                edge=(-.07+.23*front-.035*back)+(0.014*cos(a*3+i))
                if i==0 or i==3:edge-=.043*(1-front)
                ph=(np.arcsin(np.clip((edge-.036)/.259,-.95,.95)))*(1-t)+pi/2*t
                rr=max(.001,cos(ph));row.append((.264*rr*cos(a),.036+.259*sin(ph),.014-.224*rr*sin(a)))
            rings.append(row)
        m.loft(rings,hair,'hair')
        # Swept overlapping, pointed locks. Their direction and lengths differ per child.
        for j in range(8):
            x=-.213+j*.060; v=abs(x)/.26
            root=np.array((x-.038,.212-.047*v,-.110+.042*v));end=np.array((x+.032,.097+.031*sin(j*.91+i)+.018*v,-.202+.075*v*v))
            if i in (1,4):end[0]+=.027;end[1]+=.026
            if i in (0,3):end[1]-=.021*(j>4)
            rows=[]
            for t in np.linspace(0,1,8):
                center=root*(1-t)+end*t+np.array((-.015*sin(pi*t),.021*sin(pi*t),-.022*sin(pi*t)))
                width=.045*(.12+.91*sin((t*.90+.10)*pi)**.66)
                rows.append([center+np.array((width*cos(a),.014*sin(a),.026*sin(a))) for a in np.linspace(0,2*pi,12,endpoint=False)])
            m.loft(rows,highlight if j in [1,5] else hair,'hair',reverse=True)
        if i in (0,3):
            for s in ([-1,1] if i==0 else [0]):
                m.ball((s*.232,.058 if i==0 else .11,.104 if i==0 else .202),(.123 if i==0 else .22,.099,.131),'bc865f','cloth')
                m.ball((s*.240,-.049 if i==0 else .142,.104 if i==0 else .224),(.139 if i==0 else .245,.219 if i==0 else .218,.158 if i==0 else .21),hair,'hair')
        if i in (1,4):
            for s in (-1,1):
                x=s*.096
                pts=[(x+.071*cos(a),.024+.049*sin(a),-.211+s*.021*cos(a)) for a in np.linspace(0,2*pi,22)]
                m.line(pts,.0036,'696358','iron')
                m.line([(s*.16,.037,-.184),(s*.241,.030,-.055),(s*.251,.012,.005)],.0035,'696358','iron')
            m.rod((-.028,.028,-.220),(.028,.028,-.220),.0036,'696358')
    part('Torso')
    m.lathe((0,0,0),[(.398,.126,.103),(.424,.173,.135),(.475,.186,.142),(.54,.179,.138),
      (.66,.193,.147),(.77,.217,.147),(.805,.223,.143),(.846,.191,.131),(.872,.101,.09)],coat,'cloth',32)
    m.lathe((0,0,0),[(.837,.084,.073),(.895,.078,.065),(.951,.072,.069)],skin,'skin')
    for s in (-1,1):
        pts=[(s*.006,.771,-.155),(s*.015,.843,-.113),(s*.079,.882,-.067),(s*.124,.842,-.102),(s*.082,.796,-.143)]
        m.mesh(pts,[(0,1,2),(0,2,3),(0,3,4)] if s<0 else [(2,1,0),(3,2,0),(4,3,0)],'eee0c3','cloth')
        m.line([(s*.160,.466,-.065),(s*.172,.58,-.074),(s*.175,.75,-.102)],.006,'e1d1ac','cloth')
    if i==3:
        # Wrap the cloth outside the shirt's curved surface. A flat bib intersects the chest in profile.
        verts=[];faces=[]
        for row,(y,w,rx,rz) in enumerate([(.396,.163,.183,.143),(.43,.170,.181,.145),(.50,.176,.191,.145),
              (.555,.165,.187,.147),(.642,.131,.195,.151),(.72,.107,.212,.151),(.793,.105,.225,.148)]):
            for j in range(15):
                x=w*(j/7-1);z=-rz*sqrt(max(.035,1-(x/rx)**2))-.009
                verts.append((x,y,z))
                if row and j:
                    k=row*15+j;faces.extend([(k-16,k-1,k),(k-16,k,k-15)])
        m.mesh(verts,faces,'dfc89c','cloth')
        for s in (-1,1):m.line([(s*.092,.790,-.145),(s*.100,.83,-.132),(s*.104,.855,-.089),(s*.096,.864,-.025)],.008,'c2a573','cloth')
        m.box((0,.52,-.163),(.133,.073,.007),'b39169','cloth',.003)
    else:
        m.line([(0,.775,-.155),(0,.69,-.150),(0,.558,-.140),(0,.461,-.143)],.005,'eee1c9','cloth')
        for j in range(3):m.ball((.004,.66+.044*j,-.153),(.012,.012,.006),'ebe1c9','enamel')
        m.box((-.095,.716,-.139),(.062,.062,.014),'e6d7ad','cloth',.009,rot(y=.32))
        m.box((-.095,.719,-.150),(.040,.014,.005),coat,'cloth',.003,rot(y=.32))
    part('Thigh')
    pants=['4d656b','425673','6b6656','4b6863','435563'][i]
    m.lathe((0,0,0),[(-.210,.072,.077),(-.191,.083,.087),(-.081,.092,.092),(.015,.091,.085),(.038,.067,.068)],pants,'cloth')
    part('Shin')
    m.lathe((0,0,0),[(-.159,.047,.052),(-.130,.053,.054),(-.068,.062,.065),(.012,.069,.069)],pants if adult else 'e3dfcc','cloth')
    for y in [-.072,-.055]:
        m.lathe((0,y,0),[(0,.061,.066),(.006,.063,.067)],pants,'cloth')
    part('Shoe')
    m.lathe((0,0,-.036),[(-.065,.077,.113,0,-.01),(-.057,.087,.124,0,-.014),(-.041,.089,.126,0,-.014),
      (-.034,.084,.120,0,-.014)],'e7dfc8','enamel')
    m.lathe((0,0,-.036),[(-.037,.084,.120,0,-.014),(-.017,.086,.121,0,-.014),(.006,.082,.112,0,-.008),
      (.039,.065,.080,0,.012),(.060,.052,.056,0,.028)],pants,'cloth')
    for j in range(3):m.rod((-.043,.025+j*.007,-.106+j*.018),(.04,.025+j*.007,-.119+j*.018),.0044,'e4dac0','cloth')
    part('Sleeve')
    m.lathe((0,0,0),[(-.50,.34,.34),(-.43,.48,.46),(-.28,.49,.48),(.17,.50,.50),(.38,.44,.44),(.5,.25,.26)],coat,'cloth')
    m.lathe((0,0,0),[(-.45,.487,.465),(-.39,.50,.477)],'dfd6b9','cloth')
    part('Fore')
    m.lathe((0,0,0),[(-.50,.33,.30),(-.32,.34,.33),(.04,.43,.43),(.28,.50,.49),(.46,.43,.42),(.50,.30,.31)],skin,'skin')
    for s,label in [(-1,'L'),(1,'R')]:
        # Wrist at +Y. The back of the hand looks toward -Z. Fingers wrap toward +Z.
        for closed in [False,True]:
            part(('Grip' if closed else 'Hand')+label)
            m.lathe((0,0,0),[(-.24,.34,.13),(-.13,.45,.19),(.11,.43,.22),(.29,.33,.19),(.47,.24,.16)],skin,'skin',24)
            for j in range(4):
                xx=s*(j-1.5)*.198; shorten=.065*abs(j-1)+.05*(j==3)
                layers=[(-.68+shorten,.052,.054,0,.11),(-.62+shorten,.077,.082,0,.10),
                        (-.43,.095,.091,0,.03),(-.17,.099,.095,0,0)]
                if closed:
                    layers=[(-.41+shorten*.35,.057,.064,0,.29),(-.46+shorten*.35,.080,.090,0,.22),
                            (-.40,.094,.098,0,.09),(-.16,.100,.100,0,0)]
                m.lathe((xx,0,0),layers,skin,'skin',14)
        part('Thumb'+label)
        m.lathe((0,0,0),[(-.33,.059,.059,-s*.10,.13),(-.27,.092,.085,-s*.11,.105),
              (-.12,.113,.096,-s*.10,.055),(.02,.129,.112,0,0),(.13,.092,.095,s*.045,-.012)],skin,'skin',18)
 m.save(ROOT/'three/art/family.glb')
 # Props use normalized bounds so their real sizes and shrinking ice continue to be authoritative.
 kit=Model()
 for name,c,mat in [('IceBody','b9cf9b','enamel'),('Stick','c99f70','timber'),('Pad','344e50','enamel'),('Book','728b70','paper'),('ToolGrip','a66f4d','timber')]:
    kit.node=name;kit.box((0,0,0),(1,1,1),c,mat,.125 if name!='Book' else .032)
    if name=='IceBody':
        for x in [-.22,.22]:kit.box((x,0,-.512),(.08,.72,.024),'a6c58f','enamel',.009)
    if name=='Pad':
        kit.box((0,.49,0),(.89,.035,.82),'829792','enamel',.015)
 kit.node='Skillet'
 kit.lathe((0,0,0),[(.008,.091,.091),(.012,.114,.114),(.021,.140,.140),(.048,.159,.159),
    (.054,.160,.160),(.056,.156,.156),(.051,.152,.152),(.035,.141,.141),(.027,.127,.127),(.026,.108,.108)],'454743','iron',64)
 kit.loft([[(r*cos(k*pi/32),h,-r*sin(k*pi/32)) for k in range(64)] for h,r in [(.054,.1602),(.0555,.1595),(.0562,.157)]],'828581','iron',False)
 kit.box((-.164,.037,0),(.055,.014,.036),'696c66','iron',.005)
 for z in [-.011,.011]:kit.ball((-.143,.046,z),(.008,.004,.008),'a1a29a','iron')
 kit.node='Turner'
 # Tapered slotted blade seen from above, with curved shoulder and a thin leading edge.
 for x in [-.028,-.0135,0,.0135,.028]:
    kit.box((x,0,-.042),(.013 if abs(x)>.02 else .007,.0028,.060),'9ba7a4','iron',.0013)
 kit.box((0,-.0005,-.078),(.068,.0025,.016),'abb6af','iron',.001)
 for y,ww,dd in [(.0005,.032,.009),(-.006,.054,.004),(-.010,.066,.004)]:kit.box((0,0,y),(ww,.003,dd),'95a19a','iron',.001)
 kit.node='Pencil'
 kit.lathe((0,0,0),[(0,.0004,.0004),(.0034,.0016,.0016)],'47443e','ink',8)
 kit.lathe((0,0,0),[(.0034,.0016,.0016),(.012,.0048,.0048)],'c19c70','timber',8)
 kit.lathe((0,0,0),[(.012,.0048,.0048),(.130,.0048,.0048)],'ba823e','enamel',6)
 kit.lathe((0,0,0),[(.130,.005,.005),(.140,.005,.005)],'aab0a6','iron',12)
 kit.lathe((0,0,0),[(.140,.0049,.0049),(.149,.0049,.0049),(.151,.0042,.0042)],'b77974','enamel',12)
 kit.node='EggWhite'
 layers=[(-.40,.84),(-.24,.985),(.02,1.),(.29,.85),(.44,.55),(.47,.05)]
 rings=[]
 for h,r in layers:
    a=np.arange(64)*2*pi/64; w=1+.075*np.sin(3*a+.7)+.046*np.cos(5*a)+.024*np.sin(9*a)
    rings.append(np.column_stack([.5*r*w*np.cos(a),np.full(64,h),-.5*r*w*np.sin(a)]))
 kit.loft(rings,'f6edd5','enamel')
 kit.save(ROOT/'three/art/hand_props.glb')
if __name__=='__main__':make()
