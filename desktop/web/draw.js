const lime='#a2d736', orange='#ffb562', ink='#151515', gray='#93a8ae';
function line(c,x,y,u,v,color,w=1){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function circle(c,x,y,r,color,w=0){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(w){c.lineWidth=w;c.strokeStyle=color;c.stroke();}
  else{c.fillStyle=color;c.fill();}
}
function text(c,x,y,s,size=13,color='white'){
  c.font='bold '+size+'px Consolas, monospace';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=color;c.fillText(s,x,y);
}
function marker(c,p,color,label){
  c.shadowColor='#000a';c.shadowBlur=5;
  circle(c,p.x,p.y,13,ink);
  circle(c,p.x,p.y,11,color,2);
  circle(c,p.x,p.y,5,color);
  c.fillStyle=ink;c.beginPath();c.roundRect(p.x-25,p.y-40,50,21,5);c.fill();
  text(c,p.x,p.y-29,label,13,color);c.shadowBlur=0;
}
function drawGrid(c,r,s,w,h){
  const step=300*s;
  const label=(x,y,n)=>{
    c.fillStyle='#0a1115ac';c.fillRect(x-10,y-9,20,18);text(c,x,y,n,12);
  };
  const count=step>=190?3:1;
  for(let i=0;i*step/count<r.w;i++){
    const x=r.x+i*step/count;
    if(x>=-step && x<w){
      line(c,x,r.y,x,r.y+r.h,i%count?'#ffffff31':'#ffffff65');
      if(i%count===0)label(x+step/2,Math.max(13,r.y+12),String.fromCharCode(65+i/count));
    }
  }
  for(let i=0;i*step/count<r.h;i++){
    const y=r.y+i*step/count;
    if(y>=-step && y<h){
      line(c,r.x,y,r.x+r.w,y,i%count?'#ffffff31':'#ffffff65');
      if(i%count===0)label(Math.max(13,r.x+13),y+step/2,1+i/count);
    }
  }
}
export function renderMap(canvas,map,v,{a,b,range,grid}){
  const c=canvas.getContext('2d'),dpr=Math.min(window.devicePixelRatio,1.5);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  if(!map?.picture)return;
  const r={x:v.x,y:v.y,w:map.w*v.s,h:map.h*v.s};
  c.save();
  c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();
  c.drawImage(map.picture,r.x,r.y,r.w,r.h);
  if(grid)drawGrid(c,r,v.s,w,h);
  const project=p=>({x:r.x+p.x*v.s,y:r.y+p.y*v.s});
  if(a){
    const from=project(a);
    if(range>0&&range<10001){
      c.setLineDash([6,5]);circle(c,from.x,from.y,range*v.s,orange,2);c.setLineDash([]);
    }
    if(b){
      const to=project(b);
      line(c,from.x,from.y,to.x,to.y,'#11191dad',4);
      c.setLineDash([7,5]);line(c,from.x,from.y,to.x,to.y,'white',2);c.setLineDash([]);
      marker(c,to,orange,'ЦЕЛЬ');
    }
    marker(c,from,lime,'Я');
  }
  c.restore();
  const meters=[10,20,50,100,200,300,500,1000].find(n=>n*v.s>=62)??1000;
  const span=meters*v.s;
  c.fillStyle='#151515cf';c.fillRect(w-span-38,h-46,span+24,32);
  line(c,w-span-26,h-21,w-26,h-21,'white',2);
  text(c,w-26-span/2,h-32,meters+' м',12);
}
export function scope(canvas,bearing,angle){
  const c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,320,128);
  const radial=(cx,cy,r,deg)=>[cx+r*Math.sin(deg*Math.PI/180),cy-r*Math.cos(deg*Math.PI/180)];
  circle(c,78,64,59,'#151515');circle(c,78,64,59,'#40525a',1);
  for(let a=0;a<360;a+=10){
    line(c,...radial(78,64,56,a),...radial(78,64,a%30?53:49,a),gray);
    if(a%90===0)text(c,...radial(78,64,40,a),['С','В','Ю','З'][a/90],12);
  }
  const pointer=(x,y,p)=>{
    line(c,x,y,...p,orange,2);circle(c,...p,7,ink);circle(c,...p,5,orange);
    circle(c,x,y,3,'white');
  };
  if(bearing!=null)pointer(78,64,radial(78,64,53,bearing));
  const x=184,y=108;
  c.beginPath();c.moveTo(x,y);c.arc(x,y,87,-Math.PI/2,0);c.closePath();
  c.fillStyle=ink;c.fill();c.strokeStyle='#40525a';c.lineWidth=1;c.stroke();
  for(let a=0;a<=90;a+=5){
    const p=r=>radial(x,y,r,90-a);
    line(c,...p(87),...p(a%30?83:79),gray);
    if(a%30===0)text(c,...p(102),a+'°',11);
  }
  if(angle!=null)pointer(x,y,radial(x,y,87,90-angle));
}
export function profile(canvas,samples){
  const c=canvas.getContext('2d');c.clearRect(0,0,640,152);
  if(!samples){text(c,320,76,'ПРОФИЛЬ РЕЛЬЕФА',22,gray);return;}
  const low=Math.min(...samples),high=Math.max(...samples),span=Math.max(15,high-low);
  const y=z=>124-96*(z-low)/span;
  c.beginPath();c.moveTo(12,148);
  samples.forEach((z,i)=>c.lineTo(12+616*i/(samples.length-1),y(z)));
  c.lineTo(628,148);c.fillStyle='#2c3919';c.fill();
  c.strokeStyle='#a2d736';c.lineWidth=3;c.stroke();
  circle(c,12,y(samples[0]),8,lime);circle(c,628,y(samples.at(-1)),8,orange);
}
