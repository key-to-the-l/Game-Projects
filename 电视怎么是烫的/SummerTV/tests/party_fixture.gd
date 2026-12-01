extends SceneTree
const P=preload("res://three/space.gd")
var r;var l;var g;var h;var bad=0;var dir=""
func ck(value,msg):
	if not value:bad+=1;printerr("FAIL: ",msg)
func tick(n,visual=false):
	for f in n:
		r.step(1./60.);g.clock+=1./60.
		if visual:g.view=r.snapshot(g.role);g._process(1./60.)
func aim(i,t):
	var d=r.eye(i).direction_to(t);r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	if i==g.role:g.az=r.yaw[i+1];g.tilt=r.pitch[i+1];g.need_look=false
func at(i,v):
	if i<0:r.p=P.units(v)
	else:r.kids[i].pos=P.units(v)
func reset(relay):
	g.relay_selected=relay;g.play_solo(0);r=g.round_data;r.parent_bot=false;r.humans=[true,true,true]
	for i in 3:r.spawn_player(i)
	at(2,l.marks.StudyPatrol);at(1,l.marks.KitchenPatrol)
func near_pair():
	at(0,Vector2(5.12,4.39));at(1,Vector2(5.12,4.39-.64));at(2,l.marks.StudyPatrol);aim(0,r.eye(1));aim(1,r.eye(0))
func desk(i,j,game):
	var p=l.screen_at(j) if game else l.pages[j]+l.desks[j]*Vector3(0,.02,.10)
	at(i,r.xz(l.chairs[j]+l.desks[j]*Vector3(.56,0,.56)));aim(i,p)
	var id="arcade"+str(j) if game else "desk";ck(r.item_for(i)==id,"aim "+id);r.action(i,"use",id);tick(75);aim(i,p)
func tv(i):
	at(i,Vector2(6.30,7.40));aim(i,l.tv_center)
	if not r.power:r.action(i,"use","tv")
	at(i,Vector2(6.01,6.23));aim(i,l.tv_center)
func race(i):
	r.action(i,"pulse")
	for f in 35:r.input_motion(i,Vector2.RIGHT,r.yaw[i+1],0.,false);tick(1)
	r.input_motion(i,Vector2.ZERO,r.yaw[i+1],0.,false);tick(98)
func photo(label,campos=null,look=null):
	if dir=="":return
	var saved=g.role
	if campos!=null:g.role=2
	g.view=r.snapshot(g.role);g._process(1./60.)
	var cam=Camera3D.new()
	if campos!=null:h.add_child(cam);cam.near=.027;cam.position=campos;cam.look_at(look);cam.fov=57;cam.make_current();g.hide()
	for j in 3:await process_frame
	await RenderingServer.frame_post_draw
	ck(root.get_texture().get_image().save_png(dir+"/"+label+".png")==OK,label)
	g.cam.make_current();g.show();g.role=saved;g.view=r.snapshot(g.role);g._process(1./60.);cam.free()
