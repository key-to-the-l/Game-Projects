extends "res://three/house_party.gd"

# All timings, object switches and awards are owned by the host. The child
# answering a call cannot score its second half by themselves.
const SWITCHES = {
	"phone":Vector3(-.25,.854,1.92),
	"fan":Vector3(3.875,.676,5.72),
	"tape":Vector3(6.961,.846,6.33)
}
const STEPS = {"phone":Vector2(-.21,2.71),"tape":Vector2(6.32,6.31),"fan":Vector2(4.40,5.65)}
const JOBS = ["看一段动画片", "玩游戏拿一次分", "吃完一根雪糕"]
const CALL_DURATION = 16.0
const JOB_DURATION = 30.0
const FIRST_CALL = 10.0
var calls = false
var ring_at = FIRST_CALL
var caller = -1
var task = -1
var deadline = 0.0
var completed = 0
var intercepted = 0
var call_number = 0
var fan = false
var tape_until = 0.0
var tape_ready = 0.0
var cooldowns = {"fan":0.0, "tape":0.0, "phone":0.0}
var investigate_until = 0.0
var investigating = ""
var respond_at = 0.0
var listener = -1
var listening_since = 0.0
var last_response = -20.0
var last_alarm = -30.0
var inspection_end = 0.
var next_patrol = 0.
var look_at_child = -1
var look_since = 0.
var patrol_at = Vector2.ZERO
var sound_tick = 0.
var alert_until = 0.0
var alert = ""
var last_joy = [0,0,0]
var joy_at = [-5.,-5.,-5.]

func ringing():
	return calls and task < 0 and time >= ring_at and time < ring_at + CALL_DURATION

func device_in_reach(r, id):
	if not layout.home00 or r < -1 or r > 2:
		return false
	if r < 0:
		if resting() or plating() or question > 0: return false
	elif not free_action(r) or slot[r] >= 0 or hand[r] != "":
		return false
	if id == "phone" and not ringing(): return false
	var dst:Vector3 = SWITCHES[id]
	var d = eye(r).direction_to(dst)
	return eye(r).distance_to(dst) <= (1.24 if r < 0 else 1.07) and heading(r).dot(d) > .924 and layout.clear_ray(eye(r), dst-d*.14)

func item_for(r):
	for id in SWITCHES:
		if device_in_reach(r,id):return id
	return super.item_for(r)

func next_call():
	task = -1
	caller = -1
	ring_at = time + rng.randf_range(21., 32.)
	call_number += 1
	listener = -1
	if investigating == "phone": investigating = ""

func answer(r):
	if r < 0:
		intercepted += 1
		recover(15)
		say(parent_name+"接了电话：“吃过饭再找他们玩！”", "steps")
		next_call()
		return
	caller = r
	task = call_number % 3
	if task == 2 and stock == 0 and not hand.has("ice"): task = 0
	deadline = time + JOB_DURATION
	listener = -1
	if investigating == "phone": investigating = ""
	say(NAMES[r]+"接了电话：“喂？小点声……”", "steps")

func can_warn(r):
	return r >= 0 and awake(r) and not resting() and time >= last_alarm+14. and point(r).distance_to(point(-1))<=5.5 and visible_child(r)

func action(r, cmd, arg=""):
	if winner != "" or r < -1 or r > 2: return
	if cmd == "use" and SWITCHES.has(arg):
		if time < cooldowns[arg] or not device_in_reach(r,arg): return
		if arg == "tape" and tape_until <= time and time < tape_ready: return
		cooldowns[arg] = time + .55
		gesture(r,arg)
		match arg:
			"phone": answer(r)
			"fan": fan = not fan
			"tape":
				if tape_until > time:
					tape_until = time
					if investigating == "tape": investigating = ""
				else:
					tape_until = time + 12.
					tape_ready = time + 32.
					respond_at = time + 1.4
		return
	# A low whistle is local to the children. The parent hears the sound,
	# not the text or the positions of the other siblings.
	if cmd == "warn":
		if not can_warn(r): return
		gesture(r,"whistle")
		last_alarm = time
		alert = NAMES[r]+"：快收起来，"+parent_name+"来了！"
		alert_until = time + 3.
		for j in 3:
			if humans[j] or not awake(j): continue
			if kids[j].act == "computer": leave_chair(j,"roam")
			elif kids[j].act == "game": put_pad(j,"desk")
			elif seat_phase[j] == "sat": stand(j)
			elif kids[j].act == "tv": go(j,"desk")
		return
	super.action(r,cmd,arg)

func credit(i,n):
	var before = kids[i].score
	super.credit(i,n)
	if kids[i].score > before:
		last_joy[i] = kids[i].score - before
		joy_at[i] = time
	if task < 0 or i == caller or time >= deadline: return
	var valid = [
		n in [5,8] and kids[i].act in ["tv","sofa","ice"],
		n in [4,15] and kids[i].act in ["computer","game"],
		n == 12 and kids[i].act == "ice"
	]
	if not valid[task]: return
	var answerer = caller
	completed += 1
	next_call()
	for j in [answerer,i]:
		var old_score = kids[j].score
		super.credit(j,10)
		var extra = kids[j].score-old_score
		last_joy[j] = extra + (last_joy[j] if joy_at[j] == time else 0)
		joy_at[j] = time
	say("%s和%s完成电话约定，各加 10 快乐！" % [NAMES[answerer],NAMES[i]],"ask")
	check_win()

func judge(i,id,live):
	if not super.judge(i,id,live): return false
	if i == caller:
		next_call()
		say(NAMES[i]+"被抓到了，这次电话约定作废。","caught")
	return true

func follow_sound(id,dt):
	var destination:Vector2 = STEPS[id]
	var here = point(-1)
	if here.distance_to(destination) > .1:
		var at = layout.walk(-1,here,destination,dt*3.5)
		face(-1,at-here)
		p = Space.units(at)
		return
	var d = eye(-1).direction_to(SWITCHES[id])
	face(-1,Vector2(d.x,d.z))
	pitch[0] = asin(d.y)
	if device_in_reach(-1,id):
		action(-1,"use",id)
		investigating = ""
		pitch[0] = 0.

# Hear a real appliance, approach its room, then turn towards a visible
# child. Do not infer the operator from the sound or from past scores.
func inspect_sound():
	var places=[]
	if power: places.append(Vector2(5.94,7.05))
	if not players_at("game").is_empty(): places.append(Vector2(9.75,9.62))
	if places.is_empty():return
	patrol_at=places[rng.randi_range(0,places.size()-1)]
	inspection_end=time+7.1
	next_patrol=time+rng.randf_range(12.,18.)

func survey(dt):
	var here=point(-1)
	if here.distance_to(patrol_at)>.14:
		var at=layout.walk(-1,here,patrol_at,dt*3.18)
		face(-1,at-here)
		p=Space.units(at)
		return
	if look_at_child<0 or not close_to(look_at_child):
		look_at_child=-1
		for i in 3:
			if close_to(i) and kids[i].shield<=0 and (look_at_child<0 or (marked[i]=="" and marked[look_at_child]!="")):
				look_at_child=i
		look_since=time
	if look_at_child<0:
		yaw[0]+=dt*1.5
		return
	var i=look_at_child
	var d=eye(-1).direction_to(eye(i))
	yaw[0]=lerp_angle(yaw[0],atan2(-d.x,-d.z),1.-exp(-dt*5.5))
	pitch[0]=lerpf(pitch[0],asin(d.y),1.-exp(-dt*5.5))
	if time-look_since<1.04 or not in_sight(i):return
	if playing(i):action(-1,"live",str(i))
	elif kids[i].cream>0:action(-1,"name",str(i)+":ice")
	else:
		look_at_child=(i+1)%3
		look_since=time
		return
	inspection_end=time
	decision=1.4
	pitch[0]=0.

func parent_step(dt):
	if parent_bot and investigating != "":
		if time >= investigate_until or resting() or question > 0 or plating() or stamina < LOW:
			investigating = ""
			pitch[0] = 0.
		else:
			follow_sound(investigating,dt)
			return
	if parent_bot and time<inspection_end:
		if phase=="inspect" and stamina>=LOW and question<=0 and not resting():
			survey(dt)
			return
		inspection_end=time
	if parent_bot and look_at_child>=0:
		look_at_child=-1
		pitch[0]=0.
	super.parent_step(dt)

func think_parent(dt):
	if investigating != "": return
	if phase == "inspect" and not resting() and not plating() and question <= 0 and stamina >= LOW:
		var destination = ""
		if ringing() and time >= ring_at + 3.: destination = "phone"
		elif tape_until > time and time >= respond_at: destination = "tape"
		if destination != "" and time - last_response > 12.:
			inspection_end = time
			last_response = time
			investigating = destination
			investigate_until = time + 6.
			return
		if time < inspection_end:return
		if time >= next_patrol and time>=sound_tick:
			sound_tick=time+1.
			inspect_sound()
			if time<inspection_end:return
	super.think_parent(dt)

func think_kid(i,dt):
	var k=kids[i]
	if not awake(i) or i in [giver,taker]: return
	if k.act in ["coinwalk","shopwalk","take_coin","buy_ice"]:return
	if time < alert_until and k.act in ["desk","roam"] and hand[i] == "":return
	if calls and ringing() and time >= ring_at + (5. if humans.has(true) else 2.):
		if listener == -1 and hand[i] == "" and k.act in ["desk","roam","walk"]:
			listener = i
			listening_since = time
		if i == listener:
			if time-listening_since > 9.: listener=-1
			elif k.act == "desk": leave_chair(i,"roam");return
			elif k.act in ["roam","walk"]:
				if k.act == "walk": settle(i)
				approach(i,Space.units(STEPS.phone),174.,dt)
				if point(i).distance_to(STEPS.phone)<.08:
					face(i,xz(SWITCHES.phone)-point(i))
					pitch[i+1]=asin(eye(i).direction_to(SWITCHES.phone).y)
					action(i,"use","phone")
					pitch[i+1]=0.
				return
	if task >= 0 and i != caller and hand[i] == "" and k.penalty <= 0:
		if task == 1 and (i == (caller+1)%3 or humans[(caller+1)%3]):
			bot_pc(i,dt)
			return
		if k.act in ["roam","desk"]:
			if task == 0: go(i,"tv");return
			if task == 2 and stock > 0: go(i,"ice");return
	super.think_kid(i,dt)

func release_player(i):
	if listener == i:listener=-1
	if caller == i:next_call()
	super.release_player(i)

func step(dt):
	if winner != "": return
	super.step(dt)
	if winner != "": return
	if fan and not power: heat = maxf(0.,heat-2.5*dt)
	if not calls:return
	if listener>=0 and (humans[listener] or not awake(listener)):listener=-1
	if task >= 0 and time >= deadline:
		next_call()
		say("电话约定过期了，等下次来电。")
	elif task < 0 and time >= ring_at+CALL_DURATION:
		next_call()
		say("电话响了半天，没人接。")

func snapshot(r):
	var s=super.snapshot(r)
	var private_task = r>=0 or winner!=""
	var remaining = ceili(maxf(0.,(deadline if task>=0 else ring_at+CALL_DURATION)-time))
	var status = 2 if task>=0 and private_task else int(ringing())
	var event_seconds = remaining if status else 0
	var bonus = last_joy[r] if r>=0 and time-joy_at[r] < 1.25 else 0
	var warn = ceili(maxf(0.,last_alarm+14.-time)) if r>=0 else 0
	if can_warn(r): warn=-1
	s.summer = PackedInt32Array([int(calls),status,event_seconds,caller if private_task else -1,task if private_task else -1,int(fan),ceili(maxf(0.,tape_until-time)),ceili(maxf(0.,tape_ready-time)),completed if private_task else 0,intercepted,bonus,warn,mistakes,catches])
	if r >= 0 and time < alert_until: s.tip = alert
	return s
