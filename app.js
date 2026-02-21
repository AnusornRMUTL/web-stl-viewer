import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.154.0/+esm';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.154.0/examples/jsm/controls/OrbitControls.js/+esm';
import { STLLoader } from 'https://cdn.jsdelivr.net/npm/three@0.154.0/examples/jsm/loaders/STLLoader.js/+esm';

const container = document.getElementById('container');
const infoEl = document.getElementById('info');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 0.1, 10000);
camera.position.set(300,300,400);

const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0,0,0);
controls.update();

// lights
scene.add(new THREE.AmbientLight(0x888888));
const dir = new THREE.DirectionalLight(0xffffff, 0.9);
dir.position.set(300,400,200);
scene.add(dir);

// grid + printer bed (20x20 cm) â€” we'll treat units as millimeters
const bedSize = 200; // mm
const assumeInputIsZUp = true; // most STL exports are Z-up; convert to Three.js Y-up
const grid = new THREE.GridHelper(bedSize, 10, 0x444444, 0x222222);
grid.position.y = 0.01; // just above bed plane
scene.add(grid);

const bedMaterial = new THREE.MeshStandardMaterial({color:0x0b3b2b, metalness:0.2, roughness:0.8});
const bedGeo = new THREE.PlaneGeometry(bedSize, bedSize);
const bed = new THREE.Mesh(bedGeo, bedMaterial);
bed.rotation.x = -Math.PI/2;
bed.position.y = 0;
scene.add(bed);

// bounding box helper for bed
const bedOutline = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.PlaneGeometry(bedSize, bedSize)),
  new THREE.LineBasicMaterial({color:0x00ff88})
);
bedOutline.rotation.x = -Math.PI/2;
bedOutline.position.y = 0.02;
scene.add(bedOutline);

const loader = new STLLoader();
let currentMesh = null;
let selected = null;
let debugOverlay = null;
let debugEnabled = false;
let debugHooksInstalled = false;
let helpers = { axes: null };
let baseInfoText = '';

function showInfo(text){ infoEl.textContent = text; }

// create simple on-screen debug overlay to capture JS errors/logs
function ensureDebugOverlay(){
  if(debugOverlay) return;
  const ui = document.getElementById('ui');
  debugOverlay = document.createElement('div');
  debugOverlay.id = 'debug';
  debugOverlay.style.cssText = 'display:none;margin-top:10px;padding:8px;background:rgba(0,0,0,0.5);color:#f88;font-size:12px;border-radius:6px;max-height:180px;overflow:auto;';
  debugOverlay.textContent = 'Debug log...';
  ui.appendChild(debugOverlay);
}

function installDebugHooks(){
  if(debugHooksInstalled) return;
  debugHooksInstalled = true;
  window.addEventListener('error', e=>{
    appendDebug('ERROR: '+(e.message||e.toString()));
  });
  window.addEventListener('unhandledrejection', e=>{
    appendDebug('PromiseRejection: '+(e.reason && e.reason.message? e.reason.message : String(e.reason)));
  });

  // intercept console.error
  const origErr = console.error.bind(console);
  console.error = function(...args){
    appendDebug('ERR: '+args.map(a=>String(a)).join(' '));
    origErr(...args);
  };
}

function setDebugEnabled(enabled){
  debugEnabled = Boolean(enabled);
  ensureDebugOverlay();
  debugOverlay.style.display = debugEnabled ? 'block' : 'none';
}

function appendDebug(msg){
  if(!debugEnabled) return;
  if(!debugOverlay) ensureDebugOverlay();
  const p = document.createElement('div');
  p.textContent = msg;
  debugOverlay.appendChild(p);
  debugOverlay.scrollTop = debugOverlay.scrollHeight;
}

function disposeMesh(mesh){
  if(!mesh) return;
  if(mesh.geometry) mesh.geometry.dispose();
  if(mesh.material){
    if(Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose());
    else mesh.material.dispose();
  }
}

function disposeMaterial(material){
  if(!material) return;
  if(material.map) material.map.dispose();
  material.dispose();
}

function disposeObject3D(object){
  if(!object) return;
  object.traverse(child => {
    if(child.geometry) child.geometry.dispose();
    if(child.material){
      if(Array.isArray(child.material)) child.material.forEach(disposeMaterial);
      else disposeMaterial(child.material);
    }
  });
}

function createAxisLabelSprite(text, color){
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if(!ctx) return new THREE.Object3D();

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 86px sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(0,0,0,0.95)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 10;
  sprite.scale.set(14, 14, 1);
  return sprite;
}

function createAxesArrows(length){
  const axesGroup = new THREE.Group();
  const origin = new THREE.Vector3(0, 0, 0);
  const headLength = Math.max(length * 0.12, 8);
  const headWidth = Math.max(length * 0.06, 4);

  // Display printer coordinates: X(right), Y(depth), Z(up)
  axesGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), origin, length, 0xff4d4d, headLength, headWidth));
  axesGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), origin, length, 0x63ff7a, headLength, headWidth));
  axesGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), origin, length, 0x5aa2ff, headLength, headWidth));

  const labelOffset = headLength + Math.max(length * 0.08, 6);
  const xLabel = createAxisLabelSprite('X', '#ff4d4d');
  xLabel.position.set(length + labelOffset, 0, 0);
  axesGroup.add(xLabel);

  const yLabel = createAxisLabelSprite('Y', '#63ff7a');
  yLabel.position.set(0, 0, length + labelOffset);
  axesGroup.add(yLabel);

  const zLabel = createAxisLabelSprite('Z', '#5aa2ff');
  zLabel.position.set(0, length + labelOffset, 0);
  axesGroup.add(zLabel);

  return axesGroup;
}

function addMeshFromGeometry(geometry){
  try{
    if(currentMesh){
      scene.remove(currentMesh);
      disposeMesh(currentMesh);
      currentMesh = null;
      selected = null;
    }
    const mat = new THREE.MeshStandardMaterial({color:0xdddfff, metalness:0.1, roughness:0.6});
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if(assumeInputIsZUp){
      // STL from slicers/CAD is often Z-up; convert to Three.js Y-up.
      mesh.geometry.rotateX(-Math.PI / 2);
    }

    // compute bounds from geometry and center on bed (y=0)
    geometry.computeBoundingBox();
    const bb = geometry.boundingBox;
    const size = new THREE.Vector3();
    bb.getSize(size);
    const center = new THREE.Vector3();
    bb.getCenter(center);

    // move geometry so its bottom sits on y=0 and is centered on X/Z
    mesh.geometry.translate(-center.x, -bb.min.y, -center.z);

    scene.add(mesh);
    currentMesh = mesh;

    // show helpers for debugging and update info
    if(helpers.axes){
      scene.remove(helpers.axes);
      disposeObject3D(helpers.axes);
      helpers.axes = null;
    }
    const box = new THREE.Box3().setFromObject(currentMesh);
    const boxSize = new THREE.Vector3(); box.getSize(boxSize);
    const axisLength = Math.max(boxSize.x, boxSize.y, boxSize.z, 40);
    const axes = createAxesArrows(axisLength);
    scene.add(axes);
    helpers.axes = axes;

    // update info and auto-fit so models are visible by default
    updateInfoForMesh(currentMesh);
    fitToBed();
    appendDebug('Loaded mesh. bbox: '+JSON.stringify(boxSize.toArray()));
  }catch(err){
    console.error('addMeshFromGeometry error', err);
    showInfo('Error: ไม่สามารถโหลดโมเดลได้ - ดูคอนโซลสำหรับรายละเอียด');
  }
}

function updateInfoForMesh(mesh, isSelected = false){
  if(!mesh){
    baseInfoText = 'ไม่มีโมเดล';
    showInfo(baseInfoText);
    return;
  }
  const box = new THREE.Box3().setFromObject(mesh);
  const size = new THREE.Vector3();
  box.getSize(size);
  const mmX = Math.round(size.x*100)/100;
  const mmY = Math.round(size.z*100)/100;
  const mmZ = Math.round(size.y*100)/100;
  baseInfoText = `Model: ${mmX} x ${mmY} x ${mmZ} mm`;
  showInfo(isSelected ? `${baseInfoText} — selected` : baseInfoText);
}

// fit-to-bed: scale uniformly so model fits within bedSize x bedSize footprint
function fitToBed(){
  if(!currentMesh) return;
  const box = new THREE.Box3().setFromObject(currentMesh);
  const size = new THREE.Vector3();
  box.getSize(size);
  const footprint = Math.max(size.x, size.z);
  if(footprint === 0) return;
  const scale = (bedSize*0.98) / footprint; // small margin
  currentMesh.scale.setScalar(scale);
  // after scaling, ensure sits on bed
  const box2 = new THREE.Box3().setFromObject(currentMesh);
  const minY = box2.min.y;
  currentMesh.position.y -= minY; // move down to y=0
  updateInfoForMesh(currentMesh);
}

// load from File or ArrayBuffer
async function loadFromFile(file){
  try{
    showInfo('กำลังโหลด...');
    const ab = await file.arrayBuffer();
    const geom = loader.parse(ab);
    if(!geom){
      showInfo('ข้อผิดพลาด: ไม่พบข้อมูลเรขาคณิตในไฟล์');
      console.error('STL parse returned null/undefined for file', file.name);
      return;
    }
    addMeshFromGeometry(geom);
  }catch(err){
    console.error('loadFromFile error', err);
    showInfo('Error: ไม่สามารถอ่านไฟล์ STL ได้ - ดูคอนโซลสำหรับรายละเอียด');
  }
}

// pointer selection
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function onPointerDown(event){
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left)/rect.width)*2 - 1;
  pointer.y = -((event.clientY - rect.top)/rect.height)*2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(currentMesh ? [currentMesh] : [] );
  if(hits.length){
    if(selected) selected.material.color.set(0xdddfff);
    selected = hits[0].object;
    selected.material.color.set(0xffaa33);
    updateInfoForMesh(selected, true);
  }
}

renderer.domElement.addEventListener('pointerdown', onPointerDown);

// UI bindings
installDebugHooks();
const debugToggle = document.getElementById('debugToggle');
if(debugToggle){
  setDebugEnabled(debugToggle.checked);
  debugToggle.addEventListener('change', e=>{
    setDebugEnabled(e.target.checked);
  });
}

const fileInput = document.getElementById('fileInput');
fileInput.addEventListener('change', e=>{
  const f = e.target.files[0];
  if(!f) return;
  loadFromFile(f);
});

document.getElementById('fitBtn').addEventListener('click', ()=>{
  fitToBed();
});

document.getElementById('resetBtn').addEventListener('click', ()=>{
  camera.position.set(300,300,400);
  controls.target.set(0,50,0);
  controls.update();
});

// view presets
document.querySelectorAll('.view').forEach(b=>{
  b.addEventListener('click', ()=>{
    const v = b.dataset.view;
    const dist = 600;
    let pos;
    if(v==='top') pos = new THREE.Vector3(0, dist, 0);
    else if(v==='front') pos = new THREE.Vector3(0, dist*0.2, dist);
    else if(v==='side') pos = new THREE.Vector3(dist, dist*0.2, 0);
    else pos = new THREE.Vector3(dist, dist, dist);
    camera.position.copy(pos);
    controls.target.set(0,0,0);
    controls.update();
  });
});

// handle resize
window.addEventListener('resize', ()=>{
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// animate
function animate(){
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();

// initial message
showInfo('พร้อม - อัปโหลดไฟล์ STL');


