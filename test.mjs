import test from 'node:test';
import assert from 'node:assert/strict';
import {solve,point,between} from './model.mjs';

test('Angles match SquadCalc and paths end at target height',()=>{
  for (const [id,speed,mount,offset] of [['pickup',110,2.5,5],['m121',142,3,0]]) {
    for(const d of [400,700,1000,1100]) for(const h of [-75,0,50]){
      const r=solve(id,d,h), g=9.78;
      const root=Math.sqrt(speed**4-g*(g*d*d+2*(h-mount)*speed**2));
      const reference=Math.atan((speed**2+root)/(g*d))*180/Math.PI-offset;
      assert.ok(Math.abs(reference-r.angle)<1e-8);
      assert.ok(Math.abs(r.altitude(1)-h)<1e-8);
      assert.ok(Math.abs(speed*r.time*Math.cos((r.angle+offset)*Math.PI/180)-d)<1e-8);
    }
  }
});
test('Profile limits',()=>{
  for(const [id,min,far] of [['pickup',51,1240],['m121',340,2070]]){
    assert.throws(()=>solve(id,min-1,0));
    assert.ok(solve(id,min,0).time>0);
    assert.throws(()=>solve(id,far,0));
    assert.throws(()=>solve(id,1000,1200));
    assert.throws(()=>solve(id,NaN,0));
  }
});
test('Squad grid, keypad and compass',()=>{
  assert.deepEqual(point('a1-7'),{x:50,y:50,size:100});
  assert.equal(between('A1-7','A1-1').distance,200);
  for(const [t,b] of [['B1',0],['C2',90],['B3',180],['A2',270]]){
    assert.equal(between('B2',t).bearing,b);
    assert.equal(between('B2',t).distance,300);
  }
  assert.throws(()=>between('A1','A1-5'));
  for(const s of ['','AA','A0','B1-0','B1-11']) assert.throws(()=>point(s));
});
