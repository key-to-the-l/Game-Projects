extends RefCounted
# Each CRT has its own little cartridge. A gate may contain one or two cars;
# physical steering and passing a gate earn joy. Leaving a key held at the curb does not.
var lane=0.
var depth=0.
var gates=0
var phase=0 # ready, driving, crash
var steered=false
const PATTERN=[2,5,1,6,3,4,5,2,3,6,1]
static func traffic(g):return PATTERN[g%PATTERN.size()]
func reset():
	lane=0.;depth=0.;gates=0;phase=0;steered=false
func launch():
	if phase==1:return
	reset();phase=1
func advance(dt,axis):
	if phase!=1:return false
	var old=lane;lane=clampf(lane+axis*dt*2.65,-1.,1.)
	if absf(lane-old)>.001:steered=true
	depth+=dt*minf(.94,.50+.022*gates)
	var mask=traffic(gates)
	if depth>=.85 and depth<=1.02:
		for j in 3:
			if (mask&(1<<j)) and absf(lane-(j-1))<.56:
				phase=2;return false
	if depth>=1.:
		depth=fmod(depth,1.);gates+=1
		var earned=steered;steered=false;return earned
	return false
func frame():
	return phase|(roundi((lane+1.)*48.)<<2)|(roundi(depth*72.)<<9)|((gates%8192)<<16)
