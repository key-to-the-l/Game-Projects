extends SceneTree
# Probe imported triangles and the visible architectural meshes. Named invisible
# authoring anchors alone cannot satisfy any of the mounting/contact checks.
const SPACE=preload("res://three/space.gd")
var house
var fitted={}
var triangles={}
var issues=[]
var checks=0
var mounts=0
var walls=0
func _initialize(): run.call_deferred()
func ck(ok,desc):
	checks+=1
	if not ok: issues.append(desc);printerr("FAIL: ",desc)
func native(id):
	return house.get_node(id)
func bounds(m)->AABB: return m.global_transform*m.mesh.get_aabb()
func hits(m,a:Vector3,b:Vector3)->bool:
	if not triangles.has(m):
		var verts=m.mesh.get_faces()
		for i in verts.size(): verts[i]=m.global_transform*verts[i]
		triangles[m]=verts
	var t=triangles[m]
	var direction=(b-a).normalized()
	var origin=a-direction*.25
	var length=a.distance_to(b)
	for i in range(0,t.size(),3):
		var hit=Geometry3D.ray_intersects_triangle(origin,direction,t[i],t[i+1],t[i+2])
		if hit!=null:
			var at=direction.dot(hit-a)
			if at>=-.0001 and at<=length+.0001: return true
	return false
func visible_mount(id,wall,axis,side):
	var obj=fitted[id];var support=native(wall)
	var o=bounds(obj);var w=bounds(support)
	var plane=w.end[axis] if side==1 else w.position[axis]
	var back=o.position[axis] if side==1 else o.end[axis]
	ck(absf(plane-back)<.002,id+" back against "+wall)
	var v=Vector3.ZERO;v[axis]=.003*side
	for u in [.11,.50,.89]:
		for h in [.12,.50,.88]:
			var p=o.get_center();p[axis]=plane;p[2-axis]=o.position[2-axis]+o.size[2-axis]*u;p.y=o.position.y+o.size.y*h
			# A circular clock has no corners; test nine points inside its circumference.
			if id=="WallClock":
				p=o.get_center()+(p-o.get_center())*.82;p[axis]=plane
			ck(hits(support,p+v,p-v) and hits(obj,p-v,p+v),id+" supported across footprint at "+str(p))
	mounts+=1
func rests(id,stand,spots=[.25,.75]):
	var o=bounds(fitted[id]);var m=fitted[stand]
	for x in spots:
		for z in spots:
			var p=o.position+Vector3(o.size.x*x,0,o.size.z*z)
			ck(hits(m,p+Vector3.UP*.003,p-Vector3.UP*.003),id+" lands on "+stand+" "+str(p))
func run():
	house=load("res://three/Apartment.tscn").instantiate();root.add_child(house)
	for n in house.find_children("Fit_*","MeshInstance3D",true,false):
		if n.layers!=0 and n.is_visible_in_tree(): fitted[String(n.name).trim_prefix("Fit_")]=n
	for group in [
		[["FamilyPhoto0","FamilyPhoto1","FamilyPhoto2"],"HallWest1",0,1],
		[["ArtFrame","KitchenCalendarFrame"],"RearKitchen",2,1],
		[["StudyPrintFrame"],"RearStudy",2,1],[["StarPoster"],"KidsSplit0",2,-1],
		[["GardenBedroom"],"FrontWallEast",2,-1],[["GardenGuest"],"EntryWall1",2,-1],
		[["SpaceKids"],"FrontWall",2,1],[["GardenDining"],"KidsSplit0",2,1],
		[["NoticeLanding","LiftPlaque","NeighborPlaque"],"CorridorSouth",2,-1],
		[["NoticeHall"],"HallEast1",0,-1],[["WallClock","KeyHook"],"EntryWall0",2,-1],
		[["MirrorFrame","BasinVanity","ShowerWallTile"],"RightWall",0,-1],
		[["ExitPlaque"],"WingEast",0,-1],[["HomePlaque"],"FrontLintel",2,1]]:
		for id in group[0]: visible_mount(id,group[1],group[2],group[3])
	var mirror=bounds(fitted.MirrorFrame);var glass=bounds(fitted.MirrorGlass)
	ck(absf(mirror.position.x-glass.end.x)<.002 and glass.get_center().x<mirror.get_center().x,"glass lies against room side of its frame")
	rests("Basin","BasinVanity",[.28,.72])
	ck(absf(bounds(fitted.BasinVanity).position.y)<.001,"vanity foot reaches floor")
	var map=SPACE.new();map.setup(house)
	var door_lo=bounds(native("WingNorthB")).end.x;var door_hi=bounds(native("WingNorthC")).position.x
	ck(absf(door_hi-door_lo-.86)<.001,"original bathroom doorway width")
	for id in ["Basin","BasinTap","MirrorFrame","MirrorGlass","BasinVanity"]:
		ck(bounds(fitted[id]).position.x>door_hi,id+" outside bathroom entry strip")
	for role in [-1,0]:
		for x in [-.25,0,.25]:
			var start=Vector2((door_lo+door_hi)/2+x,.65);var delta=Vector2(0,1.80)
			ck(map.slide(start,delta,role).distance_to(start+delta)<.001,"unbroken bathroom approach %s/%s"%[role,x])
	var ce=bounds(native("Ceiling"));var wing=bounds(native("WingCeiling"))
	ck(absf(ce.end.z-wing.position.z)<.0001 and absf(ce.position.y-wing.position.y)<.0001,"ceiling slabs meet without a gap or overlapping faces")
	ck(absf(bounds(native("Parquet")).end.z-bounds(native("WingFloor")).position.z)<.0001,"floor slabs meet edge to edge")
	var match_wall=RegEx.new()
	match_wall.compile("^(LeftWall|RightWall|FrontWall(East)?|Rear(Kitchen|Study)|WindowLintel|Kitchen(Partition|Return|Lintel)|Study(Wing|Return)|WingNorth[A-C]|BedWest|BathWall|BedLintel|BathLintel|Wing(East|West)|CorridorSouth|HallLintel|Hall(West|East)(Lintel)?[0-9]+|KidsSplit0|EastSplit[A-B]0|EntryWall[01]|FrontLintel)$")
	for m in house.get_children():
		if not m is MeshInstance3D or not match_wall.search(String(m.name)): continue
		var b=bounds(m);walls+=1
		ck(absf(b.end.y-ce.position.y)<.0001 and m.layers!=0,String(m.name)+" closes against the ceiling")
	# Check junctions independently of wall names used by the authoring functions.
	for pair in [["BedWest","WingNorthA"],["BedWest","StudyReturn"],["BathWall","FrontWallEast"],["BathWall","WingNorthB"],["HallWest0","FrontWall"],["HallWest2","EntryWall0"],["KidsSplit0","HallWest1"],["RearStudy","RightWall"],["RearKitchen","LeftWall"],["CorridorSouth","WingWest"],["CorridorSouth","WingEast"]]:
		ck(bounds(native(pair[0])).grow(.0003).intersects(bounds(native(pair[1]))),"seam "+str(pair))
	var core=fitted.SplashCore;var b=bounds(core);var counter=bounds(fitted.Countertop)
	ck(counter.end.y-b.position.y>=.002 and b.position.z>=counter.position.z and b.end.z<=counter.end.z,"tiled upstand seated in worktop")
	for surf in core.mesh.get_surface_count():
		ck(core.mesh.surface_get_material(surf).transparency==BaseMaterial3D.TRANSPARENCY_DISABLED,"opaque backing")
	for i in 13:
		for j in 5:
			var tile=bounds(fitted["Tile%d_%d"%[i,j]])
			ck(tile.position.z<=b.end.z+.0002 and tile.end.z>b.end.z,"tile bed "+str(Vector2i(i,j)))
			if i<12 and j<4:
				var x=(tile.end.x+bounds(fitted["Tile%d_%d"%[i+1,j]]).position.x)/2
				var y=(tile.end.y+bounds(fitted["Tile%d_%d"%[i,j+1]]).position.y)/2
				var a=Vector3(x,y,b.position.z-.03);var e=Vector3(x,y,b.end.z+.03)
				ck(hits(core,a,e) and hits(core,e,a),"filled grout crossing "+str(Vector2i(i,j)))
	for f in ["SplashBack","SplashCap","SplashEnd0","SplashEnd1","SplashSeal"]:
		ck(b.grow(.0003).intersects(bounds(fitted[f])),f+" contacts core")
	for k in 3:
		for j in 3: rests("StoreBox%d_%d"%[k,j],"StoreShelf")
	for j in 3:
		for k in 5: rests("Spine%d_%d"%[j,k],"Shelf")
	for j in 4:
		for i in 2: ck(bounds(fitted["ClothesLine%d"%j]).intersects(bounds(fitted["DryingBar%d"%i])),"line fixed into bar %d/%d"%[j,i])
	for i in 2:
		for j in 2:
			var drop=bounds(fitted["DryingDrop%d_%d"%[i,j]])
			ck(absf(drop.end.y-wing.position.y)<.001 and drop.intersects(bounds(fitted["DryingBar%d"%i])),"ceiling hanger %d/%d"%[i,j])
	for j in 3: ck(bounds(fitted["Laundry%d"%j]).intersects(bounds(fitted.ClothesLine1)),"pegs reach line "+str(j))
	for j in 2:
		var upright=bounds(fitted["GuardUpright%d"%j])
		ck(upright.intersects(bounds(fitted.BunkRail)) and upright.intersects(bounds(fitted.BunkUpper)),"bunk guard attached "+str(j))
	if issues.is_empty(): print("PASS: %d checks; %d installed objects probed across faces, %d walls/lintels, 65 tiles and 48 grout crossings, two navigation radii."%[checks,mounts,walls])
	house.free();quit(0 if issues.is_empty() else 1)
