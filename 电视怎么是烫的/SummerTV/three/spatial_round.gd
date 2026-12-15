extends "res://scripts/round.gd"
const Space=preload("res://three/space.gd")
# Actual visible surfaces (not abstract activity centres).
const M=preload("res://three/metrics.gd")
const ITEMS=M.ITEMS
const Stove=preload("res://three/stove.gd")
const STAND=.60 # the cook's feet are this far in front of the pan, clear of the counter
var layout
var yaw=[0.0,0.0,0.0,0.0]
var pitch=[0.0,0.0,0.0,0.0]
var crouch=[false,false,false,false]
var strides=[0.0,0.0,0.0,0.0]
var wishes=[Vector2.ZERO,Vector2.ZERO,Vector2.ZERO,Vector2.ZERO]
var expires=[0.0,0.0,0.0,0.0]
var motion=[false,false,false,false]
const SIT=.78
const RISE=.64
var after_chair=["roam","roam","roam"]
# The desk belongs to the room; the child holds it only while walking up, sitting or rising.
var station=[0,1,2]
var gaming=[false,false,false]
func at_station(i):
	return kids[i].act in ["desk","computer","sit","rise"] or (kids[i].act in ["walk","approach"] and kids[i].dest=="desk")
func station_free(j,i):
	for other in 3:
		if other!=i and at_station(other) and station[other]==j:return false
	return true
func desk_aim(i):
	if at_station(i):return station[i]
	var best=i;var score=-INF;var origin=eye(i);var look=heading(i)
	for j in layout.pages.size():
		var d=layout.pages[j]+layout.desks[j]*Vector3(0,.02,.10)-origin
		if d.length()>M.HAND_REACH:continue
		var rank=look.dot(d.normalized())-.05*d.length()
		if rank>score and layout.clear_ray(origin,origin+d-d.normalized()*.14):
			score=rank;best=j
	return best
func enter_station(i,j,game):
	if not station_free(j,i):
		tips[i+1]="有人正在用这张书桌。";return false
	end_act(i);station[i]=j;gaming[i]=game
	kids[i].act="approach";kids[i].dest="desk";track(i);tips[i+1]=""
	return true
var pads=[-1,-1,-1]
var since=[0.,0.,0.]
var previous=["","",""]
var gestures=[["",-10.],["",-10.],["",-10.],["",-10.]]
var served=0
func gesture(r,id): gestures[r+1]=[id,time]
# Lifting the egg onto the plate takes both hands: no walking off, no catching anyone.
func plating(): return gestures[0][0]=="serve" and time-float(gestures[0][1])<Stove.SERVE-.08
func can_act(cost=CATCH_COST): return super.can_act(cost) and not plating()
# Where the parent stands to begin each kind of rest, and where they appear afterwards.
static func xz(v):return Vector2(v.x,v.z)
func rest_spot(kind)->Vector2:
	match kind:
		"sleep": return xz(layout.bed+layout.parent_bed*Vector3(1.44 if layout.home00 else -1.05,0,-.40))
		"bath": return Vector2(layout.shower.x-(.12 if layout.home00 else 0.),layout.shower.z)
		"work": return layout.marks.InsideEntry if layout.home00 else Vector2(layout.door.x,layout.door.z-.55)
	return xz(layout.pot+layout.cooker.z*(.81 if layout.home00 else STAND))
func rest_target(kind):
	match kind:
		"sleep": return layout.bed+Vector3(0,.10,0)
		"bath": return layout.shower+Vector3(0,1.0,0)
		"work": return layout.door+Vector3(0,1.1,0)
	return Vector3.ZERO
func near_rest(kind,reach=1.25):
	var at=rest_spot(kind)
	return point(-1).distance_to(at)<reach and layout.clear_ray(eye(-1),Space.v3(at,eye(-1).y))
func action_age(i): return maxf(0,time-since[i])
func track(i):
	if kids[i].act!=previous[i]:
		previous[i]=kids[i].act
		since[i]=time
func chair_weight(i):
	match kids[i].act:
		"desk","computer": return 1.
		"sit": return smoothstep(0.,SIT,action_age(i))
		"rise": return 1.-smoothstep(0.,RISE,action_age(i))
	return 0.
func seat(place,i):
	if layout!=null:
		if layout.home00 and place=="tv":return Space.units(layout.marks.TVSeat+Vector2(0,(i-1)*.36))
		if layout.home00 and place=="balcony":return Space.units(layout.marks.Penalty+Vector2((i-1)*.37,0))
		var q:Vector3
		match place:
			"desk": q=layout.chairs[station[i]]+layout.desks[station[i]]*(Vector3(.56,0,.56) if layout.home00 else Vector3(.37,0,.35))
			"ice": q=layout.fridge+(Vector3(.42,0,.40) if layout.home00 else Vector3(-.068,0,.29))
			"game": q=layout.pads[pads[i] if pads[i]>=0 else i%2]+Vector3(0,0,.58 if layout.home00 else .30)
			_: return super.seat(place,i)
		return Space.units(Vector2(q.x,q.z))
	return super.seat(place,i)

func patrol_point(place):
	if layout!=null and layout.home00:
		var locations={"kitchen":"KitchenPatrol","study":"StudyPatrol","lounge":"LoungePatrol","balcony":"Penalty"}
		if place=="study":
			var i=floori(turn/3.0)%3
			return Space.units(layout.bunks[i].step)
		if locations.has(place): return Space.units(layout.marks[locations[place]])
	return super.patrol_point(place)
func zone(v):
	if layout!=null and layout.home00:
		var q=Space.flat(v)
		if layout.room_bounds.Kitchen.has_point(q):return "kitchen"
		for key in ["Granny","School","SouthBed"]:
			if layout.room_bounds[key].has_point(q):return "study"
		if layout.room_bounds.Balcony.has_point(q):return "balcony"
		return "lounge"
	return super.zone(v)

func start(space):
	layout=space
	layout.routes.clear()
	p=Space.units(xz(layout.pot+layout.cooker.z*(.81 if layout.home00 else STAND)))
	for i in 3:
		kids[i].pos=seat("desk",i)
		if humans[i]: spawn_player(i)
		track(i)
	yaw[0]=layout.cooker.get_euler().y
func spawn_player(i):
	end_act(i);station[i]=i;gaming[i]=false
	kids[i].act="roam"
	kids[i].dest="roam"
	kids[i].pos=Space.units(Vector2(3.20+i*.50,3.30+i*.28)*M.PLAN)
	yaw[i+1]=.72
	if layout.home00:
		var start_at=layout.marks.ChildStart+([Vector2(-.32,.18),Vector2(.83,-.67),Vector2(1.45,1.85)][i] if humans.count(true)>1 else Vector2.ZERO)
		kids[i].pos=Space.units(start_at)
		face(i,Vector2(layout.items.tv.x,layout.items.tv.z)-start_at)
	pitch[i+1]=-.06
func human(r): return not parent_bot if r<0 else humans[r]
func point(r): return Space.flat(p if r<0 else kids[r].pos)
func display_point(r):
	var q=Space.v3(point(r),0)
	if r>=0:
		var f=chair_weight(r)
		if f>0:
			q=layout.chair_path(station[r],q,f)
	return q
func eye(r):
	var q=display_point(r)+Vector3.UP*layout.eye_for(r,crouch[r+1])
	if r>=0: q+=layout.desks[station[r]]*Vector3(0,.055,-.12)*chair_weight(r)
	return q
func heading(r):
	var a=yaw[r+1]
	var b=pitch[r+1]
	return Vector3(-sin(a)*cos(b),sin(b),-cos(a)*cos(b))
func target_for(r,item):
	if item=="tv" and r<0: return layout.tv_heat
	if item=="desk" and r>=0:
		var j=desk_aim(r);return layout.pages[j]+layout.desks[j]*Vector3(0,.02,.10)
	return layout.items[item]
func usable(r,item):
	if not ITEMS.has(item): return false
	var dst:Vector3=target_for(r,item)
	var a=eye(r)
	if r<0 and item=="tv" and (a-dst).dot(layout.tv_forward)>=-.02: return false
	var diff=dst-a
	var reach=M.HAND_REACH
	if r<0: reach=(.86 if layout.home00 else .75) if item=="tv" else 1.12 # an adult arm's length from the television or the pan
	if diff.length()>reach or diff.normalized().dot(heading(r))<.64: return false
	return layout.clear_ray(a,dst-diff.normalized()*.14)
func item_for(r):
	var best=""
	var rank=-99.0
	for id in ITEMS:
		if r==-1 and id not in ["pan","tv"]: continue
		if r>=0 and id=="pan": continue
		if usable(r,id):
			var d=target_for(r,id)-eye(r)
			var score=heading(r).dot(d.normalized())-d.length()*.05
			if score>rank:
				best=id
				rank=score
	return best
func visible_child(i):
	return layout.sight_ray(eye(-1),eye(i))
func close_to(i):
	if kids[i].penalty>0 or point(-1).distance_to(point(i))>M.INSPECT_RANGE or not layout.clear_ray(eye(-1),eye(i)): return false
	return true
func in_sight(i):
	var d=eye(i)-eye(-1)
	return close_to(i) and heading(-1).dot(d.normalized())>.67
func aim_kid():
	var best=-1
	var rank=0.92
	for i in 3:
		var d=eye(i)-eye(-1)
		if not close_to(i): continue
		# Aiming at torso or face is sufficient at arm's length.
		for y in [0.0,-.33]:
			var score=heading(-1).dot((d+Vector3.UP*y).normalized())
			if score>rank:
				best=i
				rank=score
	return best
func at_pan():
	return layout!=null and point(-1).distance_to(Vector2(layout.pot.x,layout.pot.z))<1.0
func face(r,d):
	if d.length_squared()>.000001: yaw[r+1]=atan2(-d.x,-d.y)
func input_motion(r,dir,a,b,low):
	if r< -1 or r>2 or not human(r) or not is_finite(a) or not is_finite(b) or not dir.is_finite(): return
	yaw[r+1]=wrapf(a,-PI,PI)
	pitch[r+1]=clampf(b,-1.35,1.30)
	if low!=crouch[r+1] and not layout.blocked(point(r),r,low):crouch[r+1]=low
	if r>=0 and kids[r].act in ["approach","sit","rise","desk","ice","game"]: crouch[r+1]=false
	wishes[r+1]=dir.limit_length()
	expires[r+1]=time+.32
func walk_speed(r):return 3.5 if r<0 else 3.9
func drive(r,dt):
	var k=r+1
	motion[k]=false
	if expires[k]<time or wishes[k].length_squared()<.0001: return
	if r<0 and (plating() or resting()): return
	if r>=0:
		if kids[r].act=="desk": leave_chair(r,"roam"); return
		if kids[r].act=="game" and action_age(r)>.42: put_pad(r,"roam"); return
		if kids[r].act in ["sit","rise","putpad"]: return
	if (r<0 and question>0) or (r>=0 and (kids[r].penalty>0 or kids[r].act=="explain")): return
	var d=wishes[k].rotated(-yaw[k])*(2.0 if crouch[k] else walk_speed(r))*dt
	var start_pos=point(r)
	var dest=layout.slide(start_pos,d,r,crouch[k])
	if start_pos.distance_to(dest)<.001: return
	motion[k]=true
	strides[k]+=start_pos.distance_to(dest)
	if r<0: p=Space.units(dest)
	else:
		if kids[r].act!="roam": end_act(r)
		kids[r].act="roam"
		kids[r].dest="roam"
		kids[r].pos=Space.units(dest)
func parent_step(dt):
	if not parent_bot: return
	if question>0 or plating() or resting(): return
	var q=point(-1)
	var goal=rest_spot(pdest) if pdest in ["sleep","bath","work"] else (rest_spot("cook") if pdest=="pan" else Space.flat(patrol_point(pdest)))
	var dest=layout.walk(-1,q,goal,dt*3.48)
	face(-1,dest-q)
	p=Space.units(dest)
	if pdest=="pan" and at_pan() and phase=="cook": yaw[0]=layout.cooker.get_euler().y
func approach(i,goal,speed,dt):
	var q=point(i)
	var final=Space.flat(goal)
	var dest=layout.walk(i,q,final,dt*speed/Space.SCALE)
	face(i,dest-q)
	kids[i].pos=Space.units(dest)
	if dest.distance_to(final)<.025 and kids[i].dest in ITEMS:
		var target3=target_for(i,kids[i].dest)
		face(i,Vector2(target3.x,target3.z)-dest)
func go(i,place):
	if not humans[i]:
		if place=="desk" and not at_station(i):
			var chosen=-1
			for offset in 3:
				var j=(i+offset)%3
				if station_free(j,i):chosen=j;break
			if chosen<0:return
			station[i]=chosen;gaming[i]=false
		if kids[i].act in ["sit","rise","putpad"]: return
		if kids[i].act=="game" and place!="game":
			put_pad(i,place)
			return
		if kids[i].act=="desk" and place!="desk":
			leave_chair(i,place)
			return
		super.go(i,place)
		if kids[i].dest=="game" and pads[i]<0: take_pad(i)
		return
	# Forced release (ice, penalty, homework): humans keep their physical position.
	if kids[i].penalty<=0:
		end_act(i)
		kids[i].act="roam"
		kids[i].dest="roam"
func take_pad(i):
	for j in 2:
		var occupied=false
		for n in 3:
			if n!=i and kids[n].dest=="game" and pads[n]==j: occupied=true
		if not occupied:
			pads[i]=j
			return
func leave_chair(i,next):
	after_chair[i]=next
	kids[i].act="rise"
	track(i)
func put_pad(i,next):
	end_act(i)
	after_chair[i]=next
	kids[i].act="putpad"
	track(i)
func end_act(i):
	var k=kids[i]
	# Once bitten, abandoning the ice leaves evidence and cannot restore pristine stock.
	if not portable_food() and k.act=="ice" and not k.earned and action_age(i)>=1.40:
		stock=maxi(0,stock-1)
		k.cream=20.
	super.end_act(i)
func portable_food():return false
func think_kid(i,dt):
	if kids[i].act in ["approach","sit","rise","putpad"]: return
	if kids[i].act=="desk" and action_age(i)<.75: return
	var old_pulse=kids[i].pulse
	super.think_kid(i,dt)
	if kids[i].act=="game" and kids[i].pulse>old_pulse+.1: gesture(i,"press")
func use_item(i,id):
	if not usable(i,id) or kids[i].penalty>0 or kids[i].act=="explain": return
	var k=kids[i]
	if k.act in ["sit","rise","approach","putpad"]: return
	if k.act==id:
		if id=="desk":
			gesture(i,"wipe")
			k.cream=0
			k.history.erase("ice")
			tips[i+1]=""
		return
	if k.act=="desk": leave_chair(i,"roam"); return
	if k.act=="game": put_pad(i,"roam"); return
	if id=="desk":
		enter_station(i,desk_aim(i),false);return
	if id=="ice" and (stock<=0 or kids.any(func(o):return o.dest=="ice")):
		tips[i+1]="冰箱空了，或有人正拿雪糕。"
		return
	if id=="game" and kids.filter(func(o):return o.dest=="game").size()>=2:
		tips[i+1]="手柄都被占了。"
		return
	end_act(i)
	k.act="approach" if id in ["desk","ice","game"] else id
	k.dest=id
	if id=="game": take_pad(i)
	track(i)
	tips[i+1]=""
func action(r,cmd,arg=""):
	if winner!="": return
	var was_flip=flipped
	var old_phase=phase
	if not human(r):
		if r==-1 and cmd=="live" and arg.is_valid_int() and not in_sight(int(arg)): return
		super.action(r,cmd,arg)
		if cmd=="pan": turned(was_flip,old_phase)
		return
	if r==-1:
		if resting():
			if cmd=="wake": super.action(r,cmd,arg)
		elif cmd=="rest" and arg in REST and near_rest(arg): super.action(r,cmd,arg)
		elif cmd=="pan" and usable(r,"pan"): super.action(r,cmd)
		elif cmd=="touch" and usable(r,"tv") and not plating():
			gesture(-1,"recoil" if heat>11. else ("warm" if heat>0. else "touch"))
			tips[0]=""
		elif cmd=="live" and arg==str(aim_kid()) and aim_kid()>=0: super.action(r,cmd,arg)
		elif cmd=="name" and arg.get_slice(":",0).is_valid_int():
			var i=int(arg.get_slice(":",0))
			if i in [0,1,2] and in_sight(i): super.action(r,cmd,arg)
	elif cmd=="use" and arg in ["tv","desk","ice","game"]: use_item(r,arg)
	elif cmd=="leave" and kids[r].act=="desk": leave_chair(r,"roam")
	elif cmd=="ask" and close_to(r) and kids[r].act not in ["desk","sit","rise","putpad"]: super.action(r,cmd,arg)
	elif cmd in ["talk","pulse"]:
		super.action(r,cmd,arg)
		if cmd=="pulse" and kids[r].act=="game": gesture(r,"press")
		if cmd=="talk" and arg in ["我一直在写作业！","我来打掩护！"]: gesture(r,"talk")
	if r<0 and cmd=="pan": turned(was_flip,old_phase)
func turned(was_flip,old_phase):
	if old_phase=="cook" and phase=="inspect":
		gesture(-1,"serve")
		served+=1
	elif flipped and not was_flip: gesture(-1,"flip")
func begin_rest(kind):
	if not super.begin_rest(kind): return false
	# Lie down on the bed, step into the shower, or go out of the front door.
	var at=rest_spot(kind)
	p=Space.units(at)
	var t:Vector3=rest_target(kind)
	face(-1,Vector2(t.x,t.z)-at)
	return true
func finish_rest(done):
	var kind=rest
	super.finish_rest(done)
	if kind=="work": p=Space.units(rest_spot("work"))
# The bot parent naps or showers when worn out, and sometimes goes to work.
func think_parent(dt):
	if parent_bot and not resting() and phase!="cook" and stamina<LOW:
		var kind="sleep" if stamina<8 else ""
		if kind!="":
			pdest=kind
			if near_rest(kind,.6):
				decision-=dt
				if decision<=0: begin_rest(kind)
			return
	super.think_parent(dt)
func judge(i,activity,live):
	if not in_sight(i): return false
	var from=kids[i].pos
	var correct=super.judge(i,activity,live)
	if correct:
		kids[i].pos=from
		kids[i].act="escort"
		track(i)
	gesture(-1,"point")
	return correct
func step(dt):
	if winner!="": return
	for r in range(-1,3):
		if human(r): drive(r,dt)
	for i in 3:
		var k=kids[i]
		# Computer-played children look at what they are doing.
		if not humans[i] and (k.act in ["sit","desk","rise","scoop","game","putpad"] or (k.act=="ice" and not portable_food())): yaw[i+1]=layout.desks[station[i]].get_euler().y if k.act in ["sit","desk","rise"] else 0.
		if k.act=="escort":
			var goal=seat("balcony",i)
			approach(i,goal,171,dt)
			if k.pos.distance_to(goal)<1.2: k.act="penalty"
			else: k.penalty+=dt
		elif k.act=="approach":
			var goal=seat(k.dest,i)
			approach(i,goal,135,dt)
			if k.pos.distance_to(goal)<1.2: k.act="sit" if k.dest=="desk" else k.dest
		elif k.act=="sit" and action_age(i)>=SIT: k.act="computer" if gaming[i] else "desk"
		elif (k.act=="rise" and action_age(i)>=RISE) or (k.act=="putpad" and action_age(i)>=.49):
			k.act="roam"
			k.dest="roam";gaming[i]=false
			if after_chair[i]!="roam": go(i,after_chair[i])
		track(i)
	var before=kids.map(func(k):return k.act)
	var raw_egg=egg
	super.step(dt)
	# A fresh egg has to be cracked into the pan first. If the cook walks off before it
	# lands, the routine starts over when they come back.
	if phase=="cook" and egg>raw_egg and egg<Stove.EGG_IN and (gestures[0][0]!="crack" or time-float(gestures[0][1])>egg+.35):
		egg=dt
		gesture(-1,"crack")
	for i in 3:
		if not portable_food() and kids[i].act=="ice" and action_age(i)>=1.4: kids[i].cream=20.
		if before[i]=="walk" and kids[i].act=="desk": kids[i].act="sit"
		if kids[i].dest!="game": pads[i]=-1
		track(i)
func snapshot(r):
	var s=super.snapshot(r)
	s["yaw"]=yaw.duplicate()
	s["low"]=crouch.duplicate()
	s["item"]=item_for(r)
	s["focus"]=aim_kid() if r<0 else -1
	s["near_parent"]=close_to(r) if r>=0 else false
	s["tv_on"]=kids.any(func(k):return k.act=="tv")
	s["game_on"]=players_at("game").size()>0
	s["stamp"]=time
	s["gesture"]=gestures[0]
	s["pan_egg"]=phase=="cook" and egg>=Stove.EGG_IN
	s["burner"]=phase=="cook" and egg>0
	s["served"]=served
	s["near_rest"]=""
	if r<0 and not resting():
		for kind in ["sleep","bath","work"]:
			if near_rest(kind): s["near_rest"]=kind
	s["sear"]=snappedf(clampf((egg-6.)/8. if flipped else egg/6.,0,1),.05) if phase=="cook" else 0.
	for i in 3:
		var k=s.kids[i]
		var seen=k.act!="hidden"
		k["since"]=since[i] if seen else time
		k["gesture"]=gestures[i+1] if seen else ["",-10.]
		k["station"]=station[i] if seen else i
		k["pcseat"]=seen and gaming[i] and at_station(i)
		k["pad"]=pads[i] if seen else -1
		k["intent"]=kids[i].dest if seen and k.act=="approach" else ""
	return s
