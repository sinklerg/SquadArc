import {solve,between} from './model.mjs';
const el = id => document.getElementById(id);
const show = (id,value) => { el(id).textContent=value; };
const fmt = n => n.toFixed(1).replace('.',',');
function numeric(id) {
  const raw = el(id).value.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw))
    throw Error('Введите число в поле «'+el(id).labels[0].textContent+'».');
  return Number(raw.replace(',','.'));
}
function draw(result) {
  const samples = Array.from({length:101},(_,i)=>result.altitude(i/100));
  const min = Math.min(...samples), span = Math.max(...samples)-min;
  const y = i => 140-126*(samples[i]-min)/span;
  el('arc').setAttribute('d',samples.map((_,i)=>(i?'L':'M')+(12+4.36*i)+' '+y(i)).join(' '));
  el('start').setAttribute('cy',y(0));
  el('end').setAttribute('cy',y(100));
}
function update() {
  const id = el('vehicle').value;
  const grid = el('grid').checked;
  el('direct').hidden = grid;
  el('coords').hidden = !grid;
  el('ammo').hidden = id!=='m121';
  el('error').hidden = true;
  el('drawing').style.display='none';
  for (const key of ['angle','dist','az','time']) show(key,'—');
  const notes = [];
  try {
    const target = grid ? between(el('from').value,el('to').value) : {distance:numeric('range')};
    if (grid) {
      show('az',fmt(Math.round(target.bearing*10)%3600/10)+'°');
      notes.push('По центрам ячеек. Из-за размера ячеек дальность может отличаться до '+Math.ceil(target.uncertainty)+' м.');
    }
    if (target.distance>0 && target.distance<1e6) show('dist',fmt(target.distance)+' м');
    const result = solve(id,target.distance,numeric('height'));
    show('angle',fmt(result.angle)+'°');
    show('time',fmt(result.time)+' с');
    draw(result);
    el('drawing').style.display='';
    if (id==='m121' && el('shell').value==='air')
      notes.push('У обеих мин одинаковая скорость в профиле. Время дано до уровня земли, подрыв произойдёт раньше.');
    else notes.push('Расчёт до уровня земли у цели. Рельеф между точками не учтён.');
  } catch (error) {
    show('error',error.message);
    el('error').hidden=false;
  }
  show('info',notes.join(' '));
}
document.addEventListener('input',update);
window.addEventListener('pageshow',update);
update();
