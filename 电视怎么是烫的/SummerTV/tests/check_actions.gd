extends SceneTree
const S=preload("res://three/spatial_round.gd")
const P=preload("res://three/space.gd")
var issues=0
func check(ok,msg):
	if not ok: issues+=1; printerr("FAIL: ",msg)
func _initialize(): run.call_deferred()
func aim(r,i,target):
	var d=(target-r.eye(i)).normalized()
	r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	var g=house.get_node("PlayerSession")
	g.manual_test=true
	g.play_solo(0)
	var r=g.round_data
	r.parent_bot=false; r.humans=[true,true,true]
	var layout=g.layout
	var anim=g.actors
	var audio=g.foley_bus
	# Three people: distinct approach spots, reach the chair before sitting.
	for j in 3:
		r.spawn_player(j)
		r.kids[j].pos=r.seat("desk",j)+Vector2(0,9)
		aim(r,j,layout.pages[j]+layout.desks[j]*Vector3(0,.02,.1))
		r.action(j,"use","desk")
		check(r.kids[j].act=="approach","walk to own seat "+str(j))
	var saw_sit=false
	for f in 120:
		r.step(1./60)
		if r.kids[0].act=="sit": saw_sit=true
	check(saw_sit and r.kids.all(func(k):return k.act=="desk"),"arrival followed by sit and writing")
	r.kids[0].cream=8
	aim(r,0,layout.pages[0]+layout.desks[0]*Vector3(0,.02,.1))
	r.action(0,"use","desk")
	check(r.kids[0].cream==0 and r.gestures[1][0]=="wipe","wipe at desk")
	r.action(0,"leave")
	check(r.kids[0].act=="rise","cannot skip getting off chair")
	for f in 42: r.step(1./60)
	check(r.kids[0].act=="roam" and not layout.blocked(r.point(0),0),"left chair on empty floor")
	for j in 3:
		var q=P.v3(P.flat(r.seat("desk",j)),0)
		anim.perform_actor(j,q,layout.desks[j].get_euler().y,"desk",false,false,false,1.,2.,2.,"",10.,-1,false)
		var tip=anim.rigs[j].tip
		var page=layout.pages[j]
		var local_tip=layout.desks[j].inverse()*(tip-page)
		check(absf(local_tip.y)<.009 and absf(local_tip.z)<.15 and absf(local_tip.x)<.27,"pencil on page: "+str(tip-page))
		check(not anim.ink[j].filter(func(n):return n.visible).is_empty(),"written marks")
	# Portable food, shelf contact, mouth contact and synchronized audio are exercised
	# through the actual player session by check_home_life.gd.
	r.p=P.units(r.rest_spot("sleep"))
	var masked=r.snapshot(-1).kids[0]
	check(masked.act=="hidden" and masked.gesture[0]=="" and masked.intent=="" and masked.hand=="","no offscreen action or held item leak")
	for n in audio.bank:check(audio.bank[n]!=null and audio.bank[n].get_length()>.05,"audio asset "+n)
	for j in 2:
		r.spawn_player(j)
		r.kids[j].pos=r.seat("game",j)
		aim(r,j,layout.items.game);r.action(j,"use","game")
	for f in 60: r.step(1./60)
	check(r.kids[0].act=="game" and r.kids[1].act=="game" and r.pads[0]!=r.pads[1],"two distinct pads")
	r.action(0,"pulse")
	check(r.gestures[1][0]=="press","button contact event")
	r.input_motion(0,Vector2.RIGHT,0,0,false);r.step(.02)
	check(r.kids[0].act=="putpad" and r.pads[0]>=0,"pad remains reserved until laid down")
	for f in 36: r.step(1./60)
	check(r.kids[0].act=="roam" and r.pads[0]<0,"pad released and reachable again")
	r.kids[0].act="tv"; r.kids[0].dest="tv"
	r.kids[0].pos=r.seat("tv",0)
	r.p=P.units(P.flat(r.kids[0].pos)+Vector2(0,.84))
	r.power=true;aim(r,0,layout.items.tv);r.motion[1]=false
	r.authorize();aim(r,-1,r.eye(0))
	var caught_at=r.kids[0].pos
	check(r.judge(0,"tv",true) and r.kids[0].act=="escort" and r.kids[0].pos==caught_at,"no teleport on capture")
	for f in 900:
		if r.kids[0].act=="penalty": break
		r.step(1./60)
	check(r.kids[0].act=="penalty" and r.snapshot(0).kids[0].penalty<=8 and r.kids[0].penalty>0,"walks to balcony within the penalty period; %s at %s, target %s, remaining %.3f"%[r.kids[0].act,r.point(0),P.flat(r.seat("balcony",0)),r.kids[0].penalty])
	if not issues: print("PASS: 3 chairs, entry/exit, paper contact, wipe, shared pads, private snapshots and escorted capture")
	quit(1 if issues else 0)
