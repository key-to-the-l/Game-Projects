extends SceneTree
# Snapshot the actual imported geometry in world space; hidden kit anchors have
# no triangles on screen. Keep the path so independent objects never merge by name.
func _initialize():run.call_deferred()
func run():
	var h=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	root.add_child(h);var g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(-1)
	var room=h.get_node("Apartment")
	for j in 3:g.desktops[j].show()
	g.stove.update(g.round_data.snapshot(-1),0.,0.)
	var fd=FileAccess.open("res://.testlogs/house-tri.bin",FileAccess.WRITE)
	var rows=[];var hidden=0
	for obj in room.find_children("*","MeshInstance3D",true,false):
		if obj.layers==0 or not obj.is_visible_in_tree() or not obj.mesh:hidden+=1;continue
		var t=obj.mesh.get_faces();var xform=obj.global_transform
		for j in t.size():t[j]=xform*t[j]
		if t.is_empty():continue
		rows.append([str(room.get_path_to(obj)),fd.get_position(),t.size()]);fd.store_buffer(t.to_byte_array())
	fd.close()
	fd=FileAccess.open("res://.testlogs/house-mesh.json",FileAccess.WRITE)
	fd.store_string(JSON.stringify({"meshes":rows,"hidden":hidden}));fd.close()
	print("exported ",rows.size()," visible mesh instances; ",hidden," inactive or authoring anchors")
	g.foley_bus.reset();h.queue_free();await process_frame;quit()
