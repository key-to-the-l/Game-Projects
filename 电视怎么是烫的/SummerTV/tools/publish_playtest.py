"""Publish review-only evidence, from recorded viewport pixels and ordinary input traces."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from bisect import bisect_right
import os,json,shutil,subprocess,numpy as np,imageio_ffmpeg
ROOT=Path(__file__).resolve().parents[1];src=ROOT/'.testlogs/qa-user';dst=ROOT/'docs/玩家实测';dst.mkdir(exist_ok=True)
font=lambda n:ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts/msyh.ttc'),n)
names={'M':'妈妈','S':'姐姐','E':'大宝','K':'小宝','F':'妈妈','A':'姐姐','B':'大宝','C':'小宝','Solo':'姐姐','Replay':'姐姐'}
def log(w):return [json.loads(l) for l in (src/w/'input.jsonl').read_text('utf8').splitlines() if not json.loads(l).get('quit')]
def endpoint(w,label):
    t=0
    for msg in log(w):
        t+=msg['frames']
        if msg['label']==label:return t
    raise ValueError(w+label)
def shot(w,label):
    return next((src/w).glob('*-'+label+'.jpg'))
def board(key, pairs,labels):
    s=Image.new('RGB',(1280,395),'#20312e');d=ImageDraw.Draw(s)
    for j,(who,lab) in enumerate(pairs):
        s.paste(Image.open(shot(who,lab)).resize((640,360),Image.Resampling.LANCZOS),(640*j,0))
        d.text((640*j+12,363),labels[j],font=font(18),fill='#f8efd8')
    s.save(dst/(key+'.jpg'),quality=93,subsampling=0)
board('01-spawn',[('S','spawn'),('A','spawn-fixed')],['修前：姐姐开局正对另一名孩子的后脑','修后：同一角色可见茶几、电视与首步提示'])
board('02-result',[('M','match1-finish'),('F','final-scoreboard')],['修前：三人都被抓，结算只剩三个 00','修后：剩余都是 0，但每人本局都拿过 18'])
board('03-full',[('Solo','full-room-later'),('X','room-full')],['修前：满房也提示检查地址和网络','修后：同一地址，明确告知三个位置已满'])
board('04-pc',[('Solo','race-crash'),('Replay','race-crash')],['修前：撞车后仍显示通用操作说明','修后：底部直接提示撞车与重玩'])
board('05-rejoin',[('E','client-left-tv-on'),('E','ice-eaten')],['大宝从进行中的对局返回封面','重新加入同一局，冰箱取出雪糕后沿厨房门离开'])
for who in ['M','S','E','K','F','A','B','C','Solo','Replay','X']:
    d=dst/'inputs';d.mkdir(exist_ok=True)
    shutil.copyfile(src/who/'input.jsonl',d/(who+'.jsonl'))
def encode(key,roles,begin,finish):
    # 45 game ticks per captured frame (0.75 s); 4 playback frames per sample at 20 fps.
    # Align four peers by submitted input ticks. This is not a wall-clock latency measurement.
    frames=[];targets=[];times=[]
    for w in roles:
        frames.append(sorted((int(f.stem),f) for f in (src/w/'film').glob('*.jpg')))
        times.append(([0 if begin is None else endpoint(w,begin),endpoint(w,finish)]))
        targets.append(Image.open(shot(w,finish)).convert('RGB').resize((640,360),Image.Resampling.LANCZOS))
    multiple=len(roles)>1;W,H=(1280,768) if multiple else (640,384)
    p=subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-framerate','20','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(dst/(key+'.mp4'))],stdin=subprocess.PIPE)
    def compose(imgs):
        canvas=Image.new('RGB',(W,H),'#1f3834');d=ImageDraw.Draw(canvas)
        for i,im in enumerate(imgs):
            x=(i%2)*640;y=(i//2)*384
            canvas.paste(im,(x,y+24));d.text((x+8,y),names[roles[i]],font=font(15),fill='#fceecf')
        return canvas.tobytes()
    ticks=range(0,max(b-a for a,b in times)+1,45)
    for tick in ticks:
        imgs=[];matches=[]
        for i,group in enumerate(frames):
            target=times[i][0]+tick;idx=max(0,bisect_right([v[0] for v in group],target)-1);im=Image.open(group[idx][1]).convert('RGB');imgs.append(im)
            a=np.array(im)[80:202,225:415].astype(float);b=np.array(targets[i])[80:202,225:415].astype(float)
            matches.append(np.abs(a-b).mean()<7.5)
        p.stdin.write(compose(imgs)*4)
        if all(matches) and tick>300:break
    p.stdin.write(compose(targets)*28);p.stdin.close()
    if p.wait():raise RuntimeError(key)
    print(key, 'ok',flush=True)
encode('01-family-wins',['M','S','E','K'],None,'match1-finish')
encode('02-kids-win',['M','S','E','K'],'match1-finish','match2-scoreboard')
encode('03-solo-sister',['Solo'],None,'cover-team')
encode('04-family-retest',['F','A','B','C'],None,'final-scoreboard')
encode('05-solo-retest',['Replay'],None,'cover-team')

