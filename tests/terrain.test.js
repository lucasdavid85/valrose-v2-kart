import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.min.js';
import { ELEVATION, elevationMeters, terrainHeight, buildingGround } from '../src/terrain.js';
import { createCampusScene, createKart, placeKart } from '../src/view3d.js';
import { CAMPUS } from '../src/campus.js';
import { TRACK, atDistance } from '../src/race.js';

test('terrain preserves all sourced grid elevations and safely clamps its edges',()=>{
  assert.equal(ELEVATION.heights.length,ELEVATION.cols*ELEVATION.rows);
  assert.equal(ELEVATION.source.resource,'ign_rge_alti_wld');
  for(let row=0;row<ELEVATION.rows;row++)for(let col=0;col<ELEVATION.cols;col++){
    const expected=ELEVATION.heights[row*ELEVATION.cols+col];
    assert.ok(Number.isFinite(expected)&&expected>0&&expected<200);
    assert.ok(Math.abs(elevationMeters(col*ELEVATION.width/(ELEVATION.cols-1),row*ELEVATION.height/(ELEVATION.rows-1))-expected)<1e-8);
  }
  assert.equal(elevationMeters(-100,-100),ELEVATION.heights[0]);
  assert.equal(elevationMeters(ELEVATION.width+100,ELEVATION.height+100),ELEVATION.heights.at(-1));
});

test('rendered terrain and elevation queries agree between grid samples',()=>{
  const {scene}=createCampusScene({width:2032,height:2723});scene.updateMatrixWorld(true);
  const ground=scene.getObjectByName('terrain');
  const ray=new THREE.Raycaster();
  for(let i=1;i<=200;i++){
    const x=(i*127.31)%ELEVATION.width,y=(i*193.77)%ELEVATION.height;
    ray.set(new THREE.Vector3(x,1000,y),new THREE.Vector3(0,-1,0));
    const hit=ray.intersectObject(ground)[0];
    assert.ok(hit);
    assert.ok(Math.abs(hit.point.y-terrainHeight(x,y))<.001);
  }
  for(const b of CAMPUS.buildings){
    const mesh=scene.children.find(o=>o.userData.osmId===b.osmId);
    const {base,bottom}=buildingGround(b);
    assert.equal(mesh.position.y,base);
    for(const [x,y] of b.points){assert.ok(base>=terrainHeight(x,y));assert.ok(bottom<terrainHeight(x,y));}
  }
});

test('karts climb real terrain while preserving the horizontal steering direction',()=>{
  const kart=createKart('#ff704d');let min=Infinity,max=-Infinity;
  for(let d=0;d<TRACK.length;d+=17){
    const car=atDistance(d);placeKart(kart,car);kart.updateMatrixWorld(true);
    const nose=new THREE.Vector3(1,0,0).applyQuaternion(kart.quaternion);
    assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(nose.z,nose.x)-car.angle),Math.cos(Math.atan2(nose.z,nose.x)-car.angle)))<1e-8);
    assert.ok(Math.abs(kart.position.y-terrainHeight(car.x,car.y)-.6)<1e-8);
    min=Math.min(min,kart.position.y);max=Math.max(max,kart.position.y);
  }
  assert.ok(max-min>100,'circuit has meaningful elevation changes');
});
