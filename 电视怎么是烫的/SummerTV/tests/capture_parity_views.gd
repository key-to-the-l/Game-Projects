extends SceneTree
# Fixed world cameras; no player HUD or time-dependent simulated characters.
func _initialize():run.call_deferred()
func run():
	var folder=OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(folder)
	root.mode=Window.MODE_WINDOWED
	for j in 3:await process_frame
	root.size=Vector2i(1280,720)
	var h=load("res://Summer3D.tscn").instantiate();root.add_child(h)
	var g=h.get_node("PlayerSession");g.manual_test=true;g.set_process(false);g.set_physics_process(false);g.hide()
	var cam=Camera3D.new();h.add_child(cam);cam.fov=70.;cam.near=.035;cam.make_current()
	var b=g.layout.bunks
	var cameras=[
		["hall",Vector3(8.0,1.4,4.3),Vector3(12.6,.97,2.95)],
		["glass",Vector3(5.9,1.45,13.5),Vector3(5.9,1.,8.)],
		["sofa",Vector3(4.09,1.12,7.42),g.layout.tv_center],
		["stove",Vector3(.51,1.72,-2.9),g.layout.pot],
		["bed0",b[0].pillow+Vector3.UP*.28,g.layout.pages[0]],["bed2",b[2].pillow+Vector3.UP*.28,g.layout.pages[2]]]
	for v in cameras:
		cam.position=v[1];cam.look_at(v[2])
		for state in [false,true]:
			root.use_occlusion_culling=state
			for i in 7:await process_frame
			await RenderingServer.frame_post_draw
			var im=root.get_texture().get_image()
			if im.save_png(folder+"/"+v[0]+("-on" if state else "-off")+".png")!=OK:quit(1);return
	print("PASS: six fixed cameras with and without wall culling")
	g.foley_bus.reset();h.queue_free();await process_frame;quit()
