/** Race centerline follows the recorded OSM path segments without spline shortcuts. */
import { CAMPUS } from './campus.js';
export const WORLD = CAMPUS.world;
export const ROAD_WIDTH = 22;
export const LAPS = 3;
export const PACES = { rookie: { label: 'Campus cruise', speed: 72 }, club: { label: 'Club race', speed: 92 }, pro: { label: 'Grand Prix', speed: 116 } };
const mod = (a,b) => ((a%b)+b)%b;
export function makeTrack(){
  const anchors = CAMPUS.route.points, points = [];
  // Densify straight mapped segments; interpolating splines would cut across lawns/buildings.
  for (let i=0;i<anchors.length;i++) {
    const a=anchors[i],b=anchors[(i+1)%anchors.length];
    const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8));
    for(let j=0;j<count;j++) points.push({x:a[0]+(b[0]-a[0])*j/count,y:a[1]+(b[1]-a[1])*j/count});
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
  return {x:s.a.x+s.dx*t-Math.sin(angle)*offset,y:s.a.y+s.dy*t+Math.cos(angle)*offset,angle};
}
export function nearest(x,y){
  let best={distance:Infinity,s:0,x:0,y:0,angle:0};
  for(const seg of TRACK.segments){
    const t=Math.max(0,Math.min(1,((x-seg.a.x)*seg.dx+(y-seg.a.y)*seg.dy)/(seg.len**2)));
    const px=seg.a.x+t*seg.dx,py=seg.a.y+t*seg.dy,d=Math.hypot(x-px,y-py);
    if(d<best.distance)best={distance:d,s:seg.start+t*seg.len,x:px,y:py,angle:Math.atan2(seg.dy,seg.dx)};
  }
  return best;
}
export function wrappedDelta(current,previous){let delta=current-previous; if(delta>TRACK.length/2)delta-=TRACK.length; if(delta<-TRACK.length/2)delta+=TRACK.length; return delta;}
/** Only nearby, on-road movement earns progress; each ordered gate must be passed. */
export function advanceProgress(car,projection,maxMovement){
  const delta=wrappedDelta(projection.s,car.lastS);car.lastS=projection.s;
  if(projection.distance>ROAD_WIDTH*.65 || Math.abs(delta)>maxMovement+8)return false;
  car.progress+=delta;
  while(car.progress >= car.nextGate*TRACK.length/8)car.nextGate++;
  return car.progress>=LAPS*TRACK.length && car.nextGate>LAPS*8;
}
export function formatTime(seconds){if(!Number.isFinite(seconds))return '—';const ms=Math.max(0,Math.floor(seconds*1000));return `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;}
export function rankRacers(cars){return [...cars].sort((a,b)=>{if(a.finishTime!==null && b.finishTime!==null)return a.finishTime-b.finishTime;if(a.finishTime!==null)return -1;if(b.finishTime!==null)return 1;return b.progress-a.progress;});}
export function bestRecords(records){const best=new Map();for(const r of records){const key=JSON.stringify([r.name,r.pace]);if(!best.has(key)||r.time<best.get(key).time)best.set(key,r);}return [...best.values()].sort((a,b)=>a.time-b.time);}
