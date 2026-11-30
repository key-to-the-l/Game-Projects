"""Independent native viewports; command log and screenshots are the only observations."""
import sys,time,json,subprocess,os,threading,concurrent.futures
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];OUTPUT=ROOT/'.testlogs/qa-user'
GODOT=next((Path.home()/'Desktop').glob('Godot_v4.7.1-stable_win64.exe'))
def launch(who):
    out=OUTPUT/who
    out.mkdir(parents=True,exist_ok=True)
    assert not (out/'ready').exists(),f'choose fresh run id: {who}'
    si=subprocess.STARTUPINFO();si.dwFlags|=subprocess.STARTF_USESHOWWINDOW;si.wShowWindow=0
    with (out/'stdout.log').open('wb') as log:
        p=subprocess.Popen([str(GODOT),'--path',str(ROOT),'--position','-6000,-6000','--resolution','1280x720','--fixed-fps','60','--max-fps','120','--audio-driver','Dummy','--log-file',str(out/'engine.log'),'--script','res://tests/playthrough_viewport.gd','--',who],cwd=ROOT,stdout=log,stderr=log,startupinfo=si)
    (out/'pid').write_text(str(p.pid))
    for j in range(220):
        if (out/'ready').exists():return who
        if p.poll() is not None:break
        time.sleep(.1)
    raise RuntimeError((out/'engine.log').read_text('utf8')[-1200:])
def act(who,frames=8,events=(),label='',film=True,quit=False):
    out=OUTPUT/who;ident=str(time.time_ns());msg=dict(id=ident,frames=frames,events=sorted(events,key=lambda e:e[0]),label=label,film=film,quit=quit)
    seq=len(list(out.glob('queue*.flag')));t=out/f'queue{seq}.json';t.write_text(json.dumps(msg),encoding='utf8');(out/f'queue{seq}.flag').touch()
    with (out/'input.jsonl').open('a',encoding='utf8') as f:f.write(json.dumps(msg,ensure_ascii=False)+'\n')
    if quit:return
    end=time.monotonic()+max(35,frames/15+30)
    while time.monotonic()<end:
        try:
            if (out/'done').read_text()==ident:return who
        except OSError:pass
        time.sleep(.055)
    raise RuntimeError(who+' did not finish '+label)
def together(batch):
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(batch)) as ex:return [f.result() for f in [ex.submit(act,who,**v) for who,v in batch.items()]]
if __name__=='__main__':
    if sys.argv[1]=='start':
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:print(list(ex.map(launch,sys.argv[2:])))
    elif sys.argv[1]=='batch':print(together(json.load(sys.stdin)))

