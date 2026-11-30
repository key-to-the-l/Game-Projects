"""Make a precompressed copy for static hosts which serve .gz with Content-Encoding: gzip."""
from pathlib import Path
import gzip,shutil
root=Path(__file__).resolve().parents[2]
src=root/'build-release-2000';out=root/'web-share-2000';out.mkdir(exist_ok=True)
for name in ['index.html','index.js','index.pck','index.wasm','index.png','index.icon.png','index.apple-touch-icon.png','index.audio.worklet.js','index.audio.position.worklet.js']:
    f=src/name
    if name in ['index.wasm','index.pck']:
        (out/(name+'.gz')).write_bytes(gzip.compress(f.read_bytes(),compresslevel=8,mtime=0))
    elif name=='index.js':
        js=f.read_text('utf8');a='return fetch(file).then(function (response) {'
        if js.count(a)!=1:raise ValueError('Godot loader changed; inspect before publishing.')
        js=js.replace(a,"return fetch((file.endsWith('.wasm') || file.endsWith('.pck')) ? file+'.gz' : file).then(function (response) {")
        (out/name).write_text(js,'utf8')
    else:shutil.copyfile(f,out/name)
shutil.copyfile(root/'SummerTV/three/print/FONT-LICENSE.txt',out/'FONT-LICENSE.txt')
print('Staged',sum(f.stat().st_size for f in out.iterdir()),'bytes')
