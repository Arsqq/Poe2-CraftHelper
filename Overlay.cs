using System;
using System.Collections.Generic;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly: System.Reflection.AssemblyProduct("Poe2 CraftHelper")]
[assembly: System.Reflection.AssemblyTitle("Poe2 CraftHelper")]
[assembly: System.Reflection.AssemblyVersion("0.3.0.4")]
[assembly: System.Reflection.AssemblyInformationalVersion("0.3.0-alpha.4")]

class Overlay : Form {
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mods,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int msg,IntPtr wp,IntPtr lp);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    delegate void ForegroundHook(IntPtr hook,uint ev,IntPtr hwnd,int obj,int child,uint thread,uint time);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint start,uint end,IntPtr module,ForegroundHook proc,uint pid,uint tid,uint flags);
    [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hook);

    readonly WebView2 ui=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Poe2CraftHelper");
    const string economy="https://poe.ninja/poe2/api/economy/";
    const string local="https://crafthelper.invalid/";
    readonly Dictionary<string,Tuple<DateTime,string>> cache=new Dictionary<string,Tuple<DateTime,string>>();
    readonly HashSet<string> fetching=new HashSet<string>();
    readonly ForegroundHook hook;
    IntPtr listener;
    bool bound,busy,russian,updating;
    string T(string en,string ru){return russian?ru:en;}
    readonly bool smoke;
    readonly bool onlineTest;
    public Overlay(bool test,bool online) {
        smoke=test;
        onlineTest=online;
        Text="Poe2 CraftHelper";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        hook=OnForeground;
        FormBorderStyle=FormBorderStyle.None;
        BackColor=Color.FromArgb(25,23,29);
        StartPosition=FormStartPosition.CenterScreen;
        TopMost=!test&&!online;
        double scale;
        using(var g=CreateGraphics()) scale=g.DpiX/96;
        var area=Screen.PrimaryScreen.WorkingArea;
        ClientSize=new Size(Math.Min(area.Width,(int)(980*scale)),Math.Min(area.Height,(int)(735*scale)));
        ui.Dock=DockStyle.Fill;
        ui.DefaultBackgroundColor=BackColor;
        Controls.Add(ui);
        Shown+=Initialize;
        FormClosed+=delegate{
            if(listener!=IntPtr.Zero)UnhookWinEvent(listener);
            if(bound)UnregisterHotKey(Handle,1);
        };
    }
    void Post(object message){
        if(!IsDisposed&&ui.CoreWebView2!=null)ui.CoreWebView2.PostWebMessageAsJson(json.Serialize(message));
    }
    async void Initialize(object sender,EventArgs args){
        try {
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(profile,"App"));
            await ui.EnsureCoreWebView2Async(env);
            var core=ui.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsZoomControlEnabled=false;
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.NavigationStarting+=(s,e)=>e.Cancel=e.Uri!=local+"index.html";
            core.SetVirtualHostNameToFolderMapping("crafthelper.invalid",Path.Combine(root,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.WebMessageReceived+=Message;
            core.Navigate(local+"index.html");
        }catch(Exception e){
            if(smoke)Environment.Exit(4);
            MessageBox.Show(T("Could not load Microsoft Edge WebView2.\n","Не удалось загрузить Microsoft Edge WebView2.\n")+e.Message,Text);
            Close();
        }
    }
    static bool IsGame(IntPtr hwnd){
        uint pid;
        if(GetWindowThreadProcessId(hwnd,out pid)==0)return false;
        try{
            using(var p=Process.GetProcessById((int)pid)){
                var name=p.ProcessName.ToLowerInvariant();
                return name=="pathofexile"||name=="pathofexile_x64"||name=="pathofexilesteam"||
                    name=="pathofexile_x64steam"||name=="pathofexileeg"||name=="pathofexile_x64eg"||name=="pathofexile2";
            }
        }catch{return false;}
    }
    void OnForeground(IntPtr h,uint ev,IntPtr hwnd,int obj,int child,uint thread,uint when){
        if(IsDisposed||hwnd!=GetForegroundWindow())return;
        if(IsGame(hwnd)){
            if(!bound){
                bound=RegisterHotKey(Handle,1,0x4002,0x51);
                if(!bound)Post(new {error=T("Ctrl+Q is already in use. Paste the item manually.","Ctrl+Q уже занята. Используйте ручную вставку.")});
            }
        }else if(bound){UnregisterHotKey(Handle,1);bound=false;}
    }
    protected override void WndProc(ref Message msg){
        if(msg.Msg==0x312&&msg.WParam.ToInt32()==1){CaptureItem();return;}
        base.WndProc(ref msg);
    }
    async void CaptureItem(){
        var game=GetForegroundWindow();
        if(busy||!IsGame(game))return;
        busy=true;
        try {
            for(int i=0;i<60&&(GetAsyncKeyState(17)<0||GetAsyncKeyState(81)<0);i++)await Task.Delay(20);
            if(game!=GetForegroundWindow()||GetAsyncKeyState(17)<0||GetAsyncKeyState(81)<0)return;
            uint before=GetClipboardSequenceNumber();
            SendKeys.SendWait("^c");
            await Task.Delay(230);
            if(game!=GetForegroundWindow())return;
            string text=before==GetClipboardSequenceNumber()?"":Clipboard.GetText();
            WindowState=FormWindowState.Normal;Activate();ui.Focus();
            if(text.Length<=16000&&(text.Contains("Rarity:")||text.Contains("Редкость:")))Post(new {item=text});
            else Post(new {error=T("No item copied. Hover the item and try again or paste manually.","Предмет не скопирован. Наведите курсор и повторите или вставьте текст вручную.")});
        }catch{Post(new {error=T("Clipboard unavailable. Try pasting the item.","Буфер обмена недоступен. Повторите вручную.")});}
        finally{busy=false;}
    }
    async Task<object> Get(string path){
        using(var client=new WebClient()){
            client.Encoding=Encoding.UTF8;
            client.Headers[HttpRequestHeader.UserAgent]="Poe2CraftHelper/0.3.0-alpha.4 (+https://github.com/Arsqq/Poe2-CraftHelper/issues)";
            var task=client.DownloadStringTaskAsync(new Uri(economy+path));
            if(await Task.WhenAny(task,Task.Delay(12000))!=task){client.CancelAsync();throw new TimeoutException();}
            return json.DeserializeObject(await task);
        }
    }
    async Task Markets(string league){
        if(league.Length>90||!fetching.Add(league))return;
        try{
            Tuple<DateTime,string> previous;
            if(cache.TryGetValue(league,out previous)&&DateTime.UtcNow-previous.Item1<TimeSpan.FromMinutes(45)){
                ui.CoreWebView2.PostWebMessageAsJson(previous.Item2);return;
            }
            var path="exchange/current/overview?league="+Uri.EscapeDataString(league)+"&type=";
            var markets=new List<object>();
            foreach(var kind in new[]{"Currency","Essences","Ritual","Abyss","Breach","Verisium","Expedition","Delirium","Runes","SoulCores","Idols"}){
                try {markets.Add(await Get(path+kind));}
                catch {if(kind=="Currency")throw;}
                if(IsDisposed)return;
            }
            var data=new {league,markets,at=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()};
            var message=json.Serialize(data);
            cache[league]=Tuple.Create(DateTime.UtcNow,message);
            if(!IsDisposed)ui.CoreWebView2.PostWebMessageAsJson(message);
        }finally{fetching.Remove(league);}
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=local+"index.html")return;
        var fields=e.TryGetWebMessageAsString().Split(new[]{'|'},3);
        if(fields.Length<2)return;
        try {
            switch(fields[0]){
                case "language":russian=fields[1]=="ru";break;
                case "ready":
                    if(smoke){
                        var result=await ui.CoreWebView2.ExecuteScriptAsync("document.querySelectorAll('.step').length");
                        Environment.Exit(result=="2"?0:5);
                    }
                    if(onlineTest)break;
                    listener=SetWinEventHook(3,3,IntPtr.Zero,hook,0,0,0);
                    if(listener==IntPtr.Zero)Post(new {error=T("Hotkey unavailable. Paste manually.","Горячая клавиша недоступна. Используйте ручную вставку.")});
                    Post(new {leagues=await Get("leagues")});break;
                case "prices":
                    await Markets(fields[1]);
                    if(onlineTest){
                        await Task.Delay(400);
                        var ok=await ui.CoreWebView2.ExecuteScriptAsync("quote!==SNAPSHOT && plan.steps.length>0 && ['div','chaos'].every(unit=>Money.rate(quote.prices,unit)>0)");
                        Environment.Exit(ok=="true"?0:6);
                    }
                    break;
                case "update":
                    if(updating)break;
                    updating=true;
                    try{await Updates.Check(this,russian,false);}
                    catch(Exception ex){if(!IsDisposed)MessageBox.Show(this,T("Update failed. ","Не удалось обновить приложение. ")+ex.Message,Text);}
                    finally{updating=false;if(!IsDisposed)Post(new {updateDone=true});}
                    break;
                case "min":WindowState=FormWindowState.Minimized;break;
                case "exit":Close();break;
                case "drag":ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);break;
                case "open":
                    var u=new Uri(fields[1]);
                    if(u.Scheme=="https"&&(u.Host=="poe2db.tw"||u.Host=="poe.ninja"||u.Host=="poe2craft.com"||
                        u.AbsoluteUri.StartsWith("https://www.pathofexile.com/trade2/search/poe2/",StringComparison.Ordinal)))
                        Process.Start(new ProcessStartInfo(u.AbsoluteUri){UseShellExecute=true});
                    break;
            }
        }catch{if(onlineTest)Environment.Exit(7);Post(new {error=T("Source unavailable. Check your connection and league.","Не удалось открыть источник. Проверьте подключение и выбранную лигу.")});}
    }
    [STAThread] static void Main(string[] args){
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
        if(args.Length==1&&args[0]=="--check-updates"){
            try{Updates.Check(null,false,true).GetAwaiter().GetResult();}catch{Environment.Exit(8);}
            return;
        }
        Application.Run(new Overlay(args.Length>0&&args[0]=="--smoke",args.Length>0&&args[0]=="--check-prices"));
    }
}
