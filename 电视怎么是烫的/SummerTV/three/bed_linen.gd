extends RefCounted
# A folded cotton throw unrolls from the foot toward the shoulders. Use the actual
# fabric printed on this bed (the bamboo bed gets a separate cotton throw).
var blanket:MeshInstance3D
var shoes=[]
var fabrics=[]
func setup(room,i,cast):
	blanket=MeshInstance3D.new();room.add_child(blanket);blanket.hide()
	for key in ["GrannyBedCover","BlueBedCover"]:
		var cloth=room.find_child(key,true,false)
		fabrics.append(cloth.get_active_material(0) if cloth!=null else null)
	var s=SurfaceTool.new();s.begin(Mesh.PRIMITIVE_TRIANGLES)
	for z in 9:
		for x in 13:
			var u=x/12.;var v=z/8.;var side=absf(2.*u-1.)
			var drape=pow(maxf(0.,1.-pow(side,2.7)),.72)
			var hem=.012+.018*(1.-side)
			var h=hem+drape*smoothstep(0.,.24,v)*(.20+.145*v+.014*sin(u*17.+v*4.))+.009*sin(v*PI*5.+u*13.)
			s.set_uv(Vector2(u,v));s.add_vertex(Vector3((u-.5)*.68,h,v*.84+.014*cos(u*8.+v*3.)))
	for z in 8:
		for x in 12:
			var a=z*13+x
			for id in [a,a+1,a+13,a+1,a+14,a+13]:s.add_index(id)
	s.generate_normals();blanket.mesh=s.commit()
	for j in 2:
		var shoe=cast.outfit(room,i,"Shoe");shoe.scale=Vector3.ONE*cast.members[i].node.scale.y;shoe.hide();shoes.append(shoe)
func update(bed,bw,act,t,i,actor):
	var use=bed!=null and bw>.22 and act!="hidden"
	blanket.visible=use and bw>.48
	for j in 2:
		shoes[j].visible=use;actor.ankles[j].visible=not use
	if not use:return
	for j in 2:
		var s=shoes[j];s.rotation.y=bed.axes.get_euler().y-bed.side*PI*.5
		s.position=Vector3(bed.step.x,.055,bed.step.y)+bed.axes*Vector3(-.08*bed.side,0,(j-.5)*.17)
	if not blanket.visible:return
	var pull=smoothstep(.48,.98,bw)
	blanket.position=bed.pillow+bed.axes*Vector3(0,-.036,-1.08)
	blanket.rotation.y=bed.axes.get_euler().y
	blanket.scale=Vector3(1.,lerpf(.37,1.,pull)+.012*sin(t*1.7)*pull,lerpf(.23,1.,pull))
	blanket.material_override=fabrics[0 if i==0 else 1]
