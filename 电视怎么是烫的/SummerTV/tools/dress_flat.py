"""Bake room art to material-batched glTFs. Keep named game anchors, solids and moving parts."""
from pathlib import Path
import re,json
from collections import defaultdict
from math import pi,sin,cos
import numpy as np
from art_geometry import Model,rot
from art_prints import prints
from home_details import furnish
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'three/art'
TIMBER='ab7952'; EDGE='80563e'; DARK='3d5655'; PIPE='648b86'; BRASS='c6ab75'; STEEL='a5b8b5'; IVORY='eee5ce'
def room(x,z):
    if z>17.17:return 'landing'
    if z>5.64:
        if x<-1.14:return 'kids' if z<10.49 else 'dining'
        if x>3.24:return 'store' if z<9.43 else ('laundry' if z<13.27 else 'guest')
        return 'hall'
    if z<-5.6:return 'outside'
    if x<-3.77:return 'kitchen' if z<1.2 else 'balcony'
    if x>4.28:return ('bedroom' if x<7.05 else 'bath') if z>1.2 else 'study'
    return 'living'
def make(records,nodes,kit=None):
    images=prints(); models=defaultdict(Model);index={};dim={}
    prints_on_wall={'GardenBedroom':(2,-1,'garden'),'GardenGuest':(2,-1,'garden'),
        'SpaceKids':(2,1,'space'),'GardenDining':(2,1,'garden'),'NoticeLanding':(2,-1,'notice'),'NoticeHall':(0,-1,'notice')}
    for n,(kind,p,d,c,R,extra) in records.items():dim[n]=(np.array(p),np.array(d))
    def loc(n):return dim[n][0]
    def hide(n):
        for j in lookup.get(n,[]):
            nodes[j]+='\nlayers = 0\ncast_shadow = 0'
    lookup=defaultdict(list)
    for j,nd in enumerate(nodes):
        ma=re.match(r'\[node name="([^"]+)" type="MeshInstance3D"',nd)
        if ma:lookup[ma[1]].append(j)
    def band(n):
        return ('structure' if re.search('Wall|Ceiling|Floor|Parquet|WallPaint|Partition|WallRail|Skirt|Doorpost|Lintel|Split|^Hall(East|West)|^Wing(North|East|West)|^EntryWall|^KitchenReturn|^Study(Wing|Return)|BedWest|WindowBase|^Rear(Kitchen|Study)|^CorridorSouth',n) else 'model')
    def add_art(n,batch,mode):index[n]={'room':batch,'visual':mode}
    for n,(kind,p,d,col,R,extra) in records.items():
        if kit is not None and n not in kit:continue
        p,d=np.array(p),np.array(d);x,y,z=p;w,h,l=d;batch=kit[n] if kit is not None else room(x,z);m=models[batch]
        if n in ['TelevisionShell','Bezel','TubePicture'] or n.startswith(('SpeakerSlat','ChannelKnob')):
            hide(n);add_art(n,'living','crt98');continue
        if n in ['GamePicture','Fridge','Pan','PanRim','Flame','FriedEgg','Yolk','Parquet','WingFloor'] or n.startswith(('RawEgg','StoveKnob')):
            add_art(n,batch,'live / shader');continue
        if band(n)=='structure' and n not in ['ShowerWallTile','WallClock']:
            add_art(n,batch,'architectural mesh');continue
        # Visible jacket meshes inherit hide/show, the fridge hinge, and pad handoff.
        dynamic=(n.startswith(('FridgeDoor','FridgePull')) or n in ['Pad-1','Pad1','PanHandle'])
        if dynamic:
            batch='part_'+n.replace('-','minus');m=models[batch];p=np.zeros(3);x,y,z=p
        # Individually identifiable installed geometry; retain batching for unrelated props.
        inspect=n in prints_on_wall or re.match(r'FamilyPhoto|Splash|Mirror|Basin|StarPoster|WallClock|StoreShelf|StoreBox|ClothesLine|Drying|Laundry\d|ArtFrame|StudyPrintFrame|KitchenCalendarFrame|.*Plaque$|ShowerWallTile|.*Window$|Countertop$|Shelf$|Spine|^Tile\d|BathCurtainRod|TowelRail|^Towel$|^Porthole$|CurtainRod|KeyHook|^GuardUpright|^Bunk(Upper|Rail)$',n)
        m.node='Fit_'+n if inspect or kit is not None else 'Body'
        hide(n);add_art(n,batch,'authored mesh')
        def box(off,sz,c=col,mat='timber',r=None,R=None):m.box(p+off,sz,c,mat,r,R)
        def rod(a,b,rad,c=PIPE,mat='iron',r2=None):m.rod(p+a,p+b,rad,c,mat,r2)
        def ball(off,sz,c=col,mat='enamel'):m.ball(p+off,sz,c,mat)
        def front(xx,yy,zz,ww,hh,key):m.decal(p+[xx,yy,zz],(ww,0,0),(0,hh,0),key)
        if n.startswith('ChairLeg') or n.startswith('DiningStem') or n in ['DeskSide-1','DeskSide1']:
            if n.startswith('ChairLeg'):
                for s in [-1,1]:
                    rod((0,-h/2+.006,s*l*.47),(0,h/2,s*l*.32),.014)
                    rod((0,-h/2,s*l*.47),(0,-h/2+.016,s*l*.47),.016,DARK)
                rod((0,-h*.37,-l*.47),(0,-h*.37,l*.47),.011)
            elif n.startswith('DiningStem'):
                for a in [-1,1]:
                    for b in [-1,1]:rod((a*.162,-h/2,b*.152),(a*.132,h/2,b*.132),.022,EDGE,'timber',.032)
            else:
                for s in [-1,1]:rod((0,-h/2,s*l*.43),(0,h/2,s*l*.43),.024)
                rod((0,-h*.38,-l*.43),(0,-h*.38,l*.43),.017)
        elif n.startswith(('ChairBack','DiningBack')):
            for s in [-1,1]:rod((s*w*.37,-h*.50,0),(s*w*.37,h*.35,.007),.014,PIPE if n.startswith('Chair') else EDGE)
            box((0,h*.22,0),(w,h*.56,l),'c09563','timber',.021)
            for s in [-1,1]:ball((s*w*.37,h*.23,-l*.52),(.014,.014,.005),BRASS,'iron')
        elif n=='StoreShelf':
            for side in [-1,1]:
                for end in [-1,1]:box((side*w*.44,0,end*l*.47),(.035,h,.035),PIPE,'iron')
            for j in range(4):box((0,-h/2+.27+j*.55,0),(w,.033,l),EDGE)
        elif n.startswith(('StoreBox','Cartons')):
            box((0,0,0),d,col,'paper',.009)
            box((0,h/2+.001,0),(w,.002,l*.11),'ead1a2','paper')
            box((-w*.501,h*.04,0),(.002,h*.22,l*.38),'f4e4c3','paper')
            for j in range(3):box((-w*.505,h*.09-j*.020,-l*.025),(.002,.006,l*.21),'77674d','ink')
        elif n.startswith(('Wardrobe','GuestWardrobe','DiningSideboard','Nightstand')):
            box((0,0,0),d,col,'timber',.024)
            if kit is not None and n=='Nightstand':
                for s in [-1,1]:
                    box((0,s*h*.23,-l/2-.006),(w*.90,h*.40,.012),'ba9671','timber',.004)
                    box((0,s*h*.23,-l/2-.020),(.072,.015,.018),BRASS,'iron')
                continue
            face=1 if n in ('GuestWardrobe','DiningSideboard') else -1
            for s in [-1,1]:
                box((face*(w/2+.008),0,s*l*.245),(.023,h*.90,l*.465),'ba9671','timber',.012)
                box((face*(w/2+.035),h*.02,s*l*.085),(.049,min(.15,h*.20),.019),BRASS,'iron')
        elif n in ('ToyChest','Suitcase','ShoeRack','ShoeBench','KidStool'):
            if n=='ShoeRack' or n=='ShoeBench' or n=='KidStool':
                box((0,h*.41,0),(w,h*.18,l),col)
                if n!='KidStool':box((0,-h*.29,0),(w,.035,l),EDGE)
                for a in (-1,1):
                    for b in (-1,1):rod((a*w*.42,-h/2,b*l*.39),(a*w*.36,h*.41,b*l*.34),.023,EDGE,'timber')
            else:
                box((0,0,0),d,col,'cloth' if n=='Suitcase' else 'timber',.043)
                box((0,h*.36,0),(w+.007,.034,l+.007),EDGE)
                for s in [-1,1]:
                    box((s*w*.32,.01,-l*.50),(.031,h*.79,.012),BRASS,'iron')
                rod((-.07,h*.52,0),(.07,h*.52,0),.015,DARK)
        elif n.startswith(('Quilt','GuestQuilt','BunkQuilt','Pillow','BunkPillow','GuestPillow','Cushion','Sofa','Mattress','BunkMattress','GuestMattress')):
            box((0,0,0),d,col,'cloth',min(d)*.47)
            if 'Quilt' in n and not (kit is not None and n=='Quilt'):
                box((0,h*.48,l*.31),(w*.97,.009,l*.14),'e7d5a6','cloth')
                for j in range(5):
                    box(((j-2)*w*.19,h*.53,0),(.004,.002,l*.93),'c2af89','cloth')
            if n=='SofaBack':
                for j in range(3):
                    box(((j-1)*w*.32,.01,-l*.43),(w*.303,h*.82,l*.29),'628b7f','cloth',.033)
                    ball(((j-1)*w*.32,.02,-l*.59),(.025,.025,.008),'527b6e','cloth')
            if n=='SofaSeat':
                box((0,-h/2-.012,.035),(w*.96,.055,l*1.10),EDGE)
                for a in [-1,1]:
                    for b in [-1,1]:rod((a*w*.43,-y,b*l*.41+.035),(a*w*.43,-h/2,b*l*.41+.035),.035,EDGE,'timber')
        elif n.startswith('DiningSeat') or n.startswith('ChairSeat') or n in ('DeskTop','DiningTop','KidDesk'):
            box((0,0,0),d,'d4a56e' if n!='KidDesk' else 'd9b687','timber',min(h*.44,.021))
            if n=='DeskTop':
                for j in (-1,0,1):
                    box((j*.80,-.093,0),(.58,.022,l*.78),'71938c','iron')
                    for s in (-1,1):rod((j*.80+s*.272,-.081,-l*.3),(j*.80+s*.272,-h*.47,-l*.3),.008)
                # Leave the writing and page-turn envelopes clear. Desk lamp and supplies on the rear edge.
                top=h*.5; a=np.array((w*.395,top,-l*.34))
                m.lathe(p+a,[(0,.062,.056),(.012,.070,.060),(.023,.055,.045)],'577a72','enamel')
                m.line([p+a+[0,.02,0],p+a+[0,.18,0],p+a+[-.078,.245,0]],.007,STEEL)
                m.lathe(p+a+[-.088,.225,0],[(-.026,.064,.058),(.004,.060,.052),(.038,.024,.022)],'65877b','enamel')
                a=np.array((-w*.411,top,-l*.35));m.lathe(p+a,[(0,.035,.035),(.084,.041,.041),(.086,.036,.036),(.012,.031,.031)],'829d93','enamel')
                for j,cc in enumerate(['b47847','65798c','a45d52','777249']):
                    dx=(j-1.5)*.011
                    rod(a+[dx,.027,0],a+[dx*1.8,.134+.009*(j%2),.009*(j%2)],.0034,cc,'timber')
                box((-.37,top+.006,-l*.37),(.197,.009,.023),'b79762','timber')
                for j in range(10):box((-.455+j*.018,top+.011,-l*.37-.007),(.0015,.001,.006),'5d5849','ink')
            if n=='DiningTop' and kit is None:m.decal(p+[.18,h/2+.001,0],(.34,0,0),(0,0,-l*.98),'plaid')
        elif n=='Shelf':
            for side in [-1,1]:box((side*(w/2-.014),0,0),(.028,h,l),EDGE)
            box((0,0,-l/2+.012),(w,h,.024),'987b5e')
            for yy in [-h*.48,-h*.19,h*.095,h*.385,h*.49]:box((0,yy,0),(w,.025,l),'ae8a67')
        elif n.startswith('ShelfHole'):pass
        elif n in ('BookCover0','BookCover1','BookCover2','Workbook'):
            box((0,0,0),d,col,'paper',.004)
            if n=='Workbook':m.decal(p+[0,h/2+.001,0],(w*.95,0,0),(0,0,-l*.95),'homework')
        elif n in ('Page0','Page1','Page2'):
            m.decal(p+[0,.0014,0],(w,0,0),(0,0,-l),'homework')
        elif re.fullmatch(r'Ink\d_\d',n):pass # The printed page contains the persistent exercises.
        elif n in ('KidWindow','DiningWindow','GuestWindow','CorridorWindow'):
            sign=1 if x<0 else -1
            box((sign*.006,0,0),(.050,h+.035,l+.035),'9a9684')
            m.decal(p+[sign*.031,0,0],(0,0,-sign*l),(0,h,0),'compound')
            for s in [-1,0,1]:box((sign*.044,0,s*l*.49),(.04,h+.04,.035),'e9dfc4')
            for s in [-1,1]:box((sign*.044,s*h*.49,0),(.055,.045,l+.05),'e9dfc4')
        elif n in prints_on_wall:
            axis,sign,key=prints_on_wall[n];across=(sign*(w-.032),0,0) if axis==2 else (0,0,-sign*(l-.032))
            off=np.zeros(3);off[axis]=sign*(d[axis]*.5+.0007)
            box((0,0,0),d,'957150','timber',.002);m.decal(p+off,across,(0,h-.032,0),key)
        elif n=='StarPoster':
            box((0,0,0),d,EDGE);m.decal(p+[0,0,-l/2-.002],(-w,0,0),(0,h,0),'space')
        elif n.startswith('FamilyPhoto'):
            box((0,0,0),d,EDGE);m.decal(p+[w/2+.0008,0,0],(0,0,-l*.90),(0,h*.88,0),'photo'+n[-1])
        elif n=='WallClock':
            rod((0,0,.015),(0,0,-.015),.169,'637d71','enamel')
            pts=[[x,y,z-.0156]];uv=[(.5,.5)]
            for j in range(48):
                a=2*pi*j/48;pts.append([x-.159*cos(a),y+.159*sin(a),z-.0156]);uv.append((.5+.481*cos(a),.5-.481*sin(a)))
            m.mesh(pts,[(0,j+1,(j+1)%48+1) for j in range(48)],'ffffff','img:clock',uv=uv)
        elif n.startswith('Grate') and kit is not None:
            for sign in [-1,1]:m.box(p+R@np.array([sign*.106,0,0]),(.088,.008,l),col,'iron',.002,R)
        elif n.startswith('Splash') or re.fullmatch(r'Tile\d+_\d+',n):
            box((0,0,0),d,col,'enamel',.001 if n.startswith('Tile') else .002)
        elif n=='MirrorGlass':
            box((0,0,0),d,'b4c8ca','glass',.002)
            # Restrained edge highlights on silvered glass rather than a featureless black reverse.
            box((-w*.52,h*.47,0),(.001,.003,l*.94),'d4e0dd','glass')
        elif n=='BasinVanity':
            box((0,0,0),d,'879f94')
            for s in [-1,1]:
                box((-w/2-.006,.006,s*l*.235),(.012,h*.86,l*.455),'a5b5a5')
                rod((-w/2-.014,.21,s*.039),(-w/2-.027,.21,s*.039),.011,BRASS)
        elif n=='KeyHook':
            box((0,0,0),d,col)
            for s in [-1,0,1]:m.line([p+[s*.055,0,-.014],p+[s*.055,-.013,-.035],p+[s*.055,-.003,-.040]],.004,BRASS)
        elif n=='Toilet':
            m.lathe(p,[(-.22,.16,.125),(-.20,.171,.13),(-.12,.115,.10),(-.06,.165,.12),
                    (.10,.258,.182),(.174,.270,.193),(.185,.262,.189),(.177,.201,.138),(.075,.138,.097),(.041,.078,.061)],col,'enamel',40)
            m.loft([[p+[rx*cos(i*pi/22),yy,-rz*sin(i*pi/22)] for i in range(44)]
                    for yy,rx,rz in [(.175,.269,.192),(.196,.27,.194),(.207,.26,.182),(.207,.204,.138),(.182,.196,.133)]],'f2ede2','enamel',False)
        elif n=='ToiletTank':
            box((0,0,0),d,col,'enamel',.035)
            box((0,h*.50,0),(w+.012,.028,l+.012),'ebeddf','enamel')
            ball((.014,h*.55,.085),(.034,.009,.021),STEEL,'iron')
        elif n.startswith('Shoe') and n[-1].isdigit():
            ball((0,0,0),d,col,'cloth');box((0,-h*.35,0),(w*.96,.015,l*.94),IVORY,'enamel')
            for j in range(3):box((0,h*.4,-l*.10+j*.024),(w*.59,.005,.007),IVORY,'cloth')
        elif n in ('Basin','UtilitySink','ShowerTray'):
            box((0,-h*.37,0),(w,h*.24,l),col,'enamel')
            for s in [-1,1]:
                box((s*(w*.5-.018),0,0),(.037,h,l),col,'enamel')
                box((0,0,s*(l*.5-.018)),(w,h,.036),col,'enamel')
            ball((w*.15,-h*.25,0),(.036,.005,.036),'7d8d88','iron')
            if n=='Basin':
                box((w/2-.045,h*.40,0),(.092,h*.20,l),'eef1e9','enamel')
                off=dim['BasinTap'][0]-p
                m.line([p+off,p+off+[0,.095,0],p+off+[-.096,.095,0],p+off+[-.096,.069,0]],.011,STEEL)
            elif n=='UtilitySink':
                box((0,h*.40,-l/2+.049),(w,h*.20,.10),col,'enamel')
                off=np.array([0,h*.5,-l*.40]);m.line([p+off,p+off+[0,.14,0],p+off+[0,.14,.09],p+off+[0,.10,.09]],.012,STEEL)
        elif n in ('WashMachine','WaterDispenser','Console'):
            box((0,0,0),d,col,'enamel')
            if n=='WashMachine':
                box((-w*.508,h*.36,0),(.012,.13,l*.88),'d5dcd4','enamel')
                rod((-w*.52,h*.36,-l*.26),(-w*.56,h*.36,-l*.26),.038,DARK)
                box((-w*.52,h*.36,l*.18),(.012,.037,.115),'607a77','glass')
            if n=='WaterDispenser':
                box((w*.512,h*.12,0),(.012,.29,l*.72),'758985','enamel')
                for s in [-1,1]:rod((w*.52,h*.20,s*.049),(w*.65,h*.17,s*.049),.014,'729fa4' if s<0 else 'b65646')
            if n=='Console':
                for j in [-1,1]:box((j*w*.23,0,l*.506),(.062,.018,.005),DARK,'iron')
        elif n=='Porthole':
            rod((.015,0,0),(-.003,0,0),.182,'ced9d5')
            for dx,rad,col2 in [(0,.187,DARK),(-.012,.162,STEEL),(-.022,.133,'708e96')]:
                rod((dx+.006,0,0),(dx-.006,0,0),rad,col2,'glass')
        elif n in ('FridgeDoor0','FridgeDoor1'):
            box((0,0,0),d,'c4d9cd','enamel',.030)
            box((0,-h*.47,-.003),(w*.95,.016,l*.96),'82998e','enamel')
            if n.endswith('0'):
                box((w*.25,h*.25,l*.505),(.091,.026,.004),BRASS,'iron')
        elif n.startswith('FridgePull') or n=='PanHandle':
            box((0,0,0),d,col,'enamel',min(d)*.44)
            if n.startswith('FridgePull'):
                for s in (-1,1): box((0,s*h*.39,-l*.62),(w,.023,.036),STEEL,'iron')
        elif n in ('Pad-1','Pad1'):
            box((0,0,0),d,DARK,'enamel',.014)
            box((-.042,h*.51,0),(.043,.004,.012),IVORY,'enamel')
            for side in [-1,1]:box((-.042,h*.51,side*.01225),(.012,.004,.0125),IVORY,'enamel')
            for j in range(2):ball((.027+j*.025,h*.52,0),(.018,.010,.018),'bf6049')
        elif n in ('LiftDoor0','LiftDoor1','LiftButtons','NeighborDoor','FireDoor','FrontDoorLeaf'):
            box((0,0,0),d,col,'iron' if n.startswith('Lift') else 'timber',.008)
            if n in ('NeighborDoor','FrontDoorLeaf','FireDoor'):
                s=1 if n=='FrontDoorLeaf' else -1
                if w>l:
                    box((w*.34,0,-l/2-.014),(.106,.025,.038),BRASS,'iron')
                    for j in [-1,1]:box((0,j*h*.245,-l*.54),(w*.7,h*.34,.014),'845e45')
                else:
                    box((s*(w/2+.015),0,l*.32),(.038,.025,.106),BRASS,'iron')
                    box((s*(w/2+.006),h*.32,0),(.012,.05,.08),BRASS,'iron')
            if n=='LiftButtons':
                for j in [-1,1]:ball((0,j*.041,-l*.60),(.029,.029,.012),IVORY)
        elif n.startswith('Tree') or 'Leaf' in n and n!='FrontDoorLeaf':
            for j in range(5):
                a=j*2.399;ball((w*.18*cos(a),h*(j%2)*.09,l*.18*sin(a)),d*np.array([.72,.78,.73]),col,'cloth')
            if 'Leaf' in n:
                pot,pot_d=dim[n.split('Leaf')[0]+'Pot']
                m.rod(pot+[0,pot_d[1]*.46,0],p,.008,'677958','timber')
        elif n in ('CoatStand','UmbrellaStand','MopBucket','LaundryBasket','WaterBottle','Thermos','ThermosLid','FruitBowl'):
            rad=w/2
            if n=='CoatStand':
                rod((0,-h/2,0),(0,h/2,0),rad,EDGE,'timber')
                for j in range(4):
                    a=j*pi/2; rod((0,h*.30,0),(.14*cos(a),h*.44,.14*sin(a)),.018,EDGE,'timber')
                    rod((0,-h*.39,0),(.22*cos(a),-h*.5+.007,.22*sin(a)),.018,EDGE,'timber')
            else:
                layers=[(-h*.50,rad*.74,rad*.74),(-h*.43,rad*.84,rad*.84),(h*.38,rad,rad),(h*.47,rad*1.02,rad*1.02),(h*.5,rad*.88,rad*.88)]
                if n in ('MopBucket','UmbrellaStand','FruitBowl','LaundryBasket'):layers += [(h*.25,rad*.79,rad*.79),(-h*.28,rad*.55,rad*.55)]
                m.lathe(p,layers,col,'glass' if n=='WaterBottle' else 'enamel')
                if n in ('MopBucket','UmbrellaStand'):
                    rod((0,-h*.1,0),(.08,h*.5+.52,.04),.015,EDGE,'timber')
                if n=='Thermos':m.line([p+[rad*.87,h*.25,0],p+[rad*1.65,h*.21,0],p+[rad*1.65,-h*.17,0],p+[rad*.85,-h*.22,0]],.014,IVORY)
        elif n=='CurtainRod':
            box((0,0,0),d,col)
            for side in [-1,1]:
                # Wall beyond the window reveal, so neither bracket lands in glass.
                wall,ds=dim['RearKitchen' if side<0 else 'RearStudy'];zz=wall[2]+ds[2]/2
                xx=x+side*w*.47
                m.rod((xx,y,zz-.003),(xx,y,z),.014,EDGE)
        elif n.startswith('Laundry') and n[-1].isdigit() or n.startswith('ShowerCurtain') or re.fullmatch(r'Curtain[01]_\d',n):
            # A double-sided draped sheet, hemmed at both edges.
            pts=[];tri=[]
            for v in range(5):
                for u in range(13):
                    xx=(u/12-.5)*w;yy=(v/4-.5)*h
                    pts.append(p+[xx,yy-.016*(1-v/4)*cos(u*pi/3),sin(u*pi/3+.2)*min(.032,w*.14)])
            for a in range(4):
                for b in range(12):
                    j=a*13+b;tri.extend([(j,j+1,j+14),(j,j+14,j+13)])
            m.mesh(pts,tri,col,'cloth');m.mesh(np.array(pts)-[0,0,.001],np.array(tri)[:,::-1],col,'cloth')
            if n.startswith('Laundry'):
                for side in [-1,1]:
                    dx=side*w/4;fold=sin((dx/w+.5)*4*pi+.2)*min(.032,w*.14)
                    m.line([p+[dx,h/2-.012,fold],p+[dx,2.159-y,0]],.008,'aa885b','timber')
            elif n.startswith('Curtain'):
                rp,rs=dim['CurtainRod']
                m.line([p+[0,h/2-.006,.004],(x,rp[1]+rs[1]/2,rp[2]+rs[2]/2),(x,rp[1]+rs[1]/2,rp[2]-rs[2]/2),p+[0,h/2-.006,-.004]],.006,'b19265')
        elif n=='Countertop':
            box((0,0,0),d,'b2b9aa','enamel',.012)
            box((0,-h*.04,l*.49),(w,h*.61,.013),'9aa79e','enamel')
        elif n.startswith(('RearStudy','RearKitchen')) or n.endswith('Paint'):
            box((0,0,0),d,col,'enamel',.002)
        elif kind=='box':
            material=('cloth' if re.search('Rug|Mat$|Runner|Towel|Lace',n) else 'iron' if re.search('Rod|Rail|Leg|Grate|Stem|Wire|Post|Ladder|Stile',n) else 'paper' if re.search('Note|Print|Spine|Page',n) else 'enamel' if re.search('Tile|Cook|Hob|Door|Tray|Egg|Glass',n) else 'timber')
            box((0,0,0),d,col,material,R=R)
        elif kind=='ball':m.ball(p,d,col,'cloth' if 'Pillow' in n else 'enamel',R)
        elif kind=='cyl':
            rt,rb,ss=extra
            m.lathe(p,[(-h/2,rb,rb*l/w),(-h*.45,rb,rb*l/w),(h*.45,rt,rt*l/w),(h/2,rt*.96,rt*l/w*.96)],col,'iron' if re.search('Rod|Wire|Head|Rail',n) else 'enamel',max(ss,16),R)
        else:raise ValueError(n)
    for m in models.values():m.node='Body'
    if kit is not None:return models
    furnish(models,dim)
    ex=[]; placed=[]
    def inst(n,file,pos,parent='.'):
        rid='art_'+file
        if file not in placed:
            ex.append(f'[ext_resource type="PackedScene" path="res://three/{file}" id="{rid}"]');placed.append(file)
        nodes.append(f'[node name="{n}" parent="{parent}" instance=ExtResource("{rid}")]'+'\nposition = Vector3(%f, %f, %f)'%tuple(pos))
    stats={}
    for batch,m in models.items():
        if not m.groups:continue
        stats[batch]=m.save(OUT/(batch+'.glb'),images)
        parent='.'
        if batch.startswith('part_'):parent=batch[5:].replace('minus','-')
        inst('Dress_'+batch,'art/'+batch+'.glb',(0,0,0),parent)
    shell=loc('TelevisionShell');inst('CRT98','art_samples/crt98.glb',shell-[0,.28,0])
    (OUT/'catalog.json').write_text(json.dumps({'mesh_nodes':index,'batch_triangles':stats},indent=1),encoding='utf8')
    return '\n'+'\n'.join(ex)

