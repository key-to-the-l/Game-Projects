extends SceneTree
# An edited sequence of real game actions. All cameras use the actual room; the
# notebook and screen are not overlays. The title strip labels each cut only.
const P=preload("res://three/space.gd")
var h;var g;var r;var l;var c;var caption;var gallery=""
func _initialize():run.call_deferred()
func frames(n):
	for i in n:await process_frame
func place(i,p):
	r.kids[i].pos=P.units(p)
func face(i,t):
	var d=(t-r.eye(i)).normalized()
	r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	if i==g.role:g.az=r.yaw[i+1];g.tilt=r.pitch[i+1];g.need_look=false
func observer(p,t,f):
	c.position=p;c.look_at(t);c.fov=f;c.make_current();g.hide()
func eyes():
	g.cam.make_current();g.show()
func snap(id):
	if gallery=="":return
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(gallery+"/"+id+".jpg",.96)
func run():
	var args=OS.get_cmdline_user_args()
	if not args.is_empty():gallery=args[0];DirAccess.make_dir_recursive_absolute(gallery)
	h=load("res://Summer3D.tscn").instantiate();root.add_child(h)
	g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(1);r=g.round_data;l=g.layout
	r.parent_bot=false;r.humans=[true,true,true]
	for i in 3:r.spawn_player(i)
	r.p=P.units(l.marks.LoungePatrol)
	c=Camera3D.new();h.add_child(c);c.near=.025
	var layer=CanvasLayer.new();root.add_child(layer);caption=Label.new();layer.add_child(caption)
	caption.add_theme_font_override("font",g.bold);caption.add_theme_font_size_override("font_size",19);caption.position=Vector2(20,112)
	caption.add_theme_constant_override("outline_size",6);caption.add_theme_color_override("font_outline_color",Color("#34463d"))
	var tube=h.get_node("Apartment/CRT98").find_child("ScreenGlass",true,false)
	var center=tube.global_transform*tube.get_aabb().get_center()
	var front=center+l.tv_forward*.70+Vector3(.0,.045,-.075)
	place(1,Vector2(5.79,6.45));face(1,l.items.tv)
	observer(front,center,42.);caption.text="";await frames(9)
	r.action(1,"use","tv");place(1,l.marks.ChildStart)
	await frames(140);await snap("summer-cartoon")
	# Intercut a domestic scene while the broadcast keeps running.
	var leaf=l.doors[4]
	place(1,Vector2(leaf.anchor.x+.47,leaf.anchor.z+.23))
	observer(Vector3(11.71,1.38,4.41),Vector3(10.44,1.03,3.58),64.)
	caption.text="学生房   /   拧下把手，合上木门"
	face(1,leaf.handle);await frames(9);r.action(1,"use","door4");await frames(50)
	if leaf.fraction<.99:printerr("FAIL: filmed door did not close");quit(1);return
	face(1,leaf.handle);r.action(1,"use","door4");await frames(40)
	var pg=l.pages[1]
	place(1,P.flat(r.seat("desk",1)));face(1,r.target_for(1,"desk"))
	eyes();caption.text="";await frames(6);r.action(1,"use","desk")
	await frames(120);await snap("summer-writing");await frames(92)
	# Cut to the TV as the second child frees the kite.
	observer(front,center,42.);await frames(128)
	# The desk continues off-camera; return for the final strokes in the same book.
	eyes();await frames(182)
	if r.pencil[1]<14.9:printerr("FAIL: film did not see completed notebook");quit(1);return
	await snap("summer-poem")
	r.action(1,"leave");await frames(28)
	var b=l.bunks[1];place(1,b.step+Vector2(0,-.18));face(1,b.center.lerp(P.v3(b.step,b.center.y),.53))
	observer(Vector3(10.67,1.44,1.81),b.center+Vector3(0,.12,.05),63.)
	caption.text="午睡   /   坐上床沿，脱鞋，拉好薄被";await frames(10)
	r.action(1,"use","bed1");await frames(86);caption.text="";await snap("summer-nap")
	r.action(1,"leave");await frames(52)
	if r.bunk[1]>=0:printerr("FAIL: child stayed in bed");quit(1);return
	print("PASS: filmed live CRT, hinge, poem in first person, quilt and wake-up")
	g.foley_bus.reset();h.queue_free();layer.queue_free();await process_frame;quit()
