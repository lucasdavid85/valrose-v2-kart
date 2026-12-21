import * as THREE from './vendor/three.module.min.js';
import { WORLD, atDistance, nearest } from './race.js';

// Physics x/y become scene x/z; height is reserved for the models and camera.
const materials = new Map();
function material(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color }));
  return materials.get(color);
}
const cube = new THREE.BoxGeometry(1, 1, 1);
function box(parent, x, y, z, w, h, d, color) {
  const mesh = new THREE.Mesh(cube, material(color));
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d); parent.add(mesh);
  return mesh;
}
const crown = new THREE.IcosahedronGeometry(1, 0);
const trunk = new THREE.CylinderGeometry(3, 5, 25, 5);
const tire = new THREE.CylinderGeometry(6, 6, 5, 10);
const helmet = new THREE.SphereGeometry(5.5, 10, 8);

export function createKart(color) {
  const kart = new THREE.Group();
  box(kart, 0, 7, 0, 31, 5, 19, color);
  box(kart, 11, 10, 0, 12, 5, 15, color);
  box(kart, 19, 5, 0, 5, 5, 28, color);
  box(kart, -18, 12, 0, 6, 3, 29, color);
  box(kart, -7, 12, 0, 10, 9, 12, '#20313a');
  const wheels = [];
  for (const x of [-11, 11]) for (const z of [-12, 12]) {
    const wheel = new THREE.Mesh(tire, material('#172126'));
    wheel.rotation.x = Math.PI / 2; wheel.position.set(x, 6, z); kart.add(wheel); wheels.push(wheel);
    box(kart, x, 6, z * 1.22, 3, 3, 1, '#aabac2');
  }
  box(kart, -2, 14, 0, 8, 8, 10, '#eef0df');
  const head = new THREE.Mesh(helmet, material(color)); head.position.set(-2, 21, 0); kart.add(head);
  box(kart, 2.4, 21, 0, 2, 3, 8, '#172b3b');
  box(kart, 4, 13, 0, 2, 2, 12, '#27343b');
  // Soft contact shadow, inexpensive on phones and independent of shadow-map support.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#152b24', transparent: true, opacity: .3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(25, 17, 1); shadow.position.y = .8; kart.add(shadow);
  kart.userData.wheels = wheels;
  return kart;
}

export function createCampusScene(scenery) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a8d7e5');
  scene.fog = new THREE.Fog('#a8d7e5', 1300, 3300);
  scene.add(new THREE.HemisphereLight('#fff8e4', '#53794d', 2.2));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.1); sun.position.set(-400, 900, 200); scene.add(sun);
  const texture = new THREE.CanvasTexture(scenery); texture.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.width, WORLD.height), new THREE.MeshLambertMaterial({ map: texture }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(WORLD.width / 2, 0, WORLD.height / 2); scene.add(ground);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), material('#71965c'));
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(800, -1, 550); scene.add(lawn);
  const buildings = [
    { x: 340, z: 330, w: 230, d: 145, h: 78, castle: true },
    { x: 1000, z: 300, w: 190, d: 95, h: 58 },
    { x: 455, z: 610, w: 160, d: 95, h: 44 },
    { x: 1005, z: 660, w: 145, d: 65, h: 34 }
  ];
  for (const b of buildings) {
    box(scene, b.x + b.w / 2, b.h / 2, b.z + b.d / 2, b.w, b.h, b.d, '#ead4ae');
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), material(b.castle ? '#6d7f88' : '#c4795d'));
    roof.scale.set(b.w * .75, 30, b.d * .75); roof.rotation.y = Math.PI / 4;
    roof.position.set(b.x + b.w / 2, b.h + 15, b.z + b.d / 2); scene.add(roof);
    for (let x = b.x + 18; x < b.x + b.w - 8; x += 24) for (let y = 18; y < b.h - 5; y += 24) {
      box(scene, x, y, b.z - .6, 9, 14, 1, '#476571');
      box(scene, x, y, b.z + b.d + .6, 9, 14, 1, '#476571');
    }
    if (b.castle) for (const x of [b.x + 16, b.x + b.w - 16]) for (const z of [b.z + 16, b.z + b.d - 16]) {
      box(scene, x, 50, z, 38, 100, 38, '#ebd9b8');
      const cap = new THREE.Mesh(new THREE.ConeGeometry(29, 35, 4), material('#526775'));
      cap.position.set(x, 117, z); cap.rotation.y = Math.PI / 4; scene.add(cap);
    }
  }
  let seed = 42;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const trees = [];
  for (let i = 0; i < 260; i++) {
    const x = random() * 1580 + 10, z = random() * 1080 + 10, size = 14 + random() * 15;
    if (nearest(x, z).distance < 92 || buildings.some(b => x > b.x - 35 && x < b.x + b.w + 35 && z > b.z - 35 && z < b.z + b.d + 35) || (x > 300 && x < 760 && z > 310 && z < 810)) continue;
    trees.push({ x, z, size });
  }
  // Instancing keeps the botanical park down to two draw calls.
  const trunks = new THREE.InstancedMesh(trunk, material('#876b50'), trees.length);
  const crowns = new THREE.InstancedMesh(crown, material('#50814b'), trees.length);
  const transform = new THREE.Object3D();
  trees.forEach((t, i) => {
    transform.position.set(t.x, 12, t.z); transform.scale.set(1, 1, 1); transform.updateMatrix(); trunks.setMatrixAt(i, transform.matrix);
    transform.position.y = 25 + t.size * .6; transform.scale.set(t.size, t.size * 1.25, t.size); transform.updateMatrix(); crowns.setMatrixAt(i, transform.matrix);
    crowns.setColorAt(i, new THREE.Color().setHSL(.25 + random() * .08, .3, .3 + random() * .15));
  });
  scene.add(trunks, crowns);
  // Mountains beyond the circuit evoke the hills above Nice.
  for (let i = 0; i < 12; i++) {
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(260 + random() * 180, 240 + random() * 240, 5), material('#88a79d'));
    mountain.position.set(-1000 + i * 320, 80, -650 - random() * 250); scene.add(mountain);
  }
  const start = atDistance(0), gantry = new THREE.Group();
  gantry.position.set(start.x, 0, start.y); gantry.rotation.y = -start.angle;
  for (const z of [-70, 70]) box(gantry, 0, 38, z, 7, 76, 7, '#ecdfc3');
  box(gantry, 0, 78, 0, 8, 18, 147, '#173b3e');
  for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) box(gantry, 4.1, 73 + j * 9, -63 + i * 9, .4, 9, 9, (i + j) % 2 ? '#f5ead1' : '#243c42');
  scene.add(gantry);
  return { scene, texture };
}

export function chasePose(car, aspect) {
  const back = aspect < 1 ? 145 : 115;
  return {
    position: new THREE.Vector3(car.x - Math.cos(car.angle) * back, aspect < 1 ? 94 : 72, car.y - Math.sin(car.angle) * back),
    target: new THREE.Vector3(car.x + Math.cos(car.angle) * 90, 8, car.y + Math.sin(car.angle) * 90)
  };
}

export function create3DView(scenery, host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.domElement.id = 'scene3d'; renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const { scene, texture } = createCampusScene(scenery);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const camera = new THREE.PerspectiveCamera(62, 1, 1, 7000);
  const target = new THREE.Vector3();
  let previousMode = '', models = [], colors = [], mode = 'chase';
  host.prepend(renderer.domElement);
  host.classList.add('has-3d');
  return {
    resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix(); },
    toggle() { mode = mode === 'chase' ? 'overview' : 'chase'; return mode; },
    render(cars, player, state, dt) {
      if (cars.length !== models.length || cars.some((c, i) => c.color !== colors[i])) {
        for (const model of models) { scene.remove(model); model.traverse(o => { if (o.isMesh && o.material.transparent) { o.geometry.dispose(); o.material.dispose(); } }); }
        models = cars.map(car => createKart(car.color)); colors = cars.map(car => car.color); scene.add(...models);
      }
      models.forEach((model, i) => { const car = cars[i]; model.position.set(car.x, 0, car.y); model.rotation.y = -car.angle; });
      const currentMode = state === 'garage' ? 'garage' : mode;
      let pose;
      if (currentMode === 'chase' && player) pose = chasePose(player, camera.aspect);
      else if (currentMode === 'garage') pose = { position: new THREE.Vector3(1700, 1000, 1800), target: new THREE.Vector3(800, 0, 520) };
      else pose = { position: new THREE.Vector3(800, camera.aspect < 1 ? 2250 : 1550, 1300), target: new THREE.Vector3(800, 0, 550) };
      const blend = previousMode !== currentMode ? 1 : 1 - Math.exp(-9 * dt);
      camera.position.lerp(pose.position, blend); target.lerp(pose.target, blend); camera.lookAt(target); previousMode = currentMode;
      renderer.render(scene, camera);
    }
  };
}
