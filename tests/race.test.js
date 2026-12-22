import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACK, LAPS, ROAD_WIDTH, atDistance, nearest, wrappedDelta, advanceProgress, rankRacers, bestRecords, formatTime, containKart, KART_RADIUS} from '../src/race.js';

test('closed track projections agree with sampled positions across the whole circuit',()=>{
  for(let s=0;s<TRACK.length;s+=17){const p=atDistance(s),n=nearest(p.x,p.y);assert.ok(n.distance<.00001);assert.ok(Math.abs(wrappedDelta(n.s,s))<.00001);}
  assert.deepEqual(atDistance(0),atDistance(TRACK.length));
});
test('finish-line wrap counts forward and backward distances correctly',()=>{
  assert.ok(Math.abs(wrappedDelta(3,TRACK.length-5)-8)<1e-8);
  assert.ok(Math.abs(wrappedDelta(TRACK.length-5,3)+8)<1e-8);
});
test('a race requires all three complete laps; driving backward cannot finish',()=>{
  const car={progress:-35,lastS:TRACK.length-35,nextGate:1};let finish=false;
  for(let s=-34;s<LAPS*TRACK.length+1;s++){const p=atDistance(s);finish=advanceProgress(car,nearest(p.x,p.y),2);if(s<LAPS*TRACK.length)assert.equal(finish,false);}
  assert.equal(finish,true);assert.equal(car.nextGate,25);
  const reverse={progress:0,lastS:0,nextGate:1};for(let s=-1;s>-TRACK.length;s--){const p=atDistance(s);assert.equal(advanceProgress(reverse,nearest(p.x,p.y),2),false);}assert.ok(reverse.progress<0);
});
test('off-road movement and implausible jumps do not award progress',()=>{
  const car={progress:20,lastS:20,nextGate:1};advanceProgress(car,{s:21,distance:ROAD_WIDTH},3);assert.equal(car.progress,20);
  advanceProgress(car,{s:500,distance:0},3);assert.equal(car.progress,20);
});
test('ranking respects finish time before progress and never mutates the field',()=>{
  const cars=[{name:'a',finishTime:null,progress:900},{name:'b',finishTime:80,progress:1000},{name:'c',finishTime:75,progress:1000},{name:'d',finishTime:null,progress:950}];
  assert.deepEqual(rankRacers(cars).map(c=>c.name),['c','b','d','a']);assert.equal(cars[0].name,'a');
});
test('leaderboard keeps the fastest result per driver and difficulty',()=>{
  const results=[{name:'A',pace:'club',time:90},{name:'A',pace:'club',time:85},{name:'A',pace:'pro',time:95},{name:'B',pace:'club',time:100}];
  assert.deepEqual(bestRecords(results).map(r=>r.time),[85,95,100]);
});
test('race times format minutes and milliseconds without rounding to 60 seconds',()=>{
  assert.equal(formatTime(59.9999),'0:59.999');assert.equal(formatTime(60),'1:00.000');assert.equal(formatTime(125.123),'2:05.123');assert.equal(formatTime(Infinity),'—');
});

test('race reverses the source route while keeping the same start line', async () => {
  const { CAMPUS }=await import('../src/campus.js');
  const first=atDistance(0), target=CAMPUS.route.points.at(-1);
  assert.equal(first.x,CAMPUS.route.points[0][0]);
  assert.equal(first.y,CAMPUS.route.points[0][1]);
  assert.ok(Math.abs(first.angle-Math.atan2(target[1]-first.y,target[0]-first.x))<1e-8);
});

test('manual driving completes three reverse laps at 30 and 60 fps with barriers', async () => {
  const { driveKart }=await import('../src/race.js');
  const { CAMPUS, nearBuilding, insidePolygon }=await import('../src/campus.js');
  for(const hz of [30,60]) {
    const car={...atDistance(-18,-5),speed:0,progress:-18,lastS:TRACK.length-18,nextGate:1};
    let finished=false;
    for(let i=0;i<600*hz;i++) {
      // A test driver supplies actual steering inputs; the game does not steer itself.
      const projection=nearest(car.x,car.y);
      const aim=atDistance(projection.s+Math.max(8,car.speed*.18));
      const error=Math.atan2(Math.sin(Math.atan2(aim.y-car.y,aim.x-car.x)-car.angle),Math.cos(Math.atan2(aim.y-car.y,aim.x-car.x)-car.angle));
      driveKart(car,{up:true,left:error<-.035,right:error>.035},1/hz);
      car.x+=Math.cos(car.angle)*car.speed/hz;car.y+=Math.sin(car.angle)*car.speed/hz;
      containKart(car);
      const p=nearest(car.x,car.y);
      assert.ok(p.distance<=p.width/2-KART_RADIUS+.01);
      assert.equal(nearBuilding(car.x,car.y,7),false);
      assert.ok(insidePolygon(car.x,car.y,CAMPUS.boundary));
      finished=advanceProgress(car,p,Math.abs(car.speed)/hz*1.5);
      if(finished)break;
    }
    assert.ok(finished);assert.equal(car.nextGate,25);
  }
});

test('manual steering turns both ways and braking can stop and reverse', async () => {
  const {driveKart}=await import('../src/race.js');
  const start=atDistance(100);
  const left={...start,speed:40},right={...start,speed:40};
  driveKart(left,{left:true},1/60);driveKart(right,{right:true},1/60);
  assert.ok(left.angle<start.angle);assert.ok(right.angle>start.angle);
  for(let i=0;i<120;i++)driveKart(right,{down:true},1/60);
  assert.ok(right.speed<0);
});


test('barrier contact contains the kart without bounce, speed loss or building collisions', async () => {
  const {nearBuilding,insidePolygon,CAMPUS}=await import('../src/campus.js');
  for(let distance=0;distance<TRACK.length;distance+=13) for(const side of [-1,1]){
    const center=atDistance(distance);
    const car={...atDistance(distance,side*(center.width/2+3)),speed:65,turnRate:2};
    containKart(car);
    const p=nearest(car.x,car.y);
    assert.ok(p.distance<=p.width/2-KART_RADIUS+.01,`outside barrier at ${distance}`);
    assert.equal(car.speed,65);
    assert.equal(nearBuilding(car.x,car.y,7),false);
    assert.ok(insidePolygon(car.x,car.y,CAMPUS.boundary));
  }
  const car={...atDistance(100),speed:-20,turnRate:0};
  const before={...car};
  assert.equal(containKart(car),false);
  assert.deepEqual(car,before);
});

test('road is substantially wider with gradual tapers through constrained areas', () => {
  let wide=0,total=0;
  for(const s of TRACK.segments){
    assert.ok(s.a.width>=22 && s.a.width<=44);
    assert.ok(Math.abs(s.a.width-s.b.width)<=s.len*.3+1e-6);
    if(s.a.width>=40) wide+=s.len;
    total+=s.len;
  }
  assert.ok(wide/total>.6);
});


test('accelerating away from the centerline does not steer the kart back to the middle', async () => {
  const {driveKart}=await import('../src/race.js');
  for(const offset of [-9,9]){
    const car={...atDistance(30,offset),speed:40,turnRate:0};
    const heading=car.angle;
    for(let i=0;i<60;i++){
      driveKart(car,{up:true},1/60);
      car.x+=Math.cos(car.angle)*car.speed/60;car.y+=Math.sin(car.angle)*car.speed/60;
      assert.equal(car.angle,heading);
    }
    assert.ok(nearest(car.x,car.y).distance>8);
  }
});
