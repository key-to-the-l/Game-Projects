"""Expanded centre lines, in metres. Furniture and people retain their original scale."""
W,N,E,S=-1.25,-6.10,15.20,14.90
BATH_R,SISTER_R=8.08,11.20
HALL_N,HALL_S=3.60,5.20
BAL,SOUTH_N,SOUTH_E,END_Z=12.02,5.50,12.48,6.95
PARENTS_S=11.05
COOK_E=2.46
PAGES=[(SISTER_R-.55,-.25),(SISTER_R+.55,-4.70),(8.44+.55,11.21)]
DESK_TURNS=[-1,1,1]  # quarter turns: desks face east, west, west
FLOORS=[
 ('Kitchen',W,N,COOK_E,1.70,'terrazzo00'),('Dining',COOK_E,N,5.70,HALL_N,'cream_tile'),
 ('Entry',W,1.70,COOK_E,HALL_S,'terrazzo00'),('Middle',COOK_E,HALL_N,E,HALL_S,'cream_tile'),
 ('Bath',5.70,N,BATH_R,HALL_N,'blue_tile'),('Granny',BATH_R,N,SISTER_R,HALL_N,'parquet00'),
 ('School',SISTER_R,N,E,HALL_N,'parquet00'),('Parents',W,HALL_S,3.24,PARENTS_S,'parquet00'),
 ('Lounge',3.24,HALL_S,8.44,BAL,'cream_tile'),('Balcony',3.24,BAL,8.44,S,'terrazzo00'),
 ('SouthBed',8.44,SOUTH_N,SOUTH_E,S,'parquet00'),('EastPass',8.44,HALL_S,E,SOUTH_N,'cream_tile'),
 ('EndPass',SOUTH_E,SOUTH_N,E,END_Z,'cream_tile'),('Landing',W-3.85,1.55,W,6.65,'terrazzo00')]
def enclose(wall,solid,surface_box,marker):
    wall('North','x',N,W,E,[(.79,1.04,'window'),(4.28,1.60,'window'),(6.77,.95,'window'),(9.53,1.60,'window'),(13.23,1.74,'window')])
    wall('West','z',W,N,PARENTS_S,[(4.10,1.24,'door')]);wall('East','z',E,N,END_Z)
    wall('CookEast','z',COOK_E,N+.07,1.70,[(-2.0,2.30,'window')]);wall('CookSouth','x',1.70,W+.07,COOK_E,[(1.71,1.24,'door')])
    for i,x in enumerate([5.70,BATH_R,SISTER_R]):wall('NorthSplit'+str(i),'z',x,N+.07,HALL_N)
    wall('RoomDoors','x',HALL_N,5.70,E-.07,[(6.44,1.24,'door'),(10.44,1.24,'door'),(11.98,1.24,'door')])
    wall('ParentNorth','x',HALL_S,W+.07,3.24,[(2.50,1.24,'door')]);wall('LoungeWest','z',3.24,HALL_S,S,[(9.49,1.62,'arch')])
    wall('ParentSouth','x',PARENTS_S,W,3.24,[(1.47,1.72,'window')])
    wall('LoungeEast','z',8.44,SOUTH_N,S,[(9.47,1.30,'arch')]);wall('SouthBedDoor','x',SOUTH_N,8.44,SOUTH_E,[(9.23,1.24,'door')])
    wall('SouthBedEast','z',SOUTH_E,SOUTH_N,S);wall('SouthBedWindow','x',S,8.44,SOUTH_E,[(10.46,1.72,'window')])
    wall('EastEndWindow','x',END_Z,SOUTH_E,E,[(13.82,1.50,'window')])
    wall('BalconyDoors','x',BAL,3.31,8.37,[(4.02,1.24,'baldoor'),(5.94,2.42,'view')])
    wall('BalconyWindow','x',S,3.24,8.44,[(5.84,4.90,'view')])
    def void(n,x0,z0,x1,z1):solid(n,((x0+x1)/2,1,(z0+z1)/2),(x1-x0,2,z1-z0))
    void('CourtyardVoid',SOUTH_E+.07,END_Z+.07,E,S);void('SouthVoid',W,PARENTS_S+.07,3.24,S)
    void('OutsideNorth',W-3.85,N,W-.07,1.55);void('OutsideSouth',W-3.85,6.65,W-.07,S)
    for n,p,d in [('LandingWest',(W-3.85,1.4,4.10),(.12,2.8,5.22)),('LandingN',(W-1.93,1.4,1.55),(3.72,2.8,.12)),('LandingS',(W-1.93,1.4,6.65),(3.72,2.8,.12))]:
        surface_box(n,p,d,'c9bba2',True)
    for n,x,z in [('Plan2000',0,0),('BoundsMin',W-3.85,N+.07),('BoundsMax',E-.07,S-.07),('FrontDoorpost0',W,3.48),('FrontDoorpost1',W,4.72),('InsideEntry',W+.65,4.10),('OutsideEntry',W-.65,4.10),('KitchenPatrol',.96,-.50),('StudyPatrol',12.66,1.36),('LoungePatrol',6.23,5.96),('TVSeat',6.18,7.38),('Penalty',5.65,13.41),('ChildStart',4.70,5.45),('Attract',4.61,4.87)]:marker(n,x,z)
