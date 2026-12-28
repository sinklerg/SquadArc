// ARC1 stores runs of identical heights and signed deltas by row.
// Keep the two scanlines needed for interpolation and a small rotating cache.
export class Terrain {
  constructor(buffer,width,height){
    const bytes=new Uint8Array(buffer);
    const header=new DataView(buffer);
    if(header.getUint32(0,true)!==0x31435241||header.getUint32(4,true)!==width||
       header.getUint32(8,true)!==height)throw Error('Размер сетки не соответствует карте.');
    const offsets=new Uint32Array(height+1);
    let pos=12;
    for(let i=0;i<height;i++){
      offsets[i]=pos+2;
      pos+=2+header.getUint16(pos,true);
    }
    if(pos!==bytes.length)throw Error('Неполная сетка высот.');
    offsets[height]=pos+2;
    this.width=width;this.bytes=bytes;this.offsets=offsets;
    this.lines=Array.from({length:8},()=>({y:-1,data:new Uint16Array(width)}));
  }
  row(y){
    const item=this.lines[y%8];
    if(item.y===y)return item.data;
    const {bytes,offsets}=this;
    const end=offsets[y+1]-2;
    let x=0,last=0;
    for(let i=offsets[y];i<end;){
      const code=bytes[i++];
      if(code<128){
        item.data.fill(last,x,x+code+1);
        x+=code+1;
      }else{
        last=code===255?bytes[i++]|(bytes[i++]<<8):last+code-191;
        item.data[x++]=last;
      }
    }
    if(x!==this.width)throw Error('Повреждённая строка высот.');
    item.y=y;
    return item.data;
  }
}
export async function readTerrain(map,signal){
  const res=await fetch('maps/'+map.id+'.arc',{signal,cache:'no-store'});
  if(!res.ok)throw Error('Нет сетки высот.');
  const stream=res.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer=await new Response(stream).arrayBuffer();
  return new Terrain(buffer,map.w+1,map.h+1);
}
export function reliefImage(map){
  const n=1024, canvas=new OffscreenCanvas(n,n);
  const c=canvas.getContext('2d'),image=c.createImageData(n,n);
  const stops=[[39,79,81],[72,116,95],[148,154,103],[184,142,99],[233,214,178]];
  const palette=Array.from({length:511},(_,z)=>{
    const l=z*4/510,k=Math.min(3,Math.floor(l));
    return stops[k].map((v,j)=>v+(stops[k+1][j]-v)*(l-k));
  });
  const prev=new Uint16Array(n);
  for(let y=0;y<n;y++){
    const row=map.heights.row(Math.round(y*map.h/(n-1)));
    let left=row[0];
    for(let x=0;x<n;x++){
      const z=row[Math.round(x*map.w/(n-1))],i=(y*n+x)*4;
      const slope=((z-left)/map.w+(y?(z-prev[x])/map.h:0))*map.z*n;
      const contour=z*map.z%10<0.33 ? 0.84 : 1;
      const shade=(1+.47*slope/Math.sqrt(1+slope*slope))*contour;
      const color=palette[z];
      for(let j=0;j<3;j++)image.data[i+j]=color[j]*shade;
      image.data[i+3]=255;prev[x]=left=z;
    }
  }
  c.putImageData(image,0,0);
  return canvas.transferToImageBitmap();
}
