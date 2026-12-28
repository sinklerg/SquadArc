import {solveProfile} from './model.js';
import {setupLibrary} from './library.js';
import {garage} from './arsenal.js';
import {updateHud} from './hud.js';
import {loadMap,gridRef,solutionPoints,heightAt,path,picture} from './geo.js';
import {renderMap,scope,profile} from './draw.js';

const $=id=>document.getElementById(id);
const set=(id,value)=>$(id).textContent=value;
const fmt=n=>n.toFixed(1).replace('.',',');
const canvas=$('map');
let group;
for(const vehicle of garage){
  if(group?.label!==vehicle.group){
    group=document.createElement('optgroup');group.label=vehicle.group;
    $('vehicle').append(group);
  }
  group.append(new Option(vehicle.name,vehicle.id));
}
const selected=()=>garage.find(v=>v.id===$('vehicle').value);
function populate(){
  const rounds=selected().rounds;
  $('shell').replaceChildren(...rounds.map((r,i)=>new Option(r.name,String(i))));
  $('ammo').hidden=rounds.length===1;
}
populate();
let map,serial=0,a=null,b=null,direction=null,mode='a',relief=false,grid=true;
let v={x:0,y:0,s:1},minScale=1,drag=null;
let profileCache;
function groundPath(target){
  if(profileCache?.map===map&&profileCache.a===a&&
     profileCache.x===target.b.x&&profileCache.y===target.b.y)return profileCache.samples;
  const samples=path(map,a,target.b,target.d);
  profileCache={map,a,x:target.b.x,y:target.b.y,samples};
  return samples;
}
const distance=()=>$('manual').checked?Number($('range').value.trim().replace(',','.')):null;
let drawPending=false,controller,layerTicket=0;
function redraw(){
  if(drawPending||document.hidden)return;
  drawPending=true;
  requestAnimationFrame(()=>{
    drawPending=false;
    if(!document.hidden)renderMap(canvas,map,v,{a,b,range:distance(),grid});
  });
}
const world=(x,y)=>({x:(x-v.x)/v.s,y:(y-v.y)/v.s});
const inside=p=>map&&p.x>=0&&p.x<map.w&&p.y>=0&&p.y<map.h;
function constrain(){
  const limit=(x,len,size)=>size<=len?(len-size)/2:Math.min(0,Math.max(len-size,x));
  v.x=limit(v.x,canvas.clientWidth,map.w*v.s);
  v.y=limit(v.y,canvas.clientHeight,map.h*v.s);
}
function fit(){
  if(!map)return redraw();
  minScale=Math.min(canvas.clientWidth/map.w,canvas.clientHeight/map.h);
  v.s=minScale;constrain();redraw();
}
function zoom(factor,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  if(!map)return;
  const anchor=world(x,y);
  v.s=Math.max(minScale,Math.min(minScale*24,v.s*factor));
  v.x=x-anchor.x*v.s;v.y=y-anchor.y*v.s;constrain();redraw();
}
function update(){
  const fixed=$('manual').checked,vehicle=$('vehicle').value;
  $('range').disabled=!fixed;
  const model=selected();
  const round=model.rounds[Number($('shell').value)];
  let hud=null;
  $('a').classList.toggle('active',mode==='a');
  $('b').classList.toggle('active',mode==='b');
  $('b').disabled=!a;
  set('guide',!a||mode==='a'?'Отметьте своё местоположение на карте.':
    fixed?'Щёлкните в направлении цели. Дистанция задаёт радиус окружности.':
    direction?'Нажмите «Я» для переноса машины или выберите новую цель.':'Теперь укажите цель на карте.');
  for(const name of ['dist','dz','bearing','elevation','tof'])set(name,'—');
  set('warning','');set('terrain','Профиль земли от позиции до цели.');
  let bearing,angle,samples;
  b=null;
  try{
    if(a&&fixed&&!(distance()>0&&distance()<=10000))throw Error('Введите дистанцию в метрах.');
    if(a&&direction){
      const target=solutionPoints(a,direction,distance(),map);
      b=target.b;bearing=target.bearing;
      const d=target.d;
      samples=groundPath(target);
      const dz=samples.at(-1)-samples[0];
      set('dist',fmt(d)+' м');
      set('dz',(dz>0?'+':'')+fmt(dz)+' м');
      set('bearing',fmt((Math.round(bearing*10)%3600)/10)+'°');
      set('terrain','Перепад от минимума до максимума на пути — '+fmt(Math.max(...samples)-Math.min(...samples))+' м.');
      const r=solveProfile(round,d,dz);
      const blocked=samples.some((z,i)=>i>0&&i<samples.length-1&&z-samples[0]>r.altitude(i/(samples.length-1)));
      if(blocked&&!round.low)throw Error('По модели траекторию перекрывает рельеф. Измените позицию.');
      if(blocked)set('warning','Возможно, мешает рельеф. Проверьте видимость.');
      angle=r.angle;
      const value=round.mil?angle*6400/360:angle;
      const setting=round.mil?Math.round(value)+' mil':angle.toFixed(round.low?2:1).replace('.',',')+'°';
      set('elevation',setting);set('tof',fmt(r.time)+' с');
      hud={value,angle,correction:r.correction,title:model.name,ammo:round.name,
        values:$('bearing').textContent+'  /  '+setting+'  /  '+Math.round(d)+' м',blocked};
      if(round.name.startsWith('Near Surface'))set('terrain','Время до земли. Подрыв Near Surface произойдёт раньше.');
    }
  }catch(e){set('warning',e.message);}
  set('apos',a?gridRef(a):'—');set('bpos',b?gridRef(b):'—');
  if($('graphs').open){scope($('scope'),bearing,angle);profile($('profile'),samples);}
  updateHud(vehicle,round,hud);
  redraw();
}
function reset(){
  a=b=direction=drag=profileCache=null;mode='a';update();
}
async function changeMap(){
  const id=$('maps').value,ticket=++serial;
  controller?.abort();controller=new AbortController();
  map?.picture?.close();map=null;reset();$('status').hidden=false;set('status','Загрузка карты…');
  try{
    const next=await loadMap(catalog.find(m=>m.id===id),controller.signal);
    if(ticket!==serial)return;
    map=next;fit();await showPicture();
    if(ticket===serial)localStorage.setItem('arcMap',id);
  }catch(e){
    if(ticket===serial)set('status','Не удалось прочитать карту. Перезапустите приложение для проверки файлов.');
    if(ticket===serial)console.error(e);
  }
}
async function showPicture(){
  if(!map||document.hidden)return;
  const snapshot=map,request=++layerTicket;
  try{
    const img=await picture(snapshot,relief,controller.signal);
    if(request!==layerTicket||snapshot!==map||document.hidden){img.close();return;}
    map.picture?.close();
    map.picture=img;$('status').hidden=true;redraw();
  }catch(e){
    if(snapshot!==map||request!==layerTicket)return;
    $('status').hidden=false;set('status','Ошибка подложки. Выберите другую карту или повторите загрузку.');
    console.error(e);
  }
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    layerTicket++;
    map?.picture?.close();
    if(map)map.picture=null;
    canvas.width=canvas.height=1;
  }else if(map)showPicture();
});
function layer(flag){
  if(flag===relief&&map?.picture)return;
  relief=flag;$('legend').hidden=!flag;
  $('sat').classList.toggle('active',!flag);
  $('relief').classList.toggle('active',flag);showPicture();
}
canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.25:0.8,e.offsetX,e.offsetY);};
canvas.onpointerdown=e=>{
  if(!map?.picture||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.offsetX,y:e.offsetY,ox:v.x,oy:v.y,moved:false};
};
canvas.onpointermove=e=>{
  if(!map)return;
  if(drag){
    const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;
    if(Math.hypot(dx,dy)>4)drag.moved=true;
    if(drag.moved){
      v.x=drag.ox+dx;v.y=drag.oy+dy;
      constrain();redraw();canvas.style.cursor='grabbing';
    }
  }
  const p=world(e.offsetX,e.offsetY);
  set('cursor',inside(p)?gridRef(p)+'   ·   '+(a?'Δ высоты '+fmt(heightAt(map,p)-heightAt(map,a))+' м   ·   ':'')+'Колесо — масштаб  ·  Тяните для сдвига':'Колесо — масштаб · Тяните для сдвига');
};
canvas.onpointerup=e=>{
  const click=drag&&!drag.moved;drag=null;canvas.style.cursor='';
  const p=world(e.offsetX,e.offsetY);
  if(!click||!map?.picture||!inside(p))return;
  if(mode==='a'){a=p;mode='b';}else direction=p;
  update();
};
canvas.onpointercancel=()=>{drag=null;canvas.style.cursor='';};
$('a').onclick=()=>{mode='a';update();};
$('b').onclick=()=>{mode='b';update();};
$('reset').onclick=reset;
$('manual').onchange=()=>{
  if(!$('manual').checked&&b)direction=b;
  update();
};
$('range').oninput=update;
$('vehicle').onchange=()=>{populate();update();};
$('shell').onchange=update;
$('sat').onclick=()=>layer(false);
$('relief').onclick=()=>layer(true);
$('grid').onclick=()=>{grid=!grid;$('grid').classList.toggle('active',grid);$('grid').setAttribute('aria-pressed',String(grid));redraw();};
$('fit').onclick=fit;$('plus').onclick=()=>zoom(1.5);$('minus').onclick=()=>zoom(1/1.5);
$('help').onclick=()=>$('about').showModal();$('close').onclick=()=>$('about').close();
$('graphs').ontoggle=()=>{if($('graphs').open)update();};
new ResizeObserver(fit).observe(canvas);
let catalog;
try{
  catalog=await (await fetch('maps.json')).json();
  setupLibrary(catalog,$('maps'),changeMap);
}catch(e){set('status','Ошибка загрузки каталога карт.');console.error(e);}
