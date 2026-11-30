extends SceneTree
# Fixed lenses and coordinates shared by both versions; real game lights and meshes.
const SHOTS = [
	["01-hall",Vector3(1.02,1.40,13.55),Vector3(-1.15,1.43,12.02)],
	["02-bath-door",Vector3(7.74,1.43,-.34),Vector3(7.70,1.23,2.37)],
	["03-hob-low",Vector3(-5.17,1.13,-2.01),Vector3(-6.14,1.12,-3.12)],
	["04-hob-rear",Vector3(-7.51,1.36,-3.98),Vector3(-6.23,1.20,-3.11)],
	["05-basin",Vector3(7.37,1.49,2.97),Vector3(8.69,1.12,1.87)],
	["06-shower",Vector3(7.70,1.37,2.41),Vector3(8.23,1.36,4.91)],
	["07-photos",Vector3(-.36,1.55,12.38),Vector3(-1.10,1.56,11.29)],
	["08-ceiling",Vector3(2.40,1.93,7.23),Vector3(.84,2.62,5.54)],
	["09-store",Vector3(6.12,1.30,8.17),Vector3(8.43,1.05,7.38)],
	["10-laundry",Vector3(5.96,1.31,12.72),Vector3(8.15,1.79,11.39)],
	["11-dining",Vector3(-4.37,1.54,15.39),Vector3(-5.46,2.20,17.03)],
	["12-landing",Vector3(-3.52,1.58,19.07),Vector3(-4.34,1.67,21.43)],
	["13-guest",Vector3(6.14,1.43,14.63),Vector3(7.56,1.21,17.09)],
	["14-kids",Vector3(-6.31,1.39,7.99),Vector3(-8.38,1.36,5.63)],
	["15-bedroom",Vector3(4.95,1.49,2.81),Vector3(5.97,1.24,5.43)],
	["16-study",Vector3(6.37,1.36,-1.98),Vector3(7.39,1.20,-4.45)],
	["17-living",Vector3(.69,1.42,-2.63),Vector3(-.78,1.90,-5.43)],
	["18-balcony",Vector3(-5.18,1.34,2.10),Vector3(-7.79,.78,4.94)],
	["19-utility",Vector3(6.81,1.31,11.28),Vector3(8.27,.91,11.78)]
]
func _initialize(): run.call_deferred()
func run():
	var dest=OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(dest)
	var h=load("res://Summer3D.tscn").instantiate()
	root.add_child(h)
	var g=h.get_node("PlayerSession")
	g.manual_test=true;g.play_solo(2);g.hide();g.actors.hide()
	var cam=Camera3D.new()
	h.add_child(cam);cam.near=.025;cam.fov=64;cam.make_current()
	for s in SHOTS:
		cam.position=s[1];cam.look_at(s[2])
		for i in 4: await process_frame
		await RenderingServer.frame_post_draw
		if root.get_texture().get_image().save_png(dest+"/"+s[0]+".png")!=OK:
			printerr("FAIL: could not save ",s[0]);quit(1);return
	print("PASS: ",SHOTS.size()," fixed inspection views")
	g.foley_bus.reset();h.queue_free();await process_frame;quit()
