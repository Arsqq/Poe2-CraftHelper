using System;
using System.IO;
using System.IO.Compression;
using System.Security.Cryptography;

class UpdateTests {
    static void Check(bool yes){if(!yes)throw new Exception("Update test failed");}
    static void Reject(Action action){
        try{action();}catch(InvalidDataException){return;}
        throw new Exception("Invalid update was accepted");
    }
    static void Main(string[] args){
        Check(Updates.Newest("[{\"tag_name\":\"v0.2.1-alpha.3\"}]")==null);
        Check(Updates.Newest("[{\"tag_name\":\"v9.0.0\",\"draft\":true},{\"tag_name\":\"v0.4.0-alpha.2\"},{\"tag_name\":\"v0.4.0-alpha.10\"}]").tag_name=="v0.4.0-alpha.10");
        var zip=args[0];
        var dir=args[1];
        var a=new Updates.Asset{size=new FileInfo(zip).Length,digest="invalid"};
        Reject(()=>Updates.Verify(zip,a));
        using(var sha=SHA256.Create())
            a.digest="sha256:"+BitConverter.ToString(sha.ComputeHash(File.ReadAllBytes(zip))).Replace("-","").ToLowerInvariant();
        Updates.Verify(zip,a);
        Updates.Extract(zip,Path.Combine(dir,"next"));
        var outside=Path.Combine(dir,"bad.zip");
        using(var z=ZipFile.Open(outside,ZipArchiveMode.Create))z.CreateEntry("../not-allowed.txt");
        Reject(()=>Updates.Extract(outside,Path.Combine(dir,"bad")));
        Check(!File.Exists(Path.Combine(dir,"not-allowed.txt")));
        Console.WriteLine("Release selection, SHA-256, staging and archive checks passed");
    }
}
