from pathlib import Path
import json,requests,time,concurrent.futures,io,os
from PIL import Image
root=Path(os.environ.get('SQUADARC_MAP_ROOT','desktop/web'))
(root/'maps').mkdir(exist_ok=True)
maps=json.loads(Path('data-source/list.json').read_text())
def load(m):
    for name in ['basemap.webp','heightmap.png']:
        dest=root/'maps'/(m['id']+'-'+name)
        if name=='heightmap.png':
            if all((root/'maps'/(m['id']+suffix)).is_file() for suffix in ['.bin','-relief.webp']):
                continue
            cached=Path('data-source')/dest.name
            if cached.is_file() and not dest.exists():
                dest.write_bytes(cached.read_bytes())
        url='https://squadcalc.app/api/img/maps/'+m['id']+'/'+name
        for i in range(3):
            try:
                if not dest.exists():
                    res=requests.get(url,timeout=45)
                    res.raise_for_status()
                    data=res.content
                else: data=dest.read_bytes()
                with Image.open(io.BytesIO(data)) as im:
                    assert im.width>=512 and im.mode in ['RGB','RGBA']
                    im.load()
                    if name=='heightmap.png' and im.size!=(m['w']+1,m['h']+1):
                        raise ValueError('Grid size differs from map catalog')
                    print(m['id'],name,im.size,flush=True)
                if not dest.exists(): dest.write_bytes(data)
                break
            except Exception as e:
                print(url,e,flush=True)
                time.sleep(2)
        else: return None
    return m
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    results=list(filter(None,pool.map(load,maps)))
if len(results)!=len(maps):
    raise SystemExit('Incomplete download. Retry after checking the source and internet connection.')
(root/'maps.json').write_text(json.dumps(results,indent=2))
print('OK',len(results))
