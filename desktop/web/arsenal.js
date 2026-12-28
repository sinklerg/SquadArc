// Speed references: data-source/vehicle-speeds.json. Other game constants: README.
import {vehicles} from './model.js';
export const garage=[];
function entry(group,id,name,rounds){
  garage.push({group,id,name,rounds});
}
const shot=(name,speed,gravity=2,props={})=>({
  name,speed,gravity,low:true,min:0,mount:0,zero:0,minAngle:-90,maxAngle:90,...props
});
const mortar='Миномёты и артиллерия';
const m121=['Impact · при ударе','Near Surface · над землёй'].map(name=>({...vehicles.m121,name}));
entry(mortar,'m121','M1064A3 · M121',m121);
entry(mortar,'tlf','M113A3 · M121 (TLF)',m121);
entry(mortar,'pickup','Пикап · Technical Mortar',[{...vehicles.pickup,name:'M821A1'}]);
entry(mortar,'mort','Стационарный миномёт',[
  shot('Мина',110,1,{low:false,mil:true,mount:1,min:51,minAngle:45,maxAngle:88.875})]);
entry(mortar,'hell','Hell Cannon',[shot('Фугасный',95,1,{low:false,mount:1.5,minAngle:10})]);
entry(mortar,'grad','БМ-21 · Град',[shot('9M22U',200,2,{mount:3,dial:true})]);
entry(mortar,'kraz','КрАЗ-6322 · Град',[shot('9M22U',200,2,{mount:3,dial:true})]);
entry(mortar,'ub','Пикап · УБ-32',[shot('С-5',300,2,{mount:2.5,dial:true,s5:true,life:20})]);
entry(mortar,'pod','Стационарный УБ-32',[shot('С-5',300,2,{mount:1,dial:true,s5:true,life:20,minAngle:-25,maxAngle:35})]);
const agl='Автоматические гранатомёты';
for(const [id,title] of [['tigr','Тигр-М'],['tech','Пикап'],['kozak','Козак'],['btrd','БТР-Д'],['safir','Safir']])
  entry(agl,id,title+' · АГС-17',[shot('АГС-17',185,1)]);
entry(agl,'btr4','БТР-4 · АГС',[shot('ГПД-30',190,1,{mount:3.4,zero:0.73459689,life:20})]);
for(const [id,title] of [['mk','M113A3'],['m113t','M113A2T'],['matv','M-ATV'],['m1151','M1151'],['pars','PARS III']])
  entry(agl,id,title+' · Mk19',[shot('Mk19',230,1,{mount:4,zero:0.984,min:10,life:20})]);
entry(agl,'qlz','CSK131 · QLZ-87',[shot('HEDP',190,1)]);
const tank='Танки и колёсные пушки';
for(const [id,title,ap,he] of [
  ['t72','Т-72Б3',1300,'HEAT / ОФ'],['t72a','Т-72А',1300,'HEAT / ОФ'],
  ['t72s','Т-72С',1300,'HEAT / ОФ'],['m1a1','M1A1 Abrams',1200,'HEAT'],
  ['t64','Т-64БМ2',1300,'HEAT / ОФ'],['t62','Т-62',1300,'HEAT / ОФ'],
  ['ztz','ZTZ-99',1300,'HEAT / HE'],['abrams','M1A2 Abrams',1200,'HEAT'],
  ['leo','Leopard 2A6',1200,'HEAT'],['m60','M60T',1200,'HE'],
  ['ch2','Challenger 2',1500,'HESH'],['stryker','M1128 MGS',1500,'HEAT']
])entry(tank,id,title,[shot(he,he==='HESH'?670:1100),shot('APFSDS',ap,2.5)]);
const guns='БМП, БТР и пушки';
for(const [id,title] of [['bmp1','БМП-1'],['bmd1','БМД-1М']])
  entry(guns,id,title+' · 2А28',[shot('ОГ-15В',290,1.2),shot('ПГ-15В',435,1.2)]);
entry(guns,'spg','СПГ-9',[shot('ОФ',315,1.2),shot('HEAT',435,1.2)]);
entry(guns,'zis','ЗиС-3',[shot('Пушка',700)]);
for(const [id,title,mm,he,ap] of [
  ['bmp2','БМП-2',30,900,1004],['btr82','БТР-82А',30,900,1004],['btr4gun','БТР-4',30,900,1004],
  ['bmd4','БМД-4М',30,1004,1004],['zbd','ZBD-04A',30,970,970],['zbl','ZBL-08',30,950,1360],
  ['lav','LAV-25',25,1000,1385],['bfv','Bradley',25,1000,1385],['m7','M7A3',25,1000,1385],
  ['lav6','LAV 6',25,1000,1450],
  ['fv','FV510 Warrior',30,1100,1300],['ctas','FV510 CTAS40',40,1200,1500]
]){
  const rounds=[shot(mm+' мм · '+(id==='ctas'?'GP':'HE'),he),shot(mm+' мм · AP',ap)];
  if(['bmd4','zbd'].includes(id))rounds.unshift(shot('100 мм · ОФ',355));
  entry(guns,id,title,rounds);
}
for(const [id,title,speed,scale] of [['kpvt','КПВТ',1004,2],['m2','M2A1',890,1.5],['nsv','НСВ',860,1.5],['dshk','ДШК',850,1.5]])
  entry('Пулемёты на технике',id,title,[shot(title,speed,scale)]);

