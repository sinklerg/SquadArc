"""Only headless Chromium and an in-memory WebView bridge. Never start the live app."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import io,sys
root=Path("App05/web").resolve()
cache=Path(sys.argv[sys.argv.index('--cache')+1]).resolve() if '--cache' in sys.argv else root/'maps'
with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel="chrome",headless=True)
    p=chrome.new_page(viewport={"width":1366,"height":864})
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
    p.set_default_timeout(10000)
    def local(route):
        url=route.request.url
        assert url.startswith('https://squadarc.local/')
        file=(root/url.split('local/')[1]).resolve()
        assert file.is_relative_to(root)
        if file.parent==root/'maps': file=cache/file.name
        assert file.is_file(),file
        route.fulfill(path=file)
    p.route("**/*",local)
    p.add_init_script("""window.chrome ||= {}; const callbacks=[];
    window.dispatchHotkey=e=>callbacks.forEach(fn=>fn(e));
    window.chrome.webview={
      postMessage:async m=>{
        if(typeof m==='string' && m.startsWith('maps:')){
          const maps=await (await fetch('maps.json')).json();
          const list=maps.sort((a,b)=>Number(b.id===m.slice(5))-Number(a.id===m.slice(5)));
          for(const map of list)dispatchHotkey({data:{type:'available',id:map.id}});
          dispatchHotkey({data:{type:'complete'}});
        }else window.lastHUD=m;
      }, addEventListener:(k,fn)=>callbacks.push(fn)
    }""")
    p.goto('https://squadarc.local/index.html')
    p.locator('#status[hidden]').wait_for(state='attached')
    assert p.locator('#vehicle option').count()==53
    def mark(x,y):
        p.locator('#map').click(position={'x':x,'y':y})
    mark(390,330);mark(550,295)
    assert p.inner_text('#elevation')!='—'
    p.click('#toggle')
    p.click('#calibrate')
    p.select_option('#kind','scale')
    for field,val in dict(a1=60,a2=90,cx=650,cy=850,y2=220).items(): p.fill('#'+field,str(val))
    assert 'шкале' in p.inner_text('#result')
    p.click('#done')
    p.click('#motionSetup')
    p.select_option('#action','from')
    p.fill('#gain','5');p.fill('#origin','60')
    assert p.evaluate('lastHUD.Units>0 && lastHUD.Enabled')
    p.fill('#origin','89')
    assert p.evaluate('lastHUD.Units===0')
    p.click('#motionDone')
    p.select_option('#vehicle','t72')
    assert p.evaluate('lastHUD.Units===0')
    p.click('#calibrate');p.fill('#fov','14')
    p.select_option('#zoomSlot',label='2')
    assert p.input_value('#fov')=='120'
    p.select_option('#zoomSlot',label='1')
    assert p.input_value('#fov')=='14'
    photo=io.BytesIO()
    Image.new('RGB',(1920,1080)).save(photo,format='PNG')
    p.set_input_files('#photo',{'name':'sight.png','mimeType':'image/png','buffer':photo.getvalue()})
    p.locator('#shot').wait_for()
    p.click('#learn summary');p.click('#learnBtn');p.locator('#shot').click()
    p.locator('#shot').click(position={'x':235,'y':165})
    assert 0.5<float(p.input_value('#fov'))<14
    p.click('#done')
    p.select_option('#vehicle','tigr')
    p.click('#motionSetup');p.select_option('#action','trial')
    assert p.evaluate('lastHUD.Trial && lastHUD.Units===100')
    p.select_option('#action','relative');p.fill('#gain','5.1')
    assert p.evaluate('!lastHUD.Trial && lastHUD.Units>0')
    p.click('#motionDone')
    p.evaluate("dispatchHotkey({data:'toggle'})")
    assert not p.evaluate('lastHUD.Enabled')
    p.click('#toggle')
    p.wait_for_timeout(100)
    p.screenshot(path='verify/interface.png')
    for w,h in [(1920,1080),(920,660),(1280,720),(1366,864)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    p.check('#manual');p.fill('#range','870')
    assert p.inner_text('#dist')=='870,0 м'
    p.select_option('#vehicle','pickup');p.fill('#range','5')
    assert p.inner_text('#elevation')=='—' and p.evaluate('lastHUD===null')
    p.fill('#range','1020');p.click('#relief');p.click('#plus');p.uncheck('#manual')
    p.wait_for_timeout(150)
    p.screenshot(path='dist/terrain.png')
    p.click('#reset')
    assert p.inner_text('#apos')=='—' and p.inner_text('#bearing')=='—'
    p.click('#sat');p.click('#help');p.click('#close')
    ids=p.locator('#maps option').evaluate_all('ops=>ops.map(o=>o.value)')
    assert len(ids)==26
    if '--quick' not in sys.argv:
        for mid in ids:
            p.select_option('#maps',mid)
            p.locator('#status[hidden]').wait_for(state='attached')
            assert p.inner_text('#dist')=='—' and p.evaluate('lastHUD===null')
            mark(390,330);mark(466,320)
            assert p.inner_text('#dz')!='—',mid
    assert not errors,errors
    print('Headless UI OK',flush=True)
    chrome.close()
