import {project,liftPlan} from './aim.js';
import {solveProfile} from './model.js';
const $=id=>document.getElementById(id);
const api=window.chrome?.webview;
const fields=['cx','cy','sw','sh','a1','a2','y2','fov','zero'];
let active=false,profile,solution,key,step=0,objectUrl,center;
const send=data=>api?.postMessage(data);
const pref=()=>key+':'+$('zoomSlot').value;
function defaults(){
  return {kind:profile.low&&!profile.dial?'direct':'numbers',sw:1920,sh:1080,cx:960,cy:540,fov:120,zero:0,a1:'',a2:'',y2:''};
}
function load(reset=false){
  const c=reset?defaults():JSON.parse(localStorage.getItem(pref())||'null')??defaults();
  for(const id of [...fields,'kind'])$(id).value=c[id];
  if(reset)localStorage.removeItem(pref()+':gain');
  $('gain').value=localStorage.getItem(pref()+':gain')||'';
  $('action').value='off';
  $('origin').value='';
  $('action').querySelector('[value=relative]').disabled=!profile.low||profile.dial;
  style();
}
function motion(c){
  const unit=profile.mil?'mil':'°';
  const mode=$('action').value;
  $('motionName').textContent=$('profileName').textContent+' · зум '+$('zoomSlot').value;
  $('gainLabel').hidden=!['relative','from'].includes(mode);
  $('originLabel').hidden=mode!=='from';
  $('how').textContent={
    off:'Сначала выберите замер чувствительности. Режим сбрасывается при смене техники, боеприпаса или зума.',
    trial:'Запишите угол, нажмите F9 в игре и измерьте разницу в '+unit+'. Затем выберите режим подъёма и введите разницу. Для повтора выключите замер и включите снова.',
    relative:'Введите результат замера в градусах. Перед F9 наведите штатный центр прицела на цель. Используйте режим «Совместить с целью».',
    from:'Введите результат замера и текущее показание в '+unit+'. Обновляйте показание до каждого подъёма.'
  }[mode];
  const plan=liftPlan(mode,$('gain').valueAsNumber,$('origin').valueAsNumber,c,solution,profile);
  const message=plan.note+(!active&&plan.units?' Включите оверлей.':'');
  $('motionInfo').textContent=$('motionText').textContent=message;
  return plan;
}
function style(){
  step=0;
  const kind=$('kind').value;
  $('scaleBox').hidden=kind!=='scale';
  $('directBox').hidden=kind!=='direct';
  $('coordinates').hidden=kind==='numbers';
  $('yLabel').firstElementChild.textContent=kind==='scale'?'Y₁, пикс.':'Y, пикс.';
  $('photoHint').textContent=kind==='scale'?'Щёлкните первое деление шкалы, затем второе.':'Щёлкните центр перекрестия на изображении.';
}
function read(){
  const c={kind:$('kind').value};
  for(const id of fields){
    const item=$(id);
    if(!item.closest('[hidden]') && (!item.value||!item.validity.valid))throw Error('Проверьте поля калибровки.');
    c[id]=item.value===''?'':Number(item.value);
  }
  if(c.kind!=='numbers'&&(c.cx>=c.sw||c.cy>=c.sh))throw Error('Координаты за пределами экрана.');
  if(c.kind==='scale' && (c.a1===c.a2||c.cy===c.y2||c.y2>=c.sh))throw Error('Проверьте деления шкалы.');
  return c;
}
function publish(preview=false){
  $('toggle').classList.toggle('active',active);
  $('toggle').textContent=active?'Выключить':'Включить';
  $('overlayState').textContent=active?'Оверлей включён':'Оверлей выключен';
  $('overlayState').classList.toggle('on',active);
  $('testHud').disabled=true;
  const info=$('hudText');
  const message=text=>{info.textContent=text;$('result').textContent=text;};
  try{
    const c=read();
    const plan=motion(c);
    localStorage.setItem(pref(),JSON.stringify(c));
    if(!solution){
      send(null);
      message('Для метки нужен доступный расчёт.');
      return;
    }
    const p=project(c,solution);
    const uncalibrated=c.kind==='direct'&&c.fov===120;
    const hint=p.note+(uncalibrated?' · проверьте FOV':'')+(solution.blocked?' · рельеф!':'');
    const text=hint+' · зум '+$('zoomSlot').value;
    message(text);
    $('testHud').disabled=!api;
    send({Label:solution.title+'  /  '+solution.ammo,Values:solution.values,Note:hint,
      X:p.x??null,Y:p.y??null,Enabled:active,Preview:preview,Units:plan.units,Trial:$('action').value==='trial'});
  }catch(e){send(null);message(e.message);$('motionInfo').textContent=$('motionText').textContent='Проверьте калибровку метки.';}
}
export function updateHud(id,round,shot){
  profile=round;solution=shot;
  const newKey='hud3:'+id+':'+$('shell').value;
  if(key!==newKey){
    key=newKey;
    $('zoomSlot').value=localStorage.getItem(key+':slot')||'1';
    $('profileName').textContent=$('vehicle').selectedOptions[0].text+' · '+round.name;
    load();
  }
  publish();
}
function toggle(){active=!active;publish();}
$('toggle').onclick=toggle;
$('motionSetup').onclick=()=>$('motionDialog').showModal();
$('motionDone').onclick=()=>$('motionDialog').close();
$('action').onchange=()=>publish();
$('gain').oninput=()=>{localStorage.setItem(pref()+':gain',$('gain').value);publish();};
$('origin').oninput=()=>publish();
$('calibrate').onclick=()=>$('settings').showModal();
$('done').onclick=()=>$('settings').close();
$('settings').onclose=()=>{
  if(objectUrl){
    URL.revokeObjectURL(objectUrl);objectUrl=null;
    $('shot').hidden=true;$('shot').removeAttribute('src');$('photo').value='';
  }
  style();publish();
};
$('testHud').onclick=()=>{
  $('settings').close();
  setTimeout(()=>publish(true),100);
};
$('zoomSlot').onchange=()=>{
  localStorage.setItem(key+':slot',$('zoomSlot').value);
  load();publish();
};
$('defaults').onclick=()=>{load(true);publish();};
$('kind').onchange=()=>{style();publish();};
for(const id of fields)$(id).oninput=()=>publish();
$('photo').onchange=async()=>{
  const file=$('photo').files[0];
  if(!file)return;
  if(objectUrl)URL.revokeObjectURL(objectUrl);
  const img=$('shot');
  img.hidden=true;
  try{
    img.src=objectUrl=URL.createObjectURL(file);
    await img.decode();
    $('sw').value=img.naturalWidth;$('sh').value=img.naturalHeight;
    img.hidden=false;style();publish();
  }catch{$('photoHint').textContent='Ошибка чтения изображения.';}
};
$('learnBtn').onclick=()=>{
  if($('shot').hidden){$('photoHint').textContent='Загрузите снимок прицела.';return;}
  step=2;
  $('photoHint').textContent='1 / 2 · Нажмите на центральное перекрестие.';
  $('shot').scrollIntoView({block:'nearest'});
};
function learn(x,y){
  if(step===2){
    center={x,y};
    step=3;
    $('photoHint').textContent='2 / 2 · Щёлкните дальнюю риску ниже перекрестия.';
    send(null);
    return;
  }
  step=0;
  try{
    const near=$('dNear').valueAsNumber,far=$('dFar').valueAsNumber;
    const dy=y-center.y;
    if(!(near>=0&&far>near&&dy>=3&&profile.low))throw Error('Проверьте дальности, порядок рисок и тип прицела.');
    const angleAt=d=>solveProfile(profile,d,profile.mount).correction;
    const zero=near===0?-profile.zero:angleAt(near);
    const fov=360/Math.PI*Math.atan(Number($('sw').value)*Math.tan((angleAt(far)-zero)*Math.PI/180)/(2*dy));
    if(!(fov>=0.5&&fov<=175))throw Error('Не удалось определить поле зрения.');
    $('cx').value=center.x;$('cy').value=center.y;
    $('fov').value=fov.toFixed(3);
    $('zero').value=zero.toFixed(4);
    $('photoHint').textContent='Оценка FOV '+fov.toFixed(2)+'°. Проверьте на третьей риске.';
    publish();
  }catch(e){$('photoHint').textContent=e.message+' Повторите разметку.';}
}
$('shot').onclick=e=>{
  const r=e.currentTarget.getBoundingClientRect();
  const x=Math.round((e.clientX-r.left)/r.width*Number($('sw').value));
  const y=Math.round((e.clientY-r.top)/r.height*Number($('sh').value));
  if(step>=2)return learn(x,y);
  if(!step){
    $('cx').value=x;$('cy').value=y;
    if($('kind').value==='scale'){step=1;$('photoHint').textContent='Теперь щёлкните второе деление.';}
  }else{$('y2').value=y;style();}
  publish();
};
if(api){
  api.addEventListener('message',e=>{
    if(typeof e.data!=='string')return;
    if(e.data==='toggle'){if(key)toggle();return;}
    $('hotkey').textContent=e.data==='hotkey'?'Ctrl + Alt + F8 переключает оверлей в игре.':'Сочетание занято. Используйте кнопку «Включить».';
  });
  send('ready');
}else{
  $('toggle').disabled=true;
  $('hotkey').textContent='Для оверлея запустите SquadArc.exe.';
}
