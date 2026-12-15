extends Node3D
# Every sound is placed where it is made and fired by the contact that makes it.
# Adjacent server-time samples are compared, so a contact plays exactly once even if
# a network snapshot skips the frame on which it happened.
const M=preload("res://three/metrics.gd")
const LEVEL={"whistle":-10.,"tape_key":-10.,"write":-13.,"page":-13.,"paper":-15.,"chair":-9.,"chair_up":-11.,"open":-9.,"close":-10.,"bite":-9.,"chew":-11.,"button":-15.,"take":-17.,"put":-12.,"step1":-9.,"step2":-9.,"step3":-7.,"step4":-10.,"ignite":-5.,"knob":-9.,"crack":-7.,"shell":-8.,"egg_in":-6.,"flip_sizzle":-6.,"scrape1":-9.,"scrape2":-9.,"scrape3":-15.,"metal":-13.,"plate":-8.,"tv_on":-14.,"tv_off":-17.,"curtain":-10.,"yawn":-8.,"door":-6.,"lock":-9.,"keys":-11.}
const LOOPS={"landline":["landline",-8.,4.2,9.,10.],"tape":["cassette_side_a",-9.,3.5,7.,8.],"fan":["fan_motor",-17.,2.4,1.8,1.],"outside":["courtyard",-17.,4.6,.6,.5],"cartoon":["../afternoon/paper_swallow",-17.,1.4,3.,7.],"fry":["fry_loop",-8.,2.6,5.,1.4],"hum":["tv_hum",-24.,1.2,6.,6.],"game":["game_loop",-19.,1.5,8.,8.],"snore":["snore",-17.,1.6,.7,2.],"shower":["shower",-12.,2.4,2.,2.]}
const MASTER=5. # overall level of the room mix
var bank={}
var voices=[]
var memory=[]
var world=[]
var turn=0
var loops={}
var door_memory=[]
var ear_at=Vector3.ZERO
var acoustics
var tv_was=false
var rest_was=""
var leave_was=false
var yawned=-10.
var history=[] # recent [actor, sound] pairs; -1 is the room itself
func setup():
	for k in LEVEL: bank[k]=load("res://three/sound/"+k+".wav")
	for i in 4:
		var layers=[]
		for j in 3: layers.append(player(1.55,9.))
		voices.append(layers)
	for j in 5: world.append(player(1.8,12.))
	for id in LOOPS:
		var cfg=LOOPS[id]
		var s:AudioStreamWAV=load("res://three/sound/"+cfg[0]+".wav")
		s.loop_mode=AudioStreamWAV.LOOP_FORWARD
		s.loop_begin=0
		s.loop_end=int(s.get_length()*s.mix_rate)
		var p=player(cfg[2],16.)
		p.stream=s
		loops[id]={"node":p,"gain":0.}
	reset()
func player(unit,reach):
	var v=AudioStreamPlayer3D.new()
	add_child(v)
	v.unit_size=unit
	v.max_distance=reach
	return v
func reset():
	memory.clear();door_memory.clear()
	history.clear()
	tv_was=false
	rest_was=""
	leave_was=false
	yawned=-10.
	for vs in voices:
		for p in vs: p.stop()
		memory.append({"act":"","age":0.,"evt":"","ea":0.,"idx":0,"stride":0.,"last":Vector3.ZERO})
	for p in world: p.stop()
	for id in loops:
		loops[id].gain=0.
		loops[id].node.stop()
func emit(p,i,key,pos,mute,pitch):
	history.append([i,key])
	if history.size()>120: history.pop_front()
	if mute: return
	p.global_position=pos
	p.stream=bank[key]
	p.pitch_scale=pitch
	p.volume_db=LEVEL[key]+MASTER+room_loss(pos)
	p.max_db=p.volume_db # never louder up close than the level it was mixed at
	p.play()
func sound_at(i,key,pos,mute,pitch=1.):
	var m=memory[i]
	m.idx+=1
	emit(voices[i][m.idx%3],i,key,pos,mute,pitch*(1.+.02*((m.idx+i)%5-2)))
func room_sound(key,pos,mute,pitch=1.):
	turn+=1
	emit(world[turn%world.size()],-1,key,pos,mute,pitch*(1.+.015*(turn%5-2)))
func update_actor(i,act,t,evt,et,pos,mouth,mute,_speed):
	var m=memory[i]
	if act=="hidden":
		m.act=act
		m.last=Vector3.ZERO
		return
	var new_act=m.act!=act
	var prev=m.age if not new_act else maxf(-.01,t-.09)
	var events=[]
	match act:
		"sit": events=[[.28,"chair"],[.68,"take"]]
		"rise": events=[[.12,"put"],[.29,"chair_up"]]
		"desk":
			events=[[floori(t/.87)*.87+.04,"write"]]
			if t>=15.:events=[]
		"tuck":events=[[.28,"paper"],[.82,"curtain"]]
		"untuck":events=[[.20,"curtain"],[1.05,"step2"]]
		"scoop": events=[[.10,"open"],[.53,"take"],[1.10,"close"]]
		"ice": events=[[.34,"bite"],[.48,"chew"]]
		"take_remote": events=[[.32,"take"]]
		"put_remote": events=[[.36,"put"]]
		"take_coin": events=[[.38,"metal"]]
		"buy_ice": events=[[.30,"metal"],[.43,"paper"]]
		"give_ice": events=[[.35,"paper"]]
		"game": events=[[.42,"take"]]
		"putpad": events=[[.37,"put"]]
		"explain": events=[[.24,"page"]]
	for e in events:
		if prev<float(e[0]) and t>=float(e[0]):
			sound_at(i,e[1],mouth if e[1] in ["bite","chew"] else pos+Vector3.UP*.60,mute)
	var sig=str(evt)
	var last=m.ea if sig==m.evt else maxf(-.01,et-.09)
	for e in {"fan":[[.18,"button"]],"phone":[[.18,"take"]],"whistle":[[.05,"whistle"]],"tape":[[.18,"tape_key"]],"press":[[.05,"button"]],"clicker":[[.05,"button"]],"panel":[[.10,"button"]],"wipe":[[.20,"paper"]],"touch":[[.20,"take"]],"warm":[[.18,"take"],[.32,"scrape1"]],"recoil":[[.17,"take"],[.29,"paper"]]}.get(evt[0],[]):
		if last<float(e[0]) and et>=float(e[0]): sound_at(i,e[1],pos+Vector3.UP*.8,mute)
	# Footfalls follow distance walked. An adult takes longer, heavier steps than a child.
	if m.last!=Vector3.ZERO:
		var d=pos.distance_to(m.last)
		if d<.5: m.stride+=d
		if m.stride>(.70 if i==3 else .48) and act in ["walk","roam","approach","escort","follow"]:
			sound_at(i,"step"+str(1+m.idx%4),pos+Vector3.UP*.05,mute,.84 if i==3 else 1.12)
			m.stride=0.
	m.last=pos
	m.age=t; m.act=act; m.evt=sig; m.ea=et
func fade(id,at,target,mute,dt):
	var cfg=LOOPS[id]
	var l=loops[id]
	l.gain=move_toward(l.gain,0. if mute else target,dt*(cfg[3] if target>l.gain else cfg[4]))
	var p:AudioStreamPlayer3D=l.node
	if l.gain<.004:
		if p.playing: p.stop()
		return
	p.global_position=at
	p.volume_db=cfg[1]+MASTER+linear_to_db(l.gain)+room_loss(at)
	p.max_db=p.volume_db
	if not p.playing: p.play()
# Where the parent is resting, the house hears it: snoring through the bedroom door,
# water through the bathroom wall, keys and the front door when they go out or come back.
func rest_sounds(view,layout,mute,dt):
	var kind:String=view.get("rest","")
	var leaving:bool=view.get("leaving",false)
	if kind!=rest_was:
		match kind:
			"sleep": room_sound("yawn",layout.bed+Vector3(0,.4,0),mute)
			"bath": room_sound("curtain",layout.shower+Vector3(0,1.2,-.45),mute)
			"work":
				room_sound("keys",layout.door+Vector3(0,1.2,-.3),mute)
				room_sound("door",layout.door+Vector3(0,1.0,0),mute,1.)
		if rest_was=="work":
			# Home again: key in the lock, the door, keys dropped by the hook.
			room_sound("lock",layout.door+Vector3(0,1.0,0),mute)
			room_sound("door",layout.door+Vector3(0,1.0,0),mute,.96)
			room_sound("keys",layout.door+Vector3(-.6,1.4,-.2),mute,1.05)
		rest_was=kind
	if leaving and not leave_was:
		if kind=="bath": room_sound("curtain",layout.shower+Vector3(0,1.2,-.45),mute,.95)
	leave_was=leaving
	fade("snore",layout.bed+Vector3(0,.4,.8),1. if kind=="sleep" and not leaving and float(view.get("rest_t",0.))>2. else 0.,mute,dt)
	fade("shower",layout.shower+Vector3(0,1.6,0),1. if kind=="bath" and not leaving else 0.,mute,dt)
	# A worn-out parent yawns now and then, loud enough for the children to notice.
	var t:float=float(view.get("stamp",0.))
	if kind=="" and float(view.get("stamina",1.))==0. and t-yawned>7.:
		yawned=t
		room_sound("yawn",view.get("parent_at",Vector3.ZERO)+Vector3(0,1.7,0),mute)
func room_loss(at):
	if acoustics==null or ear_at.distance_squared_to(at)<.08:return 0.
	var d=ear_at.direction_to(at)
	return 0. if acoustics.sight_ray(ear_at+d*.035,at-d*.105) else -9.
func summer_sounds(state,dt,mute,preview=false):
	const Places=preload("res://three/summer_calls.gd").SWITCHES
	fade("landline",Places.phone,1. if not preview and state[1]==1 else 0.,mute,dt)
	fade("tape",Places.tape,.42 if preview else float(state[6]>0),mute,dt)
	fade("fan",Places.fan,.50 if preview else float(state[5]>0),mute,dt)
	fade("outside",Vector3(5.41,1.6,11.45),.83,mute,dt)

func house_sounds(view,layout,ear,mute,dt):
	ear_at=ear;acoustics=layout
	var level=.68 if view.has("summer") and view.summer[6]>0 else 1.
	var music=loops.cartoon.node
	var starting=not music.playing
	fade("cartoon",layout.items.tv,level if view.tv_on else 0.,mute or not view.tv_on,dt)
	if not view.tv_on and music.playing:music.stop();loops.cartoon.gain=0.
	if starting and music.playing:music.seek(fmod(float(view.broadcast),24.))
	for j in layout.doors.size():
		var leaf=layout.doors[j];var now=[leaf.goal,leaf.fraction>.992]
		if door_memory.size()<=j:door_memory.append(now);continue
		var old=door_memory[j]
		if now[0]!=old[0]:room_sound("button" if now[0]>.5 else "lock",leaf.handle,mute,.86)
		if now[1] and not old[1]:room_sound("door",leaf.handle,mute,.90 if j==0 else 1.08)
		door_memory[j]=now
func update_room(view,stove,mute,dt):
	for c in stove.cues: room_sound(c[0],c[1],mute)
	fade("fry",stove.P,stove.sizzle,mute,dt)
	if view.tv_on!=tv_was:
		tv_was=view.tv_on
		room_sound("tv_on" if tv_was else "tv_off",stove.map.items.tv,mute)
	fade("hum",stove.map.items.tv,1. if view.tv_on else 0.,mute,dt)
	fade("game",stove.map.items.game,1. if view.game_on else 0.,mute,dt)
