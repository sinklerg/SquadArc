import os,time,shutil,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from private_desktop import base,finish,run,proc,win32event,startup,memory
with tempfile.TemporaryDirectory(dir=base,ignore_cleanup_errors=True) as temp:
    root=Path(temp)
    app=root/'install'
    env=dict(os.environ,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=0',WEBVIEW2_USER_DATA_FOLDER=str(root/'wv'))
    finish(run(base/'SandboxSetup.exe','/S /D='+str(app),env)[0])
    for f in (base/'package').rglob('*'):
        if f.is_file(): assert (app/f.relative_to(base/'package')).read_bytes()==f.read_bytes()
    print('Installer payload verified',flush=True)
    # This binary is compiled without system input and without native global shortcuts.
    host=base/'test-host'
    assert b'SendInput' not in (host/'SquadArc.dll').read_bytes()
    for n in ('SquadArc.exe','SquadArc.dll'):shutil.copy2(host/n,app/n)
    cache=app/'web/maps'
    cache.mkdir()
    for f in (base/'map-first-run/web/maps').iterdir():
        if f.name=='gorodok.webp':continue
        shutil.copy2(f,cache)
    (cache/'sumari.arc').write_bytes(b'broken')
    startup.wShowWindow=1  # visible only inside the private desktop
    h,pid=run(app/'SquadArc.exe','',env)
    startup.wShowWindow=0
    try:
        for i in range(160):
            ports=list((root/'wv').rglob('DevToolsActivePort'))
            if ports:break
            time.sleep(.15)
        assert ports,'No isolated WebView2'
        with sync_playwright() as pw:
            browser=pw.chromium.connect_over_cdp('http://127.0.0.1:'+ports[0].read_text().splitlines()[0])
            p=browser.contexts[0].pages[0]
            p.on("pageerror",lambda e: print(e,flush=True))
            p.on("console",lambda m: print(m.text,flush=True) if m.type=="error" else None)
            p.wait_for_timeout(2000)
            print('QA pages:',[page.url for page in browser.contexts[0].pages],flush=True)
            if (app/'error.log').exists():print((app/'error.log').read_text(encoding='utf-8'),flush=True)
            p.wait_for_url('https://squadarc.local/index.html',timeout=8000,wait_until='commit')
            p.locator('#status[hidden]').wait_for(state='attached',timeout=25000)
            p.locator('#maps option:enabled').nth(25).wait_for(state='attached',timeout=50000)
            for n in ('gorodok.webp','sumari.arc'):assert (cache/n).read_bytes()==(base/'map-first-run/web/maps'/n).read_bytes()
            print('WebView2, absent image and damaged height grid repaired',flush=True)
            for map_id in ['gorodok','skorpo','lashkar']:
                p.select_option('#maps',map_id)
                p.locator('#status[hidden]').wait_for(state='attached')
                p.wait_for_timeout(1200)
                print(map_id,'private MiB',memory(pid),flush=True)
            p.locator('#relief').click()
            p.wait_for_timeout(700)
            assert not p.locator('#status').is_visible()
            print('Relief OK',flush=True)
    finally:
        if win32event.WaitForSingleObject(h,0)!=0:proc.TerminateProcess(h,0)
        win32event.WaitForSingleObject(h,5000)
    time.sleep(.4)
    finish(run(app/'Uninstall.exe','/S _?='+str(app),env)[0])
    assert not (app/'SquadArc.exe').exists() and not cache.exists()
    print('Private desktop uninstall OK')
