extends "res://tests/party_fixture.gd"
func _initialize():run.call_deferred()
func snap(id):
	g.queue_redraw()
	for i in 4:await process_frame
	await RenderingServer.frame_post_draw
	ck(root.get_texture().get_image().save_png(dir+"/"+id+".png")==OK,"screenshot")
func run():
	dir=OS.get_cmdline_user_args()[0]
	root.mode=Window.MODE_WINDOWED
	await process_frame
	root.position=Vector2i(5000,5000);root.size=Vector2i(1600,900)
	h=load("res://Summer3D.tscn").instantiate();root.add_child(h);g=h.get_node("PlayerSession");g.manual_test=true;l=g.layout
	g.choose(3);g.set_physics_process(false);g.set_process(false)
	g.clock=3.8;g._process(.05);await snap("title")
	g.click("guide");await snap("guide");g.click("guide")
	reset(false);r.ring_at=0.;g.role=0;at(0,r.STEPS.phone);aim(0,r.SWITCHES.phone);tick(7,true);await snap("telephone")
	g.floor_plan=true;await snap("map");g.floor_plan=false
	g.perform();tick(20,true);at(0,r.STEPS.tape);aim(0,r.SWITCHES.tape);tick(20,true);g.perform();tick(20,true);await snap("tape")
	at(0,r.STEPS.fan);aim(0,r.SWITCHES.fan);tick(12,true);g.perform();tick(35,true);await snap("fan")
	tv(0);at(0,Vector2(5.03,6.5));aim(0,l.tv_center);tick(90,true);await snap("watch")
	at(2,l.marks.InsideEntry);at(0,l.sofa_step(0));aim(0,l.sofa_cushion(0)+Vector3.UP*.08);r.action(0,"use","sofa");tick(90,true);aim(0,l.tv_center)
	at(1,l.sofa_step(1));aim(1,l.sofa_cushion(1)+Vector3.UP*.08);r.action(1,"use","sofa");tick(80,true);aim(1,l.tv_center);tick(10,true)
	await photo("sofa",Vector3(5.84,1.28,5.54),Vector3(3.9,.78,6.89))
	await photo("room",Vector3(4.45,1.32,5.45),Vector3(6.55,.88,7.5))
	g.foley_bus.reset();h.queue_free();await process_frame;await create_timer(.24).timeout;quit(int(bad!=0))
