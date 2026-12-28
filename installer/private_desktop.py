"""Exercise only sandbox builds on a private Windows desktop. Never switch desktops."""
import uuid
from pathlib import Path
import win32process as proc,win32service,win32event,psutil

base=Path('dist').resolve()
name='SquadArcQA'+uuid.uuid4().hex
desk=win32service.CreateDesktop(name,0,0x1ff,None)
startup=proc.STARTUPINFO()
startup.lpDesktop=name
startup.dwFlags=1
startup.wShowWindow=0
def run(path,cmd,env):
    h,t,pid,tid=proc.CreateProcess(str(path),f'"{path}" '+cmd,None,None,False,0,env,str(path.parent),startup)
    return h,pid
def finish(h):
    assert win32event.WaitForSingleObject(h,20000)==0
    code=proc.GetExitCodeProcess(h)
    assert code==0,code
def memory(pid):
    parent=psutil.Process(pid)
    total=0
    for p in [parent]+parent.children(recursive=True):
        try:total+=p.memory_full_info().uss
        except psutil.Error:pass
    return round(total/(1024**2),1)
