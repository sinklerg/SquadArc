using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Drawing.Drawing2D;
using System.Text.Json;

internal record Aim(string Label,string Values,string Note,double? X,double? Y,bool Enabled,bool Preview,int Units=0,bool Trial=false);

internal sealed class Overlay : Form
{
    [StructLayout(LayoutKind.Sequential)] struct Box { public int Left,Top,Right,Bottom; }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h,out Box r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h,ref Point p);
#if ISOLATED
    internal readonly List<int> Recorded = new();
    internal IntPtr SimulatedGame=IntPtr.Zero;
    internal bool Armed => armed;
    private static bool RegisterHotKey(IntPtr h,int id,uint mods,uint key)=>true;
    private static bool UnregisterHotKey(IntPtr h,int id)=>true;
#else
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h,int id,uint modifiers,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h,int id);
#endif

    private readonly Form main;
    private readonly System.Windows.Forms.Timer clock = new(){Interval=100};
    private readonly System.Windows.Forms.Timer inputTimer = new(){Interval=16};
    private readonly Pitch pitch;
    private bool armed,usedTrial;
    private IntPtr armedWindow;
    private readonly Action flip;
    private readonly Func<IntPtr> foreground;
    private Aim current;
    private long until;
    private bool hotkey;
#if !ISOLATED
    private IntPtr cached;
    private bool squad;
    private uint cachedPid;
#endif
    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams {
        get {
            var p=base.CreateParams;
            // Transparent, layered, tool window, never activate.
            p.ExStyle |= 0x20 | 0x80000 | 0x80 | 0x08000000;
            return p;
        }
    }
    public bool HasHotkey => hotkey;
    public Overlay(Form parent,Action toggle,Func<IntPtr> foregroundWindow=null) {
        main=parent;
        flip=toggle;
        foreground=foregroundWindow??GetForegroundWindow;
#if ISOLATED
        pitch=new Pitch(Ready,delta=>{Recorded.Add(delta);return true;});
#else
        pitch=new Pitch(Ready,VerticalInput.Move);
#endif
        inputTimer.Tick+=(_,_)=>TickMotion();
        Text="Squad Arc HUD";
        FormBorderStyle=FormBorderStyle.None;
        ShowInTaskbar=false;
        StartPosition=FormStartPosition.Manual;
        TopMost=true;
        DoubleBuffered=true;
        AutoScaleMode=AutoScaleMode.None;
        BackColor=TransparencyKey=Color.FromArgb(2,4,6);
        hotkey=RegisterHotKey(Handle,101,0x4003,(uint)Keys.F8);
        clock.Tick+=(_,_)=>RefreshHud();
    }
    protected override void WndProc(ref Message m){
        if(m.Msg==0x312 && (int)m.WParam==102)StartMotion();
        if(m.Msg==0x312 && (int)m.WParam==101) {
            ClearAim();
            flip();
        }
        base.WndProc(ref m);
    }
    private bool Ready(){
        var win=foreground();
        return armed && current is {Enabled:true,Units:>0} && win!=IntPtr.Zero &&
            win==armedWindow && IsSquad(win) && Visible;
    }
    internal void StartMotion(){
        if(!Ready() || (usedTrial&&!pitch.Busy))return;
        pitch.Start(current.Units);
        if(current.Trial)usedTrial=true;
        if(pitch.Busy)inputTimer.Start();
        Invalidate();
    }
    internal void TickMotion(){
        pitch.Step();
        if(!pitch.Busy){inputTimer.Stop();Invalidate();}
    }
    private void Disarm(){
        if(armed && IsHandleCreated)UnregisterHotKey(Handle,102);
        armed=false;
        armedWindow=IntPtr.Zero;
        inputTimer.Stop();
        pitch.Cancel();
    }
    public void ClearAim(){
        Disarm();
        clock.Stop();
        current=null; until=0; Hide();
    }
    public void Read(string json) {
        try {
            var data=JsonSerializer.Deserialize<Aim>(json);
            if(data==null || string.IsNullOrEmpty(data.Values)){ClearAim();return;}
            Disarm();
            if(!data.Trial || current?.Trial!=true)usedTrial=false;
            current=data;
            until=data.Preview?Environment.TickCount64+5000:0;
            clock.Enabled=data.Enabled||data.Preview;
            RefreshHud();
            Invalidate();
        } catch(JsonException){ ClearAim(); }
    }
    private bool IsSquad(IntPtr win){
#if ISOLATED
        return win!=IntPtr.Zero && win==SimulatedGame;
#else
        GetWindowThreadProcessId(win,out uint pid);
        if(cached==win && pid==cachedPid)return squad;
        cached=win;cachedPid=pid;squad=false;
        if(pid==0)return false;
        try{
            using var p=Process.GetProcessById((int)pid);
            squad=p.ProcessName.ToLowerInvariant() is "squadgame-win64-shipping" or "squadgame" or "squad";
        }catch(ArgumentException){}catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
        return squad;
#endif
    }
    internal void RefreshHud(){
        if(current==null || (!current.Enabled && until<=Environment.TickCount64)){
            clock.Stop();
            if(Visible)Hide();
            return;
        }
        var win=foreground();
        bool preview=until>Environment.TickCount64 && win==main.Handle;
        if(armed&&(preview||armedWindow!=win||!Ready()))Disarm();
        if(current==null || win==IntPtr.Zero || (!preview && (!current.Enabled || !IsSquad(win)))){
            if(Visible)Hide();
            return;
        }
        var point=Point.Empty;
        if(!GetClientRect(win,out Box rect)||!ClientToScreen(win,ref point)||rect.Right<100||rect.Bottom<100){
            Disarm();Hide();return;
        }
        var area=new Rectangle(point,new Size(rect.Right,rect.Bottom));
        if(Bounds!=area)Bounds=area;
        if(!Visible)Show();
        if(!preview&&!armed&&current.Units is >0 and <=Pitch.Limit){
            armed=RegisterHotKey(Handle,102,0x4000,(uint)Keys.F9);
            if(armed)armedWindow=win;
            Invalidate();
        }
    }
    protected override void OnPaint(PaintEventArgs e) {
        var a=current;
        if(a==null)return;
        var g=e.Graphics;
        g.SmoothingMode=SmoothingMode.AntiAlias;
        g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
        float scale=Math.Clamp(ClientSize.Height/1000f,.85f,2);
        using var font=new Font("Segoe UI",14*scale,FontStyle.Bold,GraphicsUnit.Pixel);
        using var num=new Font("Consolas",18*scale,FontStyle.Bold,GraphicsUnit.Pixel);
        using var bg=new SolidBrush(Color.FromArgb(16,16,16));
        using var lime=new SolidBrush(Color.FromArgb(155,215,36));
        using var dot=new SolidBrush(Color.FromArgb(255,172,49));
        float dx=26*scale,dy=50*scale;
        var note=a.Note;
        if(a.Units>0){
            var state=pitch.Status.Length>0?pitch.Status:usedTrial?"Замер выполнен":armed?(a.Trial?"F9 замер":"F9 подъём"):"F9 недоступна";
            note+="   ·   "+state;
        }
        float width=Math.Max(g.MeasureString(a.Values,num).Width,Math.Max(g.MeasureString(a.Label,font).Width,g.MeasureString(note,font).Width));
        g.FillRectangle(bg,dx-10*scale,dy-8*scale,width+24*scale,84*scale);
        g.DrawString(a.Label,font,lime,dx,dy);
        g.DrawString(a.Values,num,Brushes.White,dx,dy+23*scale);
        g.DrawString(note,font,dot,dx,dy+49*scale);
        if(a.X is not double fx || a.Y is not double fy || fx<0||fx>1||fy<0||fy>1)return;
        float x=(float)(ClientSize.Width*fx), y=(float)(ClientSize.Height*fy);
        using var outline=new Pen(Color.Black,3*scale);
        using var ring=new Pen(dot,1.4f*scale);
        float r=9*scale;
        g.DrawEllipse(outline,x-r,y-r,2*r,2*r);
        g.DrawEllipse(ring,x-r,y-r,2*r,2*r);
        g.FillEllipse(Brushes.Black,x-3*scale,y-3*scale,6*scale,6*scale);
        g.FillEllipse(dot,x-2*scale,y-2*scale,4*scale,4*scale);
    }
    protected override void Dispose(bool disposing){
        if(disposing){
            Disarm();
            inputTimer.Dispose();
            clock.Dispose();
            if(hotkey && IsHandleCreated)UnregisterHotKey(Handle,101);
            hotkey=false;
        }
        base.Dispose(disposing);
    }
}
