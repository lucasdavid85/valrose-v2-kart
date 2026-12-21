import * as THREE from './vendor/three.module.min.js';
import { WORLD, ROAD_WIDTH, atDistance } from './race.js';
import { CAMPUS, insidePolygon, nearBuilding, nearCampusPath } from './campus.js';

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
  kart.scale.setScalar(.3);
  return kart;
}

export function createCampusScene(scenery) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a8d7e5');
  scene.fog = new THREE.Fog('#a8d7e5', 3000, 7000);
  scene.add(new THREE.HemisphereLight('#fff8e4', '#53794d', 2.2));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.1); sun.position.set(-400, 900, 200); scene.add(sun);
  const texture = new THREE.CanvasTexture(scenery); texture.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.width, WORLD.height), new THREE.MeshLambertMaterial({ map: texture }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(WORLD.width / 2, 0, WORLD.height / 2); scene.add(ground);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), material('#71965c'));
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(WORLD.width/2, -1, WORLD.height/2); scene.add(lawn);
  const buildings = CAMPUS.buildings;
  for (const b of buildings) {
    // Extrude the recorded footprint itself, not its bounding rectangle.
    const shape = new THREE.Shape();
    b.points.forEach(([x,z],i) => i ? shape.lineTo(x,-z) : shape.moveTo(x,-z));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {depth:b.height,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    const mesh = new THREE.Mesh(geometry, [material(b.castle?'#687c88':'#abb3aa'),material(b.castle?'#e6d3ad':'#d7d4be')]);
    mesh.userData.osmId = b.osmId; scene.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry,30),new THREE.LineBasicMaterial({color:'#647267',transparent:true,opacity:.35}));
    scene.add(edges);
    if(b.castle){
      const cap = new THREE.Mesh(new THREE.ConeGeometry(Math.min(b.w,b.d)*.28,24,4),material('#5e7380'));
      cap.position.set(b.x+b.w/2,b.height+12,b.y+b.d/2);cap.rotation.y=Math.PI/4;scene.add(cap);
    }
  }
  let seed = 42;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const trees = [];
  for (let i = 0; i < 1500; i++) {
    const x = random() * WORLD.width, z = random() * WORLD.height, size = 10 + random() * 13;
    if (!insidePolygon(x,z,CAMPUS.boundary) || nearCampusPath(x,z,size+16) || nearBuilding(x,z,size+10)) continue;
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
  gantry.position.set(start.x,0,start.y);gantry.rotation.y=-start.angle;
  for(const z of [-ROAD_WIDTH/2-3,ROAD_WIDTH/2+3])box(gantry,0,15,z,2,30,2,'#ecdfc3');
  box(gantry,0,31,0,3,6,ROAD_WIDTH+8,'#173b3e');
  for(let i=0;i<10;i++)for(let j=0;j<2;j++)box(gantry,1.6,29.5+j*3,-13.5+i*3,.3,3,3,(i+j)%2?'#f5ead1':'#243c42');
  scene.add(gantry);
  return { scene, texture };
}

export function chasePose(car, aspect) {
  const back = aspect < 1 ? 90 : 70;
  return {
    position: new THREE.Vector3(car.x - Math.cos(car.angle) * back, aspect < 1 ? 65 : 48, car.y - Math.sin(car.angle) * back),
    target: new THREE.Vector3(car.x + Math.cos(car.angle) * 55, 3, car.y + Math.sin(car.angle) * 55)
  };
}

export function create3DView(scenery, host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.domElement.id = 'scene3d'; renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const { scene, texture } = createCampusScene(scenery);
  for(const b of CAMPUS.buildings.filter(b=>b.label && (b.castle || ['TP Chimie','Chimie Recherche','Mathématiques','Petit Château','Bibliothèque','Hippolyte Fizeau'].includes(b.label)))) {
    const sign=document.createElement('canvas');sign.width=512;sign.height=64;
    const c=sign.getContext('2d');c.fillStyle='#153739';c.fillRect(0,0,512,64);
    c.fillStyle='#f6edd6';c.font='600 28px system-ui';c.textAlign='center';c.fillText(b.label,256,43,480);
    const signTexture=new THREE.CanvasTexture(sign);signTexture.colorSpace=THREE.SRGBColorSpace;
    const label=new THREE.Sprite(new THREE.SpriteMaterial({map:signTexture}));
    label.position.set(b.x+b.w/2,b.height+28,b.y+b.d/2);label.scale.set(105,13,1);scene.add(label);
  }
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const camera = new THREE.PerspectiveCamera(62, 1, 1, 12000);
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
      else {
        const extent=Math.max(WORLD.height,WORLD.width/camera.aspect);
        pose={position:new THREE.Vector3(WORLD.width/2,extent*1.05,WORLD.height/2+extent*.45),target:new THREE.Vector3(WORLD.width/2,0,WORLD.height/2)};
      }
      const blend = previousMode !== currentMode ? 1 : 1 - Math.exp(-9 * dt);
      camera.position.lerp(pose.position, blend); target.lerp(pose.target, blend); camera.lookAt(target); previousMode = currentMode;
      renderer.render(scene, camera);
    }
  };
}
