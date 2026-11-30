extends "res://three/home_life.gd"
const Book=preload("res://three/workbook.gd")
const BED_TIME=1.28
var bunk=[-1,-1,-1]
var pencil=[0.,0.,0.]
var door_touch=[-1,-1,-1,-1]
var broadcast=0.
var tuned=false
var pc_mask=0
const Racer=preload("res://three/road_game.gd")
var tracks=[Racer.new(),Racer.new(),Racer.new()]
var pc_switch_time=[-1.,-1.,-1.]
func start(space):
	for leaf in space.doors:
		leaf.goal=0.;leaf.latch=0;leaf.held_for=0.;leaf.operator=-2;leaf.set_fraction(0.)
	super.start(space)
func bed_weight(i):
	match kids[i].act:
		"tuck":return smoothstep(0.,BED_TIME,action_age(i))
		"nap":return 1.
		"untuck":return 1.-smoothstep(0.,BED_TIME,action_age(i))
	return 0.
func eye(r):
	var at=super.eye(r)
	if r>=0 and bunk[r]>=0:
		at=at.lerp(layout.bunks[bunk[r]].pillow+Vector3.UP*.17,bed_weight(r))
	return at
func door_usable(r,j):
	if j<0 or j>=layout.doors.size():return false
	if (r<0 and (resting() or plating() or question>0)) or (r>=0 and (not free_action(r) or slot[r]>=0 or bunk[r]>=0)):return false
	var leaf=layout.doors[j];var dst=leaf.handle;var d=dst-eye(r)
	return is_equal_approx(leaf.fraction,leaf.goal) and d.length()<1.16 and heading(r).dot(d.normalized())>.86 and layout.clear_ray(eye(r),dst-d.normalized()*.035,leaf)
func bed_usable(i,j):
	if i<0 or j<0 or j>=layout.bunks.size() or hand[i]!="" or not free_action(i) or slot[i]>=0 or bunk.has(j):return false
	var b=layout.bunks[j]
	var t=b.center.lerp(Space.v3(b.step,b.center.y),.53)
	return point(i).distance_to(b.step)<1.20 and sight(i,t,1.75,.68)
func pc_usable(r,j):
	if j<0 or j>=layout.computers.size():return false
	if r<0 and (resting() or plating() or question>0):return false
	if r>=0 and (not free_action(r) or hand[r]!="" or slot[r]>=0 or bunk[r]>=0):return false
	var at:Vector3=layout.computers[j]
	return (eye(r)-at).dot(layout.screen_face(j))>.06 and sight(r,at,1.1,.964,.028)
func game_target(r,j):
	if r<0 or not free_action(r) or hand[r]!="" or slot[r]>=0 or bunk[r]>=0:return false
	var front=layout.screen_face(j)
	if (eye(r)-layout.screen_at(j)).dot(front)<.09:return false
	return sight(r,layout.screen_at(j),1.38,.976,.022) or sight(r,layout.keyboard_at(j),1.30,.978,.022)
func item_for(r):
	if r>=0 and bunk[r]>=0:return ""
	for j in layout.doors.size():
		if door_usable(r,j):return "door"+str(j)
	for j in layout.bunks.size():
		if bed_usable(r,j):return "bed"+str(j)
	for j in layout.computers.size():
		var power_key=pc_usable(r,j);var game=game_target(r,j)
		if not power_key and not game:continue
		var at=eye(r);var look=heading(r)
		var key_rank=look.dot(at.direction_to(layout.computers[j])) if power_key else -2.
		var game_rank=maxf(look.dot(at.direction_to(layout.screen_at(j))),look.dot(at.direction_to(layout.keyboard_at(j)))) if game else -2.
		var book_rank=look.dot(at.direction_to(layout.pages[j]+layout.desks[j]*Vector3(0,.02,.10))) if r>=0 else -2.
		if book_rank>maxf(key_rank,game_rank) and usable(r,"desk"):return "desk"
		if key_rank>=game_rank:return "pc"+str(j)
		return "arcade"+str(j)
	return super.item_for(r)
func wake_child(i):
	if kids[i].act=="bedwalk":bunk[i]=-1;settle(i)
	elif kids[i].act=="nap":step_to(i,"untuck")
func action(r,cmd,arg=""):
	if winner!="":return
	if r>=0 and kids[r].act=="computer":
		if cmd=="leave":leave_chair(r,"roam")
		elif cmd=="pulse":tracks[station[r]].launch()
		return
	if r>=0 and cmd=="use" and arg.begins_with("arcade") and arg.substr(6).is_valid_int():
		var j=int(arg.substr(6))
		if j>=0 and j<layout.computers.size() and game_target(r,j) and item_for(r)==arg and enter_station(r,j,true):
			pc_mask|=1<<j;tracks[j].reset()
		return
	if cmd=="use" and arg.begins_with("pc") and arg.substr(2).is_valid_int():
		var j=int(arg.substr(2))
		if pc_usable(r,j) and time-pc_switch_time[j]>.38:
			pc_mask^=(1<<j);pc_switch_time[j]=time
			if (pc_mask&(1<<j))==0:
				tracks[j].reset()
				for i in 3:
					if gaming[i] and station[i]==j and at_station(i):
						if kids[i].act in ["approach","walk"]:settle(i);gaming[i]=false
						elif kids[i].act!="rise":leave_chair(i,"roam")
		return
	if cmd=="use" and arg.begins_with("door") and arg.substr(4).is_valid_int():
		var j=int(arg.substr(4))
		if door_usable(r,j):
			var leaf=layout.doors[j];leaf.goal=1.-leaf.goal;leaf.latch+=1;leaf.operator=r;leaf.held_for=0.
			door_touch[r+1]=j;gesture(r,"handle")
		return
	if r>=0:
		if bunk[r]>=0:
			if cmd=="leave":wake_child(r)
			return
		if cmd=="use" and arg.begins_with("bed") and arg.substr(3).is_valid_int():
			var j=int(arg.substr(3))
			if bed_usable(r,j):
				end_act(r);bunk[r]=j;crouch[r+1]=false;step_to(r,"bedwalk")
			return
	super.action(r,cmd,arg)
func drive(i,dt):
	if i>=0 and kids[i].act=="computer":
		crouch[i+1]=false;motion[i+1]=false
		var axis=wishes[i+1].x if expires[i+1]>=time else 0.
		if absf(axis)>.1 and tracks[station[i]].phase==1 and time-gestures[i+1][1]>.24:gesture(i,"key")
		if tracks[station[i]].advance(dt,axis):gain(i,4)
		return
	if i>=0 and bunk[i]>=0:
		crouch[i+1]=false;motion[i+1]=false
		if expires[i+1]>=time and wishes[i+1].length_squared()>.001:wake_child(i)
		return
	super.drive(i,dt)
func playing(i):
	if kids[i].act=="computer":return true
	return super.playing(i)
func doing(i,id):
	if kids[i].act=="computer":return id=="game"
	return super.doing(i,id)
func leave_chair(i,next):
	if kids[i].act=="computer":kids[i].history.game=time
	super.leave_chair(i,next)
func release_player(i):
	if at_station(i):gaming[i]=false;settle(i)
	if bunk[i]>=0:bunk[i]=-1;settle(i)
	super.release_player(i)
func judge(i,id,live):
	if not super.judge(i,"game" if id=="computer" else id,live):return false
	gaming[i]=false
	bunk[i]=-1
	return true
func step(dt):
	if winner!="":return
	for leaf in layout.doors:
		if is_equal_approx(leaf.goal,leaf.fraction):continue
		var f=move_toward(leaf.fraction,leaf.goal,dt*1.62)
		var safe=true
		for r in range(-1,3):
			if r==-1 and rest=="work":continue
			var radius=layout.radius_for(r,crouch[r+1])
			if leaf.sweeps(point(r),radius,leaf.fraction,f):
				safe=false;break
		if safe:
			leaf.held_for=0.;leaf.set_fraction(f)
		else:
			leaf.held_for+=dt
			if leaf.operator>=-1 and leaf.held_for>.28:
				tips[leaf.operator+1]="门被挡住了，退开一点再开关。"
				leaf.goal=1.-leaf.goal;leaf.operator=-2;leaf.held_for=0.
		if is_equal_approx(leaf.goal,leaf.fraction):leaf.operator=-2
	super.step(dt)
	if power:tuned=true
	if tuned:broadcast+=dt
	for i in 3:
		var k=kids[i]
		if k.act=="desk" and absf(wrapf(yaw[i+1]-layout.desks[station[i]].get_euler().y,-PI,PI))<1.2 and not (gestures[i+1][0]=="wipe" and time-gestures[i+1][1]<.75):
			pencil[station[i]]=minf(Book.DURATION,pencil[station[i]]+dt)
		if bunk[i]<0:continue
		var b=layout.bunks[bunk[i]]
		match k.act:
			"bedwalk":
				approach(i,Space.units(b.step),132,dt)
				if point(i).distance_to(b.step)<.04:step_to(i,"tuck")
			"tuck":
				if action_age(i)>=BED_TIME:step_to(i,"nap")
			"untuck":
				if action_age(i)>=BED_TIME:bunk[i]=-1;settle(i)
func snapshot(r):
	var s=super.snapshot(r)
	var angles=PackedByteArray()
	for leaf in layout.doors:
		angles.append(roundi(leaf.fraction*127.)+(128 if leaf.goal>.5 else 0))
	var road=PackedInt32Array()
	for j in 3:
		var open=false
		for i in 3:
			if gaming[i] and at_station(i) and station[i]==j:open=true
		road.append(tracks[j].frame() if open and (pc_mask&(1<<j)) and (r>=0 or layout.sight_ray(eye(r),layout.screen_at(j))) else -1)
	s.road=road
	s.pc_mask=pc_mask;s.doors=angles;s.broadcast=broadcast;s.handle=door_touch[0]
	for i in 3:
		var k=s.kids[i];var seen=k.act!="hidden"
		k.bunk=bunk[i] if seen else -1;k.handle=door_touch[i+1] if seen else -1
		k.pencil=pencil[i] if r>=0 or layout.sight_ray(eye(r),layout.pages[i]+Vector3.UP*.015) else -1.
	return s
