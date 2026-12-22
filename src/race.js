/** Race centerline follows mapped paths with small, clearance-checked corner fillets. */
import { CAMPUS, insidePolygon, nearBuilding, segmentDistance } from './campus.js';
export const WORLD = CAMPUS.world;
export const ROAD_WIDTH = 44;
export const KART_RADIUS = 6;
export const LAPS = 3;
export const PACES = { rookie: { label: 'Campus cruise', speed: 72 }, club: { label: 'Club race', speed: 92 }, pro: { label: 'Grand Prix', speed: 116 } };
const mod = (a,b) => ((a%b)+b)%b;
export function makeTrack(){
  // Keep the start line fixed and traverse the mapped loop in the opposite direction.
  const anchors = [CAMPUS.route.points[0], ...CAMPUS.route.points.slice(1).reverse()], points = [];
  // Round only the immediate corner, never spline across distant landmarks.
  // Preserve the entrance start line and keep the entire road clear of buildings.
  const rounded = anchors.flatMap((b,i) => {
    if(i===0) return [b];
    const a=anchors[(i+anchors.length-1)%anchors.length], c=anchors[(i+1)%anchors.length];
    const incoming=Math.hypot(b[0]-a[0],b[1]-a[1]), outgoing=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const trim=Math.min(12,incoming*.3,outgoing*.3);
    const entry=b.map((v,k)=>v+(a[k]-v)*trim/incoming);
    const exit=b.map((v,k)=>v+(c[k]-v)*trim/outgoing);
    const curve=Array.from({length:13},(_,j)=>{
      const t=j/12;
      return b.map((v,k)=>(1-t)**2*entry[k]+2*(1-t)*t*v+t*t*exit[k]);
    });
    const safe=curve.every(([x,y])=>
      Math.min(segmentDistance(x,y,a,b),segmentDistance(x,y,b,c))<=3 &&
      insidePolygon(x,y,CAMPUS.boundary) && !nearBuilding(x,y,12) &&
      CAMPUS.boundary.every((p,j)=>segmentDistance(x,y,p,CAMPUS.boundary[(j+1)%CAMPUS.boundary.length])>12));
    return safe ? curve : [b];
  });
  for (let i=0;i<rounded.length;i++) {
    const a=rounded[i],b=rounded[(i+1)%rounded.length];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<1e-8) continue;
    const count=Math.max(1,Math.ceil(length/4));
    for(let j=0;j<count;j++) points.push({x:a[0]+(b[0]-a[0])*j/count,y:a[1]+(b[1]-a[1])*j/count});
  }
  // Reserve space for the barrier without moving mapped buildings or the park edge.
  for(const p of points){
    let clearance=ROAD_WIDTH/2+2;
    for(const polygon of [CAMPUS.boundary,...CAMPUS.buildings.map(b=>b.points)])
      for(let i=0;i<polygon.length;i++) clearance=Math.min(clearance,segmentDistance(p.x,p.y,polygon[i],polygon[(i+1)%polygon.length]));
    p.width=Math.min(ROAD_WIDTH,Math.max(22,(clearance-2)*2));
  }
  // Limit width changes to gentle tapers, including across the start line.
  for(let pass=0;pass<2;pass++) for(const direction of [1,-1])
    for(let n=0;n<points.length;n++){
      const i=direction===1?n:points.length-1-n,p=points[i],q=points[mod(i-direction,points.length)];
      p.width=Math.min(p.width,q.width+Math.hypot(p.x-q.x,p.y-q.y)*.3);
    }
  let length=0;
  const segments=points.map((a,i)=>{const b=points[(i+1)%points.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);const s={a,b,dx,dy,len,start:length};length+=len;return s;});
  return {points,segments,length};
}
export const TRACK=makeTrack();
export function atDistance(distance,offset=0){
  const d=mod(distance,TRACK.length);
  const s=TRACK.segments.find(s=>s.start+s.len>=d)??TRACK.segments.at(-1);
  const t=(d-s.start)/s.len,angle=Math.atan2(s.dy,s.dx);
  return {x:s.a.x+s.dx*t-Math.sin(angle)*offset,y:s.a.y+s.dy*t+Math.cos(angle)*offset,angle,width:s.a.width+(s.b.width-s.a.width)*t};
}
export function nearest(x,y){
  let best={distance:Infinity,s:0,x:0,y:0,angle:0};
  for(const seg of TRACK.segments){
    const t=Math.max(0,Math.min(1,((x-seg.a.x)*seg.dx+(y-seg.a.y)*seg.dy)/(seg.len**2)));
    const px=seg.a.x+t*seg.dx,py=seg.a.y+t*seg.dy,d=Math.hypot(x-px,y-py);
    if(d<best.distance)best={distance:d,s:seg.start+t*seg.len,x:px,y:py,angle:Math.atan2(seg.dy,seg.dx),width:seg.a.width+(seg.b.width-seg.a.width)*t};
  }
  return best;
}
export function wrappedDelta(current,previous){let delta=current-previous; if(delta>TRACK.length/2)delta-=TRACK.length; if(delta<-TRACK.length/2)delta+=TRACK.length; return delta;}
/** Only nearby, on-road movement earns progress; each ordered gate must be passed. */
export function advanceProgress(car,projection,maxMovement){
  const delta=wrappedDelta(projection.s,car.lastS);car.lastS=projection.s;
  if(projection.distance>(projection.width??ROAD_WIDTH)/2 || Math.abs(delta)>maxMovement+8)return false;
  car.progress+=delta;
  while(car.progress >= car.nextGate*TRACK.length/8)car.nextGate++;
  return car.progress>=LAPS*TRACK.length && car.nextGate>LAPS*8;
}
export function formatTime(seconds){if(!Number.isFinite(seconds))return '—';const ms=Math.max(0,Math.floor(seconds*1000));return `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;}
export function rankRacers(cars){return [...cars].sort((a,b)=>{if(a.finishTime!==null && b.finishTime!==null)return a.finishTime-b.finishTime;if(a.finishTime!==null)return -1;if(b.finishTime!==null)return 1;return b.progress-a.progress;});}
export function bestRecords(records){const best=new Map();for(const r of records){const key=JSON.stringify([r.name,r.pace]);if(!best.has(key)||r.time<best.get(key).time)best.set(key,r);}return [...best.values()].sort((a,b)=>a.time-b.time);}


const angleDelta = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function cornerSpeed(distance) {
  const heading=atDistance(distance-12).angle;
  let bend=0;
  for(let d=-8;d<=64;d+=4) bend=Math.max(bend,Math.abs(angleDelta(atDistance(distance+d).angle,heading)));
  return Math.max(18,125/(1+bend*4));
}
/** Gentle line assistance and automatic corner braking; steering always overrides assistance. */
export function driveKart(car, input, dt) {
  const projection = nearest(car.x,car.y);
  const offroad = projection.distance > projection.width/2-2.5;
  const cornerLimit = cornerSpeed(projection.s);
  if(input.up) car.speed+=75*dt;
  if(input.down) car.speed-=(car.speed>0?160:60)*dt;
  if(input.brake) car.speed*=Math.exp(-5*dt);
  car.speed*=Math.exp(-(offroad?1.5:input.up||input.down?.22:.85)*dt);
  const limit=offroad?50:cornerLimit;
  if(car.speed>limit) car.speed=Math.max(limit,car.speed-180*dt);
  car.speed=Math.max(-30,Math.min(125,car.speed));
  const steer=(input.right?1:0)-(input.left?1:0);
  const desired=steer*2.6*Math.min(1,Math.abs(car.speed)/30)*Math.sign(car.speed);
  car.turnRate=(car.turnRate||0)+(desired-(car.turnRate||0))*(1-Math.exp(-12*dt));
  car.angle+=car.turnRate*dt;
  if(!steer && car.speed>4 && projection.distance<ROAD_WIDTH && Math.abs(angleDelta(car.angle,projection.angle))<Math.PI*.65) {
    const target=atDistance(projection.s+Math.max(5,car.speed*.1));
    const correction=angleDelta(Math.atan2(target.y-car.y,target.x-car.x),car.angle);
    car.angle+=Math.max(-4*dt,Math.min(4*dt,correction*(1-Math.exp(-12*dt))));
  }
  return {offroad};
}

/** Keep contact gentle: slide along the road edge, without bouncing or reversing. */
export function containKart(car) {
  const p=nearest(car.x,car.y), limit=p.width/2-KART_RADIUS;
  if(p.distance<=limit) return false;
  const nx=(car.x-p.x)/p.distance,ny=(car.y-p.y)/p.distance;
  car.x=p.x+nx*limit;car.y=p.y+ny*limit;
  const forward=Math.cos(car.angle-p.angle)>=0;
  car.angle=p.angle+(forward?0:Math.PI);
  car.turnRate=0;
  return true;
}

// Omit internal edges where nearby sections of the racing surface overlap.
// This prevents a rail cutting across the driving corridor at tight garden bends.
export const BARRIERS = [];
for(let d=0;d<TRACK.length;d+=4) for(const side of [-1,1]){
  const end=Math.min(d+4,TRACK.length);
  const a=atDistance(d,side*atDistance(d).width/2);
  const b=atDistance(end,side*atDistance(end).width/2);
  const visible=[0,.5,1].every(t=>{
    const p=nearest(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
    return p.distance>=p.width/2-1;
  });
  if(visible && Math.hypot(b.x-a.x,b.y-a.y)>.05) BARRIERS.push({a,b});
}
