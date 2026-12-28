import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Terrain} from '../desktop/web/terrain.js';
const manifest=JSON.parse(readFileSync('desktop/web/maps.json'));
const reference=JSON.parse(readFileSync('verify/heights.json'));
const base=process.argv[2]||'App05/web/maps';
let samples=0,bytes=0,peak=0;
for(const {id,w,h} of manifest){
  const filename=base+'/'+id;
  const raw=gunzipSync(readFileSync(filename+'.arc'));
  const packed=new Terrain(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),w+1,h+1);
  const digest=createHash('sha256');
  for(let i=0;i<=h;i++)digest.update(packed.row(i));
  assert.equal(digest.digest('hex'),reference[id],id);
  samples+=(w+1)*(h+1);
  peak=Math.max(peak,packed.bytes.length+packed.offsets.byteLength+packed.lines.length*(w+1)*2);
  for(const ext of ['.arc','.ok','.webp'])bytes+=statSync(filename+ext).size;
}
console.log({maps:manifest.length,samples,bytes,peak});
