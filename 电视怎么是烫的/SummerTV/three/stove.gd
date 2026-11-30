extends RefCounted
# The frying station: burner, pan, egg, carton, plate and the cook's two hand targets.
# Everything here is derived from the server snapshot, so every player sees the same
# egg in the same place, and hears each contact when the hand actually makes it.
const Space=preload("res://three/space.gd")
const EGG_IN=1.25   # seconds into the routine at which the cracked egg lands in the pan
const CRACK=2.0     # light the burner, crack the egg, drop the shell, pick up the spatula
const FLIP=1.0
const SERVE=1.3     # lift onto the plate, burner off, spatula down
const PERIOD=3.6    # while frying: nudge the edge, later give the pan a short shake
const REACH=.95
const BLADE=Vector3(0,.009,-.198)   # middle of the blade, seen from the gripping hand
var axes=Basis.IDENTITY
var map
var P:Vector3
var top=.938
var pan:Node3D
var egg:Node3D
var white_mat:StandardMaterial3D
var yolk:MeshInstance3D
var flame:MeshInstance3D
var knob:MeshInstance3D
var raw=[]
var shells=[]
var plated=[]
var slots=[]
var spatula:Node3D
var over:Basis
var handle:Vector3
var knob_at:Vector3
var rim:Vector3
var above:Vector3
var saucer:Vector3
var rest:Vector3
var d0:Vector3
var d1:Vector3
var d2:Vector3
var tending=false
var cook={"w":0.,"hold":false,"item":""}
var cues=[]
var sizzle=0.
var burning=false
var blade_at:Vector3
var last_sig=""
var last_age=0.
var last_u=0.

static func wave(t,a,b,c,d):
	return smoothstep(a,b,t)*(1.-smoothstep(c,d,t))
static func along(keys:Array,t:float)->Vector3:
	var out:Vector3=keys[0][1]
	for j in range(1,keys.size()):
		var a:float=keys[j-1][0]
		if t<=a: break
		out=(keys[j-1][1] as Vector3).lerp(keys[j][1],smoothstep(a,float(keys[j][0]),t))
	return out
static func tool_basis(dir:Vector3,roll:float)->Basis:
	return Basis.looking_at(dir,Vector3.UP).rotated(dir.normalized(),roll)
func hand_for(blade:Vector3,dir:Vector3)->Vector3:
	return blade-tool_basis(dir,0.)*BLADE

func setup(room,layout,maker):
	map=layout;axes=layout.cooker
	P=layout.pot
	pan=Node3D.new()
	room.add_child(pan)
	pan.basis=axes;pan.position=Vector3(P.x,top,P.z)
	for id in ["Pan","PanRim","PanHandle"]: room.get_node(id).reparent(pan)
	pan.get_node("Pan").hide()
	pan.get_node("PanRim").hide()
	maker.dressed_prop(maker.shape(pan,"box",Vector3.ZERO,Vector3.ONE,"444743"),"Skillet").name="FryingPan"
	egg=Node3D.new()
	room.add_child(egg)
	egg.position=P
	var white=room.get_node("FriedEgg")
	yolk=room.get_node("Yolk")
	white.reparent(egg)
	maker.dressed_prop(white,"EggWhite")
	yolk.reparent(egg)
	white_mat=StandardMaterial3D.new()
	white_mat.albedo_color=Color("fff3d6")
	white_mat.roughness=.45
	white_mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	white.material_override=white_mat
	# The underside browns in the pan; it faces up once the egg is turned.
	maker.shape(egg,"ball",Vector3(0,-.0055,0),Vector3(.112,.006,.102),"e3bd7e")
	maker.shape(egg,"ball",Vector3(-.006,-.010,-.004),Vector3(.046,.012,.046),"efd6a2")
	flame=room.get_node("Flame")
	var glow=StandardMaterial3D.new()
	glow.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.albedo_color=Color("6fb6ff")
	flame.material_override=glow
	knob=room.get_node("StoveKnob0")
	maker.shape(knob,"box",Vector3(0,.0095,-.009),Vector3(.004,.002,.016),"4a4f48")
	for i in 6: raw.append(room.get_node("RawEgg"+str(i)))
	var dish=room.get_node("ShellSaucer")
	saucer=dish.position+Vector3.UP*.035
	for i in 4:
		var bit=maker.shape(room,"ball",dish.position+Vector3(cos(i*1.9)*.022,.012+i*.003,sin(i*1.9)*.02),Vector3(.036,.020,.030),"e9c9a2")
		bit.rotation=Vector3(.5*i,1.1*i,.3)
		shells.append(bit)
	for i in 5:
		var slot=layout.plate+Vector3(cos(i*2.2)*.038*minf(i,1),.007+i*.005,sin(i*2.2)*.038*minf(i,1))
		slots.append(slot)
		var done=maker.pivot(room,slot)
		maker.dressed_prop(maker.shape(done,"ball",Vector3.ZERO,Vector3(.125,.014,.115),"fff3d6"),"EggWhite")
		maker.shape(done,"ball",Vector3(0,.0055,0),Vector3(.112,.006,.102),"e3bd7e")
		maker.shape(done,"ball",Vector3(.006,.010,-.004),Vector3(.046,.012,.046),"efd6a2")
		done.rotation.y=i*1.3
		plated.append(done)
	rest=P+axes*Vector3(.385,.925-P.y,.20)
	d0=axes*Vector3(-.55,-.34,-.70).normalized()
	d1=axes*Vector3(.35,-.30,-.60).normalized()
	d2=axes*Vector3(0,-.03,-1).normalized()
	spatula=maker.pivot(room,rest)
	maker.spatula_mesh(spatula)
	spatula.basis=tool_basis(d2,0.)
	over=Basis(Vector3(d0.x,0,d0.z).normalized(),PI)
	handle=P+axes*Vector3(-.313,.022,0)
	knob_at=knob.position+Vector3(0,.03,0)
	rim=P+axes*Vector3(.105,.012,.105)
	above=P+axes*Vector3(.02,.12,.02)

func cue(key,at): cues.append([key,at])
func update(view,t,dt):
	cues.clear()
	var g=view.gesture
	var age:float=t-float(g[1])
	var cooking:bool=view.phase=="cook"
	var cracking:bool=cooking and g[0]=="crack" and age<CRACK
	var flipping:bool=cooking and g[0]=="flip" and age<FLIP
	var serving:bool=not cooking and g[0]=="serve" and age<SERVE
	var flipped:bool=view.flipped or not cooking
	# Hands stay on the pan while the cook stands at the stove and it is roughly in front
	# of them. Glance at the door and they keep working; turn away and they come along.
	var q:Vector2=Space.flat(view.parent)
	var away:Vector2=Vector2(P.x,P.z)-q
	var face:float=atan2(-away.x,-away.y) if away.length()>.05 else 0.
	var turn:float=absf(wrapf(float(view.yaw[0])-face,-PI,PI))
	if serving: tending=true
	elif not cooking or away.length()>REACH: tending=false
	else: tending=turn<(1.36 if tending else 1.08)
	var w:float=move_toward(float(cook.w),1. if tending else 0.,dt*4.5)
	var in_pan:bool=cooking and (view.pan_egg or (cracking and age>=EGG_IN))
	var has_tool:bool=(cooking and view.burner and (not cracking or age>=1.93)) or (serving and age<1.22)
	var u:float=fmod(t,PERIOD)
	var idle:bool=in_pan and not cracking and not flipping
	# --- pan, burner, knob ---
	var shake:float=.012*sin((u-1.7)*TAU*3.3)*wave(u,1.7,1.8,2.2,2.3)*w if idle else 0.
	pan.position=Vector3(P.x,top,P.z)+axes.x*shake
	pan.basis=axes*Basis(Vector3.BACK,-.09*wave(age,.15,.30,.60,.80) if flipping else 0.)
	var turned:float=0.
	if cracking: turned=smoothstep(.30,.46,age)
	elif cooking and view.burner: turned=1.
	elif serving: turned=1.-smoothstep(.60,.74,age)
	knob.rotation.y=axes.get_euler().y-turned*PI*.5
	burning=(cooking and view.burner and (not cracking or age>=.40)) or (serving and age<.70)
	flame.visible=burning
	flame.scale=Vector3.ONE*(1.+.05*sin(t*31.)+.03*sin(t*17.))
	# --- hands ---
	var hover:Vector3=P+axes*Vector3(.085,.045,.070)
	var blade:Vector3=hover
	var peek:float=0.
	var dir:Vector3=d0
	var roll:float=0.
	var left:Vector3=handle+axes*Vector3(shake,0,0)
	var right:Vector3
	var item:String="spatula" if has_tool else ""
	var split:float=0.
	var free:float=-1.  # >=0: the right hand follows this point instead of a blade target
	var free_at:Vector3
	var stretch:float=0. # leaning in for the carton and the saucer at the back of the counter
	if cracking:
		stretch=maxf(wave(age,.15,.40,.60,.85),wave(age,1.30,1.52,1.68,1.93))
		var take:Vector3=raw[int(view.served)%6].position+axes*Vector3(0,.04,.02)
		free_at=along([[0.,P+axes*Vector3(.20,.16,.26)],[.45,take],[.80,rim+axes*Vector3(0,.065,.02)],[.86,rim+axes*Vector3(0,.035,.02)],[.94,rim+axes*Vector3(0,.07,.02)],[1.10,above+axes*Vector3(0,.035,.02)],[1.30,above+axes*Vector3(0,.045,.02)],[1.62,saucer+axes*Vector3(0,.02,.02)],[1.93,rest],[CRACK,hand_for(hover,d0)]],age)
		free=1.
		left=along([[0.,P+axes*Vector3(-.22,.15,.26)],[.28,knob_at],[.50,knob_at],[.90,handle]],age)
		dir=d2.slerp(d0,smoothstep(1.93,CRACK,age))
		if age>=.45 and age<1.10: item="egg"
		elif age>=1.10 and age<1.60:
			item="shell"
			split=smoothstep(1.10,1.28,age)
	elif flipping:
		blade=along([[0.,blade],[.28,P+axes*Vector3(0,.001,0)],[.50,P+axes*Vector3(0,.076,0)],[.72,P+axes*Vector3(-.02,.04,0)],[FLIP,blade]],age)
		roll=PI*smoothstep(.50,.72,age)*(1.-smoothstep(.76,.96,age))
	elif serving:
		var slot:Vector3=slots[(int(view.served)-1)%5]
		blade=along([[0.,blade],[.25,P+axes*Vector3(0,.001,0)],[.50,P+axes*Vector3(0,.06,0)],[.85,slot+Vector3(0,.06,0)],[.97,slot+Vector3(0,.012,0)]],age)
		dir=d0.slerp(d1,smoothstep(.50,.85,age))
		roll=.5*wave(age,.86,.95,.97,1.05)
		if age>.97:
			free=1.
			free_at=hand_for(blade,d1).lerp(rest,smoothstep(.97,1.22,age))
			dir=d1.slerp(d2,smoothstep(.97,1.22,age))
		left=along([[0.,handle],[.30,handle],[.58,knob_at],[.78,knob_at],[1.1,P+axes*Vector3(-.22,.15,.26)]],age)
	elif idle:
		# Tending: slip the blade under the edge and lift it to look, shake the pan loose,
		# then push the spreading white back in.
		var edge:Vector3=P+axes*Vector3(.045,.004,.035)
		blade=along([[0.,hover],[.30,edge],[.50,edge+axes*Vector3(-.005,.020,-.005)],[.75,edge],[1.05,hover],[2.45,hover],[2.75,P+axes*Vector3(-.035,.006,.085)],[3.02,P+axes*Vector3(.025,.006,.095)],[3.32,hover]],u)+Vector3(0,.003*sin(t*2.1),0)
		peek=wave(u,.30,.50,.55,.75)
	right=free_at if free>=0. else hand_for(blade,dir)
	blade_at=right+tool_basis(dir,0.)*BLADE
	cook={"w":w,"face":face,"left":left,"right":right,"item":item,"dir":dir,"roll":roll,"split":split,"hold":has_tool and not serving,"busy":cracking or flipping or serving,"lean":.10+.13*stretch}
	# --- egg ---
	var show:bool=in_pan or (cracking and age>=1.12) or (serving and age<.97)
	egg.visible=show
	if show:
		var at:Vector3=P+axes*Vector3(shake*.6,0,0)
		var turn_egg:Basis=over if flipped else Basis.IDENTITY
		var size:float=1.
		if cracking and age<EGG_IN:
			var fall:float=smoothstep(1.12,EGG_IN,age)
			at=(above-Vector3(0,.02,0)).lerp(P,fall)
			size=lerpf(.35,1.,fall)
		elif flipping and age<.72:
			var spin:float=PI*smoothstep(.50,.72,age)
			turn_egg=Basis(Vector3(d0.x,0,d0.z).normalized(),spin)
			if age>=.28: at=(blade_at+Vector3(0,.007,0)).lerp(P,smoothstep(.62,.72,age))
		elif serving and age>=.25:
			at=(blade_at+Vector3(0,.007,0)).lerp(slots[(int(view.served)-1)%5],smoothstep(.88,.97,age))
		if peek>0.: turn_egg=Basis(Vector3(d0.z,0,-d0.x).normalized(),.15*peek)*turn_egg
		egg.transform=Transform3D(turn_egg.scaled(Vector3.ONE*size),at+Vector3(0,.006*peek,0))
		var set_white:float=1. if flipped else smoothstep(0.,.4,float(view.sear))
		white_mat.albedo_color=Color("fbf3dc").lerp(Color("fff3d6"),set_white)
		white_mat.albedo_color.a=lerpf(.55,1.,set_white)
		yolk.visible=not flipped or (flipping and age<.61)
	# --- counter props ---
	var count:int=int(view.served)
	for i in 5: plated[i].visible=i<mini(5,count-int(serving and age<.97))
	var cracked:int=count+int(cooking and (view.pan_egg or (cracking and age>=1.62)))
	for i in 4: shells[i].visible=i<cracked
	var taken:int=count+int(cooking and view.burner and (not cracking or age>=.45))
	for i in 6: raw[i].visible=i>=taken-6*(count/6)
	spatula.visible=not has_tool
	# --- sound cues: each fires once, when its contact happens ---
	if in_pan: sizzle=lerpf(1.,.62,float(view.sear))
	elif serving: sizzle=.62*(1.-smoothstep(.2,1.,age))
	else: sizzle=.05 if burning else 0.
	var sig:String=str(g[0])+str(g[1])
	var before:float=last_age
	if sig!=last_sig: before=-.01 if age<.6 else age
	var list=[]
	if g[0]=="crack" and cooking: list=[[.10,"ignite",knob_at],[.86,"crack",rim],[1.12,"shell",above],[EGG_IN,"egg_in",P],[1.62,"take",saucer],[1.93,"take",rest]]
	elif g[0]=="flip" and cooking: list=[[.10,"scrape2",P],[.72,"flip_sizzle",P]]
	elif g[0]=="serve" and not cooking: list=[[.08,"scrape1",P],[.66,"knob",knob_at],[.97,"plate",map.plate],[1.22,"put",rest]]
	for e in list:
		if before<float(e[0]) and age>=float(e[0]) and (w>.5 or e[1] in ["egg_in","flip_sizzle"]): cue(e[1],e[2])
	if idle and w>.6:
		if last_u<.28 and u>=.28: cue("scrape3",P)
		if last_u<2.74 and u>=2.74: cue("metal",P)
	last_sig=sig
	last_age=age
	last_u=u
