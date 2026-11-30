extends SceneTree
# Fixed in-engine cameras for comparable before/after frames, plus live first person.
func _initialize(): run.call_deferred()
func run():
	var dest=OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(dest)
	var h=load("res://Summer3D.tscn").instantiate()
	root.add_child(h)
	var g=h.get_node("PlayerSession")
	g.manual_test=true
	g.play_solo(2)
	g.hide()
	var r=g.round_data
	r.parent_bot=false
	r.humans=[true,true,true]
	for i in 3:
		r.kids[i].act="desk";r.kids[i].dest="desk";r.kids[i].pos=r.seat("desk",i)
	var cam=Camera3D.new()
	h.add_child(cam);cam.fov=68;cam.near=.035;cam.make_current()
	var rooms=[
		["living",Vector3(2.85,1.32,3.95),Vector3(-.55,.9,-1.5)],
		["crt",Vector3(-.15,1.17,-.70),Vector3(-1.02,.93,-2.01)],
		["study",Vector3(4.64,1.35,.36),Vector3(6.35,.83,-1.04)],
		["faces",Vector3(5.87,1.17,-2.05),Vector3(6.25,.98,-.68)],
		["kitchen",Vector3(-3.99,1.32,.58),Vector3(-6.72,.96,-2.65)],
		["bedroom",Vector3(4.66,1.32,1.64),Vector3(5.92,.62,4.77)],
		["bath",Vector3(7.45,1.32,1.90),Vector3(8.37,1.12,4.75)],
		["hall",Vector3(1.05,1.32,6.3),Vector3(.85,1.10,16.5)],
		["kids",Vector3(-2.03,1.22,9.85),Vector3(-8.75,.94,7.15)],
		["dining",Vector3(-2.83,1.32,15.74),Vector3(-6.32,.95,13.14)],
		["store",Vector3(3.95,1.32,8.31),Vector3(8.12,.91,7.43)],
		["laundry",Vector3(3.85,1.32,12.23),Vector3(8.29,.94,11.15)],
		["guest",Vector3(4.13,1.22,14.13),Vector3(7.52,.83,16.18)],
		["corridor",Vector3(1.27,1.32,17.92),Vector3(-5.03,1.29,21.34)],
		["balcony",Vector3(-5.24,1.13,1.91),Vector3(-8.16,.63,4.89)]]
	for shot in rooms:
		cam.position=shot[1];cam.look_at(shot[2])
		for j in 4: await process_frame
		await RenderingServer.frame_post_draw
		if root.get_texture().get_image().save_png(dest+"/"+shot[0]+".png")!=OK: quit(1);return
	g.role=-1;g.az=0;g.tilt=-.62;g.show();g.cam.make_current()
	for j in 12: await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(dest+"/play-parent.png")
	g.role=0;g.az=0;g.tilt=-.46
	for j in 12: await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(dest+"/play-child.png")
	print("PASS: 15 location/detail frames + 2 first person frames.")
	g.foley_bus.reset();h.queue_free();await process_frame;quit()
