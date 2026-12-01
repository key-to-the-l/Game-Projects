extends SceneTree
# Black-box local player driver. Only sends public input events and reads rendered pixels.
# The virtual cursor lives in this process; never capture or move the desktop's pointer.
var folder=""
var sim=0
var serial=0
var next_film=0
var movie=false
func _initialize():run.call_deferred()
func image_file(path:String,small=false):
	RenderingServer.force_draw(false)
	var im=root.get_texture().get_image()
	if small:im.resize(640,360,Image.INTERPOLATE_BILINEAR)
	im.save_jpg(path,.77 if small else .94)
func issue(e):
	var ev
	match str(e[0]):
		"click":
			for pressed in [true,false]:
				ev=InputEventMouseButton.new();ev.position=Vector2(e[1],e[2]);ev.global_position=ev.position
				ev.button_index=MOUSE_BUTTON_LEFT;ev.pressed=pressed;root.push_input(ev,true)
		"look":
			ev=InputEventMouseMotion.new();ev.position=Vector2(640,360);ev.relative=Vector2(e[1],e[2]);ev.screen_relative=ev.relative;root.push_input(ev,true)
		"down","up","tap":
			var code=OS.find_keycode_from_string(str(e[1]))
			for pressed in ([true,false] if e[0]=="tap" else [e[0]=="down"]):
				ev=InputEventKey.new();ev.keycode=code;ev.physical_keycode=code;ev.pressed=pressed
				Input.parse_input_event(ev);Input.flush_buffered_events()
func run():
	var arg=OS.get_cmdline_user_args()
	if arg.size()!=1:return
	folder=ProjectSettings.globalize_path("res://.testlogs/qa-user/"+arg[0])
	DirAccess.make_dir_recursive_absolute(folder+"/film")
	root.mode=Window.MODE_WINDOWED
	for j in 3:await process_frame
	root.size=Vector2i(1280,720)
	var game=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	var input_node=game.get_node("PlayerSession")
	var virtual_script=GDScript.new()
	var original=FileAccess.get_file_as_string("res://three/play.gd")
	var ported=original.replace("var manual_test=false","var cursor_mode=Input.MOUSE_MODE_VISIBLE\nvar manual_test=false").replace("Input.mouse_mode","cursor_mode").replace("get_local_mouse_position()","ev.position")
	virtual_script.source_code=ported
	if virtual_script.reload()!=OK:quit(2);return
	input_node.set_script(virtual_script)
	root.add_child(game)
	await process_frame;await process_frame
	paused=true;RenderingServer.render_loop_enabled=false
	image_file(folder+"/latest.jpg")
	FileAccess.open(folder+"/ready",FileAccess.WRITE).store_string("menu")
	var idle=Time.get_ticks_msec()
	while true:
		await process_frame
		OS.delay_msec(12)
		var wire=folder+"/queue%d"%serial
		if not FileAccess.file_exists(wire+".flag"):
			if Time.get_ticks_msec()-idle>1800000:quit();return
			continue
		var payload=FileAccess.open(wire+".json",FileAccess.READ)
		if payload==null:continue
		var raw=payload.get_as_text();payload.close()
		if raw.is_empty():continue
		var msg=JSON.parse_string(raw)
		if msg==null:continue
		if msg.get("quit",false):quit();return
		movie=msg.get("film",true);var events=msg.get("events",[]);var pos=0
		paused=false;Engine.max_fps=120
		for i in int(msg.get("frames",8)):
			while pos<events.size() and int(events[pos][0])==i:
				issue(events[pos].slice(1));pos+=1
			await physics_frame
			sim+=1
			if sim>=next_film:
				if movie:image_file(folder+"/film/%07d.jpg"%sim,true)
				else:RenderingServer.force_draw(false)
				next_film=sim+45
		await process_frame
		image_file(folder+"/latest.jpg")
		serial+=1
		var named=str(msg.get("label",""))
		if named!="":DirAccess.copy_absolute(folder+"/latest.jpg",folder+"/%03d-%s.jpg"%[serial,named])
		paused=true;Engine.max_fps=30
		var f=FileAccess.open(folder+"/done",FileAccess.WRITE);f.store_string(str(msg.id));f.close()
		idle=Time.get_ticks_msec()

