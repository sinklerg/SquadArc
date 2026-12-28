export function gridRef({x,y}) {
  let code=String.fromCharCode(65+Math.floor(x/300))+(1+Math.floor(y/300));
  let u=x/300%1,v=y/300%1;
  for(let i=0;i<2;i++){
    u*=3; v*=3;
    code+='-'+(7+Math.floor(u)-3*Math.floor(v));
    u%=1; v%=1;
  }
  return code;
}
export function solutionPoints(a,p,range,map) {
  const x=p.x-a.x,y=p.y-a.y,len=Math.hypot(x,y);
  if(len<0.01)throw Error('Выберите другую точку для направления.');
  const d=range??len;
  if(!Number.isFinite(d)||d<=0||d>10000) throw Error('Проверьте дистанцию в метрах.');
  const b={x:a.x+x*d/len,y:a.y+y*d/len};
  if(b.x<0||b.y<0||b.x>=map.w||b.y>=map.h)throw Error('Цель за краем карты. Измените направление или дистанцию.');
  const bearing=(Math.atan2(x,-y)*180/Math.PI+360)%360;
  return {d,b,bearing};
}
export function heightAt(map,{x,y}){
  const u=Math.min(map.w-1,Math.floor(x)),v=Math.min(map.h-1,Math.floor(y));
  const i=v*(map.w+1)+u, j=i+map.w+1;
  const h=map.heights;
  return map.z*((h[i]*(1-x+u)+h[i+1]*(x-u))*(1-y+v)+(h[j]*(1-x+u)+h[j+1]*(x-u))*(y-v));
}
export function path(map,a,b,d){
  const n=Math.ceil(d);
  return Array.from({length:n+1},(_,i)=>heightAt(map,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}));
}
export async function loadMap(entry){
  const base='maps/'+entry.id;
  const pic = async suffix=>{
    const img=new Image();
    img.src=base+suffix+'.webp';
    await img.decode();
    return img;
  };
  const decode=async()=>{
    const r=await fetch(base+'.bin');
    if(!r.ok)throw Error('Нет высот');
    const data=new Uint16Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if(data.length!==(entry.w+1)*(entry.h+1))throw Error('Ошибка сетки');
    return data;
  };
  const [sat,relief,heights]=await Promise.all([pic('-basemap'),pic('-relief'),decode()]);
  return {...entry,sat,relief,heights};
}
