"""Furniture and personal belongings of one three-generation household."""
import math
import numpy as np
from math import pi,cos,sin
def dress(models,prop,box,solid,marker,node,imgs):
    def m(k):
        a=models['household'];a.node=k;return a
    def board(k,p,d,c):return prop(k,p,d,c,block=True)
    def print_on(k,p,u,v,tex):m(k).decal(p,u,v,tex)
    def top(k,x,y,z,w,d,tex):print_on(k,(x,y+.001,z),(w,0,0),(0,0,-d),tex)
    def label(k,p,s,txt,angle=0):
        node(k,'Label3D',f'position = Vector3({p[0]},{p[1]},{p[2]})\nrotation = Vector3(0,{angle},0)\nfont = '+__import__('build_flat').font+f'\ntext = "{txt}"\nfont_size = 64\npixel_size = {s/64}\noutline_size = 0\nmodulate = Color(0.26,0.19,0.12,1)')
    def lat(a,p,r,h,c):
        a.lathe(p,[(0,r*.82,r*.82),(.04*h,r,r),(.93*h,r,r),(h,r*.88,r*.88)],c,'enamel')
    def pot(k,x,y,z,scale=1):
        a=m(k);r=.119*scale;h=.20*scale
        a.lathe((x,y,z),[(0,r*.73,r*.73),(h*.84,r,r),(h,r*1.09,r*1.09),(h,r*.91,r*.91)],'a86747','enamel')
        lat(a,(x,y+h*.89,z),r*.91,h*.09,'655743')
        for i in range(13):
            t=i*2.4;length=(.24+.06*(i%3))*scale;xx=x+cos(t)*length;zz=z+sin(t)*length
            stem=(x,y+h*.90,z);tip=(xx,y+h+(.13+.07*(i%3))*scale,zz)
            col=['68845c','7f985f','567858'][i%3]
            side=np.array([-sin(t),0,cos(t)])
            # Arch from the crown and taper to a thin drooping tip.
            start=np.array(stem);end=np.array(tip)+np.array([cos(t)*.07,-.19,sin(t)*.07])*scale
            verts=[]
            for f in np.linspace(0,1,7):
                mid=start+(end-start)*f+np.array([0,sin(pi*f)*(.18+i%3*.037)*scale,0])
                half=(.003+sin(pi*f)*(.013 if k=='SpiderPlant' else .040))*scale
                verts.extend([mid-side*half,mid+[0,.009*scale,0],mid+side*half])
            tri=[]
            for j in range(6):
                for b in [0,1]:
                    v=j*3+b;tri.extend([(v,v+1,v+4),(v,v+4,v+3)])
            a.mesh(verts,tri,col,'cloth');a.mesh(verts,[v[::-1] for v in tri],col,'cloth')
    def dishes(a,x,y,z):
        for i in range(3):
            a.lathe((x,y+i*.013,z),[(0,.076,.076),(.008,.084,.084),(.047,.122,.122),(.052,.118,.118),(.012,.079,.079)],'d4e0d6','enamel')
    def cabinet(k,x,z,w,h,d,facing=1):
        a=prop(k,(x,h/2,z),(w,h,d),'a56948','beech',True)
        for s in [-1,1]:
            a.box((x+s*w*.245,h*.52,z+facing*(d/2+.009)),(w*.47,h*.85,.020),'b97b55','beech')
            a.box((x+s*w*.075,h*.52,z+facing*(d/2+.027)),(.016,.088,.024),'c6ad78','iron')
    def bed(k,x,z,w,d,tex,end=1):
        board(k+'Base',(x,.17,z),(w,.34,d),'8d6749')
        a=m(k);a.box((x,.42,z),(w-.025,.16,d-.022),'e8ddc4','cloth',.05)
        board(k+'Head',(x,.47,z+end*(d/2+.036)),(w+.014,.94,.072),'9b714d')
        a=m(k)
        cz=z-end*.225
        a.box((x,.521,cz),(w-.04,.042,d-.56),'d3bf9e','cloth')
        top(k+'Cover',x,.542,cz,w-.056,d-.58,tex)
        for j in range(2 if w>1.2 else 1):
            xx=x+(j-.5)*.53 if w>1.2 else x
            a.ball((xx,.556,z+end*(d/2-.29)),(.53,.135,.335),'e9dfca','cloth')
    # Living room: slipcovers and a bamboo seat pad, glass tea table, cup and TV listings.
    top('SofaSeatMat',3.87,.441,6.75,.45,1.58,'reed')
    a=m('TelevisionDoily');x,y,z=6.52989,.6404,6.80047;hw,hd=.335,.580
    surf=[(x-hw,y,z+hd),(x+hw,y,z+hd),(x+hw,y,z-hd),(x-hw,y,z-hd)]
    a.mesh(surf,[(0,1,2),(0,2,3)],'ffffff','img:lace',uv=[(0,5),(3,5),(3,0),(0,0)])
    # Hang several centimetres over the front edge. Each scallop is stitched to the runner.
    for j in range(22):
        z0=z-hd+2*hd*j/22;z1=z0+2*hd/22;mid=(z0+z1)/2;xx=x-hw-.001
        a.mesh([(xx,y,z0),(xx,y,z1),(xx,y-.029,z1),(xx,y-.044,mid),(xx,y-.029,z0)],
               [(2,1,0),(3,2,0),(4,3,0)],'e4d6b4','cloth')
    x,z=5.20,6.97;a=m('TeaTable')
    for s in [-1,1]:
        for t in [-1,1]:a.rod((x+s*.211,.0016,z+t*.438),(x+s*.23,.391,z+t*.459),.021,'74563f','timber')
    a.box((x,.145,z),(.48,.024,.96),'ab865f')
    # A print sits on a fitted timber tray, directly beneath clear green-edged plate.
    for side in [-1,1]:
        a.rod((x+side*.223,.376,z-.457),(x+side*.223,.376,z+.457),.0065,'aeab94','iron')
    a.box((x,.378,z-.107),(.458,.009,.270),'9c7453','beech',.003)
    a.box((x-.033,.3848,z-.116),(.170,.004,.242),'e8dfc9','paper',.001)
    a.decal((x-.033,.3872,z-.116),(0,0,.226),(.158,0,0),'family99')
    a.box((x,.397,z),(.57,.019,1.05),'abd4c6','plate_glass',.006)
    for s in [-1,1]:
        a.box((x+s*.282,.397,z),(.005,.013,1.038),'91b2a5','glass',.001)
        a.box((x,.397,z+s*.522),(.555,.013,.005),'91b2a5','glass',.001)
    solid('TeaTable',(x,.23,z),(.57*.82,.46,1.05))
    a.box((x-.098,.411,z+.095),(.227,.010,.274),'dbcdb0','paper')
    top('TVGuide',x-.098,.417,z+.095,.219,.264,'guide00')
    marker('RemoteRest',x+.13*.82,z-.17,.422)
    lat(a,(x-.082,.4065,z-.29),.05,.099,'e3e0c6')
    a.line([(x-.033,.482,z-.29),(x-.007,.481,z-.29),(x-.006,.445,z-.29),(x-.034,.439,z-.29)],.006,'c5ccbc')
    # Floor fan: radial wire basket, two rims, three blades and a telescoping upright.
    a=m('SummerFan');x,z=3.76,7.94
    a.lathe((x,0,z),[(0,.195,.159),(.03,.195,.159),(.055,.123,.104)],'8eae9e','enamel')
    a.rod((x,.035,z),(x,.79,z),.019,'9baba2');a.ball((x,.82,z),(.17,.16,.17),'799887')
    cy=.83;cx=x+.088
    for radius in [.11,.191,.232]:
        pts=[(cx+.026,cy+radius*cos(j*pi/24),z+radius*sin(j*pi/24)) for j in range(49)];a.line(pts,.0035,'bbc2b0')
    for j in range(18):
        u=cos(j*2*pi/18);v=sin(j*2*pi/18)
        a.line([(cx+.055,cy+u*.04,z+v*.04),(cx+.029,cy+u*.20,z+v*.20),(cx,cy+u*.233,z+v*.233),(cx-.035,cy+u*.21,z+v*.21)],.0026,'9cae9f')
    for j in range(3):
        t=j*2*pi/3;p=[(cx-.012,cy+r*cos(t+a0),z+r*sin(t+a0)) for r,a0 in [(.018,0),(.185,.26),(.20,.60),(.13,.93),(.033,.66)]]
        a.mesh(p,[(0,1,2),(0,2,3),(0,3,4),(2,1,0),(3,2,0),(4,3,0)],'689788','enamel')
    a.ball((cx+.044,cy,z),(.069,.089,.089),'b9c4b1');solid('Fan',(x,.48,z),(.35,.96,.38))
    # Rice cupboard, tiled return with real recessed sink, dated wall calendar and cruets.
    cabinet('ChinaCupboard',4.63,-1.83,1.45,.87,.55)
    a=m('Thermos');x,y,z=4.31,.87,-1.81
    a.lathe((x,y,z),[(0,.10,.10),(.03,.104,.104),(.31,.096,.096),(.35,.064,.064),(.39,.057,.057)],'a44c40','enamel')
    lat(a,(x,y+.39,z),.061,.05,'c1ac80');a.line([(x+.085,y+.29,z),(x+.145,y+.26,z),(x+.144,y+.11,z),(x+.085,y+.10,z)],.013,'dbc8a0')
    dishes(a,4.92,.87,-1.85)
    top('Oilcloth',4.22,.755,1.82,1.54,.84,'red')
    a=m('Tableware')
    for xx,zz in [(3.83,1.60),(4.69,2.03)]:
        a.lathe((xx,.763,zz),[(0,.052,.052),(.016,.067,.067),(.066,.093,.093),(.068,.088,.088),(.019,.053,.053)],'dce3d9','enamel')
        for s in [0,.014]:a.rod((xx+.113+s,.762,zz-.108),(xx+.12+s,.762,zz+.101),.003,'7a5841','timber')
    a=board('SinkStand',(-.89,.395,1.26),(.54,.79,.78),'aca38d')
    for dx,dz,w,d in [(-.23,0,.11,.82),(.23,0,.11,.82),(0,-.34,.39,.14),(0,.34,.39,.14)]:
        a.box((-.89+dx,.834,1.26+dz),(w,.09,d),'b0bab2','iron')
    a.box((-.89,.793,1.26),(.38,.015,.58),'899d99','iron')
    a.line([(-1.09,.864,1.25),(-1.09,1.088,1.25),(-.97,1.088,1.25),(-.97,1.045,1.25)],.013,'a6b3ad')
    # Continuous L-shaped work surface. Cut the pieces to the edges of the
    # existing stove and inset sink; no second sheet passes through either.
    for key,x0,x1,z0,z1,top_y,front in [
        ('KitchenCorner',-1.14,-.42,-6.003,-4.160,.900,'E'),
        ('FridgeSideCounter',-1.14,-.42,-1.860,-.39,.900,'E'),
        ('SinkLeftReturn',-.42,.370,-6.003,-5.415,.879,'S'),
        ('SinkRightReturn',1.190,2.36,-6.003,-5.415,.879,'S')]:
        x=(x0+x1)/2;z=(z0+z1)/2;w=x1-x0;d=z1-z0;ht=top_y-.045
        a=board(key,(x-(.017 if front=='E' else 0),ht/2,z-(.017 if front=='S' else 0)),
                (w-(.046 if front=='E' else .012),ht,d-(.046 if front=='S' else .012)),'b2aa91')
        a.box((x,top_y-.0225,z),(w,.045,d),'d9d4c1','enamel',.002)
        for side in [-1,1]:
            if front=='E':
                front0=max(z0,-5.415);middle=(front0+z1)/2;length=z1-front0
                a.box((x1-.035,.46,middle+side*length*.244),(.010,.64,length*.46),'bcb59d')
                a.box((x1-.021,.60,middle+side*.044),(.018,.077,.015),'858975','iron')
            else:
                a.box((x+side*w*.244,.46,z1-.035),(w*.46,.64,.010),'bcb59d')
                a.box((x+side*.044,.60,z1-.021),(.015,.077,.018),'858975','iron')
        solid(key+'Top',(x,top_y-.0225,z),(w,.045,d))
    # Extractor over the cooking strip and a simple enamel condiment ledge.
    a=prop('Extractor',(1.76,1.89,-1.945),(.70,.16,.38),'8d9890','iron')
    a.box((1.76,2.37,-2.029),(.19,.80,.15),'b0b3a4','iron')
    for j in range(11):a.box((1.49+j*.05,1.824,-1.765),(.021,.022,.012),'515d56','iron')
    a=prop('SpiceLedge',(.82,1.54,-1.883),(.80,.032,.166),'a27d58')
    for xx in [.54,1.10]:a.line([(xx,1.43,-1.969),(xx,1.525,-1.822),(xx,1.525,-1.969)],.009,'7c8577')
    for j in range(3):
        xx=.48+j*.16
        a.lathe((xx,1.556,-1.881),[(0,.039,.039),(.11,.043,.043),(.145,.023,.023),(.175,.023,.023)],['8a654b','c6a974','997154'][j],'glass');lat(a,(xx,1.73,-1.881),.024,.018,'945548')
    # Actual wall-mounted calendar; plus a dated deed behind the parents' bed.
    def framed(k,x,y,z,w,h,key,norm):
        axis=0 if norm[0] else 2;sgn=norm[axis];p=np.array([x,y,z],float);v=np.array(norm,dtype=float)
        prop(k+'Frame',p+v*.013,(.026,h,w) if axis==0 else (w,h,.026),'8d684a')
        across=np.cross([0,1,0],v)*(w-.033)
        print_on(k,p+v*.0268,across,(0,h-.033,0),key)
    framed('July',2.39,1.54,1.37,.41,.55,'calendar00',(-1,0,0))
    framed('Merit',15.13,1.52,1.60,.62,.39,'merit00',(-1,0,0))
    framed('Family',3.31,1.67,6.72,.72,.51,'family99',(1,0,0))
    framed('SchoolPhoto',3.31,1.66,7.34,.37,.45,'photo2',(1,0,0))
    framed('ParentsPhoto',-1.18,1.68,8.46,.85,.94,'wedding89',(1,0,0))
    # Red paper pasted onto the inner panel of the open steel entrance door.
    print_on('DoorBlessing',(-1.8275,1.47,4.10-.62+.066+.035),( .243,0,0),(0,.243,0),'fu00')
    framed('HallClock',5.63,1.72,1.99,.34,.34,'clock00',(-1,0,0))
    framed('Pinyin',15.13,1.39,.98,.48,.38,'pinyin00',(-1,0,0))
    # Bedrooms: four beds, four lives. Grandmother's cotton floral quilt vs a schoolchild's checks.
    bed('GrannyBed',9.08,1.44,1.45,1.95,'peony00',-1);cabinet('GrannyCabinet',9.00,3.25,1.39,1.19,.50,-1)
    bed('BlueBed',13.68,1.71,1.40,1.94,'blue');cabinet('SchoolChest',14.38,3.26,1.43,1.74,.49,-1)
    bed('BrotherBed',9.88,11.20,1.37,1.98,'reed');cabinet('SouthWardrobe',8.15,12.07,1.12,1.76,.59,-1)
    cabinet('ParentsWardrobe',.13,5.59,2.40,1.93,.57)
    # Freestanding nightstands: drawers face the foot; both sides clear the bed rail.
    for k in ['ParentsNorth','SisterSouth','ElderNorth','ElderSouth','YoungNorth','YoungSouth']:
        cabinet(k,0,0,.41,.52,.40)
    def chair(k,x,z,face,lounge=False):
        a=m(k);w=.56 if lounge else .42;dep=.47 if lounge else .40
        for s in [-1,1]:
            for t in [-1,1]:
                a.box((x+s*(w/2-.039),.19,z+t*(dep/2-.04)),(.051,.38,.052),'845e43')
        a.box((x,.408,z),(w,.06,dep),'b39773','cloth' if lounge else 'timber')
        a.box((x,.633,z+face*(dep/2-.023)),(w,.39,.054),'b19878','cloth' if lounge else 'timber')
        if lounge:
            for s in [-1,1]:
                a.box((x+s*(w/2-.027),.508,z),(.052,.18,dep),'a98d6d','cloth')
        solid(k,(x,.219,z),(w,.438,dep))
        solid(k+'Back',(x,.633,z+face*(dep/2-.023)),(w,.39,.054))
    for k,x,z,face,lounge in [('DiningNorth',3.80,-3.51,-1,False),('DiningSouth',3.80,-1.29,1,False),
                              ('TeaNorth',5.20,5.37,-1,True),('TeaSouth',5.20,8.57,1,True)]:
        chair(k,x,z,face,lounge)
    pot('LoungePlant',7.94,0,11.57,.90);solid('LoungePlant',(7.94,.10,11.57),(.30,.20,.30))
    top('ParentsFlowers',.42,.521,9.22,1.47,1.25,'red')
    # A cloth-covered treadle sewing machine under the parents' north wall, next to its wardrobe.
    x,z=-.64,6.79;a=m('Treadle')
    for side in [-1,1]:
        xx=x+side*.27
        a.line([(xx-.025,.02,z-.21),(xx,.67,z-.12),(xx,.67,z+.12),(xx+.025,.02,z+.21)],.018,'4b5148')
    a.rod((x-.27,.19,z),(x+.27,.19,z),.016,'55594f')
    a.box((x,.14,z+.062),(.29,.023,.195),'565b4f','iron')
    a.box((x,.69,z),(.80,.042,.46),'9e7651');solid('Treadle',(x,.36,z),(.80,.72,.46))
    a.box((x,.727,z),(.45,.035,.20),'3c514a','enamel')
    a.box((x+.12,.842,z),(.10,.23,.12),'40554c','enamel',.03)
    a.box((x-.015,.935,z),(.34,.094,.115),'40554c','enamel',.032)
    a.box((x-.17,.884,z),(.066,.135,.093),'40554c','enamel',.018)
    a.rod((x-.17,.827,z),(x-.17,.748,z),.003,'b6bcb1')
    a.rod((x+.17,.914,z),(x+.194,.914,z),.073,'4b574c')
    # One wall shelf with school books and a battery cassette radio in the game bedroom.
    a=prop('CassetteShelf',(11.284,1.24,6.44),(.25,.033,.93),'977653')
    for zz in [6.13,6.75]:a.line([(11.410,1.09,zz),(11.180,1.222,zz),(11.410,1.222,zz)],.01,'777969')
    a=m('CassetteRadio');a.box((11.285,1.353,6.54),(.125,.19,.33),'6c7068','enamel',.015)
    for zz in [6.42,6.66]:
        for j in range(6):a.box((11.219,1.30+j*.016,zz),(.009,.005,.054),'3e4641','iron')
    a.box((11.218,1.35,6.54),(.012,.076,.11),'ada794','glass')
    a.line([(11.280,1.443,6.43),(11.280,1.486,6.43),(11.280,1.486,6.63),(11.280,1.443,6.63)],.009,'4c504a')
    for j in range(4):
        height=.204+.013*(j%2)
        a.box((11.295,1.2565+height/2,6.051+j*.037),(.146,height,.034),['936c4e','7b9394','af9363','a46c62'][j],'paper')
    # A lidded enamel mug beside granny's pillow.
    cabinet('GrannyStool',10.33,.49,.42,.49,.42)
    a=m('EnamelMug');lat(a,(10.33,.49,.49),.052,.10,'e4dfbb')
    lat(a,(10.33,.59,.49),.056,.012,'708c80');lat(a,(10.33,.602,.49),.014,.012,'748e80')
    a.line([(10.377,.575,.49),(10.405,.572,.49),(10.405,.519,.49),(10.377,.516,.49)],.005,'a6b5a0')
    # Bathroom wet wall, toilet, shower and floor-standing vanity; west-side entrance stays clear.
    x,z=7.59,-1.48
    box('ShowerTray',(x,.031,z),(.80,.062,.93),'ccd5c9',True)
    a=m('Shower00')
    for j in [0,1]:a.rod((8.01,.94+j*.70,z),(7.92,.94+j*.70,z),.02,'9eada4')
    a.line([(7.93,.94,z),(7.93,1.75,z),(7.81,1.87,z)],.013,'9caaa2')
    a.ball((7.79,1.86,z),(.085,.053,.086),'b7beb2')
    a.rod((5.77,2.32,-.94),(8.01,2.32,-.94),.012,'abb3a9')
    for i in range(5):
        xx=7.68+i*.061
        a.rod((xx,1.96,-.94),(xx,2.335,-.94),.006,'ded6ba')
        a.box((xx,1.135,-.94+.008*(i%2)),(.066,1.66,.012),['aec7bb','c2d1bd'][i%2],'cloth')
    solid('WetCurtain',(7.80,1.135,-4.84),(.31,1.66,.02))
    solid('CassetteLedge',(12.284,1.24,6.44),(.25,.033,.93))
    solid('SpiderPot',(7.01,.11,14.39),(.25,.22,.25))
    a=m('Toilet00');a.lathe((6.12,0,.39),[(0,.16,.14),(.10,.13,.12),(.27,.20,.23),(.39,.235,.25),(.405,.22,.24),(.398,.16,.18),(.29,.11,.12)],'dfdfcf','enamel')
    a.box((5.89,.54,.39),(.19,.40,.39),'d5d9ca','enamel');solid('Lavatory',(6.06,.26,.39),(.51,.52,.50))
    a=board('Vanity',(7.803,.35,2.65),(.40,.70,.56),'a6b9a9')
    a.lathe((7.78,.70,2.65),[(0,.178,.215),(.105,.205,.254),(.12,.21,.26),(.124,.184,.226),(.04,.112,.14)],'dedfcf','enamel')
    a.line([(7.945,.81,2.65),(7.945,.94,2.65),(7.86,.94,2.65),(7.86,.92,2.65)],.011,'a4b1aa')
    prop('Mirror',(7.997,1.44,2.65),(.026,.58,.51),'789488','iron')
    prop('SilveredGlass',(7.981,1.44,2.65),(.008,.54,.47),'b1c5c2','glass')
    # Tiled wainscot actually contacts the west wall (not across the doorway).
    print_on('BathroomTiles',(5.774,1.139,-1.25),(0,0,-9.43),(0,2.052,0),'bath_tile')
    # Open entrance, shoe cupboard, rotary-style pushbutton phone and a coiled cord.
    cabinet('ShoeCupboard',-.18,3.39,1.05,.73,.37)
    a=m('Landline');a.box((-.25,.767,3.39),(.25,.074,.183),'b4b99e','enamel')
    a.box((-.25,.827,3.34),(.241,.055,.056),'9eac94','enamel',.022)
    for s in [-1,1]:a.ball((-.25+s*.10,.812,3.34),(.067,.064,.075),'9eac94')
    for j in range(12):a.box((-.296+j%3*.038,.808,3.383+j//3*.018),(.027,.009,.012),'dfd9bc','enamel')
    a.line([(-.376+.004*cos(i*.9),.774+.006*sin(i*.9),3.34+i*.004) for i in range(27)],.0036,'697968')
    # Curtains and daylight beyond the windows: low brick walk-ups, dark sash and trees.
    for k,x,z,w,sgn in [('Parents',1.47,10.969,1.72,-1),('School',13.23,-2.119,1.74,1),('Granny',9.53,-2.119,1.60,1)]:
        a=m(k+'Curtains');rodz=z+sgn*.065
        a.rod((x-w/2-.09,2.45,rodz),(x+w/2+.09,2.45,rodz),.014,'98795c')
        for s in [-1,1]:
            xx=x+s*(w/2+.066);a.rod((xx,2.45,z-sgn*.03),(xx,2.45,rodz),.012,'9b846b')
            for j in range(5):
                xx=x+s*(w/2-j*.044);zz=rodz+sgn*(j%2)*.016
                a.line([(xx,2.423,zz),(xx,2.465,rodz),(xx,2.421,zz+.009)],.005,'b39b78')
                a.box((xx,1.59,zz),(.052,1.67,.022),['d6bc91','c3a47f'][j%2],'cloth')
    pot('SpiderPlant',7.01,0,11.99);pot('DiningPothos',5.33,0,-1.62,1.15)
    a=m('LaundryPole');a.rod((3.31,2.19,12.14),(8.37,2.19,12.14),.016,'9b967b')
    for j in range(2):
        x=6.47+j*.31
        a.line([(x,2.20,12.14),(x-.028,2.12,12.14),(x-.146,2.044,12.14),(x+.146,2.044,12.14),(x,2.12,12.14)],.006,'a28f73')
        if j==0:
            # A little shirt on the hanger: neckline, short sleeves and flared hem.
            profile=[(-.044,2.098),(-.145,2.052),(-.202,1.960),(-.129,1.924),(-.101,1.954),(-.116,1.709),(.116,1.709),(.101,1.954),(.129,1.924),(.202,1.960),(.145,2.052),(.044,2.098),(0,2.071)]
            front=[(x+dx,y,12.127-.006*cos(dx*44)) for dx,y in profile];back=[(xx,yy,zz+.022) for xx,yy,zz in front]
            # Piecewise strips keep the opening and each cuff on the silhouette.
            ids=[(0,1,4),(1,2,3),(1,3,4),(0,4,12),(4,5,6),(4,6,7),(4,7,12),(7,8,9),(7,9,10),(7,10,11),(7,11,12)]
            a.mesh(front,[t[::-1] for t in ids],'a9b9b5','cloth');a.mesh(back,ids,'a9b9b5','cloth')
            for t in range(len(front)):
                n=(t+1)%len(front);a.mesh([front[t],front[n],back[n],back[t]],[(0,1,2),(0,2,3)],'9caeab','cloth')
        else:
            a.box((x,1.82,12.14),(.285,.45,.020),'c7a187','cloth')
            for row in [1.627,1.644,1.665]:a.box((x,row,12.128),(.275,.008,.005),'e3cfab','cloth')
    # Place pots and laundry along the outer window; keep the centre for people.
    for key,x,z,s in [('Mint',7.68,14.47,.71),('Balsam',5.50,14.48,.77),('Marigold',4.76,14.48,.71)]:
        pot(key,x,0,z,s);a=m(key)
        for j in range(5):
            t=j*2.399;dx=.115*cos(t);dz=.113*sin(t);y=.34+(j%3)*.073
            a.rod((x,.135,z),(x+dx,y,z+dz),.006,'607241')
            if key=='Mint':
                for k in range(4):
                    a.ball((x+dx*(.48+k*.15)+((-1)**k)*.021,y-.13+k*.041,z+dz*(.48+k*.15)),(.065,.025,.042),'79935c')
            else:
                for k in range(6):
                    v=k*pi/3
                    a.ball((x+dx+.030*cos(v),y,z+dz+.030*sin(v)),(.052,.032,.046),'db7983' if key=='Balsam' else 'edac37')
                a.ball((x+dx,y+.010,z+dz),(.036,.032,.036),'d9ba4d')
        solid(key+'Crown',(x,.24,z),(.49,.48,.50))
    # A pegged pair of blue school trousers and two white socks with striped cuffs.
    a=m('SchoolLaundry');z=14.54
    for x in [4.25,5.10,5.38]:
        pants=x<4.5
        for dx in ([-.090,.090] if pants else [0.]):
            a.box((x+dx,2.19,z),(.023,.078,.045),'b19462')
        if pants:
            a.box((x,2.075,z),(.27,.19,.034),'637c9b','cloth')
            for side in [-1,1]:
                a.box((x+side*.073,1.804,z),(.127,.362,.032),'607a9a','cloth')
                a.box((x+side*.073,1.637,z-.017),(.121,.014,.008),'8e9bb0','cloth')
        else:
            a.box((x,2.06,z),(.085,.204,.030),'e1d9ba','cloth')
            a.box((x+.021,1.947,z),(.127,.042,.030),'ded5b5','cloth')
            for y in [2.116,2.138]:a.box((x,y,z-.016),(.083,.009,.005),'648a89','cloth')
    # Low hems occupy the narrow laundry strip; the high bare pole clears adult heads.
    for j,(x,w,bottom) in enumerate([(4.25,.27,1.62),(5.10,.14,1.92),(5.38,.14,1.92),(6.47,.41,1.70),(6.78,.29,1.59)]):
        solid('DryCloth'+str(j),(x,(2.22+bottom)/2,14.54),(w,2.22-bottom,.045))
    # Each room gets a ceiling fixture; the sky/sun carries the main light.
    for k,x,z in [('Kitchen',.82,.50),('Dining',4.24,.70),('Hall',6.80,4.40),('Lounge',5.29,7.29),('Bath',6.89,.70),('Granny',9.64,.70),('School',12.80,.70),('Parents',1.01,8.13),('Brother',9.46,8.58)]:
        a=models['fixtures'];a.node='Lamp'+k
        y=2.59 if k=='Dining' else 2.77
        a.rod((x,2.8,z),(x,y-.005,z),.012,'a69880')
        a.lathe((x,y,z),[(-.076,.142,.142),(-.049,.179,.179),(-.018,.18,.18),(0,.148,.148)],'eee2c8','enamel')
        tint,energy,reach=('0.72,0.78,0.87',.17,5.4) if k=='Lounge' else ('1,0.91,0.77',.46,4.1)
        node('Fill'+k,'OmniLight3D',f'position = Vector3({x},2.48,{z})\nlight_color = Color({tint},1)\nlight_energy = {energy}\nomni_range = {reach}')
    a=models['outside'];a.node='Courtyard'
    a.box((5,-2.085,5),(46,.15,35),'999e86','cloth')
    for z in [-10.0,19.5]:
        sign=1 if z<0 else -1
        for i in range(5):
            x=-6+i*6.55
            a.box((x,.80,z),(6.15,5.50,2.75),['ac947e','b9a58b','a69786'][i%3],'cloth')
            a.box((x,3.56,z),(6.32,.13,2.90),'958d7c','cloth')
            a.rod((x+2.91,-1.89,z+sign*1.42),(x+2.91,3.49,z+sign*1.42),.045,'b4ad99')
            for k in range(12):
                xx=x+(k%4-1.5)*1.43;yy=-.78+(k//4)*1.54;zz=z+sign*1.38
                a.box((xx,yy,zz),(1.02,.84,.04),'6e8583','glass')
                a.box((xx,yy,zz+sign*.025),(.036,.85,.036),'c5bba4')
                a.box((xx,yy-.438,zz+sign*.027),(1.15,.075,.12),'c7b99e')
                if (i+k)%7==0:
                    a.box((xx+.67,yy-.35,zz+sign*.13),(.37,.26,.23),'c9c8b3','enamel')
                    for t in range(4):a.box((xx+.67,yy-.418+t*.042,zz+sign*.251),(.26,.012,.012),'90978d','iron')
        for j in range(8):
            xx=-3+j*2.4;zz=z+sign*2.54
            a.rod((xx,-2,zz),(xx,.72,zz),.10,'82674b','timber')
            for v in range(7):
                phi=v*2.39+j*.87;rr=.65 if v<5 else .24
                cx=xx+cos(phi)*rr;cz=zz+sin(phi)*rr;cy=.72+.13*((v*3+j)%4)+(.61 if v>4 else 0)
                a.rod((xx,-.3,zz),(cx,cy,cz),.045,'74694f','timber',.017)
                layers=[]
                for u,(height,rad) in enumerate([(-.55,.12),(-.30,.59),(.03,.76),(.36,.55),(.55,.13)]):
                    ring=[]
                    for e in range(11):
                        ang=e*2*pi/11;radius=rad*(1+.14*cos(3*ang+phi)+.10*sin(5*ang-u*.8))
                        ring.append((cx+cos(ang)*radius,cy+height+.055*sin(ang*3+phi),cz-sin(ang)*radius*.83))
                    layers.append(ring)
                a.loft(layers,['687c59','718460','85936a','768661'][(v+j)%4],'cloth')
