extends Node3D

const CREAM = "f6ecd1"
var actors
var rotor: Node3D
var cage: Node3D
var handset: Node3D
var reels=[]
var phone_light:StandardMaterial3D
var tape_light:StandardMaterial3D
var fan_light:StandardMaterial3D
var motor_speed=0.
var summer: Node3D
var living: OmniLight3D
var tv_light: OmniLight3D
var balcony: OmniLight3D
var sunlamp: OmniLight3D
var porch: OmniLight3D
var shadow_material:ShaderMaterial
var shadows=[]
var lamp_materials=[]

func block(parent,pos,size,col):
	return actors.shape(parent,"box",pos,size,col)

func ball(parent,pos,size,col):
	return actors.shape(parent,"ball",pos,size,col)

func dot(parent,pos,size,col):
	var bulb=ball(parent,pos,size,col)
	var mat=bulb.material_override.duplicate()
	bulb.material_override=mat
	mat.emission_enabled=true
	mat.emission=Color(col)
	return mat

func rod(parent,a,b,radius,col):
	var d=b-a
	var part=block(parent,(a+b)*.5,Vector3(radius,radius,d.length()),col)
	part.basis=Basis.looking_at(d.normalized(), Vector3.FORWARD if absf(d.normalized().y)>.95 else Vector3.UP).scaled_local(part.scale)
	return part

func rim(parent,pos,radius,wire,col):
	var shape=TorusMesh.new()
	shape.inner_radius=radius-wire
	shape.outer_radius=radius+wire
	shape.rings=40
	shape.ring_segments=6
	var n=MeshInstance3D.new()
	n.mesh=shape
	n.material_override=actors.material(col)
	parent.add_child(n)
	n.position=pos
	n.rotation.z=PI/2
	return n

func build_fan():
	var base=actors.pivot(self,Vector3(3.76,0,5.72))
	base.name="海风牌落地扇"
	ball(base,Vector3(0,.033,0),Vector3(.40,.067,.345),"658a80")
	ball(base,Vector3(0,.053,0),Vector3(.353,.042,.30),"b5caaa")
	block(base,Vector3(0,.39,0),Vector3(.045,.69,.045),"688e81")
	block(base,Vector3(.019,.45,0),Vector3(.019,.30,.029),"d6e3cc")
	block(base,Vector3(.031,.61,0),Vector3(.101,.20,.107),"527975")
	for i in 3:
		block(base,Vector3(.088,.549+.038*i,0),Vector3(.018,.024,.071),"d76238" if i==0 else CREAM)
	fan_light=dot(base,Vector3(.089,.673,0),Vector3(.02,.02,.02),"ffe996")
	cage=actors.pivot(base,Vector3(0,.879,0))
	ball(cage,Vector3(-.035,0,0),Vector3(.245,.16,.159),"6b9e96")
	block(cage,Vector3(-.06,.083,0),Vector3(.018,.04,.018),CREAM)
	for radius in [.085,.151,.231]: rim(cage,Vector3(.133,0,0),radius,.0032,"c3d1b2")
	rim(cage,Vector3(.075,0,0),.234,.005,"44796f")
	for j in 20:
		var v=Vector3(0,cos(j*TAU/20),sin(j*TAU/20))
		rod(cage,Vector3(.142,0,0)+v*.04,Vector3(.133,0,0)+v*.23,.004,"afc8b7")
		rod(cage,Vector3(.133,0,0)+v*.23,Vector3(.075,0,0)+v*.235,.004,"aabeb2")
	rotor=actors.pivot(cage,Vector3(.089,0,0))
	for j in 3:
		var shaft=actors.pivot(rotor,Vector3.ZERO)
		shaft.rotation.x=j*TAU/3
		var blade=ball(shaft,Vector3(0,.117,0),Vector3(.026,.197,.104),"388787")
		blade.rotation.x=.36
	ball(cage,Vector3(.14,0,0),Vector3(.043,.106,.106),"d8d9b7")
	ball(cage,Vector3(.16,0,0),Vector3(.015,.067,.067),"4a9382")
	for j in 3: block(cage,Vector3(.17,(j-1)*.009,0),Vector3(.003,.003,.038-j*.005),CREAM)

func build_phone():
	var base=actors.pivot(self,Vector3(-.25,.730,1.97))
	base.name="家用按键电话"
	block(base,Vector3(0,.04,0),Vector3(.262,.071,.204),"56897b")
	block(base,Vector3(0,.075,0),Vector3(.256,.024,.195),"a8c8b0")
	for j in 12:
		var key=Vector3((j%3-1)*.038,.093,.002+floorf(j/3.)*.023)
		block(base,key,Vector3(.031,.013,.017),"e1714b" if j==11 else CREAM)
		block(base,key+Vector3.UP*.007,Vector3(.008,.001,.004),"775a42")
	for i in 3: block(base,Vector3(.093,.089,.036+i*.012),Vector3(.045,.006,.007),"395f55")
	phone_light=dot(base,Vector3(-.089,.091,.044),Vector3(.018,.012,.018),"ff5531")
	handset=actors.pivot(base,Vector3(0,.121,-.05))
	block(handset,Vector3.ZERO,Vector3(.222,.037,.054),"749f89")
	block(handset,Vector3(0,.014,0),Vector3(.196,.017,.048),"abcbb6")
	for side in [-1,1]:
		ball(handset,Vector3(side*.105,0,0),Vector3(.086,.071,.085),"90bba4")
	for j in 22:
		var t=j/21.
		var pos=Vector3(-.132-.08*sin(t*PI),.083-.064*sin(t*PI),-.052+.136*t)
		ball(base,pos,Vector3(.014,.015,.014),"42675f" if j%2 else "74917f")

func build_stereo():
	var base=actors.pivot(self,Vector3(7.035,.620,6.33))
	base.name="双喇叭收录机"
	block(base,Vector3(0,.132,0),Vector3(.16,.261,.512),"353844")
	block(base,Vector3(-.083,.13,0),Vector3(.012,.245,.496),"8a8882")
	for side in [-1,1]:
		var at=Vector3(-.092,.116,side*.164)
		ball(base,at,Vector3(.012,.147,.147),"202834")
		rim(base,at,.074,.0045,"c1b697")
		rim(base,at+Vector3.LEFT*.005,.052,.004,"515461")
		ball(base,at+Vector3.LEFT*.006,Vector3(.018,.056,.056),"424354")
		for j in range(-4,5):
			block(base,at+Vector3(-.013,.014*j,0),Vector3(.003,.003,.143-.003*j*j),"1b2331")
		block(base,Vector3(0,.297,.158*side),Vector3(.022,.085,.016),"302d32")
	block(base,Vector3(0,.339,0),Vector3(.022,.017,.33),"302d32")
	rod(base,Vector3(.046,.263,-.19),Vector3(.046,.55,.143),.006,"e7d1ac")
	block(base,Vector3(-.092,.11,0),Vector3(.012,.109,.167),"302d38")
	block(base,Vector3(-.099,.11,0),Vector3(.006,.074,.145),"c88a5f")
	block(base,Vector3(-.102,.11,0),Vector3(.004,.045,.133),"252734")
	for side in [-1,1]:
		var hub=actors.pivot(base,Vector3(-.108,.11,side*.041))
		reels.append(hub)
		rim(hub,Vector3.ZERO,.013,.003,CREAM)
		for n in 3:
			var tooth=block(hub,Vector3.ZERO,Vector3(.004,.023,.003),CREAM)
			tooth.rotation.x=n*PI/3
	block(base,Vector3(-.093,.22,0),Vector3(.012,.037,.417),"202837")
	for j in 32:
		block(base,Vector3(-.101,.22,(j-16)*.012),Vector3(.002,.01 if j%4 else .023,.003),"dbc8a7")
	block(base,Vector3(-.103,.22,-.063),Vector3(.007,.032,.004),"f34d31")
	tape_light=dot(base,Vector3(-.099,.219,.218),Vector3(.015,.016,.016),"ff5e27")
	for j in 6: block(base,Vector3(-.035,.27,(j-2.5)*.033),Vector3(.072,.023,.028),"c64333" if j==5 else CREAM)
	# Three plastic cassette cases on the shelf, with their own coloured labels.
	for j in 3:
		var center=Vector3(-.079,.012+j*.023,-.309)
		block(base,center,Vector3(.119,.021,.082),["1e3244","ae423c","257a78"][j])
		block(base,center+Vector3(-.060,0,0),Vector3(.002,.012,.071),CREAM)

func decorate_kids():
	# Give the siblings distinct silhouettes even from behind, while staying
	# within the shoulder and head volumes used by the door clearance tests.
	var sister=actors.members[0].head
	for side in [-1,1]:
		var ribbon=actors.pivot(sister,Vector3(.239*side,.078,.106))
		for j in [-1,1]:
			var knot=ball(ribbon,Vector3(.006,.019*j,.028*j),Vector3(.060,.058,.071),"e44839")
			knot.rotation.x=-.48
		ball(ribbon,Vector3(.021*side,0,0),Vector3(.036,.034,.034),"ffd172")
	var brother=actors.members[1].body
	for side in [-1,1]:
		rod(brother,Vector3(side*.12,.798,-.119),Vector3(side*.15,.795,-.052),.017,"fcdf97")
	var little=actors.members[2].body
	ball(little,Vector3(.086,.705,-.141),Vector3(.103,.104,.022),"f6e5af")
	for j in range(3):
		var patch=block(little,Vector3(.075+j*.018,.70,-.155),Vector3(.013,.053,.009),"d55735")
		patch.rotation.z=-.36
	var adult=actors.members[3].body
	for j in range(3):
		block(adult,Vector3(.04,.545+j*.013,-.169),Vector3(.046,.005,.006),"fff0c2")

func make_shadow(target,sz):
	var mesh=PlaneMesh.new()
	mesh.size=sz
	var patch=MeshInstance3D.new()
	patch.mesh=mesh
	patch.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	patch.material_override=shadow_material
	add_child(patch)
	patch.position=target+Vector3.UP*.009
	return patch

func install(room,cast,stage):
	actors=cast
	summer=stage
	for key in ["Landline","SummerFan","CassettePlayer"]:
		room.find_child(key,true,false).hide()
	build_fan()
	build_phone()
	build_stereo()
	decorate_kids()
	fit_curtains()
	var entry=OmniLight3D.new()
	add_child(entry)
	entry.position=Vector3(.13,1.98,2.54)
	entry.light_color=Color("ffd195")
	entry.light_energy=1.04
	entry.omni_range=3.12
	living=room.get_node("FillLounge")
	tv_light=stage.get_node("CRTSpill")
	balcony=stage.get_node("BalconySky")
	sunlamp=stage.get_node("LampPool")
	porch=stage.get_node("SkyBounce")
	tv_light.position=Vector3(6.31,1.03,7.34)
	tv_light.omni_range=3.35
	tv_light.light_color=Color("a6e5ff")
	balcony.position=Vector3(5.7,2.13,11.24)
	balcony.omni_range=6.2
	sunlamp.position=Vector3(6.63,1.52,10.91)
	sunlamp.light_color=Color("ffaf64")
	porch.light_color=Color("889edd")
	living.light_color=Color("ffdfb4")
	var env=stage.get_node("Daylight").environment
	env.ambient_light_color=Color("94a2c1")
	env.adjustment_saturation=1.09
	env.adjustment_contrast=1.08
	stage.get_node("CounterLight").light_color=Color("ffcd8d")
	var shade=room.find_child("LitShade",true,false)
	for i in shade.mesh.get_surface_count():
		var material=shade.get_active_material(i).duplicate()
		material.emission_enabled=true
		material.emission=Color("ea964b")
		material.emission_energy_multiplier=.43
		shade.set_surface_override_material(i,material)
		lamp_materials.append(material)
	shadow_material=ShaderMaterial.new()
	shadow_material.shader=preload("res://three/contact.gdshader")
	for i in 4: shadows.append(make_shadow(Vector3.ZERO,Vector2(.71,.56) if i<3 else Vector2(1.12,.88)))
	for key in ["SofaSeat","TeaTable","TapeShelf","HiFiCabinet","TelevisionStand","TeaNorth","TeaSouth","Fan","LampFoot","GameTable","ShoeCupboard","WaterDispenser"]:
		var part=room.get_node("Solid_"+key)
		var dims=part.get_child(0).shape.size
		make_shadow(Vector3(part.position.x,0,part.position.z),Vector2(dims.x+.56,dims.z+.56)*1.22)

func update(state,stamp,dt,preview):
	var spinning=preview or state[5]==1
	var playing=preview or state[6]>0
	var flashing=not preview and state[1]==1
	motor_speed=move_toward(motor_speed,1. if spinning else 0.,dt*1.45)
	rotor.rotation.x=fmod(rotor.rotation.x+dt*17.*motor_speed,TAU)
	cage.rotation.y=lerp_angle(cage.rotation.y,(-.64+.53*sin(stamp*.88)) if spinning else -.24,minf(1.,dt*4.))
	fan_light.emission_energy_multiplier=2. if spinning else 0.
	for reel in reels:
		if playing:reel.rotation.x+=dt*3.4
	tape_light.emission_energy_multiplier=1.8+sin(stamp*11.) if playing else 0.
	phone_light.emission_energy_multiplier=3. if flashing and sin(stamp*12.)>0. else 0.
	handset.position.y=.121+(.006*absf(sin(stamp*28.)) if flashing else 0.)
	for j in 4:
		var actor=actors.members[j]
		var patch=shadows[j]
		patch.visible=actor.node.visible and actor.body.visible
		if patch.visible:patch.position=actor.node.position*Vector3(1,0,1)+Vector3.UP*.012
	var dusk=.52 if preview else smoothstep(0.,180.,stamp)
	for material in lamp_materials:material.emission_energy_multiplier=.32+.22*dusk
	balcony.light_color=Color("ffab75").lerp(Color("779bff"),dusk)
	balcony.light_energy=1.16-.46*dusk
	sunlamp.light_energy=1.05+.45*dusk
	porch.light_energy=.16+.14*dusk
	living.light_energy=.53-.16*dusk
	summer.get_node("Daylight").environment.ambient_light_energy=.41-.14*dusk
	tv_light.light_energy=.81+.086*sin(stamp*3.6)+.054*sin(stamp*8.4)

const MapData=preload("res://three/space.gd")
var panels=[]
var heard_at=[-50,-50]
var fullness=[0.,0.]

func fit_curtains():
	for j in 2:
		var mid=MapData.PASSAGES[j]
		var width=MapData.CLEAR_WIDTH[j]
		var arch=actors.pivot(self,Vector3(mid.x,0.,mid.y))
		arch.name="兰花布帘" if j==0 else "格子布帘"
		block(arch,Vector3(0,2.27,0),Vector3(.039,.035,width),"744531")
		var halves=[]
		for direction in [-1.,1.]:
			var edge=actors.pivot(arch,Vector3(0.,0.,direction*width*.5))
			var cloth=actors.pivot(edge,Vector3.ZERO)
			var length=width*.5
			for k in 6:
				var z=-direction*length*(k+.5)/6.
				var col=["307269","528e83"] if j==0 else ["a14133","cc6750"]
				var fold=block(cloth,Vector3(0.,1.18,z),Vector3(.017,2.16,length/5.65),col[k%2])
				fold.rotation.y=.19 if k%2 else -.19
				block(cloth,Vector3(0.,2.27,z),Vector3(.045,.093,.032),"f5d5a1")
				if k%2==1:
					block(cloth,Vector3(0.,1.18,z),Vector3(.043,2.15,.009),"e3ca92")
			for y in [.19,.255,1.87,1.96]:
				block(cloth,Vector3(0.,y,-direction*length*.5),Vector3(.046,.027,length),"f5d8a5")
			for k in 3:
				var pos=Vector3(0.,1.57-k*.47,-direction*length*.54)
				var diamond=block(cloth,pos,Vector3(.048,.115,.115),"f6dcaa")
				diamond.rotation.x=PI*.25
				ball(cloth,pos,Vector3(.062,.063,.063),"c0653d" if j==0 else "475f65")
			halves.append(edge)
			cloth.scale.z=.065
		panels.append(halves)

func curtains(state,stamp,dt,foley,mute):
	for j in 2:
		var active=not state.is_empty() and bool(state[3] & (1<<j))
		var sound_at=-50 if state.is_empty() else state[4+j]
		var age=stamp-.1*sound_at
		if sound_at!=heard_at[j]:
			heard_at[j]=sound_at
			if age<.35 and not state.is_empty():
				foley.room_sound("curtain",MapData.v3(MapData.PASSAGES[j],1.24),mute,1.16 if j==0 else .84)
		fullness[j]=move_toward(fullness[j],1. if active else .0,dt*7.)
		for side in 2:
			var leaf=panels[j][side]
			leaf.get_child(0).scale.z=lerpf(.065,1.,fullness[j])
			leaf.rotation.y=sin(age*14.)*exp(-maxf(0.,age)*3.7)*(.27 if side else -.27)
