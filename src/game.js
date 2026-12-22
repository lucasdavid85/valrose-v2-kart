import { WORLD, ROAD_WIDTH, TRACK, LAPS, PACES, atDistance, nearest, advanceProgress, formatTime, rankRacers, bestRecords, driveKart, cornerSpeed, containKart, BARRIERS } from './race.js';

import { CAMPUS, insidePolygon, nearBuilding, PARK_TREES } from './campus.js';
import { create3DView } from './view3d.js';

const $=id=>document.getElementById(id);
const canvas=$('track'), ctx=canvas.getContext('2d');
const keys=new Set();
// Reversed direction and assisted handling have their own leaderboard.
const STORAGE='valrose-kart.valrose-wide-barriers.v5';
let state='garage', previousState='racing', cars=[], player, elapsed=0, countdown=3.5, lastFrame=0, width=0, height=0, lastLap=0, messageUntil=0, records=[], storageAvailable=true;
let settings={name:'Campus legend',color:'#ff704d',pace:'rookie'};
try {const saved=JSON.parse(localStorage.getItem(STORAGE)||'[]');if(Array.isArray(saved))records=saved.filter(r=>r && typeof r.name==='string' && r.name.length<=18 && Object.hasOwn(PACES,r.pace) && Number.isFinite(r.time) && r.time>0 && Number.isInteger(r.position) && r.position>=1 && r.position<=4 && typeof r.date==='string').slice(-500);}catch{storageAvailable=false;}

// Draw the scenery once, then reuse it each frame.
const scenery=document.createElement('canvas');scenery.width=WORLD.width;scenery.height=WORLD.height;
const g=scenery.getContext('2d');
function path(context){context.beginPath();TRACK.points.forEach((p,i)=>i?context.lineTo(p.x,p.y):context.moveTo(p.x,p.y));context.closePath();}
function rounded(context,x,y,w,h,r,fill){context.fillStyle=fill;context.beginPath();context.roundRect(x,y,w,h,r);context.fill();}
function text(context,label,x,y,size=14,color='#e1e9d4'){context.fillStyle=color;context.font=`600 ${size}px system-ui`;context.textAlign='center';context.fillText(label,x,y);}
const buildings=CAMPUS.buildings;
function polygon(context,points){context.beginPath();points.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.closePath();}
function drawScenery(){
  g.fillStyle='#e0dfd5';g.fillRect(0,0,WORLD.width,WORLD.height);
  polygon(g,CAMPUS.boundary);g.fillStyle='#c2d2b5';g.fill();g.strokeStyle='#647b68';g.lineWidth=7;g.stroke();
  // All background paths use the same map projection as the race and building footprints.
  for(const p of CAMPUS.paths){
    g.beginPath();p.points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.strokeStyle='#a5ae9c';g.lineWidth=p.kind==='service'?26:12;g.lineJoin='round';g.lineCap='round';g.stroke();
    g.strokeStyle=p.kind==='steps'?'#909d91':'#f3eedc';g.lineWidth=p.kind==='service'?22:8;
    g.setLineDash(p.kind==='steps'?[3,3]:[]);g.lineJoin='round';g.lineCap='round';g.stroke();
  }
  g.setLineDash([]);
  for(const pond of CAMPUS.water){polygon(g,pond.points);g.fillStyle='#77aaa6';g.fill();}
  for(const extra of [4,0]) for(const segment of TRACK.segments){
    g.beginPath();g.moveTo(segment.a.x,segment.a.y);g.lineTo(segment.b.x,segment.b.y);
    g.lineWidth=Math.min(segment.a.width,segment.b.width)+extra;
    g.strokeStyle=extra?'#fff9e8':'#b5956f';g.stroke();
  }
  BARRIERS.forEach(({a,b},i)=>{
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
    g.lineWidth=2;g.strokeStyle=Math.floor(i/6)%2?'#f5ead1':'#c95e47';g.stroke();
  });
  for(let d=40;d<TRACK.length;d+=55){const p=atDistance(d);g.save();g.translate(p.x,p.y);g.rotate(p.angle);g.strokeStyle='#fff4cc';g.lineWidth=2.5;g.beginPath();g.moveTo(-4,-3);g.lineTo(1,0);g.lineTo(-4,3);g.stroke();g.restore();}
  const start=atDistance(0);g.save();g.translate(start.x,start.y);g.rotate(start.angle);
  for(let i=0;i<2;i++)for(let j=0;j<8;j++){g.fillStyle=(i+j)%2?'#25353a':'#eee5cf';g.fillRect(i*3-3,j*start.width/8-start.width/2,3,start.width/8);}g.restore();
  for(const b of buildings){polygon(g,b.points);g.fillStyle=b.castle?'#c5ad8c':'#a9aaa0';g.fill();g.strokeStyle='#707c73';g.lineWidth=2;g.stroke();}
  for(const tree of PARK_TREES){
    g.fillStyle='#729372';g.beginPath();g.arc(tree.x,tree.y,tree.radius,0,Math.PI*2);g.fill();
    g.strokeStyle='#577b60';g.lineWidth=1;g.stroke();
  }
  for(const b of buildings)if(b.label){text(g,b.label,b.x+b.w/2,b.y-8,11,'#334d44');}
  text(g,'ENTRÉE VALROSE · DÉPART',start.x+80,start.y+40,13);
}
drawScenery();
let view3d = null;
try {
  view3d = create3DView(scenery, $('game'));
  $('camera-button').hidden = false;
  $('camera-button').onclick = () => {
    const mode = view3d.toggle();
    $('camera-button').textContent = {chase:'Camera: chase',map:'Camera: 3D map',overview:'Camera: full park'}[mode];
    canvas.focus({preventScroll:true});
  };
  $('scene3d').addEventListener('webglcontextlost', event => {
    event.preventDefault(); pause();
    $('view-status').textContent = '3D graphics interrupted. Reload to restore 3D; you can continue in the 2D view.';
    $('view-status').hidden = false;
    $('game').classList.remove('has-3d'); $('scene3d').hidden = true;
    $('camera-button').hidden = true; view3d = null;
  });
} catch (error) {
  console.warn('3D rendering unavailable:', error);
  $('view-status').textContent = '3D is unavailable on this browser. You can still race in the 2D view.';
  $('view-status').hidden = false;
}

function resize(){width=canvas.clientWidth;height=canvas.clientHeight;const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);view3d?.resize(width,height);}
window.addEventListener('resize',resize);resize();
function makeCar(name,color,index,isPlayer=false){const progress=-18-Math.floor(index/2)*22,offset=index%2?5:-5,p=atDistance(progress,offset);return {name,color,isPlayer,x:p.x,y:p.y,angle:p.angle,speed:0,progress,lastS:(progress+TRACK.length)%TRACK.length,nextGate:1,finishTime:null,offset,paceFactor:[1,.98,1.025,.955][index]};}
function startRace(){
  settings={name:$('driver-name').value.trim().slice(0,18)||'Campus legend',color:$('kart-color').value,pace:$('difficulty').value};
  cars=[makeCar(settings.name,settings.color,0,true),makeCar('Château Chaser','#68bde2',1),makeCar('Garden Ghost','#c5a5f5',2),makeCar('Riviera Rocket','#f6d16e',3)];player=cars[0];elapsed=0;countdown=3.5;lastLap=0;messageUntil=0;keys.clear();state='countdown';canvas.focus({preventScroll:true});
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('welcome').hidden=true;$('hud').hidden=false;$('race-order').hidden=false;$('pause-button').hidden=false;$('driving-hint').hidden=false;$('touch-controls').hidden=!matchMedia('(pointer:coarse)').matches && width>760;updateHud();
}
$('race-form').addEventListener('submit',e=>{e.preventDefault();startRace();});
function clearControls(){keys.clear();document.querySelectorAll('.pressed').forEach(el=>el.classList.remove('pressed'));}
function goGarage(){clearControls();state='garage';document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('welcome').hidden=false;for(const id of ['hud','race-order','pause-button','touch-controls','driving-hint'])$(id).hidden=true;$('race-message').textContent='';$('driver-name').focus();}
function pause(){if(state!=='racing'&&state!=='countdown')return;previousState=state;state='paused';clearControls();$('pause-dialog').showModal();}
function resume(){if(state!=='paused')return;$('pause-dialog').close();state=previousState;lastFrame=performance.now();}
document.querySelector('.brand').addEventListener('click',event=>{event.preventDefault();goGarage();});
$('pause-button').onclick=pause;$('resume-button').onclick=resume;$('quit-button').onclick=goGarage;$('garage-button').onclick=goGarage;$('race-again').onclick=startRace;
$('pause-dialog').addEventListener('cancel',e=>{e.preventDefault();resume();});
$('results-dialog').addEventListener('cancel',e=>{e.preventDefault();goGarage();});
window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)return;
  if(e.code==='Escape'){if($('leaderboard-dialog').open)return;if(state==='paused'){e.preventDefault();resume();}else if(['racing','countdown'].includes(state)){e.preventDefault();pause();}return;}
  if(!['racing','countdown'].includes(state))return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyW','KeyA','KeyS','KeyD','KeyR'].includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='KeyR'&&!e.repeat&&state==='racing')recover();}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{clearControls();pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
for(const button of document.querySelectorAll('[data-key]')){
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(button.dataset.key);button.classList.add('pressed');});
  const release=()=>{keys.delete(button.dataset.key);button.classList.remove('pressed');};button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);button.addEventListener('contextmenu',e=>e.preventDefault());
}
// Double-tap the speed/lap panel to recover on touch devices.
$('recover-button').onclick=()=>{if(state==='racing')recover();};
$('hud').addEventListener('dblclick',()=>{if(state==='racing')recover();});
function recover(){const safeProgress=Math.min(player.progress,(player.nextGate-1)*TRACK.length/8);const p=atDistance(safeProgress);Object.assign(player,{x:p.x,y:p.y,angle:p.angle,speed:0,turnRate:0,progress:safeProgress,lastS:((safeProgress%TRACK.length)+TRACK.length)%TRACK.length});for(let i=0;i<120;i++){elapsed+=1/60;for(const bot of cars.slice(1))updateBot(bot,1/60,elapsed);}$('race-message').textContent='RECOVERED +2s';messageUntil=elapsed+1.5;}
function updateBot(car,dt,time){
  if(car.finishTime!==null)return;
  car.speed=Math.min(PACES[settings.pace].speed,cornerSpeed(car.progress))*{rookie:.65,club:.8,pro:.95}[settings.pace]*car.paceFactor;
  const old=car.progress;car.progress+=car.speed*dt;
  if(car.progress>=TRACK.length*LAPS){car.finishTime=time-dt+(TRACK.length*LAPS-old)/car.speed;car.progress=TRACK.length*LAPS;}
  const lane=Math.sign(car.offset)*Math.max(0,atDistance(car.progress).width/2-9)*.7;
  const p=atDistance(car.progress,lane);car.x=p.x;car.y=p.y;car.angle=p.angle;
}
function step(dt){
  if(state==='countdown'){countdown-=dt;$('race-message').textContent=countdown>.5?String(Math.ceil(countdown-.5)):'GO!';if(countdown<=0){state='racing';messageUntil=.75;}return;}
  if(state!=='racing')return;
  elapsed+=dt;
  const up=keys.has('ArrowUp')||keys.has('KeyW'),down=keys.has('ArrowDown')||keys.has('KeyS'),left=keys.has('ArrowLeft')||keys.has('KeyA'),right=keys.has('ArrowRight')||keys.has('KeyD');
  const {offroad}=driveKart(player,{up,down,left,right,brake:keys.has('Space')},dt);
  const oldX=player.x,oldY=player.y;
  player.x=Math.max(15,Math.min(WORLD.width-15,player.x+Math.cos(player.angle)*player.speed*dt));player.y=Math.max(15,Math.min(WORLD.height-15,player.y+Math.sin(player.angle)*player.speed*dt));
  // Non-contact opponents cannot shove or slow the human kart.
  for(const bot of cars.slice(1)) updateBot(bot,dt,elapsed);
  containKart(player);
  if(!insidePolygon(player.x,player.y,CAMPUS.boundary)||nearBuilding(player.x,player.y,7)){player.x=oldX;player.y=oldY;player.speed*=-.15;}
  const projection=nearest(player.x,player.y);
  const finished=advanceProgress(player,projection,Math.hypot(player.x-oldX,player.y-oldY)*1.5);
  const lap=Math.max(0,Math.floor(player.progress/TRACK.length));
  if(lap>lastLap&&lap<LAPS){lastLap=lap;$('race-message').textContent=lap===LAPS-1?'FINAL LAP':'LAP 2';messageUntil=elapsed+1.8;}
  if(elapsed>messageUntil){$('race-message').textContent=offroad?'OFF ROAD':Math.cos(player.angle-projection.angle)<-.45&&Math.abs(player.speed)>25?'WRONG WAY':'';$('race-message').style.fontSize=offroad?'clamp(22px,3vw,40px)':'';}else $('race-message').style.fontSize='';
  if(finished){player.finishTime=elapsed;finishRace();}
}
function updateHud(){
  if(!player)return;const order=rankRacers(cars);
  $('position').innerHTML=`${order.indexOf(player)+1}<span>/ 4</span>`;$('lap').innerHTML=`${Math.max(1,Math.min(3,Math.floor(player.progress/TRACK.length)+1))}<span>/ 3</span>`;$('timer').textContent=formatTime(elapsed);$('speed').innerHTML=`${Math.round(Math.abs(player.speed)*3.6/CAMPUS.source.unitsPerMeter)}<span> km/h</span>`;
  $('race-order').replaceChildren(...order.map((car,i)=>{const row=document.createElement('div');row.className='order-row'+(car.isPlayer?' you':'');const dot=document.createElement('span');dot.className='driver-dot';dot.style.background=car.color;row.append(`${i+1}`,dot,car.name+(car.isPlayer?' · YOU':''));return row;}));
}
function drawCar(car){
  ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.angle);ctx.scale(.3,.3);ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(3,4,22,14,0,0,Math.PI*2);ctx.fill();
  for(const x of [-12,11])for(const y of [-12,8])rounded(ctx,x-4,y,10,5,2,'#15272b');
  rounded(ctx,-20,-12,7,24,2,'#172a2c');rounded(ctx,-13,-9,30,18,5,car.color);rounded(ctx,13,-12,7,24,2,car.color);
  rounded(ctx,-5,-6,9,12,3,'#23383d');ctx.fillStyle='#f0e9ce';ctx.beginPath();ctx.arc(-2,0,5,0,Math.PI*2);ctx.fill();rounded(ctx,-1,-4,4,8,2,'#273d47');
  ctx.fillStyle='#ffffff77';ctx.fillRect(7,-7,4,14);ctx.restore();
  if(car.isPlayer){ctx.fillStyle='#fff5da';ctx.beginPath();ctx.moveTo(car.x,car.y-12);ctx.lineTo(car.x-3,car.y-18);ctx.lineTo(car.x+3,car.y-18);ctx.fill();}
}
function drawMinimap(){
  if(state==='garage')return;
  const h=150,w=h*WORLD.width/WORLD.height,x=width-w-15,y=166;
  rounded(ctx,x,y,w,h,10,'#10232dcc');
  ctx.save();ctx.translate(x+5,y+5);
  const mapScale=Math.min((w-10)/WORLD.width,(h-10)/WORLD.height);
  ctx.scale(mapScale,mapScale);
  polygon(ctx,CAMPUS.boundary);ctx.fillStyle='#b8caaa';ctx.fill();
  for(const p of CAMPUS.paths){
    ctx.beginPath();p.points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));
    ctx.strokeStyle=p.kind==='steps'?'#809183':'#e9e5d4';
    ctx.lineWidth=p.kind==='service'?22:8;ctx.stroke();
  }
  for(const b of buildings){polygon(ctx,b.points);ctx.fillStyle=b.castle?'#bf9968':'#677970';ctx.fill();}
  ctx.strokeStyle='#fff4cc';
  for(const segment of TRACK.segments){
    ctx.beginPath();ctx.moveTo(segment.a.x,segment.a.y);ctx.lineTo(segment.b.x,segment.b.y);
    ctx.lineWidth=Math.min(segment.a.width,segment.b.width);ctx.stroke();
  }
  const start=atDistance(0);
  ctx.save();ctx.translate(start.x,start.y);ctx.rotate(start.angle);
  ctx.fillStyle='#fff';ctx.fillRect(-10,-35,20,70);ctx.restore();
  for(const car of cars){
    ctx.fillStyle=car.color;ctx.beginPath();ctx.arc(car.x,car.y,car.isPlayer?42:30,0,Math.PI*2);ctx.fill();
    if(car.isPlayer){
      ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.angle);
      ctx.beginPath();ctx.moveTo(85,0);ctx.lineTo(35,-25);ctx.lineTo(35,25);ctx.closePath();ctx.fill();ctx.restore();
    }
  }
  ctx.restore();
  text(ctx,'N ↑',x+w-16,y+14,10,'#fff4cc');
  // Geographic scale uses the same projection as the buildings and paths.
  const scaleWidth=50*CAMPUS.source.unitsPerMeter*mapScale;
  ctx.fillStyle='#fff4cc';ctx.fillRect(x+8,y+h-10,scaleWidth,2);
  text(ctx,'50 m',x+8+scaleWidth/2,y+h-14,8,'#fff4cc');

}
const garageCars = [makeCar('', '#ff704d', 0, true), makeCar('', '#68bde2', 1), makeCar('', '#c5a5f5', 2), makeCar('', '#f6d16e', 3)];
function render(dt){
  if (view3d) {
    ctx.clearRect(0,0,width,height);
    view3d.render(state === 'garage' ? garageCars : cars, player, state, dt);
    drawMinimap(); return;
  }
  ctx.clearRect(0,0,width,height);ctx.fillStyle='#345340';ctx.fillRect(0,0,width,height);
  let scale,tx,ty;
  if(state!=='garage'&&player){scale=width<=760?1.8:2.3;tx=width/2-player.x*scale;ty=height*.55-player.y*scale;}
  else{scale=Math.min(width/WORLD.width,(height-100)/WORLD.height);tx=(width-WORLD.width*scale)/2;ty=80+(height-100-WORLD.height*scale)/2;}
  ctx.save();ctx.translate(tx,ty);ctx.scale(scale,scale);ctx.drawImage(scenery,0,0);
  if(state==='garage'){[makeCar('','#ff704d',0,true),makeCar('','#68bde2',1),makeCar('','#c5a5f5',2),makeCar('','#f6d16e',3)].forEach(drawCar);}else cars.forEach(drawCar);
  ctx.restore();drawMinimap();
}
function finishRace(){
  state='finished';clearControls();$('race-message').textContent='';$('pause-button').hidden=true;$('touch-controls').hidden=true;$('driving-hint').hidden=true;
  // Advance the independent AI simulation to its finish for complete podium times.
  let simTime=elapsed;for(let i=0;i<36000&&cars.some(c=>!c.isPlayer&&c.finishTime===null);i++){simTime+=1/60;for(const car of cars.slice(1))updateBot(car,1/60,simTime);}
  const order=rankRacers(cars),position=order.indexOf(player)+1;
  $('result-title').textContent=position===1?'Campus champion.':position<=3?'A place on the podium.':'One more lap of ambition.';
  $('result-summary').textContent=`${settings.name} · ${formatTime(player.finishTime)} · ${PACES[settings.pace].label}`;
  $('podium').replaceChildren(...[1,0,2].map((index)=>{const car=order[index],node=document.createElement('div');node.className='podium-place '+['first','second','third'][index];const icon=document.createElement('span');icon.className='podium-kart';icon.textContent=['🥇','🥈','🥉'][index];const name=document.createElement('span');name.className='name';name.textContent=car.name;const step=document.createElement('div');step.className='podium-step';step.textContent=index+1;node.append(icon,name,step);return node;}));
  $('results-list').replaceChildren(...order.map((car,index)=>resultRow(index+1,car.name+(car.isPlayer?' (you)':''),formatTime(car.finishTime),car.color)));
  records.push({name:settings.name,pace:settings.pace,time:player.finishTime,position,date:new Date().toISOString()});records=records.slice(-500);
  try{localStorage.setItem(STORAGE,JSON.stringify(records));storageAvailable=true;}catch{storageAvailable=false;}
  $('save-status').textContent=storageAvailable?'Your result is saved to this browser’s leaderboard.':'Browser storage is unavailable. Results remain available this session; export them to keep them.';
  updateHud();$('results-dialog').showModal();
}
function resultRow(position,name,time,color){const row=document.createElement('li');row.className='result-row';const rank=document.createElement('span');rank.textContent=position;const dot=document.createElement('span');dot.className='driver-dot';dot.style.background=color;const label=document.createElement('span');label.className='board-name';label.textContent=name;const timing=document.createElement('span');timing.className='time';timing.textContent=time;row.append(rank,dot,label,timing);return row;}
let resumeAfterBoard=false;
$('leaderboard-button').onclick=()=>{
  resumeAfterBoard=['racing','countdown'].includes(state);if(resumeAfterBoard){previousState=state;state='paused';clearControls();}
  const list=$('leaderboard-list');list.replaceChildren();const best=bestRecords(records);
  if(!best.length){const empty=document.createElement('p');empty.className='empty-state';empty.textContent='The grid is open. Finish your first race to set the time to beat.';list.append(empty);}
  for(const [pace,config] of Object.entries(PACES)){const group=best.filter(r=>r.pace===pace);if(!group.length)continue;const heading=document.createElement('h3');heading.className='board-group';heading.textContent=config.label;const ol=document.createElement('ol');ol.className='results-list';group.slice(0,10).forEach((r,i)=>ol.append(resultRow(i+1,r.name,formatTime(r.time),'#bce9c7')));list.append(heading,ol);}
  $('export-results').disabled=!records.length;$('leaderboard-dialog').showModal();
};
$('close-leaderboard').onclick=()=>$('leaderboard-dialog').close();$('leaderboard-dialog').addEventListener('close',()=>{if(resumeAfterBoard){state=previousState;lastFrame=performance.now();resumeAfterBoard=false;}});
$('export-results').onclick=()=>{
  const escape=value=>'"'+String(value).replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
  const csv=['Driver,Pace,Time (seconds),Position,Date',...records.map(r=>[r.name,PACES[r.pace].label,r.time.toFixed(3),r.position,r.date].map(escape).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='valrose-kart-races.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
let hudClock=0;
function frame(now){const dt=Math.min((now-lastFrame)/1000||0,0.05);lastFrame=now;let remaining=dt;while(remaining>0){const stepTime=Math.min(remaining,1/120);step(stepTime);remaining-=stepTime;}hudClock+=dt;if(hudClock>.1&&['racing','countdown'].includes(state)){updateHud();hudClock=0;}render(dt);requestAnimationFrame(frame);}
requestAnimationFrame(frame);
