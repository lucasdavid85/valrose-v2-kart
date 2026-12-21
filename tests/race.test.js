import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACK, LAPS, ROAD_WIDTH, atDistance, nearest, wrappedDelta, advanceProgress, rankRacers, bestRecords, formatTime} from '../src/race.js';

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
