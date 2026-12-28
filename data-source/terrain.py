from pathlib import Path
import numpy as np, json, gzip, os
from PIL import Image,ImageDraw
web=Path(os.environ.get('SQUADARC_MAP_ROOT','desktop/web'))
art=Image.new('RGBA',(256,256))
d=ImageDraw.Draw(art)
d.rounded_rectangle((0,0,255,255),radius=60,fill='#112125')
d.line([(24+i,200-142*4*i*(204-i)/204**2) for i in range(205)],fill='#bef56d',width=16)
d.ellipse((185,149,241,205),fill='#ffb558',outline='#112125',width=7)
if web.parent.name=='desktop' and not (web.parent/'icon.ico').is_file():
    art.save(web.parent/'icon.ico',sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])
for m in json.loads((web/'maps.json').read_text()):
    base=str(web/'maps'/m['id'])
    png=Path(base+'-heightmap.png')
    if not png.exists():
        if Path(base+'.bin').exists() and Path(base+'-relief.webp').exists(): continue
        raise FileNotFoundError(png)
    im=Image.open(png)
    assert im.size==(m['w']+1,m['h']+1)
    raw=255+np.asarray(im.getchannel('R'),dtype='<u2')-np.asarray(im.getchannel('B'),dtype='<u2')
    assert raw.max()<=510 and raw.max()>raw.min()
    with gzip.open(base+'.bin','wb',compresslevel=3) as f: f.write(raw)
    small=Image.fromarray(raw).resize((1600,1600),Image.Resampling.BILINEAR)
    alt=np.asarray(small,dtype='float32')*m['z']
    y,x=np.gradient(alt,m['h']/1600,m['w']/1600)
    rel=(alt-alt.min())/(alt.max()-alt.min())
    colors=np.array([[39,79,81],[72,116,95],[148,154,103],[184,142,99],[233,214,178]])
    rgb=np.stack([np.interp(rel,np.linspace(0,1,len(colors)),c) for c in colors.T],axis=-1)
    shade=(1+0.65*(x+y)/np.sqrt(1+x*x+y*y))
    shade[abs((alt+5)%10-5)<0.32]*=0.82
    Image.fromarray(np.clip(rgb*shade[...,None],0,255).astype('uint8')).save(base+'-relief.webp',quality=87)
    png.replace(Path('data-source')/png.name)
    print(m['id'],raw.min(),raw.max(),flush=True)
