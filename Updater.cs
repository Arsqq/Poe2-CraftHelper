using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.IO;
using System.Windows.Forms;

class Updater {
    static void CopyTree(string from,string target,string backup,List<string> changed){
        foreach(var file in Directory.GetFiles(from,"*",SearchOption.AllDirectories)){
            var rel=file.Substring(from.Length+1);
            var dest=Path.Combine(target,rel);
            var old=Path.Combine(backup,rel);
            var folder=Path.GetDirectoryName(dest);
            for(var d=new DirectoryInfo(folder);d.FullName!=target;d=d.Parent)
                if(d.Exists&&(d.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("Unexpected folder link");
            Directory.CreateDirectory(folder);
            if(File.Exists(dest)){
                if((File.GetAttributes(dest)&FileAttributes.ReparsePoint)!=0)throw new IOException("Unexpected file link");
                Directory.CreateDirectory(Path.GetDirectoryName(old));
                File.Move(dest,old);
            }
            changed.Add(rel);
            File.Move(file,dest);
        }
    }
    [STAThread] static int Main(string[] args){
        var work=new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar));
        if(!work.Name.StartsWith(".update-")||args.Length!=1)return 2;
        var target=work.Parent.FullName;
        var exe=Path.Combine(target,"Poe2CraftHelper.exe");
        var from=Path.Combine(work.FullName,"next");
        var backup=Path.Combine(work.FullName,"previous");
        bool test=args[0]=="--test";
        if(!File.Exists(exe)||!File.Exists(Path.Combine(from,"Poe2CraftHelper.exe"))||Directory.Exists(backup))return 3;
        var changed=new List<string>();
        try {
            if(!test){
                try{
                    using(var parent=Process.GetProcessById(int.Parse(args[0]))){
                        if(!parent.WaitForExit(30000))throw new TimeoutException();
                    }
                }catch(ArgumentException){}
            }
            CopyTree(from,target,backup,changed);
            if(!test)Process.Start(new ProcessStartInfo(exe){WorkingDirectory=target});
            return 0;
        }catch(Exception e){
            changed.Reverse();
            foreach(var rel in changed){
                var dest=Path.Combine(target,rel);
                var old=Path.Combine(backup,rel);
                try{if(File.Exists(dest))File.Delete(dest);if(File.Exists(old))File.Move(old,dest);}catch(IOException){}catch(UnauthorizedAccessException){}
            }
            if(!test)MessageBox.Show("Could not install the update. Check your installation folder.\n"+e.Message+"\nBackup: "+backup,"Poe2 CraftHelper");
            return 1;
        }
    }
}
