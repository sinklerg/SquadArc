"""Compare two ISOLATED builds. Requires the 0.4 test host and its local map cache."""
import os,time,shutil,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from private_desktop import base,run,proc,win32event,startup,memory
for host,maps in [('old-host',Path('App04/web/maps')),('test-host',base/'map-first-run/web/maps')]:
    with tempfile.TemporaryDirectory(dir=base,ignore_cleanup_errors=True) as temp:
        root=Path(temp)
        app=root/'app'
        shutil.copytree(base/host,app)
        assert b'SendInput' not in (app/'SquadArc.dll').read_bytes()
        shutil.copytree(maps,app/'web/maps',dirs_exist_ok=True)
        env=dict(os.environ,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0',WEBVIEW2_USER_DATA_FOLDER=str(root/'wv'))
        startup.wShowWindow=1
        h,pid=run(app/'SquadArc.exe','',env)
        try:
            for i in range(160):
                ports=list((root/'wv').rglob('DevToolsActivePort'))
                if ports:break
                time.sleep(.15)
            assert ports
            with sync_playwright() as pw:
                browser=pw.chromium.connect_over_cdp('http://127.0.0.1:'+ports[0].read_text().splitlines()[0])
                p=browser.contexts[0].pages[0]
                p.wait_for_url('https://squadarc.local/index.html',wait_until='commit')
                p.set_viewport_size(dict(width=1366,height=864))
                p.locator('#status[hidden]').wait_for(state='attached')
                p.locator('#maps option:enabled').nth(25).wait_for(state='attached')
                for i,mid in enumerate(['gorodok','skorpo','lashkar','sumari','gorodok']):
                    if i:p.select_option('#maps',mid)
                    p.locator('#status[hidden]').wait_for(state='attached')
                    p.wait_for_timeout(1750)
                    print(host,mid,memory(pid),'MiB USS',flush=True)
        finally:
            if win32event.WaitForSingleObject(h,0)!=0:proc.TerminateProcess(h,0)
            win32event.WaitForSingleObject(h,5000)
