"""Package real Godot movie-writer captures and review stills. Run after the three films."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np, imageio_ffmpeg, subprocess as sp, json, os
ROOT=Path(__file__).resolve().parents[1];LOG=ROOT/'.testlogs';OUT=ROOT/'docs/playtest'
FF=imageio_ffmpeg.get_ffmpeg_exe()
def ff(*args,read=False):
    return sp.run([FF,'-hide_banner','-loglevel','error','-nostdin','-y',*map(str,args)],stdout=sp.PIPE if read else sp.DEVNULL,check=True).stdout
def measure(a):
    return {'rms_dBFS':round(float(20*np.log10(max(np.sqrt(np.mean(a*a)),1.e-12))),2),'peak':round(float(abs(a).max()),4)}
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    entries=[('孩子：入座、写字、雪糕与双人手柄','action-final.avi'),('家长：不间断煎蛋','cut-cook.avi'),('电视后盖：从关电视到指认','cut-home.avi')]
    inputs=[];filters=[];meta=[';FFMETADATA1'];stats={};all_n=0
    for i,(name,file) in enumerate(entries):
        f=LOG/file;inputs.extend(['-i',str(f)])
        raw=ff('-i',f,'-an','-vf','scale=64:36','-f','rawvideo','-pix_fmt','gray','-',read=True)
        frames=np.frombuffer(raw,np.uint8).reshape(-1,64*36)
        live=np.flatnonzero(frames.std(axis=1)>7)
        first,end=int(live[0]),int(live[-1]+1);n=end-first
        v0,v1=first/30,end/30
        filters.append(f'[{i}:v]trim=start_frame={first}:end_frame={end},setpts=PTS-STARTPTS,scale=in_range=pc:out_range=tv,format=yuv420p[v{i}]')
        filters.append(f'[{i}:a]atrim=start={v0:.8f}:end={v1:.8f},asetpts=PTS-STARTPTS,afade=t=in:d=0.025,afade=t=out:st={max(0,n/30-.045):.8f}:d=0.045[a{i}]')
        audio=np.frombuffer(ff('-i',f,'-map','0:a:0','-ac','1','-ar','12000','-f','f32le','-',read=True),'<f4')
        stats[name]={'start_s':round(all_n/30,3),'frames':n,**measure(audio)}
        meta+=['[CHAPTER]','TIMEBASE=1/30000',f'START={all_n*1000}',f'END={(all_n+n)*1000}',f'title={name}'];all_n+=n
    chapters=LOG/'reel-chapters.txt';chapters.write_text('\n'.join(meta)+'\n',encoding='utf-8')
    filters.append('[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[v][a]')
    video=OUT/'summer-home.mp4'
    ff(*inputs,'-f','ffmetadata','-i',chapters,'-filter_complex',';'.join(filters),'-map','[v]','-map','[a]','-map_metadata','3','-map_chapters','3','-c:v','libx264','-preset','fast','-crf','17','-c:a','aac','-b:a','192k','-movflags','+faststart',video)
    # Decode the delivered MP4, including the final frame and all chapter audio.
    after=np.frombuffer(ff('-xerror','-i',video,'-an','-vf','scale=64:36','-f','rawvideo','-pix_fmt','gray','-',read=True),np.uint8).reshape(-1,2304)
    audio=np.frombuffer(ff('-xerror','-i',video,'-map','0:a:0','-ac','1','-ar','12000','-f','f32le','-',read=True),'<f4')
    assert len(after)==all_n and abs(len(audio)/12000-all_n/30)<.10
    assert after.std(axis=1).min()>7 and all(d['rms_dBFS']>-48 for d in stats.values())
    info={'frames':len(after),'duration':len(after)/30,'size_bytes':video.stat().st_size,'audio':measure(audio),'chapters':stats}
    rooms=[('living','客厅'),('crt','显像管电视'),('study','作业区'),('faces','三个孩子'),('kitchen','厨房'),('balcony','阳台'),('bedroom','主卧'),('bath','卫生间'),('hall','南翼过道'),('kids','儿童房'),('dining','餐厅'),('store','储物间'),('laundry','洗衣房'),('guest','客房'),('corridor','公共楼道')]
    font=ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts/msyh.ttc'),18)
    dest=OUT/'stills';dest.mkdir(exist_ok=True);shots=LOG/'delivery-stills'
    atlas=Image.new('RGB',(1200,5*255),'#203630');draw=ImageDraw.Draw(atlas)
    for i,(key,title) in enumerate(rooms+[('play-child','孩子第一人称'),('play-parent','家长第一人称')]):
        im=Image.open(shots/(key+'.png')).convert('RGB');im.save(dest/(key+'.jpg'),quality=93,subsampling=0)
        if i<15:
            x,y=i%3*400,i//3*255;atlas.paste(im.resize((400,225),Image.Resampling.LANCZOS),(x,y));draw.text((x+9,y+227),title,font=font,fill='#fff1ce')
    atlas.save(OUT/'apartment.jpg',quality=92)
    comp=Image.new('RGB',(1360,3*414),'#203630');draw=ImageDraw.Draw(comp)
    for i,(key,title) in enumerate([('play-child','落笔位置与离座提示'),('faces','旁观时三个孩子的完整身体'),('play-parent','锅沿、锅铲与双手')]):
        for j,folder in enumerate([LOG/'art-v1',shots]):
            im=Image.open(folder/(key+'.png')).convert('RGB');x,y=j*680,i*414
            comp.paste(im.resize((680,382),Image.Resampling.LANCZOS),(x,y))
            draw.text((x+11,y+384),('修正前' if j==0 else '修正后')+'   /   '+title,font=font,fill='#fff1ce')
    comp.save(OUT/'comparison.jpg',quality=93)
    for sub in ['art-v1','delivery-stills']:
        a=np.asarray(Image.open(LOG/sub/'play-child.png').convert('RGB').resize((960,540)))
        info[sub]={'desk':np.median(a[263:277,487:599],axis=(0,1)).tolist(),'page':np.median(a[341:365,596:636],axis=(0,1)).tolist()}
    info['performance']=json.loads((LOG/'frame-times.json').read_text(encoding='utf-8'))
    (OUT/'verification.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(info,ensure_ascii=False))
if __name__=='__main__':main()
