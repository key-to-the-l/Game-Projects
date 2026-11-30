extends SceneTree
# Measure the loaded meshes/solids, not just the authoring constants.
const Cast=preload("res://three/cast.gd")
const Space=preload("res://three/space.gd")
const Sim=preload("res://three/spatial_round.gd")
var house
var map
var fails=0
func expect(ok,msg):
	if not ok:
		fails+=1
		printerr("FAIL: ",msg)
func nearly(a,b,msg,tol=.001):
	expect(absf(a-b)<=tol,"%s: %.5f (expected %.5f)"%[msg,a,b])
func vec(a,b,msg,tol=.001):
	for i in 3: nearly(a[i],b[i],msg+" "+["X","Y","Z"][i],tol)
func box(id,solid=true)->AABB:
	var node=house.get_node(id)
	var b:AABB=node.global_transform*node.mesh.get_aabb()
	if solid:
		var found=false
		for other in map.solids:
			if b.position.distance_to(other.position)<.0001 and b.size.distance_to(other.size)<.0001: found=true
		expect(found,id+" lacks matching solid")
	return b
func vertical_bounds(node):
	var yy=Vector2(INF,-INF)
	for mesh in node.find_children("*","MeshInstance3D",true,false):
		if not mesh.is_visible_in_tree(): continue
		# Hair, shoes and skin can occupy different surfaces in the imported model.
		for surface in mesh.mesh.get_surface_count():
			for vert in mesh.mesh.surface_get_arrays(surface)[Mesh.ARRAY_VERTEX]:
				var y=(mesh.global_transform*vert).y
				yy.x=minf(yy.x,y)
				yy.y=maxf(yy.y,y)
	return yy
func _initialize(): run.call_deferred()
func run():
	var data=JSON.parse_string(FileAccess.get_file_as_string("res://three/reference_measures.json")).measurements
	house=load("res://three/Apartment.tscn").instantiate()
	root.add_child(house)
	map=Space.new()
	map.setup(house)
	var left=box("KitchenPartition")
	var right=box("StudyWing")
	nearly(right.position.x-left.end.x,data.room.inner_xz[0],"living inner width")
	nearly(box("FrontWall").position.z-box("RearStudy").end.z,data.room.inner_xz[1],"living inner depth")
	nearly(box("Ceiling",false).position.y,data.room.ceiling_underside_y,"ceiling underside")
	nearly(box("Parquet",false).end.y,0,"finished floor")
	nearly(box("RightWall").position.x-box("LeftWall").end.x,18.43,"apartment inner width",.01)
	var first=box("KitchenDoorpost0")
	var second=box("KitchenDoorpost1")
	var opening=second.position.z-first.end.z
	nearly(opening,1.12,"jamb inner faces")
	nearly(box("KitchenLintel").position.y,2.12,"lintel underside")
	var sideboard=box("Sideboard")
	var gap=right.position.x-sideboard.end.x
	expect(gap>=.89,"clear path between cabinet and study wing: "+str(gap))
	for role in [-1,0]:
		var start=Vector2((right.position.x+sideboard.end.x)/2,sideboard.position.z-.35)
		var advance=Vector2(0,sideboard.size.z+.70)
		expect(map.slide(start,advance,role).distance_to(start+advance)<.001,"bypass blocked "+str(role))
	var near_wall=Vector2(left.end.x+.11,left.get_center().z)
	expect(not map.blocked(near_wall,0) and map.blocked(near_wall,-1),"child and parent wall clearance")
	var desk=box("DeskTop")
	var d=data.class_layout.desk_xyz_median
	vec([desk.size.x/3,desk.end.y,desk.size.z],d,"desk place")
	for j in 3:
		var k=str(j)
		var seat=box("ChairSeat"+k)
		vec([seat.size.x,seat.end.y,seat.size.z],[data.chair.seat_xyz[0],data.chair.seat_top_y,data.chair.seat_xyz[2]],"chair")
		nearly(box("ChairBack"+k).end.y,data.chair.back_top,"chair back")
		vec(box("BookCover"+k,false).size,data.open_book,"open book")
	vec(box("TelevisionShell").size,[.72,.56,.44],"CRT case")
	nearly(box("TelevisionShell").position.y,.64,"CRT base")
	vec(box("Fridge").size,[.68,1.55,.68],"fridge case")
	nearly(box("SofaArm1").end.x-box("SofaArm-1").position.x,2.12,"sofa width")
	nearly(box("Cushion1").end.y,.44,"sofa seat")
	nearly(box("SofaBack").end.y,.95,"sofa back")
	nearly(box("Countertop").end.y,.90,"cooktop")
	var pad=box("Pad1",false).size
	var actors=Cast.new()
	root.add_child(actors)
	actors.build()
	var sim=Sim.new()
	sim.humans=[true,true,true] # Exercise standing/crouching, not the initial seated bot pose.
	sim.start(map)
	for i in 4:
		var role=-1 if i==3 else i
		var rec=data.adult if role<0 else data.child
		var m=actors.members[i]
		for low in [false,true]:
			actors.pose(i,Vector3(i+1,0,1),0,"idle",false,low,false,.02,0.)
			var yy=vertical_bounds(m.node)
			nearly(yy.x,0,"sole %d/%s"%[i,low],.012)
			if not low: nearly(yy.y,rec.model_top_y,"crown "+str(i),.004)
			sim.crouch[role+1]=low
			var ey=sim.eye(role).y
			nearly(ey,(.90 if role<0 else rec.crawl_camera_y) if low else rec.camera_y,"server view")
			var visible_eye=(m.head.global_transform*Vector3(0,.023,-.203)).y
			nearly(visible_eye,ey if low else rec.eye_bone_y,"visual eye",.002)
		var actual:Vector3=m.pad.get_child(0).global_transform.basis.get_scale()
		vec(actual,pad,"held pad vs countertop pad")
	# South wing: flat plus public corridor matches the reference classroom block.
	var scenes=JSON.parse_string(FileAccess.get_file_as_string("res://three/reference_scenes.json")).measurements
	var block=scenes.classroom_block
	nearly(box("CorridorSouth").position.z-box("RearStudy").end.z,block.interior_depth,"flat + corridor depth vs reference block",.01)
	nearly(box("HallEast0").position.x-box("HallWest0").end.x,block.corridor_width,"hall width vs reference corridor",.01)
	nearly(box("CorridorSouth").position.z-box("EntryWall0").end.z,block.corridor_width,"public corridor width",.01)
	nearly(box("KidsSplit0").position.z-box("FrontWall").end.z,scenes.dormitory.room_xz[1],"children's room depth vs dormitory room",.01)
	nearly(box("WingCeiling",false).position.y,data.room.ceiling_underside_y,"wing ceiling underside",.002)
	nearly(map.door.z,box("FrontDoorpost0").get_center().z,"front door anchor moved to the entrance")
	# Navigation limits follow the actual inner wall faces, with no walkable band outside them.
	nearly(map.MINIMUM.x,box("WingWest").end.x,"west navigation boundary",.002)
	nearly(map.MAXIMUM.x,box("WingEast").position.x,"east navigation boundary",.002)
	nearly(map.MINIMUM.y,box("RearStudy").end.z,"north navigation boundary",.002)
	nearly(map.MAXIMUM.y,box("CorridorSouth").position.z,"south navigation boundary",.002)
	expect(map.blocked(Vector2(0,map.MAXIMUM.y+.05),-1) and map.blocked(Vector2(0,map.MAXIMUM.y+.05),0),"outside the south wall is blocked for both roles")
	for role in [-1,0]:
		var grid=map.grids[role]
		for spot in [["children's room",Vector2(-5.4,8.4)],["dining",Vector2(-3.2,13.7)],["storeroom",Vector2(5.2,7.5)],["laundry",Vector2(5.0,11.3)],["guest room",Vector2(4.6,15.6)],["corridor",Vector2(-2.0,19.3)]]:
			var route=grid.get_id_path(map.cell(Vector2(1.05,4.6),grid),map.cell(spot[1],grid))
			expect(route.size()>1,"%s reachable for role %d"%[spot[0],role])
	print("Measured living %.2f x %.2f m; opening %.2f m; cabinet bypass %.3f m."%[right.position.x-left.end.x,box("FrontWall").position.z-box("RearStudy").end.z,opening,gap])
	if not fails: print("PASS: apartment solids, furniture, folded legs, two viewpoints and character silhouettes")
	quit(1 if fails else 0)
