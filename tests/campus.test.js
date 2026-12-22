import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS, insidePolygon, nearBuilding, segmentDistance } from '../src/campus.js';
import { TRACK, ROAD_WIDTH, atDistance, nearest, BARRIERS } from '../src/race.js';
import { createCampusScene } from '../src/view3d.js';

test('race samples stay on sourced campus paths, inside the boundary and clear of buildings', () => {
  assert.ok(TRACK.length/CAMPUS.source.unitsPerMeter<CAMPUS.route.lengthMeters);
  assert.ok(TRACK.length/CAMPUS.source.unitsPerMeter>CAMPUS.route.lengthMeters*.97);
  for(let distance=0;distance<TRACK.length;distance+=5){
    const p=atDistance(distance);
    assert.ok(insidePolygon(p.x,p.y,CAMPUS.boundary), `outside campus at ${distance}`);
    assert.equal(nearBuilding(p.x,p.y,p.width/2),false,`road overlaps building at ${distance}`);
    const onPath=CAMPUS.paths.some(path=>path.kind!=='steps' && path.points.some((b,i)=>i>0 && segmentDistance(p.x,p.y,path.points[i-1],b)<=3.01));
    assert.ok(onPath,`not on a mapped path at ${distance}`);
  }
});

test('each route edge retains its source way ID and the path coordinates', () => {
  const route=CAMPUS.route;
  assert.equal(route.points.length,route.nodeIds.length);
  assert.equal(route.points.length,route.wayIds.length);
  for(let i=0;i<route.points.length;i++){
    const a=route.points[i],b=route.points[(i+1)%route.points.length];
    const source=CAMPUS.paths.filter(p=>p.osmId===route.wayIds[i] && p.kind!=='steps');
    assert.ok(source.some(p=>p.points.some((end,j)=>j>0 &&
      segmentDistance(a[0],a[1],p.points[j-1],end)<.01 && segmentDistance(b[0],b[1],p.points[j-1],end)<.01)));
  }
});

test('the closed race centerline does not cross itself', () => {
  const points=CAMPUS.route.points;
  const orientation=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for(let i=0;i<points.length;i++)for(let j=i+2;j<points.length;j++){
    if(i===0&&j===points.length-1)continue;
    const a=points[i],b=points[(i+1)%points.length],c=points[j],d=points[(j+1)%points.length];
    assert.ok(!(orientation(a,b,c)*orientation(a,b,d)<0&&orientation(c,d,a)*orientation(c,d,b)<0));
  }
});

test('all 3D buildings use the mapped footprints and heights', () => {
  const {scene}=createCampusScene({width:CAMPUS.world.width,height:CAMPUS.world.height});
  for(const building of CAMPUS.buildings){
    const mesh=scene.children.find(o=>o.userData.osmId===building.osmId);
    assert.ok(mesh,building.label);
    mesh.geometry.computeBoundingBox();const bounds=mesh.geometry.boundingBox;
    assert.ok(Math.abs(bounds.min.x-building.x)<.001);
    assert.ok(Math.abs(bounds.max.z-building.y-building.d)<.001);
    assert.ok(Math.abs(bounds.max.y-building.height)<.001);
  }
});

test('staggered starting grid fits the road and stays clear of buildings', () => {
  for(let i=0;i<4;i++){
    const p=atDistance(-18-Math.floor(i/2)*22,i%2?5:-5);
    assert.ok(insidePolygon(p.x,p.y,CAMPUS.boundary));
    assert.equal(nearBuilding(p.x,p.y,7),false);
  }
});

test('decorative tree canopies remain inside campus and clear of mapped paths and buildings', async () => {
  const { PARK_TREES, nearCampusPath } = await import('../src/campus.js');
  assert.ok(PARK_TREES.length > 30);
  for (const tree of PARK_TREES) {
    assert.ok(insidePolygon(tree.x, tree.y, CAMPUS.boundary));
    assert.equal(nearBuilding(tree.x, tree.y, tree.radius), false);
    assert.equal(nearCampusPath(tree.x, tree.y, tree.radius), false);
    for (let i=0;i<CAMPUS.boundary.length;i++) {
      assert.ok(segmentDistance(tree.x,tree.y,CAMPUS.boundary[i],CAMPUS.boundary[(i+1)%CAMPUS.boundary.length]) >= tree.radius);
    }
  }
});


test('barriers leave the racing corridor open and widened road stays clear of trees', async () => {
  const {PARK_TREES}=await import('../src/campus.js');
  assert.ok(BARRIERS.length>100);
  for(const {a,b} of BARRIERS){
    const p=nearest((a.x+b.x)/2,(a.y+b.y)/2);
    assert.ok(p.distance>=p.width/2-1.001);
  }
  for(const tree of PARK_TREES){
    const p=nearest(tree.x,tree.y);
    assert.ok(p.distance>p.width/2+tree.radius);
  }
});
