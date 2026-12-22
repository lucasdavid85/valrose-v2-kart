import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.min.js';
import { createCampusScene, createKart, chasePose } from '../src/view3d.js';
import { terrainHeight } from '../src/terrain.js';
import { TRACK, atDistance } from '../src/race.js';

test('chase camera stays behind the kart and looks forward throughout the circuit', () => {
  for (const aspect of [.5, 1, 1.8]) for (let distance = 0; distance < TRACK.length; distance += 50) {
    const car = atDistance(distance), pose = chasePose(car, aspect);
    const forward = new THREE.Vector3(Math.cos(car.angle), 0, Math.sin(car.angle));
    const position = new THREE.Vector3(car.x, 0, car.y);
    assert.ok(pose.position.clone().sub(position).dot(forward) < -60);
    assert.ok(pose.target.clone().sub(position).dot(forward) > 50);
    const camera = new THREE.PerspectiveCamera(62, aspect, 1, 7000);
    camera.position.copy(pose.position); camera.lookAt(pose.target); camera.updateMatrixWorld();
    const projectedKart = new THREE.Vector3(car.x, terrainHeight(car.x,car.y)+6, car.y).project(camera);
    assert.ok(Math.abs(projectedKart.x) < .01);
    assert.ok(projectedKart.y > -1 && projectedKart.y < 1, 'kart stays inside the viewport');
    assert.ok(projectedKart.z > -1 && projectedKart.z < 1);
  }
});

test('campus scene has valid geometry and instanced trees', () => {
  const { scene, texture } = createCampusScene({ width: 1600, height: 1100 });
  assert.equal(texture.colorSpace, THREE.SRGBColorSpace);
  let instanced = 0;
  scene.traverse(object => {
    if (object.isInstancedMesh) { instanced++; assert.ok(object.count > 30); }
    if (!object.geometry) return;
    for (const number of object.geometry.attributes.position.array) assert.ok(Number.isFinite(number));
    assert.ok(object.scale.toArray().every(n => Number.isFinite(n) && n > 0));
  });
  assert.equal(instanced, 3);
  assert.ok(scene.getObjectByName('track-barriers').count>100);
});

test('3D kart front follows the physics heading and its body clears the road', () => {
  const kart = createKart('#ff704d');
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    kart.rotation.y = -angle; kart.updateMatrixWorld(true);
    const nose = kart.localToWorld(new THREE.Vector3(19, 5, 0));
    assert.ok(Math.abs(nose.x - 5.7 * Math.cos(angle)) < 1e-8);
    assert.ok(Math.abs(nose.z - 5.7 * Math.sin(angle)) < 1e-8);
  }
  assert.ok(new THREE.Box3().setFromObject(kart).min.y >= -.001);
});
