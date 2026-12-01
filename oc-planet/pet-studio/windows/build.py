"""Build the portable Windows x64 host with the Windows .NET Framework compiler."""
from pathlib import Path
import sys,subprocess,zipfile,os,urllib.request,hashlib,shutil,argparse
here=Path(__file__).resolve().parent;studio=here.parent
p=argparse.ArgumentParser()
p.add_argument('--out',type=Path,default=here/'out'/'win-x64');p.add_argument('--cache',type=Path,default=here/'out'/'packages')
args=p.parse_args();out=args.out.resolve();cache=args.cache.resolve()
out.mkdir(parents=True,exist_ok=True);cache.mkdir(parents=True,exist_ok=True)
nupkg=cache/'webview.nupkg'
if not nupkg.exists():
 urllib.request.urlretrieve('https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3179.45/microsoft.web.webview2.1.0.3179.45.nupkg',nupkg)
if hashlib.sha256(nupkg.read_bytes()).hexdigest()!='70bd381c5d67f97a6a80294001cde125ab5b24b6d36098ad901d8e15efd752d0':raise SystemExit('WebView2 SDK checksum mismatch')
with zipfile.ZipFile(nupkg) as z:
 for key in ('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt'):
  (out/('LICENSE-WebView2.txt' if key=='LICENSE.txt' else Path(key).name)).write_bytes(z.read(key))
subprocess.run([sys.executable,str(studio/'build_web.py')],check=True)
compiler=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
exe=out/'OCDeskPet.exe'
subprocess.run([str(compiler),'/nologo','/utf8output','/optimize+','/target:winexe','/platform:x64','/codepage:65001','/win32icon:'+str(here/'desk.ico'),'/out:'+str(exe),
 '/r:System.dll','/r:System.Core.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:System.Web.Extensions.dll',
 '/r:'+str(out/'Microsoft.Web.WebView2.WinForms.dll'),'/r:'+str(out/'Microsoft.Web.WebView2.Core.dll'),str(here/'DeskPet.cs')],check=True)
www=out/'studio';rt=www/'runtime';rt.mkdir(parents=True,exist_ok=True);shutil.copy2(studio/'index.html',www/'index.html')
for name in ('u2netp.onnx','ort-wasm-simd.wasm','LICENSE-onnxruntime.txt','LICENSE-U2Net.txt','ThirdPartyNotices-onnxruntime.txt'):shutil.copy2(studio/'runtime'/name,rt/name)
shutil.copy2(studio/'THIRD-PARTY.md',out/'THIRD-PARTY.md')
(out/'先读我.txt').write_text('桌宠工坊 · Windows 10/11 x64\n\n完整解压到同一个文件夹，再双击 OCDeskPet.exe。请保留 studio 文件夹及三个 DLL。需要 Microsoft Edge WebView2 Runtime；Windows 11 和多数 Windows 10 系统已自带。\n\n选择宠物图片、写房间设定，点「生成桌宠并入住」。小屋顶部的拖动手柄可移动窗口。返回工作台点「放到桌面」切换透明桌宠：左键摸摸、按住拖动、右键喂食或回家。托盘菜单可返回工作台或退出。\n\n图片和房间设定在本机处理；自动保存在当前系统用户的应用数据。导出 .ocpet 可以备份和迁移。\n','utf-8-sig')
archive=studio.parent/'downloads'/'OC-Pet-Studio-win-x64.zip';archive.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as bundle:
 for f in sorted([exe,out/'LICENSE-WebView2.txt',out/'THIRD-PARTY.md',out/'先读我.txt',out/'Microsoft.Web.WebView2.Core.dll',out/'Microsoft.Web.WebView2.WinForms.dll',out/'WebView2Loader.dll',www/'index.html',*rt.iterdir()]):
  bundle.write(f,'OC-Pet-Studio/'+f.relative_to(out).as_posix())
print(exe);print(archive,archive.stat().st_size,hashlib.sha256(archive.read_bytes()).hexdigest())
