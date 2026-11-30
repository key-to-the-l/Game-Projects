extends RefCounted
# The original door is modelled in its open position. The hinge owns the actual
# imported panels, both handles, the entrance decoration and the physics body.
var hinge:Node3D
var body:StaticBody3D
var anchor:Vector3
var open_axis:Vector3
var length:float
var angle:float
var tall:float
var glass:bool
var label:String
var fraction=0. # 0 = open, 1 = latched
var goal=0.
var along:Vector3
var inv:Transform3D
var box:AABB
var glass_frame=[]
var trim_boxes=[]
var handle:Vector3
var latch=0
var held_for=0.
var operator=-2
func install(room,prefix,sign_open,sign_closed,west,title,transparent):
	label=title;glass=transparent
	body=room.get_node("Solid_"+prefix)
	var size:Vector3=body.get_child(0).shape.size
	tall=size.y
	length=size.x if west else size.z
	open_axis=(Vector3.RIGHT if west else Vector3.BACK)*sign_open
	var closed=(Vector3.BACK if west else Vector3.RIGHT)*sign_closed
	angle=open_axis.signed_angle_to(closed,Vector3.UP)
	anchor=body.position*Vector3(1,0,1)-open_axis*length*.5
	hinge=Node3D.new();hinge.name="Hinge_"+prefix;room.add_child(hinge);hinge.position=anchor
	var parts=room.find_children(prefix+"*","MeshInstance3D",true,false)
	if west:
		parts.append(room.find_child("DoorBlessing",true,false))
		parts.append(room.find_child("DoorSpy",true,false))
	for part in parts:part.reparent(hinge,true)
	body.reparent(hinge,true)
	box=AABB(-size*.5,size)
	# Raised panels and handles are real moving solids too, including for physics rays.
	for part in parts:
		var id=str(part.name)
		if not ("Grip" in id or "Plate" in id or "Field" in id):continue
		var bb=body.global_transform.affine_inverse()*part.global_transform*part.get_aabb()
		var col=CollisionShape3D.new();var shape=BoxShape3D.new()
		shape.size=bb.size;col.shape=shape;body.add_child(col);col.position=bb.get_center()
		trim_boxes.append(bb)
	if glass:
		glass_frame.append(AABB(box.position,Vector3(size.x,1.03,size.z)))
		glass_frame.append(AABB(Vector3(box.position.x,box.end.y-.064,box.position.z),Vector3(size.x,.064,size.z)))
		for z in [box.position.z,box.end.z-.045]:
			glass_frame.append(AABB(Vector3(box.position.x,box.position.y,z),Vector3(size.x,size.y,.045)))
	set_fraction(0.)
func set_fraction(v):
	fraction=v
	hinge.rotation.y=angle*smoothstep(0.,1.,v)
	along=hinge.basis*open_axis
	handle=anchor+along*length*.825+Vector3.UP*.99
	inv=body.global_transform.affine_inverse()
func near_leaf(p,rad,f):
	var a=Vector2(anchor.x,anchor.z)
	if p.distance_squared_to(a)>pow(length+rad+.081,2):return false
	var dir=along if f==fraction else open_axis.rotated(Vector3.UP,angle*smoothstep(0.,1.,f))
	var d=Vector2(dir.x,dir.z)
	var off=p-a
	var s=off.dot(d);var lateral=absf(off.cross(d));var thickness=.019 if glass else .0205
	if Vector2(s-clampf(s,0.,length),maxf(0.,lateral-thickness)).length_squared()<rad*rad:return true
	if not glass and Vector2(s-clampf(s,.09,length-.09),maxf(0.,lateral-.0335)).length_squared()<rad*rad:return true
	return Vector2(s-clampf(s,.825*length-.065,.825*length+.065),maxf(0.,lateral-.080)).length_squared()<rad*rad
func sweeps(p,rad,from,to):
	var arc=absf(smoothstep(0.,1.,from)-smoothstep(0.,1.,to))*absf(angle)*length
	var steps=maxi(1,ceili(arc/.025))
	for j in range(1,steps+1):
		if near_leaf(p,rad+.007,lerpf(from,to,float(j)/steps)):return true
	return false
func blocks_view(a,b):
	if not glass:return hits(a,b)
	var p=inv*a;var q=inv*b
	for rail in glass_frame:
		if rail.intersects_segment(p,q):return true
	return false
func hits(a,b):
	var p=inv*a;var q=inv*b
	if box.intersects_segment(p,q):return true
	for trim in trim_boxes:
		if trim.intersects_segment(p,q):return true
	return false
