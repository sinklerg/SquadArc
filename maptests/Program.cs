using System.Diagnostics;
var root=Path.GetFullPath(args[0]);
var cache=Path.Combine(root,"web","maps");
var log=new Status();
using var client=new HttpClient { Timeout=TimeSpan.FromSeconds(30), MaxResponseContentBufferSize=24*1024*1024 };
using var offline=new HttpClient(new NoNetwork());
var library=new MapLibrary(root,args.Contains("--online")?client:offline);
await library.Sync("gorodok",log,CancellationToken.None);
if(log.Ready.Count!=26)throw new Exception("Incomplete: "+log.Ready.Count);
await new MapLibrary(root,offline).Sync("skorpo",new Status(),CancellationToken.None);
Console.WriteLine("Offline OK. Cache: "+Directory.GetFiles(cache).Sum(f=>new FileInfo(f).Length)+" bytes. Peak working set: "+Process.GetCurrentProcess().PeakWorkingSet64);
// A temporary catalog tests a broken connection and retry without touching the actual cache.
var testRoot=Path.GetFullPath("dist");
var temp=Directory.CreateDirectory(Path.Combine(testRoot,"retry-"+Guid.NewGuid().ToString("N")));
try{
    var web=temp.CreateSubdirectory("web");
    File.Copy(Path.Combine(root,"assets.json"),Path.Combine(temp.FullName,"assets.json"));
    var opts=System.Text.Json.JsonSerializer.Deserialize<MapInfo[]>(File.ReadAllText(Path.Combine(root,"web","maps.json")))!;
    var sample=opts.Where(m=>m.id is "sumari" or "gorodok").ToArray();
    File.WriteAllText(Path.Combine(web.FullName,"maps.json"),System.Text.Json.JsonSerializer.Serialize(sample));
    var target=web.CreateSubdirectory("maps");
    foreach(var id in new[]{"sumari","gorodok"})
        foreach(var suffix in new[]{".arc",".ok",".webp"}){
            var file=id+suffix;
            if(file!="sumari.webp")File.Copy(Path.Combine(cache,file),Path.Combine(target.FullName,file));
        }
    var handler=new Interrupted(File.ReadAllBytes(Path.Combine(cache,"sumari.webp")));
    using var mock=new HttpClient(handler);
    var test=new MapLibrary(temp.FullName,mock);
    var initial=new Status();
    await test.Sync("sumari",initial,CancellationToken.None);
    if(!initial.Ready.SetEquals(["gorodok"])||handler.Calls!=3)throw new Exception("Recovery logic failed");
    var retry=new Status();
    await test.Sync("sumari",retry,CancellationToken.None);
    if(retry.Ready.Count!=2||handler.Calls!=4)throw new Exception("Retry failed");
    Console.WriteLine("Network loss and partial retry OK");
}finally{
    if(temp.Parent?.FullName==testRoot && !temp.Attributes.HasFlag(FileAttributes.ReparsePoint))temp.Delete(true);
}
class Interrupted(byte[] data):HttpMessageHandler{
    public int Calls;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken token){
        if(++Calls<=3)throw new HttpRequestException("Simulated network outage");
        return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK){Content=new ByteArrayContent(data)});
    }
}
class Status:IProgress<MapNotice>{
    public readonly HashSet<string> Ready=new();
    public void Report(MapNotice msg){
        if(msg.type=="available")Ready.Add(msg.id);
        if(msg.type=="missing")Console.WriteLine("Error "+msg.id+" "+msg.error);
        if(msg.type=="available" && msg.count%5==0)Console.WriteLine(msg.count+" maps ready");
    }
}
class NoNetwork:HttpMessageHandler{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken token)=>throw new Exception("Unexpected network request for "+req.RequestUri);
}
