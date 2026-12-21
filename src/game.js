import { WORLD, ROAD_WIDTH, TRACK, LAPS, PACES, atDistance, nearest, advanceProgress, formatTime, rankRacers, bestRecords } from './race.js';

import { create3DView } from './view3d.js';

const $=id=>document.getElementById(id);
const canvas=$('track'), ctx=canvas.getContext('2d');
const keys=new Set();
const STORAGE='valrose-kart.races.v1';
let state='garage', previousState='racing', cars=[], player, elapsed=0, countdown=3.5, lastFrame=0, width=0, height=0, lastLap=0, messageUntil=0, records=[], storageAvailable=true;
let settings={name:'Campus legend',color:'#ff704d',pace:'club'};
try {const saved=JSON.parse(localStorage.getItem(STORAGE)||'[]');if(Array.isArray(saved))records=saved.filter(r=>r && typeof r.name==='string' && r.name.length<=18 && Object.hasOwn(PACES,r.pace) && Number.isFinite(r.time) && r.time>0 && Number.isInteger(r.position) && r.position>=1 && r.position<=4 && typeof r.date==='string').slice(-500);}catch{storageAvailable=false;}

// Draw the scenery once, then reuse it each frame.
const scenery=document.createElement('canvas');scenery.width=WORLD.width;scenery.height=WORLD.height;
const g=scenery.getContext('2d');
let seed=17;function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function path(context){context.beginPath();TRACK.points.forEach((p,i)=>i?context.lineTo(p.x,p.y):context.moveTo(p.x,p.y));context.closePath();}
function rounded(context,x,y,w,h,r,fill){context.fillStyle=fill;context.beginPath();context.roundRect(x,y,w,h,r);context.fill();}
function text(context,label,x,y,size=14,color='#e1e9d4'){context.fillStyle=color;context.font=`600 ${size}px system-ui`;context.textAlign='center';context.fillText(label,x,y);}
const buildings=[{x:340,y:330,w:230,h:145,type:'chateau',label:'CHÂTEAU DE VALROSE'},{x:1000,y:300,w:190,h:95,label:'SCIENCE QUARTER'},{x:455,y:610,w:160,h:95,label:'CAMPUS ATELIER'},{x:1005,y:660,w:145,h:65,label:'STUDENT HOUSE'}];
function drawScenery(){
  g.fillStyle='#477054';g.fillRect(0,0,WORLD.width,WORLD.height);
  for(let i=0;i<1900;i++){g.fillStyle=random()>.5?'#5c80572b':'#254a3b25';g.beginPath();g.ellipse(random()*1600,random()*1100,random()*14+2,random()*8+1,0,0,Math.PI*2);g.fill();}
  // Footpaths connect the buildings inside the park.
  g.strokeStyle='#b8ad7b';g.lineWidth=20;g.lineCap='round';g.beginPath();g.moveTo(455,420);g.lineTo(655,420);g.lineTo(655,780);g.moveTo(530,655);g.lineTo(655,655);g.moveTo(655,540);g.lineTo(740,540);g.moveTo(1100,350);g.lineTo(1100,440);g.moveTo(1060,690);g.lineTo(985,690);g.stroke();
  // Pond, shaded gardens and fountain.
  g.fillStyle='#335942';g.beginPath();g.ellipse(425,535,114,49,-.1,0,Math.PI*2);g.fill();
  g.fillStyle='#588e8b';g.beginPath();g.ellipse(425,530,99,39,-.1,0,Math.PI*2);g.fill();
  g.strokeStyle='#83b2a1';g.lineWidth=2;for(let i=0;i<3;i++){g.beginPath();g.ellipse(425,530,35+i*16,9+i*5,-.1,.2,2.7);g.stroke();}
  text(g,'BOTANICAL GARDENS',440,590,12,'#d3dfbe');
  g.fillStyle='#a9ac8c';g.beginPath();g.arc(660,415,36,0,Math.PI*2);g.fill();g.fillStyle='#5b9492';g.beginPath();g.arc(660,415,26,0,Math.PI*2);g.fill();g.fillStyle='#d2d6c1';g.beginPath();g.arc(660,415,7,0,Math.PI*2);g.fill();
  // Road bed, edge strips, tarmac and lane markings.
  path(g);g.strokeStyle='#213e35';g.lineWidth=ROAD_WIDTH+25;g.stroke();
  path(g);g.strokeStyle='#ded1ac';g.lineWidth=ROAD_WIDTH+10;g.stroke();
  path(g);g.strokeStyle='#c76750';g.setLineDash([17,17]);g.stroke();g.setLineDash([]);
  path(g);g.strokeStyle='#4b5555';g.lineWidth=ROAD_WIDTH;g.stroke();
  path(g);g.strokeStyle='#ffffff05';g.lineWidth=ROAD_WIDTH-22;g.stroke();
  path(g);g.strokeStyle='#cec9a76b';g.lineWidth=2;g.setLineDash([16,22]);g.stroke();g.setLineDash([]);
  for(let d=270;d<TRACK.length;d+=360){const p=atDistance(d);g.save();g.translate(p.x,p.y);g.rotate(p.angle);g.strokeStyle='#d6d3bc55';g.lineWidth=4;g.beginPath();g.moveTo(-8,-9);g.lineTo(3,0);g.lineTo(-8,9);g.stroke();g.restore();}
  // Grid slots and start/finish line.
  for(let i=0;i<4;i++){const p=atDistance(-35-Math.floor(i/2)*45,i%2?25:-25);g.save();g.translate(p.x,p.y);g.rotate(p.angle);g.strokeStyle='#dcd9c077';g.lineWidth=2;g.strokeRect(-15,-12,30,24);g.restore();}
  const start=atDistance(0);g.save();g.translate(start.x,start.y);g.rotate(start.angle);for(let i=0;i<2;i++)for(let j=0;j<10;j++){g.fillStyle=(i+j)%2?'#25353a':'#eee5cf';g.fillRect(i*9-9,j*11-55,9,11);}g.restore();
  rounded(g,295,960,270,45,8,'#1c3735');text(g,'VALROSE  /  START • FINISH',430,988,13,'#dce4c5');
  for(const b of buildings){
    rounded(g,b.x+9,b.y+12,b.w,b.h,5,'#223b3466');rounded(g,b.x,b.y,b.w,b.h,4,'#d9c49b');rounded(g,b.x+9,b.y+8,b.w-18,b.h-16,3,'#ba7458');
    g.strokeStyle='#e49a74';g.lineWidth=2;for(let y=b.y+15;y<b.y+b.h-10;y+=9){g.beginPath();g.moveTo(b.x+12,y);g.lineTo(b.x+b.w-12,y);g.stroke();}
    g.strokeStyle='#804e40';g.lineWidth=4;g.beginPath();g.moveTo(b.x+10,b.y+b.h/2);g.lineTo(b.x+b.w-10,b.y+b.h/2);g.stroke();
    if(b.type==='chateau'){for(const dx of [0,b.w-42])for(const dy of [0,b.h-42]){rounded(g,b.x+dx-5,b.y+dy-5,52,52,3,'#d9c49b');rounded(g,b.x+dx,b.y+dy,42,42,3,'#7c7770');g.strokeStyle='#a6a18a';g.lineWidth=2;g.strokeRect(b.x+dx+7,b.y+dy+7,28,28);}rounded(g,b.x+b.w/2-24,b.y+b.h-14,48,30,3,'#eee0b9');}
    text(g,b.label,b.x+b.w/2,b.y-14,12,'#e1e9d4');
  }
  // Seeded planting avoids roads, buildings and formal gardens.
  for(let i=0;i<450;i++){
    const x=random()*1580+10,y=random()*1080+10,r=11+random()*15;
    if(nearest(x,y).distance<85 || buildings.some(b=>x>b.x-35&&x<b.x+b.w+35&&y>b.y-35&&y<b.y+b.h+35) || (x>300&&x<760&&y>310&&y<810))continue;
    g.fillStyle='#203d343c';g.beginPath();g.ellipse(x+7,y+9,r+3,r,0,0,Math.PI*2);g.fill();
    g.fillStyle=['#294e3d','#365b40','#517345','#607d4b'][Math.floor(random()*4)];g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    g.fillStyle='#9cb46e26';g.beginPath();g.arc(x-4,y-5,r*.64,0,Math.PI*2);g.fill();
  }
  text(g,'PARC VALROSE',815,75,20,'#b4c69c');text(g,'NICE • CÔTE D’AZUR',815,100,10,'#a8bd98');
  // Little spectator stands and colorful race banners.
  for(let i=0;i<9;i++){rounded(g,290+i*20,1018,13,9,3,['#e7c166','#dd855f','#8bc2ad'][i%3]);}
  for(const d of [450,1450,2700]){const p=atDistance(d,82);g.save();g.translate(p.x,p.y);g.rotate(p.angle);rounded(g,-45,-8,90,16,2,'#183735');text(g,'VALROSE KART',0,4,9,'#bce9c7');g.restore();}
}
drawScenery();
let view3d = null;
try {
  view3d = create3DView(scenery, $('game'));
  $('camera-button').hidden = false;
  $('camera-button').onclick = () => {
    const mode = view3d.toggle();
    $('camera-button').textContent = mode === 'chase' ? 'Camera: chase' : 'Camera: overhead';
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
function makeCar(name,color,index,isPlayer=false){const progress=-35-Math.floor(index/2)*45,offset=index%2?24:-24,p=atDistance(progress,offset);return {name,color,isPlayer,x:p.x,y:p.y,angle:p.angle,speed:0,progress,lastS:(progress+TRACK.length)%TRACK.length,nextGate:1,finishTime:null,offset,paceFactor:[1,.98,1.025,.955][index]};}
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
function recover(){const safeProgress=Math.min(player.progress,(player.nextGate-1)*TRACK.length/8);const p=atDistance(safeProgress);Object.assign(player,{x:p.x,y:p.y,angle:p.angle,speed:0,progress:safeProgress,lastS:((safeProgress%TRACK.length)+TRACK.length)%TRACK.length});for(let i=0;i<120;i++){elapsed+=1/60;for(const bot of cars.slice(1))updateBot(bot,1/60,elapsed);}$('race-message').textContent='RECOVERED +2s';messageUntil=elapsed+1.5;}
function updateBot(car,dt,time){
  if(car.finishTime!==null)return;
  const here=atDistance(car.progress),ahead=atDistance(car.progress+65);let bend=Math.abs(Math.atan2(Math.sin(ahead.angle-here.angle),Math.cos(ahead.angle-here.angle)));
  car.speed=PACES[settings.pace].speed*car.paceFactor*Math.max(.67,1-bend*.42);
  const old=car.progress;car.progress+=car.speed*dt;
  if(car.progress>=TRACK.length*LAPS){car.finishTime=time-dt+(TRACK.length*LAPS-old)/car.speed;car.progress=TRACK.length*LAPS;}
  const p=atDistance(car.progress,car.offset*.65);car.x=p.x;car.y=p.y;car.angle=p.angle;
}
function step(dt){
  if(state==='countdown'){countdown-=dt;$('race-message').textContent=countdown>.5?String(Math.ceil(countdown-.5)):'GO!';if(countdown<=0){state='racing';messageUntil=.75;}return;}
  if(state!=='racing')return;
  elapsed+=dt;
  const up=keys.has('ArrowUp')||keys.has('KeyW'),down=keys.has('ArrowDown')||keys.has('KeyS'),left=keys.has('ArrowLeft')||keys.has('KeyA'),right=keys.has('ArrowRight')||keys.has('KeyD');
  const before=nearest(player.x,player.y),offroad=before.distance>ROAD_WIDTH/2-7;
  if(up)player.speed+=135*dt;if(down)player.speed-=(player.speed>0?255:85)*dt;
  if(keys.has('Space'))player.speed*=Math.exp(-5*dt);
  player.speed*=Math.exp(-(offroad?1.9:up||down?.22:.85)*dt);
  player.speed=Math.max(-65,Math.min(offroad?105:285,player.speed));
  const steer=(right?1:0)-(left?1:0);
  player.angle+=steer*2.35*Math.min(1,Math.abs(player.speed)/85)*Math.sign(player.speed)*dt;
  const oldX=player.x,oldY=player.y;
  player.x=Math.max(15,Math.min(WORLD.width-15,player.x+Math.cos(player.angle)*player.speed*dt));player.y=Math.max(15,Math.min(WORLD.height-15,player.y+Math.sin(player.angle)*player.speed*dt));
  for(const bot of cars.slice(1)){
    updateBot(bot,dt,elapsed);
    if(bot.finishTime!==null)continue;
    const dx=player.x-bot.x,dy=player.y-bot.y,dist=Math.hypot(dx,dy);
    if(dist<25&&dist>0){player.x+=dx/dist*(25-dist);player.y+=dy/dist*(25-dist);player.speed*=.96;}
  }
  const projection=nearest(player.x,player.y);
  const finished=advanceProgress(player,projection,Math.hypot(player.x-oldX,player.y-oldY)*1.5);
  const lap=Math.max(0,Math.floor(player.progress/TRACK.length));
  if(lap>lastLap&&lap<LAPS){lastLap=lap;$('race-message').textContent=lap===LAPS-1?'FINAL LAP':'LAP 2';messageUntil=elapsed+1.8;}
  if(elapsed>messageUntil){$('race-message').textContent=offroad?'OFF ROAD':Math.cos(player.angle-projection.angle)<-.45&&Math.abs(player.speed)>25?'WRONG WAY':'';$('race-message').style.fontSize=offroad?'clamp(22px,3vw,40px)':'';}else $('race-message').style.fontSize='';
  if(finished){player.finishTime=elapsed;finishRace();}
}
function updateHud(){
  if(!player)return;const order=rankRacers(cars);
  $('position').innerHTML=`${order.indexOf(player)+1}<span>/ 4</span>`;$('lap').innerHTML=`${Math.max(1,Math.min(3,Math.floor(player.progress/TRACK.length)+1))}<span>/ 3</span>`;$('timer').textContent=formatTime(elapsed);$('speed').innerHTML=`${Math.round(Math.abs(player.speed)*.32)}<span> km/h</span>`;
  $('race-order').replaceChildren(...order.map((car,i)=>{const row=document.createElement('div');row.className='order-row'+(car.isPlayer?' you':'');const dot=document.createElement('span');dot.className='driver-dot';dot.style.background=car.color;row.append(`${i+1}`,dot,car.name+(car.isPlayer?' · YOU':''));return row;}));
}
function drawCar(car){
  ctx.save();ctx.translate(car.x,car.y);ctx.rotate(car.angle);ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(3,4,22,14,0,0,Math.PI*2);ctx.fill();
  for(const x of [-12,11])for(const y of [-12,8])rounded(ctx,x-4,y,10,5,2,'#15272b');
  rounded(ctx,-20,-12,7,24,2,'#172a2c');rounded(ctx,-13,-9,30,18,5,car.color);rounded(ctx,13,-12,7,24,2,car.color);
  rounded(ctx,-5,-6,9,12,3,'#23383d');ctx.fillStyle='#f0e9ce';ctx.beginPath();ctx.arc(-2,0,5,0,Math.PI*2);ctx.fill();rounded(ctx,-1,-4,4,8,2,'#273d47');
  ctx.fillStyle='#ffffff77';ctx.fillRect(7,-7,4,14);ctx.restore();
  if(car.isPlayer){ctx.fillStyle='#fff5da';ctx.beginPath();ctx.moveTo(car.x,car.y-27);ctx.lineTo(car.x-5,car.y-35);ctx.lineTo(car.x+5,car.y-35);ctx.fill();}
}
function drawMinimap(){
  if((!view3d&&width>760)||state==='garage')return;
  const w=120,h=85,x=width-w-15,y=166;
  rounded(ctx,x,y,w,h,10,'#10232dcc');ctx.save();ctx.translate(x+5,y+5);ctx.scale((w-10)/WORLD.width,(h-10)/WORLD.height);path(ctx);ctx.lineWidth=30;ctx.strokeStyle='#90b5a1';ctx.stroke();for(const car of cars){ctx.fillStyle=car.color;ctx.beginPath();ctx.arc(car.x,car.y,car.isPlayer?38:27,0,Math.PI*2);ctx.fill();}ctx.restore();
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
  if(width<=760&&state!=='garage'&&player){scale=.8;tx=width/2-player.x*scale;ty=height*.55-player.y*scale;}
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
