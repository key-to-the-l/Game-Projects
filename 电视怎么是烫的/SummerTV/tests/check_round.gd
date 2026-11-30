extends SceneTree
const R=preload("res://scripts/round.gd")
var failures=0
func ok(condition,msg):
	if not condition:
		printerr("FAIL: "+msg)
		failures+=1
func fresh():
	var r=R.new()
	r.humans=[true,true,true]
	r.parent_bot=false
	return r
func tick(r,n):
	for j in int(ceil(n*60)): r.step(1.0/60.0)
func _initialize():
	var r=fresh()
	r.action(-1,"pan")
	ok(r.phase=="cook" and not r.flipped,"early flip")
	ok(r.stamina==R.STAMINA_MAX,"parent starts with full stamina")
	tick(r,5.9)
	ok(r.stamina==R.STAMINA_MAX,"frying keeps stamina topped up")
	tick(r,.2)
	r.stamina=50.
	r.action(-1,"pan")
	ok(r.flipped,"flipped")
	tick(r,4)
	ok(r.stamina>70. and r.stamina<77.,"frying recovers 6 per second: "+str(r.stamina))
	tick(r,4.2)
	var idle=r.stamina
	tick(r,1)
	ok(r.stamina<idle,"a finished egg left in the pan stops paying back")
	r.stamina=80.
	r.action(-1,"pan")
	ok(r.phase=="inspect" and absf(r.stamina-80.-R.REST.cook.bonus)<.01,"plating gives the finishing bonus")
	r.stamina=60.
	r.p=R.POINTS.lounge
	tick(r,10)
	ok(absf(r.stamina-50.)<.2,"awake and away from the stove: 1 per second drain: "+str(r.stamina))
	# Several catches in a row, each paid for.
	r=fresh()
	for i in 3:
		r.action(i,"go","tv" if i==0 else "ice" if i==1 else "game")
	r.action(2,"go","game")
	tick(r,2.5)
	r.p=r.kids[0].pos
	r.stamina=50.
	r.action(-1,"live","0")
	ok(r.marked[0]=="tv" and absf(r.stamina-(50.-R.CATCH_COST+R.RIGHT_GAIN))<.01,"catch costs 8 and a right one pays back 10")
	r.p=r.kids[1].pos
	tick(r,1.5)
	r.action(-1,"live","1")
	ok(r.marked[1]=="ice","second catch in the same visit, no waiting for another egg")
	# A wrong accusation: big cost, the child is shielded for a few seconds.
	r=fresh()
	r.p=r.kids[0].pos
	var before=r.stamina
	r.action(-1,"name","0:tv")
	ok(r.marked[0]=="" and absf(r.stamina-(before-R.NAME_COST-R.WRONG_COST))<.01,"wrong claim costs 12+30")
	ok(r.kids[0].shield>0,"wrongly accused child is shielded")
	r.kids[0].history["tv"]=r.time
	r.action(-1,"name","0:tv")
	ok(r.marked[0]=="","no second accusation while shielded")
	tick(r,5.1)
	r.p=r.kids[0].pos
	r.kids[0].history["tv"]=r.time
	r.action(-1,"name","0:tv")
	ok(r.marked[0]=="tv","shield wears off")
	# Out of stamina: no catches until rested.
	r=fresh()
	r.action(0,"go","tv")
	tick(r,2.5)
	r.p=r.kids[0].pos
	r.stamina=5.
	r.action(-1,"live","0")
	ok(r.marked[0]=="" and not r.can_act(),"too tired to catch")
	r.action(-1,"rest","sleep")
	ok(r.resting() and not r.can_act(R.CATCH_COST),"asleep cannot catch")
	tick(r,.5)
	r.action(-1,"wake")
	ok(r.resting(),"cannot jump straight out of bed")
	tick(r,4)
	r.action(-1,"wake")
	ok(r.leaving,"getting up")
	tick(r,1.1)
	ok(not r.resting() and r.stamina>25.,"slept 4.5 s and got up: "+str(r.stamina))
	r.stamina=10.
	r.action(-1,"rest","bath")
	tick(r,5)
	r.action(-1,"wake")
	ok(r.resting(),"a shower is not cut short")
	tick(r,6)
	ok(not r.resting() and r.stamina>65.,"shower finished: "+str(r.stamina))
	r.stamina=3.
	r.p=R.POINTS.lounge
	r.action(-1,"rest","work")
	ok(r.snapshot(0).parent.x<-800,"children cannot see a parent at work")
	tick(r,24)
	ok(r.resting() and r.stamina<5.,"still out")
	tick(r,1.2)
	ok(not r.resting() and r.stamina>99.,"back from work with full stamina: "+str(r.stamina))
	# Evidence rules stay the same.
	r=fresh()
	r.action(0,"go","ice")
	tick(r,8.3)
	ok(r.kids[0].score==12 and r.stock==2,"ice settles once")
	r.p=R.POINTS.study
	ok(not r.close_to(0),"remote child out of reach")
	r.p=r.kids[0].pos
	r.action(-1,"name","0:ice")
	ok(r.kids[0].score==0 and r.kids[0].penalty==8 and r.marked[0]=="ice","recent evidence identifies correct child")
	r.action(-1,"name","0:ice")
	ok(r.catches==1,"cannot capture punished child again")
	tick(r,8.2)
	ok(r.kids[0].penalty==0 and r.kids[0].history.is_empty(),"released, evidence cleared")
	r=fresh()
	r.action(0,"go","game")
	r.action(1,"go","game")
	tick(r,2.5)
	r.action(0,"pulse")
	tick(r,1)
	ok(r.bridge==0,"one controller cannot advance")
	for i in 6:
		r.action(0,"pulse")
		r.action(1,"pulse")
		tick(r,2)
	ok(r.kids[0].score==15 and r.kids[1].score==15,"two children receive own points")
	r.action(0,"go","desk")
	ok(r.bridge==0,"abandon bridge")
	r=fresh()
	r.kids[0].history["ice"]=0
	r.time=21
	r.p=r.kids[0].pos
	r.action(-1,"name","0:ice")
	ok(r.mistakes==1 and r.marked[0]=="","old evidence expires")
	r=fresh()
	r.kids[0].score=60
	r.p=r.kids[0].pos
	r.action(0,"ask")
	ok(r.question==4 and not r.can_act() and r.kids[0].used,"forced homework")
	r.action(-1,"name","0:tv")
	r.action(0,"go","game")
	ok(r.kids[0].act=="explain","asking child cannot simultaneously play")
	ok(r.mistakes==0,"cannot accuse mid-question")
	tick(r,4.2)
	ok(r.can_act(),"free again after the question")
	r.kids[1].score=60
	r.check_win()
	ok(r.winner=="","one child short")
	r.kids[2].score=60
	r.check_win()
	ok(r.winner=="孩子","all three children win")
	r=fresh()
	ok(r.snapshot(-1).kids[0].score==-1 and r.snapshot(-1).kids[0].act=="hidden","parent view hides progress and other rooms")
	ok(r.snapshot(0).stamina==-1.0 and r.snapshot(-1).stamina==R.STAMINA_MAX,"children only learn when the parent is exhausted")
	r.marked=["tv","ice","game"]
	r.check_win()
	ok(r.winner=="家长","all three identified")
	r=fresh()
	tick(r,360.1)
	ok(r.winner=="平局","draw at end")
	if failures==0: print("PASS: stamina, repeated catches, wrong-claim penalty, sleep/bath/work, evidence, co-op, both victories")
	quit(1 if failures else 0)
