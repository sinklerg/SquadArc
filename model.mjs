// SquadCalc 46.4.0, src/data/weapons.js and src/app.js. See README.md.
export const vehicles = {
  m121: {speed:142, mount:3, zero:0, min:340, maxAngle:85.3},
  pickup: {speed:110, mount:2.5, zero:5, min:51, maxAngle:90}
};
const g = 9.78;

export function point(label) {
  const match = /^([A-Z])([1-9]\d?)((?:-[1-9]){0,3})$/.exec(label.trim().toUpperCase());
  if (!match) throw Error('Введите квадрат латиницей, например D5-7-3.');
  let size = 300;
  let x = (match[1].charCodeAt(0)-65)*size;
  let y = (Number(match[2])-1)*size;
  for (const n of match[3].split('-').slice(1)) {
    size /= 3;
    x += ((n-1)%3)*size;
    y += (2-Math.floor((n-1)/3))*size;
  }
  return {x:x+size/2, y:y+size/2, size};
}

export function between(from,to) {
  const a = point(from), b = point(to);
  const east = b.x-a.x, north = a.y-b.y;
  const distance = Math.hypot(east,north);
  if (distance < 1e-6) throw Error('Точки совпадают. Уточните подквадраты.');
  const bearing = (Math.atan2(east,north)*180/Math.PI+360)%360;
  return {distance, bearing, uncertainty:(a.size+b.size)/Math.SQRT2};
}

export function solve(id, distance, height) {
  return solveProfile(vehicles[id],distance,height);
}

export function solveProfile(v, distance, height) {
  if (!v || !Number.isFinite(distance) || distance<=0 || !Number.isFinite(height))
    throw Error('Проверьте дальность и перепад высот.');
  if (distance < v.min-1e-8) throw Error('Минимум для этого профиля — '+v.min+' м.');
  const dz = height-v.mount;
  const gravity=g*(v.gravity??1);
  let time;
  let at=f=>f*time;
  if(v.s5){
    // Approximation for Squad's S-5: speed decreases for two seconds.
    const travel=t=>t<=2?300*t-25*t*t:500+200*(t-2);
    const error=t=>travel(t)-Math.hypot(distance,dz+gravity*t*t/2);
    let lo=0,hi=0;
    while(hi<20 && error(hi)<0)hi+=0.01;
    if(error(hi)<0)throw Error('Цель за пределами дальности модели.');
    for(let i=0;i<42;i++){
      const mid=(lo+hi)/2;
      if(error(mid)<0)lo=mid;else hi=mid;
    }
    time=hi;
    at=f=>{
      const s=f*travel(time);
      return s<=500?(300-Math.sqrt(90000-100*s))/50:2+(s-500)/200;
    };
  }else{
    const k=v.speed**2-gravity*dz;
    const disc=k*k-gravity*gravity*(distance**2+dz**2);
    if(disc<0||!Number.isFinite(disc)||k<=0)throw Error('Цель за пределами дальности модели.');
    const root=k+Math.sqrt(disc);
    time=v.low?Math.sqrt(2*(distance**2+dz**2)/root):Math.sqrt(2*root)/gravity;
  }
  if(time>v.life)throw Error('Превышено игровое время жизни снаряда.');
  const rise = dz+gravity*time*time/2;
  const angle = Math.atan2(rise,distance)*180/Math.PI-v.zero;
  if (angle>v.maxAngle || angle<(v.minAngle??0) || !Number.isFinite(angle))
    throw Error('Угол вне диапазона профиля.');
  const correction=angle-Math.atan2(dz,distance)*180/Math.PI;
  return {angle,time,correction, altitude: f=>v.mount+rise*f-gravity*at(f)**2/2};
}
