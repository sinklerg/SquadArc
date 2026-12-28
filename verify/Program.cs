using System.Runtime.InteropServices;
using System.Text.Json;
using System.Drawing.Imaging;
internal static class Check {
    [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,uint flags,uint access,IntPtr sa);
    [DllImport("user32.dll",SetLastError=true)]static extern bool SetThreadDesktop(IntPtr desk);
    [DllImport("user32.dll")]static extern bool CloseDesktop(IntPtr desk);
    static void Require(bool ok,string msg){if(!ok)throw new Exception(msg);}
    static void Main(){
#if !ISOLATED
        throw new Exception("Test configuration required.");
#else
        var desk=CreateDesktop("SquadArcTests_"+Guid.NewGuid().ToString("N"),IntPtr.Zero,IntPtr.Zero,0,0x1ff,IntPtr.Zero);
        Require(desk!=IntPtr.Zero,"Isolated desktop unavailable");
        Exception failure=null;
        Thread worker=new(()=>{
            try{
                Require(SetThreadDesktop(desk),"Could not enter isolated desktop");
                Run();
            }catch(Exception e){failure=e;}
        });
        
        worker.Start();worker.Join();
        CloseDesktop(desk);
        if(failure!=null){Console.Error.WriteLine(failure);Environment.ExitCode=1;}
#endif
    }
    static void Run(){
        ApplicationConfiguration.Initialize();
        using var main=new Form();
        using var fake=new Form {FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,
            Bounds=new Rectangle(15,35,1280,720)};
        IntPtr focus=fake.Handle;
        using var hud=new Overlay(main,()=>{},()=>focus){SimulatedGame=fake.Handle};
        var rows=JsonSerializer.Deserialize<Aim[]>(File.ReadAllText("verify/aims.json"));
        foreach(var data in rows){
            hud.Read(JsonSerializer.Serialize(data));
            Require(hud.Visible&&hud.Bounds==fake.Bounds && hud.Armed,"HUD not ready "+data.Label);
            using var image=new Bitmap(hud.Width,hud.Height);
            hud.DrawToBitmap(image,new Rectangle(Point.Empty,hud.Size));
            var center=image.GetPixel((int)Math.Round(image.Width*data.X.Value),(int)Math.Round(image.Height*data.Y.Value));
            Require(center.R>220&&center.G>115&&center.B<95,"dot missing "+data.Label);
            Require(image.GetPixel(10,10).ToArgb()==hud.TransparencyKey.ToArgb(),"transparency");
            hud.Recorded.Clear();hud.StartMotion();
            for(int i=0;i<302;i++)hud.TickMotion();
            Require(hud.Recorded.Sum()==-data.Units && hud.Recorded.All(x=>x>=-10&&x<0),"incorrect movement");
        }
        var signal=rows[0] with {Units=125};
        hud.Read(JsonSerializer.Serialize(signal));hud.Recorded.Clear();
        hud.StartMotion();hud.TickMotion();
        focus=main.Handle;hud.TickMotion();hud.RefreshHud();
        Require(!hud.Visible&&!hud.Armed&&hud.Recorded.Sum()==-10,"Lost focus");
        hud.StartMotion();hud.TickMotion();Require(hud.Recorded.Count==1,"Outside game");
        focus=fake.Handle;hud.RefreshHud();hud.StartMotion();hud.StartMotion();hud.TickMotion();
        Require(hud.Recorded.Count==1,"Second press did not cancel");
        hud.Read(JsonSerializer.Serialize(signal with {Trial=true,Units=100}));hud.Recorded.Clear();
        for(int i=0;i<2;i++){hud.StartMotion();for(int j=0;j<20;j++)hud.TickMotion();}
        Require(hud.Recorded.Sum()==-100,"Trial repeated");
        hud.Read(JsonSerializer.Serialize(signal with {Enabled=false}));Require(!hud.Armed&&!hud.Visible,"Off");
        hud.Read(JsonSerializer.Serialize(signal with {Units=0}));Require(!hud.Armed&&hud.Visible,"No calibration");
        hud.Read("null");Require(!hud.Visible&&!hud.Armed,"Stale data");
        var fail=new Pitch(()=>true,_=>false);
        fail.Start(30);fail.Step();Require(!fail.Busy,"input failure");
        Console.WriteLine($"Private desktop OK: {rows.Length} HUD + movement cases and all guard checks");
    }
}