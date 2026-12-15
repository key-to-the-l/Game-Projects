extends RefCounted
# Coordinates are metres on the apartment's XZ plane. Physics boxes are read from
# the editable scene once, shared by movement, sight rays and bot pathfinding.
const M=preload("res://three/metrics.gd")
const ORIGIN=Vector2(500,375)
const SCALE=44.0
const HOME_CELL=.11
const LEGACY_CELL=.18
const MINIMUM=Vector2(-9.677,-5.426)  # north half's left and rear inner faces
const MAXIMUM=Vector2(8.756,21.446)   # south wing's right and public corridor inner faces

# Both openings complete a loop via the hall. Cloth occludes sight and
# breaks a tag, but never blocks walking or gets baked into the static grid.
const PASSAGES=[Vector2(3.24,9.49),Vector2(8.44,9.47)]
const CLEAR_WIDTH=[1.53,1.21]
var curtain_mask=0
var low_obstacles={}
# Local queries only visit obstacles that can intersect the caller's neighbourhood.
const BIN_WIDTH=2.
const SHORT_RAY=2.3
var walk_bins={}
var ray_bins={}
var view_bins={}
var indexed_solids=0
var indexed_opaque=0
var solids=[]
var opaque=[]
var doors=[]
var bunks=[]
var grids={}
var routes={}
var chairs=[]
var pages=[]
var desks=[]
var cooker=Basis.IDENTITY
var parent_bed=Basis.IDENTITY
var computers=[]
var room_bounds={}
var pads=[]
var fridge_hinge=Vector2.ZERO
var fridge_length=0.
var fridge_busy=false
var fridge:Vector3
var tv_heat:Vector3
var pot:Vector3
var plate:Vector3
var bed:Vector3      # mattress top, centre
var shower:Vector3   # shower tray, centre
var door:Vector3     # front doorway, floor centre
var home00=false
var items=M.ITEMS.duplicate()
var marks={}
var lower=MINIMUM
var upper=MAXIMUM
var tv_forward=Vector3.BACK
var tv_pixels=PackedVector3Array()
var tv_center=Vector3.ZERO
var remote_rest=Vector3.ZERO
var sofa_center=Vector3.ZERO
var end_seats=[]
func seat_count():return 3+end_seats.size()
func seat_forward(j):
	return end_seats[j-3].front if j>=3 else Vector3.RIGHT
var errands_at={}
var errands_step={}
var glass_centers=[]
func screen_at(j):return glass_centers[j]
func screen_face(j):return ((computers[j]-glass_centers[j])*Vector3(1,0,1)).normalized().cross(Vector3.UP)
func keyboard_at(j):return pages[j]+desks[j]*Vector3(.24,.742-pages[j].y,.252)
var tv_panel=Vector3.ZERO
func sofa_cushion(j):
	if j>=3:return end_seats[j-3].top
	return sofa_center+Vector3(.075,.445,(j-1)*.52)
func sofa_step(j):
	var c=sofa_cushion(j)
	var step=c+seat_forward(j)*(.55 if j>=3 else .64)
	return Vector2(step.x,step.z)
func sofa_pose(j,p,w):
	var c=sofa_cushion(j)
	return p.lerp(Vector3(c.x,0,c.z),w)
static func flat(v): return (v-ORIGIN)/SCALE*M.PLAN
static func units(v): return v/M.PLAN*SCALE+ORIGIN
static func v3(p,h): return Vector3(p.x,h,p.y)
func chair_path(i,q,w):
	# Pass the side of the backrest first; then lower onto the front of the seat.
	var c=chairs[i]
	var floor_at=c*Vector3(1,0,1)
	var side=floor_at+desks[i]*Vector3(.37,0,-.075)
	return q.lerp(side,smoothstep(0.,.43,w)).lerp(floor_at+desks[i]*Vector3(0,0,-.075),smoothstep(.38,1.,w))
func setup(house):
	home00=house.has_node("Plan2000")
	if home00:
		for n in house.get_children():
			if n is MeshInstance3D and str(n.name).begins_with("Base"):
				var wh=Vector2(n.mesh.size.x,n.mesh.size.z)
				room_bounds[str(n.name).trim_prefix("Base")]=Rect2(Vector2(n.position.x,n.position.z)-wh*.5,wh)
		for key in ["TeaNorth","TeaSouth"]:
			var seat=house.get_node("Solid_"+key)
			var v=(seat.position-house.get_node("Solid_"+key+"Back").position)*Vector3(1,0,1)
			end_seats.append({"top":seat.position+Vector3.UP*seat.get_child(0).shape.size.y*.5,"front":v.normalized()})
		for j in 3:
			computers.append(house.get_node("PCSwitch"+str(j)).position)
			glass_centers.append(house.get_node("ScreenCenter"+str(j)).position)
		for pair in [["change","Change"],["kiosk","Shop"]]:
			errands_at[pair[0]]=house.get_node(pair[1]+"Target").position
			var foot=house.get_node(pair[1]+"Step").position;errands_step[pair[0]]=Vector2(foot.x,foot.z)
		for id in items.keys(): items[id]=house.get_node("Aim_"+id).position
		for key in ["InsideEntry","OutsideEntry","KitchenPatrol","StudyPatrol","LoungePatrol","TVSeat","Penalty","ChildStart","Attract","BoundsMin","BoundsMax"]:
			var at=house.get_node(key).position
			marks[key]=Vector2(at.x,at.z)
		lower=marks.BoundsMin;upper=marks.BoundsMax
		tv_forward=house.get_node("CRT98").basis.z.normalized()
		var glass=house.get_node("CRT98").find_child("ScreenGlass",true,false) as MeshInstance3D
		var bb=glass.get_aabb()
		tv_center=glass.to_global(bb.get_center())
		# Sample the moving picture, not the cabinet or the power button.
		for v in [-.32,0.,.32]:
			for u in [-.39,-.19,0.,.19,.39]:
				tv_pixels.append(glass.to_global(bb.get_center()+Vector3(u*bb.size.x,v*bb.size.y,0)))
		remote_rest=house.get_node("RemoteRest").position
		tv_panel=house.get_node("ChannelKnob1").position
		sofa_center=house.get_node("SofaSeat").position*Vector3(1,0,1)
	for j in 3:
		var seat=house.get_node("ChairSeat"+str(j))
		chairs.append(seat.position+Vector3.UP*seat.mesh.size.y*.5)
		var page=house.get_node("Page"+str(j))
		desks.append(page.basis.orthonormalized())
		pages.append(page.position+Vector3.UP*(page.mesh.size.y*.5+.002))
	for id in ["Pad-1","Pad1"]: pads.append(house.get_node(id).position)
	fridge=house.get_node("FridgePull1").position
	if home00:
		var panel=house.get_node("FridgeDoor1");fridge_length=panel.mesh.size.x
		fridge_hinge=Vector2(panel.position.x-fridge_length*.5,panel.position.z)
	tv_heat=house.get_node("CRT98").find_child("HeatTouch",true,false).global_position
	pot=house.get_node("FriedEgg").position
	var mat=house.get_node("Mattress")
	parent_bed=mat.basis.orthonormalized()
	cooker=house.get_node("Countertop").basis.orthonormalized()
	bed=mat.position+Vector3.UP*mat.mesh.size.y*.5
	shower=house.get_node("ShowerTray").position
	var posts=[house.get_node("FrontDoorpost0").position,house.get_node("FrontDoorpost1").position]
	door=(posts[0]+posts[1])*.5;door.y=0
	var dish=house.get_node("ServePlate")
	plate=dish.position+Vector3.UP*dish.mesh.height*.5
	if home00:
		for v in [["WestLeaf0",-1,1,true,"入户门",false],["CookSouthLeaf0",-1,-1,false,"厨房门",false],["RoomDoorsLeaf0",-1,1,false,"卫生间门",false],["RoomDoorsLeaf1",-1,-1,false,"姐姐房门",false],["RoomDoorsLeaf2",-1,1,false,"大宝房门",false],["ParentNorthLeaf0",1,-1,false,"父母房门",false],["SouthBedDoorLeaf0",1,1,false,"小宝房门",false],["BalconyDoorsLeaf0",-1,1,false,"阳台门",true]]:
			var leaf=preload("res://three/swing_door.gd").new()
			leaf.install(house,v[0],v[1],v[2],v[3],v[4],v[5]);doors.append(leaf)
		for id in ["GrannyBed","BlueBed","BrotherBed"]:
			var base=house.get_node("Solid_"+id+"Base");var size=base.get_child(0).shape.size
			var center=Vector3(base.position.x,.53,base.position.z)
			var axis=(house.get_node("Solid_"+id+"Head").position-center)*Vector3(1,0,1)
			var head=axis.normalized();var basis=Basis.looking_at(-head,Vector3.UP)
			var pillow=center+Vector3.UP*.026+head*(size.dot(head.abs())*.5-.29)
			var landing_z=-1 if id=="BrotherBed" else 1
			var side=landing_z*(1 if basis.x.z>0 else -1)
			var foot=center+basis.x*side*(size.dot(basis.x.abs())*.5+.50)
			bunks.append({"center":center,"pillow":pillow,"side":side,"axes":basis,"step":Vector2(foot.x,foot.z)})
	for body in house.get_children():
		if body is StaticBody3D:
			var s=body.get_child(0).shape.size
			var shape=AABB(body.position-s/2,s)
			solids.append(shape)
			if body.name=="Solid_LampFoot":low_obstacles[shape]=true
			if not (home00 and "Glass" in str(body.name)):opaque.append(shape)
	indexed_solids=solids.size();indexed_opaque=opaque.size()
	for b in solids:
		register_box(walk_bins,b,.82);register_box(ray_bins,b,SHORT_RAY)
	for b in opaque:register_box(view_bins,b,SHORT_RAY)
	for role in [-1,0]:
		var grid=AStarGrid2D.new()
		grids[role]=grid
		grid.cell_size=Vector2.ONE*(HOME_CELL if home00 else LEGACY_CELL)
		grid.region=Rect2i(Vector2i.ZERO,Vector2i(((upper-lower)/grid.cell_size).ceil())+Vector2i.ONE)
		grid.offset=lower
		grid.diagonal_mode=AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
		grid.update()
		mark_solids(grid,role)
func cell_range(grid,lo,hi):
	var start=Vector2i(((lo-grid.offset)/grid.cell_size).floor()).clamp(Vector2i.ZERO,grid.region.size)
	var end=(Vector2i(((hi-grid.offset)/grid.cell_size).ceil())+Vector2i.ONE).clamp(Vector2i.ZERO,grid.region.size)
	return Rect2i(start,(end-start).max(Vector2i.ZERO))
func mark_solids(grid,role):
	# Rasterize each footprint into its own range. Calling blocked() for every cell
	# formerly re-tested every piece of furniture and every door during Web startup.
	var radius=radius_for(role)+.018;var rad=Vector2.ONE*radius;var height=height_for(role,false)
	for x in grid.region.size.x:
		for y in grid.region.size.y:
			var id=Vector2i(x,y);var pt=grid.get_point_position(id)
			if pt.x<lower.x+radius or pt.y<lower.y+radius or pt.x>upper.x-radius or pt.y>upper.y-radius:grid.set_point_solid(id)
	for body in solids:
		if body.position.y>=height or (body.end.y<=.12 and not low_obstacles.has(body)):continue
		var lo=Vector2(body.position.x,body.position.z);var hi=Vector2(body.end.x,body.end.z)
		var cells=cell_range(grid,lo-rad,hi+rad)
		for x in range(cells.position.x,cells.end.x):
			for y in range(cells.position.y,cells.end.y):
				var id=Vector2i(x,y);var pt=grid.get_point_position(id)
				if pt.distance_squared_to(pt.clamp(lo,hi))<radius*radius:grid.set_point_solid(id)
	for leaf in doors:
		var center=Vector2(leaf.anchor.x,leaf.anchor.z)
		var padding=Vector2.ONE*(leaf.length+radius+.18)
		var cells=cell_range(grid,center-padding,center+padding)
		for x in range(cells.position.x,cells.end.x):
			for y in range(cells.position.y,cells.end.y):
				var id=Vector2i(x,y)
				if leaf.near_leaf(grid.get_point_position(id),radius,leaf.fraction):grid.set_point_solid(id)
const PARENT_LOW_EYE=1.26
const PARENT_RADIUS=.455
const KID_RADIUS=.29
func radius_for(role,low=false):
	if home00:return (.51 if low else PARENT_RADIUS) if role<0 else (.38 if low else KID_RADIUS)
	return M.ADULT_RADIUS if role<0 else M.CHILD_RADIUS
func eye_for(role,low):
	return PARENT_LOW_EYE if home00 and role<0 and low else M.eye(role,low)
func height_for(role,low):
	if home00:return (1.57 if low else 2.15) if role<0 else (.60 if low else 1.21)
	if low:return 1.10 if role<0 else .49
	return M.ADULT_BODY if role<0 else M.CHILD_BODY
# The short reach animation reserves the volume swept by the lower refrigerator door.
func fridge_swing(p,radius):
	var v=p-fridge_hinge
	if v.length()>fridge_length+radius+.083:return false
	var dir=Vector2.RIGHT.rotated(clampf(v.angle(),0.,1.38))
	return (v-dir*clampf(v.dot(dir),0.,fridge_length)).length()<radius+.063
func bin_at(p):
	return Vector2i(floori(p.x/BIN_WIDTH),floori(p.y/BIN_WIDTH))
func register_box(table,b,margin):
	var a=bin_at(Vector2(b.position.x-margin,b.position.z-margin));var z=bin_at(Vector2(b.end.x+margin,b.end.z+margin))
	for x in range(a.x,z.x+1):
		for y in range(a.y,z.y+1):
			var id=Vector2i(x,y)
			if not table.has(id):table[id]=[]
			table[id].append(b)
func blocked(p,role=-1,low=false,margin=0.):
	var radius=radius_for(role,low)+margin
	var body_height=height_for(role,low)
	if fridge_busy and fridge_swing(p,radius):return true
	if p.x<lower.x+radius or p.x>upper.x-radius or p.y<lower.y+radius or p.y>upper.y-radius: return true
	for leaf in doors:
		if leaf.near_leaf(p,radius,leaf.fraction):return true
	var candidates=walk_bins.get(bin_at(p),[]) if radius<=.82 and solids.size()==indexed_solids else solids
	for b in candidates:
		if b.position.y>=body_height or (b.end.y<=0.12 and not low_obstacles.has(b)): continue
		var c=Vector2(clampf(p.x,b.position.x,b.end.x),clampf(p.y,b.position.z,b.end.z))
		if c.distance_squared_to(p)<radius*radius: return true
	return false
func curtain_between(a:Vector3,b:Vector3) -> bool:
	if curtain_mask==0:return false
	for j in PASSAGES.size():
		if (curtain_mask & (1<<j))==0:continue
		var mid=PASSAGES[j]
		var cloth=AABB(Vector3(mid.x-.014,.09,mid.y-CLEAR_WIDTH[j]*.5),Vector3(.028,2.20,CLEAR_WIDTH[j]))
		if cloth.intersects_segment(a,b):return true
	return false

# At a convex corner use the local tangent instead of cancelling both axes.
# Project the requested step rather than adding a sideways push on flat walls.
func glide(p:Vector2,d:Vector2,role:int,low:bool) -> Vector2:
	var dest=p+d
	if not blocked(dest,role,low):return dest
	var radius=radius_for(role,low)
	var height=height_for(role,low)
	for b in walk_bins.get(bin_at(dest),[]):
		if b.position.y>=height or (b.end.y<=.12 and not low_obstacles.has(b)):continue
		var bound=dest.clamp(Vector2(b.position.x,b.position.z),Vector2(b.end.x,b.end.z))
		var delta=dest-bound
		if delta.length_squared()>=radius*radius:continue
		var normal=(p-bound).normalized()
		if is_zero_approx(normal.x) or is_zero_approx(normal.y):continue
		var along=d.slide(normal)
		if along.dot(d)>.025*d.length_squared() and not blocked(p+along,role,low):return p+along
	var nx=p+Vector2(d.x,0)
	if not blocked(nx,role,low):p=nx
	var nz=p+Vector2(0,d.y)
	if not blocked(nz,role,low):p=nz
	return p

func slide(p,d,role=-1,low=false):
	var n=maxi(1,ceili(d.length()/.14))
	d/=n
	for j in n:
		if home00:
			p=glide(p,d,role,low)
		else:
			var nx=p+Vector2(d.x,0)
			if not blocked(nx,role,low):p=nx
			var nz=p+Vector2(0,d.y)
			if not blocked(nz,role,low):p=nz
	return p
func clear_ray(a,b,skip=null):
	if curtain_between(a,b):return false
	for leaf in doors:
		if leaf!=skip and leaf.hits(a,b):return false
	var candidates=ray_bins.get(bin_at(Vector2(a.x,a.z)),[]) if a.distance_squared_to(b)<=SHORT_RAY*SHORT_RAY and indexed_solids==solids.size() else solids
	for solid in candidates:
		if solid.intersects_segment(a,b): return false
	return true
func sight_ray(a,b):
	if curtain_between(a,b):return false
	for leaf in doors:
		if leaf.blocks_view(a,b):return false
	var candidates=view_bins.get(bin_at(Vector2(a.x,a.z)),[]) if a.distance_squared_to(b)<=SHORT_RAY*SHORT_RAY and indexed_opaque==opaque.size() else opaque
	for solid in candidates:
		if solid.intersects_segment(a,b):return false
	return true
func cell(p,grid):
	var base=Vector2i(((p-lower)/grid.cell_size).round())
	for ring in 5:
		for y in range(-ring,ring+1):
			for x in range(-ring,ring+1):
				var id=base+Vector2i(x,y)
				if grid.region.has_point(id) and not grid.is_point_solid(id): return id
	return Vector2i(-1,-1)
func walk(key,p,goal,speed):
	var role=0 if key in [0,1,2] else -1
	var grid=grids[role]
	if p.distance_to(goal)<0.55 and not blocked(goal,role) and slide(p,goal-p,role).distance_to(goal)<.001:
		return slide(p,goal-p if p.distance_to(goal)<speed else p.direction_to(goal)*speed,role)
	var path=routes.get(key,{})
	if path.is_empty() or path.goal.distance_to(goal)>.45 or path.points.is_empty():
		var a=cell(p,grid)
		var b=cell(goal,grid)
		if a.x<0 or b.x<0: return p
		var points=grid.get_point_path(a,b)
		if points.size()>1: points.remove_at(0)
		path={"goal":goal,"points":points}
		routes[key]=path
	if path.points.is_empty(): return p
	var next=path.points[0]
	# The grid treats doors as openable edges. Automatic walkers wait for the
	# actual moving leaf, with the same capsule collision as a human player.
	for leaf in doors:
		if leaf.fraction<.001 and leaf.goal<.5:continue
		if p.distance_squared_to(Vector2(leaf.anchor.x,leaf.anchor.z))>3.6:continue
		for j in mini(path.points.size(),7):
			if leaf.near_leaf(path.points[j],radius_for(role)+.018,1.):
				if leaf.goal>.5:leaf.goal=0.;leaf.latch+=1
				# Stay clear of the swept area while the handle is turning.
				if leaf.fraction>.05:return p
				break
	var new_pos=slide(p,p.direction_to(next)*minf(speed,p.distance_to(next)),role)
	if new_pos.distance_to(next)<.003: path.points.remove_at(0)
	if new_pos.distance_to(p)<.0001 and p.distance_to(next)>.08: routes.erase(key)
	return new_pos
