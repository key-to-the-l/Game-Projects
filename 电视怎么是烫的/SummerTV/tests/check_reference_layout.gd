extends SceneTree
# The assertions use world directions, the physical room walls and the imported
# furniture. A generator that moves BOTH the furniture and its markers wrongly fails.
var h;var g;var l;var fails=[]
func _initialize():run.call_deferred()
func box(id):
	var m=h.find_child(id,true,false)
	if m is StaticBody3D:return m.global_transform*AABB(-m.get_child(0).shape.size/2,m.get_child(0).shape.size)
	return m.global_transform*m.get_aabb()
func at(id):return box(id).get_center()
func ck(v,msg):if not v:fails.append(msg)
func run():
	var main=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate();root.add_child(main);h=main.get_node("Apartment")
	g=main.get_node("PlayerSession");g.manual_test=true;g.play_solo(-1);l=g.layout
	for spec in [["Parents","Fit_BedFrame","Fit_Headboard","ParentsNorth","Fit_Nightstand",-1],["Granny","GrannyBedBase","GrannyBedHead","GrannyStool","SisterSouth",-1],["School","BlueBedBase","BlueBedHead","ElderNorth","ElderSouth",1],["SouthBed","BrotherBedBase","BrotherBedHead","YoungNorth","YoungSouth",1]]:
		var r=l.room_bounds[spec[0]];var base=box(spec[1]);var head=box(spec[2]);var c=base.get_center()
		ck(base.size.x>base.size.z and (head.get_center().x-c.x)*spec[5]>.82,spec[0]+" head orientation")
		var wall=r.position.x if spec[5]<0 else r.end.x
		ck(absf(wall-head.get_center().x)<.22 and absf(c.z-head.get_center().z)<.015,spec[0]+" bed on correct wall")
		ck(absf((head.position.x-base.end.x) if spec[5]>0 else (base.position.x-head.end.x))<.003,spec[0]+" rail meets inner face of headboard")
		for j in 2:
			var stand=box(spec[3+j]);var gap=base.position.z-stand.end.z if j==0 else stand.position.z-base.end.z
			ck(gap>.018 and gap<.35 and absf(stand.get_center().x-wall)<.56,spec[0]+" nightstand clear on correct side "+str(j))
		if spec[0] in ["Granny","School"]:ck(c.z<r.get_center().y,spec[0]+" bed in north half")
		if spec[0]=="SouthBed":ck(c.z>r.get_center().y,"south-east bed")
	for data in [["Parents","ParentsWardrobe","N",-1],["Granny","GrannyCabinet","S",-1],["School","SchoolChest","S",1],["SouthBed","SouthWardrobe","N",1]]:
		var r=l.room_bounds[data[0]];var b=box(data[1])
		ck(b.size.x>b.size.z and (b.get_center().x-r.get_center().x)*data[3]>0 and (absf(b.position.z-r.position.y)<.18 if data[2]=="N" else absf(b.end.z-r.end.y)<.18),data[0]+" wardrobe on correct wall and side")
	for i in 3:
		var desk=box("StudyDesk"+str(i));var chair=l.chairs[i];var screen=at("StudyCRT"+str(i))
		var room=l.room_bounds[["Granny","School","SouthBed"][i]]
		ck(desk.size.z>desk.size.x and (screen.x-chair.x)*(1 if i==0 else -1)>.35,"study chair faces display "+str(i))
		if i==1:ck(desk.position.x-room.position.x<.2 and chair.z<room.get_center().y,"desk against north part of west wall")
		var point=l.flat(g.round_data.seat("desk",i));var grid=l.grids[-1]
		if grid.get_id_path(l.cell(l.marks.OutsideEntry,grid),l.cell(point,grid)).is_empty():
			fails.append("adult cannot get to study desk "+str(i))
	var d=box("Fit_DiningTop");ck(d.size.z>d.size.x,"dining long axis north/south")
	for j in 4:
		var seat=at("Fit_DiningSeat"+str(j));var v=seat-d.get_center()
		ck(absf(v.x)>.60 and absf(v.z)>.3 and absf(at("Fit_DiningBack"+str(j)).x-d.get_center().x)>absf(v.x),"four side chairs face table")
	for pair in [["DiningNorth","DiningSouth","Fit_DiningTop"],["TeaNorth","TeaSouth","TeaTable"]]:
		var a=at(pair[0]);var b=at(pair[1]);var c=at(pair[2])
		ck(a.z<c.z-.6 and b.z>c.z+.6 and absf(a.x-c.x)<.12 and absf(b.x-c.x)<.12,"end chairs "+str(pair))
	ck(at("SinkStand").z< -5.6 and absf(at("SinkStand").x-at("NorthSill0").x)<.16,"sink under north window")
	ck(at("Fit_Countertop").x<-.68 and box("Fit_Countertop").size.z>2.0,"west kitchen range")
	ck(at("Fridge").z>at("Fit_Countertop").z and at("Fridge").x<0,"southwest refrigerator")
	ck(at("Toilet00").x>7.4 and at("Toilet00").z<0 and at("Vanity").x>7.5 and at("Vanity").z>1.0,"east bathroom wall")
	ck(at("Fit_SofaSeat").x<at("TeaTable").x and at("TeaTable").x<at("Fit_TelevisionStand").x and l.tv_forward.x<-.98,"sofa faces TV across tea table")
	# Complete containment does not necessarily cross a triangle. Compare the
	# actual silhouette bounds of independent floor furnishings as a second pass.
	var floor_items=["KitchenCorner","FridgeSideCounter","SinkLeftReturn","SinkRightReturn","Fit_BedFrame","Fit_Nightstand","ParentsNorth","ParentsWardrobe","Treadle","GrannyBedBase","GrannyStool","SisterSouth","GrannyCabinet","BlueBedBase","ElderNorth","ElderSouth","SchoolChest","BrotherBedBase","YoungNorth","YoungSouth","SouthWardrobe","Fit_GameTable","Fit_SofaSeat","Fit_TelevisionStand","SummerFan","TeaTable","TeaNorth","TeaSouth","LoungePlant","Fit_DiningTop","DiningNorth","DiningSouth","DiningPothos","ChinaCupboard","Fit_Counter","SinkStand","Fridge","Toilet00","Vanity","ShowerTray","SpiderPlant","ShoeCupboard"]
	for j in 3:floor_items.append("StudyDesk"+str(j));floor_items.append("Fit_ChairSeat"+str(j))
	for j in 4:floor_items.append("Fit_DiningSeat"+str(j))
	for i in floor_items.size():
		for j in range(i):
			var u=box(floor_items[i]);var v=box(floor_items[j])
			ck(not u.grow(-.003).intersects(v.grow(-.003)),"independent furnishings intersect: "+floor_items[i]+" / "+floor_items[j])
	for msg in fails:printerr("FAIL: ",msg)
	if fails.is_empty():print("PASS: four bed headings, eight clear nightstands, four wardrobes, three study desks, six dining chairs, two lounge chairs, sink/range/fridge and east wet wall")
	g.foley_bus.reset();main.queue_free();await process_frame;quit(0 if fails.is_empty() else 1)
