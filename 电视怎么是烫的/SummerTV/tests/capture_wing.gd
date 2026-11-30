extends SceneTree
# Stills of the south wing (hall, kids' room, dining, public corridor, overhead) and a PNG of the scale map.
func _initialize(): run.call_deferred()
func shot(cam:Camera3D,at:Vector3,look:Vector3,path:String)->int:
	cam.position=at
	cam.look_at(look,Vector3.UP if absf((look-at).normalized().y)<.99 else Vector3.FORWARD)
	await create_timer(.35).timeout
	await RenderingServer.frame_post_draw
	return root.get_texture().get_image().save_png(path)
func run():
	var prefix=OS.get_cmdline_user_args()[0]
	var svg=Image.new()
	var bad=svg.load_svg_from_string(FileAccess.get_file_as_string("res://docs/公寓尺度图.svg"),1.0)
	if not bad: bad+=svg.save_png(prefix+"-map.png")
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	house.get_node("PlayerSession").manual_test=true
	await create_timer(.8).timeout
	var cam=Camera3D.new()
	cam.fov=71
	root.add_child(cam)
	cam.make_current()
	bad+=await shot(cam,Vector3(1.05,1.32,6.2),Vector3(1.05,1.0,17.0),prefix+"-hall.png")
	bad+=await shot(cam,Vector3(-1.9,1.32,9.8),Vector3(-8.0,0.8,6.5),prefix+"-kids.png")
	bad+=await shot(cam,Vector3(-1.9,1.32,16.4),Vector3(-7.5,0.8,12.0),prefix+"-dining.png")
	bad+=await shot(cam,Vector3(7.8,1.32,19.3),Vector3(-8.0,1.0,19.3),prefix+"-corridor.png")
	cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	cam.size=24
	cam.far=60
	for n in ["Ceiling","WingCeiling"]:
		for c in root.find_children(n+"*","",true,false): if c is Node3D: c.visible=false
	bad+=await shot(cam,Vector3(-0.4,30,9.0),Vector3(-0.4,0,9.0),prefix+"-top.png")
	quit(1 if bad else 0)