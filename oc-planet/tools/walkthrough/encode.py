"""Build chaptered H.264/AAC MP4 from timed browser frames and local Mandarin speech."""
import json, math, subprocess, wave, time, textwrap
from pathlib import Path
import numpy as np, imageio_ffmpeg
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parent
D=P/'render';D.mkdir(exist_ok=True)
MEDIA=P/'media';MEDIA.mkdir(exist_ok=True)
scenes=json.loads((P/'narration.json').read_text('utf-8'))
ff=imageio_ffmpeg.get_ffmpeg_exe()
def call(args): subprocess.run([ff,'-hide_banner','-loglevel','error','-y',*map(str,args)],check=True)
def font(s,b=False):return ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if b else 'msyh.ttc'),s)
def stamp(t):
 m=int(round(t*1000));return f'{m//3600000:02}:{m//60000%60:02}:{m//1000%60:02},{m%1000:03}'
def wrap(s,n):
 lines=textwrap.wrap(s,width=n,break_long_words=True)
 for i in range(1,len(lines)):
  while lines[i] and lines[i][0] in '，。！？、；：':
   lines[i-1]+=lines[i][0];lines[i]=lines[i][1:]
 return lines
total=0; pieces=[];subs=[];meta=[';FFMETADATA1','title=OC 星球 · 角色玩法实录','artist=OC 星球']; desc=[]
for i,(id,title,words) in enumerate(scenes):
 d=P/'capture'/id
 for j in range(420):
  if (d/'timing.json').exists():break
  time.sleep(1)
 tm=json.loads((d/'timing.json').read_text())
 ticks=math.ceil(tm['duration']*25)
 if id=='end':ticks+=12
 samples={min(ticks-1,round(t*25)):n for t,n in tm['frames']}; seq=sorted(samples); lines=['ffconcat version 1.0']
 for a,b in zip(seq,seq[1:]+[ticks]):
  lines+=["file '"+(d/samples[a]).as_posix()+"'",'duration %.4f'%((b-a)/25)]
 lines+=["file '"+(d/samples[seq[-1]]).as_posix()+"'"]
 (D/(id+'.txt')).write_text('\n'.join(lines),encoding='utf-8')
 strip=Image.new('RGB',(1440,100),'#222c31');g=ImageDraw.Draw(strip)
 g.rectangle((0,0,1440,3), fill='#4b5658');g.rectangle((0,0,1440*(i+1)/len(scenes),3),fill='#eda958')
 g.text((25,14),f'ORBIT CLUB    /    {i+1:02} — {len(scenes):02}',font=font(14,True),fill='#efb16b')
 g.text((24,43),title,font=font(25,True),fill='#fff6e5')
 g.line((292,21,292,80),fill='#596569',width=1)
 rows=wrap(words,44)
 for n,row in enumerate(rows):
  g.text((318,(16 if len(rows)>1 else 32)+n*32),row,font=font(24),fill='#fff9ed')
 strip.save(D/(id+'.png'))
 f=D/(id+'.mp4')
 call(['-f','concat','-safe','0','-i',D/(id+'.txt'),'-loop','1','-framerate','25','-i',D/(id+'.png'),
  '-filter_complex','[0:v]fps=25,scale=1440:710,setsar=1,tpad=stop_mode=clone:stop_duration=1[a];[1:v]format=yuv420p[b];[a][b]vstack=inputs=2,format=yuv420p[v]',
  '-map','[v]','-frames:v',ticks,'-c:v','libx264','-threads','4','-preset','veryfast','-crf','19','-pix_fmt','yuv420p',f])
 with wave.open(str(P/'audio'/(id+'.wav'))) as w:
  hz=w.getframerate(); x=np.frombuffer(w.readframes(w.getnframes()),'<i2')
 n=ticks*hz//25; audio=np.zeros(n,dtype='<i2');offset=int(.23*hz);assert len(x)+offset<=n
 audio[offset:offset+len(x)]=x;pieces.append(audio)
 start=total/25;end=(total+ticks)/25
 subs.append(f'{i+1}\n{stamp(start+.23)} --> {stamp(start+.23+len(x)/hz)}\n'+ '\n'.join(rows)+'\n')
 meta+=['[CHAPTER]','TIMEBASE=1/1000',f'START={round(start*1000)}',f'END={round(end*1000)}','title='+title]
 desc.append(f'{int(start)//60:02}:{int(start)%60:02}　{title}');total+=ticks
 print(id,ticks,flush=True)
(D/'chapters.txt').write_text('\n'.join(meta)+'\n','utf-8')
(MEDIA/'walkthrough.zh-CN.srt').write_text('\n'.join(subs),'utf-8')
(MEDIA/'chapters.txt').write_text('\n'.join(desc)+'\n','utf-8')
with wave.open(str(D/'mix.wav'),'wb') as w:
 w.setnchannels(1);w.setsampwidth(2);w.setframerate(hz);w.writeframes(np.concatenate(pieces).tobytes())
(D/'sequence.txt').write_text('ffconcat version 1.0\n'+'\n'.join("file '"+id+".mp4'" for id,_,_ in scenes),'utf-8')
call(['-f','concat','-safe','0','-i',D/'sequence.txt','-i',D/'mix.wav','-f','ffmetadata','-i',D/'chapters.txt','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','112k','-af','loudnorm=I=-17:TP=-1.5:LRA=9','-ar','44100','-metadata:s:a:0','language=zho','-movflags','+faststart',MEDIA/'walkthrough.mp4'])
print('total seconds',total/25,'bytes',(MEDIA/'walkthrough.mp4').stat().st_size,flush=True)
