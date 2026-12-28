using System.Security.Cryptography;
using System.Text.Json;

internal record MapInfo(string id,string name,int w,int h);
internal record MapHash(string image,string terrain);
internal record MapNotice(string type,string id,int count,int total,string error="");
internal sealed class MapLibrary {
    private readonly MapInfo[] maps;
    private readonly Dictionary<string,MapHash> hashes;
    private readonly string folder;
    private readonly HttpClient http;
    public MapLibrary(string app,HttpClient client){
        maps=JsonSerializer.Deserialize<MapInfo[]>(File.ReadAllText(Path.Combine(app,"web","maps.json")))!;
        hashes=JsonSerializer.Deserialize<Dictionary<string,MapHash>>(File.ReadAllText(Path.Combine(app,"assets.json")))!;
        folder=Path.Combine(app,"web","maps");
        http=client;
    }
    static string Digest(string path){
        using var f=File.OpenRead(path);
        return Convert.ToHexStringLower(SHA256.HashData(f));
    }
    async Task<byte[]> Download(string id,string file,string expected,CancellationToken token){
        for(int attempt=0;;attempt++){
            try{
                var bytes=await http.GetByteArrayAsync("https://squadcalc.app/api/img/maps/"+id+"/"+file,token);
                if(Convert.ToHexStringLower(SHA256.HashData(bytes))!=expected)
                    throw new InvalidDataException("Источник изменился. Проверьте обновления Squad Arc.");
                return bytes;
            }catch(Exception e) when (attempt<2 && !token.IsCancellationRequested &&
               (e is HttpRequestException or TaskCanceledException)){
                await Task.Delay(750*(attempt+1),token);
            }
        }
    }
    async Task<bool> Ensure(MapInfo map,bool online,CancellationToken token){
        if(!hashes.TryGetValue(map.id,out var hash)||!map.id.All(char.IsAsciiLetterOrDigit))
            throw new InvalidDataException("Нет данных карты в каталоге.");
        string path=Path.Combine(folder,map.id);
        string image=path+".webp",grid=path+".arc",stamp=path+".ok";
        Directory.CreateDirectory(folder);
        if(!File.Exists(image)||Digest(image)!=hash.image){
            if(!online)return false;
            var bytes=await Download(map.id,"basemap.webp",hash.image,token);
            await File.WriteAllBytesAsync(image+".part",bytes,token);
            File.Move(image+".part",image,true);
        }
        if(File.Exists(stamp)&&File.Exists(grid)&&File.ReadAllText(stamp)==hash.terrain+":"+Digest(grid))return true;
        if(!online)return false;
        var png=await Download(map.id,"heightmap.png",hash.terrain,token);
        using(var stream=File.Create(grid+".part"))
            HeightCodec.Pack(png,map.w+1,map.h+1,stream,token);
        File.Move(grid+".part",grid,true);
        File.WriteAllText(stamp,hash.terrain+":"+Digest(grid));
        return true;
    }
    public async Task Sync(string first,IProgress<MapNotice> progress,CancellationToken token){
        int count=0;
        bool online=true;
        foreach(var map in maps.OrderByDescending(m=>File.Exists(Path.Combine(folder,m.id+".ok"))).ThenByDescending(m=>m.id==first)){
            token.ThrowIfCancellationRequested();
            progress.Report(new("loading",map.id,count,maps.Length));
            try {
                if(await Ensure(map,online,token))
                    progress.Report(new("available",map.id,++count,maps.Length));
            }catch(Exception e) when (!token.IsCancellationRequested && e is (IOException or InvalidDataException or HttpRequestException or OperationCanceledException or UnauthorizedAccessException)){
                var message=e switch {
                    InvalidDataException=>e.Message,
                    UnauthorizedAccessException=>"Нет доступа к папке карт.",
                    IOException=>"Ошибка диска. Проверьте свободное место.",
                    _=>"Не удалось скачать. Проверьте подключение."
                };
                progress.Report(new("missing",map.id,count,maps.Length,message));
                if(e is HttpRequestException { StatusCode:null } or OperationCanceledException)online=false;
            }
        }
        progress.Report(new("complete","",count,maps.Length));
    }
}
