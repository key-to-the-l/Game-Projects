extends RefCounted

const NAMES = ["姐姐", "大宝", "小宝"]
const LABEL = {"tv":"看电视", "ice":"吃雪糕", "game":"玩游戏"}
const POINTS = {"pan":Vector2(232,307), "ice":Vector2(123,331), "tv":Vector2(452,367), "game":Vector2(604,427), "desk":Vector2(796,365), "balcony":Vector2(167,497), "kitchen":Vector2(203,356), "lounge":Vector2(514,392), "study":Vector2(803,414)}
const GOAL = 60
# Parent stamina, after the teacher's SkillEnergy in Worst Class Ever (see 参考作老师体力设定.md).
# Catches are unlimited; each one is paid for. Housework and rest pay it back.
const STAMINA_MAX = 100.0
const DRAIN = 1.0          # per second while awake and on duty
const CATCH_COST = 8.0     # catch red-handed
const NAME_COST = 12.0     # accuse from evidence
const WRONG_COST = 30.0    # wrong child, or wrong activity
const RIGHT_GAIN = 10.0    # a correct catch is rewarded
const GRIEVANCE = 5.0      # a wrongly accused child cannot be accused again for this long
const LOW = 20.0
# Resting spots: per-second recovery while there, a bonus for finishing, and the minimum stay.
# cook: only while the egg is actually frying, like writing on the blackboard.
# sleep: slow, wake whenever you like. bath: fixed 10 s. work: out of the house 25 s, back full.
const REST = {"cook":{"rate":6.0,"bonus":12.0},"sleep":{"rate":4.0,"bonus":8.0,"settle":1.0,"rise":1.0},"bath":{"rate":6.0,"bonus":10.0,"done":10.0,"rise":.8},"work":{"rate":0.0,"bonus":100.0,"done":25.0}}
var kids = []
var humans = [false,false,false]
var parent_bot = true
var parent_name = "妈妈"
var p = Vector2.ZERO
var pdest = "pan"
var phase = "cook"
var egg = 0.0
var flipped = false
var window = 0.0
var cooldown = 0.0
var stamina = STAMINA_MAX
var rest = ""        # "", "sleep", "bath" or "work": where the parent is recovering
var rest_t = 0.0     # seconds spent in the current rest
var leaving = false  # getting up from bed / stepping out of the shower
var catches = 0
var mistakes = 0
var question = 0.0
var questioned = false
var stock = 3
var heat = 0.0
var time = 0.0
var limit = 360.0
var earned_total=[0,0,0]
var marked = ["","",""]
var winner = ""
var notice = "暑假作业摊好了。厨房传来锅铲声……"
var serial = 0
var sound = "start"
var bridge = 0.0
var decision = 0.0
var rng = RandomNumberGenerator.new()
var turn = 0
var tips = ["","","",""]

func _init():
	rng.randomize()
	p = POINTS.pan
	for i in 3:
		kids.append({"pos":seat("desk",i), "dest":"desk", "act":"desk", "score":0, "progress":0.0, "earned":false, "history":{}, "penalty":0.0, "cream":0.0, "used":false, "pulse":0.0, "think":0.5+i*1.1, "games":0, "shield":0.0})
		
func seat(place,i):
	return POINTS[place]+Vector2((i-1)*29, (i%2)*12)

func patrol_point(place): return POINTS[place]

func zone(v):
	# South wing of the 3D flat: hall, rooms either side, public corridor past the front door.
	if v.y>639:
		if v.y>1178: return "corridor"
		return "west" if v.x<445 else ("east" if v.x>655 else "hall")
	if v.x < 325: return "balcony" if v.y>432 else "kitchen"
	return "study" if v.x>714 else "lounge"

func say(msg,fx="tap"):
	notice = msg
	sound = fx
	serial += 1

# Space adapters let the same scoring and evidence rules run in both houses.
func parent_step(dt):
	if question<=0: p=p.move_toward(POINTS[pdest],dt*158)

func approach(i,goal,speed,dt):
	kids[i].pos=kids[i].pos.move_toward(goal,speed*dt)

func at_pan():
	return p.distance_to(POINTS.pan)<17

func visible_child(i):
	return zone(p)==zone(kids[i].pos) or kids[i].penalty>0

func close_to(i):
	return kids[i].penalty<=0 and zone(p)==zone(kids[i].pos) and p.distance_to(kids[i].pos)<=155

func playing(i):
	var a=kids[i].act
	if a=="game": return players_at("game").size()==2
	return a=="tv" or a=="ice"
func doing(i,activity):return kids[i].act==activity and playing(i)

func players_at(place):
	var arr=[]
	for i in 3:
		if kids[i].act==place: arr.append(i)
	return arr

func end_act(i):
	var k=kids[i]
	if k.earned and LABEL.has(k.act): k.history[k.act]=time
	if k.act=="game":
		bridge=0
		for other in kids:
			other.pulse=0.0
			if other!=k and other.act=="game" and other.earned:
				other.history["game"]=time
				other.earned=false
	k.earned=false
	k.progress=0.0
	k.pulse=0.0

func go(i,place):
	var k=kids[i]
	if k.penalty>0 or k.dest==place: return
	if place=="ice" and (stock==0 or kids.any(func(other): return other.dest=="ice")):
		tips[i+1]="冰箱空了" if stock==0 else "有人正在拿雪糕"
		return
	if place=="game" and kids.filter(func(other): return other.dest=="game").size()>=2:
		tips[i+1]="两个手柄都有人了"
		return
	end_act(i)
	k.dest=place
	k.act="walk"
	tips[i+1]=""

func credit(i,n):
	var k=kids[i]
	var before=k.score
	k.score=mini(GOAL,k.score+n)
	earned_total[i]+=k.score-before
func gain(i,n):
	var k=kids[i]
	credit(i,n)
	k.earned=true

func reset_cook():
	phase="cook"
	egg=0.0
	flipped=false
	window=0
	question=0.0

# The egg is plated: stamina bonus, and the cook is free to walk off.
func authorize():
	phase="inspect"
	questioned=false
	recover(REST.cook.bonus)
	pdest="lounge"
	say("蛋出锅了。"+parent_name+"放下锅铲，朝客厅走来！","steps")

func recover(n):
	stamina=minf(STAMINA_MAX,stamina+n)

func spend(n):
	stamina=maxf(0,stamina-n)

func resting():
	return rest!=""

# Children treat the parent as watching unless they are away, asleep, or busy at the pan.
func on_watch():
	return not resting() and not (phase=="cook" and at_pan())

# Catching is never rationed by turns: the parent only needs to be awake, out of a
# question, and able to pay for it.
func can_act(cost=CATCH_COST):
	return not resting() and question<=0 and stamina>=cost

# Housework and rest. Sleep and bath take a moment to settle into and get out of,
# and the parent cannot catch anyone meanwhile; work keeps them out of the house.
func begin_rest(kind):
	if resting() or question>0 or not REST.has(kind) or kind=="cook": return false
	rest=kind
	rest_t=0.0
	leaving=false
	match kind:
		"sleep": say(parent_name+"回卧室躺下了：“我眯一会儿，作业写完再叫我。”","steps")
		"bath": say("卫生间的门关上了，传来哗哗的水声。","steps")
		"work": say("门“咔嗒”一声锁上了。"+parent_name+"出门上班去了。","steps")
	return true

func end_rest():
	if not resting() or leaving or rest!="sleep": return
	if rest_t<float(REST[rest].get("settle",0.)): return
	leaving=true
	rest_t=0.0

func finish_rest(done):
	var kind=rest
	if kind in ["sleep","work"] and (done or kind=="sleep"): recover(REST[kind].bonus)
	rest=""
	rest_t=0.0
	leaving=false
	pdest="lounge"
	match kind:
		"sleep": say(parent_name+"打着哈欠从卧室出来了。","steps")
		"bath": say("水声停了，"+parent_name+"擦着头发走出卫生间。","steps")
		"work": say("门锁转动——"+parent_name+"下班回来了！","steps")

func paid_challenge(_i,_activity):return false

func judge(i,activity,live):
	var confirmed=paid_challenge(i,activity)
	var cost=0. if confirmed else (CATCH_COST if live else NAME_COST)
	if not can_act(cost) or i<0 or i>2 or not close_to(i): return false
	var k=kids[i]
	if k.shield>0:
		tips[0]=NAMES[i]+"还委屈着呢，等一会儿再问。"
		return false
	var now_playing=doing(i,activity)
	if live and not now_playing: return false
	var correct=confirmed or now_playing or (not live and time-float(k.history.get(activity,-100.0))<=20.0)
	spend(cost)
	if correct:
		recover(RIGHT_GAIN)
		catches+=1
		end_act(i)
		k.history.clear()
		k.cream=0
		k.score=0
		k.penalty=8.0
		k.act="penalty"
		k.dest="balcony"
		k.pos=seat("balcony",i)
		marked[i]=activity
		say("%s被抓到%s。去阳台罚站！"%[NAMES[i],LABEL[activity]],"caught")
	else:
		spend(WRONG_COST)
		mistakes+=1
		k.shield=GRIEVANCE
		say("%s：你冤枉我了！（%s体力 -%d）"%[NAMES[i],parent_name,int(WRONG_COST)],"wrong")
	check_win()
	return correct

func check_win():
	if winner!="": return
	if not marked.has(""): winner="家长"
	elif kids.all(func(k): return k.score>=GOAL): winner="孩子"
	elif time>=limit: winner="平局"
	if winner!="": say("暑假日记写到了最后一页。","finish")

func action(role,cmd,arg=""):
	if winner!="": return
	if role==-1:
		if resting():
			if cmd=="wake": end_rest()
			return
		if cmd=="rest" and arg in ["sleep","bath","work"]:
			begin_rest(arg)
			return
		if cmd=="pan" and phase=="inspect" and at_pan():
			reset_cook()
			return
		if cmd=="pan" and phase=="cook":
			pdest="pan"
			if not at_pan(): return
			if not flipped and egg>=6:
				flipped=true
				say("滋啦——蛋翻面了！","pan")
			elif flipped and egg>=14: authorize()
		elif cmd=="move" and arg in ["lounge","study","kitchen","balcony","pan"]:
			if question<=0: pdest=arg
		elif cmd=="touch" and p.distance_to(POINTS.tv)<155:
			tips[0]="电视后盖："+("刚关过，烫手！" if heat>11 else ("还有点温。" if heat>0 else "凉的。"))
		elif cmd=="live" and arg.is_valid_int():
			var i=int(arg)
			if i in [0,1,2] and playing(i): judge(i,kids[i].act,true)
		elif cmd=="name":
			var parts=arg.split(":")
			if parts.size()==2 and parts[0].is_valid_int() and LABEL.has(parts[1]): judge(int(parts[0]),parts[1],false)
		return
	if role<0 or role>2: return
	var k=kids[role]
	if k.penalty>0 or k.act=="explain": return
	if cmd=="go" and arg in ["desk","tv","ice","game"]: go(role,arg)
	elif cmd=="pulse" and k.act=="game": k.pulse=3.4
	elif cmd=="wash" and k.act=="desk":
		k.cream=0
		tips[role+1]="纸巾擦干净了嘴角。"
	elif cmd=="ask" and k.score>=GOAL and not k.used and not resting() and question<=0 and not questioned:
		if not close_to(role):
			end_act(role)
			k.dest="follow"
			k.act="follow"
			tips[role+1]="拿着作业本去找"+parent_name+"。"
			return
		end_act(role)
		k.act="explain"
		k.dest="explain"
		k.used=true
		questioned=true
		question=4.0
		say("%s举手：%s，这道题怎么写？"%[NAMES[role],parent_name],"ask")
	elif cmd=="talk" and arg in ["去摸电视后盖！","我一直在写作业！","看他的嘴角！","我来打掩护！"]:
		say(NAMES[role]+"："+arg)

func step(dt):
	if winner!="": return
	time+=dt
	cooldown=maxf(0,cooldown-dt)
	question=maxf(0,question-dt)
	if question<=0: questioned=false
	heat=maxf(0,heat-dt)
	parent_step(dt)
	stamina_step(dt)
	if not resting() and phase=="cook" and at_pan():
		egg=minf(14.0 if flipped else 6.0,egg+dt)
	for i in 3:
		var k=kids[i]
		k.shield=maxf(0,k.shield-dt)
		k.cream=maxf(0,k.cream-dt)
		k.pulse=maxf(0,k.pulse-dt)
		if k.penalty>0:
			k.penalty=maxf(0,k.penalty-dt)
			if k.penalty<=0: go(i,"desk")
			continue
		if k.act=="explain":
			if question<=0: go(i,"desk")
			continue
		if k.act=="follow":
			if resting() or questioned: go(i,"desk")
			else:
				approach(i,p,195,dt)
				if close_to(i):
					go(i,"desk")
					action(i,"ask")
			continue
		if k.act=="walk":
			approach(i,seat(k.dest,i),186,dt)
			if k.pos.distance_to(seat(k.dest,i))<1: k.act=k.dest
		elif k.act=="tv":
			watch_tick(i,dt)
		elif k.act=="ice":
			ice_tick(i,dt)
	var pair=players_at("game")
	if pair.size()==2:
		if kids[pair[0]].pulse>0 and kids[pair[1]].pulse>0: bridge+=dt
		if bridge>=10:
			for i in pair: gain(i,15)
			bridge=0
			for i in pair: tips[i+1]="过桥啦！两人各得 15 点快乐。"
	else: bridge=0
	for i in 3:
		if not humans[i]: think_kid(i,dt)
	if parent_bot: think_parent(dt)
	check_win()

func watch_tick(i,dt):
	heat=19
	var k=kids[i]
	k.progress+=dt
	if k.progress>=6:
		k.progress-=6
		k.games+=1
		gain(i,8 if k.games%3==0 else 5)
func ice_tick(i,dt):
	var k=kids[i]
	k.progress+=dt
	if k.progress>=4 and stock>0:
		stock-=1
		gain(i,12)
		k.cream=20
		go(i,"desk")

# Awake on duty: stamina drains. At the stove it comes back while the egg cooks;
# in bed or the shower it comes back faster; at work the parent is simply away.
func stamina_step(dt):
	if resting():
		var cfg=REST[rest]
		rest_t+=dt
		if leaving:
			if rest_t>=float(cfg.get("rise",0.)): finish_rest(false)
			return
		recover(float(cfg.rate)*dt)
		if cfg.has("done") and rest_t>=float(cfg.done):
			if cfg.has("rise") and rest=="bath":
				leaving=true
				rest_t=0.0
				recover(float(cfg.bonus))
			else: finish_rest(true)
		return
	if phase=="cook" and at_pan() and egg>0 and egg<(14.0 if flipped else 6.0): recover(REST.cook.rate*dt)
	else: spend(DRAIN*dt)

func think_kid(i,dt):
	var k=kids[i]
	k.think-=dt
	if k.think>0 or k.penalty>0 or k.act in ["explain","follow"]: return
	k.think=rng.randf_range(1.5,2.9)
	if k.act=="game": k.pulse=3.4
	var watched=on_watch()
	if k.score>=60 and not k.used and watched and close_to(i): action(i,"ask")
	if k.act=="walk": return
	if watched and close_to(i) and k.act!="desk" and rng.randf()<0.36:
		go(i,"desk")
		return
	if k.act=="desk" and watched and rng.randf()<0.72: return
	var waiting=kids.filter(func(other): return other.dest=="game")
	if waiting.size()==1 and waiting[0]!=k and (humans.has(true) or rng.randf()<0.7):
		go(i,"game")
		return
	if k.act=="game" and waiting.size()==2:
		if k.score>=60 and waiting.all(func(other): return other.score>=60): go(i,"desk")
		return
	if k.act=="game" and rng.randf()<0.65: return
	if k.act=="tv" and (k.progress>0.2 and rng.randf()<0.90): return
	if k.act=="ice": return
	if k.score>=60:
		if k.act!="desk": go(i,"desk")
		return
	var choice=rng.randf()
	go(i,"ice" if stock>0 and choice<0.22 else ("game" if choice<0.52 else "tv"))

func think_parent(dt):
	decision-=dt
	if decision>0: return
	decision=rng.randf_range(1.25,2.25)
	if resting():
		if rest=="sleep" and stamina>=STAMINA_MAX*.95: end_rest()
		return
	# Tired: back to the stove. Cook until the egg is out, then patrol.
	if phase=="cook" or stamina<LOW:
		pdest="pan"
		if not at_pan(): return
		if phase=="inspect": reset_cook()
		action(-1,"pan")
		return
	# Only use things this parent can see: activity at close range, or cream on a face.
	var order=[0,1,2]
	order.sort_custom(func(a,b): return marked[a]=="" and marked[b]!="")
	for i in order:
		if not close_to(i): continue
		if playing(i) and can_act(CATCH_COST) and rng.randf()<0.53:
			action(-1,"live",str(i))
			return
		if kids[i].cream>0 and can_act(NAME_COST) and rng.randf()<0.5:
			action(-1,"name",str(i)+":ice")
			return
	if not POINTS.has(pdest) or p.distance_to(patrol_point(pdest))<8:
		turn+=1
		pdest=["study","kitchen","lounge"][turn%3]

func snapshot(role):
	var out=[]
	for i in 3:
		var k=kids[i]
		var visible=role>=0 or visible_child(i)
		out.append({"pos":k.pos if visible else Vector2(-900,-900), "act":k.act if visible else "hidden", "near":close_to(i), "live":close_to(i) and playing(i),"cream":k.cream>0 and visible, "score":k.score if role>=0 or winner!="" else -1, "used":k.used if role>=0 else false,"penalty":ceil(k.penalty),"prog":k.progress if role>=0 else 0.0,"pulse":k.pulse if role>=0 else 0.0})
	var away=rest in ["bath","work"] and not leaving
	return {"kids":out,"parent":Vector2(-900,-900) if away and role>=0 else p,"name":parent_name,"phase":phase,"egg":egg if role==-1 else 0,"flipped":flipped,"window":window if role==-1 else 0,"cool":cooldown if role==-1 else 0,"stamina":snappedf(stamina,.1) if role==-1 else (-1.0 if stamina>=LOW else 0.0),"rest":rest,"rest_t":rest_t,"leaving":leaving,"shield":kids.map(func(k):return k.shield>0),"question":question,"asked":questioned,"marked":marked.duplicate(),"totals":PackedInt32Array(earned_total) if winner!="" else PackedInt32Array(),"stock":stock if role>=0 or zone(p)=="kitchen" else -1,"bridge":bridge if role>=0 else 0,"time":ceili(maxf(0,limit-time)),"win":winner,"msg":notice,"sn":serial,"fx":sound,"tip":tips[role+1]}
