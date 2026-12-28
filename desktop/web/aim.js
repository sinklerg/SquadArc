export function liftPlan(action,gain,origin,config,shot,round){
  const idle=note=>({units:0,note});
  if(action==='off')return idle('Выключен');
  if(!shot)return idle('Выберите доступную цель.');
  if(action==='trial')return {units:100,note:'F9 выполнит один пробный подъём.'};
  if(!Number.isFinite(gain)||gain<0.001||gain>1600)return idle('Введите изменение за замер.');
  if(action==='from'&&!Number.isFinite(origin))return idle('Введите текущий угол.');
  if(action==='relative'&&(!round.low||round.dial||config.kind!=='direct'))
    return idle('Выберите режим от текущего угла.');
  const delta=action==='relative'?shot.correction-config.zero:shot.value-origin;
  if(!(delta>0))return idle('Подъём не требуется.');
  const units=Math.round(100*delta/gain);
  if(units>3000)return idle('Слишком большой ход. Подведите ближе и обновите угол.');
  if(!units)return idle('Поправка меньше шага ввода.');
  return {units,note:'Подъём на '+delta.toFixed(2).replace('.',',')+(round.mil?' mil':'°')};
}

export function project(config,shot){
  const {kind,cx,cy,sw,sh,a1,a2,y2,fov,zero}=config;
  if(kind==='numbers')return {note:'Выставьте угол по индикатору'};
  const x=cx/sw;
  let y,note;
  if(kind==='scale'){
    if(a1===a2 || cy===y2 || y2>=sh)throw Error('Нужны два разных деления шкалы.');
    const ratio=(shot.value-a1)/(a2-a1);
    if(ratio<0||ratio>1)return {note:'Угол вне размеченного участка'};
    y=(cy+ratio*(y2-cy))/sh;
    note='Метка на шкале';
  }else{
    const delta=shot.correction-zero;
    if(Math.abs(delta)>=89)return {note:'Цель вне поля зрения'};
    y=(cy+sw/2*Math.tan(delta*Math.PI/180)/Math.tan(fov*Math.PI/360))/sh;
    note=(delta>=0?'Вверх ':'Вниз ')+Math.abs(delta).toFixed(2).replace('.',',')+'°';
  }
  if(!(cx>=0&&cx<sw&&cy>=0&&cy<sh&&x>=0&&x<1&&y>=0&&y<1))return {note:'Метка вне экрана'};
  return {x,y,note};
}
