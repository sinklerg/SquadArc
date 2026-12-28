import {readFileSync, writeFileSync} from 'node:fs';
const read = file => readFileSync(new URL(file,import.meta.url),'utf8');
const code = read('model.mjs').replace(/^export /gm,'')+'\n'+read('ui.mjs').replace(/^import .*;$/m,'');
const html = read('page.html').replace('/*style*/',()=>read('style.css')).replace('/*code*/',()=>code);
writeFileSync(new URL('SquadArc.html',import.meta.url),html);
