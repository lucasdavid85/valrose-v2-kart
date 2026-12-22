import * as THREE from './vendor/three.module.min.js';
import { WORLD, ROAD_WIDTH, atDistance, BARRIERS } from './race.js';
import { CAMPUS, PARK_TREES } from './campus.js';
import { ELEVATION, terrainHeight, terrainGradient, buildingGround } from './terrain.js';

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

// Decorative window bays follow the actual wall direction, including rotated wings.
// Batch all windows of a building into one mesh to keep draw calls bounded.
function addFacade(scene, building) {
  const vertices = [];
  const points = building.points;
  const area = points.reduce((sum,p,i) => {const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
  const floorHeight = 16;
  for (let i=0;i<points.length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<13) continue;
    const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length;
    const sign=area>0?1:-1, nx=dz*sign*.25, nz=-dx*sign*.25;
    const bays=Math.floor(length/13);
    for(let floor=0;floor<Math.floor(building.height/floorHeight);floor++) for(let bay=0;bay<bays;bay++) {
      const center=length*(bay+.5)/bays, half=building.castle?2.3:3.3;
      const low=5+floor*floorHeight, high=Math.min(low+7,building.height-3);
      if(high<=low) continue;
      const left=[a[0]+dx*(center-half)+nx,a[1]+dz*(center-half)+nz];
      const right=[a[0]+dx*(center+half)+nx,a[1]+dz*(center+half)+nz];
      vertices.push(left[0],low,left[1],right[0],low,right[1],right[0],high,right[1],left[0],low,left[1],right[0],high,right[1],left[0],high,left[1]);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  const windows=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color:building.castle?'#657777':'#728b90',side:THREE.DoubleSide}));
  windows.name=`facade-${building.osmId}`; windows.position.y=buildingGround(building).base; scene.add(windows);
}

export function createCampusScene(scenery) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9eee8');
  scene.fog = new THREE.Fog('#e9eee8', 3000, 7000);
  scene.add(new THREE.HemisphereLight('#fff8e4', '#85927e', 1.6));
  const sun = new THREE.DirectionalLight('#fff5e3', 1.5); sun.position.set(-400, 900, 200); scene.add(sun);
  const texture = new THREE.CanvasTexture(scenery); texture.colorSpace = THREE.SRGBColorSpace;
  const terrain=new THREE.PlaneGeometry(WORLD.width,WORLD.height,ELEVATION.cols-1,ELEVATION.rows-1);
  terrain.rotateX(-Math.PI/2);
  const vertices=terrain.attributes.position;
  for(let i=0;i<vertices.count;i++) vertices.setY(i,terrainHeight(vertices.getX(i)+WORLD.width/2,vertices.getZ(i)+WORLD.height/2));
  terrain.computeVertexNormals();
  const ground=new THREE.Mesh(terrain,new THREE.MeshLambertMaterial({map:texture}));
  ground.name='terrain';ground.position.set(WORLD.width/2,0,WORLD.height/2);scene.add(ground);
  // Close the edge of the sampled terrain so the overview reads as a solid model.
  const skirt=[];
  for(const [a,b] of [[[0,0],[WORLD.width,0]],[[WORLD.width,0],[WORLD.width,WORLD.height]],[[WORLD.width,WORLD.height],[0,WORLD.height]],[[0,WORLD.height],[0,0]]]){
    const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/20);
    for(let j=0;j<steps;j++){
      const x=a[0]+(b[0]-a[0])*j/steps,z=a[1]+(b[1]-a[1])*j/steps;
      const xx=a[0]+(b[0]-a[0])*(j+1)/steps,zz=a[1]+(b[1]-a[1])*(j+1)/steps;
      const h=terrainHeight(x,z),hh=terrainHeight(xx,zz);
      skirt.push(x,-1,z,xx,-1,zz,xx,hh,zz,x,-1,z,xx,hh,zz,x,h,z);
    }
  }
  const skirtGeometry=new THREE.BufferGeometry();skirtGeometry.setAttribute('position',new THREE.Float32BufferAttribute(skirt,3));skirtGeometry.computeVertexNormals();
  scene.add(new THREE.Mesh(skirtGeometry,new THREE.MeshLambertMaterial({color:'#aaa997',side:THREE.DoubleSide})));
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), material('#e0dfd5'));
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(WORLD.width/2, -1, WORLD.height/2); scene.add(lawn);
  const buildings = CAMPUS.buildings;
  for (const b of buildings) {
    // Extrude the recorded footprint itself, not its bounding rectangle.
    const shape = new THREE.Shape();
    b.points.forEach(([x,z],i) => i ? shape.lineTo(x,-z) : shape.moveTo(x,-z));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {depth:b.height,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    const mesh = new THREE.Mesh(geometry, [material(b.castle?'#78828a':'#bdc4bf'),material(b.castle?'#eadcc5':'#e7e5da')]);
    const foundation=buildingGround(b);
    mesh.position.y=foundation.base;
    mesh.userData.osmId = b.osmId; scene.add(mesh);
    const footing=new THREE.ExtrudeGeometry(shape,{depth:foundation.base-foundation.bottom,bevelEnabled:false});footing.rotateX(-Math.PI/2);
    const plinth=new THREE.Mesh(footing,material('#b5b6a7'));plinth.position.y=foundation.bottom;scene.add(plinth);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry,30),new THREE.LineBasicMaterial({color:'#647267',transparent:true,opacity:.6}));
    edges.position.y=foundation.base;scene.add(edges);
    // Roof rims follow every recess of the footprint; no invented central tower.
    const rim = new THREE.BufferGeometry().setFromPoints(b.points.map(([x,z]) => new THREE.Vector3(x,b.height+.3,z)));
    const roof=new THREE.LineLoop(rim,new THREE.LineBasicMaterial({color:'#53605c'}));roof.position.y=foundation.base;scene.add(roof);
    addFacade(scene, b);
  }
  const boundaryPoints=[];
  CAMPUS.boundary.forEach((a,i)=>{
    const b=CAMPUS.boundary[(i+1)%CAMPUS.boundary.length],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8));
    for(let j=0;j<steps;j++){
      const x=a[0]+(b[0]-a[0])*j/steps,z=a[1]+(b[1]-a[1])*j/steps;
      boundaryPoints.push(new THREE.Vector3(x,terrainHeight(x,z)+.6,z));
    }
  });
  const boundary = new THREE.BufferGeometry().setFromPoints(boundaryPoints);
  const perimeter = new THREE.LineLoop(boundary,new THREE.LineBasicMaterial({color:'#647b68'}));
  perimeter.name = 'mapped-campus-boundary'; scene.add(perimeter);
  // One shared vegetation layout for the 2D map and the 3D scene.
  const trunks = new THREE.InstancedMesh(trunk, material('#887764'), PARK_TREES.length);
  const crowns = new THREE.InstancedMesh(crown, material('#759675'), PARK_TREES.length);
  const transform = new THREE.Object3D();
  PARK_TREES.forEach((t, i) => {
    transform.position.set(t.x, terrainHeight(t.x,t.y)+12, t.y); transform.scale.set(.55, 1, .55); transform.updateMatrix(); trunks.setMatrixAt(i, transform.matrix);
    transform.position.y = terrainHeight(t.x,t.y)+25 + t.radius * .6; transform.scale.set(t.radius, t.radius * 1.25, t.radius); transform.updateMatrix(); crowns.setMatrixAt(i, transform.matrix);
    crowns.setColorAt(i, new THREE.Color().setHSL(.27 + (i % 5) * .008, .16, .43 + (i % 7) * .016));
  });
  scene.add(trunks, crowns);
  const rails=new THREE.InstancedMesh(cube,material('#f5ead1'),BARRIERS.length);
  rails.name='track-barriers';
  const railTransform=new THREE.Object3D();
  BARRIERS.forEach(({a,b},i)=>{
    const ha=terrainHeight(a.x,a.y),hb=terrainHeight(b.x,b.y);
    const direction=new THREE.Vector3(b.x-a.x,hb-ha,b.y-a.y);
    railTransform.position.set((a.x+b.x)/2,(ha+hb)/2+3,(a.y+b.y)/2);
    railTransform.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),direction.clone().normalize());
    railTransform.scale.set(direction.length()+.3,6,2);
    railTransform.updateMatrix();rails.setMatrixAt(i,railTransform.matrix);
    rails.setColorAt(i,new THREE.Color(Math.floor(i/6)%2?'#f5ead1':'#c95e47'));
  });
  scene.add(rails);
  const start = atDistance(0), gantry = new THREE.Group();
  gantry.position.set(start.x,terrainHeight(start.x,start.y),start.y);gantry.rotation.y=-start.angle;
  for(const z of [-start.width/2-3,start.width/2+3])box(gantry,0,15,z,2,30,2,'#ecdfc3');
  box(gantry,0,31,0,3,6,start.width+8,'#173b3e');
  for(let i=0;i<10;i++)for(let j=0;j<2;j++)box(gantry,1.6,29.5+j*3,-13.5+i*3,.3,3,3,(i+j)%2?'#f5ead1':'#243c42');
  scene.add(gantry);
  return { scene, texture };
}

/** Orient the kart to the ground while preserving its chosen horizontal heading. */
export function placeKart(model,car) {
  const gradient=terrainGradient(car.x,car.y);
  const forward=new THREE.Vector3(Math.cos(car.angle),gradient.x*Math.cos(car.angle)+gradient.y*Math.sin(car.angle),Math.sin(car.angle)).normalize();
  const normal=new THREE.Vector3(-gradient.x,1,-gradient.y).normalize();
  const right=new THREE.Vector3().crossVectors(forward,normal).normalize();
  const up=new THREE.Vector3().crossVectors(right,forward).normalize();
  model.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward,up,right));
  model.position.set(car.x,terrainHeight(car.x,car.y)+.6,car.y);
}

export function chasePose(car, aspect) {
  const back = aspect < 1 ? 90 : 70;
  const x=car.x-Math.cos(car.angle)*back,z=car.y-Math.sin(car.angle)*back;
  const aheadX=car.x+Math.cos(car.angle)*55,aheadZ=car.y+Math.sin(car.angle)*55;
  return {
    position: new THREE.Vector3(x,Math.max(terrainHeight(car.x,car.y)+(aspect<1?65:48),terrainHeight(x,z)+20),z),
    target: new THREE.Vector3(aheadX,terrainHeight(aheadX,aheadZ)+3,aheadZ)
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
    label.position.set(b.x+b.w/2,buildingGround(b).base+b.height+28,b.y+b.d/2);label.scale.set(105,13,1);scene.add(label);
  }
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const camera = new THREE.PerspectiveCamera(62, 1, 1, 12000);
  const target = new THREE.Vector3();
  let previousMode = '', models = [], colors = [], mode = 'chase';
  host.prepend(renderer.domElement);
  host.classList.add('has-3d');
  return {
    resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix(); },
    toggle() { mode = {chase:'map',map:'overview',overview:'chase'}[mode]; return mode; },
    render(cars, player, state, dt) {
      if (cars.length !== models.length || cars.some((c, i) => c.color !== colors[i])) {
        for (const model of models) { scene.remove(model); model.traverse(o => { if (o.isMesh && o.material.transparent) { o.geometry.dispose(); o.material.dispose(); } }); }
        models = cars.map(car => createKart(car.color)); colors = cars.map(car => car.color); scene.add(...models);
      }
      models.forEach((model,i)=>placeKart(model,cars[i]));
      const currentMode = state === 'garage' ? 'garage' : mode;
      let pose;
      if (currentMode === 'chase' && player) pose = chasePose(player, camera.aspect);
      else if (currentMode === 'map' && player) {
        const distance = camera.aspect < 1 ? 390 : 300;
        pose = {position:new THREE.Vector3(player.x, terrainHeight(player.x,player.y)+distance, player.y + distance*.7),target:new THREE.Vector3(player.x,terrainHeight(player.x,player.y),player.y)};
      }
      else {
        const extent=Math.max(WORLD.height,WORLD.width/camera.aspect);
        pose={position:new THREE.Vector3(WORLD.width/2,extent*1.05,WORLD.height/2+extent*.45),target:new THREE.Vector3(WORLD.width/2,terrainHeight(WORLD.width/2,WORLD.height/2),WORLD.height/2)};
      }
      const blend = previousMode !== currentMode ? 1 : 1 - Math.exp(-9 * dt);
      camera.position.lerp(pose.position, blend); camera.position.y=Math.max(camera.position.y,terrainHeight(camera.position.x,camera.position.z)+15); target.lerp(pose.target, blend); camera.lookAt(target); previousMode = currentMode;
      renderer.render(scene, camera);
    }
  };
}
