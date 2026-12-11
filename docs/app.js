const $ = id => document.getElementById(id);
const sky = $('sky'), catcher = $('snowman'), drops = $('drops');
const rect = (ctx,color,x,y,w,h) => {
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
};
function shape(ctx,color,points){
  ctx.fillStyle=color;
  ctx.beginPath();
  points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fill();
}

const land=$('land');
const snowBackground=new Image();

function paintBackground(){
  if(!snowBackground.naturalWidth) return;
  const density=Math.min(window.devicePixelRatio || 1,3);
  const width=land.width=Math.round(sky.clientWidth*density);
  const height=land.height=Math.round(sky.clientHeight*density);
  const ctx=land.getContext('2d');
  const ratio=snowBackground.naturalWidth/snowBackground.naturalHeight;
  const narrow=sky.clientWidth<=600;
  const tileWidth=Math.max(1,Math.round(narrow ? Math.min(width*1.18,height*ratio) : height*ratio));
  const tileHeight=narrow ? Math.max(1,Math.round(tileWidth/ratio)) : height;
  const left=Math.floor((width-tileWidth)/2);
  const firstColumn=Math.floor(-left/tileWidth);
  const lastColumn=Math.ceil((width-left)/tileWidth);
  const rows=Math.ceil(height/tileHeight);
  ctx.imageSmoothingEnabled=false;

  // Reflect adjacent tiles so the snow and ice meet at the viewport edges.
  for(let row=0;row<rows;row++){
    for(let column=firstColumn;column<lastColumn;column++){
      const flipX=column%2!==0, flipY=row%2!==0;
      ctx.save();
      ctx.translate(left+column*tileWidth+(flipX?tileWidth:0),row*tileHeight+(flipY?tileHeight:0));
      ctx.scale(flipX?-1:1,flipY?-1:1);
      ctx.drawImage(snowBackground,0,0,tileWidth,tileHeight);
      ctx.restore();
    }
  }
}

snowBackground.onload=paintBackground;
snowBackground.src='snow-background.jpg';

function paintSnowman(){
  const ctx=catcher.getContext('2d');
  const colors={K:'#050505',W:'#fff',O:'#e88449',R:'#be2728',G:'#c9c8d1'};
  const pixels=[
    '...KKKKKK...',
    '...KKKKKK...',
    '...KKKKKK...',
    '..KKKKKKKK..',
    '.KKKKKKKKKK.',
    '..KWWWWWWK..',
    '.KWWWWWWWWK.',
    '.KWWKWWKWWK.',
    '..KWOOWWWK..',
    '..KRRRRRRKK.',
    '.KWWWWRRWWK.',
    'KWWWWGRRWWWK',
    'KWWWWWWWWWWK',
    '.KWWWGWWWWK.',
    '..KWWWWWWK..',
    '...KKKKKK...',
  ];
  pixels.forEach((row,y)=>{
    [...row].forEach((pixel,x)=>{
      if(colors[pixel]) rect(ctx,colors[pixel],8+x*4,y*4,4,4);
    });
  });
}

function paintFlake(canvas){
  const ctx=canvas.getContext('2d');
  const branches=[[[24,3],[24,45]],[[6,13],[42,35]],[[6,35],[42,13]],[[18,7],[24,13],[30,7]],[[18,41],[24,35],[30,41]],[[7,20],[15,18],[13,10]],[[35,38],[33,30],[41,28]],[[7,28],[15,30],[13,38]],[[35,10],[33,18],[41,20]]];
  for(const [color,size] of [['#527da5',5],['#e8fbff',3]]){
    for(const branch of branches){
      for(let i=1;i<branch.length;i++){
        const [a,b]=branch[i-1], [x,y]=branch[i];
        const count=Math.max(Math.abs(x-a),Math.abs(y-b));
        for(let step=0;step<=count;step++){
          rect(ctx,color,Math.round(a+(x-a)*step/count)-Math.floor(size/2),Math.round(b+(y-b)*step/count)-Math.floor(size/2),size,size);
        }
      }
    }
  }
  ctx.save();ctx.translate(9,11);
  shape(ctx,'#192c41',[[4,4],[8,0],[23,0],[27,4],[27,16],[23,20],[7,20],[3,16],[3,5]]);
  shape(ctx,'#317c9a',[[5,6],[24,6],[24,16],[22,18],[7,18],[5,16]]);
  shape(ctx,'#92deef',[[7,2],[23,2],[25,5],[5,5]]);
  rect(ctx,'#fce4a0',11,8,7,2);rect(ctx,'#fce4a0',17,9,2,3);
  rect(ctx,'#fce4a0',14,12,4,2);rect(ctx,'#fce4a0',14,16,2,1);
  ctx.restore();
}

const flakes=[];
const lanes=[0,5,2,7,4,1,6,3];
let lane=0, clock=0, last=0, next=0, center=0, drag=null, catchingEnabled=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function moveCatcher(x){
  const half=catcher.clientWidth/2;
  center=Math.max(half*.72,Math.min(sky.clientWidth-half*.72,x));
  catcher.style.left=center+'px';
}
function spawn(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=48;
  canvas.className='snowflake';
  canvas.setAttribute('aria-hidden','true');
  drops.append(canvas);
  paintFlake(canvas);
  const position=(lanes[lane++%lanes.length]+.5)/lanes.length;
  flakes.push({canvas,position,y:-canvas.clientHeight});
}
function removeFlake(flake){
  flake.canvas.remove();
  flakes.splice(flakes.indexOf(flake),1);
}
function catchFlake(from=center){
  if(!catchingEnabled || note.open) return;
  const size=catcher.clientWidth;
  const top=catcher.offsetTop;
  const candidates=flakes.filter(({x,y,canvas})=>{
    const radius=canvas.clientWidth*.44;
    const middle=y+canvas.clientHeight/2;
    const bodyY=middle-top;
    const half=size*(bodyY<size*.35?.31:.38);
    return bodyY>=size*.08-radius && bodyY<=size*.94+radius &&
      x>=Math.min(from,center)-half-radius && x<=Math.max(from,center)+half+radius;
  });
  const first=candidates.reduce((best,item)=>!best || Math.abs(item.x-from)<Math.abs(best.x-from) ? item : best,null);
  if(first){removeFlake(first);openNote();}
}
function animate(now){
  const dt=last ? Math.min(.05,(now-last)/1000) : 0;
  last=now;
  if(!note.open){
    clock+=dt;
    const speed=sky.clientHeight/(reduced.matches?8.2:6.3);
    if(clock>=next && flakes.length<8){spawn();next=clock+.92;}
    for(const flake of [...flakes]){
      flake.y+=speed*dt;
      flake.x=sky.clientWidth*flake.position;
      if(flake.y>=sky.clientHeight){removeFlake(flake);continue;}
      flake.canvas.style.transform='translate('+Math.round(flake.x-flake.canvas.clientWidth/2)+'px,'+Math.round(flake.y)+'px)';
    }
    catchFlake();
  }
  requestAnimationFrame(animate);
}
catcher.addEventListener('pointerdown',event=>{
  if(drag || event.button!==0) return;
  drag={id:event.pointerId,offset:event.clientX-sky.getBoundingClientRect().left-center};
  catcher.setPointerCapture(event.pointerId);
});
catcher.addEventListener('pointermove',event=>{
  if(event.pointerId!==drag?.id || note.open) return;
  const previous=center;
  moveCatcher(event.clientX-sky.getBoundingClientRect().left-drag.offset);
  if(center!==previous) catchingEnabled=true;
  catchFlake(previous);
});
catcher.addEventListener('lostpointercapture',()=>{drag=null;});
catcher.addEventListener('keydown',event=>{
  if(event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
  event.preventDefault();
  const previous=center;
  moveCatcher(center+(event.key==='ArrowLeft'?-1:1)*sky.clientWidth/14);
  catchFlake(previous);
});
window.addEventListener('resize',()=>{paintBackground();moveCatcher(center);});
paintSnowman();moveCatcher(sky.clientWidth/2);
requestAnimationFrame(animate);

const note=$('note');
const skyNote=document.querySelector('.sky-note');
const invitation=skyNote.textContent;

let usedLocally=[];
const drawKey='together-in-snow-draws-v1';

function drawLocal(){
  try {
    const saved=JSON.parse(localStorage.getItem(drawKey) || '[]');
    if(Array.isArray(saved)) usedLocally=[...new Set([...usedLocally,...saved])];
  } catch { /* Maintain this page's draw history when browser storage is unavailable. */ }
  const remaining=prompts.filter(question=>!usedLocally.includes(question));
  if(!remaining.length) return null;
  const question=remaining[Math.floor(Math.random()*remaining.length)];
  usedLocally.push(question);
  try { localStorage.setItem(drawKey,JSON.stringify(usedLocally)); } catch { /* In-memory history remains available. */ }
  return question;
}

function openNote(){
  if(!catchingEnabled || note.open) return;
  const question=drawLocal();
  if(!question){
    skyNote.textContent=prompts.length+' 张纸条都抽完啦！';
    return;
  }
  skyNote.textContent=invitation;
  $('prompt').textContent=question;
  note.showModal();
}

$('again').onclick=()=>note.close();
