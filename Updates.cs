using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal static class Updates {
    internal const string VersionTag="v0.3.0-alpha.4";
    const string Repo="Arsqq/Poe2-CraftHelper";
    const string ZipName="Poe2-CraftHelper-win-x64.zip";
    const int Cap=100*1024*1024;
    internal class Release {
        public string tag_name {get;set;}
        public bool draft {get;set;}
        public Asset[] assets {get;set;}
    }
    internal class Asset {
        public string name {get;set;}
        public string digest {get;set;}
        public string browser_download_url {get;set;}
        public long size {get;set;}
    }
    static Version Parse(string tag){
        var m=Regex.Match(tag??"", @"^v(\d{1,5}\.\d{1,5}\.\d{1,5})(?:-alpha\.(\d{1,5}))?$");
        return m.Success?new Version(m.Groups[1].Value+"."+(m.Groups[2].Success?m.Groups[2].Value:"100000")):new Version(0,0);
    }
    internal static Release Newest(string json){
        var releases=new JavaScriptSerializer().Deserialize<Release[]>(json);
        return releases.Where(x=>!x.draft&&Parse(x.tag_name)>Parse(VersionTag)).OrderByDescending(x=>Parse(x.tag_name)).FirstOrDefault();
    }
    internal static void Verify(string zip,Asset asset){
        if(asset.size<=0||asset.size>Cap||new FileInfo(zip).Length!=asset.size)throw new InvalidDataException();
        using(var sha=SHA256.Create())
        using(var f=File.OpenRead(zip)){
            var digest="sha256:"+BitConverter.ToString(sha.ComputeHash(f)).Replace("-","").ToLowerInvariant();
            if(asset.digest!=digest)throw new InvalidDataException("SHA-256");
        }
    }
    internal static void Extract(string zip,string dir){
        var root=Path.GetFullPath(dir)+Path.DirectorySeparatorChar;
        long bytes=0;
        using(var z=ZipFile.OpenRead(zip)){
            if(z.Entries.Count>6000)throw new InvalidDataException();
            foreach(var e in z.Entries){
                var path=e.FullName.Replace('\\','/');
                if(path.Contains(":")||path.StartsWith("/")||path.Split('/').Any(s=>s==".."||s.EndsWith(".")||s.EndsWith(" ")))throw new InvalidDataException();
                var target=Path.GetFullPath(Path.Combine(dir,path));
                if(!target.StartsWith(root,StringComparison.OrdinalIgnoreCase)||(bytes+=e.Length)>Cap)throw new InvalidDataException();
                if(path.EndsWith("/"))continue;
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                e.ExtractToFile(target,false);
            }
        }
        foreach(var file in new[]{"Poe2CraftHelper.exe","Updater.exe","web/index.html","web/DB.js","web/app.js"})
            if(!File.Exists(Path.Combine(dir,file)))throw new InvalidDataException(file);
    }
    internal static async Task Check(Form app,bool ru,bool test){
        using(var web=new WebClient()){
            web.Headers["User-Agent"]="Poe2CraftHelper/"+VersionTag;
            var load=web.DownloadStringTaskAsync("https://api.github.com/repos/"+Repo+"/releases?per_page=30");
            if(await Task.WhenAny(load,Task.Delay(20000))!=load){web.CancelAsync();throw new TimeoutException();}
            var release=Newest(await load);
            if(test)return;
            if(release==null){
                MessageBox.Show(app,(ru?"Установлена последняя версия ":"Up to date · ")+VersionTag,app.Text);return;
            }
            var asset=release.assets.Single(x=>x.name==ZipName);
            var expected="https://github.com/"+Repo+"/releases/download/"+release.tag_name+"/"+ZipName;
            if(asset.browser_download_url!=expected||asset.size<=0||asset.size>Cap||!Regex.IsMatch(asset.digest??"","^sha256:[0-9a-f]{64}$"))throw new InvalidDataException();
            var prompt=ru?"Скачать с GitHub, проверить и установить обновление? Программа перезапустится. Текущий план будет закрыт.":"Download from GitHub, verify and install? CraftHelper will restart and close your current plan.";
            if(MessageBox.Show(app,VersionTag+" → "+release.tag_name+"\n\n"+prompt,app.Text,MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
            var work=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,".update-"+Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(work);
            var zip=Path.Combine(work,"release.zip");
            var staging=Path.Combine(work,"next");
            var download=web.DownloadFileTaskAsync(expected,zip);
            if(await Task.WhenAny(download,Task.Delay(150000))!=download){web.CancelAsync();throw new TimeoutException();}
            await download;
            await Task.Run(()=>{Verify(zip,asset);Extract(zip,staging);});
            File.Delete(zip);
            if(app.IsDisposed)return;
            // Keep the worker outside the program files being replaced.
            var worker=Path.Combine(work,"Updater.exe");
            File.Copy(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Updater.exe"),worker);
            Process.Start(new ProcessStartInfo(worker,Process.GetCurrentProcess().Id.ToString()){UseShellExecute=false,WorkingDirectory=work});
            app.Close();
        }
    }
}
