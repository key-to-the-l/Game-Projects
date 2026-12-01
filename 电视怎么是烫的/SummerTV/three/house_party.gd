extends "res://three/afternoon.gd"
# Authority for consensual item passes and for the optional family relay.
const OFFER=2.8
const CONTACT=.35
const RELEASE=.73
var giver=-1
var taker=-1
var offered_at=0.
var accepting=false
var crossed=false
var pass_at=0.
var relay=false
var cover=-1
var until=0.
var next_cover=0.
var tv_team=0
var game_team=0
var combos=0
var pen_seconds=[0.,0.,0.]
var errands=false
var coins=3
var sold=0
var deliveries=0
var buyer=[-1,-1,-1]
# A claim is a player's statement, never evidence. Only the actual independent
# parent judgement can restore previously confiscated joy.
const CLAIMS=["tv","ice","game"]
var last_claim=[-60.,-60.,-60.]
var lost_joy=[0,0,0]
var reporter=-1
var suspect=-1
var claim_id=-1
var claim_until=0.
var plan_pc=-1
var plan_tv=-1
func start(space):
	super.start(space)
	if errands:stock=0
func goods_near(i,key):
	return errands and i>=0 and free_action(i) and slot[i]<0 and bunk[i]<0 and sight(i,layout.errands_at[key],1.12,.74,.09)
func item_for(i):
	if errands and i>=0:
		if hand[i]=="" and coins>0 and goods_near(i,"change"):return "change"
		if hand[i]=="coin" and sold<3 and goods_near(i,"kiosk"):return "kiosk"
	return super.item_for(i)
func begin_errand(i,key):
	end_act(i);hand_point[i]=layout.errands_at[key];step_to(i,"coinwalk" if key=="change" else "shopwalk")
func errand_tick(i,dt):
	var a=kids[i].act
	if a in ["coinwalk","shopwalk"]:
		var id="change" if a=="coinwalk" else "kiosk";var dst=layout.errands_step[id]
		approach(i,Space.units(dst),155,dt)
		if point(i).distance_to(dst)<.035:
			face(i,xz(hand_point[i])-point(i));step_to(i,"take_coin" if id=="change" else "buy_ice")
	elif a in ["take_coin","buy_ice"]:
		var age=action_age(i)
		if age>=.38:
			if a=="take_coin" and coins>0 and hand[i]=="":coins-=1;hand[i]="coin"
			if a=="buy_ice" and hand[i]=="coin" and sold<3:
				hand[i]="ice";left_bites[i]=3;buyer[i]=i;sold+=1
		if age>=.80:settle(i)
func choose_jobs():
	var others=[]
	for i in 3:
		if i!=cover:others.append(i)
	plan_tv=others[0];plan_pc=others[1]
	var t=kids[plan_tv];var p1=kids[plan_pc]
	if t.act in ["computer","game"] or p1.act in ["tv","sofa"] or p1.dest=="tv" or (t.act not in ["tv","sofa"] and point(plan_pc).distance_to(layout.marks.TVSeat)<point(plan_tv).distance_to(layout.marks.TVSeat)):
		var temp=plan_tv;plan_tv=plan_pc;plan_pc=temp
func bot_pc(i,dt):
	var k=kids[i]
	if k.act=="computer":
		var road=tracks[station[i]];road.launch()
		var mask=road.traffic(road.gates);var target=0.
		for j in 3:
			if not (mask&(1<<j)):target=j-1.;break
		if road.advance(dt,clampf((target-road.lane)*12.,-1.,1.)):gain(i,4)
		return
	if k.act in ["sit","rise","approach","putpad"]:return
	if k.act=="desk":leave_chair(i,"roam");return
	if k.act=="game":put_pad(i,"roam");return
	if slot[i]>=0:stand(i);return
	var nearest=-1;var distance=INF
	for j in 3:
		var foot=xz(layout.chairs[j]+layout.desks[j]*Vector3(.56,0,.56))
		if station_free(j,i) and point(i).distance_to(foot)<distance:nearest=j;distance=point(i).distance_to(foot)
	if nearest<0:return
	var foot=xz(layout.chairs[nearest]+layout.desks[nearest]*Vector3(.56,0,.56))
	if k.act!="to_pc":end_act(i);step_to(i,"to_pc")
	approach(i,Space.units(foot),180,dt)
	if point(i).distance_to(foot)<.04:
		face(i,xz(layout.screen_at(nearest))-point(i));pc_mask|=1<<nearest;tracks[nearest].reset();enter_station(i,nearest,true)

func can_meet(a,b):
	if a<0 or b<0 or a==b or hand[a]!="ice" or left_bites[a]<=0 or hand[b]!="":return false
	for j in [a,b]:
		if not free_action(j) or slot[j]>=0 or bunk[j]>=0 or crouch[j+1]:return false
	var d=eye(b)-eye(a)
	return d.length()<=.90 and d.length()>.12 and heading(a).dot(d.normalized())>.60 and layout.clear_ray(eye(a),eye(b))
func pass_target(i):
	var best=-1;var rank=-INF
	for j in 3:
		if can_meet(i,j):
			var d=eye(j)-eye(i);var s=heading(i).dot(d.normalized())-.09*d.length()
			if s>rank:best=j;rank=s
	return best
func cancel_pass():
	var people=[giver,taker]
	giver=-1;taker=-1;accepting=false;crossed=false
	for i in people:
		if i>=0 and kids[i].act in ["give_ice","receive_ice"]:settle(i)
func accept_pass():
	if accepting or time-offered_at>=OFFER or not can_meet(giver,taker):cancel_pass();return
	accepting=true;pass_at=time
	var meet=(display_point(giver)+display_point(taker))*.5+Vector3.UP*.71
	for i in [giver,taker]:
		hand_point[i]=meet
		face(i,point(taker if i==giver else giver)-point(i))
		end_act(i);step_to(i,"give_ice" if i==giver else "receive_ice")
func action(r,cmd,arg=""):
	if winner!="":return
	if r>=0 and accepting and r in [giver,taker]:return
	if r>=0 and kids[r].act in ["coinwalk","shopwalk","take_coin","buy_ice"]:return
	if cmd=="use" and arg in ["change","kiosk"]:
		if r>=0 and item_for(r)==arg:begin_errand(r,arg)
		return
	if cmd=="whisper":
		if r<0 or r>=3 or not free_action(r) or slot[r]>=0 or resting() or not close_to(r) or time-last_claim[r]<25. or (reporter>=0 and time<claim_until):return
		if arg.length()!=3 or arg[1]!=":" or not arg[0].is_valid_int() or not arg[2].is_valid_int():return
		var t=int(arg[0]);var a=int(arg[2])
		if t<0 or t>2 or t==r or a<0 or a>2:return
		reporter=r;suspect=t;claim_id=a;last_claim[r]=time;claim_until=time+18.;gesture(r,"talk")
		tips[r+1]="家长听到了。接下来还得亲自查。"
		return
	if cmd=="pass_ice":
		if r<0 or r>=3:return
		if r==taker:accept_pass();return
		if giver>=0:return
		var other=pass_target(r)
		if other>=0:giver=r;taker=other;offered_at=time
		return
	super.action(r,cmd,arg)
func drive(r,dt):
	if r>=0 and accepting and r in [giver,taker]:
		crouch[r+1]=false;motion[r+1]=false;return
	if r>=0 and kids[r].act in ["coinwalk","shopwalk","take_coin","buy_ice"]:
		if expires[r+1]>=time and wishes[r+1].length_squared()>.01:settle(r)
		return
	super.drive(r,dt)
func think_kid(i,dt):
	if i in [giver,taker]:return
	var k=kids[i]
	if k.penalty>0 or k.act in ["escort","explain","follow","coinwalk","shopwalk","take_coin","buy_ice"]:return
	if errands and (hand[i]=="coin" or (i==1 and coins>0 and hand[i]=="" and time>8. and k.score<GOAL and k.act in ["desk","roam"])):
		if k.act=="desk":leave_chair(i,"roam");return
		if k.act=="roam":begin_errand(i,"kiosk" if hand[i]=="coin" else "change")
		return
	if relay and cover>=0 and hand[i]=="":
		if i==cover and k.act=="desk":return
		if i==plan_pc:bot_pc(i,dt);return
		if i==plan_tv and slot[i]<0 and k.dest!="tv" and k.act not in ["rise","putpad","sit","approach"]:
			go(i,"tv");return
		if i==plan_tv and (k.dest=="tv" or slot[i]>=0):return
	if k.act=="computer":leave_chair(i,"roam");return
	if k.act=="to_pc":settle(i)
	super.think_kid(i,dt)
func judge(i,id,live):
	var prior=kids[i].score if i>=0 and i<3 else 0
	var had_coin=i>=0 and i<3 and hand[i]=="coin"
	if not super.judge(i,id,live):return false
	if had_coin:coins+=1
	buyer[i]=-1;lost_joy[i]=mini(6,prior)
	if i==suspect and reporter>=0 and time<claim_until and CLAIMS[claim_id]==id:
		var back=lost_joy[reporter]
		if back>0:
			super.credit(reporter,back);tips[reporter+1]="家长查实了，返还 %d 点上次被扣的快乐。"%back
		lost_joy[reporter]=0;reporter=-1;suspect=-1
	if i in [giver,taker]:cancel_pass()
	if i==cover:close_window()
	return true
func release_player(i):
	if i in [giver,taker]:cancel_pass()
	if i==cover:close_window()
	if kids[i].act in ["coinwalk","shopwalk","take_coin","buy_ice"]:settle(i)
	super.release_player(i)
func pass_tick():
	if giver<0:return
	if not accepting:
		if time-offered_at>=OFFER or not can_meet(giver,taker):cancel_pass()
		elif not humans[taker] and time-offered_at>=.55:accept_pass()
		return
	if not crossed and time-pass_at>=CONTACT:
		if hand[giver]!="ice" or hand[taker]!="":cancel_pass();return
		buyer[taker]=buyer[giver];buyer[giver]=-1
		hand[taker]="ice";left_bites[taker]=left_bites[giver]
		hand[giver]="";left_bites[giver]=0;crossed=true
	if time-pass_at>=RELEASE:cancel_pass()

func close_window():
	cover=-1;tv_team=0;game_team=0;until=0.;next_cover=time+8.;pen_seconds.fill(0.)
func cover_tick(dt):
	if cover>=0 and time>=until:close_window()
	if cover<0 and time<next_cover:return
	for i in 3:
		var writing=kids[i].act=="desk" and absf(wrapf(yaw[i+1]-layout.desks[station[i]].get_euler().y,-PI,PI))<1.2
		if gestures[i+1][0]=="wipe" and time-gestures[i+1][1]<.75:writing=false
		pen_seconds[i]=pen_seconds[i]+dt if writing else 0.
	# If a CPU started covering before the human reached a desk, let the human
	# take that job. Never discard an already completed teammate's leg.
	if cover>=0:
		if humans[cover] or tv_team or game_team:return
		for i in 3:
			if humans[i] and pen_seconds[i]>=3.:
				cover=i;until=time+24.;choose_jobs();return
		return
	for seek_human in [true,false]:
		for i in 3:
			if bool(humans[i])==seek_human and pen_seconds[i]>=3.:
				cover=i;until=time+24.;choose_jobs();return
func credit(i,n):
	super.credit(i,n)
	if errands and n==12 and kids[i].act=="ice":
		var runner=buyer[i];buyer[i]=-1
		if runner>=0 and runner!=i:
			super.credit(runner,8);super.credit(i,4);deliveries+=1
			tips[runner+1]="冰棍送到了，跑腿加 8 快乐。"
			tips[i+1]="同伴买的冰棍，分享再加 4 快乐。"
	if not relay or cover<0 or i==cover or time>=until:return
	if kids[i].act in ["tv","sofa","ice"] and n in [5,8]:tv_team|=1<<i
	elif kids[i].act in ["computer","game"] and n in [4,15]:game_team|=1<<i
	else:return
	for t in 3:
		if not (tv_team&(1<<t)):continue
		for j in 3:
			if j!=t and game_team&(1<<j):
				combos+=1
				for kid in 3:super.credit(kid,10)
				close_window();return
func step(dt):
	if winner!="":return
	super.step(dt)
	if winner!="":return
	pass_tick()
	if errands:
		for i in 3:errand_tick(i,dt)
	if relay:cover_tick(dt)
func snapshot(r):
	var s=super.snapshot(r)
	var hint=0;var peer=-1
	if r>=0:
		if r==taker and not accepting:hint=2;peer=giver
		elif r==giver and not accepting:hint=3;peer=taker
		elif giver<0 and hand[r]=="ice":
			peer=pass_target(r);hint=1 if peer>=0 else 0
	var share=r>=0 or winner!=""
	s.party=PackedInt32Array([int(relay),cover if share else -1,ceili(maxf(0.,until-time)) if share else 0,tv_team if share else 0,game_team if share else 0,combos if share else 0,hint,peer,ceili(maxf(0.,next_cover-time)) if share else 0,plan_tv if share and cover>=0 else -1,plan_pc if share and cover>=0 else -1])
	var hear=r==-1 and reporter>=0 and time<claim_until
	var can_talk=r>=0 and not resting() and s.near_parent and free_action(r) and slot[r]<0 and time-last_claim[r]>=25. and (reporter<0 or time>=claim_until)
	s.claim=PackedInt32Array([reporter if hear else -1,suspect if hear else -1,claim_id if hear else -1,int(can_talk)])
	s.errand=PackedInt32Array([int(errands),coins,sold,deliveries if share else 0])
	return s
