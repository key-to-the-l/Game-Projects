extends "res://three/spatial_round.gd"
# The host owns the appliances, hands and sofa cushions. Act describes what a child
# is doing right now; a prop and a seat survive changes of activity.
var power=false
var last_switch=-10.
var remote_at=Vector3.ZERO
var remote_owner=-1
var hand=["","",""]
var left_bites=[0,0,0]
var bite_start=[0,0,0]
var shelf=[-1,-1,-1]
var slot=[-1,-1,-1]
var seat_time=[0.,0.,0.]
var seat_phase=["","",""]
var hand_point=[Vector3.ZERO,Vector3.ZERO,Vector3.ZERO]
var watch_secs=[0.,0.,0.]
var watch_paid=[false,false,false]
var tv_blocked=[false,false,false]
func portable_food():return true
func start(space):
	space.fridge_busy=false
	remote_at=space.remote_rest
	super.start(space)
func weight(i):
	match seat_phase[i]:
		"down":return smoothstep(0.,SIT,time-seat_time[i])
		"sat":return 1.
		"up":return 1.-smoothstep(0.,RISE,time-seat_time[i])
	return 0.
func display_point(r):
	var q=super.display_point(r)
	if r>=0 and slot[r]>=0:return layout.sofa_pose(slot[r],q,weight(r))
	return q
func eye(r):
	var q=super.eye(r)
	if r>=0:q.y+=.062*weight(r)
	return q
func awake(i):
	return i>=0 and i<3 and kids[i].penalty<=0 and kids[i].act not in ["escort","penalty","explain","follow"]
func free_action(i):
	return awake(i) and kids[i].act in ["roam","tv","sofa"] and seat_phase[i] in ["","sat"]
func step_to(i,act):
	kids[i].act=act;kids[i].dest=act;track(i)
func settle(i):
	end_act(i)
	step_to(i,"sofa" if seat_phase[i]=="sat" else "roam")
func sight(i,dst,reach,cosine,trim=.10):
	var d:Vector3=dst-eye(i)
	return d.length()<=reach and d.normalized().dot(heading(i))>cosine and layout.clear_ray(eye(i),dst-d.normalized()*trim)
func facing_tube(i,reach,cosine):
	var t:Vector3=layout.items.tv
	return (eye(i)-t).dot(layout.tv_forward)>.05 and sight(i,t,reach,cosine,.14)
func facing_program(i):
	return power and awake(i) and facing_tube(i,3.65,.72) and (not humans[i] or not motion[i+1])
# Test a finite eye-to-glass segment against an ellipsoid. The host evaluates
# this from poses, so it works for NPCs and peers without any rendered viewport.
static func body_hit(origin:Vector3,dest:Vector3,center:Vector3,radii:Vector3)->bool:
	var start=(origin-center)/radii
	var ray=(dest-origin)/radii
	var along=clampf(-start.dot(ray)/maxf(.00001,ray.length_squared()),0.,1.)
	return (start+ray*along).length_squared()<1.
func screen_hidden(i):
	if layout.tv_pixels.is_empty():return false
	var from:Vector3=eye(i);var to:Vector3=layout.tv_center
	var a=Vector2(from.x,from.z);var b=Vector2(to.x,to.z)
	var covered=0
	for r in range(-1,3):
		if r==i or (r<0 and rest=="work"):continue
		var feet:Vector3=display_point(r)
		var flat=Vector2(feet.x,feet.z)
		if flat.distance_squared_to(Geometry2D.get_closest_point_to_segment(flat,a,b))>.85*.85:continue
		var head:Vector3=eye(r)
		var adult=r<0
		if adult and not crouch[0]:head.y=feet.y+M.ADULT_EYE_BONE
		var hr=Vector3(.25,.28,.22) if adult else Vector3(.177,.195,.16)
		var body=head-Vector3.UP*(.63 if adult else .38)
		var br=Vector3(.32,.51,.23) if adult else Vector3(.167,.275,.122)
		if crouch[r+1]:
			body=feet.lerp(head,.52);br.y*=.77
		# Combine partial coverage from different people; never count a pixel twice.
		for j in layout.tv_pixels.size():
			if covered&(1<<j):continue
			var end:Vector3=layout.tv_pixels[j]
			if body_hit(from,end,head,hr) or body_hit(from,end,body,br):covered|=1<<j
		if covered:
			var remaining=covered;var hits=0
			while remaining:
				hits+=1;remaining&=remaining-1
			if hits>layout.tv_pixels.size()/2:return true
	return false
func watchable(i):return facing_program(i) and not screen_hidden(i)
func nearest_cushion(i):
	var best=-1;var rank=-INF
	for j in layout.seat_count():
		if slot.has(j):continue
		var c:Vector3=layout.sofa_cushion(j)+Vector3.UP*.08
		if not sight(i,c,1.46,.62,.16):continue
		var d=c-eye(i);var n=heading(i).dot(d.normalized())-.12*d.length()
		if n>rank:best=j;rank=n
	return best
func target_for(r,id):
	if id=="panel":return layout.tv_panel
	if id=="remote":return remote_at+Vector3.UP*.026
	if id=="sofa":
		var j=nearest_cushion(r)
		return layout.sofa_cushion(maxi(0,j))+Vector3.UP*.08
	return super.target_for(r,id)
func usable(r,id):
	if r>=0:
		if id=="remote":return free_action(r) and hand[r]=="" and remote_owner<0 and not kids.any(func(k):return k.act=="take_remote") and sight(r,target_for(r,id),1.08,.87)
		if id=="sofa":return free_action(r) and slot[r]<0 and nearest_cushion(r)>=0
		if id=="tv":return free_action(r) and hand[r]=="" and facing_tube(r,1.18,.82)
		if id in ["desk","game","ice"] and (hand[r]!="" or slot[r]>=0):return false
	return super.usable(r,id)
func item_for(r):
	if r==-1 and not resting() and not plating() and (eye(r)-layout.items.tv).dot(layout.tv_forward)>0 and sight(r,layout.tv_panel,.94,.90):return "panel"
	if r>=0:
		if usable(r,"remote"):return "remote"
		if usable(r,"sofa"):return "armchair" if nearest_cushion(r)>=3 else "sofa"
	return super.item_for(r)
func toggle(i):
	if time-last_switch<.38:return
	last_switch=time;power=not power
	gesture(i,"clicker" if i>=0 and hand[i]=="remote" else "panel")
	if not power:
		for j in 3:
			if kids[j].act=="tv":settle(j)
func use_item(i,id):
	if not awake(i):return
	if id in ["remote","sofa","tv"]:
		if not usable(i,id):return
		if id=="tv":toggle(i);return
		end_act(i)
		if id=="remote":
			hand_point[i]=remote_at;step_to(i,"take_remote")
		else:
			slot[i]=nearest_cushion(i);seat_phase[i]="walk";step_to(i,"seatwalk")
		return
	if not free_action(i) and not (id=="desk" and kids[i].act=="desk"):return
	if id=="ice" and kids.any(func(k):return k.act=="scoop"):return
	super.use_item(i,id)
func stand(i):
	if seat_phase[i]=="sat":
		end_act(i);seat_phase[i]="up";seat_time[i]=time;step_to(i,"standsofa")
func drop_site(i):
	var table=layout.remote_rest
	if eye(i).distance_to(table)<1.35 and layout.clear_ray(eye(i),table+Vector3.UP*.10):return table
	var q:Vector2=layout.slide(point(i),Vector2(-sin(yaw[i+1]),-cos(yaw[i+1]))*.22,i)
	return Space.v3(q,.016)
func bite(i):
	if hand[i]!="ice" or left_bites[i]<=0 or not free_action(i):return
	end_act(i);bite_start[i]=left_bites[i];step_to(i,"ice")
func action(r,cmd,arg=""):
	if winner!="":return
	if r==-1 and cmd=="panel":
		if item_for(-1)=="panel" and question<=0:toggle(-1)
		return
	if r>=0:
		if not awake(r):return
		if cmd=="use" and arg=="armchair":
			if nearest_cushion(r)>=3:use_item(r,"sofa")
			return
		if cmd=="use" and arg in ["remote","sofa","tv"]:use_item(r,arg);return
		if cmd=="in_hand":
			if not free_action(r):return
			if hand[r]=="ice":bite(r)
			elif hand[r]=="remote":
				if remote_owner==r and facing_tube(r,4.8,.82):toggle(r)
				else:tips[r+1]="遥控器要对着电视正面。"
			return
		if cmd=="put_remote":
			if free_action(r) and hand[r]=="remote":
				end_act(r);hand_point[r]=drop_site(r);step_to(r,"put_remote")
			return
		if cmd=="leave" and slot[r]>=0:stand(r);return
		if cmd=="ask" and (slot[r]>=0 or not free_action(r)):return
	super.action(r,cmd,arg)
func input_motion(r,dir,a,b,low):
	if r>=0 and (slot[r]>=0 or kids[r].act in ["ice","scoop","take_remote","put_remote"]):low=false
	super.input_motion(r,dir,a,b,low)
func drive(i,dt):
	if i>=0:
		var moves=expires[i+1]>=time and wishes[i+1].length_squared()>.001
		motion[i+1]=false
		if slot[i]>=0:
			if moves and kids[i].act not in ["ice","put_remote","take_remote"]:
				if seat_phase[i]=="walk":slot[i]=-1;seat_phase[i]="";settle(i)
				elif seat_phase[i]=="sat":stand(i)
			return
		if kids[i].act=="scoop":
			if moves and action_age(i)<.50:settle(i)
			return
		if kids[i].act in ["take_remote","put_remote"]:return
		if kids[i].act=="ice":
			if moves:
				var q=point(i);var n=layout.slide(q,wishes[i+1].rotated(-yaw[i+1])*2.35*dt,i)
				kids[i].pos=Space.units(n);motion[i+1]=q.distance_to(n)>.001
			return
	super.drive(i,dt)
func watch_tick(i,_dt):
	if not facing_program(i):settle(i);return
func watching(i):
	return kids[i].act in ["tv","sofa","ice"] and watchable(i)
func advance_viewing(i,dt):
	var k=kids[i]
	var trying=k.act in ["tv","sofa","ice"] and facing_program(i)
	tv_blocked[i]=trying and screen_hidden(i)
	if trying and not tv_blocked[i]:
		watch_secs[i]+=dt
		if watch_secs[i]>=6.:
			watch_secs[i]-=6.;k.games+=1
			credit(i,8 if k.games%3==0 else 5);watch_paid[i]=true
		if k.act=="tv":k.progress=watch_secs[i]
	else:
		if watch_paid[i]:k.history["tv"]=time
		watch_paid[i]=false
		if not tv_blocked[i]:watch_secs[i]=0.
		if k.act=="tv":k.progress=watch_secs[i]
func doing(i,activity):
	if activity=="tv":return watching(i)
	return super.doing(i,activity)
func ice_tick(i,_dt):
	var age=action_age(i)
	if age>=.34 and left_bites[i]==bite_start[i] and left_bites[i]>0:
		left_bites[i]-=1;kids[i].cream=20.;kids[i].history["ice"]=time
		if left_bites[i]==0:gain(i,12)
	if age>=.94:
		if left_bites[i]==0:hand[i]=""
		settle(i)
func go(i,place):
	if not humans[i] and hand[i]!="" and kids[i].penalty<=0:return
	super.go(i,place)
func think_kid(i,dt):
	if seat_phase[i]=="sat":
		if kids[i].score>=GOAL or (not power and action_age(i)>2.) or (on_watch() and close_to(i) and action_age(i)>1.2):stand(i)
		return
	if kids[i].act in ["scoop","snackwalk","ice"] or seat_phase[i]!="":return
	if hand[i]=="ice":
		if free_action(i):bite(i)
		return
	super.think_kid(i,dt)
func judge(i,activity,live):
	if not super.judge(i,activity,live):return false
	if remote_owner==i:remote_at=drop_site(i);remote_owner=-1
	hand[i]="";left_bites[i]=0;slot[i]=-1;seat_phase[i]=""
	watch_secs[i]=0.;watch_paid[i]=false;tv_blocked[i]=false
	return true
func release_player(i):
	if remote_owner==i:remote_at=drop_site(i);remote_owner=-1;hand[i]=""
	if slot[i]>=0 or kids[i].act in ["take_remote","put_remote"]:
		slot[i]=-1;seat_phase[i]="";settle(i)
func playing(i):
	if kids[i].act=="tv":return watchable(i)
	if kids[i].act=="ice":return hand[i]=="ice" and action_age(i)>=.28
	return super.playing(i)
func fridge_clear():
	if not layout.home00:return true
	for r in range(-1,3):
		if r<0 and rest=="work":continue
		if layout.fridge_swing(point(r),layout.radius_for(r,crouch[r+1])):return false
	return true
func step(dt):
	if winner!="":return
	var before=kids.map(func(k):return k.act)
	var prev_heat=heat
	super.step(dt)
	heat=clampf(prev_heat+dt*(2.6 if power else -1.),0.,19.)
	for i in 3:
		var k=kids[i];var age=action_age(i)
		if k.act=="ice" and before[i] in ["approach","walk"]:
			if hand[i]=="" and stock>0 and not kids.any(func(o):return o.act=="scoop") and fridge_clear():
				shelf[i]=stock-1;step_to(i,"scoop")
			else:settle(i)
		elif k.act=="scoop":
			if age>=.53 and hand[i]=="" and stock>0:stock-=1;hand[i]="ice";left_bites[i]=3
			if age>=1.25:
				settle(i)
				if not humans[i] and hand[i]=="ice":step_to(i,"snackwalk")
		elif k.act=="snackwalk":
			var dst=layout.marks.LoungePatrol+Vector2(0.,(i-1)*.36)
			approach(i,Space.units(dst),170,dt)
			if point(i).distance_to(dst)<.06:settle(i);bite(i)
		elif k.act=="take_remote":
			if age>=.32 and remote_owner<0:remote_owner=i;hand[i]="remote"
			if age>=.60:settle(i)
		elif k.act=="put_remote":
			if age>=.36 and remote_owner==i:remote_owner=-1;remote_at=hand_point[i];hand[i]=""
			if age>=.62:settle(i)
		elif k.act=="seatwalk":
			var dst=layout.sofa_step(slot[i]);approach(i,Space.units(dst),135,dt)
			if point(i).distance_to(dst)<.035:
				seat_phase[i]="down";seat_time[i]=time;step_to(i,"sitsofa")
				var front=layout.seat_forward(slot[i]);face(i,Vector2(front.x,front.z));pitch[i+1]=-.03
		elif seat_phase[i]=="down" and time-seat_time[i]>=SIT:
			seat_phase[i]="sat";step_to(i,"sofa")
		elif seat_phase[i]=="up" and time-seat_time[i]>=RISE:
			slot[i]=-1;seat_phase[i]="";settle(i)
		elif not humans[i] and before[i]=="walk" and k.act=="tv":
			if not power and facing_tube(i,1.18,.82):toggle(i)
			if power:
				for jj in 3:
					var j=(i+jj)%3
					if not slot.has(j):
						slot[i]=j;seat_phase[i]="walk";step_to(i,"seatwalk");break
		if (humans[i] or seat_phase[i]=="sat") and k.act in ["roam","sofa"] and facing_program(i):
			end_act(i);step_to(i,"tv")
		advance_viewing(i,dt)
	check_win()
	layout.fridge_busy=layout.home00 and kids.any(func(k):return k.act=="scoop")
func snapshot(r):
	var s=super.snapshot(r);s.tv_on=power;s.tv_blocked=r>=0 and tv_blocked[r]
	s["remote_at"]=remote_at;s["remote_on_floor"]=remote_owner<0
	for i in 3:
		var k=s.kids[i];var seen=k.act!="hidden"
		k["hand"]=hand[i] if seen else "";k["bites"]=left_bites[i] if seen else 0
		k["bite_start"]=bite_start[i] if seen else 0;k["shelf"]=shelf[i] if seen else -1
		k["slot"]=slot[i] if seen else -1;k["posture"]=seat_phase[i] if seen else ""
		k["seat_time"]=seat_time[i] if seen else 0.;k["hand_point"]=hand_point[i] if seen else Vector3.ZERO
	return s
