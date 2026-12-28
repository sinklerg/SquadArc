import assert from 'node:assert/strict';
import {solveProfile} from '../model.mjs';
import {garage} from '../App04/web/arsenal.js';
import {project} from '../desktop/web/aim.js';
const ids=new Set();
let count=0;
for(const item of garage){
  assert(!ids.has(item.id));
  ids.add(item.id);
  for(const round of item.rounds){
    count++;
    for(const h of [-18,0,21]){
      const r=solveProfile(round,700,h);
      assert(Math.abs(r.altitude(1)-h)<1e-6);
      assert(r.time>0&&Number.isFinite(r.correction));
      assert(Math.abs(r.altitude(0)-round.mount)<1e-7);
    }
  }
}
const c={kind:'direct',fov:90,zero:0,sw:1920,sh:1080,cx:960,cy:540};
const p=project(c,{correction:Math.atan(0.1)*180/Math.PI});
assert(Math.abs(p.y*1080-636)<1e-6);
assert.equal(project(c,{correction:0}).y,0.5);
assert.equal(project(c,{correction:85}).y,undefined);
const scale={...c,kind:'scale',a1:60,a2:80,y2:100};
assert.equal(project(scale,{value:70}).y,320/1080);
assert.equal(project(scale,{value:85}).y,undefined);
assert.throws(()=>solveProfile(garage.find(v=>v.id==='btr4').rounds[0],3800,0));
console.log(ids.size,'profiles,',count,'round choices, projection and angle scale OK');
