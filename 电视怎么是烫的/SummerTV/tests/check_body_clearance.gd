extends SceneTree
var mesh_cache={}
var issues=[]
var floor_y=INF
func _initialize():run.call_deferred()
func check(cond,msg):
	if not cond:issues.append(msg);printerr("FAIL: ",msg)
func bounds(actor):
	var result=Vector3.ZERO # radius, top, half width (at yaw 0)
	var origin=actor.global_position
	for node in actor.find_children("*","MeshInstance3D",true,false):
		if not node.is_visible_in_tree() or not node.mesh:continue
		var mesh=node.mesh
		if not mesh_cache.has(mesh):
			var vertices=PackedVector3Array()
			for j in mesh.get_surface_count():vertices.append_array(mesh.surface_get_arrays(j)[Mesh.ARRAY_VERTEX])
			mesh_cache[mesh]=vertices
		var tr=node.global_transform;tr.origin-=origin
		var local_b=Vector3.ZERO
		for v in mesh_cache[mesh]:
			var p=tr*v
			floor_y=minf(floor_y,p.y)
			local_b=local_b.max(Vector3(Vector2(p.x,p.z).length(),p.y,absf(p.x)))
		result=result.max(local_b)
	return result
func run():
	var scene=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	root.add_child(scene)
	var g=scene.get_node("PlayerSession");g.manual_test=true;g.play_solo(0)
	g.actors.stove.cook={"w":0.,"hold":false,"item":""}
	for i in [0,1,2,3,4]:
		var j=mini(3,i);var m=g.actors.members[j]
		for low in [false,true]:
			var b=Vector3.ZERO;floor_y=INF
			for f in 32:
				var pos=Vector3(4.2,0,4.2-f*.102)
				g.actors.perform_actor(j,pos,.73*sin(f*.24),"walk",false,low,false,.025,f*PI/8./10.,1.,"",10.,-1,false,"爸爸" if i==4 else "妈妈")
				b=b.max(bounds(m.node))
			var role=-1 if i>=3 else i
			check(b.x<=g.layout.radius_for(role,low) and b.y<=g.layout.height_for(role,low),"body exceeds movement shape: "+str([i,low,b]))
			check(floor_y>=-.008,"feet below floor: "+str([i,low,floor_y]))
			print("MODEL floor=",floor_y," i=",i," low=",low," radius/top/half-width ",b)
	# Held items and their IK hands must also fit when walking through a frame.
	for held in ["remote","ice","spatula"]:
		var j=3 if held=="spatula" else 0;var role=-1 if j==3 else j
		var state={"hand":held,"bites":3,"bite_start":3,"posture":""} if j<3 else {}
		g.stove.cook={"w":0.,"hold":j==3,"item":held if j==3 else "","roll":0.}
		for low in [false,true]:
			var b=Vector3.ZERO
			for f in 22:
				g.actors.perform_actor(j,Vector3(2.,0,3.-f*.104),f*.13,"walk" if j==3 else "roam",false,low,false,.025,f*.043,2.,"",10.,-1,false,"爸爸",3,state)
				b=b.max(bounds(g.actors.members[j].node))
			print("CARRY ",held," low=",low," ",b)
			check(b.x<=g.layout.radius_for(role,low) and b.y<=g.layout.height_for(role,low),"walking envelope with "+held+" "+str(b))
	check_doors(g.layout,scene.get_node("Apartment"))
	if issues.is_empty():print("PASS: 5 visible character models, walking/turning/crouching, eight actual frames, both-way passage, shut and ajar panels, jambs and low lintels")
	g.foley_bus.reset();scene.queue_free();await process_frame;quit(0 if issues.is_empty() else 1)
func flat(v):return Vector2(v.x,v.z)
func world_box(node):return node.global_transform*node.get_aabb()
func check_doors(l,house):
	for leaf in l.doors:
		var prefix=str(leaf.body.name).trim_prefix("Solid_");var pair=prefix.split("Leaf")
		var casing=house.find_child(pair[0]+"Casing"+pair[1],true,false)
		var jamb0=house.find_child(pair[0]+"Jamb"+pair[1]+"-1",true,false)
		var jamb1=house.find_child(pair[0]+"Jamb"+pair[1]+"1",true,false)
		for mesh in [casing,jamb0,jamb1]:
			var body=house.get_node("Solid_"+str(mesh.name));var d=body.get_child(0).shape.size
			var bb=world_box(mesh)
			check(bb.size.distance_to(d)<.002 and bb.get_center().distance_to(body.position)<.002,"render/collision mismatch "+str([mesh.name,bb,body.position,d]))
		var a=world_box(jamb0);var b=world_box(jamb1);var ceiling=world_box(casing).position.y
		var across=flat(leaf.open_axis.rotated(Vector3.UP,leaf.angle)).normalized()
		var norm=Vector2(-across.y,across.x)
		var geometric=absf((flat(b.get_center())-flat(a.get_center())).dot(across))-(a.size.x if absf(across.x)>.5 else a.size.z)
		var mid=flat((a.get_center()+b.get_center())*.5)
		# Project every open panel and both grips onto the door width.
		var intrusion=0.
		for mesh in leaf.hinge.find_children("*","MeshInstance3D",true,false):
			var bb=world_box(mesh);var edge=(flat(bb.get_center())-mid).dot(across)+absf(across.x*bb.size.x+across.y*bb.size.z)*.5
			intrusion=maxf(intrusion,edge+geometric*.5)
		var net=geometric-intrusion
		print("DOOR ",leaf.label," height=",snappedf(ceiling,.001)," width(incl handle)=",snappedf(net,.001))
		check(ceiling>=l.height_for(-1,false)+.09 and net>2.*l.radius_for(-1)+.045,leaf.label+" clearance")
		leaf.set_fraction(1.)
		var free_end=flat(leaf.anchor+leaf.along*leaf.length)
		var latch_gap=geometric*.5-(free_end-mid).dot(across)
		check(latch_gap>=.001 and latch_gap<=.01,leaf.label+" latch edge intersects jamb or leaves a gap")
		leaf.set_fraction(0.)
		var middle=mid+across*intrusion*.5
		for role in [-1,0]:
			for sign_dir in [-1,1]:
				var v=norm*sign_dir;var start=middle-v*.57;var target=middle+v*.57
				check(not l.blocked(start,role) and l.slide(start,target-start,role).distance_to(target)<.002,leaf.label+" open blocked "+str([role,sign_dir,start]))
				check(not l.blocked(start,role,true) and l.slide(start,target-start,role,true).distance_to(target)<.002,leaf.label+" crouch blocked "+str([role,sign_dir]))
				for f in [.85,1.]:
					leaf.set_fraction(f)
					check((l.slide(start,target-start,role)-middle).dot(v)<0.,leaf.label+" passes closed/ajar")
				leaf.set_fraction(0.)
			for j in [a,b]:
				var at=flat(j.get_center());check(l.blocked(at,role),leaf.label+" jamb is hollow")
		# A real lower lintel must reject the taller body independently of the radius.
		var p=middle;var hh=1.65
		l.solids.append(AABB(Vector3(p.x-.035,hh,p.y-.035),Vector3(.07,.05,.07)))
		check(l.blocked(p,-1) and not l.blocked(p,-1,true) and not l.blocked(p,0),leaf.label+" wrong clearance at a low lintel")
		l.solids.pop_back()
