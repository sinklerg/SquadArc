import {readTerrain,reliefImage} from './terrain.js';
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
  const top=map.heights.row(v), bottom=map.heights.row(v+1);
  const a=x-u,b=y-v;
  return map.z*((top[u]*(1-a)+top[u+1]*a)*(1-b)+(bottom[u]*(1-a)+bottom[u+1]*a)*b);
}
export function path(map,a,b,d){
  const n=Math.ceil(d);
  return Array.from({length:n+1},(_,i)=>heightAt(map,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}));
}
export async function loadMap(entry,signal){
  return {...entry,heights:await readTerrain(entry,signal),picture:null};
}
export async function picture(map,relief,signal){
  if(relief)return reliefImage(map);
  const r=await fetch('maps/'+map.id+'.webp',{signal,cache:'no-store'});
  if(!r.ok)throw Error('Нет изображения карты.');
  return createImageBitmap(await r.blob(),{resizeWidth:2048,resizeHeight:2048,resizeQuality:'medium'});
}
