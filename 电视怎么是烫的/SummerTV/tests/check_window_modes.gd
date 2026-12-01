extends SceneTree
# Requires a real desktop window manager. The driver only feeds events to this game.
var issues=[]
var g
func _initialize():run.call_deferred()
func check(ok,label):
	if not ok:issues.append(label);printerr("FAIL: ",label)
func settle():
	for i in 10:await process_frame
func key(code,alt=false):
	var ev=InputEventKey.new();ev.keycode=code;ev.physical_keycode=code;ev.alt_pressed=alt
	ev.pressed=true;root.push_input(ev,true)
	ev.pressed=false;root.push_input(ev,true)
func run():
	var scene=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	g=scene.get_node("PlayerSession");g.manual_test=true;root.add_child(scene)
	await settle()
	check(root.mode==Window.MODE_MAXIMIZED,"opens maximized: "+str(root.mode))
	check(not root.unresizable and not root.borderless,"window retains native frame, resizing and maximize")
	key(KEY_F11);await settle()
	check(root.mode==Window.MODE_FULLSCREEN,"F11 from maximized")
	key(KEY_F11);await settle()
	check(root.mode==Window.MODE_MAXIMIZED,"back to maximized")
	root.mode=Window.MODE_WINDOWED;await settle()
	for size in [Vector2i(900,690),Vector2i(1080,540)]:
		root.size=size;await settle()
		check(root.size==size,"resizable client area "+str(size))
		var visible=root.get_visible_rect().size
		check(visible.distance_to(Vector2(1280,720))<2.5,"logical HUD aspect preserved: "+str(visible))
	root.position=DisplayServer.screen_get_usable_rect(root.current_screen).position+Vector2i(64,60)
	await settle()
	var old=Rect2i(root.position,root.size)
	g.play_solo(0);await settle()
	var round_id=g.round_data
	key(KEY_ENTER,true);await settle()
	check(root.mode==Window.MODE_FULLSCREEN and g.page=="play","Alt+Enter during live round")
	key(KEY_ENTER,true);await settle()
	check(root.mode==Window.MODE_WINDOWED and root.size==old.size and root.position==old.position,"restore geometry "+str(old)+" -> "+str(Rect2i(root.position,root.size)))
	check(g.round_data==round_id and not g.confirm_leave,"round and pause state preserved")
	key(KEY_ESCAPE);await settle()
	check(g.confirm_leave and g.controls.any(func(item):return item[1]=="fullscreen"),"pause offers fullscreen")
	if issues.is_empty():print("PASS: native startup maximized, manual resize, HUD aspect, F11, Alt+Enter, restore maximized and custom window geometry, pause control")
	g.foley_bus.reset();scene.queue_free();await process_frame;quit(0 if issues.is_empty() else 1)
