extends Node3D
const M=preload("res://three/metrics.gd")
const COATS=["bf594b","50869a","df9e49","548979"]
var mats={}
var model_meshes={}
var parent_parts=[]
var parent_style="K3"
var basics={}
func load_models():
	if not model_meshes.is_empty(): return
	for path in ["res://three/art/family.glb","res://three/art/hand_props.glb"]:
		var library=load(path).instantiate()
		for part in library.find_children("*","MeshInstance3D",true,false):
			model_meshes[str(part.name)]=part.mesh
		library.free()
func outfit(base,i,part,pos=Vector3.ZERO):
	var n=MeshInstance3D.new()
	base.add_child(n)
	n.mesh=model_meshes[("K"+str(i) if i<3 else parent_style)+part]
	n.position=pos
	if i==3: parent_parts.append([n,part])
	return n
func dressed_prop(n,key):
	n.mesh=model_meshes[key]
	n.material_override=null
	return n
var members=[]
var hand:Node3D
var tool_name=""
var tools3={}
func material(hex):
	if not mats.has(hex):
		var m=StandardMaterial3D.new()
		m.albedo_color=Color(hex)
		m.roughness=.88
		mats[hex]=m
	return mats[hex]
func pivot(base,pos):
	var n=Node3D.new()
	base.add_child(n)
	n.position=pos
	return n
func shape(base,type,pos,sz,col):
	var n=MeshInstance3D.new()
	if not basics.has(type):
		if type=="box":
			var m=BoxMesh.new()
			m.size=Vector3.ONE
			basics[type]=m
		else:
			var m=SphereMesh.new()
			m.radius=.5;m.height=1;m.radial_segments=16;m.rings=8
			basics[type]=m
	n.mesh=basics[type]
	base.add_child(n)
	n.position=pos
	n.scale=sz
	n.material_override=material(col)
	return n
# World dimensions are shared by both perspectives. Undo inherited character scale.
func prop(base,k,pos,inherit_scale=1.0):
	var item=pivot(base,pos)
	item.scale=Vector3.ONE/inherit_scale
	if k in ["book","note"]:
		var s=M.BOOK_SIZE if k=="book" else M.NOTE_SIZE
		shape(item,"box",Vector3.ZERO,s,"528875" if k=="book" else "a4714f")
		shape(item,"box",Vector3(0,s.y*.10,0),s*Vector3(.97,.66,.98),"f1e4b9")
		shape(item,"box",Vector3(-s.x*.15,s.y*.51,-s.z*.27),s*Vector3(.46,.035,.17),"e9dbb9")
	elif k=="pad":
		var s=M.PAD_SIZE
		dressed_prop(shape(item,"box",Vector3.ZERO,s,"344842"),"Pad")
		shape(item,"box",Vector3(-.042,.024,0),Vector3(.043,.004,.012),"ccbf99")
		shape(item,"box",Vector3(-.042,.025,0),Vector3(.012,.004,.040),"ccbf99")
		for j in 2: shape(item,"ball",Vector3(.027+j*.025,.024,0),Vector3(.018,.012,.018),"ce674f")
	elif k=="ice":
		dressed_prop(shape(item,"box",Vector3(0,-.037,0),Vector3(.015,.074,.008),"c99357"),"Stick").name="WoodenStick"
		dressed_prop(shape(item,"box",Vector3(0,.058,0),M.ICE_SIZE,"b2cd83"),"IceBody").name="FrozenBar"
	return item
var domestic=false
func build():
	load_models()
	for i in 4:
		var adult=i==3
		var a=pivot(self,Vector3.ZERO)
		var body=pivot(a,Vector3.ZERO)
		var col=COATS[i]
		var skin="efbd92"
		var hair="473730"
		# Solve feet-to-eye and eye-to-crown independently for the original rig.
		var height=M.ADULT_HEIGHT if adult else M.CHILD_HEIGHT
		var eye=M.ADULT_EYE_BONE if adult else M.CHILD_EYE_BONE
		var head_size=(height-eye)/(.295-.023)
		var size_mult=(height-.295*head_size)/(1.02-.026)
		a.scale=(Vector3(.79,1.,.80) if domestic else Vector3.ONE)*size_mult
		outfit(body,i,"Torso")
		var head=pivot(body,Vector3(0,1.02,-.01))
		head.scale=Vector3.ONE*head_size/size_mult
		outfit(head,i,"Head")
		var mouth=shape(head,"ball",Vector3(0,-.108,-.195),Vector3(.062,.013,.014),"89564b")
		var arms=[]
		var legs=[]
		var knees=[]
		var ankles=[]
		for side in [-1,1]:
			var arm=pivot(body,Vector3(side*.243,.82,0))
			var sleeve=outfit(arm,i,"Sleeve",Vector3(0,-.10,0))
			sleeve.scale=Vector3(.135,.22,.14)
			var fore=outfit(arm,i,"Fore",Vector3(0,-.25,-.01))
			fore.scale=Vector3(.092,.13,.090)
			arms.append(arm)
			var leg=pivot(body,Vector3(side*.111,.45,0))
			outfit(leg,i,"Thigh")
			var knee=pivot(leg,Vector3(0,-.195,0))
			var ankle=pivot(knee,Vector3(0,-.164,0))
			outfit(knee,i,"Shin")
			outfit(ankle,i,"Shoe")
			legs.append(leg)
			knees.append(knee)
			ankles.append(ankle)
		var cream=pivot(head,Vector3(.041,-.106,-.197))
		var smear=shape(cream,"ball",Vector3.ZERO,Vector3(.079,.029,.022),"fffae9")
		smear.rotation.z=.17
		shape(cream,"ball",Vector3(.021,-.013,.004),Vector3(.024,.043,.016),"fff4ca")
		shape(cream,"ball",Vector3(.048,.012,.009),Vector3(.019,.016,.019),"fffbe0")
		shape(cream,"ball",Vector3(-.078,.006,-.001),Vector3(.034,.015,.016),"fff6dd")
		var cheeks=pivot(head,Vector3.ZERO)
		for side in [-1.,1.]:
			var blush=shape(cheeks,"ball",Vector3(side*.142,-.045,-.174),Vector3(.069,.028,.013),"ee9074")
			blush.rotation.y=-side*.6
		cheeks.hide()
		var ice=prop(arms[1],"ice",Vector3(0,-.28,-.05),size_mult)
		var pad=prop(body,"pad",Vector3(0,.64,-.23),size_mult)
		var book=prop(body,"book",Vector3(0,.64,-.26),size_mult)
		members.append({"node":a,"body":body,"head":head,"legs":legs,"knees":knees,"ankles":ankles,"arms":arms,"cream":cream,"ice":ice,"pad":pad,"book":book,"last":Vector3.ZERO,"speed":0.0})
		members.back()["mouth"]=mouth
		members.back()["cheeks"]=cheeks
func pose(i,pos,a,act,cream,low,hidden,dt,t,who="妈妈"):
	var m=members[i]
	m.node.visible=not hidden
	if hidden: return
	var snap=m.last.distance_to(pos)>2.5 or m.last==Vector3.ZERO
	var vel=m.last.distance_to(pos)/maxf(.001,dt)
	m.speed=0.0 if snap else lerpf(m.speed,clampf(vel,0,4),minf(1,dt*9))
	m.node.position=pos if snap or domestic else m.node.position.lerp(pos,1-exp(-dt*22))
	m.node.rotation.y=lerp_angle(m.node.rotation.y,a,1-exp(-dt*16))
	m.last=pos
	var f=sin(t*10+i)*minf(m.speed*.27,1)
	# Keep head upright at the low eye anchor, and solve the folded legs to the floor.
	var role=-1 if i==3 else i
	var bend=(-1.30 if i!=3 else -1.18) if low else 0.0
	if domestic and low:bend=-.55 if i==3 else -1.30
	m.body.rotation.x=bend
	m.head.rotation.x=-bend
	m.head.rotation.z=0.0 if low else sin(t*1.7+i)*.028
	var hp:Vector3=m.body.basis*m.head.position
	m.body.position=Vector3(0,(preload("res://three/space.gd").PARENT_LOW_EYE if domestic and i==3 else M.eye(role,true))/m.node.scale.y-hp.y-.023*m.head.scale.y,-hp.z*((.80 if i==3 else .77) if domestic else 1.)-.01) if low else Vector3(0,-.026+absf(f)*.025,0)
	for j in 2:
		var swing=f*(1 if j else -1)
		var thigh=.98+swing*.16 if low else swing*.51
		var hip_y:float=m.body.position.y+cos(bend)*.45
		if domestic and not low:thigh=swing*.35
		var shin=-acos(clampf((hip_y-cos(thigh)*.195-.065)/.164,-1,1)) if low else (thigh*.65 if domestic else thigh)
		m.legs[j].rotation.x=thigh-bend
		m.knees[j].rotation.x=shin-thigh
		m.ankles[j].rotation.x=-shin if low else 0.0
		m.arms[j].rotation.x=-.12+f*.38*(-1 if j else 1)
		if low: m.arms[j].rotation.x=.65+swing*.10-bend
		elif act in ["desk","game","ice","cook","explain"]: m.arms[j].rotation.x=.82+sin(t*4+j)*.10
	m.cream.visible=cream
	m.ice.visible=act=="ice"
	m.pad.visible=act=="game"
	m.book.visible=act in ["desk","explain"]
	if i==3:
		var style="K3" if who=="妈妈" else "K4"
		if style!=parent_style:
			parent_style=style
			for pair in parent_parts: pair[0].mesh=model_meshes[style+pair[1]]
func build_hand(cam):
	hand=pivot(cam,Vector3(.24,-.25,-.49))
	for k in ["book","pad","ice","pan","note"]:
		var item=prop(hand,k,Vector3.ZERO)
		tools3[k]=item
		if k=="pan":
			shape(item,"box",Vector3(0,.065,-.035),Vector3(.04,.24,.045),"996642")
			shape(item,"box",Vector3(0,.195,-.08),Vector3(.13,.105,.028),"8d9990")
		var grip=Vector3(.032,-.046,.02) if k=="ice" else (Vector3(.072,-.031,.025) if k=="pad" else (Vector3(.028,-.025,.02) if k=="pan" else Vector3(.115,-.055,.06)))
		shape(item,"ball",grip,Vector3(.094,.13,.096),"e9b68c")
		item.rotation.x=.32
		item.rotation.z=-.18
func hand_pose(k,t,walk,bump):
	for id in tools3: tools3[id].visible=id==k
	hand.position=Vector3(.22+sin(t*8)*.013*walk,-.241+absf(sin(t*8))*.015*walk+bump*.052,-.49)
	hand.rotation.x=bump*-.25
