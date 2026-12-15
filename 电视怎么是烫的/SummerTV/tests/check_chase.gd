extends "res://tests/party_fixture.gd"
func _initialize():run.call_deferred()
func run():
	h=load("res://Summer3D.tscn").instantiate();root.add_child(h);g=h.get_node("PlayerSession");g.manual_test=true;l=g.layout
	g.set_process(false);g.set_physics_process(false);reset(false)
	for who in [-1,0]:
		for j in 2:
			var center=P.PASSAGES[j]
			for sign_x in [-1.,1.]:
				var offset=Vector2(.77*sign_x,0.)
				var pos=l.slide(center-offset,offset*2,who)
				ck(pos.distance_to(center+offset)<.02,"cross actual opening "+str([who,j,sign_x,pos]))
		for x in [4.72,6.21]:
			for sign_y in [-1.,1.]:
				var start=Vector2(x,7.49-sign_y*2.71)
				var finish=l.slide(start,Vector2(0.,sign_y*5.42),who)
				ck(absf(finish.y-start.y-sign_y*5.42)<.01,"both long runs "+str([who,x,finish]))
	at(0,Vector2(6.1,7.37));aim(0,l.tv_center)
	r.hand[0]="remote";r.remote_owner=0;tick(1,true);g.perform();tick(1)
	ck(not r.power,"E must not use held remote")
	g.send("in_hand");tick(30,true);ck(r.power,"F uses remote")
	g.perform();tick(1);ck(r.power,"E never toggles by fallback")
	reset(false);at(0,Vector2(5.,4.56));at(-1,Vector2(6.95,4.56));aim(-1,r.eye(0));r.kids[0].cream=19.;r.kids[0].history.ice=r.time
	r.action(-1,"name","0:ice");ck(r.pursued==0 and r.marked[0]=="","callout starts pursuit without capture")
	var m=P.PASSAGES[0];at(0,m+Vector2(.46,0));at(-1,m-Vector2(.72,0));aim(0,r.eye(-1));aim(-1,r.eye(0));r.action(0,"use","curtain0");tick(40,true)
	ck(not r.visible_child(0) and r.snapshot(-1).kids[0].act=="hidden","cloth blocks vision")
	r.action(-1,"tag");ck(r.catches==0,"cloth blocks contact");tick(120);ck(r.evasion_count==1 and r.pursued<0,"breaking sight saves child")
	reset(false);at(0,Vector2(5.,4.56));at(-1,Vector2(6.95,4.56));aim(-1,r.eye(0));r.kids[0].score=42;r.kids[0].history.ice=r.time;r.kids[0].cream=17.
	r.action(-1,"name","0:ice");at(-1,Vector2(5.86,4.56));aim(-1,r.eye(0));tick(34);r.action(-1,"tag")
	ck(r.catches==1 and r.kids[0].score==24 and r.kids[0].penalty>0,"contact takes 18 points")
	tick(45);at(1,r.point(0)+Vector2(.05,.64));aim(1,r.eye(0));r.action(1,"use","assist")
	ck(r.assists==1 and r.kids[0].penalty==0,"team rescue")
	reset(false);desk(0,0,false);r.kids[0].history.ice=r.time;r.kids[0].cream=18.;r.action(0,"use","desk")
	ck(not r.kids[0].history.has("ice") and not r.kids[0].cream,"wipe erases physical evidence")
	var heat=l.tv_heat;at(-1,r.xz(heat-l.tv_forward*.64));aim(-1,heat)
	for index in 3:
		r.heat=[0.,7.,17.][index];r.action(-1,"touch")
		ck(r.gestures[0][0]==["touch","warm","recoil"][index] and r.tips[0]=="","hand-only temperature reaction")
	if bad==0:print("PASS: four bidirectional routes, remote E/F, pursuit and occlusion, assist, wipe and three heat reactions")
	g.foley_bus.reset();await preload("res://tests/audio_teardown.gd").finish(self,h);quit(int(bad!=0))
