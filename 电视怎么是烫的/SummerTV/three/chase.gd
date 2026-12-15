extends "res://three/summer_calls.gd"

# A call-out reserves a specific accusation. The host keeps the evidence from
# that instant. Players still have to close the distance and make contact.
const REACH=1.34
const CHASE_TIME=7.0
const HIDE_TIME=2.5
const DASH_TIME=1.05
const DASH_COOLDOWN=6.0
const COVER_TIME=4.0
const COVER_RESET=9.0
const LOSS=18
var pursued=-1
var reason=""
var chase_end=0.
var lost_since=-1.
var last_seen=Vector2.ZERO
var pursue_at=0.
var step_again=0.
var evasion_count=0
var last_charge=[-30.,-30.,-30.]
var assists=0
var burst_until=[0.,0.,0.,0.]
var burst_ready=[0.,0.,0.,0.]
var shade_until=[0.,0.]
var shade_ready=[0.,0.]
var rustle=[-5.,-5.]
var exit_index=-1
var route_index=0
var recover_after=0.
var release_time=[0.,0.,0.]
var seen_count=[0.,0.,0.]
var witness_until=[-1.,-1.,-1.]
var witnessed=["","",""]
var release_after=0.
var last_foot=[Vector2.ZERO,Vector2.ZERO,Vector2.ZERO,Vector2.ZERO]
const WEST=[Vector2(4.69,8.94),Vector2(3.24,9.49),Vector2(2.37,8.45),Vector2(2.46,4.53),Vector2(4.69,4.48),Vector2(4.69,6.28)]
const EAST=[Vector2(6.21,8.87),Vector2(8.44,9.47),Vector2(10.85,9.45),Vector2(10.77,7.15),Vector2(9.30,5.02),Vector2(6.27,4.65)]

func start(space):
	super.start(space)
	layout.curtain_mask=0
	for r in range(-1,3):last_foot[r+1]=point(r)

func walk_speed(r):
	if burst_until[r+1]>time:return 5.6 if r<0 else 5.25
	if r<0:
		if time<recover_after:return 2.15
		return 4.23 if pursued>=0 else 3.68
	return 3.90

func can_burst(r):
	if time<burst_ready[r+1] or crouch[r+1]:return false
	if r<0:return can_act(15.) and time>=recover_after
	return free_action(r) and slot[r]<0

func dash(r):
	if not can_burst(r):return
	if r<0:spend(9.)
	burst_until[r+1]=time+DASH_TIME
	burst_ready[r+1]=time+DASH_COOLDOWN

func can_pull(r,j):
	if r<0:
		if resting() or question>0 or plating():return false
	elif not free_action(r) or slot[r]>=0:return false
	var m:Vector2=Space.PASSAGES[j]
	var here=point(r)
	if absf(here.x-m.x)>1.03 or absf(here.y-m.y)>Space.CLEAR_WIDTH[j]*.5+.04:return false
	if absf(here.x-m.x)<.32:return true
	return heading(r).x*signf(m.x-here.x)>.62

func pull(r,j):
	if not can_pull(r,j):return
	if layout.curtain_mask&(1<<j):
		if time<rustle[j]+.55:return
		shade_until[j]=time
		layout.curtain_mask &= ~(1<<j)
	elif time>=shade_ready[j]:
		layout.curtain_mask|=1<<j
		shade_until[j]=time+COVER_TIME
		shade_ready[j]=time+COVER_RESET
	else:return
	rustle[j]=time
	gesture(r,"curtain"+str(j))

func assist_target(r):
	if r<0 or not free_action(r) or slot[r]>=0 or time<release_after:return -1
	for i in 3:
		if i==r or kids[i].penalty<=0 or time-last_charge[i]<.65:continue
		if sight(r,eye(i),1.22,.67,.04):return i
	return -1

func item_for(r):
	if assist_target(r)>=0:return "assist"
	for j in 2:
		if (time>=shade_ready[j] or time<shade_until[j]) and can_pull(r,j):return "curtain"+str(j)
	return super.item_for(r)

func release_kid(i):
	var k=kids[i]
	k.penalty=0.
	k.shield=maxf(k.shield,2.)
	settle(i)
	layout.routes.erase(i)
	if not humans[i]:k.think=.55

func face_seen(i):
	if not in_sight(i):return false
	var front=Vector2(-sin(yaw[i+1]),-cos(yaw[i+1]))
	return front.dot(point(i).direction_to(point(-1)))>.10

func witnessed_activity(i):
	if not playing(i):return ""
	return "game" if kids[i].act=="computer" else kids[i].act

func remember(i,dt):
	if not awake(i) or resting():
		seen_count[i]=0.
		return
	var d=eye(i)-eye(-1)
	if d.length_squared()>34. or heading(-1).dot(d.normalized())<.79 or not visible_child(i):
		seen_count[i]=0.
		return
	var activity=witnessed_activity(i)
	if activity=="":
		seen_count[i]=0.
		return
	if witnessed[i]!=activity:
		seen_count[i]=0.
		witness_until[i]=-1.
	seen_count[i]+=dt
	witnessed[i]=activity
	if seen_count[i]>.32:witness_until[i]=time+2.25

func begin_chase(i,activity):
	pursued=i
	reason=activity
	chase_end=time+CHASE_TIME
	lost_since=-1.
	last_seen=point(i)
	pursue_at=time+.48
	investigating=""
	inspection_end=time
	look_at_child=-1
	exit_index=-1
	route_index=0
	layout.routes.erase(-1)
	layout.routes.erase(i)
	gesture(-1,"point")
	say(parent_name+"：“"+NAMES[i]+"，你给我站住！”","steps")

func clear_chase():
	pursued=-1
	reason=""
	lost_since=-1.
	exit_index=-1
	step_again=time+1.3
	layout.routes.erase(-1)

func escape():
	var i=pursued
	clear_chase()
	evasion_count+=1
	kids[i].shield=maxf(kids[i].shield,3.)
	kids[i].history.clear()
	witness_until[i]=-1.
	if not humans[i] and kids[i].act=="roam":kids[i].think=.5
	say(NAMES[i]+"躲过去了！","ask")

func can_tag(i):
	return i>=0 and close_to(i) and in_sight(i) and point(-1).distance_to(point(i))<=REACH

func catch_runner():
	if pursued<0 or time<pursue_at or not can_tag(pursued) or not can_act(0.):return
	judge(pursued,reason,false)

func paid_challenge(i,activity):
	return pursued>=0 and i==pursued and reason==activity and can_tag(i)

func check_win():
	if winner!="":return
	if catches>=4 and marked.count("")<=1:
		winner="家长"
		say("今天已经抓到四回了！","finish")
		return
	super.check_win()

func challenge(i,activity,live):
	if i<0 or i>2 or time<step_again or not can_act(CATCH_COST if live else NAME_COST):return
	if not in_sight(i) or kids[i].shield>0 or time-last_charge[i]<12.:return
	if parent_bot and activity=="ice" and not live and not face_seen(i):return
	if live:
		activity=witnessed_activity(i)
		if activity=="" and time<witness_until[i]:activity=witnessed[i]
		if activity=="":
			if not parent_bot:
				spend(4.)
				step_again=time+.85
				gesture(-1,"point")
			return
		if can_tag(i) and playing(i):
			judge(i,activity,true)
			return
	else:
		if not LABEL.has(activity):return
		var recent=time-kids[i].history.get(activity,-100.)<=20.
		if not doing(i,activity) and not recent:
			judge(i,activity,false)
			recover_after=time+1.55
			step_again=recover_after
			return
	spend(CATCH_COST if live else NAME_COST)
	begin_chase(i,activity)

func judge(i,id,live):
	if i<0 or i>2 or winner!="":return false
	var old_score=kids[i].score
	if not super.judge(i,id,live):return false
	kids[i].score=maxi(0,old_score-LOSS)
	joy_at[i]=-5.
	last_charge[i]=time
	witness_until[i]=-1.
	release_time[i]=time+8.
	if pursued>=0:clear_chase()
	return true

func action(r,cmd,arg=""):
	if winner!="" or r< -1 or r>2:return
	if cmd=="burst":dash(r);return
	if cmd=="leave_pad" and r>=0:
		if kids[r].act=="game" and action_age(r)>.42:put_pad(r,"roam")
		return
	if cmd=="use" and arg in ["curtain0","curtain1"]:
		pull(r,int(arg.right(1)));return
	if r<0 and cmd in ["live","name","tag"]:
		if pursued>=0:
			if cmd in ["tag","live"] and (parent_bot or aim_kid()==pursued):catch_runner()
			return
		var who=arg.get_slice(":",0)
		if not who.is_valid_int() or int(who) not in [0,1,2]:return
		if not parent_bot and aim_kid()!=int(who):return
		challenge(int(who),arg.get_slice(":",1),cmd=="live")
		return
	if cmd=="use" and arg=="assist":
		var i=assist_target(r)
		if i>=0:
			assists+=1
			release_after=time+.8
			gesture(r,"talk")
			release_kid(i)
			say(NAMES[r]+"：“让他回来吧，我看着他写！”","ask")
		return
	if r<0 and pursued>=0 and cmd in ["rest","pan"]:return
	if r>=0 and kids[r].penalty>0:return
	super.action(r,cmd,arg)

func parent_step(dt):
	if pursued<0:
		super.parent_step(dt)
		return
	if not parent_bot or time<pursue_at or question>0:return
	var here=point(-1)
	var visible=visible_child(pursued) and heading(-1).dot(eye(-1).direction_to(eye(pursued)))>=.16
	if visible:last_seen=point(pursued)
	elif here.distance_to(last_seen)<.25:
		yaw[0]+=dt*2.4
		return
	if visible and here.distance_to(last_seen)<1.25:
		face(-1,last_seen-here)
		pitch[0]=asin(eye(-1).direction_to(eye(pursued)).y)
		catch_runner()
		return
	if visible and here.distance_to(last_seen)>2.45:dash(-1)
	var next=layout.walk(-1,here,last_seen,walk_speed(-1)*dt)
	face(-1,next-here)
	p=Space.units(next)

func think_parent(dt):
	if pursued>=0:return
	# Catch the first reaction when turning a corner. A child has time to
	# abandon the activity before the adult commits to a pursuit.
	if not resting() and not plating() and phase=="inspect" and investigating=="" and time>=step_again:
		for i in 3:
			if time-last_charge[i]<12. or kids[i].shield>0 or not in_sight(i):continue
			var reaction=.54 if calls else .69
			if seen_count[i]>=reaction and can_act(CATCH_COST):
				challenge(i,"",true)
				return
	super.think_parent(dt)

func run_away(i,dt):
	var k=kids[i]
	if k.act=="computer" or k.act=="desk":leave_chair(i,"roam");return
	if k.act=="game":put_pad(i,"roam");return
	if seat_phase[i]=="sat":stand(i);return
	if k.act in ["sit","rise","putpad","ice","scoop","take_remote","put_remote","give_ice","receive_ice","tuck","untuck","bedwalk","shopwalk","coinwalk","buy_ice","take_coin"] or seat_phase[i]!="":return
	if k.act=="nap":wake_child(i);return
	if k.act!="roam":settle(i)
	if exit_index<0:
		var here=point(i)
		var turn_left=here.distance_to(WEST[0])-point(-1).distance_to(WEST[0])
		var turn_right=here.distance_to(EAST[0])-point(-1).distance_to(EAST[0])
		exit_index=0 if turn_left<turn_right else 1
		if here.x<3.24 or here.x>8.44:
			exit_index=0 if here.x<3.24 else 1
			route_index=2 if here.y>5.2 else 4
	var route=WEST if exit_index==0 else EAST
	if route_index>=route.size():route_index=0
	var destination=route[route_index]
	if point(i).distance_to(destination)<.32:
		if route_index==1:pull(i,exit_index)
		route_index+=1
		return
	if point(i).distance_to(point(-1))<2.7:dash(i)
	approach(i,Space.units(destination),walk_speed(i)*Space.SCALE/M.PLAN.x,dt)

func think_kid(i,dt):
	if pursued==i and awake(i):run_away(i,dt);return
	super.think_kid(i,dt)

func step(dt):
	if winner!="":return
	for j in 2:
		if time>=shade_until[j]:layout.curtain_mask &= ~(1<<j)
	super.step(dt)
	if winner!="":return
	for i in 3:
		remember(i,dt)
		if kids[i].penalty>0 and time>=release_time[i] and release_time[i]>0:release_kid(i)
		if kids[i].act=="desk" and kids[i].cream<=0:kids[i].history.erase("ice")
	if not power and heat<=.01:
		for k in kids:k.history.erase("tv")
	for j in 2:
		var mid=Space.PASSAGES[j]
		for r in range(-1,3):
			var a=last_foot[r+1];var b=point(r)
			if (a.x-mid.x)*(b.x-mid.x)<0. and absf(b.y-mid.y)<Space.CLEAR_WIDTH[j]*.5 and a.distance_squared_to(b)<.25:
				rustle[j]=time
	for r in range(-1,3):last_foot[r+1]=point(r)
	if pursued<0:return
	if not visible_child(pursued) or heading(-1).dot(eye(-1).direction_to(eye(pursued)))<.16:
		if lost_since<0:lost_since=time
	else:lost_since=-1.
	if time>=chase_end or (lost_since>=0 and time-lost_since>=HIDE_TIME):escape()

func snapshot(r):
	var s=super.snapshot(r)
	for i in 3:
		if s.kids[i].penalty>0:s.kids[i].penalty=ceili(maxf(0.,release_time[i]-time))
	if r<0:
		for i in 3:s.shield[i]=s.shield[i] or time-last_charge[i]<12.
	var active=pursued>=0
	var burst=maxf(0.,burst_ready[r+1]-time)
	s.chase=PackedInt32Array([pursued,roundi(maxf(0.,chase_end-time)*10.) if active else 0,roundi((time-lost_since)*10.) if lost_since>=0 else 0,layout.curtain_mask,roundi(rustle[0]*10.),roundi(rustle[1]*10.),ceili(burst),int(burst_until[r+1]>time),assists,evasion_count])
	return s
