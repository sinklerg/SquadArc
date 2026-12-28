import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {garage} from '../App05/web/arsenal.js';
import {solveProfile} from '../App05/web/model.js';
import {project,liftPlan} from '../App04/web/aim.js';
const rad=Math.PI/180;
const results=[],aims=[];
let rejected=0,passed=0,worst=0,worstDisplay=0;
// Independently advance the game profile along its velocity vector using midpoint steps.
function trace(r,d,h){
  const out=solveProfile(r,d,h);
  const a=(out.angle+r.zero)*rad;
  const g=9.78*r.gravity||9.78;
  const dt=out.time/1600;
  let x=0,y=r.mount;
  for(let i=0;i<1600;i++){
    const t=(i+.5)*dt;
    const speed=r.s5?300-50*Math.min(2,t):r.speed;
    x+=Math.cos(a)*speed*dt;
    y+=(Math.sin(a)*speed-g*t)*dt;
  }
  const miss=Math.hypot(x-d,y-h);
  assert(miss<0.001,'endpoint '+miss);
  if(!r.s5){
    const v2=r.speed**2;
    const det=v2*v2-g*(g*d*d+2*v2*(h-r.mount));
    const angle=Math.atan2(v2+(r.low?-1:1)*Math.sqrt(det),g*d)/rad-r.zero;
    assert(Math.abs(angle-out.angle)<1e-7,'arc');
  }
  const display=r.mil?Math.round(out.angle*6400/360)*360/6400:Number(out.angle.toFixed(r.low?2:1));
  return {miss,quant:Math.abs(display-out.angle)};
}
for(const v of garage)for(const r of v.rounds){
  let count=0,max=0,denied=0,quant=0;
  const elevations=[-80,-25,0,25,80];
  for(const d of [50,100,300,340,500,700,880,1000,1200,1500,1800,2000,2400,3000,3800,4600])for(const h of elevations){
    let out;
    try{out=solveProfile(r,d,h);}catch(e){
      assert(!e.name.includes('Type'));
      if(!r.s5){
        const g=9.78*(r.gravity??1),s=r.speed**2,det=s*s-g*(g*d*d+2*s*(h-r.mount));
        const a=Math.atan2(s+(r.low?-1:1)*Math.sqrt(det),g*d);
        const t=d/(r.speed*Math.cos(a));
        assert(d<r.min||det<0||t>r.life||a/rad-r.zero<(r.minAngle??0)||a/rad-r.zero>r.maxAngle,'unexpected rejection '+v.id);
      }
      denied++;continue;
    }
    const check=trace(r,d,h);
    max=Math.max(max,check.miss);quant=Math.max(quant,check.quant);count++;
  }
  assert(count>0);
  for(const d of [0,-5,Infinity,NaN])assert.throws(()=>solveProfile(r,d,0));
  const shot=solveProfile(r,700,0);
  shot.value=r.mil?shot.angle*6400/360:shot.angle;
  const direct=r.low&&!r.dial;
  const scale=r.mil?6400/360:1;
  const c={kind:direct?'direct':'scale',sw:1920,sh:1080,cx:direct?960:1700,cy:direct?540:970,
   zero:0,fov:90,a1:0,a2:90*scale,y2:110};
  const p=project(c,shot);
  assert(p.x>0&&p.x<1&&p.y>0&&p.y<1);
  if(direct)assert(Math.abs(Math.atan((p.y*1080-540)/960)/rad-shot.correction)<1e-8);
  else assert(Math.abs((970-p.y*1080)*90/860-shot.angle)<1e-8);
  const gain=4*scale,initial=shot.value-2*scale;
  const plan=liftPlan(direct?'relative':'from',gain,initial,c,shot,r);
  assert(plan.units>0&&plan.units<=3000);
  assert(Math.abs(plan.units*gain/100-(direct?shot.correction:shot.value-initial))<=gain/200+1e-9);
  assert.equal(liftPlan('from',gain,NaN,c,shot,r).units,0);
  assert.equal(liftPlan('from',gain,shot.value+1,c,shot,r).units,0);
  assert.equal(liftPlan('from',NaN,initial,c,shot,r).units,0);
  aims.push({Label:v.name,Values:r.name,Note:plan.note,X:p.x,Y:p.y,Enabled:true,Preview:false,Units:plan.units});
  passed+=count;rejected+=denied;worst=Math.max(worst,max);worstDisplay=Math.max(worstDisplay,quant);
  results.push([v.name,r.name,count,denied,max.toFixed(9),quant.toFixed(5)]);
}
writeFileSync('verify/aims.json',JSON.stringify(aims));
writeFileSync('verify/results.csv','\ufeffПрофиль;Боеприпас;Решения;Вне модели;Макс. невязка модели в метрах;Округление в градусах\r\n'+results.map(row=>row.map((x,i)=>i<4?x:String(x).replace('.',',')).join(';')).join('\r\n'));
console.log({profiles:garage.length,rounds:results.length,passed,rejected,worst,worstDisplay});
