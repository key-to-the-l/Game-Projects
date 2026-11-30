"""Publish a verified Godot movie and four matching viewport stills to the album."""
from pathlib import Path
import sys, subprocess, shutil, re
from PIL import Image
import imageio_ffmpeg
root=Path(__file__).resolve().parents[1]; dest=root/'docs'/'2000'
src,shots=map(Path,sys.argv[1:3]); ff=imageio_ffmpeg.get_ffmpeg_exe()
target=dest/'after-school.mp4'
subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-i',str(src),'-map','0:v:0','-map','0:a:0',
    '-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','144k','-movflags','+faststart',str(target)],check=True)
out=subprocess.run([ff,'-hide_banner','-nostats','-i',str(target),'-af','volumedetect','-f','null','-'],capture_output=True,check=True).stderr.decode(errors='replace')
peak=re.search(r'max_volume: ([-.0-9]+) dB',out)
if not peak or float(peak[1]) < -68:raise ValueError('Missing or silent recorded room audio')
for key in ['cartoon','writing','poem','nap']:
    p=shots/('summer-'+key+'.jpg')
    with Image.open(p) as im:
        if im.size!=(1152,648):raise ValueError(str(im.size))
    shutil.copyfile(p,dest/p.name)
print('\n'.join(x.strip() for x in out.splitlines() if 'Duration:' in x or 'Video: h264' in x or 'Audio: aac' in x or 'max_volume' in x))
