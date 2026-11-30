extends RefCounted
const DURATION=15.
var lines=[]
var marks=[]
var page:MeshInstance3D
var anchor:Vector3
var last=-100.
var tip:Vector3
var axes=Basis.IDENTITY
func install(room,origin,i,orientation=Basis.IDENTITY):
	axes=orientation
	anchor=origin
	var mat=ShaderMaterial.new();mat.shader=preload("res://three/paper.gdshader")
	mat.set_shader_parameter("page_print",load("res://three/afternoon/paper%d.png"%i))
	page=MeshInstance3D.new();page.name="ExerciseSpread"+str(i);room.add_child(page)
	var mesh=PlaneMesh.new();mesh.size=Vector2(.525,.288);mesh.material=mat;page.mesh=mesh;page.basis=axes;page.position=origin+Vector3.UP*.0004
	var src=preload("res://three/afternoon/strokes.json").data[i]
	var graphite=StandardMaterial3D.new();graphite.albedo_color=Color("#43464d");graphite.roughness=1.
	var strip=BoxMesh.new();strip.size=Vector3(1.,.0005,.00145);strip.material=graphite
	var t=0.
	for stroke in src:
		for j in range(1,stroke.size()):
			var a=world(stroke[j-1]);var b=world(stroke[j])
			var span=maxf(.002,a.distance_to(b))
			lines.append([t,t+span,a,b]);t+=span
			var m=MeshInstance3D.new();room.add_child(m);m.mesh=strip;m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			m.hide();marks.append(m)
		t+=.006
	for line in lines:
		line[0]*=DURATION/t;line[1]*=DURATION/t
	tip=lines[0][2]
func world(p):
	return anchor+axes*Vector3((p[0]/1050.-.5)*.525,.0010,(p[1]/576.-.5)*.288)
func draw_to(t):
	if t<0. or is_equal_approx(last,t):return
	last=t;tip=lines[0][2]
	for j in lines.size():
		var l=lines[j];var m=marks[j]
		var w=clampf(inverse_lerp(l[0],l[1],t),0.,1.)
		m.visible=w>.001
		if m.visible:
			var a:Vector3=l[2];var delta=(l[3]-a)*w
			m.position=a+delta*.5;m.rotation.y=-atan2(delta.z,delta.x);m.scale.x=delta.length()
		if t>=l[0]:
			tip=l[2].lerp(l[3],w)
			if w>=1. and j+1<lines.size() and t<lines[j+1][0]:
				var f=inverse_lerp(l[1],lines[j+1][0],t)
				tip=l[3].lerp(lines[j+1][2],f)+Vector3.UP*.008*sin(PI*f)
	if t>=DURATION:tip+=Vector3.UP*.014
