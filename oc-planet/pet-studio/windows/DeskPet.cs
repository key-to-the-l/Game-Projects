using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [STAThread] static void Main(string[] args) {
        SetProcessDPIAware(); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        bool test=args.Length==2 && args[0]=="--self-test";
        string pack=!test&&args.Length==1&&Path.GetExtension(args[0]).Equals(".ocpet",StringComparison.OrdinalIgnoreCase)?Path.GetFullPath(args[0]):null;
        Application.Run(new Studio(test?Path.GetFullPath(args[1]):null,pack));
    }
}
internal sealed class Studio : Form {
    const string Host="room.orbit.local";
    readonly WebView2 web=new WebView2(); readonly JavaScriptSerializer json=new JavaScriptSerializer { MaxJsonLength=16*1024*1024 };
    readonly string log; readonly bool test; readonly NotifyIcon tray=new NotifyIcon();string pendingPack;
    PetWindow pet; Bitmap atlas; Rectangle oldBounds; bool mini=false, testing=false,closing=false; string petName="桌宠",food="零食";
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr w,int msg,IntPtr p,IntPtr l);
    public Studio(string report,string pack) {
        pendingPack=pack;
        log=report;test=report!=null;Text="OC 星球 · 桌宠工坊";Font=new Font("Microsoft YaHei UI",10);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);BackColor=Color.FromArgb(248,246,237);
        StartPosition=FormStartPosition.Manual;var a=Screen.PrimaryScreen.WorkingArea;
        ClientSize=new Size(Math.Min(1180,a.Width-32),Math.Min(810,a.Height-48));
        Location=test?new Point(-24000,-22000):new Point(a.Left+(a.Width-Width)/2,a.Top+(a.Height-Height)/2);
        oldBounds=Bounds;ShowInTaskbar=!test;web.Dock=DockStyle.Fill;Controls.Add(web);Shown+=async delegate { await Start(); };
        var menu=new ContextMenuStrip();menu.Items.Add("桌宠工作台",null,delegate { Open(false); });menu.Items.Add("桌面小屋",null,delegate { Open(true); });menu.Items.Add("只显示桌宠",null,delegate{FloatPet();});menu.Items.Add(new ToolStripSeparator());menu.Items.Add("退出工坊",null,delegate {Close();});
        tray.ContextMenuStrip=menu;tray.Icon=Icon;tray.Text="OC 星球 · 桌宠工坊";tray.Visible=!test;tray.DoubleClick+=delegate{Open(false);};
    }
    async Task Start(){
      try {
        string baseDir=AppDomain.CurrentDomain.BaseDirectory,assets=Path.Combine(baseDir,"studio");
        if(!File.Exists(Path.Combine(assets,"index.html")))throw new FileNotFoundException("请完整解压桌面版 ZIP，保留 exe 旁边的 studio 文件夹。");
        string profile=test?Path.Combine(Path.GetDirectoryName(log),"webview-test-"+Process.GetCurrentProcess().Id):
          Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"OrbitDeskPet","WebView2");
        var env=await CoreWebView2Environment.CreateAsync(null,profile);await web.EnsureCoreWebView2Async(env);
        var core=web.CoreWebView2;core.Settings.IsStatusBarEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
        core.SetVirtualHostNameToFolderMapping(Host,assets,CoreWebView2HostResourceAccessKind.DenyCors);
        core.NavigationStarting+=(s,e)=>{if(!Trusted(e.Uri))e.Cancel=true;};
        core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
        core.WebMessageReceived+=Receive;core.Navigate("https://"+Host+"/index.html");
        if(test){await Task.Delay(40000);if(!IsDisposed && !closing)Fail("桌面自检超时。");}
      }catch(Exception err){Fail(err.Message);}
    }
    static bool Trusted(string s){Uri u;return Uri.TryCreate(s,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&u.Host==Host;}
    void Fail(string msg){if(closing)return;if(test){File.WriteAllText(log,"FAIL: "+msg);Environment.ExitCode=1;}else MessageBox.Show(this,msg+"\n\n桌面版需要 Microsoft Edge WebView2 Runtime。","桌宠工坊",MessageBoxButtons.OK,MessageBoxIcon.Information);Close();}
    static string Field(Dictionary<string,object> m,string k){object v;return m.TryGetValue(k,out v)?v as string??"":"";}
    async void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs e){
      if(!Trusted(e.Source))return;
      try{
        var m=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
        switch(Field(m,"type")){
         case "atlas":
          string uri=Field(m,"png");const string pre="data:image/png;base64,";
          if(!uri.StartsWith(pre,StringComparison.Ordinal)||uri.Length>15*1024*1024)return;
          using(var ms=new MemoryStream(Convert.FromBase64String(uri.Substring(pre.Length))))
          using(var input=new Bitmap(ms)){
            if(input.Width!=192*16||input.Height!=192*6)return;
            var replacement=new Bitmap(input);var old=atlas;atlas=replacement;petName=Field(m,"name");food=Field(m,"food")=="山桃"?"山桃":"零食";if(pet!=null)pet.SetArt(atlas,petName,food);if(old!=null)old.Dispose();
          }break;
         case "studio": Mode(false);break;
         case "compact": Mode(true);break;
         case "drag": if(mini&&!test){ReleaseCapture();SendMessage(Handle,0xA1,new IntPtr(2),IntPtr.Zero);}break;
         case "float": FloatPet();break;
         case "motion": if(pet!=null)pet.Motion(Field(m,"kind"));break;
         case "export": Export(Field(m,"name"),Field(m,"data"));break;
         case "ready": if(test&&!testing){testing=true;await SelfTest();}else if(pendingPack!=null){string file=pendingPack;pendingPack=null;var fi=new FileInfo(file);if(fi.Exists&&fi.Length<=590000)Tell(new {type="openPack",data=File.ReadAllText(file)});}break;
        }
      }catch(Exception err){if(test)Fail(err.Message);}
    }
    void Export(string name,string text){
        if(text.Length>590000||test)return; foreach(char c in Path.GetInvalidFileNameChars())name=name.Replace(c,'_');
        using(var f=new SaveFileDialog{Filter="桌宠包 (*.ocpet)|*.ocpet",DefaultExt="ocpet",AddExtension=true,FileName=name+".ocpet"})if(f.ShowDialog(this)==DialogResult.OK)File.WriteAllText(f.FileName,text,new UTF8Encoding(false));
    }
    void Tell(object data){if(web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsJson(json.Serialize(data));}
    public void Interact(string action){Tell(new {type="petAction",key=action});}
    public void Journal(){Open(true);Tell(new {type="care"});}
    void Mode(bool toMini){
      if(toMini==mini)return;
      var a=Screen.FromRectangle(Bounds).WorkingArea;
      if(toMini){oldBounds=Bounds;mini=true;WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;TopMost=!test;
        int w=Math.Min(440,a.Width);ClientSize=new Size(w,w*520/820);Location=test?new Point(-24000,-22000):new Point(a.Right-Width-16,a.Bottom-Height-16);
      }else{mini=false;TopMost=false;FormBorderStyle=FormBorderStyle.Sizable;Bounds=oldBounds;}
    }
    public void Open(bool small){
      if(closing)return;if(pet!=null)pet.Hide();Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Mode(small);
      Tell(new {type=small?"compact":"return"});if(!test)Activate();
    }
    void FloatPet(){
      if(atlas==null)return;if(pet==null||pet.IsDisposed)pet=new PetWindow(this,test);
      pet.SetArt(atlas,petName,food);pet.Show();pet.DrawFrame();Hide();
    }
    async Task SelfTest(){
      if(atlas==null)throw new Exception("桌宠动画未到达宿主。");
      await web.ExecuteScriptAsync("(async()=>{try{let c=PetEngine.canvas(300);let g=c.getContext('2d');g.fillStyle='#b7b2a2';g.fillRect(0,0,300,300);let im=await PetEngine.decode(document.querySelector('#thumb').src);g.drawImage(im,45,10,210,275);let cut=await PetEngine.cut(c.toDataURL(),'ai');window.nativeSeg=cut.method.includes('AI')?'ok':'wrong';}catch(e){window.nativeSeg='failed: '+e.message;}})();");
      string seg="null";for(int i=0;i<120;i++){await Task.Delay(150);seg=await web.ExecuteScriptAsync("window.nativeSeg||null");if(seg!="null")break;}
      if(seg!="\"ok\"")throw new Exception("桌面离线照片分割失败："+seg);
      await web.ExecuteScriptAsync("document.querySelector('#compact').click()");await Task.Delay(270);
      if(!mini)throw new Exception("小屋未进入桌面小窗。");
      await web.ExecuteScriptAsync("document.querySelector('#mini-return').click()");await Task.Delay(270);
      if(mini)throw new Exception("未返回工作台。");
      await web.ExecuteScriptAsync("document.querySelector('#float').click()");await Task.Delay(300);
      if(pet==null||!pet.Visible||!pet.LastBlit)throw new Exception("逐像素透明桌宠绘制失败。");
      Interact("pet");await Task.Delay(220);if(pet.Current!="happy")throw new Exception("桌宠触摸消息未往返。");
      Open(false);await Task.Delay(200);if(!Visible||pet.Visible)throw new Exception("桌宠未正确收回。");
      File.WriteAllText(log,"PASS: local WebView2 studio; offline ONNX segmentation; atlas 3072x1152; compact and restore; per-pixel layered window; touch round-trip; return to studio.");
      Close();
    }
    protected override void OnFormClosed(FormClosedEventArgs e){closing=true;tray.Visible=false;tray.Dispose();if(pet!=null)pet.Dispose();if(atlas!=null)atlas.Dispose();web.Dispose();base.OnFormClosed(e);}
}

internal sealed class PetWindow : Form {
    [StructLayout(LayoutKind.Sequential)] struct Pt { public int X,Y;public Pt(int x,int y){X=x;Y=y;}}
    [StructLayout(LayoutKind.Sequential)] struct Sz {public int X,Y;public Sz(int x,int y){X=x;Y=y;}}
    [StructLayout(LayoutKind.Sequential,Pack=1)] struct Blend {public byte Op,Flags,Alpha,Format;}
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h,IntPtr dc);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
    [DllImport("user32.dll",SetLastError=true)] static extern bool UpdateLayeredWindow(IntPtr h,IntPtr dst,ref Pt p,ref Sz sz,IntPtr src,ref Pt from,int key,ref Blend blend,int flags);
    readonly Studio studio; readonly Timer timer=new Timer{Interval=80};readonly Stopwatch clock=Stopwatch.StartNew();readonly ToolStripItem feedMenu; Bitmap art;
    readonly string[] acts={"idle","walk","happy","eat","drink","sleep"};public string Current="idle";double until;public bool LastBlit;
    Point click,origin;bool pressed,moved;
    public PetWindow(Studio s,bool test){studio=s;FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=!test;StartPosition=FormStartPosition.Manual;
      Size=new Size(186,186);var a=Screen.FromControl(s).WorkingArea;
      Location=test?new Point(-23000,-21000):new Point(a.Right-Width-48,a.Bottom-Height-24);
      var menu=new ContextMenuStrip();menu.Items.Add("摸摸它",null,delegate {studio.Interact("pet");});feedMenu=menu.Items.Add("喂一份零食",null,delegate {studio.Interact("feed");});
      menu.Items.Add("记一条待办",null,delegate {studio.Journal();});menu.Items.Add("回桌面小屋",null,delegate {studio.Open(true);});menu.Items.Add("打开工作台",null,delegate {studio.Open(false);});
      menu.Items.Add(new ToolStripSeparator());menu.Items.Add("退出工坊",null,delegate {studio.Close();});ContextMenuStrip=menu;
      timer.Tick+=delegate {if(Visible)DrawFrame();};
      VisibleChanged+=delegate{if(Visible)timer.Start();else timer.Stop();};
    }
    protected override CreateParams CreateParams {get{var cp=base.CreateParams;cp.ExStyle|=0x80000|0x80;return cp;}}
    public void SetArt(Bitmap b,string name,string food){art=b;Text=name;feedMenu.Text="喂一份"+food;Current="idle";}
    public void Motion(string kind){if(Array.IndexOf(acts,kind)<0)return;Current=kind;until=clock.Elapsed.TotalSeconds+(kind=="sleep"?12:2.5);if(Visible)DrawFrame();}
    public void DrawFrame(){
      if(art==null||!IsHandleCreated)return;double t=clock.Elapsed.TotalSeconds;if(t>until)Current="idle";int k=Array.IndexOf(acts,Current),f=(int)(t*(k==0?6:k==5?4:12))%16;
      using(var bmp=new Bitmap(Width,Height,PixelFormat.Format32bppPArgb)){
       using(var g=Graphics.FromImage(bmp)){g.CompositingMode=CompositingMode.SourceCopy;g.Clear(Color.Transparent);g.InterpolationMode=InterpolationMode.HighQualityBilinear;
        g.DrawImage(art,new Rectangle(0,0,Width,Height),new Rectangle(f*192,k*192,192,192),GraphicsUnit.Pixel);}
       IntPtr dc=GetDC(IntPtr.Zero),mem=CreateCompatibleDC(dc),bitmap=bmp.GetHbitmap(Color.FromArgb(0)),old=SelectObject(mem,bitmap);
       try{var dest=new Pt(Left,Top);var sz=new Sz(Width,Height);var src=new Pt(0,0);var bf=new Blend{Alpha=255,Format=1};LastBlit=UpdateLayeredWindow(Handle,dc,ref dest,ref sz,mem,ref src,0,ref bf,2);}
       finally{SelectObject(mem,old);DeleteObject(bitmap);DeleteDC(mem);ReleaseDC(IntPtr.Zero,dc);}
      }
    }
    protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);if(e.Button==MouseButtons.Left){pressed=true;moved=false;click=PointToScreen(e.Location);origin=Location;Capture=true;}}
    protected override void OnMouseMove(MouseEventArgs e){base.OnMouseMove(e);if(!pressed)return;Point pos=PointToScreen(e.Location);int dx=pos.X-click.X,dy=pos.Y-click.Y;if(Math.Abs(dx)+Math.Abs(dy)>5)moved=true;
      if(moved){var a=Screen.FromPoint(pos).WorkingArea;Location=new Point(Math.Max(a.Left,Math.Min(a.Right-Width,origin.X+dx)),Math.Max(a.Top,Math.Min(a.Bottom-Height,origin.Y+dy)));}}
    protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);if(e.Button==MouseButtons.Left&&pressed){pressed=false;Capture=false;if(!moved)studio.Interact("pet");}}
    protected override void Dispose(bool disposing){if(disposing)timer.Dispose();base.Dispose(disposing);}
}
