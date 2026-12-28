using System.Runtime.InteropServices;

// Relative vertical motion only. All live input is behind the game's focus guard.
internal sealed class Pitch(Func<bool> ready, Func<int,bool> move)
{
    public const int Limit = 3000;
    private int remaining;
    public bool Busy => remaining!=0;
    public string Status {get;private set;}="";
    public void Start(int units) {
        if(Busy){Cancel("Остановлено"); return;}
        if(!ready() || units<=0 || units>Limit)return;
        remaining=units;
        Status="Подъём…";
    }
    public void Step(){
        if(!Busy)return;
        if(!ready()){Cancel("Остановлено");return;}
        int n=Math.Min(remaining,10);
        if(!move(-n)){Cancel("Ввод недоступен");return;}
        remaining-=n;
        if(!Busy)Status="Ввод отправлен";
    }
    public void Cancel(string status=""){remaining=0;Status=status;}
}

#if !ISOLATED
internal static class VerticalInput
{
    [StructLayout(LayoutKind.Sequential)]
    private struct Input {
        public uint type;
        public Mouse mouse;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct Mouse {
        public int dx,dy;
        public uint data,flags,time;
        public UIntPtr extra;
    }
    [DllImport("user32.dll",SetLastError=true)]
    private static extern uint SendInput(uint count,ref Input data,int size);
    public static bool Move(int amount) {
        if(amount>=0||amount< -10)return false;
        Input data=new(){mouse=new Mouse{dy=amount,flags=1}};
        return SendInput(1,ref data,Marshal.SizeOf<Input>())==1;
    }
}
#endif
