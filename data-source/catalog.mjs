import {MAPS,initMapsProperties} from './maps.mjs';
import {writeFileSync} from 'node:fs';
initMapsProperties();
writeFileSync('data-source/list.json', JSON.stringify(MAPS.filter(m=>!m.mod).map(m=>({
 id:m.mapURL.split('/')[3], name:m.name.replace(/([a-z])([A-Z])/g,'$1 $2'),
 w:m.size,h:m.sizeY,z:m.SDK_data.landscapeScale[2]
})),null,2));
