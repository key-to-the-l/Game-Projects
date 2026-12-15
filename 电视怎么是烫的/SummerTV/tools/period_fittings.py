"""Fixed carpentry, fabric and appliances. Coordinates are measured on the furnished Home2000 scene."""
from math import pi,sin,cos
import numpy as np

def finish_home(models,solid):
    m=models['period']
    # A continuous mitred picture-frame section: soffit, cove and three plaster beads.
    m.node='PlasterCornice'
    section=[(0,2.798),(.286,2.798),(.286,2.758),(.277,2.752),(.271,2.738),(.252,2.735),(.245,2.723),(.228,2.722),(.219,2.710),(.205,2.708),(.197,2.718),(.080,2.718),(.075,2.704),(.055,2.687),(.032,2.681),(0,2.680)]
    corners=[]
    for d,y in section:
        corners.append([(3.311+d,y,5.206+d),(8.369-d,y,5.206+d),(8.369-d,y,11.949-d),(3.311+d,y,11.949-d)])
    for j in range(len(section)):
        for i in range(4):
            a=corners[j];b=corners[(j+1)%len(section)];n=(i+1)%4
            m.mesh([a[i],a[n],b[n],b[i]],[(2,1,0),(3,2,0)],'f1eee4' if j not in [4,8] else 'e1dbce','paper')
    # Wall print: dark beech frame, inset gilt slip, silk margin, signed ink landscape.
    m.node='WelcomePine';x,z,y=8.37,7.44,1.90
    m.box((x-.0175,y,z),(.035,.76,1.94),'77442e','beech',.003)
    m.box((x-.037,y,z),(.007,.706,1.885),'c1a473','iron',.001)
    m.box((x-.042,y,z),(.003,.682,1.859),'d6c3a0','cloth',.0005)
    m.decal((x-.044,y,z),(0,0,1.74),(0,.626,0),'pine00')
    # A knotted cord, not a flat red rhombus. Four paired loops and two tassels.
    m.node='GoodFortuneKnot';xx=8.328;zz=8.76;cy=1.74
    def cord(path,r=.009,col='ac302c'):
        m.line([(xx-.004*sin(i*pi*.5),cy+b,zz+a) for i,(a,b) in enumerate(path)],r,col,'cloth')
    m.rod((8.37,cy+.35,zz),(xx,cy+.35,zz),.012,'a48558')
    cord([(0,.35),(-.03,.30),(0,.166),(.03,.30),(0,.35)],.0055)
    for shift in [-.044,0,.044]:
        for sign in [-1,1]:
            cord([(shift-.072,-.074*sign),(shift+.074,.072*sign),(shift+.085,.062*sign),(shift-.061,-.083*sign)],.0078)
    for n in range(4):
        t=n*pi/2
        cord([((.080+.064*cos(u))*cos(t)-.032*sin(u)*sin(t),(.080+.064*cos(u))*sin(t)+.032*sin(u)*cos(t)) for u in np.linspace(-pi,pi,17)],.009)
    for s in [-1,1]:
        cord([(s*.045,-.089),(s*.062,-.19)],.006)
        m.ball((xx,cy-.189,zz+s*.062),(.034,.033,.033),'bd9754','enamel')
        for j in range(8):
            a=j*pi/4;m.rod((xx+.007*cos(a),cy-.209,zz+s*.062+.007*sin(a)),(xx+.021*cos(a),cy-.388-.012*(j%2),zz+s*.062+.020*sin(a)),.0038,'ad312a','cloth')
    # Two identical cushions are not assumed: drape over the measured backrest section.
    def knit(name,profile,zc,width,across,tail):
        m.node=name;v=[];uv=[];tris=[];length=0.;prev=None
        for j,(xx,yy) in enumerate(profile):
            if prev:length+=np.hypot(xx-prev[0],yy-prev[1])
            prev=(xx,yy)
            for vj in range(49):
                u=vj/48;dip=tail*(.5-.5*cos(u*2*pi*8)) if j==len(profile)-1 else 0
                v.append((xx,yy-dip,zc+(u-.5)*width));uv.append((u*across,length/(width/across)))
                if j and vj:
                    k=len(v)-1;tris.extend([(k-50,k-49,k),(k-50,k,k-1)])
        m.mesh(v,tris,'ffffff','img:crochet00',uv=uv)
    for j,zc in enumerate([7.23,7.89]):
        knit('SofaBackDoily'+str(j),[(3.444,.925),(3.493,.952),(3.520,.952),(3.546,.942),(3.59,.922),(3.618,.89),(3.635,.842),(3.635,.71),(3.635,.64)],zc,.56,1.30,.017)
    # Shallow cap follows the crown of the CRT and folds over its front lip.
    knit('CRTTopDoily',[(6.895,1.196),(6.887,1.202),(6.777,1.202),(6.762,1.196),(6.747,1.183),(6.739,1.176),(6.738,1.157)],7.39,.65,1.80,.015)
    # Matching joiner's side cabinet beside the TV, with the VCD at a child's eye level.
    m.node='HiFiCabinet';x,z=7.02,8.403
    m.box((x,.064,z),(.51,.128,.52),'784b36','beech',.003)
    m.box((x,.359,z),(.60,.48,.64),'995d40','beech',.005)
    m.box((x,.616,z),(.63,.032,.65),'a66445','beech',.005)
    for side in [-1,1]:
        m.box((x-.306,.361,z+side*.151),(.014,.431,.286),'ae7654','beech',.003)
        m.box((x-.318,.41,z+side*.044),(.015,.070,.012),'c4a574','iron',.004)
    solid('HiFiCabinet',(x,.316,z),(.635,.632,.65))
    m.node='VCDDeck';y=.632
    for dz in [-.172,.172]:
        for dx in [-.092,.090]:m.box((x+dx,y+.011,z+dz),(.033,.022,.04),'474746','enamel')
    m.box((x,y+.058,z),(.254,.072,.446),'656865','iron',.006)
    m.box((x-.130,y+.058,z),(.009,.067,.44),'abab9d','enamel',.002)
    m.box((x-.136,y+.067,z-.068),(.004,.023,.195),'514f49','enamel',.001)
    m.box((x-.139,y+.067,z-.068),(.003,.016,.185),'848477','iron',.001)
    m.box((x-.137,y+.064,z+.100),(.004,.025,.085),'34433c','glass',.001)
    for j in range(3):m.box((x-.140,y+.064,z+.076+j*.012),(.0015,.008,.006),'7eaf8c','enamel',.0005)
    for j in range(5):m.box((x-.138,y+.038,z+.053+j*.027),(.003,.008,.015),'626563','iron',.001)
    for j in range(2):m.ball((x-.136,y+.039,z-.196+j*.03),(.003,.011,.011),'41433f')
    # Old blue 18.9 L bottle, ribbed PET, inverted neck, separate red and blue taps.
    m.node='WaterDispenser';x,z=8.08,10.92
    for s in [-1,1]:
        for t in [-1,1]:m.box((x+s*.135,.025,z+t*.129),(.055,.05,.055),'6e7068','enamel',.003)
    m.box((x,.416,z),(.355,.74,.34),'e0ddc8','enamel',.022)
    m.box((x-.186,.390,z),(.016,.61,.296),'c4c7b8','enamel',.004)
    m.box((x-.196,.548,z),(.008,.184,.241),'929f95','enamel',.004)
    m.box((x-.214,.45,z),(.050,.015,.249),'cbd1c3','enamel',.003)
    for j in range(7):m.box((x-.220,.459,z-.099+j*.032),(.028,.003,.009),'a1aba1','iron',.001)
    for side,c in [(-1,'ae4e44'),(1,'547d97')]:
        m.line([(x-.200,.602,z+.065*side),(x-.227,.60,z+.065*side),(x-.228,.567,z+.065*side)],.009,'d9dace','enamel')
        m.box((x-.221,.614,z+.065*side),(.029,.013,.024),c,'enamel',.003)
    m.lathe((x,.786,z),[(0,.115,.115),(.023,.125,.125),(.032,.091,.091)],'c4c6b7')
    rings=[(0,.054),(.04,.056),(.069,.10),(.11,.140),(.14,.145),(.16,.142),(.19,.142),(.202,.149),(.215,.142),(.299,.142),(.309,.149),(.324,.142),(.368,.142),(.385,.132),(.398,.108)]
    m.lathe((x,.814,z),[(y,r,r) for y,r in rings],'779db9','jug_blue',36)
    m.lathe((x,.837,z),[(0,.042,.042),(.064,.10,.10),(.117,.132,.132),(.239,.135,.135)],'7eabb7','jug_blue',32)
    solid('WaterDispenser',(x,1.212/2,z),(.411,1.212,.34))
    # Plastic peonies in a small faceted red vase beside the entry telephone.
    m.node='PlasticPeonies';x,y,z=.162,.73,1.952
    m.lathe((x,y,z),[(0,.056,.056),(.026,.074,.074),(.095,.080,.080),(.156,.045,.045),(.162,.052,.052)],'a4554a','enamel',10)
    for j in range(7):
        a=j*2.4;dx=.111*cos(a);dz=.095*sin(a);yy=y+.28+.045*(j%3)
        m.rod((x+.02*cos(a),y+.16,z+.02*sin(a)),(x+dx,yy,z+dz),.0035,'52704d','enamel')
        for side in [-1,1]:
            u=.45 if side<0 else .65;xx=x+dx*u;zz=z+dz*u;hh=y+.17+(yy-y-.17)*u
            m.mesh([(xx,hh,zz),(xx+side*.032,hh+.007,zz+.012),(xx+side*.066,hh+.034,zz+.012),(xx+side*.032,hh+.020,zz-.009)],[(0,1,2),(0,2,3),(2,1,0),(3,2,0)],'618255','enamel')
        for k in range(8):
            u=k*pi/4;rad=.032 if k%2 else .025
            m.ball((x+dx+rad*cos(u),yy+.008*(k%2),z+dz+rad*sin(u)),(.048,.041,.048),['bc586a','d99098','e2a5a8'][j%3],'enamel',n=10)
        m.ball((x+dx,yy+.011,z+dz),(.041,.039,.041),'deaa62','enamel',n=10)
