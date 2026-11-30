"""Household set dressing in metres. All small pieces sit on existing furniture or on walls."""
import numpy as np
from math import cos,sin,pi
from art_geometry import rot

def furnish(models,dim):
    def shelf(m,x,y,wall,width,depth,sign):
        z=wall+sign*(depth/2-.001)
        m.box((x,y,z),(width,.032,depth),'997452')
        for s in [-1,1]:
            x1=x+s*width*.34
            m.box((x1,y-.065,wall+sign*.005),(.035,.13,.012),'68776e','iron')
            m.line([(x1,y-.118,wall+sign*.008),(x1,y-.015,wall+sign*depth*.82)],.009,'68776e')
        return z
    def face(n,axis,s):
        p,d=dim[n];return p[axis]+s*d[axis]/2
    def bottle(m,p,r,h,body,cap):
        p=np.array(p);m.lathe(p,[(0,r*.80,r*.80),(.08*h,r,r),(.64*h,r,r),(.76*h,r*.52,r*.52),(.88*h,r*.45,r*.45)],body,'enamel')
        m.lathe(p,[(.86*h,r*.52,r*.52),(.98*h,r*.52,r*.52),(h,r*.42,r*.42)],cap,'enamel')
        m.lathe(p,[(.25*h,r*1.01,r*1.01),(.54*h,r*1.01,r*1.01)],'e2d4af','paper')
    def folded(m,p,w,h,d,col):
        x,y,z=p;m.box((x,y+h*.5,z),(w,h,d),col,'cloth',min(.025,h*.4))
        for s in [-1,1]:m.box((x+s*w*.39,y+h+.0006,z),(.012,.002,d*.94),'e0d3ad','cloth')
    # Both the spice shelf and the utensil bar screw into the counter's tiled upstand.
    m=models['kitchen']; c,_=dim['Countertop']
    m.node='Fit_SpiceRack';wall=face('Tile0_0',2,1)
    z=shelf(m,c[0]-.38,1.58,wall,1.02,.145,1)
    for i,col in enumerate(['80593f','6c7c54','ba9f73','926e53']):
        bottle(m,(c[0]-.74+i*.17,1.596,z),.041,.16+.045*(i%2),col,'a75644' if i<2 else '6d705e')
    z=wall+.050
    m.line([(c[0]-.86,1.43,wall-.002),(c[0]-.86,1.43,z),(c[0]-.46,1.43,z),(c[0]-.46,1.43,wall-.002)],.008,'9aa6a0')
    for j in range(2):
        x=c[0]-.80+j*.14
        m.line([(x,1.426,z-.009),(x,1.442,z),(x,1.426,z+.008),(x,1.24,z+.008)],.0055,'a9a598')
        m.ball((x,1.212,z+.008),(.048,.071,.014),'9a9e8b','iron')
    m.node='Body'
    m=models['bath'];m.node='Fit_BathLining'
    back=face('FrontWallEast',2,-1); west=face('BathWall',0,1); east=face('RightWall',0,-1)
    # Thick tile facing clears the existing painted dado, chair rail and skirting.
    end=face('WingNorthB',2,1);th=.024
    m.box(((east+west)/2,1.015,back-th/2),(east-west,2.03,th),'bbcfc8','enamel',.002)
    m.decal(((east+west)/2,1.015,back-th-.0008),(-(east-west),0,0),(0,2.03,0),'bath_tile')
    m.box((west+th/2,1.015,(end+back)/2),(th,2.03,back-end),'bbcfc8','enamel',.002)
    m.decal((west+th+.0008,1.015,(end+back)/2),(0,0,-(back-end)),(0,2.03,0),'bath_tile')
    m.node='Fit_ShowerHardware'; tile=face('ShowerWallTile',0,-1); z=4.86
    for y in [.95,1.62]:
        m.rod((tile+.002,y,z),(tile-.041,y,z),.025,'9fada7')
    m.line([(tile-.040,.94,z),(tile-.040,1.78,z),(east-.149,1.93,z)],.013,'a2ada9')
    p,d=dim['BathCurtainRod']
    m.rod((p[0]-d[0]/2+.015,p[1],p[2]),(p[0]-d[0]/2+.015,face('Ceiling',1,-1),p[2]),.009,'9ba9a4')
    for j in range(6):
        p,d=dim['ShowerCurtain'+str(j)]
        for dx in [-.049,.049]:
            m.line([p+[dx,d[1]/2-.008,.013],p+[dx,2.063-p[1],.013],p+[dx,2.063-p[1],-.013],p+[dx,d[1]/2-.008,-.013]],.0045,'e4ded1')
    p,d=dim['TowelRail']
    for s in [-1,1]:m.rod((east,p[1],p[2]+s*.29),(p[0],p[1],p[2]+s*.29),.015,'94a5a1')
    m.box((face('Towel',0,-1)+.013,1.247,2.60),(.047,.019,.42),'e7c37f','cloth')
    m.node='Fit_BathShelf';z=shelf(m,7.60,1.15,back-th-.0008,.57,.16,-1)
    for j,col in enumerate(['84998c','d8b28a','8b9eaa']):bottle(m,(7.43+j*.14,1.166,z),.035,.155+.02*j,col,'d9d2bb')
    m.node='Body'
    # Bedrooms: a reading lamp, rim on the alarm clock, framed embroidery, blankets.
    m=models['bedroom'];p,s=dim['Nightstand'];top=p[1]+s[1]*.5
    m.lathe((p[0]-.10,top,p[2]+.075),[(0,.052,.052),(.012,.060,.060),(.018,.042,.042),(.139,.013,.013)],'8b7353','iron')
    m.lathe((p[0]-.10,top+.157,p[2]+.075),[(-.02,.091,.091),(.06,.049,.049),(.065,.044,.044)],'d3ba8e','cloth')
    # Children's rug becomes a printed play mat, with a tiny wooden train along its back edge.
    m=models['kids'];p,s=dim['KidsRug']
    m.decal(p+[0,s[1]/2+.001,0],(s[0]*.975,0,0),(0,0,-s[2]*.96),'play_mat')
    for j,col in enumerate(['a75c49','7d9890','bc9858']):
        at=p+[-.33+j*.148,.039,-.36]
        m.box(at,(.123,.046,.065),col,'timber',.009)
        for a in [-1,1]:
            for b in [-1,1]:
                m.rod(at+[a*.039,-.016,b*.036],at+[a*.039,-.016,b*.040],.016,'54594e','iron')
        if j==0:
            m.box(at+[.033,.037,0],(.042,.048,.056),'627e7b')
            m.lathe(at+[-.03,.02,0],[(0,.012,.012),(.038,.014,.014)],'655343','iron')
    # Dining room and public corridor: notices, chair-side life, real scale cues on the walls.
    m=models['dining'];p,s=dim['DiningTop']
    for sign in [-1,1]:
        ax=p[0]+sign*.45;az=p[2]+sign*.19
        m.lathe((ax,p[1]+s[1]/2+.002,az),[(0,.044,.044),(.006,.05,.05),(.038,.071,.071),(.040,.068,.068),(.010,.041,.041)],'a8bcb1','enamel')
        for k in range(2):m.rod((ax+.095, .761,az-.085+k*.009),(ax+.110,.761,az+.084+k*.009),.0028,'78634c','timber')
    m=models['laundry'];p,s=dim['WashMachine']
    for j,col in enumerate(['9bb5a7','d5c3a0','9baab1']):folded(m,(p[0],p[1]+s[1]/2+j*.035,p[2]-.05),.30,.035,.27,col)
    p,s=dim['UtilitySink']
    m.box((p[0]+.14,face('UtilitySink',1,1)-.006,p[2]-.219),(.12,.012,.15),'dfe6e3','enamel')
    bottle(m,(p[0]+.14,face('UtilitySink',1,1),p[2]-.233),.034,.20,'7f9d94','ddc79c')
    m=models['store'];p,s=dim['StoreShelf']
    for j,col in enumerate(['8b9a86','a56b55','979097']):bottle(m,(p[0]-.10,face('StoreShelf',1,-1)+.27+3*.55+.0165,p[2]-.84+j*.23),.040,.16,col,'c0bba0')
    m=models['balcony'];p,s=dim['BalconyTiles']
    m.decal(p+[0,s[1]/2+.001,0],(s[0]*.997,0,0),(0,0,-s[2]*.997),'patio_tile')
    for room,n,y in [('kids','BunkBase',.002),('study','DeskTop',.002),('living','TelevisionStand',.002),('living','GameTable',.063),('living','SofaSeat',.063),('bedroom','Mattress',.002),('guest','GuestBed',.002),('dining','DiningTop',.002),('store','StoreShelf',.002),('laundry','WashMachine',.002),('bath','Toilet',.002),('kitchen','Countertop',.002)]:
        p,s=dim[n]
        models[room].decal((p[0],y,p[2]),(s[0]*1.40+.18,0,0),(0,0,-s[2]*1.45-.20),'contact')
