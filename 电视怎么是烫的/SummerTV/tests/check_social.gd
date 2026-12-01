extends "res://tests/party_fixture.gd"
func _initialize():run.call_deferred()
func run():
	h=load("res://Summer3D.tscn").instantiate();root.add_child(h);g=h.get_node("PlayerSession");g.manual_test=true;l=g.layout
	g.set_physics_process(false);g.set_process(false);reset(true)
	# One human writes. Both CPU partners must travel, seat themselves and play; no pre-awarded scores.
	r.humans=[true,false,false];desk(0,0,false)
	for f in 3600:
		tick(1)
		if r.combos>0:break
	ck(r.combos>0,"CPU partners completed actual TV/road within a cover window: "+str([r.cover,r.plan_pc,r.plan_tv,r.kids.map(func(k):return k.act),r.kids.map(func(k):return k.score),r.time]))
	reset(false);near_pair();at(-1,r.point(0)+Vector2(.54,.18));aim(-1,r.eye(0))
	var old=r.stamina
	r.action(0,"whisper","1:1");ck(r.snapshot(-1).claim[0]==0 and r.snapshot(1).claim[0]==-1 and r.stamina==old and r.marked[1]=="","private allegation; no free evidence or capture")
	r.action(0,"whisper","1:0");ck(r.claim_id==1,"one unalterable report at a time")
	at(-1,r.point(1)+Vector2(.63,0));aim(-1,r.eye(1));r.action(-1,"name","1:ice")
	ck(r.mistakes==1 and r.kids[1].penalty==0 and r.stamina<old and r.kids[0].score==0,"wrong claim still costs normal accusation and pays nothing")
	tick(18*60+2);ck(r.snapshot(-1).claim[0]<0,"unconfirmed allegation expires")
	# A previously caught reporter may recover at most their own lost joy.
	reset(false);tv(0);tick(372);ck(r.kids[0].score==5,"reporter's original joy was legitimately earned")
	at(-1,r.point(0)+Vector2(.56,.2));aim(-1,r.eye(0));ck(r.judge(0,"tv",true),"reporter caught")
	for f in 1800:
		tick(1)
		if r.kids[0].penalty<=0 and r.kids[0].act=="roam":break
	near_pair();at(-1,r.point(0)+Vector2(.53,.18));aim(-1,r.eye(0));r.action(0,"whisper","1:0")
	tv(1);tick(60);at(-1,r.point(1)+Vector2(.61,.16));aim(-1,r.eye(1))
	ck(r.judge(1,"tv",true) and r.reporter<0 and r.kids[0].score==5 and r.marked[1]=="tv","confirmed via independent sight; restored only original five points")
	if not bad:print("PASS: unaided CPU teammates travel to TV/road while player writes; private true/false statements, expiry, normal wrong-accusation cost and capped restitution")
	g.foley_bus.reset();h.queue_free();await process_frame;quit(int(bad!=0))
