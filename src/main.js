import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { muatPeta, BANDARAYA, NAMA, SEPARUH } from './map.js';
import { binaBandar } from './city.js';
import { binaBangunan } from './bangunan.js';
import { buatPemain } from './player.js';
import { buatMisi } from './missions.js';
import { buatMinimap } from './minimap.js';
import { binaDutchSquare } from './dutchsquare.js';
import { binaLaksamana } from './laksamana.js';
import { binaWarisan } from './warisan.js';
import { binaKesan } from './kesan.js';
import { sediaPeta, binaSungai, gabung } from './sungai.js';
import { binaMercu } from './mercu.js';
import { binaPapan } from './papan.js';
import { gayaGrafik } from './gaya.js';
import { buatMenu, tetapan, keadaan } from './menu.js';

const renderer = new THREE.WebGLRenderer({ antialias: tetapan.aa, powerPreference: 'high-performance' });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// langit kecerunan lembut seperti game lama
function langit() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3f74b8'); grad.addColorStop(0.3, '#79a8d6'); grad.addColorStop(0.5, '#c9dbe8'); grad.addColorStop(1, '#c4d6e4');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
scene.background = langit();
// awan 3D
const gumpal = new THREE.IcosahedronGeometry(1, 2);
const putih = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.55, depthWrite: false });
for (let i = 0; i < 20; i++) {
  const sudut = i * 2.4, jauh = 450 + (i % 5) * 120;
  for (let k = 0; k < 5; k++) {
    const r = 30 - Math.abs(k - 2) * 8, m = new THREE.Mesh(gumpal, putih);
    m.position.set(Math.cos(sudut) * jauh - (k - 2) * 26 * Math.sin(sudut), 170 + (i % 4) * 40 + r * 0.3, Math.sin(sudut) * jauh + (k - 2) * 26 * Math.cos(sudut));
    m.scale.set(r * 1.4, r * 0.4, r * 1.4);
    scene.add(m);
  }
}
scene.fog = new THREE.Fog(0xc4d6e4, 250, 1100);
scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x6b6450, 1.6));
const matahari = new THREE.DirectionalLight(0xffedcc, 2.6);
matahari.position.set(200, 300, 100);
matahari.castShadow = true;
matahari.shadow.mapSize.set(2048, 2048);
Object.assign(matahari.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, far: 1000 });
matahari.shadow.bias = -0.001;
matahari.shadow.normalBias = 0.5;
scene.add(matahari, matahari.target);

const tanah = new THREE.Mesh(new THREE.PlaneGeometry(SEPARUH * 2, SEPARUH * 2), new THREE.MeshStandardMaterial({ color: 0x657f48, roughness: 1 }));
tanah.rotation.x = -Math.PI / 2;
tanah.position.y = -0.3;
tanah.receiveShadow = true;
scene.add(tanah);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 2, 3000);
camera.position.set(0, 180, 220);
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = 1.4;
controls.minDistance = 30;
controls.maxDistance = 900;
controls.listenToKeyEvents(window); // anak panah pada keyboard
controls.keyPanSpeed = 30;

const paparan = document.getElementById('jalan');
let segmen = [];
let pemain, misi, mini, lukis, warisan, bot;
const jam = new THREE.Clock();

function jarak(p, [a, b]) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

setInterval(() => {
  if (!segmen.length) return;
  let nama = NAMA, min = 30;
  for (const s of segmen) {
    const d = jarak(controls.target, s);
    if (d < min) { min = d; nama = s[2]; }
  }
  paparan.textContent = nama;
}, 300);

window.muat?.(30, 'Memuat turun peta…');
muatPeta()
  .then(async elemen => { window.muat?.(70, 'Membina bandar 3D…'); await new Promise(r => setTimeout(r, 50)); sediaPeta(elemen); binaMercu(scene, elemen); segmen = binaBandar(scene, elemen); warisan = BANDARAYA ? binaWarisan(scene, elemen) : null; const mula = scene.children.length; if (BANDARAYA) { binaDutchSquare(scene, elemen); binaLaksamana(scene, elemen); gabung(scene, mula); } binaBangunan(scene, elemen); pemain = buatPemain(scene, elemen, camera, renderer.domElement, controls); misi = buatMisi(scene, elemen); mini = buatMinimap(scene, elemen); bot = binaSungai(scene, tanah); if (BANDARAYA) binaPapan(scene, elemen); if (tetapan.preset !== 'LOW') { scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(scene.background).texture; scene.environmentIntensity = 0.35; } binaKesan(scene, elemen, tetapan.preset); gayaGrafik(scene, elemen); lukis = buatMenu({ renderer, scene, camera, matahari, pemain }); paparan.textContent = NAMA; window.muat?.(100, 'Siap'); })
  .catch(e => { window.gagal?.(e.message); paparan.textContent = `${e.message}. Tunggu seminit, kemudian muat semula halaman.`; });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

renderer.setAnimationLoop(() => {
  const dt = Math.min(jam.getDelta(), 0.05);
  if (keadaan.pause) return lukis();
  warisan?.(dt);
  bot?.(dt);
  const berjalan = pemain?.(dt);
  if (!berjalan) controls.update();
  const sasaran = misi?.(dt, controls.target, camera, berjalan);
  mini?.(dt, controls.target, camera, sasaran, berjalan);
  // bayang mengikut kawasan yang sedang dilihat
  matahari.target.position.copy(controls.target);
  matahari.position.copy(controls.target).add(new THREE.Vector3(-214, 185, 100));
  if (lukis) lukis(); else renderer.render(scene, camera);
});
