extends RefCounted
# Local game discovery: a client asks once on its LAN; the host replies directly
# to that client's ephemeral port. No accounts, public service or IP range scan.
const PORT=24782
const REQUEST="SUMMERTV/1 rooms?"
const PREFIX="SUMMERTV/1 room "
var server:PacketPeerUDP
var client:PacketPeerUDP
var addresses={}
var until=0
var again=0
var destination=""
var scanned=false
func close():
	if server:server.close();server=null
	if client:client.close();client=null
	addresses.clear();scanned=false
func listen():
	server=PacketPeerUDP.new()
	if server.bind(PORT,"0.0.0.0")!=OK:server=null;return false
	return true
func scan(to="255.255.255.255"):
	if client:client.close()
	addresses.clear();scanned=true;client=PacketPeerUDP.new()
	if client.bind(0,"0.0.0.0")!=OK:client=null;return false
	destination=to;client.set_broadcast_enabled(true)
	until=Time.get_ticks_msec()+2400;again=0;return true
func poll(size,rule,adult,playing):
	var now=Time.get_ticks_msec()
	if server:
		for j in mini(8,server.get_available_packet_count()):
			var pkt=server.get_packet()
			if pkt.size()>40 or pkt.get_string_from_ascii()!=REQUEST:continue
			server.set_dest_address(server.get_packet_ip(),server.get_packet_port())
			server.put_packet((PREFIX+"%d %d %d %d"%[size,rule,int(adult=="爸爸"),int(playing)]).to_ascii_buffer())
	if not client:return
	if now>=again and now<until:
		client.set_dest_address(destination,PORT);client.put_packet(REQUEST.to_ascii_buffer());again=now+650
	for j in mini(12,client.get_available_packet_count()):
		var pkt=client.get_packet()
		if pkt.size()>50:continue
		var line=pkt.get_string_from_ascii()
		if not line.begins_with(PREFIX):continue
		var fields=line.trim_prefix(PREFIX).split(" ",false)
		if fields.size()!=4:continue
		var v=[]
		for s in fields:
			if s.is_valid_int():v.append(int(s))
		if v.size()!=4 or v[0]<0 or v[0]>3 or v[1]<0 or v[1]>2 or v[2] not in [0,1] or v[3] not in [0,1]:continue
		var ip=client.get_packet_ip()
		if addresses.size()<12 or addresses.has(ip):addresses[ip]=v
	if now>=until:client.close();client=null
