extends SceneTree
const P=preload("res://three/space.gd")
var g;var r;var l;var problems=[];var shots=""
func _initialize():run.call_deferred()
func ck(v,msg):
	if not v:problems.append(msg);printerr("FAIL: ",msg)
func aim(i,pt):
	var d=r.eye(i).direction_to(pt)
	r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	if i==g.role:g.az=r.yaw[i+1];g.tilt=r.pitch[i+1];g.need_look=false
func move(i,pt):
	r.kids[i].pos=P.units(pt);aim(i,l.tv_center)
func tick(n):
	for j in n:
		r.step(1./60.);g.view=r.snapshot(g.role);g._process(1./60.)
func snap(key):
	if shots=="":return
	g.screen_tv.set_shader_parameter("program_time",8.2)
	await process_frame;await RenderingServer.frame_post_draw
	ck(root.get_texture().get_image().save_png(shots+"/"+key+".png")==OK,key+" photograph")
func run():
	var args=OS.get_cmdline_user_args()
	if args.size():shots=args[0];DirAccess.make_dir_recursive_absolute(shots)
	var main=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate();root.add_child(main)
	g=main.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);r=g.round_data;l=g.layout
	g.set_physics_process(false);g.set_process(false);r.parent_bot=false;r.humans=[true,true,true]
	for i in 3:r.spawn_player(i);ck(not l.blocked(r.point(i),i),"clear spawn "+str(i))
	r.kids[0].pos=P.units(l.sofa_step(1));aim(0,l.sofa_cushion(1)+Vector3.UP*.08);r.action(0,"use","sofa");tick(100)
	ck(r.slot[0]==1 and r.seat_phase[0]=="sat","sofa seated")
	var watcher=r.eye(0);var from=Vector2(watcher.x,watcher.z);var end=Vector2(l.tv_center.x,l.tv_center.z)
	var front=from.lerp(end,.73);var clear=Vector2(6.12,8.19);var side=Vector2(6.01,6.23)
	move(1,front);move(2,side);r.action(1,"use","tv");move(1,clear);aim(0,l.tv_center);tick(130)
	var partial=r.watch_secs[0];ck(r.power and partial>1. and r.watching(0),"clear screen accrues time")
	await snap("clear")
	move(1,front);tick(415)
	ck(not r.watching(0) and not r.playing(0) and not r.doing(0,"tv"),"cannot catch a blocked viewer watching")
	ck(r.tv_blocked[0] and r.snapshot(0).tv_blocked and not r.snapshot(-1).tv_blocked,"private blocked notice")
	ck(is_equal_approx(r.watch_secs[0],partial) and r.kids[0].score==0,"more than six blocked seconds earns nothing; partial time preserved")
	ck(r.watching(1) and r.watching(2) and r.kids[1].score>=5 and r.kids[2].score>=5,"front and side earn independently")
	await snap("blocked")
	r.input_motion(1,Vector2.ZERO,r.yaw[2],r.pitch[2],true);tick(30)
	ck(r.crouch[2] and not r.tv_blocked[0] and r.watch_secs[0]>partial,"seated viewer can see over a crouching child")
	await snap("crouched")
	r.input_motion(1,Vector2.ZERO,r.yaw[2],r.pitch[2],false);tick(10)
	ck(r.tv_blocked[0],"standing blocks again")
	move(1,clear);tick(220)
	ck(r.kids[0].score>=5 and r.watching(0) and not r.tv_blocked[0],"movement restores sight and completes the saved segment")
	await snap("clear-again")
	r.p=P.units(front);tick(30);ck(r.tv_blocked[0],"standing parent also blocks")
	r.p=P.units(l.marks.KitchenPatrol);tick(30);ck(not r.tv_blocked[0],"parent leaving clears picture")
	# Behind the viewer does not lie on the eye-to-glass segment.
	move(1,Vector2(from.x-.50,from.y));tick(15);ck(not r.tv_blocked[0],"behind viewer is not an obstruction")
	move(1,front);r.action(1,"use","tv");tick(15)
	ck(not r.power and not r.tv_blocked[0] and r.watch_secs[0]==0,"switch-off clears state")
	if shots!="":
		var glass=main.get_node("Apartment/CRT98").find_child("ScreenGlass",true,false)
		var box=glass.get_aabb();var region=Rect2(g.cam.unproject_position(l.tv_center),Vector2.ZERO)
		for x in [-.5,.5]:
			for y in [-.5,.5]:
				region=region.expand(g.cam.unproject_position(glass.to_global(box.get_center()+Vector3(x*box.size.x,y*box.size.y,0))))
		FileAccess.open(shots+"/region.json",FileAccess.WRITE).store_string(JSON.stringify([region.position.x,region.position.y,region.size.x,region.size.y]))
	if problems.is_empty():print("PASS: physical child/parent occlusion, back/front/side credit, pause and resume, crouch, behind viewer, capture and switch-off")
	g.foley_bus.reset();main.queue_free();await process_frame;quit(0 if problems.is_empty() else 1)
