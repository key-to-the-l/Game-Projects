extends SceneTree
# Simultaneous standing capacity after furnishing. All coordinates are measured from
# the live room, not repeated from the authoring plan. One player ≠ one square metre.
const S=preload("res://three/space.gd")
const RADIUS=S.PARENT_RADIUS
const SPACING=2.*RADIUS+.025
const ROOMS={"Kitchen":["Kitchen"],"Dining":["Dining"],"Entry":["Entry"],"Hall":["Middle","EastPass","EndPass"],"Bath":["Bath"],"Sister":["Granny"],"Elder":["School"],"Parents":["Parents"],"Lounge":["Lounge"],"Balcony":["Balcony"],"Youngest":["SouthBed"],"Landing":["Landing"]}
var layout;var house;var failures=[]
var reserve=[]
var reachable={}
func _initialize():run.call_deferred()
func v2(v):return Vector2(v.x,v.z)
func ok(cond,msg):
	if not cond:failures.append(msg)
func available(p):
	if layout.blocked(p,-1) or layout.fridge_swing(p,RADIUS):return false
	var grid=layout.grids[-1];var id=layout.cell(p,grid)
	if not reachable.has(id) or layout.slide(grid.get_point_position(id),p-grid.get_point_position(id),-1).distance_to(p)>.003:return false
	for leaf in layout.doors:
		for j in 17:
			# Includes half the leaf thickness and the gap between angular samples.
			if leaf.near_leaf(p,RADIUS+.065,j/16.):return false
	for obstacle in reserve:
		var rect:Rect2=obstacle
		if p.distance_to(p.clamp(rect.position,rect.end))<RADIUS:return false
	return true
func measure(parts):
	var result=[];var biggest=[];var rect=layout.room_bounds[parts[0]]
	var interiors=[]
	for key in parts:
		var slab:Rect2=layout.room_bounds[key]
		rect=rect.merge(slab)
		# A narrow connector is walkable, but cannot by itself contain a whole person.
		if minf(slab.size.x,slab.size.y)>2.*RADIUS:interiors.append(slab.grow(-RADIUS))
	# A staggered row is also a real packing of circles at the same minimum
	# Euclidean separation. Verify the selected coordinates again below.
	for staggered in [false,true]:
		for ox in [0.,.16,.32,.48,.64,.80]:
			for oz in ([0.,.06,.09,.12,.16,.20,.24,.32,.48] if parts.has("Balcony") else [0.,.16,.32,.48]):
				var candidates=[];var x=rect.position.x+RADIUS+ox;var row=0
				while x<=rect.end.x-RADIUS:
					var z=rect.position.y+RADIUS+fmod(oz+(SPACING*.5*(row%2) if staggered else 0.),SPACING)
					while z<=rect.end.y-RADIUS:
						var p=Vector2(x,z);var inside=false
						for interior in interiors:
							if interior.has_point(p):inside=true;break
						if inside and available(p):candidates.append(p)
						z+=SPACING
					x+=SPACING*(sqrt(.75) if staggered else 1.);row+=1
				if candidates.size()>biggest.size():biggest=candidates
	# Prefer points spread over the room rather than filling the first few rows.
	var pool=biggest.duplicate()
	while not pool.is_empty() and result.size()<10:
		var best=0;var score=-INF
		for j in pool.size():
			var dist=INF
			for other in result:dist=minf(dist,pool[j].distance_squared_to(other))
			if dist>score:best=j;score=dist
		result.append(pool.pop_at(best))
	return result
func run():
	var scene=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	root.add_child(scene);house=scene.get_node("Apartment")
	var g=scene.get_node("PlayerSession");g.manual_test=true;g.play_solo(0)
	layout=g.layout
	# Low shower tray, full plant crowns and the hanging curtain are not standing room.
	for key in ["ShowerTray","Shower00","SpiderPlant","DiningPothos","Mint","Balsam","Marigold"]:
		var obj=house.find_child(key,true,false) as MeshInstance3D
		if obj:
			var box: AABB=obj.global_transform*obj.get_aabb()
			if key=="Shower00": # Curtain occupies the east end of the rod, not its full span overhead.
				reserve.append(Rect2(box.end.x-.37,box.end.z-.07,.37,.07))
			else:reserve.append(Rect2(v2(box.position),v2(box.size)))
	var grid=layout.grids[-1]
	var entry=layout.cell(layout.marks.OutsideEntry,grid)
	# Flood from the entrance with the same corner rules as the walking grid.
	var frontier=[entry];reachable[entry]=true
	while not frontier.is_empty():
		var id=frontier.pop_back()
		for delta in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var q=id+delta
			if grid.region.has_point(q) and not reachable.has(q) and not grid.is_point_solid(q):reachable[q]=true;frontier.append(q)
	var report={"diameter":2.*RADIUS,"separation":SPACING,"rooms":{}}
	for id in ROOMS:
		var result=measure(ROOMS[id]);var room={"points":[],"rects":[],"area":0.}
		for p in result:
			for other in result:
				if p!=other:ok(p.distance_to(other)>=SPACING-.00001,id+" standing circles overlap")
			var cell=layout.cell(p,grid);var route=grid.get_id_path(entry,cell)
			ok(route.size()>0 and layout.slide(grid.get_point_position(cell),p-grid.get_point_position(cell),-1).distance_to(p)<.008,id+" disconnected standing point "+str(p))
			var feet=layout.marks.OutsideEntry;layout.routes.erase(-1)
			for step in 750:
				var next=layout.walk(-1,feet,p,.095)
				if next.distance_to(feet)<.00001 or next.distance_to(p)<.01:feet=next;break
				feet=next
			ok(feet.distance_to(p)<.01,id+" cannot walk to "+str(p)+"; stopped "+str(feet))
			room.points.append([p.x,p.y])
		for key in ROOMS[id]:
			var rect=layout.room_bounds[key];room.rects.append([rect.position.x,rect.position.y,rect.size.x,rect.size.y]);room.area+=rect.get_area()
		ok(result.size()==10,"%s: %d accessible positions"%[id,result.size()])
		print(id,": ",result.size()," standing positions; ",snappedf(room.area,.01)," m2")
		report.rooms[id]=room
	var prior=-1
	var r=g.round_data;r.parent_bot=false;r.humans=[true,true,true]
	for j in 3:
		var key=["Granny","School","SouthBed"][j];var rect=layout.room_bounds[key]
		var switch_at:Vector3=layout.computers[j]
		var top=house.get_node("Solid_StudyTop"+str(j));var shape=top.get_child(0).shape
		ok(rect.has_point(v2(top.position)) and rect.has_point(v2(layout.pages[j])) and rect.has_point(v2(layout.chairs[j])) and rect.has_point(v2(switch_at)) and rect.has_point(v2(layout.bunks[j].center)),key+" is missing its own bedroom equipment")
		ok(absf((top.position.y+shape.size.y*.5)-.700)<.0001 and layout.pages[j].y>.70 and layout.pages[j].y<.74,key+" homework book is not on desk")
		r.spawn_player(j);r.kids[j].pos=S.units(v2(switch_at+layout.desks[j]*Vector3(.08,0,.72)))
		var d=(switch_at-r.eye(j)).normalized();r.input_motion(j,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
		ok(not layout.blocked(r.point(j),j) and r.item_for(j)=="pc"+str(j),"cannot stand and target computer "+key)
		prior=r.pc_mask;r.action(j,"use","pc"+str((j+1)%3));ok(r.pc_mask==prior,"remote switch accepted")
		r.action(j,"use","pc"+str(j));ok(r.pc_mask==(prior^(1<<j)),"local switch affected wrong computer")
		r.action(j,"use","pc"+str(j));ok(r.snapshot(-1).pc_mask==r.pc_mask,"switch debouncing or snapshot")
	for j in 3:ok(not layout.room_bounds.Parents.has_point(v2(layout.computers[j])),"computer in parents' room")
	# Deliver coordinates only when all checks pass.
	if failures.is_empty():
		DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://.testlogs"))
		var file=FileAccess.open("res://.testlogs/room-capacity.json",FileAccess.WRITE)
		file.store_string(JSON.stringify(report,"\t"));file.close()
		print("PASS: 12 spaces x 10 reachable standing positions of 0.91 m diameter; three complete independent study stations")
	else:
		for issue in failures:printerr("FAIL: ",issue)
	g.foley_bus.reset();scene.queue_free();await process_frame;quit(0 if failures.is_empty() else 1)
