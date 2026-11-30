extends SceneTree
const Space=preload("res://three/space.gd")
const Round=preload("res://scripts/round.gd")
func _initialize(): run.call_deferred()
func b(house,id):
	var n=house.get_node(id)
	return n.global_transform*n.mesh.get_aabb()
func run():
	var house=load("res://three/Apartment.tscn").instantiate()
	root.add_child(house)
	var map=Space.new();map.setup(house)
	var r=Round.new()
	var pts=[["kitchen",Vector2(-7,-2)],["lounge",Vector2(0,0)],["study",Vector2(6,0)],["hall",Vector2(1.05,8)],["kids",Vector2(-5,8)],["dining",Vector2(-5,13)],["store",Vector2(5,7)],["laundry",Vector2(5,11)],["guest",Vector2(5,15)],["corridor",Vector2(-2,19)]]
	for e in pts: print("ZONE %s world=(%.2f,%.2f) -> %s"%[e[0],e[1].x,e[1].y,r.zone(Space.units(e[1]))])
	for role in [-1,0]:
		var grid=map.grids[role]
		var src=map.cell(Vector2(0,20.5),grid)
		var out=map.cell(Vector2(0,21.70),grid)
		var path=grid.get_id_path(src,out)
		var stop=map.slide(Vector2(0,21.2),Vector2(0,1),role)
		print("OUTSIDE role=%d src=%s outside=%s path=%d points stop_z=%.3f"%[role,src,out,path.size(),stop.y])
	var meas=JSON.parse_string(FileAccess.get_file_as_string("res://three/reference_measures.json")).measurements
	print("REF child=%.4f adult=%.4f child_eye=%.3f adult_eye=%.3f low_eye=%.3f desk=%s chair=%s door=%s"%[meas.child.model_top_y,meas.adult.model_top_y,meas.child.camera_y,meas.adult.camera_y,meas.child.crawl_camera_y,str(meas.class_layout.desk_xyz_median),str(meas.chair.seat_xyz),str(meas.door.collider_xyz) if meas.has("door") else "see check_scale"])
	for id in ["TelevisionShell","Fridge","SofaArm-1","SofaArm1","Cushion1","SofaBack","DeskTop","ChairSeat0","ChairBack0","BookCover0","BunkBase","DiningTop","FrontLintel","HallLintel","WingCeiling"]:
		var x=b(house,id)
		print("PROP %s size %.3f x %.3f x %.3f; top %.3f"%[id,x.size.x,x.size.y,x.size.z,x.end.y])
	quit()