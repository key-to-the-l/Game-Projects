extends SceneTree
func _initialize(): run.call_deferred()
var fails=0
func check(ok,msg):
	if not ok: fails+=1;printerr("FAIL: ",msg)
func run():
	var h=load("res://Summer3D.tscn").instantiate()
	root.add_child(h)
	var g=h.get_node("PlayerSession")
	g.manual_test=true;g.play_solo(2)
	var a=h.get_node("Apartment")
	var cat=JSON.parse_string(FileAccess.get_file_as_string("res://three/art/catalog.json"))
	var ids=cat.mesh_nodes.keys()
	var instances=cat.batch_triangles.keys().map(func(k):return "Dress_"+k)
	if a.has_node("Plan2000"):
		var current=JSON.parse_string(FileAccess.get_file_as_string("res://three/summer00/installed.json"))
		ids=current.anchors;instances=current.instances
	var nodes={}
	for n in a.find_children("*","",true,false): nodes[String(n.name)]=n
	for label in ids:
		check(nodes.has(label),"missing anchor: "+label)
	for batch in instances:
		var anchor=nodes.get(batch)
		check(anchor!=null,"missing GLB instance: "+batch)
		if anchor==null: continue
		var pieces=anchor.find_children("*","MeshInstance3D",true,false)
		if anchor is MeshInstance3D: pieces.append(anchor)
		check(not pieces.is_empty() and pieces.all(func(n):return n.mesh!=null and n.mesh.get_surface_count()>0),"empty room mesh: "+batch)
	var r=g.round_data
	r.parent_bot=false;r.humans=[true,true,true]
	for i in 3:
		r.kids[i].act="desk";r.kids[i].dest="desk";r.kids[i].pos=r.seat("desk",i)
	var cam=Camera3D.new();h.add_child(cam);cam.make_current()
	for j in 5: await process_frame
	for i in 3:
		var kid=g.actors.members[i]
		check(kid.body.is_visible_in_tree() and kid.head.is_visible_in_tree(),"observer sees whole child "+str(i))
	g.cam.make_current()
	for j in 4: await process_frame
	check(not g.actors.members[2].body.is_visible_in_tree() and g.actors.rigs[2].arms[1][2].is_visible_in_tree(),"local eyes show hands only")
	r.parent_name="爸爸"
	for j in 5: await process_frame
	check(g.actors.parent_style=="K4" and g.actors.parent_parts.all(func(p):return p[0].mesh==g.actors.model_meshes["K4"+p[1]] or String(p[1]).begins_with("Hand")),"dad outfit loaded on live rig")
	r.parent_name="妈妈"
	for j in 5: await process_frame
	check(g.actors.parent_style=="K3","mother outfit restored")
	if not fails: print("PASS: ",ids.size()," furniture anchors; ",instances.size()," mesh instances; three visible children, both parent appearances, FPS hands")
	g.foley_bus.reset();await preload("res://tests/audio_teardown.gd").finish(self, h);quit(1 if fails else 0)
