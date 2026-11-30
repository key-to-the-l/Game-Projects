extends SceneTree
# Read the furnished default scene, including its imported meshes and real traversal code.
const P=preload("res://three/space.gd")
var fails=0
var paths=0
func verify(ok,msg):
	if not ok:
		fails+=1
		printerr("FAIL: ",msg)
func travel(l,role,from,dest,label):
	l.routes.erase(role)
	var p=from
	var stuck=0
	for i in 650:
		if p.distance_to(dest)<.04:break
		var n=P.flat(P.units(l.walk(role,p,dest,.081)))
		stuck=stuck+1 if p.distance_squared_to(n)<.000001 else 0
		p=n
		if stuck>12:break
	verify(not l.blocked(dest,role) and p.distance_to(dest)<.04,"%s role %d stopped at %s; target %s"%[label,role,p,dest])
	paths+=1
func _initialize():run.call_deferred()
func run():
	var h=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	root.add_child(h)
	var a=h.get_node("Apartment");var g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(0)
	var l=g.layout;var r=g.round_data
	verify(l.home00 and a.scene_file_path=="res://three/Home2000.tscn","default home")
	var roofs=0;var floors=[]
	for n in a.get_children():
		if str(n.name).begins_with("Roof"):
			verify(absf(n.position.y-n.mesh.size.y*.5-2.80)<.001,"ceiling "+str(n.name));roofs+=1
		if str(n.name).begins_with("Base") and n is MeshInstance3D:
			floors.append(n)
	verify(roofs==14 and floors.size()==14,"room floors, landing and ceilings")
	var total=0.
	for f in floors:
		if f.name!=&"BaseLanding":
			total+=f.mesh.size.x*f.mesh.size.z
		for other in floors:
			if other==f:continue
			var w=(other.mesh.size+f.mesh.size)*.5-(f.position-other.position).abs()
			verify(w.x<.0001 or w.z<.0001,"overlapping floors: %s, %s"%[f.name,other.name])
	var outline_area=16.45*21.00-4.49*3.85-2.72*7.95
	verify(absf(total-outline_area)<.002,"continuous L-shaped footprint: %.3f"%total)
	verify(absf(a.get_node("EastEnd").position.x-a.get_node("West0").position.x-16.45)<.001 and absf(a.get_node("BalconyWindowHeader0").position.z-a.get_node("NorthHeader0").position.z-21.00)<.001,"exterior centreline span")
	var rooms={"厨房":l.marks.KitchenPatrol,"餐厅":Vector2(4.24,2.98),"卫生间":r.rest_spot("bath"),"姐姐房":l.bunks[0].step,"大宝房":l.bunks[1].step,"父母房":r.rest_spot("sleep"),"小宝房":l.bunks[2].step,"客厅":l.marks.LoungePatrol,"阳台":l.marks.Penalty,"东过道":Vector2(13.29,5.82),"灶台":r.rest_spot("cook"),"冰箱":P.flat(r.seat("ice",0))}
	for i in 3:
		rooms["课桌"+str(i)]=P.flat(r.seat("desk",i))
		rooms["电视"+str(i)]=P.flat(r.seat("tv",i))
		if i<2:rooms["手柄"+str(i)]=P.flat(r.seat("game",i))
	var rear=l.tv_heat-l.tv_forward*.64
	rooms["电视散热口"]=Vector2(rear.x,rear.z)
	for role in [-1,0]:
		for k in rooms:
			travel(l,role,l.marks.OutsideEntry,rooms[k],k)
			travel(l,role,rooms[k],l.marks.InsideEntry,k+" 返回玄关")
		travel(l,role,l.marks.LoungePatrol,l.marks.KitchenPatrol,"客厅巡逻至厨房")
	for i in 3:
		travel(l,i,P.flat(r.seat("tv",i)),P.flat(r.seat("balcony",i)),"离开电视去罚站")
	# Four corners of each wall print are supported, not just its central pivot.
	var frames={"July":Vector3.LEFT,"Family":Vector3.RIGHT,"SchoolPhoto":Vector3.RIGHT,"ParentsPhoto":Vector3.RIGHT,"Merit":Vector3.LEFT,"Pinyin":Vector3.LEFT,"HallClock":Vector3.LEFT,"DoorBlessing":Vector3.BACK}
	for id in frames:
		var picture=a.find_child(id,true,false) as MeshInstance3D
		verify(picture!=null,id+" imported")
		if picture==null:continue
		var bounds=picture.global_transform*picture.get_aabb()
		var norm=frames[id];var center=bounds.get_center()
		var across=Vector3.UP.cross(norm)*(bounds.size.x+bounds.size.z)*.49
		for s in [-1,1]:
			for t in [-1,1]:
				var corner=center+s*across+t*Vector3.UP*bounds.size.y*.49
				verify(not l.clear_ray(corner+norm*.004,corner-norm*.052),"unsupported print "+id)
	for id in ["Mattress","GrannyBedBase","BlueBedBase","BrotherBedBase","SummerFan","Treadle","CassetteRadio","Toilet00","Landline","LaundryPole","TVGuide","FloorKitchen"]:
		if id=="FloorKitchen":verify(a.has_node("BaseKitchen"),"kitchen floor")
		else:verify(a.find_child(id,true,false)!=null,id+" installed")
	var bed=a.get_node("Solid_BrotherBedBase");var cabinet=a.get_node("Solid_SouthWardrobe")
	verify(bed.position.z-bed.get_child(0).shape.size.z*.5>cabinet.position.z+cabinet.get_child(0).shape.size.z*.5+.05,"bed clears wardrobe")
	verify(l.clear_ray(Vector3(1.71,1.2,1.43),Vector3(1.71,1.2,2.01)) and not l.clear_ray(Vector3(0.34,1.2,1.43),Vector3(0.34,1.2,2.01)),"kitchen doorway open; wall opaque")
	var bal=l.room_bounds.Balcony.position.y
	verify(l.clear_ray(Vector3(4.01,1.2,bal-.24),Vector3(4.01,1.2,bal+.32)) and not l.clear_ray(Vector3(5.87,1.2,bal-.24),Vector3(5.87,1.2,bal+.32)),"balcony doorway open; window physically closed")
	r.p=P.units(Vector2(5.56,bal-.50));r.kids[0].pos=P.units(Vector2(5.56,bal+.50))
	verify(r.visible_child(0) and not r.close_to(0),"can see child through balcony glass but cannot catch through it")
	r.p=P.units(Vector2(8.41,-1.48))
	verify(not r.near_rest("bath"),"cannot start a shower through a bedroom wall")
	r.parent_bot=false;r.p=P.units(rooms["电视散热口"])
	var d=(l.tv_heat-r.eye(-1)).normalized()
	r.input_motion(-1,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	verify(r.usable(-1,"tv"),"reach rear grille from walkable floor")
	r.p=r.seat("tv",0)
	d=(l.tv_heat-r.eye(-1)).normalized();r.input_motion(-1,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	verify(not r.usable(-1,"tv"),"cannot touch rear grille through screen")
	if not fails:print("PASS: 16.45 x 21.00 m; 2.80 m ceiling; ",snappedf(total,.001)," m2 footprint; ",paths," traversals; 8 supported wall prints; four beds; TV heat and door sightlines")
	g.foley_bus.reset();h.queue_free();await process_frame;quit(1 if fails else 0)
